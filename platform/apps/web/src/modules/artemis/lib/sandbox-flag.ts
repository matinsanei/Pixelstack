/**
 * TEMP (feed debugging): the WASM plugin sandbox is DISABLED by default —
 * feed plugins run through the legacy new-Function extraction path (full
 * interactivity) until the sandbox is verified against real AI plugins.
 * Re-enable with NEXT_PUBLIC_ARTEMIS_SANDBOX=1 at build time
 * (= "1" only — anything else, including unset, keeps it OFF).
 */
export const ARTEMIS_SANDBOX_ENABLED = process.env.NEXT_PUBLIC_ARTEMIS_SANDBOX === "1";
