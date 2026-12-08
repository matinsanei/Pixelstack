import localFont from "next/font/local";

// Local fonts — no network request during Docker build or on air-gapped systems.
// Files live in public/fonts/ and are served as static assets.
export const inter = localFont({
  src: "../../public/fonts/InterVariable.woff2",
  variable: "--font-inter",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "sans-serif"],
});

export const arad = localFont({
  src: "../../public/fonts/AradVF.woff2",
  variable: "--font-arad",
  display: "swap",
  preload: true,
  fallback: ["Vazirmatn", "Estedad", "system-ui", "sans-serif"],
});

// Complementary display fonts for enterprise static-page headings (en/fa).
// preload: false — fetched lazily only when the page that uses them renders.
export const vazirmatn = localFont({
  src: [
    { path: "../../public/fonts/vazirmatn/Vazirmatn-Bold.woff2", weight: "700", style: "normal" },
    { path: "../../public/fonts/vazirmatn/Vazirmatn-Black.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-vazirmatn",
  display: "swap",
  preload: false,
  fallback: ["system-ui", "sans-serif"],
});

export const shabnam = localFont({
  src: [
    { path: "../../public/fonts/shabnam/Shabnam.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/shabnam/Shabnam-Medium.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/shabnam/Shabnam-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-shabnam",
  display: "swap",
  preload: false,
  fallback: ["system-ui", "sans-serif"],
});

export const ganjnameh = localFont({
  src: "../../public/fonts/ganjnameh/GanjNamehSans-Regular_p30download.com.woff2",
  variable: "--font-ganjnameh",
  display: "swap",
  preload: false,
  fallback: ["system-ui", "sans-serif"],
});

export const jetbrainsMono = localFont({
  src: "../../public/fonts/JetBrainsMono.woff2",
  variable: "--font-jetbrains-mono",
  display: "swap",
  preload: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});
