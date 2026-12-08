'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const CONFIG_DIR = process.env.PRINT_AGENT_CONFIG_DIR
  ? path.resolve(process.env.PRINT_AGENT_CONFIG_DIR)
  : path.join(os.homedir(), '.print-agent');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const TEMP_DIR = path.join(CONFIG_DIR, 'tmp');

const DEFAULTS = {
  endpoint: '', // e.g. https://api.pixelstack.cloud
  token: '', // printer-agent token from the admin panel
  printerName: null, // primary printer (null → system default)
  printers: [], // all printers this agent may use (multi-printer support)
  pollIntervalMs: 10000,
  healthIntervalMs: 60000,
  maxBatch: 10,
  keepInvoicesDays: 7,
};

/**
 * Effective list of printers for printing (round-robin across them).
 * Falls back to the single primary printer, then the system default (null).
 */
function resolvePrinters(cfg) {
  const list = (cfg.printers || []).filter((n) => typeof n === 'string' && n.trim());
  if (list.length > 0) return list;
  if (cfg.printerName) return [cfg.printerName];
  return [];
}

function loadConfig() {
  try {
    if (!fs.existsSync(CONFIG_FILE)) return { ...DEFAULTS };
    const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return { ...DEFAULTS, ...raw };
  } catch (err) {
    console.warn(`[config] Could not read config file (${CONFIG_FILE}): ${err.message}`);
    return { ...DEFAULTS };
  }
}

function saveConfig(cfg) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
}

function configDir() {
  return CONFIG_DIR;
}

function ensureTempDir() {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
  return TEMP_DIR;
}

/**
 * Full endpoint URL for a print-agent path.
 * endpoint is the API base, e.g. https://api.pixelstack.cloud  →  https://api.pixelstack.cloud/api/admin/print-queue
 * If the user pasted a full print-queue URL, detect and reuse it.
 */
function buildQueueUrl(endpoint) {
  let base = (endpoint || '').trim().replace(/\/+$/, '');
  if (!base) throw new Error('No endpoint configured. Run: print-agent setup');
  if (base.includes('/print-queue')) return base;
  if (base.includes('/api/admin')) return `${base}/print-queue`;
  return `${base}/api/admin/print-queue`;
}

function buildHealthUrl(endpoint) {
  const queue = buildQueueUrl(endpoint);
  return `${queue}/health`;
}

function buildVerifyUrl(endpoint) {
  const queue = buildQueueUrl(endpoint);
  return `${queue}/verify`;
}

module.exports = {
  loadConfig,
  saveConfig,
  configDir,
  ensureTempDir,
  resolvePrinters,
  buildQueueUrl,
  buildHealthUrl,
  buildVerifyUrl,
  CONFIG_FILE,
  DEFAULTS,
};