'use strict';

const { getPrinters, getDefaultPrinter } = require('pdf-to-printer');

/**
 * List available printers on this machine.
 * On Windows uses pdf-to-printer (WMI via SumatraPDF). Returns [{ deviceId, name, paperSizes }].
 */
async function scanPrinters() {
  try {
    const printers = await getPrinters();
    return Array.isArray(printers)
      ? printers.map((p) => ({
          deviceId: String(p.deviceId || p.name || ''),
          name: String(p.name || p.deviceId || ''),
          paperSizes: Array.isArray(p.paperSizes) ? p.paperSizes : [],
        }))
      : [];
  } catch (err) {
    throw new Error(`Printer scan failed: ${err.message}`);
  }
}

/**
 * Get the system default printer, or null when none is set.
 */
async function getDefault() {
  try {
    const def = await getDefaultPrinter();
    if (!def) return null;
    return {
      deviceId: String(def.deviceId || def.name || ''),
      name: String(def.name || def.deviceId || ''),
      paperSizes: Array.isArray(def.paperSizes) ? def.paperSizes : [],
    };
  } catch (_) {
    return null;
  }
}

module.exports = {
  scanPrinters,
  getDefault,
};