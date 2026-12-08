/**
 * Artemis plugin runtime — the ONLY web scope inside the native app.
 *
 * Mirrors src/core/artemis.ts execution cascade (module wrapper with
 * `default` / `module.exports.default` unwrapping, named declaration lift,
 * legacy exports scan). Same contract as the web client, so published
 * plugin bundles behave identically in the feed.
 */
(function () {
  'use strict';

  function post(payload) {
    try {
      window.ArtaBridge.onPayload(JSON.stringify(payload));
    } catch (err) {
      /* bridge not ready (race with page load) — nothing to recover */
    }
  }

  function base64Decode(value) {
    if (typeof value !== 'string') return value;
    // Same "ZXhw" prefix contract as the web runtime.
    if (!value.startsWith('ZXhw')) return value;
    try {
      return atob(value);
    } catch (err) {
      return value;
    }
  }

  function execute(code) {
    var source = base64Decode(String(code).trim());
    var component = null;

    // 1. Standard module wrapper with defaultExport unwrapping.
    try {
      var wrapper = new Function(
        'React',
        '__artemis_deps__',
        source + '\n;return typeof defaultExport !== "undefined" ? defaultExport : undefined;'
      );
      var candidate = wrapper(window.React, {});
      if (typeof candidate === 'function') component = candidate;
      else if (candidate && typeof candidate.default === 'function') component = candidate.default;
    } catch (err) { /* legacy strategies below */ }

    // 2. Named top-level function declaration lift.
    if (!component) {
      var fnMatch = /(?:^|\n)\s*function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(source);
      if (fnMatch) {
        var name = fnMatch[1];
        try {
          var named = new Function('React', source + '\n;return ' + name + ';');
          var namedComponent = named(window.React);
          if (typeof namedComponent === 'function') component = namedComponent;
        } catch (err) { /* export scan below */ }
      }
    }

    // 3. Legacy single-export payload scan.
    if (!component) {
      var exportMatch = /exports\.default\s*=\s*([A-Za-z_$][\w$]*)/.exec(source);
      if (exportMatch) {
        try {
          var legacy = new Function(
            'React',
            'var exports={};' + source + '\n;return exports.default;'
          );
          var legacyComponent = legacy(window.React);
          if (typeof legacyComponent === 'function') component = legacyComponent;
        } catch (err) { /* unresolvable */ }
      }
    }

    return component;
  }

  function reportHeight(id, element) {
    try {
      // Absolutely-positioned or overflowing children don't grow the slot
      // box, so take the tallest of slot / scroll / root measurements.
      var r = element.getBoundingClientRect();
      var root = (element.firstChild && element.firstChild.getBoundingClientRect) ?
        element.firstChild.getBoundingClientRect() : r;
      var height = Math.max(
        1,
        Math.round(Math.max(r.height, element.scrollHeight + r.top, root.height))
      );
      post({ type: 'arta-height', id: id, height: height });
    } catch (err) { /* detach race — ignore */ }
  }

  function mount(request) {
    var root = document.getElementById('root');
    if (!root) return;
    root.innerHTML = '';
    document.documentElement.classList.remove('arta-ready');

    var slot = document.createElement('div');
    slot.className = 'arta-plugin';
    slot.id = request.id;
    root.appendChild(slot);
    if (request.css) {
      var style = document.createElement('style');
      style.textContent = String(request.css);
      document.head.appendChild(style);
    }

    var component = null;
    try {
      component = execute(request.code);
    } catch (err) {
      component = null;
    }
    if (!component) {
      post({ type: 'arta-error', id: request.id, message: 'component source did not yield a renderer' });
      return;
    }

    try {
      window.ReactDOM.createRoot(slot).render(
        window.React.createElement(component, request.props || {})
      );
    } catch (err) {
      post({ type: 'arta-error', id: request.id, message: String(err && err.message || err) });
      return;
    }

    // Height reporting on settle + future resize (async content).
    if (typeof ResizeObserver === 'function') {
      var observer = new ResizeObserver(function () { reportHeight(request.id, slot); });
      observer.observe(slot);
      // Catch plugins whose absolutely-positioned children grow the root
      // without growing the slot (common in published card plugins).
      if (slot.firstChild) observer.observe(slot.firstChild);
    }
    setTimeout(function () { reportHeight(request.id, slot); }, 60);
    setTimeout(function () { reportHeight(request.id, slot); }, 400);
    document.documentElement.classList.add('arta-ready');
  }

  document.addEventListener('DOMContentLoaded', function () {
    post({ type: 'arta-ready' });
  });

  window.addEventListener('message', function (event) {
    var data = event.data;
    // The native bridge posts a quoted JSON string — accept both shapes.
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch (err) { return; }
    }
    if (!data || data.type !== 'arta-mount') return;
    mount(data);
  });
})();
