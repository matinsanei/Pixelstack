"use client";

import React, { useMemo, useRef } from "react";
import Icon from "@/shared/ui/AppIcon";
import { formatMoney, intlLocale } from "@/lib/format-money";
import { useShop } from "@/core/providers/ShopContext";
import { useTranslations, useLocale } from "next-intl";
import type { CartData, CartLine, User } from "@/shared/types";

interface InvoiceModalProps {
  open: boolean;
  cart: CartData;
  user?: User | null;
  onClose: () => void;
}

// Company registration / banking details — filled per deployment via env.
const SELLER_ADDRESS = process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "";
const SELLER_ECONOMICAL_CODE = process.env.NEXT_PUBLIC_ECONOMICAL_CODE || "";
const SELLER_BANK = process.env.NEXT_PUBLIC_BANK_NAME || "";
const SELLER_SHEBA = process.env.NEXT_PUBLIC_SHEBA || "";

type Str = ReturnType<typeof useTranslations>;

interface InvoiceData {
  invoiceNo: string;
  issueDate: string;
  dueDate: string;
  sellerName: string;
  sellerAddress: string;
  sellerPhone: string;
  sellerEmail: string;
  footerLine: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  subtotal: string;
  discount: string;
  tax: string;
  shipping: string;
  grandTotal: string;
  itemsCount: string;
  lines: {
    row: string;
    name: string;
    variantName: string;
    unit: string;
    qty: string;
    unitPrice: string;
    amount: string;
  }[];
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}

function unitOf(t: Str, name?: string | null): string {
  if (!name) return t("unitPiece");
  if (name.includes("کارتن")) return t("unitCarton");
  if (name.includes("بسته")) return t("unitPack");
  if (name.includes("جعبه")) return t("unitBox");
  return t("unitPiece");
}

function lineNet(line: CartLine): number {
  const p = line.product;
  if (!p) return 0;
  if (typeof p.netPrice === "number") return p.netPrice;
  if (typeof p.grossPrice === "number" && typeof p.taxAmount === "number") {
    return p.grossPrice - p.taxAmount;
  }
  return p.price;
}

function lineGross(line: CartLine): number {
  const p = line.product;
  if (!p) return 0;
  return p.grossPrice ?? p.price ?? 0;
}

/**
 * Builds the invoice as a fully standalone HTML document (its own <html>,
 * embedded CSS, A4 print rules). The frontend hosts this exact document in an
 * iframe and printing happens directly on the iframe's document — so "Save as
 * PDF" renders the real HTML, never a screenshot of a modal overlay.
 */
function buildInvoiceHtml(t: Str, data: InvoiceData): string {
  const fmt = (v: string, cls: string) => `<td class="${cls}">${v}</td>`;
  const rows = data.lines
    .map(
      (l) => `<tr>
        ${fmt(l.row, "c mute")}
        <td class="desc"><span class="pn">${esc(l.name)}</span><span class="pv">${esc(l.variantName)}</span></td>
        ${fmt(l.unit, "c")}
        ${fmt(l.qty, "c b")}
        ${fmt(l.unitPrice, "l")}
        ${fmt(l.amount, "l b")}
      </tr>`,
    )
    .join("\n");

  return `<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(data.invoiceNo)} — ${esc(t("issuedInvoice"))}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root { color-scheme: light; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @font-face {
    font-family: "Estedad";
    src: url("/fonts/Estedad-Variable.woff2") format("woff2-variations");
    font-weight: 100 900;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "Arad";
    src: url("/fonts/AradVF.woff2") format("woff2-variations");
    font-weight: 100 900;
    font-style: normal;
    font-display: swap;
  }
  body {
    font-family: "Estedad", "Arad", Tahoma, "Segoe UI", Arial, sans-serif;
    background: #e2e8f0; color: #0f172a; font-size: 13px; line-height: 1.7;
  }
  .sheet {
    background: #fff; max-width: 210mm; min-height: 297mm;
    margin: 0 auto; padding: 9mm 12mm 6mm;
    box-shadow: 0 10px 40px rgba(15,23,42,.18);
  }
  .band { height: 6px; background: #1e293b; }

  /* ── header ── */
  .hdr { display: grid; grid-template-columns: 1fr auto 1fr; gap: 10mm; align-items: start; }
  .party { font-size: 12px; color: #475569; }
  .party .k { font-size: 10px; font-weight: 700; letter-spacing: .12em; color: #94a3b8; }
  .party .name { font-size: 16px; font-weight: 700; color: #0f172a; margin-top: 2mm; }
  .party ul { list-style: none; margin-top: 2.5mm; }
  .party li { display: flex; gap: 4px; }
  .title { text-align: center; padding: 0 8mm; border-inline: 1px solid #e2e8f0; }
  .title h1 { font-size: 24px; font-weight: 700; }
  .title .sub { font-size: 9px; letter-spacing: .4em; color: #94a3b8; }
  .title dl { margin-top: 4mm; display: grid; gap: 1mm; }
  .title dl > div { display: flex; justify-content: space-between; gap: 8mm; font-size: 12px; }
  .title dt { color: #94a3b8; }
  .title dd { font-weight: 700; }
  .ok { color: #047857; }

  .rule { border-top: 2px double #cbd5e1; margin: 6mm 0; }

  /* ── items ── */
  table.items { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  table.items th {
    background: #f1f5f9; border: 1px solid #cbd5e1; padding: 2.2mm 2.5mm;
    text-align: right; font-size: 12px; color: #334155;
  }
  table.items th.l, table.items td.l { text-align: left; }
  table.items th.c, table.items td.c { text-align: center; }
  table.items td { border: 1px solid #cbd5e1; padding: 2.2mm 2.5mm; vertical-align: top; }
  table.items td.desc .pn { display: block; font-weight: 700; color: #0f172a; }
  table.items td.desc .pv { display: block; font-size: 11px; color: #94a3b8; }
  table.items td.b { font-weight: 700; }
  table.items td.mute { color: #94a3b8; }
  table.items tr:nth-child(even) td { background: #f8fafc; }

  /* ── bottom: stamps + totals ── */
  .bottom { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; margin-top: 6mm; }
  .stamps { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; align-content: start; }
  .stamp { border: 1px dashed #94a3b8; border-radius: 2mm; height: 28mm; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 2mm; }
  .stamp p { font-size: 10px; color: #94a3b8; font-weight: 700; }
  .totals { border: 1px solid #cbd5e1; }
  .totals .tr { display: flex; justify-content: space-between; padding: 2.2mm 4mm; border-bottom: 1px solid #cbd5e1; font-size: 12.5px; }
  .totals .tr:last-of-type { border-bottom: none; }
  .totals .tr span:last-child { font-weight: 700; }
  .totals .sum { background: #f1f5f9; font-size: 14px; }
  .totals .sum span:last-child { font-weight: 700; }
  .totals .cnt { font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; }

  /* ── blocks: notes + bank ── */
  .blocks { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; margin-top: 6mm; }
  .block { border: 1px solid #cbd5e1; border-radius: 2mm; padding: 4mm; font-size: 12px; color: #475569; }
  .block .bt { font-weight: 700; color: #0f172a; margin-bottom: 1.5mm; }
  .block ul { list-style: none; }
  .foot { border-top: 1px solid #e2e8f0; margin-top: 6mm; padding-top: 3mm; text-align: center; font-size: 11px; color: #94a3b8; }

  @media print {
    @page { size: A4; margin: 0; }
    body { background: #fff; }
    .sheet { max-width: none; min-height: 0; margin: 0; box-shadow: none; padding: 4mm 10mm 6mm; }
  }
  @media (max-width: 720px) {
    .hdr { grid-template-columns: 1fr; gap: 4mm; }
    .title { border: none; padding: 4mm 0; }
    .bottom, .blocks { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
  <div class="band"></div>
  <div class="sheet">
    <!-- ═══ HEADER ═══ -->
    <div class="hdr">
      <div class="party">
        <p class="k">${esc(t("seller"))}</p>
        <p class="name">${esc(data.sellerName)}</p>
        <ul>
          <li><span>${esc(t("address"))}:</span> <span>${esc(data.sellerAddress || "—")}</span></li>
          <li><span>${esc(t("phone"))}:</span> <span>${esc(data.sellerPhone || "—")}</span></li>
          <li><span>${esc(t("economicalCode"))}:</span> <span>${esc(SELLER_ECONOMICAL_CODE || "—")}</span></li>
        </ul>
      </div>
      <div class="title">
        <h1>${esc(t("issuedInvoice"))}</h1>
        <p class="sub">INVOICE</p>
        <dl>
          <div><dt>${esc(t("invoiceNo"))}</dt><dd>${esc(data.invoiceNo)}</dd></div>
          <div><dt>${esc(t("issueDate"))}</dt><dd>${esc(data.issueDate)}</dd></div>
          <div><dt>${esc(t("dueDate"))}</dt><dd>${esc(data.dueDate)}</dd></div>
          <div><dt>${esc(t("status"))}</dt><dd class="ok">${esc(t("issued"))}</dd></div>
        </dl>
      </div>
      <div class="party">
        <p class="k">${esc(t("buyer"))}</p>
        <p class="name">${esc(data.buyerName)}</p>
        <ul>
          <li><span>${esc(t("phone"))}:</span> <span>${esc(data.buyerPhone || "—")}</span></li>
          <li><span>${esc(t("email"))}:</span> <span>${esc(data.buyerEmail || "—")}</span></li>
          <li><span>${esc(t("economicalCode"))}:</span> <span>—</span></li>
        </ul>
      </div>
    </div>

    <div class="rule"></div>

    <!-- ═══ LINE ITEMS ═══ -->
    <table class="items">
      <thead>
        <tr>
          <th class="c" style="width:10mm">${esc(t("row"))}</th>
          <th>${esc(t("description"))}</th>
          <th class="c" style="width:16mm">${esc(t("unit"))}</th>
          <th class="c" style="width:14mm">${esc(t("qty"))}</th>
          <th class="l" style="width:40mm">${esc(t("unitPrice"))}</th>
          <th class="l" style="width:44mm">${esc(t("amount"))}</th>
        </tr>
      </thead>
      <tbody>
${rows}
      </tbody>
    </table>

    <!-- ═══ STAMPS + TOTALS ═══ -->
    <div class="bottom">
      <div class="stamps">
        <div class="stamp"><p>${esc(t("sellerStamp"))}</p></div>
        <div class="stamp"><p>${esc(t("buyerStamp"))}</p></div>
      </div>
      <div class="totals">
        <div class="tr"><span>${esc(t("subtotal"))}</span><span>${esc(data.subtotal)}</span></div>
        <div class="tr"><span>${esc(t("discount"))}</span><span>${esc(data.discount)}</span></div>
        <div class="tr"><span>${esc(t("taxLabel"))}</span><span>${esc(data.tax)}</span></div>
        <div class="tr"><span>${esc(t("shipping"))}</span><span>${esc(data.shipping)}</span></div>
        <div class="tr sum"><span>${esc(t("grandTotal"))}</span><span>${esc(data.grandTotal)}</span></div>
        <div class="tr cnt">${esc(data.itemsCount)}</div>
      </div>
    </div>

    <!-- ═══ NOTES + BANK ═══ -->
    <div class="blocks">
      <div class="block">
        <p class="bt">${esc(t("notes"))}</p>
        <p>${esc(t("notesText"))}</p>
      </div>
      <div class="block">
        <p class="bt">${esc(t("bankAccount"))}</p>
        <ul>
          <li>${esc(t("bankName"))}: ${esc(SELLER_BANK || "—")}</li>
          <li>${esc(t("shaba"))}: ${esc(SELLER_SHEBA || "—")}</li>
          <li>${esc(t("email"))}: ${esc(data.sellerEmail || "—")}</li>
        </ul>
      </div>
    </div>

    <div class="foot">${esc(data.footerLine)}</div>
  </div>
</body>
</html>`;
}

export default function InvoiceModal({ open, cart, user, onClose }: InvoiceModalProps) {
  const t = useTranslations("invoice");
  const locale = useLocale();
  const shop = useShop();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const currency = cart.currency;
  const sellerName = shop.brand.name || (locale === "fa" ? "فروشگاه اینترنتی" : "Online store");
  const sellerAddress = shop.brand.address || SELLER_ADDRESS || "";
  const sellerPhone = shop.brand.supportPhone || "";
  const sellerEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";

  // Locale-driven formatting: derived from the route locale, never the shop.
  // `fa` keeps the Jalali calendar + Persian digits; `en` uses Gregorian.
  const loc = intlLocale(locale);
  const useJalali = (locale || "").split(/[-_]/)[0]?.toLowerCase() === "fa";
  const shopCurrency = shop.settings.currency;

  const invoiceNo = useMemo(() => {
    if (typeof window === "undefined") return "";
    const year = new Intl.DateTimeFormat(
      useJalali ? "fa-IR-u-ca-persian" : "en-US",
      { year: "numeric" },
    ).format(new Date());
    const seq = Math.floor(1000 + Math.random() * 9000);
    return `GP-${year}-${seq}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const locDate = (d: Date) =>
    d.toLocaleDateString(loc, { year: "numeric", month: "long", day: "numeric" });

  const issueDate = useMemo(() => locDate(new Date()), [loc]);
  const dueDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return locDate(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc]);

  // Close on Escape
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const formatPrice = (amount: number) => formatMoney(amount, currency, loc, shopCurrency);
  const locNum = (n: number) => n.toLocaleString(loc);

  // B2B invoice math — net line amounts + a separate VAT row, matching the
  // cart's Saleor-derived tax. Falls back to gross when no net data exists.
  const hasNet = typeof cart.subtotalNet === "number";
  const lineAmount = (line: CartLine) =>
    hasNet ? lineNet(line) * line.quantity : lineGross(line) * line.quantity;

  const subtotal = hasNet
    ? cart.subtotalNet!
    : cart.lines.reduce((s, l) => s + lineGross(l) * l.quantity, 0);
  const discount = cart.discount?.amount ?? 0;
  const tax = hasNet ? (cart.tax ?? 0) : 0;
  const shipping = cart.shippingPrice?.gross?.amount ?? 0;
  const grandTotal =
    cart.totalPrice?.gross?.amount ?? subtotal - discount + tax + shipping;

  const buyerName =
    user?.firstName ||
    user?.username ||
    user?.authMethods?.email?.email ||
    t("customer");

  const buyerPhone = user?.authMethods?.phone?.number || "";
  const buyerEmail =
    user?.authMethods?.email?.email || user?.external?.saleorEmail || "";

  const data: InvoiceData = {
    invoiceNo,
    issueDate,
    dueDate,
    sellerName,
    sellerAddress,
    sellerPhone,
    sellerEmail,
    footerLine: sellerName,
    buyerName,
    buyerPhone,
    buyerEmail,
    subtotal: formatPrice(subtotal),
    discount: formatPrice(discount),
    tax: formatPrice(tax),
    shipping: formatPrice(shipping),
    grandTotal: formatPrice(grandTotal),
    itemsCount: t("itemsCount", { count: cart.lines.length }),
    lines: cart.lines.map((line, i) => {
      const p = line.product;
      const unit = hasNet ? lineNet(line) : lineGross(line);
      return {
        row: locNum(i + 1),
        name: p?.name ?? "",
        variantName: p?.variantName ?? t("noVariant"),
        unit: unitOf(t, p?.variantName),
        qty: locNum(line.quantity),
        unitPrice: formatPrice(unit),
        amount: formatPrice(lineAmount(line)),
      };
    }),
  };

  const html = useMemo(() => buildInvoiceHtml(t, data), [t, data]);

  if (!open) return null;

  const handlePrint = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div className="h-full max-w-[830px] mx-auto flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex-1 min-h-0 rounded-t-xl overflow-hidden bg-white shadow-2xl border border-white/10">
          <iframe
            ref={iframeRef}
            title="invoice"
            srcDoc={html}
            className="w-full h-full bg-white"
          />
        </div>
        <div className="h-16 flex-shrink-0 flex items-center justify-center gap-3 bg-white dark:bg-[#0a0a0a] rounded-b-xl border-t border-gray-200 dark:border-white/10 px-4">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 h-11 px-7 rounded-full bg-zinc-900 hover:bg-zinc-900 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white font-bold shadow-[0_0_25px_rgba(0,0,0,0.25)] dark:shadow-[0_0_25px_rgba(255,255,255,0.12)] hover:shadow-[0_0_35px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_0_35px_rgba(255,255,255,0.18)] transition-all duration-200 active:scale-[0.98]"
          >
            <Icon name="ArrowDownToLine" size={18} />
            {t("print")}
          </button>
          <button
            onClick={onClose}
            className="inline-flex items-center gap-2 h-11 px-7 rounded-full border border-gray-300 dark:border-white/20 text-gray-700 dark:text-white font-bold hover:bg-gray-100 dark:hover:bg-white/10 transition-colors active:scale-[0.98]"
          >
            <Icon name="X" size={18} />
            {t("close")}
          </button>
        </div>
      </div>
    </div>
  );
}