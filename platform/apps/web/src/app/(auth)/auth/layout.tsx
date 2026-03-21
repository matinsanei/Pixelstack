// src/app/(auth)/layout.tsx

/**
 * AuthLayout
 * ------------------------------------------------
 * Layout used for authentication-related pages.
 * Global UI elements such as the main header and
 * footer are intentionally excluded to provide
 * a clean and focused authentication interface.
 */

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen">{children}</div>;
}