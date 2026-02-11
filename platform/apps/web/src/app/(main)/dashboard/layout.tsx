// مسیر فایل: src/app/(main)/layout.tsx (بعد از تغییر ساختار)
export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // دیگر نیازی به گرفتن سشن یا AuthProvider در اینجا نیست
  // چون RootLayout این کار را انجام داده است.
  return <>{children}</>;
}