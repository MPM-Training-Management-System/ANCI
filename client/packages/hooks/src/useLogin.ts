
import { useState } from "react";
import { AuthApi } from "@repo/api";

export interface LoginFormValues {
  email: string;
  password: string;
  turnstileToken: string;
}

export function useLogin(authApi: AuthApi) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const login = async (values: LoginFormValues) => {
    setIsLoading(true);
    setError(null);
    setSuccess(false);

    try {
      if (!values.turnstileToken) {
        throw new Error(
          "Please complete the security verification."
        );
      }

      const response = await authApi.login({
        email: values.email.trim().toLowerCase(),
        password: values.password,
        turnstileToken: values.turnstileToken,
      });

      setSuccess(true);

      return response;
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to login right now. Please try again.";

      setError(message);

      // Important: pass the original error to LoginForm.
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const reset = () => {
    setIsLoading(false);
    setError(null);
    setSuccess(false);
  };

  return {
    login,
    isLoading,
    error,
    success,
    reset,
  };
}
