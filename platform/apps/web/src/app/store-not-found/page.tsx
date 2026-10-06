import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Store not found',
  robots: { index: false, follow: false },
};

// Rendered by the edge proxy for unknown shop addresses
// (e.g. a typo'd `<slug>.artemify.cloud`). Fully static, zero shop
// dependencies — it must render precisely when no shop resolves.
export default function StoreNotFoundPage() {
  return (
    <main
      dir="rtl"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0a0a0b',
        color: '#fafafa',
        fontFamily: 'system-ui, Tahoma, sans-serif',
        padding: '24px',
      }}
    >
      <div style={{ textAlign: 'center', maxWidth: '480px' }}>
        <div style={{ fontSize: '64px', lineHeight: 1 }}>🏪</div>
        <h1 style={{ fontSize: '28px', margin: '16px 0 8px' }}>
          فروشگاهی با این آدرس پیدا نشد
        </h1>
        <p style={{ color: '#a1a1aa', fontSize: '15px', lineHeight: 1.9 }}>
          ممکن است آدرس را اشتباه وارد کرده باشید یا فروشگاه حذف شده باشد.
        </p>
        <p dir="ltr" style={{ color: '#71717a', fontSize: '13px', marginTop: '12px' }}>
          Store not found — check the address and try again.
        </p>
        <a
          href="https://artemify.cloud"
          style={{
            display: 'inline-block',
            marginTop: '24px',
            padding: '12px 28px',
            borderRadius: '10px',
            background: '#fafafa',
            color: '#0a0a0b',
            textDecoration: 'none',
            fontWeight: 700,
            fontSize: '14px',
          }}
        >
          بازگشت به آرتِمیفای
        </a>
      </div>
    </main>
  );
}
