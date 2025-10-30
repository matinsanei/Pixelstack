# Nginx Configuration - IgniteStack

## 📁 Architecture Overview

```
nginx/
├── nginx-clean.conf          # Main production-ready config (RECOMMENDED)
├── nginx.conf                # Legacy config (has duplicates - needs cleanup)
├── nginx.conf.backup         # Old backup
├── nginx.conf.duplicate-backup # Latest backup before cleanup
├── conf.d/                   # Modular configuration files
│   ├── proxy_params.conf     # Standard proxy headers
│   ├── websocket_params.conf # WebSocket/HMR support
│   ├── cors_params.conf      # CORS configuration
│   └── sse_params.conf       # Server-Sent Events (streaming)
└── README.md                 # This file
```

## 🎯 Design Philosophy

### ✅ DRY (Don't Repeat Yourself)
- تمام تنظیمات تکراری در فایل‌های جداگانه (`conf.d/`)
- استفاده از `include` برای بارگذاری تنظیمات مشترک
- یکبار تعریف، همه‌جا استفاده

### ✅ Separation of Concerns
- **proxy_params.conf**: تنظیمات پایه پروکسی
- **websocket_params.conf**: WebSocket و HMR
- **cors_params.conf**: CORS headers
- **sse_params.conf**: Server-Sent Events streaming

### ✅ Production Ready
- SSL/HTTPS template آماده
- Health check endpoint (`/nginx-health`)
- Performance optimizations
- Security headers
- Error handling

### ✅ Environment Flexible
- Development: تنظیمات ساده با کامنت‌های واضح
- Production: SSL, caching, compression

---

## 🚀 Quick Start

### 1️⃣ Switch to Clean Config

```bash
cd /home/matin/IgniteStack

# Backup current config
docker compose exec nginx cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.old

# Copy new config structure
docker compose cp nginx/nginx-clean.conf nginx:/etc/nginx/nginx.conf
docker compose cp nginx/conf.d/. nginx:/etc/nginx/conf.d/

# Test config
docker compose exec nginx nginx -t

# Reload nginx
docker compose restart nginx
```

### 2️⃣ Verify Everything Works

```bash
# Test main API
curl http://localhost/api/health

# Test nginx health
curl http://localhost/nginx-health

# Check logs
docker compose logs nginx --tail 50
```

---

## 📋 Common Scenarios

### Scenario 1: Running Admin Frontend in Development Mode (Port 4029)

**Current Setup:**
- Admin frontend running outside Docker: `http://192.168.183.128:4029/admin-panel/`
- Backend in Docker: `http://localhost:3000`
- **No nginx proxy needed** - CORS already configured in backend

**What to do:**
```bash
# Nothing! Just access directly:
http://192.168.183.128:4029/admin-panel/
```

**Backend CORS config** (already done in `apps/api/server.js`):
```javascript
const allowedOrigins = [
    'http://192.168.183.128:4029',  // ✅ Dev server
    // ... other origins
];
```

---

### Scenario 2: Running Admin Frontend in Docker

**Uncomment in `nginx-clean.conf`:**
```nginx
# Uncomment the upstream
upstream admin_frontend {
    server admin-frontend:80 max_fails=3 fail_timeout=30s;
    keepalive 16;
}

# Uncomment the location
location /admin-panel/ {
    proxy_pass http://admin_frontend/admin-panel/;
    include /etc/nginx/conf.d/proxy_params.conf;
}
```

**Then:**
```bash
docker compose up -d admin-frontend
docker compose restart nginx
```

**Access at:**
```
http://localhost/admin-panel/
```

---

### Scenario 3: Enable Strapi CMS

**Uncomment in `nginx-clean.conf`:**
```nginx
# Uncomment the upstream
upstream strapi {
    server strapi:1337 max_fails=3 fail_timeout=30s;
    keepalive 16;
}

# Uncomment the location blocks
location /strapi/ {
    proxy_pass http://strapi/strapi/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;
    proxy_buffering off;
    proxy_cache off;
}

location = /strapi {
    return 301 /strapi/;
}

location /admin/ {
    return 301 /strapi/admin/;
}
```

**Then:**
```bash
docker compose up -d strapi
docker compose restart nginx
```

---

### Scenario 4: Production with SSL

**Uncomment SSL server block in `nginx-clean.conf`:**
```nginx
server {
    listen 443 ssl http2;
    server_name ignitestack.com www.ignitestack.com;
    
    ssl_certificate /etc/letsencrypt/live/ignitestack.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/ignitestack.com/privkey.pem;
    # ... rest of SSL config
}

# Also uncomment HTTP to HTTPS redirect
server {
    listen 80;
    server_name ignitestack.com www.ignitestack.com;
    return 301 https://$server_name$request_uri;
}
```

**Get SSL certificate:**
```bash
docker compose run --rm certbot certonly --webroot \
    -w /var/www/certbot \
    -d ignitestack.com \
    -d www.ignitestack.com
```

---

## 🔧 Configuration Files Explained

### `proxy_params.conf`
استفاده برای **تمام** proxy locationها:
```nginx
location /api/ {
    proxy_pass http://custom_api/api/;
    include /etc/nginx/conf.d/proxy_params.conf;  # ← Standard headers
}
```

### `websocket_params.conf`
برای سرویس‌هایی که WebSocket دارن (Vite HMR, Live Reload):
```nginx
location /server/ {
    proxy_pass http://serverfrontend/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;  # ← WebSocket support
}
```

### `cors_params.conf`
فقط برای API endpoints که CORS نیاز دارن:
```nginx
location /api/ {
    proxy_pass http://custom_api/api/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/cors_params.conf;  # ← CORS headers
}
```

### `sse_params.conf`
برای Server-Sent Events (مثل streaming logs):
```nginx
location /api/docker/logs/ {
    proxy_pass http://custom_api/api/docker/logs/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/cors_params.conf;
    include /etc/nginx/conf.d/sse_params.conf;  # ← SSE config
}
```

---

## 🎨 Upstream Services Map

| Service | Port | Upstream Name | Purpose |
|---------|------|---------------|---------|
| custom-api | 3000 | `custom_api` | Main backend API |
| web-frontend | 3001 | `web_frontend` | Next.js main frontend |
| serverfrontend | 5173 | `serverfrontend` | Server control panel (Vite) |
| admin-frontend | 80 | `admin_frontend` | Admin panel (when in Docker) |
| strapi | 1337 | `strapi` | Strapi CMS (optional) |
| saleor-api | 8000 | `saleor_api` | Saleor e-commerce API |
| saleor-dashboard | 80 | `saleor_dashboard` | Saleor admin dashboard |

---

## 🐛 Troubleshooting

### Problem: `host not found in upstream`

**Cause:** سرویس در docker-compose اجرا نیست

**Solution:**
```bash
# Check running services
docker compose ps

# If service is stopped, either:
# 1. Start it:
docker compose up -d <service-name>

# 2. Or comment out the upstream in nginx-clean.conf:
# upstream admin_frontend {
#     server admin-frontend:80;
# }
```

---

### Problem: `duplicate location "/api/"`

**Cause:** location block تکراری در کانفیگ

**Solution:**
```bash
# Use the clean config:
cp nginx/nginx-clean.conf nginx/nginx.conf
docker compose restart nginx
```

---

### Problem: CORS errors in browser

**Check 1: Backend CORS config**
```javascript
// apps/api/server.js
const allowedOrigins = [
    'http://192.168.183.128:4029',  // Dev frontend
    'http://192.168.183.128',
    'http://localhost',
];
```

**Check 2: Nginx CORS (if using proxy)**
```nginx
location /api/ {
    include /etc/nginx/conf.d/cors_params.conf;  # ✅ Include this
}
```

**Check 3: Browser DevTools**
```
Network → Request Headers → Origin: http://192.168.183.128:4029
Response Headers → Access-Control-Allow-Origin: http://192.168.183.128:4029
```

---

### Problem: Nginx keeps restarting

**Check config syntax:**
```bash
docker compose exec nginx nginx -t
```

**Check logs:**
```bash
docker compose logs nginx --tail 50
```

**Common issues:**
- Missing upstream (service not running)
- Duplicate location blocks
- Invalid include path

---

## 📊 Performance Tuning

### For High Traffic (Production):

**Edit `nginx-clean.conf`:**
```nginx
events {
    worker_connections 4096;  # Increase from 2048
    use epoll;
    multi_accept on;
}

http {
    keepalive_requests 1000;  # Increase from 100
    
    upstream custom_api {
        server custom-api:3000;
        keepalive 64;  # Increase from 32
    }
}
```

### For Low Memory (Development):

```nginx
events {
    worker_connections 512;  # Decrease
}

http {
    gzip_comp_level 3;  # Lower compression (faster, less CPU)
    
    upstream custom_api {
        server custom-api:3000;
        keepalive 8;  # Lower keepalive
    }
}
```

---

## 🔐 Security Best Practices

### ✅ Already Configured:
- `server_tokens off` - Hide nginx version
- `X-Frame-Options` - Prevent clickjacking
- `X-Content-Type-Options` - Prevent MIME sniffing
- `X-XSS-Protection` - XSS protection

### 🔒 Additional (Production):
```nginx
# Rate limiting
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;

location /api/ {
    limit_req zone=api_limit burst=20 nodelay;
    # ... rest of config
}

# IP whitelist (if needed)
location /admin-panel/ {
    allow 192.168.183.0/24;
    deny all;
    # ... rest of config
}
```

---

## 📝 Maintenance Checklist

### Before Making Changes:
```bash
# 1. Backup current config
docker compose exec nginx cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.backup-$(date +%Y%m%d)

# 2. Test new config
docker compose exec nginx nginx -t

# 3. Reload (not restart - zero downtime)
docker compose exec nginx nginx -s reload

# 4. Monitor logs
docker compose logs nginx -f
```

### Regular Maintenance:
```bash
# Clean old logs (monthly)
docker compose exec nginx sh -c "truncate -s 0 /var/log/nginx/access.log"
docker compose exec nginx sh -c "truncate -s 0 /var/log/nginx/error.log"

# Check performance
docker stats nginx

# Update nginx image (quarterly)
docker compose pull nginx
docker compose up -d nginx
```

---

## 🎓 Learning Resources

### Understanding Nginx Directives:
- `proxy_pass` - Backend server address
- `proxy_set_header` - Forward headers to backend
- `upstream` - Define backend server groups
- `include` - Include external config files
- `location` - URL path matching

### Matching Priority (Highest to Lowest):
1. `location = /exact/path` - Exact match
2. `location ^~ /prefix/` - Preferential prefix
3. `location ~ regex` - Regex (case-sensitive)
4. `location ~* regex` - Regex (case-insensitive)
5. `location /prefix/` - Prefix match

### Example:
```nginx
location = /api/health { }       # Priority 1: /api/health only
location ^~ /api/ { }            # Priority 2: /api/* (preferred)
location ~ \.php$ { }            # Priority 3: *.php files
location / { }                   # Priority 4: Fallback for all
```

---

## 💡 Tips & Tricks

### Quick Test Without Restarting:
```bash
# Test if nginx can parse config
docker compose exec nginx nginx -t

# Reload config without downtime
docker compose exec nginx nginx -s reload
```

### View Effective Configuration:
```bash
# See what nginx actually loaded
docker compose exec nginx nginx -T
```

### Debug Specific Request:
```bash
# Enable debug for specific IP
error_log /var/log/nginx/error.log debug;

# Or in specific location:
location /api/ {
    error_log /var/log/nginx/api_debug.log debug;
    # ...
}
```

### Monitor Real-time Connections:
```bash
# Watch active connections
watch -n 1 'docker compose exec nginx ss -s'
```

---

## 🚨 Emergency Recovery

### If Nginx Won't Start:

**Option 1: Revert to Backup**
```bash
docker compose exec nginx cp /etc/nginx/nginx.conf.backup /etc/nginx/nginx.conf
docker compose restart nginx
```

**Option 2: Use Minimal Config**
```bash
# Copy minimal working config
cat > /tmp/nginx-minimal.conf << 'EOF'
events { worker_connections 1024; }
http {
    server {
        listen 80;
        location / {
            return 200 "Nginx is alive\n";
        }
    }
}
EOF

docker compose cp /tmp/nginx-minimal.conf nginx:/etc/nginx/nginx.conf
docker compose restart nginx
```

**Option 3: Start Fresh**
```bash
# Recreate nginx container
docker compose stop nginx
docker compose rm -f nginx
docker compose up -d nginx

# Then copy clean config
docker compose cp nginx/nginx-clean.conf nginx:/etc/nginx/nginx.conf
docker compose restart nginx
```

---

## 📞 Support

### Check Status:
```bash
# All services
docker compose ps

# Nginx specifically
docker compose ps nginx

# Nginx logs
docker compose logs nginx --tail 100 -f
```

### Common Commands:
```bash
# Restart nginx
docker compose restart nginx

# Stop nginx
docker compose stop nginx

# View config inside container
docker compose exec nginx cat /etc/nginx/nginx.conf

# Access nginx shell
docker compose exec nginx sh
```

---

## 📚 Further Reading

- [Nginx Official Docs](https://nginx.org/en/docs/)
- [Nginx Reverse Proxy Guide](https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/)
- [WebSocket Proxying](https://nginx.org/en/docs/http/websocket.html)
- [CORS on Nginx](https://enable-cors.org/server_nginx.html)

---

**Created:** October 30, 2025  
**Version:** 2.0  
**Maintainer:** IgniteStack Team
