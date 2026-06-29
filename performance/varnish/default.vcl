# ═══════════════════════════════════════════════════════════════════════════════
# Varnish Cache Configuration - Ultra High Performance HTTP Cache
# Target: 700K Concurrent Users with <10ms response time
# ═══════════════════════════════════════════════════════════════════════════════

vcl 4.1;

import std;
import directors;

# ── ACL: hosts allowed to PURGE or BAN ────────────────────────────────────────
# Includes localhost and the full Docker private-network ranges so that
# services inside the pixelstack-network (e.g. custom-api) can invalidate
# Varnish without going through the public network.
acl purge_acl {
    "localhost";
    "127.0.0.1";
    "::1";
    "10.0.0.0"/8;       # Docker / VPN / private class A
    "172.16.0.0"/12;    # Docker user-defined networks (172.16–172.31)
    "192.168.0.0"/16;   # Docker default bridge / LAN
}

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

    # ── PURGE: exact-URL cache invalidation ───────────────────────────────────
    if (req.method == "PURGE") {
        if (!client.ip ~ purge_acl) {
            return (synth(403, "Purge access denied"));
        }
        return (purge);
    }

    # ── BAN: pattern-based cache invalidation ─────────────────────────────────
    # Caller sends:  BAN /  with header  X-Ban-Pattern: <regex>
    # Example: X-Ban-Pattern: ^/_next/data/
    if (req.method == "BAN") {
        if (!client.ip ~ purge_acl) {
            return (synth(403, "Ban access denied"));
        }
        if (req.http.X-Ban-Pattern) {
            ban("req.url ~ " + req.http.X-Ban-Pattern);
        } else {
            # No pattern → ban everything
            ban("req.url ~ .");
        }
        return (synth(200, "Ban added"));
    }

    # Set backend
    set req.backend_hint = nextjs_cluster.backend();

    # Forward client IP
    if (req.http.X-Forwarded-For) {
        set req.http.X-Forwarded-For = req.http.X-Forwarded-For + ", " + client.ip;
    } else {
        set req.http.X-Forwarded-For = client.ip;
    }

    # Health check
    if (req.url == "/health") {
        return (pass);
    }

    # Only cache GET/HEAD
    if (req.method != "GET" && req.method != "HEAD") {
        return (pass);
    }

    # Don't cache API
    if (req.url ~ "^/api/") {
        return (pass);
    }

    # Auth requests
    if (req.http.Authorization || req.http.Cookie ~ "auth|session") {
        return (pass);
    }

    # Static assets
    if (req.url ~ "\.(js|css|jpg|jpeg|png|gif|ico|svg|woff|woff2|ttf|eot|webp|avif)$") {
        unset req.http.Cookie;
        return (hash);
    }

    # Next.js static
    if (req.url ~ "^/_next/(data|static)/") {
        unset req.http.Cookie;
        return (hash);
    }

    # Product pages
    if (req.url ~ "^/products") {
        unset req.http.Cookie;
        return (hash);
    }

    # Normalize query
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
    set beresp.grace = 1m;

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

    # _next/data - MUST match Next.js ISR revalidation window (30s).
    # Previously 1h — this caused Artemis components to appear stale for up to
    # an hour after publishing a new component + flushing Redis.
    if (bereq.url ~ "^/_next/data/") {
        set beresp.ttl = 30s;
        set beresp.http.Cache-Control = "public, max-age=30, s-maxage=30";
        unset beresp.http.Set-Cookie;
    }

    # Product pages - cache for 5 minutes
    if (bereq.url ~ "^/products") {
        set beresp.ttl = 5m;
        set beresp.http.Cache-Control = "public, max-age=300, s-maxage=300";
        unset beresp.http.Set-Cookie;
    }

    # Homepage - cache for 30s (matches Next.js ISR revalidate = 30)
    if (beresp.url == "/" || beresp.url == "") {
        set beresp.ttl = 30s;
        set beresp.http.Cache-Control = "public, max-age=30, s-maxage=30";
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
