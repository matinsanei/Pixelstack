// Bilingual (English/Persian) label helper for the admin UI.
// Payload resolves `{ en, fa }` records through `getTranslation()` against the
// operator's selected admin language, falling back to English.
export const l = (en: string, fa: string): Record<string, string> => ({ en, fa })
