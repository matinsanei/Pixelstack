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

export const logger = {
  info: (message, ...args) => {
    console.log(chalk.blue(`[INFO] ${getTimestamp()}: ${message}`), ...args);
  },
  warn: (message, ...args) => {
    console.warn(chalk.yellow(`[WARN] ${getTimestamp()}: ${message}`), ...args);
  },
  error: (message, ...args) => {
    console.error(chalk.red(`[ERROR] ${getTimestamp()}: ${message}`), ...args);
  },
  success: (message, ...args) => {
    console.log(chalk.green(`[SUCCESS] ${getTimestamp()}: ${message}`), ...args);
  },
  debug: (message, ...args) => {
    console.log(chalk.gray(`[DEBUG] ${getTimestamp()}: ${message}`), ...args);
  }
};
