// src/app/(auth)/layout.tsx

// در این layout، ما فقط children را render می‌کنیم و header و footer را حذف می‌کنیم.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      {children}
    </div>
  );
}