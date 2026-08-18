// src/utils/saleor-id.js
/**
 * تبدیل شناسه global Saleor (base64) به عدد صحیح
 * مثال: "UHJvZHVjdDoxNjQ=" → 164
 */
export const fromGlobalId = (globalId) => {
  if (typeof globalId !== 'string' || globalId.length === 0) return null;
  const trimmed = globalId.trim();
  // Plain numeric ID (e.g. "3") — some frontend callers pass the raw DB id.
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  try {
    const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
    const [, id] = decoded.split(':');
    const parsed = parseInt(id, 10);
    return isNaN(parsed) ? null : parsed;
  } catch {
    return null;
  }
};

/**
 * تبدیل عدد صحیح به شناسه global Saleor
 * مثال: 164 → "UHJvZHVjdDoxNjQ="
 */
export const toGlobalId = (type, id) => {
  return Buffer.from(`${type}:${id}`).toString('base64');
};