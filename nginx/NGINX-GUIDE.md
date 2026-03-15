---

# Nginx Configuration – PixelStack

## 📁 Architecture Overview

```
nginx/
├── nginx-clean.conf            # Primary production-ready configuration (RECOMMENDED)
├── nginx.conf                  # Legacy configuration (contains duplicates – requires cleanup)
├── nginx.conf.backup           # Historical backup
├── nginx.conf.duplicate-backup # Backup created prior to configuration cleanup
├── conf.d/                     # Modular configuration fragments
│   ├── proxy_params.conf       # Standard reverse proxy headers
│   ├── websocket_params.conf   # WebSocket and HMR support
│   ├── cors_params.conf        # CORS configuration
│   └── sse_params.conf         # Server‑Sent Events (streaming support)
└── README.md                   # This document
```

---

# 🎯 Design Philosophy

## ✅ DRY (Don't Repeat Yourself)

- All repeated configuration directives are extracted into reusable files under `conf.d/`
- Shared settings are loaded via `include` directives
- Configuration is defined **once and reused consistently across locations**

---

## ✅ Separation of Concerns

Each configuration file is responsible for a single functional domain:

- **proxy_params.conf**  
  Core reverse proxy headers and forwarding configuration

- **websocket_params.conf**  
  WebSocket and Hot Module Reload (HMR) support

- **cors_params.conf**  
  Cross-Origin Resource Sharing headers

- **sse_params.conf**  
  Server‑Sent Events streaming configuration

This structure improves **maintainability, readability, and extensibility**.

---

## ✅ Production‑Ready Design

The configuration is designed with production deployments in mind and includes:

- SSL / HTTPS configuration templates
- Dedicated **health check endpoint** (`/nginx-health`)
- Performance optimizations
- Security headers
- Structured error handling

---

## ✅ Environment Flexibility

The configuration supports multiple environments:

**Development**

- Simplified configuration
- Clear comments
- Minimal overhead

**Production**

- SSL termination
- HTTP caching
- Compression
- Enhanced security policies

---

# 🚀 Quick Start

## 1️⃣ Switch to the Clean Configuration

```bash
cd /home/matin/PixelStack

# Backup the current configuration
docker compose exec nginx cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.old

# Copy the new configuration structure
docker compose cp nginx/nginx-clean.conf nginx:/etc/nginx/nginx.conf
docker compose cp nginx/conf.d/. nginx:/etc/nginx/conf.d/

# Validate configuration
docker compose exec nginx nginx -t

# Reload nginx
docker compose restart nginx
```

---

## 2️⃣ Verify System Health

```bash
# Test backend API
curl http://localhost/api/health

# Test nginx health endpoint
curl http://localhost/nginx-health

# Inspect nginx logs
docker compose logs nginx --tail 50
```

---

# 📋 Common Deployment Scenarios

---

# Scenario 1: Admin Frontend Running in Development Mode (Port 4029)

**Current Architecture**

- Admin frontend running outside Docker  
  `http://192.168.183.128:4029/admin-panel/`

- Backend running in Docker  
  `http://localhost:3000`

In this setup, **Nginx proxying is not required**, because CORS is already configured on the backend.

---

### Action Required

No configuration changes are necessary.

Access the admin panel directly:

```
http://192.168.183.128:4029/admin-panel/
```

---

### Backend CORS Configuration

Defined in:

```
apps/api/server.js
```

Example:

```javascript
const allowedOrigins = [
    'http://192.168.183.128:4029',  // Development frontend
    // ... other origins
];
```

---

# Scenario 2: Admin Frontend Running Inside Docker

Uncomment the following blocks in `nginx-clean.conf`.

### Upstream Definition

```nginx
upstream admin_frontend {
    server admin-frontend:80 max_fails=3 fail_timeout=30s;
    keepalive 16;
}
```

---

### Location Block

```nginx
location /admin-panel/ {
    proxy_pass http://admin_frontend/admin-panel/;
    include /etc/nginx/conf.d/proxy_params.conf;
}
```

---

### Start the Service

```bash
docker compose up -d admin-frontend
docker compose restart nginx
```

---

### Access URL

```
http://localhost/admin-panel/
```

---

# Scenario 3: Enable Strapi CMS

Uncomment the following configuration blocks.

### Upstream

```nginx
upstream strapi {
    server strapi:1337 max_fails=3 fail_timeout=30s;
    keepalive 16;
}
```

---

### Routing Configuration

```nginx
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

---

### Deploy

```bash
docker compose up -d strapi
docker compose restart nginx
```

---

# Scenario 4: Production Deployment with SSL

Enable the SSL server block in `nginx-clean.conf`.

```nginx
server {
    listen 443 ssl http2;
    server_name pixelstack.com www.pixelstack.com;

    ssl_certificate /etc/letsencrypt/live/pixelstack.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/pixelstack.com/privkey.pem;
}
```

---

### HTTP → HTTPS Redirect

```nginx
server {
    listen 80;
    server_name pixelstack.com www.pixelstack.com;
    return 301 https://$server_name$request_uri;
}
```

---

### Obtain SSL Certificate

```bash
docker compose run --rm certbot certonly --webroot \
    -w /var/www/certbot \
    -d pixelstack.com \
    -d www.pixelstack.com
```

---

# 🔧 Configuration Files Explained

---

# `proxy_params.conf`

Used in **all reverse proxy locations**.

Example:

```nginx
location /api/ {
    proxy_pass http://custom_api/api/;
    include /etc/nginx/conf.d/proxy_params.conf;
}
```

Provides:

- Forwarded headers
- Client IP forwarding
- Standard proxy settings

---

# `websocket_params.conf`

Required for services using **WebSocket connections**, such as:

- Vite HMR
- Live reload systems
- Real‑time dashboards

Example:

```nginx
location /server/ {
    proxy_pass http://serverfrontend/;
    include /etc/nginx/conf.d/proxy_params.conf;
    include /etc/nginx/conf.d/websocket_params.conf;
}
```

---

# `cors_params.conf`

Adds required **CORS headers** for API endpoints.

Example:

```nginx
location /api/ {
    proxy_pass http://custom_api/api/;
    include /etc/nginx/conf.d/cors_params.conf;
}
```

---

# `sse_params.conf`

Used for **Server‑Sent Events streaming** endpoints.

Example:

```nginx
location /api/docker/logs/ {
    proxy_pass http://custom_api/api/docker/logs/;
    include /etc/nginx/conf.d/sse_params.conf;
}
```

---

# 🎨 Upstream Services Map

| Service | Port | Upstream Name | Purpose |
|------|------|------|------|
| custom-api | 3000 | `custom_api` | Primary backend API |
| web-frontend | 3001 | `web_frontend` | Main Next.js frontend |
| serverfrontend | 5173 | `serverfrontend` | Server control panel (Vite) |
| admin-frontend | 80 | `admin_frontend` | Admin panel (Docker deployment) |
| strapi | 1337 | `strapi` | Headless CMS |
| saleor-api | 8000 | `saleor_api` | Saleor e‑commerce API |
| saleor-dashboard | 80 | `saleor_dashboard` | Saleor admin dashboard |

---

# 🐛 Troubleshooting

## Error: `host not found in upstream`

Cause:

The referenced service is **not running in Docker Compose**.

Solution:

```bash
docker compose ps
docker compose up -d <service-name>
```

Or temporarily disable the upstream configuration.

---

## Error: `duplicate location "/api/"`

Cause:

Multiple location blocks exist for the same route.

Solution:

Use the clean configuration:

```bash
cp nginx/nginx-clean.conf nginx/nginx.conf
docker compose restart nginx
```

---

## CORS Errors in Browser

Check the following:

### Backend CORS

```
apps/api/server.js
```

### Nginx CORS

```nginx
include /etc/nginx/conf.d/cors_params.conf;
```

### Browser DevTools

Inspect:

```
Request Header → Origin
Response Header → Access-Control-Allow-Origin
```

---

# 📊 Performance Tuning

## High Traffic Production

```nginx
events {
    worker_connections 4096;
    use epoll;
    multi_accept on;
}

http {
    keepalive_requests 1000;

    upstream custom_api {
        server custom-api:3000;
        keepalive 64;
    }
}
```

---

## Low Resource Development

```nginx
events {
    worker_connections 512;
}

http {
    gzip_comp_level 3;

    upstream custom_api {
        keepalive 8;
    }
}
```

---

# 🔐 Security Best Practices

### Already Implemented

- `server_tokens off`
- `X-Frame-Options`
- `X-Content-Type-Options`
- `X-XSS-Protection`

---

### Additional Production Hardening

Rate limiting example:

```nginx
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;

location /api/ {
    limit_req zone=api_limit burst=20 nodelay;
}
```

IP Whitelisting:

```nginx
location /admin-panel/ {
    allow 192.168.183.0/24;
    deny all;
}
```

---

# 📝 Maintenance Checklist

## Before Configuration Changes

```bash
docker compose exec nginx cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.backup-$(date +%Y%m%d)

docker compose exec nginx nginx -t

docker compose exec nginx nginx -s reload

docker compose logs nginx -f
```

---

## Regular Maintenance

```bash
docker compose exec nginx truncate -s 0 /var/log/nginx/access.log
docker compose exec nginx truncate -s 0 /var/log/nginx/error.log

docker stats nginx

docker compose pull nginx
docker compose up -d nginx
```

---

# 🚨 Emergency Recovery

If nginx fails to start:

### Option 1 — Restore Backup

```bash
docker compose exec nginx cp /etc/nginx/nginx.conf.backup /etc/nginx/nginx.conf
docker compose restart nginx
```

---

### Option 2 — Minimal Recovery Config

```nginx
events { worker_connections 1024; }

http {
    server {
        listen 80;

        location / {
            return 200 "Nginx is alive\n";
        }
    }
}
```

---

### Option 3 — Recreate Container

```bash
docker compose stop nginx
docker compose rm -f nginx
docker compose up -d nginx
```

---

# 📞 Support

Check service status:

```bash
docker compose ps
docker compose logs nginx --tail 100 -f
```

---

# 📚 Further Reading

- Nginx Official Documentation  
- Nginx Reverse Proxy Guide  
- WebSocket Proxying Guide  
- CORS Configuration for Nginx  

---

**Created:** October 30, 2025  
**Version:** 2.0  
**Maintainer:** PixelStack Engineering Team

---