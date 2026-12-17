// apps/api/src/utils/phone-normalize.js
//
// One canonical form for phone identifiers. The OTP code key, the send/verify
// cooldowns and the user lookup all use it, so a number typed as "0912 345-6789"
// and "09123456789" hits the same key. Emails pass through unchanged.

export const toEnglishDigits = (value) => {
  if (value == null) return "";
  return String(value)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
};

export const normalizePhone = (value) =>
  toEnglishDigits(value).replace(/[\s()-]+/g, "").trim();

/** Normalize any auth identifier: phones get the canonical form, emails are only trimmed. */
export const normalizeIdentifier = (value) => {
  const raw = value == null ? "" : String(value).trim();
  if (!raw) return "";
  // Emails stay byte-for-byte: the stored code key and the user lookup must
  // keep matching the address exactly as the caller typed it.
  return raw.includes("@") ? raw : normalizePhone(raw);
};
