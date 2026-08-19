import nodemailer from 'nodemailer';
import { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, EMAIL_FROM } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { emailCircuitBreaker } from './circuit-breaker.service.js';

// Browser-visible base URLs for building email links. API_BASE_URL inside the
// container is the internal docker hostname (custom-api:3000) and MUST NOT be
// used in a link the browser has to open. NEXT_PUBLIC_API_URL is the public
// API domain (https://api.ghaemplast.com).
const PUBLIC_API_URL =
  process.env.PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.ghaemplast.com';
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://ghaemplast.com';

const transporter = nodemailer.createTransport({
  host: EMAIL_HOST,
  port: Number(EMAIL_PORT),
  secure: Number(EMAIL_PORT) === 465, // true for 465 (SSL), false for 587 (STARTTLS)
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS,
  },
});

const BRAND = 'قائم پلاست';
const BRAND_TAG = 'ظروف گیاهی · لیوان کاغذی · ظروف آلومینیومی · بسته‌بندی فوم';

/**
 * Shared Ghaem Plastic email layout — flat B2B design, Vazirmatn, RTL.
 * No gradients, minimal rounding, restrained single accent color.
 * @param {{title: string, message: string, ctaText?: string, ctaUrl?: string, code?: string, note?: string}} opts
 */
function renderEmail({ title, message, ctaText, ctaUrl, code, note }) {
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
            <div class="brand">${BRAND}</div>
            <div class="tag">${BRAND_TAG}</div>
          </div>
          <div class="content">
            <h1 class="title">${title}</h1>
            <p class="message">${message}</p>
            ${ctaHtml}
            ${codeHtml}
            <p class="note">${note || ''}</p>
          </div>
          <div class="footer">
            <div class="brand-sm">${BRAND} (Ghaem Plastic)</div>
            <div class="sub">اصفهان، ایران — پیگیری سفارش و پشتیبانی در وب‌سایت قائم پلاست</div>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

export const sendVerificationEmail = async (to, token) => {
  const verificationLink = `${FRONTEND_URL}/auth/verify-email?token=${token}`;

  const emailHtml = renderEmail({
    title: 'فعال‌سازی حساب شما',
    message: 'فقط یک قدم تا فعال‌سازی حساب شما در قائم پلاست مانده است. برای فعال‌سازی، روی دکمهٔ زیر کلیک کنید.',
    ctaText: 'تایید و فعال‌سازی حساب',
    ctaUrl: verificationLink,
    note: 'این لینک تا ۱ ساعت معتبر است. اگر شما این درخواست را نداده‌اید، می‌توانید این ایمیل را نادیده بگیرید.',
  });

  const mailOptions = {
    from: EMAIL_FROM,
    to,
    subject: `حساب کاربری خود را در ${BRAND} تایید کنید`,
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
  const loginLink = `${PUBLIC_API_URL}/api/auth/magic-link/verify?token=${token}`;

  const emailHtml = renderEmail({
    title: 'ورود به حساب کاربری',
    message: `شما درخواست ورود بدون رمز عبور به حساب خود در ${BRAND} را داده‌اید. برای ورود، روی دکمهٔ زیر کلیک کنید.`,
    ctaText: 'ورود به حساب',
    ctaUrl: loginLink,
    note: 'این لینک یک‌بارمصرف است و تا ۱۵ دقیقه معتبر است. آن را با کسی به اشتراک نگذارید.',
  });

  const mailOptions = {
    from: EMAIL_FROM,
    to,
    subject: `لینک ورود به ${BRAND}`,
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
 * Sends a short numeric login code (passwordless email). Used by the
 * /api/auth/initiate flow for the email path.
 * @param {string} to - The recipient's email address.
 * @param {string} code - The 6-digit verification code.
 */
export const sendVerificationCode = async (to, code) => {
  const emailHtml = renderEmail({
    title: 'کد ورود به حساب',
    message: `برای ورود به حساب خود در ${BRAND}، از کد زیر استفاده کنید.`,
    code,
    note: 'این کد تا ۱۰ دقیقه معتبر است. اگر شما این درخواست را نداده‌اید، این ایمیل را نادیده بگیرید.',
  });

  const mailOptions = {
    from: EMAIL_FROM,
    to,
    subject: `کد ورود به ${BRAND}`,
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
