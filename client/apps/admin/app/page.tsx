
"use client";

import { useEffect, useState } from "react";
import Login from "@/app/(auth)/login/page";
import Layout from "@/app/(auth)/layout";
import { auth } from "@/lib/auth";

export default function Home() {
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const checkSession = () => {
      const token = auth.getToken();

      const user = auth.getUser() as {
        role?: string;
        status?: string;
      } | null;

      const isValidSession =
        !!token &&
        !auth.isTokenExpired() &&
        !!user &&
        user.role?.toLowerCase() === "admin" &&
        user.status?.toLowerCase() === "active";

      if (isValidSession) {
        window.location.replace("/dashboard");
        return;
      }

      auth.logout();
      setCheckingSession(false);
    };

    checkSession();
  }, []);

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#1670a8]" />

          <p className="text-sm font-medium text-slate-500">
            Checking administrator session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <Login />
    </Layout>
  );
}
