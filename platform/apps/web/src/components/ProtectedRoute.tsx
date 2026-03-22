"use client";

import React, { ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
}

/**
 * ProtectedRoute
 *
 * Client-side guard that ensures the user is authenticated
 * before rendering protected content. If no valid access token
 * is found, the user is redirected to the authentication page
 * while preserving the intended destination.
 */
const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { accessToken, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Display a loading state while authentication status is being resolved
  if (isLoading) {
    return (
      <div className="w-screen h-screen flex items-center justify-center">
        <p>Verifying authentication status...</p>
      </div>
    );
  }

  // Redirect unauthenticated users to the login page
  if (!accessToken) {
    router.push(`/auth?from=${encodeURIComponent(pathname)}`);
    return null;
  }

  // Render protected content when authentication is valid
  return children;
};

export default ProtectedRoute;