/**
 * Reaction emoji gate — MUST match `valid_reaction_emoji` in
 * social-rust/crates/db/src/lib.rs byte-for-byte in behavior:
 * 1..32 UTF-16 code units (JS `length` — astral chars count 2, same as
 * Rust `encode_utf16().count()`), no whitespace, no controls.
 * The Rust unit test `valid_reaction_emoji_*` and the vitest below assert
 * the same vectors on both sides.
 */
export function isValidReactionEmoji(s) {
  if (typeof s !== "string") return false;
  const t = s.trim();
  if (t.length === 0 || t.length > 32) return false;
  if (t !== s) return false; // no leading/trailing whitespace games
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f-\u009f]/.test(t)) return false;
  return true;
}
