// src/lib/digits.ts
// Normalize Persian/Arabic-Indic digits to ASCII so OTP codes and phone
// numbers sent to the backend are always in the expected (English) form —
// regardless of the keyboard/locale the user types in.

const FA = "۰۱۲۳۴۵۶۷۸۹";
const AR = "٠١٢٣٤٥٦٧٨٩";

export function toEnDigits(input: string | number | null | undefined): string {
  if (input == null) return "";
  return String(input)
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));
}
