// A simple logger utility with colored output

// Load chalk in an ESM-safe way (supports chalk v5). Use top-level await so imports are
// resolved synchronously during module initialization. If chalk isn't available, fall
// back to no-op color functions so logging keeps working.
let chalk;
try {
  const mod = await import('chalk');
  // chalk v5 exports default; if it's a CJS package it'll sit on the module namespace
  chalk = (mod && (mod.default ?? mod));
} catch (err) {
  chalk = {
    blue: (s) => s,
    yellow: (s) => s,
    red: (s) => s,
    green: (s) => s,
    gray: (s) => s,
  };
}

const getTimestamp = () => new Date().toISOString();

const LOG_LEVEL = process.env.LOG_LEVEL || 'info';
const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const minLevel = LEVELS[LOG_LEVEL] ?? 1;

export const logger = {
  info: (message, ...args) => {
    if (minLevel <= 1) console.log(chalk.blue(`[INFO] ${getTimestamp()}: ${message}`), ...args);
  },
  warn: (message, ...args) => {
    if (minLevel <= 2) console.warn(chalk.yellow(`[WARN] ${getTimestamp()}: ${message}`), ...args);
  },
  error: (message, ...args) => {
    if (minLevel <= 3) console.error(chalk.red(`[ERROR] ${getTimestamp()}: ${message}`), ...args);
  },
  success: (message, ...args) => {
    if (minLevel <= 1) console.log(chalk.green(`[SUCCESS] ${getTimestamp()}: ${message}`), ...args);
  },
  debug: (message, ...args) => {
    if (minLevel <= 0) console.log(chalk.gray(`[DEBUG] ${getTimestamp()}: ${message}`), ...args);
  }
};
