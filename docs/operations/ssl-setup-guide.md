# SSL/TLS and Domain Configuration Guide

> Platform: PixelStack Enterprise / Artemify Platform  
> Status: Production-Ready  
> Scope: Edge Routing, Wildcard TLS Certificates, Cloudflare DNS, and Traefik Ingress

---

## 1. Architectural Overview

Traffic ingress flows through Cloudflare DNS, reaches the host edge on port 443, and is routed by Traefik to internal application services:

```
Client Request
      │
      ▼
Cloudflare Edge / DNS
      │
      ▼
Host Edge Port 443 (Traefik Ingress & TLS Termination)
      │
      ├───> artemify.cloud                 ───> Artemify Hub Portal (:4030)
      ├───> www.artemify.cloud             ───> HAProxy ──> Varnish ──> Nginx ──> Web Storefront (:3001)
      ├───> <shop>.artemify.cloud          ───> Multi-Tenant Merchant Storefront (:3001)
      ├───> api.artemify.cloud             ───> Custom API BFF Gateway (:3000)
      ├───> admin.artemify.cloud           ───> Admin Panel VIP (:4028)
      ├───> realtime.artemify.cloud        ───> Realtime WebSocket / CinemaSync
      └───> media.artemify.cloud           ───> MinIO S3 Object Storage (:9000)
```

Key Architectural Concept:
All multi-tenant shops and system subdomains are identified by HTTP `Host` headers. Traefik handles wildcard TLS termination and routes each request to its target service container.

---

## 2. Prerequisites

1. Registered domain (e.g., `artemify.cloud` or `ghaemplast.com`).
2. Active Cloudflare account managing domain nameservers.
3. Dedicated server with static public IPv4 and IPv6 addresses.
4. Edge ports 80 and 443 open and unrestricted on the host firewall.
5. `DOMAIN_NAME` configured in host environment.

---

## 3. Cloudflare DNS Configuration

### 3.1 Domain Setup
1. Log in to [dash.cloudflare.com](https://dash.cloudflare.com).
2. Add your primary domain and select the Free tier.
3. Update the nameserver records at your domain registrar to match the assigned Cloudflare nameservers.
4. Allow nameserver propagation to complete.

### 3.2 DNS Records Matrix

Configure the following records in the **DNS -> Records** section:

| Type | Name | Content | Proxy Status | Description |
|------|------|---------|--------------|-------------|
| A | `@` | `SERVER_IPV4` | DNS Only (Gray Cloud) | Root domain (Apex -> Hub) |
| A | `*` | `SERVER_IPV4` | DNS Only (Gray Cloud) | Wildcard for multi-tenant shops |
| A | `www` | `SERVER_IPV4` | DNS Only (Gray Cloud) | Primary default storefront |
| A | `api` | `SERVER_IPV4` | DNS Only (Gray Cloud) | Custom API BFF gateway |
| A | `admin` | `SERVER_IPV4` | DNS Only (Gray Cloud) | Administrator dashboard |
| A | `media` | `SERVER_IPV4` | DNS Only (Gray Cloud) | MinIO S3 storage endpoint |
| A | `realtime` | `SERVER_IPV4` | DNS Only (Gray Cloud) | Realtime WebSocket server |
| AAAA | `@` / `*` | `SERVER_IPV6` | DNS Only (Gray Cloud) | Optional IPv6 routing |

> **Critical Notice for Let's Encrypt:** When using Let's Encrypt HTTP/TLS challenges, DNS records must remain **DNS Only (Gray Cloud)** so verification requests reach Traefik directly without Cloudflare proxy interference.

---

## 4. Option 1: Automated Let's Encrypt TLS (Recommended)

Traefik manages certificate issuance and 60-day automated renewals directly with Let's Encrypt:

### 4.1 Traefik Static Configuration
Located in `traefik/traefik.yml`:

```yaml
entryPoints:
  web:
    address: ":80"
    http:
      redirections:
        entryPoint:
          to: websecure
          scheme: https
          permanent: true

  websecure:
    address: ":443"

certificatesResolvers:
  letsencrypt:
    acme:
      email: "admin@artemify.cloud"
      storage: "/etc/traefik/acme/acme.json"
      tlsChallenge: {}
```

### 4.2 Storage Permissions
Ensure the ACME storage directory and key file possess strict POSIX permissions:

```bash
mkdir -p traefik/acme
touch traefik/acme/acme.json
chmod 600 traefik/acme/acme.json
```

---

## 5. Option 2: Cloudflare Origin CA Certificate

For environments operating behind Cloudflare Proxy (Orange Cloud), an Origin CA certificate offers up to 15-year validity between Cloudflare edge and Traefik:

### 5.1 Certificate Generation
1. In Cloudflare, navigate to **SSL/TLS -> Origin Server -> Create Certificate**.
2. Include hostnames: `artemify.cloud`, `*.artemify.cloud`.
3. Save the certificate to `traefik/certs/origin.crt` and private key to `traefik/certs/origin.key`.
4. Restrict permissions: `chmod 600 traefik/certs/origin.key`.

### 5.2 Dynamic Configuration
In `traefik/dynamic/tls.yml`:

```yaml
tls:
  certificates:
    - certFile: /etc/traefik/certs/origin.crt
      keyFile: /etc/traefik/certs/origin.key
      stores:
        - default
```

In Cloudflare SSL settings, configure mode to **Full (Strict)**.

---

## 6. Service Ingress Rules

In `docker-compose.yml`, services register Traefik routing rules via labels:

### 6.1 Storefront Service
```yaml
labels:
  - "traefik.enable=true"
  - "traefik.http.routers.web.rule=Host(`www.${DOMAIN_NAME:-artemify.cloud}`) || HostRegexp(`{sub:[a-z0-9-]+}.${DOMAIN_NAME:-artemify.cloud}`)"
  - "traefik.http.routers.web.entrypoints=websecure"
  - "traefik.http.routers.web.tls=true"
  - "traefik.http.routers.web.tls.certresolver=letsencrypt"
```

### 6.2 API Gateway
```yaml
labels:
  - "traefik.enable=true"
  - "traefik.http.routers.api.rule=Host(`api.${DOMAIN_NAME:-artemify.cloud}`)"
  - "traefik.http.routers.api.entrypoints=websecure"
  - "traefik.http.routers.api.tls=true"
```

---

## 7. Verification and Troubleshooting

### 7.1 Validation Commands
```bash
# Verify DNS resolution
dig +short artemify.cloud
dig +short api.artemify.cloud

# Test TLS certificate handshake
openssl s_client -connect api.artemify.cloud:443 -servername api.artemify.cloud < /dev/null | grep -E "Issuer|Subject|Verify"

# Verify HTTP to HTTPS automated redirect
curl -I http://artemify.cloud/
# Expected: HTTP/1.1 301 Moved Permanently -> Location: https://artemify.cloud/
```

### 7.2 Common Issues
1. **Certificate issuance timeout:** Check host port 80/443 accessibility with `ufw status`.
2. **Invalid ACME permissions:** Traefik ignores `acme.json` if permissions are broader than `0600`.
3. **Too Many Redirects:** Ensure Cloudflare SSL mode is set to "Full" or "Full (Strict)", never "Flexible" when Traefik enforces HTTPS.
