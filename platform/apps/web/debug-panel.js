/**
 * PixelStack PLP Back-Navigation Debugger
 * ========================================
 * Paste this entire script into the browser console and press Enter.
 * A floating panel will appear showing real-time diagnostics.
 *
 * HOW TO USE:
 *  1. Paste script → panel appears bottom-right
 *  2. Scroll the product list & load more chunks
 *  3. Click a product (navigate to PDP)
 *  4. Press Back
 *  5. Watch the panel for CACHE HIT / CACHE MISS and all fetch calls
 */

(function () {
    'use strict';

    // ─── Remove previous instance ───────────────────────────────────────────────
    const prev = document.getElementById('__plp_debug_panel__');
    if (prev) prev.remove();

    // ─── State ──────────────────────────────────────────────────────────────────
    const log = [];
    let fetchCount = 0;
    let productFetchCount = 0;

    // ─── Panel HTML ─────────────────────────────────────────────────────────────
    const panel = document.createElement('div');
    panel.id = '__plp_debug_panel__';
    panel.style.cssText = `
    position: fixed;
    bottom: 16px;
    right: 16px;
    width: 420px;
    max-height: 90vh;
    background: #0d1117;
    color: #e6edf3;
    font-family: 'Menlo', 'Consolas', monospace;
    font-size: 11px;
    border-radius: 10px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.6);
    z-index: 99999;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    border: 1px solid #30363d;
    resize: both;
    min-width: 320px;
  `;

    panel.innerHTML = `
    <div id="__plp_h__" style="
      background: #161b22;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: move;
      border-bottom: 1px solid #30363d;
      user-select: none;
    ">
      <span style="font-weight:700; font-size:12px; color:#58a6ff;">
        🔍 PLP Debug Panel
      </span>
      <div style="display:flex; gap:8px; align-items:center;">
        <span id="__plp_status__" style="
          background:#1f6feb; color:#fff; border-radius:20px;
          padding:2px 10px; font-size:10px; font-weight:700;
        ">IDLE</span>
        <button id="__plp_clear__" style="
          background:#21262d; color:#e6edf3; border:1px solid #30363d;
          border-radius:6px; padding:3px 10px; cursor:pointer; font-size:11px;
        ">Clear</button>
        <button id="__plp_close__" style="
          background:#21262d; color:#e6edf3; border:1px solid #30363d;
          border-radius:6px; padding:3px 8px; cursor:pointer; font-size:11px;
        ">✕</button>
      </div>
    </div>

    <!-- Metrics Bar -->
    <div style="
      display:flex; gap:0; background:#0d1117;
      border-bottom: 1px solid #30363d;
    ">
      <div style="flex:1; padding:8px 10px; border-right:1px solid #30363d;">
        <div style="color:#8b949e; font-size:9px; text-transform:uppercase; letter-spacing:.5px">Product Fetches</div>
        <div id="__plp_m_pf__" style="color:#f85149; font-size:18px; font-weight:700;">0</div>
      </div>
      <div style="flex:1; padding:8px 10px; border-right:1px solid #30363d;">
        <div style="color:#8b949e; font-size:9px; text-transform:uppercase; letter-spacing:.5px">Cache Status</div>
        <div id="__plp_m_cs__" style="color:#8b949e; font-size:13px; font-weight:700;">—</div>
      </div>
      <div style="flex:1; padding:8px 10px; border-right:1px solid #30363d;">
        <div style="color:#8b949e; font-size:9px; text-transform:uppercase; letter-spacing:.5px">Scroll Y</div>
        <div id="__plp_m_sy__" style="color:#79c0ff; font-size:13px; font-weight:700;">0</div>
      </div>
      <div style="flex:1; padding:8px 10px;">
        <div style="color:#8b949e; font-size:9px; text-transform:uppercase; letter-spacing:.5px">URL</div>
        <div id="__plp_m_url__" style="color:#d2a8ff; font-size:9px; word-break:break-all; line-height:1.3; margin-top:2px;">—</div>
      </div>
    </div>

    <!-- SessionStorage inspector -->
    <div style="
      background:#161b22; padding:8px 14px;
      border-bottom: 1px solid #30363d;
    ">
      <div style="color:#8b949e; font-size:9px; text-transform:uppercase; letter-spacing:.5px; margin-bottom:4px;">
        SessionStorage / Module Store
      </div>
      <div id="__plp_ss__" style="word-break:break-all; color:#3fb950; line-height:1.5; font-size:10px;">Scanning…</div>
    </div>

    <!-- Event log -->
    <div style="flex:1; overflow-y:auto; padding:8px 0;" id="__plp_log__">
      <div style="color:#8b949e; text-align:center; padding:20px; font-size:10px;">
        Waiting for events…
      </div>
    </div>

    <!-- Footer -->
    <div style="
      padding:6px 14px; background:#161b22; border-top:1px solid #30363d;
      color:#8b949e; font-size:9px;
    ">
      🟢 Intercepting: fetch · XHR · popstate · history · scroll
    </div>
  `;
    document.body.appendChild(panel);

    // ─── Element refs ────────────────────────────────────────────────────────────
    const $log = panel.querySelector('#__plp_log__');
    const $pf = panel.querySelector('#__plp_m_pf__');
    const $cs = panel.querySelector('#__plp_m_cs__');
    const $sy = panel.querySelector('#__plp_m_sy__');
    const $url = panel.querySelector('#__plp_m_url__');
    const $ss = panel.querySelector('#__plp_m_ss__');
    const $stat = panel.querySelector('#__plp_status__');

    panel.querySelector('#__plp_close__').onclick = () => panel.remove();
    panel.querySelector('#__plp_clear__').onclick = () => {
        $log.innerHTML = '<div style="color:#8b949e; text-align:center; padding:12px;">Cleared</div>';
        log.length = 0;
        productFetchCount = 0;
        $pf.textContent = '0';
        $pf.style.color = '#3fb950';
    };

    // ─── Draggable ───────────────────────────────────────────────────────────────
    const header = panel.querySelector('#__plp_h__');
    let dragging = false, dx = 0, dy = 0;
    header.addEventListener('mousedown', (e) => {
        dragging = true;
        dx = e.clientX - panel.getBoundingClientRect().left;
        dy = e.clientY - panel.getBoundingClientRect().top;
    });
    document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        panel.style.left = (e.clientX - dx) + 'px';
        panel.style.top = (e.clientY - dy) + 'px';
        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
    });
    document.addEventListener('mouseup', () => { dragging = false; });

    // ─── Helpers ─────────────────────────────────────────────────────────────────
    const now = () => new Date().toISOString().slice(11, 23);

    const COLORS = {
        fetch: '#79c0ff',
        nav: '#d2a8ff',
        cache: '#3fb950',
        miss: '#f85149',
        warn: '#e3b341',
        scroll: '#8b949e',
        info: '#8b949e',
    };

    function addLog(type, msg, detail) {
        const entry = { t: now(), type, msg, detail };
        log.push(entry);
        const div = document.createElement('div');
        div.style.cssText = `
      padding: 4px 14px;
      border-bottom: 1px solid #21262d;
      display: flex;
      gap: 8px;
      align-items: baseline;
    `;
        div.innerHTML = `
      <span style="color:#8b949e; flex-shrink:0;">${entry.t}</span>
      <span style="color:${COLORS[type] || '#e6edf3'}; font-weight:600; flex-shrink:0;">[${type.toUpperCase()}]</span>
      <span style="color:#e6edf3; word-break:break-all; flex:1;">${msg}</span>
      ${detail ? `<span style="color:#8b949e; margin-left:4px; font-size:9px; flex-shrink:0;">${detail}</span>` : ''}
    `;
        // Remove placeholder
        const placeholder = $log.querySelector('div');
        if (placeholder && placeholder.textContent.includes('Waiting')) placeholder.remove();
        $log.appendChild(div);
        $log.scrollTop = $log.scrollHeight;
    }

    function setStatus(text, color) {
        $stat.textContent = text;
        $stat.style.background = color || '#1f6feb';
    }

    function updateUrl() {
        $url.textContent = window.location.pathname + (window.location.search || '');
    }

    // ─── SessionStorage scanner ──────────────────────────────────────────────────
    function scanStorage() {
        const ssPanel = panel.querySelector('#__plp_ss__');
        try {
            const raw = sessionStorage.getItem('pixelstack_plp_cache_v1');
            if (raw) {
                const all = JSON.parse(raw);
                const keys = Object.keys(all);
                const lines = keys.map(k => {
                    const e = all[k];
                    const age = Math.round((Date.now() - (e.timestamp || 0)) / 1000);
                    return `<span style="color:#d2a8ff">${k.slice(0, 40)}</span> → <span style="color:#3fb950">${e.products?.length || 0} products, page ${e.page}, scrollY ${e.scrollY}, age ${age}s</span>`;
                });
                ssPanel.innerHTML = lines.join('<br>') || '<span style="color:#8b949e">Empty</span>';
                // Check if current URL has a cache entry
                const curKey = window.location.pathname + (window.location.search || '');
                const hit = keys.some(k => k === curKey || k === curKey + '?' || k.startsWith(window.location.pathname));
                $cs.textContent = hit ? 'HIT ✓' : 'MISS ✗';
                $cs.style.color = hit ? '#3fb950' : '#f85149';
                addLog(hit ? 'cache' : 'miss', hit ? 'sessionStorage CACHE HIT' : 'sessionStorage CACHE MISS', `url=${curKey}`);
            } else {
                ssPanel.innerHTML = '<span style="color:#f85149">sessionStorage: pixelstack_plp_cache_v1 = NULL</span>';
                $cs.textContent = 'MISS ✗';
                $cs.style.color = '#f85149';
                addLog('miss', 'sessionStorage key NOT FOUND', 'pixelstack_plp_cache_v1');
            }
        } catch (e) {
            ssPanel.innerHTML = `<span style="color:#f85149">sessionStorage ERROR: ${e.message}</span>`;
            addLog('warn', `sessionStorage error: ${e.message}`);
        }
    }

    // ─── Intercept fetch ─────────────────────────────────────────────────────────
    const origFetch = window.fetch;
    window.fetch = function (...args) {
        const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || '?';
        const method = args[1]?.method || 'GET';
        const isProduct = url.includes('/api/products');
        const isFilter = url.includes('/api/filters');
        const isLayout = url.includes('/api/layout');

        if (isProduct || isFilter || isLayout) {
            fetchCount++;
            if (isProduct) {
                productFetchCount++;
                $pf.textContent = productFetchCount;
                $pf.style.color = productFetchCount > 1 ? '#f85149' : '#3fb950';
                const body = args[1]?.body;
                let bodyInfo = '';
                try { const b = JSON.parse(body); bodyInfo = `page=${b.after ? 'append' : 'fresh'} first=${b.first}`; } catch { }
                addLog('fetch', `${method} ${url.split('/api/')[1]}`, bodyInfo);
                setStatus('FETCHING', '#e3b341');
            } else {
                addLog('fetch', `${method} ${url.split('/api/')[1] || url}`, '');
            }
        }

        return origFetch.apply(this, args).then(res => {
            if (isProduct) {
                const status = res.status;
                addLog(status === 200 ? 'cache' : 'miss', `← ${status} /api/products`, `${status === 200 ? 'OK' : 'ERR'}`);
                setStatus('IDLE', '#1f6feb');
            }
            return res;
        }).catch(err => {
            if (isProduct) addLog('miss', `✕ fetch error: ${err.message}`);
            throw err;
        });
    };

    // ─── Intercept XHR ───────────────────────────────────────────────────────────
    const origXHROpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
        if (String(url).includes('/api/products')) {
            this.addEventListener('load', () => {
                productFetchCount++;
                $pf.textContent = productFetchCount;
                addLog('fetch', `XHR ${method} /api/products`, `status=${this.status}`);
            });
        }
        return origXHROpen.apply(this, arguments);
    };

    // ─── Intercept history ───────────────────────────────────────────────────────
    const origPushState = history.pushState;
    const origReplaceState = history.replaceState;

    history.pushState = function (...args) {
        addLog('nav', `history.pushState → ${args[2] || window.location.href}`, '');
        updateUrl();
        return origPushState.apply(this, args);
    };
    history.replaceState = function (...args) {
        addLog('nav', `history.replaceState → ${args[2] || window.location.href}`, '');
        updateUrl();
        return origReplaceState.apply(this, args);
    };

    // ─── popstate (Back/Forward button) ──────────────────────────────────────────
    window.addEventListener('popstate', (e) => {
        setStatus('POPSTATE', '#d2a8ff');
        updateUrl();
        addLog('nav', `⬅ POPSTATE (Back/Forward)`, `url=${window.location.pathname}${window.location.search}`);

        // Delay to let React re-render, then check cache
        setTimeout(() => {
            addLog('info', `  URL after settle: ${window.location.href}`, '');
            scanStorage(); // check if cache was hit
        }, 300);
        setTimeout(() => {
            addLog('info', `  Product fetches so far: ${productFetchCount}`, productFetchCount > 0 ? '⚠ Fetching means cache MISS' : '✓ No fetch = cache HIT');
            if (productFetchCount > 0) {
                setStatus('MISS!', '#f85149');
            } else {
                setStatus('HIT ✓', '#3fb950');
            }
        }, 1500);
    });

    // ─── Scroll tracking ─────────────────────────────────────────────────────────
    let lastScrollLog = 0;
    window.addEventListener('scroll', () => {
        $sy.textContent = Math.round(window.scrollY);
        const now2 = Date.now();
        if (now2 - lastScrollLog > 2000) {
            lastScrollLog = now2;
            addLog('scroll', `Scroll Y = ${Math.round(window.scrollY)}`, '');
        }
    }, { passive: true });

    // ─── Initial state ───────────────────────────────────────────────────────────
    updateUrl();
    scanStorage();
    addLog('info', `Panel ready. Loaded on: ${window.location.pathname}`, `Firefox=${navigator.userAgent.includes('Firefox')}`);
    addLog('info', `sessionStorage available: ${!!window.sessionStorage}`, '');
    addLog('info', `Now: scroll down, load chunks, click product, press Back`, '');

    // Refresh storage display every 3s
    setInterval(() => {
        $sy.textContent = Math.round(window.scrollY);
        const ssPanel = panel.querySelector('#__plp_ss__');
        if (ssPanel) {
            try {
                const raw = sessionStorage.getItem('pixelstack_plp_cache_v1');
                if (raw) {
                    const all = JSON.parse(raw);
                    const keys = Object.keys(all);
                    const lines = keys.map(k => {
                        const e = all[k];
                        const age = Math.round((Date.now() - (e.timestamp || 0)) / 1000);
                        return `<span style="color:#d2a8ff">${k.slice(0, 35)}</span>→<span style="color:#3fb950">${e.products?.length || 0}p scrollY:${e.scrollY} age:${age}s</span>`;
                    });
                    ssPanel.innerHTML = '<b style="color:#58a6ff">SS:</b> ' + (lines.join(' | ') || 'empty');
                } else {
                    ssPanel.innerHTML = '<b style="color:#f85149">SS: NULL</b> (no sessionStorage cache found)';
                }
            } catch { }
        }
    }, 3000);

    console.log('%c🔍 PLP Debug Panel active', 'color:#58a6ff; font-weight:bold; font-size:14px;');
    console.log('Panel is in the bottom-right corner. Start navigating!');
})();
