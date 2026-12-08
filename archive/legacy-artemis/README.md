# Legacy Artemis v1 & Browser Evaluation (Deprecated)

> Subsystem: Artemis Component Engine v1  
> Status: Deprecated & Decommissioned  
> Active Replacement: Artemis WebAssembly Sandbox (`plugin-guard`) & Static Component Registry

---

## 1. Historical Architecture

The early vision of Artemis (mid-2026) centered on rapid, on-the-fly component compilation:
- Pre-transpiled React components were stored in the database.
- The Custom API BFF fetched transpiled code from the Artemis API (`:3100`).
- The browser storefront dynamically compiled and mounted components via `ArtemisComponentHost` using `new Function('React', code)(React)`.

---

## 2. Vulnerabilities and Discontinuation

This execution model was determined to be a critical architectural liability:
1. **Arbitrary Code Execution:** Executing unsandboxed dynamic strings in the client browser violated Content Security Policy (CSP) guidelines and allowed potential XSS or data exfiltration.
2. **DOM and Session Manipulation:** Untrusted component code could intercept form submissions, read cookies, or alter checkout flows.
3. **Client Subtree Crashes:** Errors in dynamic components triggered fatal React rendering errors that broke entire storefront layouts.

---

## 3. Active Architecture Replacement

1. **Static Component Registry:** Production components are pre-compiled and mapped statically via `COMPONENT_MAP` (`src/modules/cms/registry/ComponentMap.tsx`).
2. **Secure WebAssembly Sandbox:** Dynamic merchant plugins compile into WebAssembly modules validated and monitored by `plugin-guard`.
3. **Strict Capability Gates:** WASM modules operate in isolated memory spaces without access to browser globals or network sockets.

For current implementation details, refer to [`docs/architecture/artemis-sdui.md`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/artemis-sdui.md).
