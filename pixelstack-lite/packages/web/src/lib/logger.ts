// ===========================================================================
// ENTERPRISE LOGGER (Backward Compatible)
// ===========================================================================

/**
 * Enable logs in development or when explicitly enabled
 */
export const ENABLE_LOGS =
  process.env.NODE_ENV === "development" ||
  String(process.env.NEXT_PUBLIC_ENABLE_LOGS).toLowerCase() === "true";

/**
 * Enable JSON structured logs in production
 */
const JSON_MODE = process.env.NODE_ENV === "production";

/**
 * Sensitive keys that should never appear in logs
 */
const SENSITIVE_KEYS = [
  "password",
  "token",
  "authorization",
  "cookie",
  "set-cookie",
  "secret",
];

/**
 * Redact sensitive values recursively
 */
function redact(value: any): any {
  if (!value || typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map(redact);
  }

  const cloned: Record<string, any> = {};

  for (const key of Object.keys(value)) {
    if (SENSITIVE_KEYS.includes(key.toLowerCase())) {
      cloned[key] = "[REDACTED]";
    } else {
      cloned[key] = redact(value[key]);
    }
  }

  return cloned;
}

/**
 * Process arguments safely
 */
function processArgs(args: unknown[]) {
  return args.map((arg) => {
    if (typeof arg === "object") {
      return redact(arg);
    }
    return arg;
  });
}

/**
 * Core log writer
 */
function write(level: string, method: (...args: any[]) => void, args: unknown[]) {
  if (!ENABLE_LOGS) return;

  const timestamp = new Date().toISOString();
  const safeArgs = processArgs(args);

  if (JSON_MODE) {
    method(
      JSON.stringify({
        timestamp,
        level,
        message: safeArgs,
      })
    );
    return;
  }

  method(`[${timestamp}]`, ...safeArgs);
}

/**
 * Logger utility (same API as before)
 */
export const logger = {
  log: (...args: unknown[]) => {
    write("log", console.log, args);
  },

  info: (...args: unknown[]) => {
    write("info", console.info, args);
  },

  warn: (...args: unknown[]) => {
    write("warn", console.warn, args);
  },

  error: (...args: unknown[]) => {
    write("error", console.error, args);
  },

  debug: (...args: unknown[]) => {
    write("debug", console.debug, args);
  },

  success: (...args: unknown[]) => {
    write("success", console.info, args);
  },
};
