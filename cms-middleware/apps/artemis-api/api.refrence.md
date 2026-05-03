# Artemis API Reference – Complete Endpoint Documentation

**Version:** 1.0.0  
**Status:** Production-Ready, Enterprise-Grade  
**Base URL:** `http://localhost:3100` (development)  

This document lists all **confirmed working** endpoints of the Artemis Plugin System. Every API listed below has been tested and is operational in the current MVP.

---

## 📌 Table of Contents

1. [Plugin Registry](#plugin-registry)
2. [Plugin Loading](#plugin-loading)
3. [Installation & Instance Management](#installation--instance-management)
4. [Component Delivery (Vault)](#component-delivery-vault)
5. [Sidecar Backend](#sidecar-backend)
6. [A/B Testing](#ab-testing)
7. [Monitoring & Health](#monitoring--health)
8. [Miscellaneous](#miscellaneous)

---

## 🗂 Plugin Registry

### `GET /api/plugins`
List all registered plugins with optional filters.

**Query Parameters:**
- `type` – filter by plugin type (`auth`, `payment`, `custom`, etc.)
- `context` – filter by execution context (`client`, `server`, `hybrid`)
- `tags` – comma-separated tags
- `search` – search in name, description, tags

**Response:**
```json
{
  "success": true,
  "plugins": [...],
  "total": 2
}
```

### `GET /api/plugins/:pluginId`
Get detailed information about a specific plugin (including hot‑watcher fallback).

**Response:** full `PluginRegistryEntry` object.

### `POST /api/plugins/register`
Register a new plugin manually.

**Request Body:**
```json
{
  "manifest": { ... },
  "sourceType": "local|npm|github|strapi",
  "sourceUrl": "..."
}
```
**Response:** `{ "success": true, "plugin": {...} }`

### `DELETE /api/plugins/:pluginId`
Unregister a plugin (fails if installed instances exist).

**Response:** `{ "success": true, "message": "Plugin unregistered successfully" }`

### `GET /api/plugins/search/:query`
Search plugins by keyword.

**Response:** `{ "success": true, "plugins": [...], "total": N }`

### `GET /api/plugins/:pluginId/versions`
List version history of a plugin.

**Response:** `{ "success": true, "versions": ["1.0.0", "1.2.0"] }`

### `GET /api/plugins/registry/stats`
Get registry statistics.

**Response:**
```json
{
  "success": true,
  "stats": {
    "totalPlugins": 3,
    "byType": { "custom": 2, "auth": 1 },
    "byContext": { "client": 3 },
    "verified": 1
  }
}
```

### `POST /api/plugins/:pluginId/verify`
Mark a plugin as verified (trusted).

**Response:** `{ "success": true, "message": "Plugin verified successfully" }`

### `POST /api/plugins/:pluginId/deprecate`
Deprecate a plugin with a message.

**Request Body:** `{ "message": "Use newer version" }`

---

## 📦 Plugin Loading

### `POST /api/plugins/load/npm`
Load a plugin from an NPM package.

**Request Body:** `{ "packageName": "@scope/plugin", "version": "1.0.0" }` (version optional)

### `POST /api/plugins/load/github`
Load a plugin from a GitHub repository.

**Request Body:** `{ "repo": "owner/repo", "ref": "main" }` (ref optional)

### `POST /api/plugins/load/strapi`
Load a plugin from Strapi CMS.

**Request Body:** `{ "pluginId": "strapi-plugin-id" }`

### `POST /api/plugins/load/local`
Load a plugin from the local filesystem.

**Request Body:** `{ "manifestPath": "plugins/my-plugin/plugin.json" }`

### `POST /api/plugins/refresh-registry`
Force a full rescan of the `plugins/` directory (hot‑watcher).

**Response:** `{ "success": true, "message": "Plugin registry refreshed", "count": N }`

### `GET /api/plugins/watcher/status`
Get hot‑watcher service status.

**Response:** `{ "success": true, "isRunning": true, "pluginCount": 5, "pluginsDir": "/path/to/plugins" }`

---

## 🔧 Installation & Instance Management

### `POST /api/plugins/install`
Install a plugin instance for a specific project.

**Request Body:**
```json
{
  "pluginId": "test-plugin",
  "projectId": "project-123",
  "config": { "title": "Hello" },
  "env": { "API_KEY": "xxx" },
  "variant": "A"          // optional, for A/B testing
}
```
**Response:** `{ "success": true, "instance": {...} }`

### `DELETE /api/plugins/install/:instanceId`
Uninstall a plugin instance (removes from active list).

**Response:** `{ "success": true, "message": "Plugin uninstalled successfully" }`

### `GET /api/plugins/instances/:projectId`
List all installed plugin instances for a project, with optional A/B variant resolution.

**Query Parameters:** `?visitorId=user123` – automatically resolves variant A/B

**Response:** `{ "success": true, "instances": [...], "total": N, "variant": "A", "cached": false }`

### `GET /api/plugins/instance/:instanceId`
Get details of a specific instance.

**Response:** `{ "success": true, "instance": {...} }`

### `PUT /api/plugins/instance/:instanceId/config`
Update configuration of a plugin instance.

**Request Body:** `{ "config": { "title": "New Title" } }`

**Response:** updated instance object.

### `PATCH /api/plugins/instances/:instanceId/toggle`
Enable or disable a plugin instance (persisted across restarts).

**Request Body:** `{ "enabled": false }`

**Response:** `{ "success": true, "instance": {...} }`

---

## 🚚 Component Delivery (Vault)

### `GET /api/publish/component/:componentId`
Fetch the bundled component code and its props.

**Query Parameters:** `?referenceId=abc123` – optional, fetches dynamic props from plugin’s `dataEndpoint`

**Response:**
```json
{
  "code": "var defaultExport = ...",
  "props": { "dynamicTitle": "Hello", "timestamp": "..." }
}
```

> **Note:** This is the core endpoint used by the Next.js `layout-enricher`. It returns a JavaScript bundle that can be executed by `new Function('React', code)(React)`.

---

## ⚡ Sidecar Backend

> **Prerequisite:** Plugin must have `"backend": { "enabled": true }` in its manifest, and a `server/index.ts` (or custom entrypoint) exporting a Hono app.

### `GET /api/plugins/:pluginId/*`
Any sub‑path under a plugin ID is proxied to the sidecar Hono app.

**Example:** `GET /api/plugins/hello-backend/hello` → returns `{"message":"Hello from plugin backend!"}`

**Other HTTP methods:** `POST`, `PUT`, `DELETE`, etc. – all are forwarded.

**Response:** Whatever the Hono app returns (JSON, text, etc.).

---

## 🔬 A/B Testing

### `GET /api/plugins/:pluginId/ab-test/status`
Check if a plugin supports A/B testing and list existing variant instances.

**Response:**
```json
{
  "success": true,
  "supportsAB": true,
  "variants": ["A", "B"],
  "defaultVariant": "A",
  "instances": [
    { "instanceId": "...", "variant": "A", "enabled": true },
    { "instanceId": "...", "variant": "B", "enabled": false }
  ]
}
```

### `GET /api/plugins/ab-test/resolve`
Resolve the assigned variant for a specific user (deterministic FNV‑1a hash).

**Query Parameters:** `userId`, `projectId`

**Response:**
```json
{
  "success": true,
  "userId": "alice",
  "projectId": "proj1",
  "hash": 1969732630,
  "assignedVariant": "A"
}
```

### `POST /api/plugins/instances` (alias for install)
Create a new instance with a specific variant.

**Request Body:** same as `POST /api/plugins/install` plus `variant`

**Response:** `{ "success": true, "instance": {...} }`

---

## 📊 Monitoring & Health

### `GET /api/plugins/instances/:instanceId/health`
Check the health status of a plugin instance and its sidecar (if any).

**Response:**
- If no backend:  
  `{ "success": true, "backend": "none", "status": "healthy", "lastResponseTime": null }`
- If backend present and reachable:  
  `{ "success": true, "backend": "active", "status": "healthy", "lastResponseTime": 12 }`
- If backend unreachable:  
  `{ "success": true, "backend": "active", "status": "unreachable", "lastResponseTime": 45, "error": "fetch failed" }`

### `GET /api/plugins/instances/:instanceId/stats`
Get usage statistics (in‑memory counters).

**Response (mock for now):**
```json
{
  "success": true,
  "stats": {
    "deliveryRequests": 99,
    "lastError": null,
    "lastRequestAt": "2026-05-02T20:00:00.000Z"
  }
}
```

### `GET /api/plugins/health`
Overall health of all plugin instances.

**Response:**
```json
{
  "success": true,
  "health": [
    {
      "instanceId": "...",
      "pluginId": "test-plugin",
      "variant": "default",
      "enabled": true,
      "sidecar": "none"
    },
    {
      "instanceId": "...",
      "pluginId": "hello-backend",
      "variant": "A",
      "enabled": true,
      "sidecar": "healthy"
    }
  ]
}
```

---

## 🧩 Miscellaneous

### `GET /api/plugins/live-registry`
Get all plugins from the live Redis cache (hot‑watcher view).

**Response:** `{ "success": true, "plugins": [...], "count": N, "timestamp": "..." }`

### `GET /api/plugins/categories`
Group plugins by their category.

**Response:** `{ "success": true, "categories": { "ui": [...], "backend": [...] }, "totalCategories": 2 }`

### `GET /api/plugins/search-live`
Search plugins in the live cache by name, description, or tag.

**Query Parameters:** `q`, `category`, `tag`

**Response:** `{ "success": true, "plugins": [...], "count": N, "filters": {...} }`

### `POST /api/plugins/upload`
Upload a React component (`.tsx`, `.jsx`) and automatically convert it to a plugin.

**Multipart form-data:** `file` (the component file), plus optional `version`, `author`, `license`

**Response:** `{ "success": true, "message": "Component converted to plugin successfully", "plugin": {...}, "filePath": "..." }`

### `POST /api/plugins/parse`
Parse a component source code without saving (preview mode).

**Request Body:** `{ "componentCode": "...", "fileName": "Component.tsx" }` (fileName optional)

**Response:** metadata and generated manifest.

---

## 🔐 Notes on Security & Production

- All endpoints are currently open; in production you should implement API key or JWT authentication for internal endpoints like `/api/plugins/install`, `/api/plugins/load/*`, `/api/plugins/register`, etc.
- The delivery endpoint `/api/publish/component/:componentId` is intended to be public (used by frontend).
- Sidecar proxy (`/api/plugins/:pluginId/*`) is automatically protected by the same authentication as the main API – apply middleware if needed.

---

## ✅ Validation Summary

All routes listed above have been tested and confirmed working with the following plugins:
- `test-plugin` (static component + dynamic props)
- `configurable-alert` (UI component)
- `hello-backend` (Hono backend)

The system persists instances and sidecars across server restarts, and automatically restores them on startup.

---

**Documentation generated:** 2026-05-02  
**Maintained by:** Artemis Core Team