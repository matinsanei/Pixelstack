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
 * Print one invoice silently to a given printer (or the default).
 * Returns a status object for logging/health reporting.
 */
async function printInvoice(inv, cfg, printerName = null) {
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
  if (printerName) options.printer = printerName;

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
 * Sample invoice used for test prints (verifies Persian layout + printer).
 */
function buildTestInvoice() {
  return {
    id: '00000000-0000-0000-0000-000000000000',
    orderNumber: 'TEST-001',
    currency: 'IRR',
    subtotal: 1250000,
    shippingCost: 85000,
    discountAmount: 0,
    totalAmount: 1335000,
    paymentStatus: 'paid',
    createdAt: new Date().toISOString(),
    customer: { firstName: 'تست', lastName: 'مشتری', phone: '09120000000', email: 'test@example.com' },
    shippingAddress: { province: 'تهران', city: 'تهران', addressLine1: 'خیابان تست، پلاک ۱', postalCode: '1234567890' },
    items: [
      { productName: 'لیوان کاغذی ۱۰۰ عددی', quantity: 2, unitPrice: 400000, totalPrice: 800000 },
      { productName: 'ظرف یکبار مصرف', quantity: 1, unitPrice: 450000, totalPrice: 450000 },
    ],
  };
}

/**
 * Generate + print a test page to a specific printer (or default).
 * On non-Windows it only generates the PDF.
 */
async function printTestPage(cfg, printerName = null) {
  const result = await printInvoice(buildTestInvoice(), cfg, printerName);
  if (result.printed) {
    console.log(`[print] \x07 test page printed → ${printerName || 'default printer'}`);
  } else {
    console.log(`[print] test page generated (no print on this OS): ${result.filePath}`);
  }
  return result;
}

/**
 * Full pipeline: generate PDF, print silently, beep. Throws on failure.
 */
async function processInvoice(inv, cfg, printerName = null) {
  const result = await printInvoice(inv, cfg, printerName);
  if (result.printed) {
    console.log(`[print] \x07 printed invoice ${inv.orderNumber} → ${printerName || 'default printer'}`);
  } else {
    console.log(`[print] invoice ${inv.orderNumber} generated (no print on this OS)`);
  }
  return result;
}

module.exports = {
  processInvoice,
  printInvoice,
  printTestPage,
  buildTestInvoice,
  writeInvoicePdf,
  cleanupOldInvoices,
  IS_WINDOWS,
};