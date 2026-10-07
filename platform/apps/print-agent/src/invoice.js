'use strict';

const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const reshaper = require('arabic-reshaper');
const bidiFactory = require('bidi-js');

const bidi = bidiFactory();

const FONT_REGULAR = path.join(__dirname, '..', 'fonts', 'Vazirmatn-Regular.ttf');
const FONT_BOLD = path.join(__dirname, '..', 'fonts', 'Vazirmatn-Bold.ttf');

const COMPANY_FA = process.env.INVOICE_COMPANY_FA || 'آرتمیفای';
const COMPANY_SUB = 'فاکتور فروش';

/**
 * Reshape + reorder Persian/Arabic text into visual order for PDFKit.
 */
function toVisual(text, direction = 'rtl') {
  const str = String(text ?? '');
  if (!str) return '';
  const shaped = reshaper.convertArabic(str);
  try {
    const { levels } = bidi.getEmbeddingLevels(shaped, direction);
    const flips = bidi.getReorderSegments(shaped, levels);
    const chars = shaped.split('');
    for (const [start, end] of flips) {
      const sub = chars.slice(start, end + 1);
      sub.reverse();
      for (let i = 0; i < sub.length; i++) chars[start + i] = sub[i];
    }
    return chars.join('');
  } catch (_) {
    return shaped;
  }
}

function faDigits(n) {
  const str = String(n ?? '');
  const map = { '0': '۰', '1': '۱', '2': '۲', '3': '۳', '4': '۴', '5': '۵', '6': '۶', '7': '۷', '8': '۸', '9': '۹' };
  return str.replace(/[0-9]/g, (d) => map[d]);
}

function formatMoney(value, currency = 'IRR') {
  const num = Number(value || 0);
  const grouped = faDigits(num.toLocaleString('en-US'));
  return currency === 'IRR' ? `${grouped} ریال` : `${grouped} ${currency}`;
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return faDigits(
    `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
  );
}

function joinAddress(addr) {
  if (!addr) return '';
  return [addr.province, addr.city, addr.addressLine1, addr.addressLine2, addr.postalCode]
    .filter(Boolean)
    .join('، ');
}

function drawHeader(doc) {
  doc.font(FONT_BOLD).fontSize(20).fillColor('#111827');
  doc.text(toVisual(COMPANY_FA), 40, 30, { width: 300, align: 'right' });
  doc.font(FONT_REGULAR).fontSize(11).fillColor('#6b7280');
  doc.text(toVisual(COMPANY_SUB), 40, 56, { width: 300, align: 'right' });

  doc.font(FONT_BOLD).fontSize(12).fillColor('#111827');
  doc.text('INVOICE / فاکتور', 355, 30, { width: 200, align: 'right' });
  doc.font(FONT_REGULAR).fontSize(10).fillColor('#374151');
  doc.text(toVisual('شماره: ' + (invoiceNumber ?? '')), 355, 52, { width: 200, align: 'right' });

  doc.strokeColor('#e5e7eb').lineWidth(1).moveTo(40, 84).lineTo(555, 84).stroke();
}

function drawCustomer(doc, inv) {
  doc.font(FONT_BOLD).fontSize(11).fillColor('#111827');
  doc.text(toVisual('مشخصات مشتری'), 40, 96, { width: 250, align: 'right' });

  doc.font(FONT_REGULAR).fontSize(10).fillColor('#374151');
  const lines = [];
  const custName = [inv.customer?.firstName, inv.customer?.lastName].filter(Boolean).join(' ');
  if (custName) lines.push(toVisual('نام: ' + custName));
  if (inv.customer?.phone) lines.push(toVisual('تلفن: ' + faDigits(inv.customer.phone)));
  if (inv.customer?.email) lines.push('Email: ' + inv.customer.email);
  const ship = joinAddress(inv.shippingAddress);
  if (ship) lines.push(toVisual('آدرس: ' + ship));

  lines.slice(0, 5).forEach((line, i) => doc.text(line, 40, 114 + i * 16, { width: 250, align: 'right' }));
}

function drawItems(doc, inv) {
  const startY = 216;
  const colWidths = { no: 30, name: 220, qty: 60, unit: 110, total: 115 };
  const totalWidth = colWidths.no + colWidths.name + colWidths.qty + colWidths.unit + colWidths.total;
  let x = 40;

  // header row
  doc.fillColor('#f3f4f6');
  doc.rect(40, startY - 4, totalWidth, 22).fill();
  doc.font(FONT_BOLD).fontSize(9).fillColor('#111827');
  const headers = [toVisual('ردیف'), toVisual('شرح کالا'), toVisual('تعداد'), toVisual('قیمت واحد'), toVisual('جمع')];
  x = 40;
  headers.forEach((h, i) => {
    doc.text(h, x, startY, { width: colWidths[Object.keys(colWidths)[i]], align: i === 1 ? 'right' : 'center' });
    x += colWidths[Object.keys(colWidths)[i]];
  });

  // item rows — cap at 16 to keep a single page
  const items = (inv.items || []).slice(0, 16);
  doc.font(FONT_REGULAR).fontSize(9).fillColor('#374151');
  items.forEach((item, idx) => {
    const y = startY + 24 + idx * 20;
    x = 40;
    const cells = [
      faDigits(String(idx + 1)),
      toVisual(item.productName || item.variantName || '—'),
      faDigits(String(item.quantity ?? 1)),
      formatMoney(item.unitPrice, inv.currency),
      formatMoney(item.totalPrice, inv.currency),
    ];
    cells.forEach((c, i) => {
      doc.text(c, x, y, { width: colWidths[Object.keys(colWidths)[i]], align: i === 1 ? 'right' : 'center' });
      x += colWidths[Object.keys(colWidths)[i]];
    });
    doc.strokeColor('#f3f4f6').lineWidth(0.5).moveTo(40, y + 16).lineTo(555, y + 16).stroke();
  });

  if (items.length < (inv.items || []).length) {
    doc.font(FONT_REGULAR).fontSize(9).fillColor('#6b7280');
    doc.text(
      toVisual(`و ${faDigits(String((inv.items || []).length - items.length))} قلم کالای دیگر`),
      300,
      startY + 24 + items.length * 20 + 6,
      { width: 255, align: 'left' },
    );
  }
}

function drawTotals(doc, inv) {
  const y = 452;
  const rows = [
    [toVisual('جمع کالاها'), formatMoney(inv.subtotal, inv.currency)],
    [toVisual('هزینه ارسال'), formatMoney(inv.shippingCost, inv.currency)],
    [toVisual('تخفیف'), formatMoney(inv.discountAmount, inv.currency)],
  ];
  doc.font(FONT_REGULAR).fontSize(10).fillColor('#374151');
  rows.forEach((r, i) => {
    doc.text(r[0], 380, y + i * 22, { width: 120, align: 'right' });
    doc.text(r[1], 300, y + i * 22, { width: 160, align: 'right' });
  });

  const ty = y + rows.length * 22 + 8;
  doc.fillColor('#f3f4f6');
  doc.rect(300, ty, 255, 30).fill();
  doc.font(FONT_BOLD).fontSize(12).fillColor('#111827');
  doc.text(toVisual('مبلغ قابل پرداخت'), 380, ty + 8, { width: 120, align: 'right' });
  doc.text(formatMoney(inv.totalAmount, inv.currency), 300, ty + 8, { width: 160, align: 'right' });

  if (inv.payment?.gatewayTxId) {
    doc.font(FONT_REGULAR).fontSize(9).fillColor('#9ca3af');
    doc.text(
      toVisual('کد پیگیری: ' + faDigits(String(inv.payment.gatewayTxId))),
      40,
      ty + 40,
      { width: 515, align: 'right' },
    );
  }
}

function drawFooter(doc, inv) {
  doc.strokeColor('#e5e7eb').lineWidth(1).moveTo(40, 762).lineTo(555, 762).stroke();
  doc.font(FONT_REGULAR).fontSize(9).fillColor('#9ca3af');
  doc.text(toVisual('وضعیت پرداخت: ' + (inv.paymentStatus === 'paid' ? 'پرداخت شده' : inv.paymentStatus)), 40, 772, { width: 250, align: 'right' });
  doc.text(toVisual('تاریخ ثبت: ' + formatDate(inv.createdAt)), 310, 772, { width: 245, align: 'right' });
}

let invoiceNumber = '';

/**
 * Generate an A4 invoice PDF for one order. Returns a Promise<Buffer>.
 */
async function generateInvoicePdf(inv) {
  if (!fs.existsSync(FONT_REGULAR) || !fs.existsSync(FONT_BOLD)) {
    throw new Error('Persian fonts missing. Expected at: ' + FONT_REGULAR);
  }

  invoiceNumber = inv.orderNumber || '';

  const doc = new PDFDocument({ size: 'A4', layout: 'portrait', margin: 40 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  drawHeader(doc);
  drawCustomer(doc, inv);
  drawItems(doc, inv);
  drawTotals(doc, inv);
  drawFooter(doc, inv);

  doc.end();
  return done;
}

module.exports = {
  generateInvoicePdf,
  formatMoney,
  formatDate,
  toVisual,
};