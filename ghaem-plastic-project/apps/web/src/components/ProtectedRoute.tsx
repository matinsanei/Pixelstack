"use client";

import React, { ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { accessToken, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  if (isLoading) {
    return (
      <div className="w-screen h-screen flex items-center justify-center">
        <p>در حال بارگذاری و بررسی وضعیت...</p>
      </div>
    );
  }

  if (!accessToken) {
    router.push(`/auth?from=${encodeURIComponent(pathname)}`);
    return null;
  }

  return children;
};

export default ProtectedRoute;