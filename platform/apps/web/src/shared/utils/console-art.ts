// PixelStack Minimal Enterprise Console Banner

let shown = false

export function showConsoleArt(): void {
  if (typeof window === 'undefined') return
  if (shown) return
  shown = true

  const isDev = process.env.NODE_ENV !== 'production'
  const docsUrl = process.env.NEXT_PUBLIC_DOCS_URL || ''
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || ''

  const banner = `
┌──────────────────────────┐
│      PIXELSTACK ⚡️       │
│   Enterprise Commerce    │
└──────────────────────────┘
`

  const styles = {
    brand: 'color:#3b82f6;font-size:15px;font-weight:700;',
    accent: 'color:#10b981;font-size:13px;font-weight:600;',
    text: 'color:#9ca3af;font-size:12px;',
    warnTitle: 'color:#ef4444;font-size:13px;font-weight:700;',
    warnText: 'color:#f87171;font-size:12px;',
    link: 'color:#60a5fa;font-size:12px;'
  }

  console.group('%cPixelStack', styles.brand)

  console.log('%c' + banner, 'color:#3b82f6;font-weight:600;')

  console.log('%cEnvironment: ' + (isDev ? 'Development' : 'Production'), styles.text)
  console.log('%cNext.js • TypeScript • Edge‑Optimized', styles.accent)

  console.log('%c', '')

  console.log('%c⚠ Security Notice', styles.warnTitle)
  console.log('%cDo not paste code here unless you trust the source.', styles.warnText)
  console.log('%cAttackers may attempt to run malicious scripts.', styles.warnText)

  console.log('%c', '')

  console.log('%cDocs: ' + docsUrl, styles.link)
  console.log('%cContact: ' + supportEmail, styles.link)

  console.groupEnd()
}
