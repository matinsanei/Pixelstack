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

# ── STALE-PROOF BACKEND (the 503-after-deploy fix) ────────────────────────────
# Previously `host = "web-frontend"`, port 3000: Varnish resolved the container
# IP ONCE at VCL init. Any `--force-recreate` of web gave it a new IP, the
# probes kept hitting the dead IP, and cache misses returned the synthetic 503
# until a full `compose down && up` restarted Varnish and refreshed DNS.
#
# Now Varnish dials nginx-static (a stable infra container), and NGINX itself
# resolves web-frontend PER-CONNECTION against Docker's embedded DNS
# (resolver 127.0.0.11 valid=3s in nginx.conf). Recreating the web container
# can no longer break this layer.
#
# The probe must test the REAL renderer, not the resilient layer. nginx's
# /nginx-health never fails (static 200), so the probe never marked the
# backend sick and grace/stale serving NEVER engaged — every web-frontend
# restart/deploy/OOM surfaced as raw 502/503 to users (refresh just hit the
# now-recovered web). /_edge/probe proxies straight to Next (nginx passes it
# through, bypassing the anonymous micro-cache), so it fails exactly when
# the actual web container fails. Recipe: probe down → Varnish default
# vcl_hit serves stale/grace objects (beresp.grace=1h below) instead 503ing.
probe web_probe {
    .url = "/_edge/probe";
    .interval = 5s;
    .timeout = 3s;
    .window = 3;
    .threshold = 2;
}

backend nextjs_edge {
    .host = "nginx-static";
    .port = "80";
    .connect_timeout = 5s;
    .first_byte_timeout = 30s;
    .between_bytes_timeout = 5s;
    .max_connections = 10000;
    .probe = web_probe;
}

# ═══════════════════════════════════════════════════════════════════════════════
# INIT - Load Balancer Director
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_init {
    new nextjs_cluster = directors.round_robin();
    nextjs_cluster.add_backend(nextjs_edge);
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

    # Varnish-local health check (used by HAProxy backend varnish-cache)
    if (req.url == "/varnish-health") {
        return (synth(200, "OK"));
    }

    # Health check
    if (req.url == "/health") {
        return (pass);
    }

    # Only cache GET/HEAD
    if (req.method != "GET" && req.method != "HEAD") {
        return (pass);
    }

    # Normalize host to lowercase and strip cache-poisoning override headers
    if (req.http.host) {
        set req.http.host = std.tolower(req.http.host);
    }
    unset req.http.X-Original-URL;
    unset req.http.X-Rewrite-URL;

    # Don't cache API, GraphQL, Admin, Auth, or edge probe endpoints
    if (req.url ~ "^/(api|graphql|admin|auth|_edge)(/|$)") {
        return (pass);
    }

    # Authenticated requests (any auth/session/token/jwt cookie or header) always bypass
    # the shared cache — their pages are rendered fresh for the current user.
    if (req.http.Authorization || req.http.X-API-Key || req.http.Cookie ~ "(?i)(auth|session|token|jwt|sid|csrf|connect\.sid)") {
        return (pass);
    }

    # RSC / prefetch payloads — pass through. Next's client router cache + ISR
    # already handle client-side navigation; caching these in Varnish risks
    # serving a payload built for a different router-state-tree (correctness bug).
    if (req.http.RSC || req.http.Next-Router-Prefetch || req.http.Next-Router-State-Tree) {
        return (pass);
    }

    # Static assets — cache forever
    if (req.url ~ "\.(js|css|jpg|jpeg|png|gif|ico|svg|woff|woff2|ttf|eot|webp|avif)$") {
        unset req.http.Cookie;
        return (hash);
    }

    # Next.js static
    if (req.url ~ "^/_next/(data|static)/") {
        unset req.http.Cookie;
        return (hash);
    }

    # Normalize query string for every remaining hashable request
    if (req.url ~ "\?") {
        set req.url = std.querysort(req.url);
    }

    # Locale-prefixed storefront pages — the whole site is served under /fa, /en.
    # TTLs are applied in vcl_backend_response (mirrors the middleware policy).
    if (req.url ~ "^/(fa|en)(/|$)") {
        unset req.http.Cookie;
        return (hash);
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

    # Isolate cache keys across tenants / forwarded hosts
    if (req.http.X-Forwarded-Host) {
        hash_data(std.tolower(req.http.X-Forwarded-Host));
    }
    if (req.http.X-Tenant-ID) {
        hash_data(req.http.X-Tenant-ID);
    }
    if (req.http.X-Tenant-Slug) {
        hash_data(req.http.X-Tenant-Slug);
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
    # Serve stale for up to 1 hour if the backend is slow or down. Combined with
    # vcl_hit this removes the 503-on-cache-miss failure mode entirely.
    set beresp.grace = 1h;

    # Never cache errors. Backend health is tracked by the real-renderer
    # probe (/_edge/probe); when it marks the backend down, built-in vcl_hit
    # serves stale/grace instead of probing a dying chain.
    #
    # 5xx absorb ladder: one transparent retry first (transient upstream
    # blips), then the friendly auto-refresh page via vcl_backend_error —
    # the user never sees a raw 502/503 body anymore.
    if (beresp.status >= 500) {
        return (retry);
    }

    # Never cache non-200 responses (e.g., 404/403/429 or unexpected 3xx)
    if (beresp.status != 200) {
        set beresp.uncacheable = true;
        set beresp.ttl = 0s;
        return (deliver);
    }

    # Static assets — cache for 1 year
    if (bereq.url ~ "\.(js|css|jpg|jpeg|png|gif|ico|svg|woff|woff2|ttf|eot|webp|avif)$") {
        set beresp.ttl = 365d;
        set beresp.http.Cache-Control = "public, max-age=31536000, immutable";
        unset beresp.http.Set-Cookie;
        return (deliver);
    }

    # _next/static — cache for 1 year (Next.js content-hashed filenames)
    if (bereq.url ~ "^/_next/static/") {
        set beresp.ttl = 365d;
        set beresp.http.Cache-Control = "public, max-age=31536000, immutable";
        unset beresp.http.Set-Cookie;
        return (deliver);
    }

    # _next/data — MUST match Next.js ISR revalidation window (30s).
    # Previously 1h — this caused Artemis components to appear stale for up to
    # an hour after publishing a new component + flushing Redis.
    if (bereq.url ~ "^/_next/data/") {
        set beresp.ttl = 30s;
        set beresp.http.Cache-Control = "public, max-age=30, s-maxage=30";
        unset beresp.http.Set-Cookie;
        return (deliver);
    }

    # Never cache responses that set cookies or explicitly forbid shared caching
    if (beresp.http.Set-Cookie || beresp.http.Cache-Control ~ "(?i)(private|no-store|no-cache)") {
        set beresp.uncacheable = true;
        set beresp.ttl = 0s;
        return (deliver);
    }

    # Locale-prefixed storefront pages — TTLs mirror the middleware CACHE_POLICY
    # (home/products=60s, product detail/categories=300s, faq=1h, CMS=120s).
    if (bereq.url ~ "^/(fa|en)(/|$)") {
        if (bereq.url ~ "^/(fa|en)/product/") { set beresp.ttl = 300s; }
        else if (bereq.url ~ "^/(fa|en)/categories") { set beresp.ttl = 300s; }
        else if (bereq.url ~ "^/(fa|en)/faq$") { set beresp.ttl = 3600s; }
        else if (bereq.url ~ "^/(fa|en)/products") { set beresp.ttl = 60s; }
        else if (bereq.url ~ "^/(fa|en)/?$") { set beresp.ttl = 60s; }
        else { set beresp.ttl = 120s; }   # CMS catch-all ([...slug], ISR 120)
        unset beresp.http.Set-Cookie;
        return (deliver);
    }

    # Everything else: never cache 0-TTL / private / no-store responses
    if (beresp.ttl <= 0s || beresp.http.Cache-Control ~ "no-store|private") {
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

# Grace-based stale serving is provided by Varnish's built-in vcl_hit: with
# beresp.grace=1h above, an expired object is revalidated when the backend is
# healthy and served stale when it's down — no 503 on cache-miss. (Varnish 7.5
# no longer accepts a custom vcl_hit returning `miss`, so we keep the default.)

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
    unset resp.http.X-Served-By; # audit: don't disclose the cache layer

    return (deliver);
}

# ═══════════════════════════════════════════════════════════════════════════════
# ERROR HANDLING
# ═══════════════════════════════════════════════════════════════════════════════

sub vcl_backend_error {
    set beresp.http.Content-Type = "text/html; charset=utf-8";
    synthetic({"
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Be right back</title>
    <meta http-equiv="refresh" content="10">
    <style>
        html, body { height: 100%; margin: 0; }
        body { font-family: Arial, Helvetica, sans-serif; text-align: center; padding: 50px; color: #333; }
        h1 { color: #e74c3c; margin-bottom: 8px; }
        p { color: #666; }
        .spinner { margin: 20px auto; width: 30px; height: 30px; border: 3px solid #eee;
                  border-top: 3px solid #e74c3c; border-radius: 50%;
                  animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
    </style>
</head>
<body>
    <div class="spinner"></div>
    <h1>Be right back</h1>
    <p>Updating the site. This page refreshes itself every 10s.</p>
    <p><button onclick="location.reload()">Refresh now</button></p>
</body>
</html>
"});
    set beresp.http.Retry-After = "10";

    return (deliver);
}
