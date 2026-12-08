/**
 * plugin-sandbox-worker.ts — Web Worker script for the WASM plugin runtime.
 *
 * Protocol (postMessage):
 *   In: { id, type:'run',  instance, code, propsJson }
 *       { id, type:'dispatch', instance, actionKey, payloadJson }
 *       { id, type:'dispose',  instance }
 *       { id, type:'reset' }            (host watchdog re-arms)
 *   Out: ready / error on boot; per-id:
 *       { id, ok, vnodeJson?, isComponent?, blocked?, noop?, error?, execMs? }
 *
 * Isolation layers:
 *  1. Module Worker — no window/document/cookies/DOM APIs.
 *  2. WASM (Boa) — one isolated realm PER plugin instance, nothing but the
 *     React polyfill + props injected; handlers are sentinel strings.
 *  3. Publish-time guard re-run inside WASM before every evaluation.
 */

/// <reference lib="webworker" />

interface SandboxWasm {
  run_plugin: (instance: string, code: string, propsJson: string) => string;
  dispatch_event: (instance: string, actionKey: string, payloadJson: string) => string;
  dispose_plugin: (instance: string) => string;
  reset_runtime: () => string;
  pre_scan: (code: string) => string;
  capabilities: () => string;
}

let wasm: SandboxWasm | null = null;
let wasmError: string | null = null;

// The worker runs with { type: 'module' }, so importScripts() is NOT
// available. The wasm-bindgen shim (--target web) is an ES module — dynamic
// import() is the correct loader here.
const wctx: any = globalThis;

// ── WASM loader ───────────────────────────────────────────────────────────────

async function loadWasm(): Promise<void> {
  try {
    const wasmUrl = '/wasm/plugin_sandbox_wasm_bg.wasm';
    const jsUrl = '/wasm/plugin_sandbox_wasm.js';

    const mod = (await import(
      /* webpackIgnore: true */ /* turbopackIgnore: true */ jsUrl
    )) as any;
    const wasmBindgen = mod.default ?? mod.wasm_bindgen;
    if (!wasmBindgen) throw new Error('wasm-bindgen default init not found in shim');

    await wasmBindgen(wasmUrl);

    wasm = {
      run_plugin: mod.run_plugin,
      dispatch_event: mod.dispatch_event,
      dispose_plugin: mod.dispose_plugin,
      reset_runtime: mod.reset_runtime,
      pre_scan: mod.pre_scan,
      capabilities: mod.capabilities,
    };

    wctx.postMessage({ id: null, type: 'ready', capabilities: JSON.parse(wasm.capabilities()) });
  } catch (err: any) {
    wasmError = err?.message ?? String(err);
    wctx.postMessage({ id: null, type: 'error', error: `WASM load failed: ${wasmError}` });
  }
}

// ── message handler ───────────────────────────────────────────────────────────

function parseEnvelope(raw: string): any {
  const env = JSON.parse(raw);
  return {
    ok: env.ok === true,
    isComponent: env.isComponent === true,
    blocked: env.blocked === true,
    noop: env.noop === true,
    // forward the whole envelope; the main thread re-parses `vnode`
    vnodeJson: env.vnode !== undefined && env.vnode !== null ? raw : null,
    error: env.error ?? null,
    execMs: typeof env.execMs === 'number' ? env.execMs : null,
  };
}

wctx.addEventListener('message', (evt: MessageEvent) => {
  const { id, type, instance, code, propsJson, actionKey, payloadJson } = evt.data as {
    id: string;
    type: 'run' | 'dispatch' | 'dispose' | 'reset';
    instance?: string;
    code?: string;
    propsJson?: string;
    actionKey?: string;
    payloadJson?: string;
  };

  if (!wasm) {
    wctx.postMessage({
      id,
      ok: false,
      error: wasmError ? `WASM failed to load: ${wasmError}` : 'WASM not yet initialised',
    });
    return;
  }

  try {
    if (type === 'run') {
      const env = parseEnvelope(wasm.run_plugin(instance ?? 'anon', code ?? '', propsJson ?? '{}'));
      wctx.postMessage({ id, type: 'result', ...env });
      return;
    }
    if (type === 'dispatch') {
      const env = parseEnvelope(
        wasm.dispatch_event(instance ?? 'anon', actionKey ?? '', payloadJson ?? '{}'),
      );
      wctx.postMessage({ id, type: 'result', ...env });
      return;
    }
    if (type === 'dispose') {
      const env = parseEnvelope(wasm.dispose_plugin(instance ?? 'anon'));
      wctx.postMessage({ id, type: 'result', ...env });
      return;
    }
    if (type === 'reset') {
      const env = parseEnvelope(wasm.reset_runtime());
      wctx.postMessage({ id, type: 'result', ...env });
      return;
    }
    wctx.postMessage({ id, ok: false, error: `unknown message type: ${type}` });
  } catch (err: any) {
    wctx.postMessage({
      id,
      ok: false,
      error: `WASM execution error: ${err?.message ?? String(err)}`,
    });
  }
});

// Boot: load WASM immediately when the worker starts
loadWasm();
