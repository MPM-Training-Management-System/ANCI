
"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  Button,
  Input,
  Spinner,
} from "@repo/ui/index";

import {
  Turnstile,
  type TurnstileInstance,
} from "@marsidev/react-turnstile";

import type { LoginResponse } from "@repo/types";

import { authApi } from "@/lib/api";
import { auth } from "@/lib/auth";

import {
  notify,
  useLogin,
  useGoogleAuth,
} from "@repo/hooks";



export default function LoginPage() {
  return <LoginForm />;
}

// ============================================================
// LOGIN FORM
// ============================================================

function LoginForm() {
  const router = useRouter();

  const turnstileRef = useRef<TurnstileInstance>(null);

  // ==========================================================
  // FORM STATES
  // ==========================================================

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState("");

  const [isDesktopGoogleLoading, setIsDesktopGoogleLoading] =
    useState(false);

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  // ==========================================================
  // EMAIL LOGIN HOOK
  // ==========================================================

  const {
    login: loginUser,
    isLoading: isLoginLoading,
    error,
    reset,
  } = useLogin(authApi);

  // ==========================================================
  // GOOGLE LOGIN HOOK
  // ==========================================================

  const {
    googleLogin,
    isLoading: isGoogleApiLoading,
  } = useGoogleAuth(authApi);

  const isLoading =
    isLoginLoading ||
    isGoogleApiLoading ||
    isDesktopGoogleLoading;

  // ==========================================================
  // SAVE AUTHENTICATED SESSION
  // ==========================================================

  const saveSession = (data: LoginResponse): boolean => {
    if (!data?.token || !data?.user) {
      notify.error(
        "Authentication did not return a valid session."
      );

      return false;
    }

    const status = data.user.status?.toLowerCase();
    const role = data.user.role?.toLowerCase();

    // Only active administrators can access Control Center.
    if (status !== "active" || role !== "admin") {
      notify.error(
        "You are not authorized to access the administrator portal."
      );

      auth.logout();

      return false;
    }

    // Save authenticated session.
    auth.saveToken(data.token);
    auth.saveUser(data.user);

    // Remember-me preference.
    if (rememberMe) {
      localStorage.setItem("rememberMe", "true");
    } else {
      localStorage.removeItem("rememberMe");
    }

    notify.success("Login successful.");

    router.replace("/dashboard");

    return true;
  };

  // ==========================================================
  // EMAIL / PASSWORD LOGIN
  // ==========================================================

  const handleLogin = async () => {
    reset();

    if (!login.trim()) {
      notify.error("Please enter your institutional email.");
      return;
    }

    if (!password) {
      notify.error("Please enter your password.");
      return;
    }

    if (!siteKey) {
      notify.error("Security verification is not configured.");
      return;
    }

    if (!turnstileToken) {
      notify.error("Please complete the security verification.");
      return;
    }

    try {
      const data = await loginUser({
        email: login.trim(),
        password,
        turnstileToken,
      });

      if (!data) {
        notify.error("Invalid email or password.");
        return;
      }

      saveSession(data);
    } finally {
      // Turnstile tokens are single-use.
      setTurnstileToken("");
      turnstileRef.current?.reset();
    }
  };

  // ==========================================================
  // GOOGLE DESKTOP LOGIN
  // ==========================================================

  const handleGoogleLogin = async () => {
    if (isLoading) return;

    setIsDesktopGoogleLoading(true);

    try {
      // Ensure Electron bridge is available.
      if (!window.electronAPI?.googleLogin) {
        notify.error(
          "Google Desktop authentication is unavailable. Please open ANCI through the desktop application."
        );

        return;
      }

      // Open Google authentication in the default browser.
      const response = await window.electronAPI.googleLogin();

      if (!response?.idToken) {
        notify.error(
          "Google did not return a valid authentication token."
        );

        return;
      }

      // Send Google ID token to ASP.NET Core backend.
      const data = await googleLogin({
        idToken: response.idToken,
      });

      if (!data) {
        notify.error(
          "Unable to continue with Google. Please try again."
        );

        return;
      }

      // Check if Google account requires registration.
      if (data.requiresRegistration || data.isNewUser) {
        notify.error(
          "Your Google account is not registered. Please contact the administrator."
        );

        return;
      }

      // GoogleLoginResponse contains nested LoginResponse.
      if (!data.login?.token || !data.login?.user) {
        notify.error(
          "Google authentication did not return a valid login session."
        );

        return;
      }

      // Save JWT and validate administrator access.
      saveSession(data.login);
    } catch (error) {
      console.error(
        "ELECTRON GOOGLE LOGIN ERROR:",
        error
      );

      notify.error(
        error instanceof Error
          ? error.message
          : "Google authentication failed. Please try again."
      );
    } finally {
      setIsDesktopGoogleLoading(false);
    }
  };

  // ==========================================================
  // UI
  // ==========================================================

  return (
    <div
      className="
        w-full
        max-w-[440px]
        rounded-[28px]
        border
        border-slate-200/80
        bg-white
        shadow-[0_30px_80px_rgba(0,0,0,0.25)]
      "
    >
      <div className="px-8 py-9 sm:px-10">

        {/* HEADER */}
        <div className="mb-8">
          <div
            className="
              mb-4
              inline-flex
              items-center
              rounded-full
              border
              border-[#1670a8]/10
              bg-[#1670a8]/5
              px-3
              py-1.5
            "
          >
            <span className="mr-2 h-1.5 w-1.5 rounded-full bg-teal-400" />

            <span
              className="
                text-[8px]
                font-bold
                uppercase
                tracking-[0.25em]
                text-[#1670a8]
              "
            >
              Secure Access Point
            </span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Sign in to Control Center
          </h1>

          <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
            Use your authorized administrator credentials to
            access the ISTMS dashboard.
          </p>
        </div>

        {/* ERROR */}
        {error && (
          <div
            className="
              mb-5
              rounded-xl
              border
              border-red-200
              bg-red-50
              px-4
              py-3
              text-xs
              font-medium
              text-red-600
            "
          >
            {typeof error === "string"
              ? error
              : "Unable to sign in. Please check your credentials."}
          </div>
        )}

        {/* EMAIL */}
        <div className="mb-5">
          <label
            htmlFor="login"
            className="
              mb-2
              block
              text-[9px]
              font-bold
              uppercase
              tracking-[0.2em]
              text-slate-500
            "
          >
            Institutional Email
          </label>

          <Input
            id="login"
            type="email"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            placeholder="admin@acenextgen.com"
            disabled={isLoading}
            autoComplete="email"
            className="
              h-12
              rounded-xl
              border-slate-200
              bg-slate-50
              text-sm
              transition-all
              focus:border-[#1670a8]
              focus:bg-white
            "
          />
        </div>

        {/* PASSWORD */}
        <div className="mb-5">
          <label
            htmlFor="password"
            className="
              mb-2
              block
              text-[9px]
              font-bold
              uppercase
              tracking-[0.2em]
              text-slate-500
            "
          >
            Security Password
          </label>

          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              disabled={isLoading}
              autoComplete="current-password"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleLogin();
                }
              }}
              className="
                h-12
                rounded-xl
                border-slate-200
                bg-slate-50
                pr-16
                text-sm
                transition-all
                focus:border-[#1670a8]
                focus:bg-white
              "
            />

            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isLoading}
              className="
                absolute
                right-3
                top-1/2
                -translate-y-1/2
                px-2
                py-1
                text-[9px]
                font-bold
                uppercase
                tracking-wider
                text-slate-400
                transition-colors
                hover:text-[#1670a8]
                disabled:cursor-not-allowed
              "
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {/* FORGOT PASSWORD */}
        <div className="mb-5 flex justify-end">
          <Link
            href="/forgot-password"
            className="
              text-[10px]
              font-bold
              text-[#1670a8]
              transition-colors
              hover:text-[#126391]
              hover:underline
            "
          >
            Forgot password?
          </Link>
        </div>

        {/* REMEMBER ME */}
        <div className="mb-7">
          <label
            htmlFor="rememberMe"
            className="flex cursor-pointer items-center gap-2"
          >
            <input
              id="rememberMe"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={isLoading}
              className="
                h-4
                w-4
                cursor-pointer
                rounded
                border-slate-300
                accent-[#1670a8]
                disabled:cursor-not-allowed
              "
            />

            <span className="text-[11px] text-slate-500">
              Keep session active for 30 days
            </span>
          </label>
        </div>

        {/* CLOUDFLARE TURNSTILE */}
        <div className="mb-6">
          <label
            className="
              mb-3
              block
              text-[9px]
              font-bold
              uppercase
              tracking-[0.2em]
              text-slate-500
            "
          >
            Security Verification
          </label>

          {siteKey ? (
            <div className="flex min-h-[65px] justify-center">
              <Turnstile
                ref={turnstileRef}
                siteKey={siteKey}
                onSuccess={(token) => setTurnstileToken(token)}
                onExpire={() => setTurnstileToken("")}
                onError={() => {
                  setTurnstileToken("");

                  notify.error(
                    "Security verification failed. Please try again."
                  );
                }}
                options={{
                  theme: "light",
                  size: "flexible",
                }}
              />
            </div>
          ) : (
            <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-center text-xs text-red-600">
              CAPTCHA site key is not configured.
            </p>
          )}
        </div>

        {/* EMAIL LOGIN BUTTON */}
        <Button
          type="button"
          onClick={handleLogin}
          disabled={
            isLoading ||
            !turnstileToken ||
            !siteKey
          }
          className="
            h-12
            w-full
            rounded-xl
            bg-[#1670a8]
            text-sm
            font-bold
            text-white
            shadow-[0_10px_25px_rgba(22,112,168,0.22)]
            transition-all
            hover:-translate-y-0.5
            hover:bg-[#126391]
            hover:shadow-[0_14px_30px_rgba(22,112,168,0.28)]
            disabled:cursor-not-allowed
            disabled:opacity-60
          "
        >
          {isLoginLoading ? (
            <span className="flex items-center justify-center gap-2">
              <Spinner className="h-4 w-4" />
              Authenticating...
            </span>
          ) : (
            "Access Control Center"
          )}
        </Button>

        {/* DIVIDER */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />

          <span
            className="
              text-[8px]
              font-bold
              uppercase
              tracking-[0.2em]
              text-slate-400
            "
          >
            OR CONTINUE WITH
          </span>

          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {/* GOOGLE DESKTOP LOGIN */}
        <Button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="
            h-12
            w-full
            rounded-xl
            border
            border-slate-200
            bg-white
            text-sm
            font-semibold
            text-slate-700
            shadow-sm
            transition-all
            hover:bg-slate-50
            hover:shadow-md
            disabled:cursor-not-allowed
            disabled:opacity-60
          "
        >
          {isDesktopGoogleLoading || isGoogleApiLoading ? (
            <span className="flex items-center justify-center gap-2">
              <Spinner className="h-4 w-4" />
              Connecting to Google...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 37.9 46.98 31.84 46.98 24.55Z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.8 23.8 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
                />
              </svg>

              Continue with Google
            </span>
          )}
        </Button>

        {/* SECURITY DIVIDER */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />

          <span
            className="
              text-[8px]
              font-bold
              uppercase
              tracking-[0.2em]
              text-slate-400
            "
          >
            Secure Session
          </span>

          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {/* SECURITY NOTICE */}
        <div
          className="
            rounded-xl
            border
            border-slate-100
            bg-slate-50
            px-4
            py-3
          "
        >
          <p className="text-center text-[10px] leading-4 text-slate-400">
            Authorized personnel only. Administrator activity
            is protected and monitored by the system.
          </p>
        </div>

        {/* VERSION */}
        <p
          className="
            mt-5
            text-center
            text-[8px]
            font-semibold
            uppercase
            tracking-[0.2em]
            text-slate-300
          "
        >
          ISTMS Control Center • Production
        </p>
      </div>
    </div>
  );
}
