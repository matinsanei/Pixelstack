import nodemailer from 'nodemailer';
import { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, EMAIL_FROM } from '../config/index.js';
import { logger } from '../utils/logger.js';

// PUBLIC_API_URL is the browser-visible base URL for building magic-link
// verify links. API_BASE_URL is internal (docker service name) and must NOT
// be used here.
const API_BASE_URL =
  process.env.PUBLIC_API_URL ||
  process.env.API_BASE_URL ||
  'http://localhost:3000';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3001';

const transporter = nodemailer.createTransport({
  host: EMAIL_HOST,
  port: Number(EMAIL_PORT),
  secure: Number(EMAIL_PORT) === 465, // true for 465, false for other ports
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS,
  },
});

export const sendVerificationEmail = async (to, token) => {
  const verificationLink = `${FRONTEND_URL}/auth/verify-email?token=${token}`;
  const appName = "PixelStack";

  const emailHtml = `
    <!DOCTYPE html>
    <html lang="fa" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap" rel="stylesheet">
      <style>
        body { font-family: 'Vazirmatn', Arial, sans-serif; background-color: #f4f7f6; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); overflow: hidden; }
        .header { background-color: #4A90E2; color: #ffffff; padding: 30px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; }
        .content { padding: 40px 30px; text-align: center; line-height: 1.8; color: #333; }
        .content p { font-size: 16px; }
        .button-container { margin: 30px 0; }
        .button { background-color: #4A90E2; color: #ffffff; padding: 15px 35px; text-decoration: none; border-radius: 50px; font-weight: bold; font-size: 16px; display: inline-block; }
        .footer { background-color: #f4f7f6; padding: 20px; text-align: center; font-size: 12px; color: #888; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>به ${appName} خوش آمدید!</h1>
        </div>
        <div class="content">
          <p>فقط یک قدم تا تکمیل ثبت‌نام شما باقی مانده است.</p>
          <p>لطفاً برای فعال‌سازی حساب کاربری خود، روی دکمه زیر کلیک کنید.</p>
          <div class="button-container">
            <a href="${verificationLink}" class="button">تایید حساب کاربری</a>
          </div>
          <p style="font-size: 14px; color: #777;">این لینک تا ۱ ساعت آینده معتبر است.</p>
        </div>
        <div class="footer">
          <p>اگر شما این درخواست را نداده‌اید، می‌توانید این ایمیل را نادیده بگیرید.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const mailOptions = {
    from: EMAIL_FROM,
    to: to,
    subject: `حساب کاربری خود را در ${appName} تایید کنید`,
    html: emailHtml,
  };

  try {
    await transporter.sendMail(mailOptions);
    logger.info(`Verification email sent to ${to}`);
  } catch (error) {
    logger.error(`Failed to send email to ${to}`, error);
    throw new Error('Could not send verification email.');
  }
};


/**
 * Sends a magic link email for passwordless login.
 * @param {string} to - The recipient's email address.
 * @param {string} token - The magic link token.
 */
export const sendMagicLinkEmail = async (to, token) => {
  const loginLink = `${API_BASE_URL}/api/auth/magic-link/verify?token=${token}`;
  const appName = "PixelStack";

  const emailHtml = `
    <!DOCTYPE html>
    <html lang="fa" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap" rel="stylesheet">
      <style>
        body { font-family: 'Vazirmatn', Arial, sans-serif; background-color: #f2f5f8; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background-color: #ffffff; border: 1px solid #e8e8e8; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05); overflow: hidden; }
        .header { background-color: #007bff; color: #ffffff; padding: 25px; text-align: center; }
        .header h1 { margin: 0; font-size: 22px; }
        .content { padding: 40px 30px; text-align: center; line-height: 1.8; color: #333; }
        .content p { font-size: 16px; margin-bottom: 25px; }
        .button-container { margin: 25px 0; }
        .button { background-color: #28a745; color: #ffffff; padding: 14px 30px; text-decoration: none; border-radius: 50px; font-weight: bold; font-size: 16px; display: inline-block; }
        .footer { background-color: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #888; border-top: 1px solid #e8e8e8; }
        .footer p { margin: 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>لینک ورود به حساب کاربری</h1>
        </div>
        <div class="content">
          <p>شما درخواست ورود بدون رمز عبور به حساب کاربری خود در ${appName} را داده‌اید.</p>
          <p>برای ورود، روی دکمه زیر کلیک کنید.</p>
          <div class="button-container">
            <a href="${loginLink}" class="button">ورود به حساب</a>
          </div>
          <p style="font-size: 14px; color: #777;">این لینک یک‌بار مصرف بوده و تا ۱۵ دقیقه آینده معتبر است. این لینک را با کسی به اشتراک نگذارید.</p>
        </div>
        <div class="footer">
          <p>اگر شما این درخواست را نداده‌اید، این ایمیل را نادیده بگیرید.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const mailOptions = {
    from: EMAIL_FROM,
    to: to,
    subject: `لینک ورود به ${appName}`,
    html: emailHtml,
  };

  try {
    await transporter.sendMail(mailOptions);
    logger.info(`Magic link email sent to ${to}`);
  } catch (error) {
    logger.error(`Failed to send magic link email to ${to}`, error);
    throw new Error('Could not send magic link email.');
  }
};