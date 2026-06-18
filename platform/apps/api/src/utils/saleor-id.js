// src/utils/saleor-id.js
/**
 * تبدیل شناسه global Saleor (base64) به عدد صحیح
 * مثال: "UHJvZHVjdDoxNjQ=" → 164
 */
export const fromGlobalId = (globalId) => {
  try {
    const decoded = Buffer.from(globalId, 'base64').toString('utf8');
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