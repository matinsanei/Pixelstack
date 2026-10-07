import nodemailer from 'nodemailer';
import { logger } from '../utils/logger.js';
import { emailCircuitBreaker } from './circuit-breaker.service.js';
import { emailConfig, companyInfo, paymentUrls } from '../config/shop-settings.js';
import { RequestContextStore } from '../core/request-context.js';

// Fleet: one SMTP transporter per shop (host/user differ per seller).
// Cached by shop+credential hash; single-shop deployments get exactly one.
const transporters = new Map();

function shopMail() {
  const shopId = RequestContextStore.get().shopId || 'default';
  const cfg = emailConfig(shopId);
  const key = `${shopId}|${cfg.host}|${cfg.user}`;
  let t = transporters.get(key);
  if (!t) {
    t = nodemailer.createTransport({
      host: cfg.host,
      port: Number(cfg.port),
      secure: Number(cfg.port) === 465,
      auth: { user: cfg.user, pass: cfg.pass },
    });
    transporters.set(key, t);
  }
  const company = companyInfo(shopId);
  const urls = paymentUrls(shopId);
  return {
    transporter: t,
    from: cfg.from,
    brand: company.name || 'فروشگاه',
    brandTag: company.description || '',
    frontendUrl: urls.frontendUrl || process.env.FRONTEND_URL || '',
    publicApiUrl: process.env.PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL || '',
  };
}

/**
 * Shared Ghaem Plastic email layout — flat B2B design, Vazirmatn, RTL.
 * No gradients, minimal rounding, restrained single accent color.
 * @param {{title: string, message: string, ctaText?: string, ctaUrl?: string, code?: string, note?: string}} opts
 */
function renderEmail({ title, message, ctaText, ctaUrl, code, note }, brand, brandTag) {
  const ctaHtml = ctaText && ctaUrl
    ? `<div class="btn-wrap"><a class="btn" href="${ctaUrl}">${ctaText}</a></div>`
    : '';
  const codeHtml = code
    ? `<div class="code-box">
         <div class="code-label">کد ورود شما</div>
         <div class="code">${code}</div>
       </div>`
    : '';

  return `
    <!DOCTYPE html>
    <html lang="fa" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { margin: 0; padding: 0; background-color: #f4f5f7; font-family: Tahoma, 'Segoe UI', Arial, sans-serif; }
        .wrapper { padding: 28px 16px; }
        .card { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 6px; overflow: hidden;
                box-shadow: 0 1px 3px rgba(17,24,39,0.06); border: 1px solid #e5e7eb; }
        .topbar { height: 4px; background: #7c3aed; }
        .header { padding: 28px 32px 8px; }
        .brand { color: #1f2937; font-size: 18px; font-weight: 800; letter-spacing: 0.3px; }
        .tag { color: #6b7280; font-size: 12px; margin-top: 6px; line-height: 1.8; }
        .content { padding: 16px 32px 32px; }
        .title { font-size: 19px; font-weight: 800; color: #111827; margin: 0 0 12px; text-align: center; }
        .message { font-size: 14px; line-height: 2; color: #4b5563; text-align: center; margin: 0; }
        .btn-wrap { text-align: center; margin: 24px 0 8px; }
        .btn { display: inline-block; background: #7c3aed; color: #ffffff; padding: 12px 36px; border-radius: 4px;
               text-decoration: none; font-size: 14px; font-weight: 700; }
        .code-box { text-align: center; margin: 22px 0 8px; padding: 20px; background: #f9fafb;
                    border: 1px solid #e5e7eb; border-radius: 4px; }
        .code-label { font-size: 12px; color: #6b7280; font-weight: 700; margin-bottom: 10px; }
        .code { font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #7c3aed; direction: ltr; }
        .note { font-size: 12px; color: #9ca3af; text-align: center; line-height: 1.9; margin-top: 20px; }
        .footer { background: #f4f5f7; padding: 18px 32px; text-align: center; border-top: 1px solid #e5e7eb; }
        .footer .brand-sm { color: #4b5563; font-size: 12px; font-weight: 700; }
        .footer .sub { color: #9ca3af; font-size: 11px; margin-top: 4px; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="card">
          <div class="topbar"></div>
          <div class="header">
            <div class="brand">${brand}</div>
            <div class="tag">${brandTag}</div>
          </div>
          <div class="content">
            <h1 class="title">${title}</h1>
            <p class="message">${message}</p>
            ${ctaHtml}
            ${codeHtml}
            <p class="note">${note || ''}</p>
          </div>
          <div class="footer">
            <div class="brand-sm">${brand}</div>
            <div class="sub">${brandTag}</div>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

export const sendVerificationEmail = async (to, token) => {
  const { transporter, from, brand, brandTag, frontendUrl } = shopMail();
  const verificationLink = `${frontendUrl}/auth/verify-email?token=${token}`;

  const emailHtml = renderEmail({
    title: 'فعال‌سازی حساب شما',
    message: `فقط یک قدم تا فعال‌سازی حساب شما در ${brand} مانده است. برای فعال‌سازی، روی دکمهٔ زیر کلیک کنید.`,
    ctaText: 'تایید و فعال‌سازی حساب',
    ctaUrl: verificationLink,
    note: 'این لینک تا ۱ ساعت معتبر است. اگر شما این درخواست را نداده‌اید، می‌توانید این ایمیل را نادیده بگیرید.',
  }, brand, brandTag);

  const mailOptions = {
    from,
    to,
    subject: `حساب کاربری خود را در ${brand} تایید کنید`,
    html: emailHtml,
  };

  try {
    await emailCircuitBreaker.execute(() => transporter.sendMail(mailOptions));
    logger.info(`Verification email sent to ${to}`);
  } catch (error) {
    logger.error(`Failed to send verification email to ${to}`, error);
    throw new Error('Could not send verification email.');
  }
};

export const sendMagicLinkEmail = async (to, token) => {
  const { transporter, from, brand, brandTag, publicApiUrl } = shopMail();
  const loginLink = `${publicApiUrl}/api/auth/magic-link/verify?token=${token}`;

  const emailHtml = renderEmail({
    title: 'ورود به حساب کاربری',
    message: `شما درخواست ورود بدون رمز عبور به حساب خود در ${brand} را داده‌اید. برای ورود، روی دکمهٔ زیر کلیک کنید.`,
    ctaText: 'ورود به حساب',
    ctaUrl: loginLink,
    note: 'این لینک یک‌بارمصرف است و تا ۱۵ دقیقه معتبر است. آن را با کسی به اشتراک نگذارید.',
  }, brand, brandTag);

  const mailOptions = {
    from,
    to,
    subject: `لینک ورود به ${brand}`,
    html: emailHtml,
  };

  try {
    await emailCircuitBreaker.execute(() => transporter.sendMail(mailOptions));
    logger.info(`Magic link email sent to ${to}`);
  } catch (error) {
    logger.error(`Failed to send magic link email to ${to}`, error);
    throw new Error('Could not send magic link email.');
  }
};

/**
 * Generic plain notification (hub + platform). Unlike the auth emails above,
 * the caller supplies every string — bilingual callers (hub EN/FA) format
 * their own subject/title/message. Never throws for missing SMTP config at
 * import time; throws on send failure so callers can degrade to logs.
 * @param {string} to
 * @param {{subject: string, title: string, message: string, ctaText?: string, ctaUrl?: string, code?: string, note?: string}} opts
 */
export const sendNotificationEmail = async (to, opts) => {
  const { transporter, from, brand, brandTag } = shopMail();
  const emailHtml = renderEmail(
    {
      title: opts.title,
      message: opts.message,
      ctaText: opts.ctaText,
      ctaUrl: opts.ctaUrl,
      code: opts.code,
      note: opts.note,
    },
    brand,
    brandTag,
  );
  try {
    await emailCircuitBreaker.execute(() =>
      transporter.sendMail({ from, to, subject: opts.subject, html: emailHtml }),
    );
    logger.info(`Notification email sent to ${to}: ${opts.subject}`);
  } catch (error) {
    logger.error(`Failed to send notification email to ${to}`, error);
    throw new Error('Could not send notification email.');
  }
};

/**
 * Sends a short numeric login code (passwordless email). Used by the
 * /api/auth/initiate flow for the email path.
 * @param {string} to - The recipient's email address.
 * @param {string} code - The 6-digit verification code.
 */
export const sendVerificationCode = async (to, code) => {
  const { transporter, from, brand, brandTag } = shopMail();
  const emailHtml = renderEmail({
    title: 'کد ورود به حساب',
    message: `برای ورود به حساب خود در ${brand}، از کد زیر استفاده کنید.`,
    code,
    note: 'این کد تا ۱۰ دقیقه معتبر است. اگر شما این درخواست را نداده‌اید، این ایمیل را نادیده بگیرید.',
  }, brand, brandTag);

  const mailOptions = {
    from,
    to,
    subject: `کد ورود به ${brand}`,
    html: emailHtml,
  };

  try {
    await emailCircuitBreaker.execute(() => transporter.sendMail(mailOptions));
    logger.info(`Verification code email sent to ${to}`);
  } catch (error) {
    logger.error(`Failed to send verification code email to ${to}`, error);
    throw new Error('Could not send verification code email.');
  }
};
