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
