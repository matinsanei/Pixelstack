// src/services/hub-notify.service.ts
//
// Hub applicant notifications (Phase-1 multi-tenancy: hub account APIs).
//
// Every function is best-effort and NEVER throws: when SMTP is not
// configured (common pre-launch) the notification is logged so operators
// keep full visibility, and callers never 500 because of mail infra.
// Bilingual (EN + FA) bodies — the hub serves both locales.

import { logger } from "../utils/logger.js";
import { sendNotificationEmail } from "./email.service.js";

export interface ApplicationNotice {
  to: string;
  slug: string;
  name: string;
  planSlug?: string | null;
  address?: string | null;
  reason?: string | null;
}

const HUB_URL = process.env.HUB_PUBLIC_URL ||
  (process.env.HUB_DOMAIN ? `https://${process.env.HUB_DOMAIN}` : "https://hub.artemify.cloud");

async function send(to: string, opts: { subject: string; title: string; message: string; ctaText?: string; ctaUrl?: string; note?: string }): Promise<boolean> {
  if (!to) return false;
  try {
    await sendNotificationEmail(to, opts);
    return true;
  } catch (error: any) {
    // SMTP down / unconfigured → log the full content so nothing is lost.
    logger.warn(`[HubNotify] mail unsent to=${to} subject=${opts.subject}: ${error?.message || error}`);
    logger.info(`[HubNotify:content] to=${to} :: ${opts.title} :: ${opts.message}`);
    return false;
  }
}

/** Confirmation immediately after POST /api/hub/apply. */
export async function notifyApplicationReceived(n: ApplicationNotice): Promise<boolean> {
  return send(n.to, {
    subject: `Application received — ${n.slug} / درخواست شما ثبت شد`,
    title: `Application received — ${n.name}`,
    message:
      `We received your shop application for "${n.slug}" and it is now pending review. ` +
      `You can track its status anytime in your hub dashboard.\n\n` +
      `درخواست فروشگاه «${n.slug}» با موفقیت ثبت شد و در صف بررسی قرار گرفت. ` +
      `وضعیت آن را هر زمان از داشبورد هاب دنبال کنید.`,
    ctaText: "Track in hub dashboard / پیگیری در داشبورد",
    ctaUrl: `${HUB_URL}/dashboard`,
    note: n.planSlug ? `Plan: ${n.planSlug}` : undefined,
  });
}

/** Terminal states: shop live (active) or rejected. Called from the admin review routes. */
export async function notifyApplicationDecided(
  n: ApplicationNotice & { status: "active" | "rejected" },
): Promise<boolean> {
  if (n.status === "active") {
    return send(n.to, {
      subject: `Your shop is live — ${n.slug} / فروشگاه شما فعال شد`,
      title: `${n.name} is live`,
      message:
        `Your shop "${n.slug}" is provisioned and live at ${n.address || n.slug}. ` +
        `Sign in to the shop admin to manage your catalog and staff.\n\n` +
        `فروشگاه «${n.slug}» ساخته و فعال شد: ${n.address || n.slug} ` +
        `برای مدیریت کاتالوگ و همکاران وارد پنل فروشگاه شوید.`,
      ctaText: "Open your shop / ورود به فروشگاه",
      ctaUrl: n.address ? `https://${n.address}` : `${HUB_URL}/dashboard`,
    });
  }
  return send(n.to, {
    subject: `Application update — ${n.slug} / نتیجه بررسی درخواست`,
    title: `Application for "${n.slug}" was not approved`,
    message:
      `After review, your application for "${n.slug}" was not approved. ` +
      `Reason: ${n.reason || "not specified"} — you may revise and apply again.\n\n` +
      `پس از بررسی، درخواست «${n.slug}» تأیید نشد. ` +
      `دلیل: ${n.reason || "ذکر نشده"} — می‌توانید اصلاح و دوباره ثبت کنید.`,
    ctaText: "Apply again / ثبت درخواست جدید",
    ctaUrl: `${HUB_URL}/apply`,
  });
}
