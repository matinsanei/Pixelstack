(function () {
    if (document.getElementById('pixelstack-auth-debugger')) return;

    const panel = document.createElement('div');
    panel.id = 'pixelstack-auth-debugger';
    panel.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 380px;
    background: #1e1e2e;
    color: #cdd6f4;
    border: 1px solid #313244;
    border-radius: 12px;
    padding: 16px;
    z-index: 999999;
    font-family: monospace;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    backdrop-filter: blur(10px);
    overflow: hidden;
  `;

    const header = document.createElement('div');
    header.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid #313244;
    padding-bottom: 8px;
    margin-bottom: 12px;
    font-weight: bold;
    color: #89b4fa;
  `;
    header.innerHTML = `
    <span>🕵️‍♂️ Auth Loop Debugger</span>
    <button id="auth-dbg-close" style="background:none;border:none;color:#f38ba8;cursor:pointer;font-size:16px;">×</button>
  `;
    panel.appendChild(header);

    const content = document.createElement('div');
    content.style.fontSize = '12px';
    content.style.lineHeight = '1.5';
    panel.appendChild(content);

    document.body.appendChild(panel);

    document.getElementById('auth-dbg-close').onclick = () => panel.remove();

    function parseJwt(token) {
        try {
            return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        } catch (e) {
            return null;
        }
    }

    function getCookie(name) {
        const value = `; ${document.cookie}`;
        const parts = value.split(`; ${name}=`);
        if (parts.length === 2) return parts.pop().split(';').shift();
        return null;
    }

    function update() {
        const token = getCookie('session-token');
        const parsed = token ? parseJwt(token) : null;
        const now = Math.floor(Date.now() / 1000);

        let status = '';
        let expInfo = '';

        if (!token) {
            status = '<span style="color:#f38ba8;">❌ No Cookie Found</span>';
        } else if (!parsed || !parsed.exp) {
            status = '<span style="color:#fab387;">⚠️ Invalid Token Payload</span>';
        } else {
            const isExpired = parsed.exp <= now;
            const timeLeft = parsed.exp - now;

            if (isExpired) {
                status = '<span style="color:#f38ba8;">❌ Token Expired</span>';
                expInfo = `Expired ${Math.abs(timeLeft)}s ago`;
            } else {
                status = '<span style="color:#a6e3a1;">✅ Token Valid</span>';
                expInfo = `Expires in ${timeLeft}s`;
            }
        }

        content.innerHTML = `
      <div style="margin-bottom:8px"><strong>Status:</strong> ${status}</div>
      <div style="margin-bottom:8px"><strong>Expiration:</strong> ${expInfo || 'N/A'}</div>
      <div style="margin-bottom:8px"><strong>Current URL:</strong> ${window.location.pathname}</div>
      
      <div style="margin-top:12px;padding-top:8px;border-top:1px dashed #313244;">
        <button id="auth-dbg-clear" style="background:#f38ba8;color:#11111b;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;font-size:11px;font-weight:bold;margin-right:8px;">
          Delete Cookie & Reload
        </button>
      </div>
    `;

        document.getElementById('auth-dbg-clear').onclick = () => {
            document.cookie = "session-token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
            window.location.reload();
        };
    }

    // Update every second
    update();
    setInterval(update, 1000);
})();
