import React from "react";

// No server-side session check here — eliminates HTTP call to Custom API on every auth page load.
// Authenticated users will be redirected client-side by AuthGuard/ProtectedRoute.
// This removes ~1000 parallel API calls under load.

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
