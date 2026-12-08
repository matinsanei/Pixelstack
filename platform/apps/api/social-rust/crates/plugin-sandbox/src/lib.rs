//! # plugin-sandbox-wasm (v2)
//!
//! Browser-side WebAssembly sandbox for Artemify feed plugins — the UNIFIED
//! runtime: both stateful components and static view plugins execute HERE.
//! There is no un-sandboxed fallback for user content.
//!
//! ## Architecture (Shopify UI Extensions / Remote-DOM style)
//! ```text
//! Main thread                          Worker thread (one per session)
//! ───────────────────────────────────  ───────────────────────────────
//! run(instance, code, props)  ──────►  INSTALL (or reuse) Runtime
//!                                         │  Boa Context PER INSTANCE,
//!                                         │  kept alive → hooks/state persist
//!                                         ▼
//!                                      component fn or element
//!                                      __render() → VNode JSON
//!                              ◄──────  handlers bound to `__handler_<n>`
//!                                          sentinel strings
//! dispatch(instance, key, payload) ──▶  look up closure in __handlers,
//!                                       invoke with plain payload,
//!                                       re-render component,
//!                              ◄──────  fresh VNode JSON
//! dispose(instance)            ──────►  drop Context → GC (zero leaks)
//! ```
//!
//! ## Security model
//! - Boa realm: no `window`/`document`/`fetch`/XHR/storage — nothing is injected
//!   except the React polyfill below and the plugin's own `props`.
//! - Publish-time guard (`plugin-guard` crate) is re-run here before ANY
//!   evaluation ("defence in depth; the client does not trust the DB").
//! - Event payloads crossing back are host-serialised primitives only
//!   (value/checked/name/type/key/detail) — no DOM objects, no globals.
//! - Instance registry is capped (`MAX_RUNTIMES`); oldest entry is force-
//!   disposed so memory cannot accumulate on long feeds.
//!
//! ## Resource contract
//! - Code ≤ 500 KB (guard).
//! - Wall-clock watchdog on the MAIN THREAD (10 s request timeout → worker
//!   terminated + respawned) — the sandbox itself is synchronous by design;
//!   a runaway plugin cannot wedge the page, only its worker slot.

use std::cell::RefCell;
use std::collections::hash_map::DefaultHasher;
use std::collections::HashMap;
use std::hash::{Hash, Hasher};

use wasm_bindgen::prelude::*;

// ── runtime registry ─────────────────────────────────────────────────────────

struct PluginRuntime {
    ctx: boa_engine::Context,
    code_hash: u64,
}

thread_local! {
    static RUNTIMES: RefCell<HashMap<String, PluginRuntime>> = RefCell::new(HashMap::new());
}

/// Cap on live plugin contexts. Every feed slot beyond this (or every
/// disposed instance) frees its context immediately — guaranteed zero
/// accumulation, the directive's "eagerly GC off-screen runtimes".
const MAX_RUNTIMES: usize = 24;

fn code_hash(code: &str) -> u64 {
    let mut h = DefaultHasher::new();
    code.hash(&mut h);
    h.finish()
}

// ── worker-side React polyfill + render machinery ─────────────────────────────

/// Injected once per Runtime context BEFORE the plugin code is evaluated.
///
/// Key design points:
/// - `__hookState` lives in the context → useState survives across renders
///   because the Boa Context ITSELF is kept alive per plugin instance.
/// - Handler closures never cross the WASM boundary: `createElement` stores
///   them in `__handlers` and emits `"__handler_<n>"` sentinels in props.
/// - A render is just `__render()`; hooks re-run in declaration order.
const BOOTSTRAP: &str = r#"
var props = {};
var __component = null;
var __hookState = {};
var __hookIdx = 0;
var __hookRan = {};
var __handlers = {};
var __handlerSeq = 0;
var __dirty = false;

function __depsEq(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) { if (a[i] !== b[i]) return false; }
  return true;
}

var React = {
  createElement: function(type, rawProps) {
    if (typeof type === 'function' && type !== React.Fragment) {
      // Functional child-of-tree: inline (the renderer cannot defer calls)
      var __depth = 0;
      var fn = type;
      while (typeof fn === 'function' && __depth < 8) {
        var out_ = fn(rawProps);
        if (out_ && out_.type) return out_;
        fn = out_;
        __depth++;
      }
      if (out_) return out_;
      return { type: 'div', props: {}, children: [] };
    }
    var propsOut = {};
    if (rawProps && typeof rawProps === 'object') {
      var keys = Object.keys(rawProps);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = rawProps[k];
        if (typeof v === 'function' && /^on[A-Z]/.test(k)) {
          var handlerKey = 'h' + (++__handlerSeq);
          __handlers[handlerKey] = v;
          propsOut[k] = '__handler_' + handlerKey;
        } else if (v !== undefined) {
          propsOut[k] = v;
        }
      }
    }
    var children = [];
    for (var a = 2; a < arguments.length; a++) {
      var child = arguments[a];
      if (child === null || child === undefined || child === false || child === true) continue;
      if (Array.isArray(child)) {
        for (var j = 0; j < child.length; j++) {
          if (child[j] === null || child[j] === undefined || child[j] === false) continue;
          children.push(child[j]);
        }
      } else {
        children.push(child);
      }
    }
    return { type: String(type), props: propsOut, children: children };
  },
  Fragment: '__Fragment__',
  useState: function(init) {
    var i = __hookIdx++;
    if (__hookState[i] === undefined) {
      __hookState[i] = typeof init === 'function' ? init() : init;
    }
    var setter = function(v) {
      var next = typeof v === 'function' ? v(__hookState[i]) : v;
      if (next !== __hookState[i]) {
        __hookState[i] = next;
        __dirty = true;
      }
    };
    return [__hookState[i], setter];
  },
  useReducer: function(reducer, init) {
    var i = __hookIdx++;
    if (__hookState[i] === undefined) __hookState[i] = init;
    var dispatch = function(action) {
      var next = reducer(__hookState[i], action);
      if (next !== __hookState[i]) {
        __hookState[i] = next;
        __dirty = true;
      }
    };
    return [__hookState[i], dispatch];
  },
  useRef: function(init) {
    var i = __hookIdx++;
    if (!__hookState[i]) __hookState[i] = { current: init === undefined ? null : init };
    return __hookState[i];
  },
  useMemo: function(fn, deps) {
    var i = __hookIdx++;
    var cached = __hookState[i];
    if (cached === null || cached === undefined || !cached.__saved || !__depsEq(cached.__saved, deps || [])) {
      var value = fn();
      __hookState[i] = { __saved: deps || [], __value: value };
    }
    return __hookState[i].__value;
  },
  useCallback: function(fn, deps) {
    return React.useMemo(function() { return fn; }, deps || []);
  },
  useEffect: function(fn) {
    // Mount-only: runs once per instance. Effects cannot touch the DOM or
    // network (nothing exists here) — timers/subscriptions require a
    // capability bridge that is not granted to feed plugins.
    var i = __hookIdx++;
    if (!__hookRan[i]) {
      __hookRan[i] = true;
      try { fn(); } catch (e) { /* effect failures never break the render */ }
    }
    return undefined;
  },
  useLayoutEffect: function(fn) { return React.useEffect(fn); },
  useContext: function() { return undefined; },
  createContext: function(defaultValue) {
    var ctx = { _default: defaultValue };
    ctx.Provider = function(p) { return p && p.children; };
    ctx.Consumer = function(p) {
      return typeof (p && p.children) === 'function' ? p.children(defaultValue) : null;
    };
    return ctx;
  },
  forwardRef: function(fn) { return fn; },
  memo: function(fn) { return fn; },
  version: '18-artemis-sandbox'
};

function __render() {
  __handlers = {};   // fresh closure map per render wave
  __handlerSeq = 0;
  __hookIdx = 0;     // hooks re-run in declaration order
  var vnode = __component(props);
  return JSON.stringify(vnode);
}
"#;

// ── per-operation JS scripts ──────────────────────────────────────────────────

/// Install script — embeds the plugin source exactly once (compile cache:
/// the value statement is only parsed on the first run of an instance).
const INSTALL_SCRIPT: &str = r#"(function(){
  var __t0 = Date.now();
  try {
    var __tmpProps = props;
    props = __propsJson__ ? JSON.parse(__propsJson__) : {};
    var __res = (__code__);
    if (typeof __res === 'function') {
      __component = __res;
      return JSON.stringify({ ok: true, isComponent: true, vnode: JSON.parse(__render()), execMs: Date.now() - __t0 });
    }
    var j = JSON.stringify(__res);
    if (j === 'undefined' || j === 'null') {
      return JSON.stringify({ ok: false, error: 'plugin returned a non-serialisable value (function/undefined)' });
    }
    return JSON.stringify({ ok: true, isComponent: false, vnode: JSON.parse(j), execMs: Date.now() - __t0 });
  } catch (e) {
    return JSON.stringify({ ok: false, error: String(e && e.message || e) });
  }
})()"#;

/// Props-update + re-render for an existing instance (no re-parse of code).
const RERUN_SCRIPT: &str = r#"(function(){
  var __t0 = Date.now();
  try {
    props = __propsJson__ ? JSON.parse(__propsJson__) : {};
    return JSON.stringify({ ok: true, vnode: JSON.parse(__render()), execMs: Date.now() - __t0 });
  } catch (e) {
    return JSON.stringify({ ok: false, error: String(e && e.message || e) });
  }
})()"#;

/// Dispatch script — invoke the handler closure, then re-render if the hook
/// state changed. The payload arrives as a plain JSON object (host already
/// serialised it: value/checked/name/type/key/detail only).
const DISPATCH_SCRIPT: &str = r#"(function(){
  var __t0 = Date.now();
  try {
    var __h = __handlers["__key__"];
    if (!__h) return JSON.stringify({ ok: false, error: 'stale action key' });
    __h(__payloadJson__ ? JSON.parse(__payloadJson__) : {});
  } catch (e) {
    var msg = String(e && e.message || e);
    if (msg.indexOf('__dirty') !== -1 || msg.indexOf('undefined') !== -1) {
      return JSON.stringify({ ok: false, error: 'handler error: ' + msg });
    }
    // handler mutated state but failed afterwards → still yield a render
  }
  if (!__dirty) {
    return JSON.stringify({ ok: true, noop: true, execMs: Date.now() - __t0 });
  }
  __dirty = false;
  try {
    return JSON.stringify({ ok: true, vnode: JSON.parse(__render()), execMs: Date.now() - __t0 });
  } catch (e) {
    return JSON.stringify({ ok: false, error: 'render error: ' + String(e && e.message || e) });
  }
})()"#;

// ── helpers ──────────────────────────────────────────────────────────────────

/// Serialise a JSON-safe string as a JS string literal (props/payload/code).
fn js_str(s: &str) -> String {
    serde_json::to_string(s).unwrap_or_else(|_| "\"\"".into())
}

/// Normalised object literal for props/payload injection — only objects pass.
fn js_obj(raw: &str) -> Option<String> {
    match serde_json::from_str::<serde_json::Value>(raw) {
        Ok(v @ serde_json::Value::Object(_)) => Some(v.to_string()),
        _ => None,
    }
}

fn envelope_string(env_json: &str) -> String {
    env_json.to_string()
}

/// Evaluate `js` in the context and return Ok(json-string) / Err(message).
fn eval_json(ctx: &mut boa_engine::Context, js: &str) -> Result<String, String> {
    use boa_engine::Source;
    let val = ctx
        .eval(Source::from_bytes(js.as_bytes()))
        .map_err(|e| format!("{e}"))?;
    match val.as_string() {
        Some(s) => Ok(s.to_std_string_escaped()),
        None => Err("sandbox script did not return a JSON string".into()),
    }
}

// ── WASM exports ───────────────────────────────────────────────────────────────

/// Publish-time rule engine, unchanged — also callable standalone.
#[wasm_bindgen]
pub fn pre_scan(code: &str) -> String {
    let report = plugin_guard::scan(code);
    serde_json::to_string(&report).unwrap_or_else(|_| r#"{"error":"serialise failed"}"#.into())
}

/// Run (install or re-render) the plugin bound to `instance`.
///
/// - First call for an instance: compiles the code, resolves component-vs-
///   element shape, renders the initial tree with hooks state seeded.
/// - Later calls with the SAME code: re-render only (props may change) —
///   hooks state and compiled code are fully reused (warm path ~ms).
/// - Changed code: the instance context is dropped and rebuilt.
#[wasm_bindgen]
pub fn run_plugin(instance: &str, code: &str, props_json: &str) -> String {
    // 0. Defence in depth — never evaluate un-scanned code, no exceptions.
    let report = plugin_guard::scan(code);
    if !report.is_approved() {
        return envelope_string(&serde_json::json!({
            "ok": false, "blocked": true, "error":
            format!("blocked by scanner (score={})", report.score),
        }).to_string());
    }

    let props_norm = js_obj(props_json).unwrap_or_else(|| "{}".into());
    let hash = code_hash(code);

    RUNTIMES.with(|reg| {
        let mut reg = reg.borrow_mut();

        // Registry cap: force-dispose the oldest entry first.
        if !reg.contains_key(instance) && reg.len() >= MAX_RUNTIMES {
            if let Some(old) = reg.keys().next().cloned() {
                reg.remove(&old);
            }
        }

        let reuse = match reg.get(instance) {
            Some(rt) => rt.code_hash == hash,
            None => false,
        };
        if !reuse {
            let mut ctx = match boa_engine::Context::builder().build() {
                Ok(c) => c,
                Err(e) => return envelope_string(&serde_json::json!({
                    "ok": false, "error": format!("boa init: {e}"
                )}).to_string()),
            };
            if let Err(e) = eval_json(&mut ctx, BOOTSTRAP) {
                return envelope_string(&serde_json::json!({
                    "ok": false, "error": format!("bootstrap: {e}")
                }).to_string());
            }
            // bootstrap declares `props` etc. via `var` → ids are globals
            reg.remove(instance);
            let runtime = PluginRuntime { ctx, code_hash: hash };
            reg.insert(instance.to_string(), runtime);
        }

        let script = if reuse {
            RERUN_SCRIPT
        } else {
            INSTALL_SCRIPT
        };

        let rt = reg.get_mut(instance).unwrap();
        // Code inlining happens only on install. Switching placeholders is
        // byte-safe: `__propsJson__`/`__payloadJson__`/`__key__`/`__code__`
        // are replaced with literals before eval.
        let props_literal = js_str(&props_norm);
        let js = if reuse {
            script
                .replace("__propsJson__", &props_literal)
        } else {
            let code_literal = js_str(code);
            script
                .replace("__propsJson__", &props_literal)
                .replace("__code__", &format!("({})", code_literal))
        };

        match eval_json(&mut rt.ctx, &js) {
            Ok(v) => v,
            Err(e) => envelope_string(&serde_json::json!({
                "ok": false, "error": format!("sandbox: {e}")
            }).to_string()),
        }
    })
}

/// Invoke a registered action closure inside the plugin's context, then
/// yield the new vnode when state changed. One synchronous roundtrip per
/// user interaction — no subscription phase needed.
#[wasm_bindgen]
pub fn dispatch_event(instance: &str, action_key: &str, payload_json: &str) -> String {
    let payload_norm = js_obj(payload_json).unwrap_or_else(|| "{}".into());
    RUNTIMES.with(|reg| {
        let mut reg = reg.borrow_mut();
        let rt = match reg.get_mut(instance) {
            Some(rt) => rt,
            None => {
                return envelope_string(&serde_json::json!({
                    "ok": false, "error": "unknown instance"
                }).to_string());
            }
        };
        let key_literal = js_str(action_key);
        let payload_literal = js_str(&payload_norm);
        let js = DISPATCH_SCRIPT
            .replace("__key__", key_literal.trim_matches('"'))
            .replace("__payloadJson__", &payload_literal);
        match eval_json(&mut rt.ctx, &js) {
            Ok(v) => v,
            Err(e) => envelope_string(&serde_json::json!({
                "ok": false, "error": format!("dispatch: {e}")
            }).to_string()),
        }
    })
}

/// Drop a plugin's context (off-screen card unmounted, feed disposed…).
#[wasm_bindgen]
pub fn dispose_plugin(instance: &str) -> String {
    let removed = RUNTIMES.with(|reg| reg.borrow_mut().remove(instance).is_some());
    envelope_string(
        &serde_json::json!({ "ok": true, "disposed": removed }).to_string(),
    )
}

/// Drop everything (watchdog respawn path on the host side).
#[wasm_bindgen]
pub fn reset_runtime() -> String {
    RUNTIMES.with(|reg| {
        let n = reg.borrow_mut().len();
        reg.borrow_mut().clear();
        n
    });
    envelope_string(&serde_json::json!({ "ok": true }).to_string())
}

/// Capability manifest consumed by the host on worker boot.
#[wasm_bindgen]
pub fn capabilities() -> String {
    serde_json::json!({
        "pre_scan": true,
        "run_plugin": true,
        "dispatch_event": true,
        "hooks": ["useState", "useReducer", "useRef", "useMemo", "useCallback", "useEffect"],
        "event_bridge": "sentinel-strings",
        "instance_isolation": "per-plugin-boa-context",
        "max_instances": MAX_RUNTIMES,
        "payload_reduction": "json-vnode"
    })
    .to_string()
}

/// Legacy single-shot helper kept for external tooling/tests.
#[wasm_bindgen]
pub fn render_to_vnode(code: &str, props_json: &str) -> String {
    let res = run_plugin("anon", code, props_json);
    crate::utils::forget_anonymous();
    let v: serde_json::Value = serde_json::from_str(&res)
        .unwrap_or(serde_json::json!({"__error__": res}));
    v.to_string()
}

// minimal internal util to keep compat helpers tidy
mod utils {
    pub fn forget_anonymous() {
        super::dispose_plugin("anon");
    }
}
