import { getServerSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import React from "react";

// This layout must be dynamic because it checks authentication
// using server-side session data (cookies/headers).
export const dynamic = "force-dynamic";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Retrieve the current user session on the server
  const session = await getServerSession();

  // If a valid session exists, redirect authenticated users
  // away from auth pages (login/register) to their account dashboard
  if (session) {
    redirect("/dashboard");
  }

  
  // If no session exists, allow access to authentication pages
  return <>{children}</>;
}
