// src/utils/saleor-id.js
/**
 * Simple ID utilities — no longer Saleor-specific.
 * fromGlobalId: returns the ID as-is (no base64 decode needed).
 * toGlobalId: returns the ID as-is (no base64 encode needed).
 */
export const fromGlobalId = (id) => {
  if (!id) return null;
  // If it's a base64-encoded Saleor ID, decode it
  try {
    const decoded = Buffer.from(id, 'base64').toString('utf8');
    if (decoded.includes(':')) {
      const [, numericId] = decoded.split(':');
      const parsed = parseInt(numericId, 10);
      return isNaN(parsed) ? id : String(parsed);
    }
  } catch {}
  // Otherwise return as-is
  return id;
};

export const toGlobalId = (type, id) => {
  return String(id);
};
