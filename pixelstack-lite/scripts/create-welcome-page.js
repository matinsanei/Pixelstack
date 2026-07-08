#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createWelcomePage() {
  console.log('🎨 Creating welcome page for first-time setup...');
  
  const welcomeHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to PixelStack Lite! 🎉</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        
        .welcome-container {
            background: white;
            border-radius: 20px;
            padding: 40px;
            max-width: 800px;
            width: 100%;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
            text-align: center;
        }
        
        .logo {
            font-size: 48px;
            font-weight: bold;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin-bottom: 20px;
        }
        
        .congratulations {
            font-size: 32px;
            color: #2d3748;
            margin-bottom: 10px;
        }
        
        .subtitle {
            font-size: 18px;
            color: #718096;
            margin-bottom: 40px;
            line-height: 1.6;
        }
        
        .setup-steps {
            background: #f7fafc;
            border-radius: 12px;
            padding: 30px;
            margin-bottom: 40px;
            text-align: left;
        }
        
        .step {
            display: flex;
            align-items: flex-start;
            margin-bottom: 20px;
            padding-bottom: 20px;
            border-bottom: 1px solid #e2e8f0;
        }
        
        .step:last-child {
            border-bottom: none;
            margin-bottom: 0;
            padding-bottom: 0;
        }
        
        .step-number {
            background: #667eea;
            color: white;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            margin-right: 15px;
            flex-shrink: 0;
        }
        
        .step-content h3 {
            color: #2d3748;
            margin-bottom: 5px;
        }
        
        .step-content p {
            color: #718096;
            line-height: 1.5;
        }
        
        .credentials {
            background: #fffaf0;
            border: 2px solid #ed8936;
            border-radius: 12px;
            padding: 25px;
            margin-bottom: 30px;
            text-align: left;
        }
        
        .credentials h3 {
            color: #dd6b20;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        
        .credential-item {
            margin-bottom: 15px;
            padding: 15px;
            background: white;
            border-radius: 8px;
            border-left: 4px solid #ed8936;
        }
        
        .credential-label {
            font-weight: 600;
            color: #4a5568;
            margin-bottom: 5px;
            font-size: 14px;
        }
        
        .credential-value {
            font-family: 'Courier New', monospace;
            background: #f7fafc;
            padding: 10px;
            border-radius: 6px;
            border: 1px solid #e2e8f0;
            color: #2d3748;
            font-size: 16px;
            word-break: break-all;
        }
        
        .warning {
            color: #c53030;
            font-size: 14px;
            margin-top: 10px;
            padding: 10px;
            background: #fff5f5;
            border-radius: 6px;
            border-left: 4px solid #c53030;
        }
        
        .actions {
            display: flex;
            gap: 20px;
            justify-content: center;
            flex-wrap: wrap;
        }
        
        .btn {
            padding: 16px 32px;
            border-radius: 10px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.3s ease;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            border: none;
            min-width: 200px;
        }
        
        .btn-primary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }
        
        .btn-primary:hover {
            transform: translateY(-2px);
            box-shadow: 0 10px 25px rgba(102, 126, 234, 0.4);
        }
        
        .btn-secondary {
            background: #edf2f7;
            color: #4a5568;
            border: 2px solid #e2e8f0;
        }
        
        .btn-secondary:hover {
            background: #e2e8f0;
            transform: translateY(-2px);
        }
        
        .icon {
            font-size: 20px;
        }
        
        @media (max-width: 640px) {
            .welcome-container {
                padding: 25px;
            }
            
            .congratulations {
                font-size: 24px;
            }
            
            .actions {
                flex-direction: column;
            }
            
            .btn {
                width: 100%;
            }
        }
    </style>
</head>
<body>
    <div class="welcome-container">
        <div class="logo">PixelStack Lite</div>
        <h1 class="congratulations">🎉 Congratulations!</h1>
        <p class="subtitle">Your PixelStack Lite installation is complete and ready to use.<br>Let's create your first admin user to get started.</p>
        
        <div class="setup-steps">
            <div class="step">
                <div class="step-number">1</div>
                <div class="step-content">
                    <h3>Check Credentials</h3>
                    <p>Your admin credentials have been automatically generated. Save them securely below.</p>
                </div>
            </div>
            
            <div class="step">
                <div class="step-number">2</div>
                <div class="step-content">
                    <h3>Login to Admin Panel</h3>
                    <p>Use the credentials below to login to the admin dashboard.</p>
                </div>
            </div>
            
            <div class="step">
                <div class="step-number">3</div>
                <div class="step-content">
                    <h3>Change Password</h3>
                    <p>For security, change your password immediately after first login.</p>
                </div>
            </div>
        </div>
        
        <div class="credentials">
            <h3>🔐 Your Admin Credentials</h3>
            
            <div class="credential-item">
                <div class="credential-label">Email Address</div>
                <div class="credential-value" id="admin-email">admin@localhost</div>
            </div>
            
            <div class="credential-item">
                <div class="credential-label">Username</div>
                <div class="credential-value" id="admin-username">admin</div>
            </div>
            
            <div class="credential-item">
                <div class="credential-label">Password</div>
                <div class="credential-value" id="admin-password">AdminPass123</div>
            </div>
            
            <div class="warning">
                ⚠️ <strong>IMPORTANT:</strong> Save these credentials now! The password will not be shown again.
            </div>
        </div>
        
        <div class="actions">
            <a href="/admin" class="btn btn-primary">
                <span class="icon">🚀</span>
                Go to Admin Panel
            </a>
            
            <a href="/dashboard" class="btn btn-secondary">
                <span class="icon">📊</span>
                Open Dashboard
            </a>
            
            <a href="/" class="btn btn-secondary">
                <span class="icon">🌐</span>
                Visit Website
            </a>
        </div>
        
        <div style="margin-top: 30px; color: #a0aec0; font-size: 14px;">
            <p>Need help? Check out our <a href="https://docs.pixelstack.cloud" style="color: #667eea; text-decoration: none;">documentation</a> or <a href="https://github.com/pixelstack/lite/issues" style="color: #667eea; text-decoration: none;">report an issue</a>.</p>
        </div>
    </div>

    <script>
        // Get credentials from URL parameters or localStorage
        function loadCredentials() {
            const urlParams = new URLSearchParams(window.location.search);
            const storedCreds = localStorage.getItem('pixelstack_admin_creds');
            
            if (urlParams.has('email') || storedCreds) {
                const email = urlParams.get('email') || JSON.parse(storedCreds).email;
                const username = urlParams.get('username') || JSON.parse(storedCreds).username;
                const password = urlParams.get('password') || JSON.parse(storedCreds).password;
                
                document.getElementById('admin-email').textContent = email;
                document.getElementById('admin-username').textContent = username;
                document.getElementById('admin-password').textContent = password;
                
                // Save to localStorage for later
                localStorage.setItem('pixelstack_admin_creds', JSON.stringify({
                    email, username, password, timestamp: new Date().toISOString()
                }));
            }
            
            // Check if this is first visit
            const firstVisit = !localStorage.getItem('pixelstack_welcome_seen');
            if (firstVisit) {
                localStorage.setItem('pixelstack_welcome_seen', 'true');
                console.log('First time seeing welcome page');
            }
        }
        
        // Copy password to clipboard
        function setupCopyButtons() {
            const passwordElement = document.getElementById('admin-password');
            passwordElement.style.cursor = 'pointer';
            passwordElement.title = 'Click to copy password';
            
            passwordElement.addEventListener('click', function() {
                const password = this.textContent;
                navigator.clipboard.writeText(password).then(() => {
                    const originalText = this.textContent;
                    this.textContent = '✅ Copied!';
                    setTimeout(() => {
                        this.textContent = originalText;
                    }, 2000);
                }).catch(err => {
                    console.error('Failed to copy: ', err);
                });
            });
        }
        
        // Auto-redirect after 60 seconds
        function setupAutoRedirect() {
            setTimeout(() => {
                if (confirm('Ready to proceed to the admin panel?')) {
                    window.location.href = '/admin';
                }
            }, 60000);
        }
        
        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            loadCredentials();
            setupCopyButtons();
            setupAutoRedirect();
            
            // Log for debugging
            console.log('PixelStack Lite Welcome Page Loaded');
            console.log('Domain:', window.location.hostname);
            console.log('First-time setup complete');
        });
    </script>
</body>
</html>`;

  // Write to web frontend public directory
  const webPublicDir = path.join(__dirname, '..', 'packages', 'web', 'public');
  const welcomePath = path.join(webPublicDir, 'welcome.html');
  
  // Ensure directory exists
  fs.mkdirSync(webPublicDir, { recursive: true });
  
  // Write the file
  fs.writeFileSync(welcomePath, welcomeHtml);
  console.log(`✅ Welcome page created at: ${welcomePath}`);
  
  // Also create in admin panel for backup
  const adminPublicDir = path.join(__dirname, '..', 'packages', 'admin', 'public');
  if (fs.existsSync(adminPublicDir)) {
    const adminWelcomePath = path.join(adminPublicDir, 'welcome.html');
    fs.writeFileSync(adminWelcomePath, welcomeHtml);
    console.log(`✅ Welcome page also created in admin panel`);
  }
  
  // Create a simple redirect from root to welcome page
  const redirectHtml = `<!DOCTYPE html>
<html>
<head>
    <meta http-equiv="refresh" content="0; url=/welcome.html" />
</head>
<body>
    <p>Redirecting to welcome page...</p>
</body>
</html>`;
  
  const rootRedirectPath = path.join(webPublicDir, 'index.html');
  fs.writeFileSync(rootRedirectPath, redirectHtml);
  console.log(`✅ Root redirect created`);
  
  console.log('');
  console.log('🎉 Welcome page setup complete!');
  console.log('Users will see the welcome page when visiting the site for the first time.');
  console.log('The welcome page will automatically redirect to /welcome.html');
}

// Handle command line
const args = process.argv.slice(2);
const action = args[0];

if (action === 'create') {
  createWelcomePage();
} else {
  console.log('Usage: node create-welcome-page.js create');
  console.log('Creates a welcome page for first-time setup');
  process.exit(1);
}