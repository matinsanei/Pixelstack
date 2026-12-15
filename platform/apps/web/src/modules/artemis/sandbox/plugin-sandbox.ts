/**
 * plugin-sandbox.ts — main-thread bridge to the WASM plugin runtime (v2).
 *
 * Protocol (postMessage, single dedicated Worker):
 *   { id, type:'run',      instance, code, propsJson }
 *   { id, type:'dispatch', instance, actionKey, payloadJson }
 *   { id, type:'dispose',  instance }
 * Each request resolves synchronously inside the worker — a dispatch returns
 * the re-rendered VNode directly, so no render-subscription phase exists.
 *
 * Resource contract (directive C):
 *   - one Worker, WASM compiled once (boot amortised over the session);
 *   - live Boa contexts capped inside the sandbox (MAX_RUNTIMES);
 *   - the host MUST dispose() on unmount for viewport virtualisation;
 *   - the 10s request watchdog TERMINATES + respawn the worker on runaway
 *     code, so a wedged plugin can never accumulate CPU forever.
 */

"use client";

// ── types ─────────────────────────────────────────────────────────────────────

export interface VNode {
  type: string;
  props: Record<string, unknown>;
  children: Array<VNode | string>;
}

export interface RunResult {
  ok: boolean;
  /** Null when the plugin produced a stateless error, blocked, or noop. */
  vnode: VNode | null;
  /** True when the plugin is an interactive component (dispatchable). */
  isComponent: boolean;
  blocked: boolean;
  noop: boolean;
  error: string | null;
  /** Milliseconds measured inside the sandbox (compile / render). */
  execMs: number | null;
}

// ── singleton worker ──────────────────────────────────────────────────────────

let _worker: Worker | null = null;
let _workerReady: Promise<void> | null = null;
let _idCounter = 0;

type PendingCallback = (data: any) => void;
const _pending = new Map<string, PendingCallback>();

function nextId(): string {
  return `ps-${++_idCounter}`;
}

function bootWorker(): { worker: Worker; ready: Promise<void> } {
  const worker = new Worker(
    new URL('./plugin-sandbox-worker.ts', import.meta.url),
    { type: 'module', name: 'artemis-plugin-sandbox' },
  );

  const ready = new Promise<void>((resolve, reject) => {
    const onMsg = (evt: MessageEvent) => {
      const { type, error } = evt.data;
      if (type === 'ready') {
        worker.removeEventListener('message', onMsg);
        console.debug('[plugin-sandbox] WASM runtime ready (compiled once)');
        resolve();
      } else if (type === 'error' && !evt.data.id) {
        worker.removeEventListener('message', onMsg);
        reject(new Error(error));
      }
    };
    worker.addEventListener('message', onMsg);
    // Boot watchdog: WSAM load timeout → resolve to a permanent dead state;
    // the next run() call sees _workerReady=null and respawns once.
    setTimeout(
      () => {
        worker.removeEventListener('message', onMsg);
        reject(new Error('Plugin sandbox WASM load timeout'));
      },
      15_000,
    );
  });

  // Route responses to pending callbacks
  worker.addEventListener('message', (evt: MessageEvent) => {
    const { id } = evt.data;
    if (!id) return;
    const cb = _pending.get(id);
    if (cb) {
      _pending.delete(id);
      cb(evt.data);
    }
  });

  worker.addEventListener('error', (err) => {
    console.error('[plugin-sandbox] Worker error:', err);
  });

  return { worker, ready };
}

function getWorker(): { worker: Worker; ready: Promise<void> } | null {
  if (!_worker) {
    const { worker, ready } = bootWorker();
    _worker = worker;
    _workerReady = ready;
  }
  return { worker: _worker, ready: _workerReady! };
}

/** Kill and re-arm the worker (watchdog / boot-failure recovery). */
function respawn(): void {
  try {
    _worker?.terminate();
  } catch {
    /* ignore */
  }
  _worker = null;
  _workerReady = null;
}

function sendAndWait<T>(msg: Record<string, unknown>, timeoutMs = 10_000): Promise<T> {
  const ctx = getWorker();
  if (!ctx) return Promise.resolve({ ok: false, error: 'no worker' } as unknown as T);
  const id = nextId();
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => {
      const cb = _pending.get(id);
      if (cb) {
        _pending.delete(id);
        // The worker never answered — treat as wedged (CPU runaway, OOM…)
        respawn();
        resolve({
          ok: false,
          error: `sandbox watchdog: no response in ${timeoutMs}ms (worker respawned)`,
        } as unknown as T);
      }
    }, timeoutMs);
    _pending.set(id, (data) => {
      clearTimeout(timer);
      resolve(data as T);
    });
    ctx.worker.postMessage({ ...msg, id });
  });
}

// ── public API ────────────────────────────────────────────────────────────────

export class PluginSandbox {
  private _ready: Promise<void>;

  constructor() {
    if (typeof window === 'undefined') {
      this._ready = Promise.resolve();
      return;
    }
    this._ready = getWorker()!.ready.catch(() => {
      respawn(); // boot error (missing artifact, CSP…) — retry once on next call
    });
  }

  /** Wait for WASM compile. Pre-warms the sandbox on idle mounts. */
  async warm(): Promise<void> {
    return this._ready;
  }

  /** Install + initial render (or re-render if the instance already lives). */
  async run(instance: string, code: string, props: Record<string, unknown>): Promise<RunResult> {
    try {
      await Promise.race([this._ready, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8_000))]);
      const resp = await sendAndWait<{
        ok: boolean;
        vnode?: someVNode;
        isComponent?: boolean;
        blocked?: boolean;
        execMs?: number;
        error?: string;
      }>({ type: 'run', instance, code, propsJson: JSON.stringify(props ?? {}) });
      return normalise(resp);
    } catch (err: any) {
      console.warn('[plugin-sandbox] runtime unavailable:', err?.message ?? err);
      return {
        ok: false,
        vnode: null,
        isComponent: false,
        blocked: false,
        noop: false,
        error: `sandbox unavailable: ${err?.message ?? err}`,
        execMs: null,
      };
    }
  }

  /** Fire a bound action; the re-rendered update comes back synchronously. */
  async dispatch(instance: string, actionKey: string, payload: unknown): Promise<RunResult> {
    try {
      const resp = await sendAndWait<{
        ok: boolean;
        vnode?: someVNode;
        blocked?: boolean;
        execMs?: number;
        error?: string;
      }>({ type: 'dispatch', instance, actionKey, payloadJson: JSON.stringify(payload ?? {}) });
      return normalise(resp);
    } catch (err: any) {
      return {
        ok: false,
        vnode: null,
        isComponent: false,
        blocked: false,
        noop: false,
        error: `dispatch failed: ${err?.message ?? err}`,
        execMs: null,
      };
    }
  }

  /** Drop a plugin's live context (viewport unmount, feed teardown…). */
  async dispose(instance: string): Promise<void> {
    try {
      await sendAndWait({ type: 'dispose', instance });
    } catch {
      /* best effort */
    }
  }
}

type someVNode = Record<string, unknown>;

function normalise(resp: any): RunResult {
  let vnode: VNode | null = null;
  let isComponent = Boolean(resp?.isComponent);
  let blocked = Boolean(resp?.blocked);
  let noop = Boolean(resp?.noop);
  let error: string | null = resp?.error ?? null;
  let execMs: number | null = typeof resp?.execMs === 'number' ? resp.execMs : null;

  if (resp?.vnodeJson) {
    try {
      // The worker forwards the whole envelope: { ok, vnode, … }
      const env = JSON.parse(resp.vnodeJson);
      if (env.vnode && typeof env.vnode === 'object') {
        vnode = {
          type: String(env.vnode.type ?? 'div'),
          props: env.vnode.props ?? {},
          children: Array.isArray(env.vnode.children) ? env.vnode.children : [],
        };
      }
      isComponent = isComponent || env.isComponent === true;
      blocked = blocked || env.blocked === true;
      noop = noop || env.noop === true;
      error = error ?? env.error ?? null;
      execMs = typeof env.execMs === 'number' ? env.execMs : execMs;
    } catch {
      /* keep null vnode */
    }
  }

  return { ok: Boolean(resp?.ok), vnode, isComponent, blocked, noop, error, execMs };
}

// ── module-level singleton ────────────────────────────────────────────────────

let _sandboxInstance: PluginSandbox | null = null;

export function getPluginSandbox(): PluginSandbox {
  if (!_sandboxInstance) {
    _sandboxInstance = new PluginSandbox();
  }
  return _sandboxInstance;
}

/**
 * Synthetic-event reducer: reduces DOM events to plain serialisable
 * primitives BEFORE they cross into the sandbox. No nodes, no constructors,
 * no global handles — exactly the fields plugins may respond to.
 */
export function synthEventPayload(e: unknown): Record<string, unknown> {
  try {
    const ev = e as any;
    const target = ev?.target ?? ev?.currentTarget ?? null;
    return {
      type: e && typeof (ev as any).type === 'string' ? ev.type : null,
      key: e && typeof ev.key === 'string' ? ev.key : null,
      value:
        target && (typeof target.value === 'string' || typeof target.value === 'number')
          ? target.value
          : null,
      checked: target && typeof target.checked === 'boolean' ? target.checked : null,
      name: target && typeof target.name === 'string' ? target.name : null,
      detail: ev && typeof ev.detail === 'number' ? ev.detail : null,
    };
  } catch {
    return {};
  }
}

const ALLOWED_VNODE_TAGS = new Set([
  'a', 'abbr', 'article', 'aside', 'b', 'blockquote', 'br', 'button', 'caption',
  'code', 'dd', 'del', 'details', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure',
  'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'i',
  'img', 'input', 'ins', 'kbd', 'label', 'li', 'main', 'mark', 'nav', 'ol',
  'option', 'p', 'pre', 'progress', 'q', 's', 'section', 'select', 'small',
  'span', 'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'textarea',
  'th', 'thead', 'time', 'tr', 'u', 'ul',
]);

const BLOCKED_VNODE_PROPS = new Set([
  'dangerouslysetinnerhtml',
  'innerhtml',
  'outerhtml',
  'srcdoc',
  '__proto__',
  'constructor',
  'prototype',
]);

const URL_PROPS = new Set(['href', 'src', 'action', 'formaction', 'cite', 'poster']);

function isSafeVNodeUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

/**
 * Convert a WASM VNode tree into React.createElement calls with the
 * Action Bridge: `__handler_<n>` sentinel strings on onXxx props become
 * dispatching callbacks through `resolveHandler` (never raw closures).
 */
export function vnodeToReact(
  React: typeof import('react'),
  vnode: VNode | string | null | undefined,
  resolveHandler?: (actionKey: string) => (payload: Record<string, unknown>) => void,
): React.ReactNode {
  if (vnode === null || vnode === undefined) return null;
  if (typeof vnode === 'string') return vnode;
  if (typeof vnode === 'number' || typeof vnode === 'boolean') return vnode;

  const { type, props = {}, children = [] } = vnode;

  const isFragment = type === '__Fragment__' || type === 'Fragment';
  if (!isFragment && (typeof type !== 'string' || !ALLOWED_VNODE_TAGS.has(type))) {
    return null;
  }
  const elType: any = isFragment ? React.Fragment : type;

  const safeProps: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    const kl = k.toLowerCase();
    if (BLOCKED_VNODE_PROPS.has(kl)) continue;
    if (typeof v === 'string' && /^__handler_\w+$/.test(v)) {
      if (resolveHandler && /^on[A-Z]/.test(k)) {
        safeProps[k] = (event: unknown) => resolveHandler(v)(synthEventPayload(event));
      }
      continue; // handler sentinel without a bridge → dropped
    }
    if (kl.startsWith('on')) continue;
    if (URL_PROPS.has(kl) && !isSafeVNodeUrl(v)) continue;
    safeProps[k] = v;
  }

  const kids = Array.isArray(children) ? children : [children];
  const resolvedChildren = kids
    .map((c) => vnodeToReact(React, c as any, resolveHandler))
    .filter((c) => c !== null && c !== undefined);

  return React.createElement(elType, safeProps, ...resolvedChildren);
}
