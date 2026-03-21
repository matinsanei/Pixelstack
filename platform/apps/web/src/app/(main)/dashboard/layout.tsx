// File: src/app/(main)/layout.tsx

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  /**
   * Main layout wrapper for the primary application routes.
   *
   * Authentication and global providers (AuthProvider, CartProvider, etc.)
   * are already initialized in the RootLayout. Therefore, this layout
   * intentionally remains minimal and only renders its children.
   */

  return <>{children}</>;
}