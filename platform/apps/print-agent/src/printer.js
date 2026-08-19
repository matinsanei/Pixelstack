'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { print } = require('pdf-to-printer');
const { generateInvoicePdf } = require('./invoice');
const { ensureTempDir, loadConfig } = require('./config');

const IS_WINDOWS = process.platform === 'win32';

/**
 * Generate the invoice PDF for an order and return the file path (temp dir).
 */
async function writeInvoicePdf(inv) {
  const tmpDir = ensureTempDir();
  const fileName = `invoice-${String(inv.orderNumber || inv.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  const filePath = path.join(tmpDir, fileName);
  const buffer = await generateInvoicePdf(inv);
  fs.writeFileSync(filePath, buffer);
  return filePath;
}

/**
 * Print one invoice silently to the configured (or default) printer.
 * Returns a status object for logging/health reporting.
 */
async function printInvoice(inv, cfg) {
  const filePath = await writeInvoicePdf(inv);
  if (!IS_WINDOWS) {
    // pdf-to-printer is Windows-only; on other platforms we still generate the
    // PDF so it can be inspected manually (useful for staging/test machines).
    console.log(`[print] (non-Windows) invoice saved to ${filePath}`);
    return { printed: false, reason: 'non-windows', filePath };
  }

  const options = {
    copies: 1,
    silent: true,
    paperSize: 'A4',
    scale: 'fit',
  };
  if (cfg.printerName) options.printer = cfg.printerName;

  await print(filePath, options);
  return { printed: true, filePath };
}

/**
 * Remove invoice PDFs older than the configured retention window.
 */
function cleanupOldInvoices(cfg) {
  try {
    const tmpDir = ensureTempDir();
    const maxAgeMs = (cfg.keepInvoicesDays || 7) * 24 * 60 * 60 * 1000;
    const now = Date.now();
    for (const f of fs.readdirSync(tmpDir)) {
      if (!f.endsWith('.pdf')) continue;
      const p = path.join(tmpDir, f);
      const stat = fs.statSync(p);
      if (now - stat.mtimeMs > maxAgeMs) {
        fs.unlinkSync(p);
        console.log(`[cleanup] removed old invoice ${f}`);
      }
    }
  } catch (_) {
    // non-fatal
  }
}

/**
 * Full pipeline: generate PDF, print silently, beep. Throws on failure.
 */
async function processInvoice(inv, cfg) {
  const result = await printInvoice(inv, cfg);
  if (result.printed) {
    console.log(`[print] \x07 printed invoice ${inv.orderNumber} → ${cfg.printerName || 'default printer'}`);
  } else {
    console.log(`[print] invoice ${inv.orderNumber} generated (no print on this OS)`);
  }
  return result;
}

module.exports = {
  processInvoice,
  printInvoice,
  writeInvoicePdf,
  cleanupOldInvoices,
  IS_WINDOWS,
};