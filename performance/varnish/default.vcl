# ═══════════════════════════════════════════════════════════════════════════════
# Varnish Cache Configuration - Ultra High Performance HTTP Cache
# Target: 700K Concurrent Users with <10ms response time
# ═══════════════════════════════════════════════════════════════════════════════

vcl 4.1;

import std;
import directors;

# Backend definitions - Next.js cluster
backend nextjs1 {
    .host = "web-frontend";
    .port = "3000";
    .connect_timeout = 5s;
    .first_byte_timeout = 30s;
    .between_bytes_timeout = 5s;
    .max_connections = 10000;
    .probe = {
        .url = "/health";
        .interval = 30s;
        .timeout = 5s;
        .window = 5;
        .threshold = 2;
    }
}

backend nextjs2 {
    .host = "web-frontend";
    .port = "3000";
    .connect_timeout = 5s;
    .first_byte_timeout = 30s;
    .between_bytes_timeout = 5s;
    .max_connections = 10000;
    .probe = {
        .url = "/health";
        .interval = 30s;
        .timeout = 5s;
        .window = 5;
        .threshold = 2;
    }
}

backend nextjs3 {
    .host = "web-frontend";
    .port = "3000";
    .connect_timeout = 5s;
    .first_byte_timeout = 30s;
    .between_bytes_timeout = 5s;
    .max_connections = 10000;
    .probe = {
        .url = "/health";
        .interval = 30s;
        .timeout = 5s;
        .window = 5;
        .threshold = 2;
    }
}

backend nextjs4 {
    .host = "web-frontend";
    .port = "3000";
    .connect_timeout = 5s;
    .first_byte_timeout = 30s;
    .between_bytes_timeout = 5s;
    .max_connections = 10000;
    .probe = {
        .url = "/health";
        .interval = 30s;
        .timeout = 5s;
        .window = 5;
        .threshold = 2;
    }
}

# ═══════════════════════════════════════════════════════════════════════════════
# INIT - Load Balancer Director
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_init {
    new nextjs_cluster = directors.round_robin();
    nextjs_cluster.add_backend(nextjs1);
    nextjs_cluster.add_backend(nextjs2);
    nextjs_cluster.add_backend(nextjs3);
    nextjs_cluster.add_backend(nextjs4);
}

# ═══════════════════════════════════════════════════════════════════════════════
# RECV - Request Processing
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_recv {
    # Set backend
    set req.backend_hint = nextjs_cluster.backend();
    
    # Forward client IP
    if (req.http.X-Forwarded-For) {
        set req.http.X-Forwarded-For = req.http.X-Forwarded-For + ", " + client.ip;
    } else {
        set req.http.X-Forwarded-For = client.ip;
    }
    
    # Health check endpoint - pass through directly, no caching
    if (req.url == "/health") {
        return (pass);
    }
    
    # Only cache GET and HEAD requests
    if (req.method != "GET" && req.method != "HEAD") {
        return (pass);
    }
    
    # Don't cache API requests
    if (req.url ~ "^/api/") {
        return (pass);
    }
    
    # Don't cache authenticated requests
    if (req.http.Authorization || req.http.Cookie ~ "auth|session") {
        return (pass);
    }
    
    # Cache static assets aggressively
    if (req.url ~ "\.(js|css|jpg|jpeg|png|gif|ico|svg|woff|woff2|ttf|eot|webp|avif)$") {
        unset req.http.Cookie;
        return (hash);
    }
    
    # Cache _next/data and _next/static
    if (req.url ~ "^/_next/(data|static)/") {
        unset req.http.Cookie;
        return (hash);
    }
    
    # Cache product pages
    if (req.url ~ "^/products") {
        unset req.http.Cookie;
        return (hash);
    }
    
    # Normalize query parameters
    if (req.url ~ "\?") {
        set req.url = std.querysort(req.url);
    }
    
    return (hash);
}

# ═══════════════════════════════════════════════════════════════════════════════
# HASH - Cache Key Generation
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_hash {
    hash_data(req.url);
    
    if (req.http.host) {
        hash_data(req.http.host);
    } else {
        hash_data(server.ip);
    }
    
    # Include device type in hash (mobile vs desktop)
    if (req.http.User-Agent ~ "(?i)(mobile|android|iphone)") {
        hash_data("mobile");
    } else {
        hash_data("desktop");
    }
    
    return (lookup);
}

# ═══════════════════════════════════════════════════════════════════════════════
# BACKEND RESPONSE - TTL Management
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_backend_response {
    # Set grace period (serve stale content if backend is down)
    set beresp.grace = 6h;
    
    # Static assets - cache for 1 year
    if (bereq.url ~ "\.(js|css|jpg|jpeg|png|gif|ico|svg|woff|woff2|ttf|eot|webp|avif)$") {
        set beresp.ttl = 365d;
        set beresp.http.Cache-Control = "public, max-age=31536000, immutable";
        unset beresp.http.Set-Cookie;
    }
    
    # _next/static - cache for 1 year (Next.js has content hashing)
    if (bereq.url ~ "^/_next/static/") {
        set beresp.ttl = 365d;
        set beresp.http.Cache-Control = "public, max-age=31536000, immutable";
        unset beresp.http.Set-Cookie;
    }
    
    # _next/data - cache for 1 hour
    if (bereq.url ~ "^/_next/data/") {
        set beresp.ttl = 1h;
        set beresp.http.Cache-Control = "public, max-age=3600, s-maxage=3600";
        unset beresp.http.Set-Cookie;
    }
    
    # Product pages - cache for 5 minutes
    if (bereq.url ~ "^/products") {
        set beresp.ttl = 5m;
        set beresp.http.Cache-Control = "public, max-age=300, s-maxage=300";
        unset beresp.http.Set-Cookie;
    }
    
    # Homepage - cache for 1 minute
    if (bereq.url == "/" || bereq.url == "") {
        set beresp.ttl = 1m;
        set beresp.http.Cache-Control = "public, max-age=60, s-maxage=60";
    }
    
    # Don't cache errors
    if (beresp.status >= 500) {
        set beresp.ttl = 0s;
        set beresp.uncacheable = true;
        return (deliver);
    }
    
    # Enable ESI (Edge Side Includes) if needed
    if (beresp.http.Surrogate-Control ~ "ESI/1.0") {
        unset beresp.http.Surrogate-Control;
        set beresp.do_esi = true;
    }
    
    return (deliver);
}

# ═══════════════════════════════════════════════════════════════════════════════
# DELIVER - Add Cache Headers
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_deliver {
    # Add cache status header (for debugging)
    if (obj.hits > 0) {
        set resp.http.X-Cache = "HIT";
        set resp.http.X-Cache-Hits = obj.hits;
    } else {
        set resp.http.X-Cache = "MISS";
    }
    
    # Remove backend headers (security)
    unset resp.http.X-Powered-By;
    unset resp.http.Server;
    unset resp.http.X-Varnish;
    unset resp.http.Via;
    
    # Add custom headers
    set resp.http.X-Served-By = "Varnish-PixelStack";
    
    return (deliver);
}

# ═══════════════════════════════════════════════════════════════════════════════
# ERROR HANDLING
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_backend_error {
    # Set proper content type for error pages
    synthetic({"
<!DOCTYPE html>
<html>
<head>
    <title>Service Temporarily Unavailable</title>
    <style>
        body { font-family: Arial; text-align: center; padding: 50px; }
        h1 { color: #e74c3c; }
    </style>
</head>
<body>
    <h1>503 - Service Temporarily Unavailable</h1>
    <p>Please try again in a few moments.</p>
</body>
</html>
"});
    
    return (deliver);
}

# ═══════════════════════════════════════════════════════════════════════════════
# PURGE - Cache Invalidation
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_recv {
    # Allow PURGE requests from localhost only
    if (req.method == "PURGE") {
        if (client.ip != "127.0.0.1" && client.ip != "::1") {
            return (synth(403, "Access denied"));
        }
        return (purge);
    }
}
