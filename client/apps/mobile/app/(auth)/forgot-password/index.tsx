import React from "react";
import { useLocalSearchParams } from "expo-router";

import ForgotPassword from "@/components/auth/ForgotPassword";

export default function ForgotPasswordPage() {
  const { email } = useLocalSearchParams<{
    email?: string;
  }>();

  return <ForgotPassword email={email ?? ""} />;
}