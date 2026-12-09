
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

import { AppAlert } from "@repo/ui-mobile";
import { useForgotPassword } from "@repo/hooks";

import { authApi, authAPIs } from "@/api/api";

interface ForgotPasswordProps {
  email: string;
}

type ForgotPasswordStep = "email" | "otp" | "password";

type AlertType = "success" | "error" | "warning";

interface AlertState {
  visible: boolean;
  type: AlertType;
  title: string;
  message: string;
  confirmText: string;
}

export default function ForgotPassword({
  email: initialEmail,
}: ForgotPasswordProps) {
  const router = useRouter();

  const {
    forgotPassword,
    verifyResetOtp,
    resetPassword,
    isLoading,
    error,
    reset,
  } = useForgotPassword(authAPIs);

  const [step, setStep] = useState<ForgotPasswordStep>("email");

  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [alert, setAlert] = useState<AlertState>({
    visible: false,
    type: "warning",
    title: "",
    message: "",
    confirmText: "OK",
  });

  const [alertAction, setAlertAction] = useState<(() => void) | null>(
    null
  );

  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  const showAppAlert = (
    type: AlertType,
    title: string,
    message: string,
    confirmText = "OK",
    action?: () => void
  ) => {
    setAlert({
      visible: true,
      type,
      title,
      message,
      confirmText,
    });

    setAlertAction(() => action ?? null);
  };

  const closeAppAlert = () => {
    setAlert((previous) => ({
      ...previous,
      visible: false,
    }));

    if (alertAction) {
      const action = alertAction;
      setAlertAction(null);
      action();
    }
  };

  const handleSendOtp = async () => {
    setValidationError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setValidationError("Please enter your email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      setValidationError("Please enter a valid email address.");
      return;
    }

    const response = await forgotPassword({
      email: normalizedEmail,
    });

    if (response?.success) {
      setEmail(normalizedEmail);
      setOtpCode("");
      setStep("otp");

      showAppAlert(
        "success",
        "OTP Sent",
        "A password reset code has been sent to your email address."
      );
    }
  };

  const handleVerifyOtp = async () => {
    setValidationError("");

    if (!otpCode.trim()) {
      setValidationError("Please enter the verification code.");
      return;
    }

    if (otpCode.trim().length !== 6) {
      setValidationError("The OTP must contain 6 digits.");
      return;
    }

    const response = await verifyResetOtp({
      email: email.trim().toLowerCase(),
      otpCode: otpCode.trim(),
    });

    if (response?.success) {
      setStep("password");
      setValidationError("");
    }
  };

  const handleResetPassword = async () => {
    setValidationError("");

    if (!newPassword.trim()) {
      setValidationError("Please enter your new password.");
      return;
    }

    if (newPassword.length < 8) {
      setValidationError(
        "Your password must contain at least 8 characters."
      );
      return;
    }

    if (!confirmPassword.trim()) {
      setValidationError("Please confirm your new password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setValidationError("Your passwords do not match.");
      return;
    }

    const response = await resetPassword({
      email: email.trim().toLowerCase(),
      otpCode: otpCode.trim(),
      newPassword,
      confirmPassword,
    });

    if (response?.success) {
      showAppAlert(
        "success",
        "Password Reset Successful",
        "Your password has been changed successfully. You can now log in using your new password.",
        "Continue to Login",
        () => {
          reset();
          router.replace("/(auth)/login");
        }
      );
    }
  };

  const handleResendOtp = async () => {
    setValidationError("");

    const response = await forgotPassword({
      email: email.trim().toLowerCase(),
    });

    if (response?.success) {
      setOtpCode("");

      showAppAlert(
        "success",
        "New OTP Sent",
        "A new password reset code has been sent to your email address."
      );
    }
  };

  const handleBack = () => {
    setValidationError("");

    if (step === "password") {
      setStep("otp");
      return;
    }

    if (step === "otp") {
      setStep("email");
      setOtpCode("");
      return;
    }

    router.back();
  };

  const getStepTitle = () => {
    switch (step) {
      case "email":
        return "Forgot Password?";
      case "otp":
        return "Verify Your Email";
      case "password":
        return "Create New Password";
    }
  };

  const getStepDescription = () => {
    switch (step) {
      case "email":
        return "Enter your registered email address. We'll send you a verification code to reset your password.";
      case "otp":
        return `Enter the 6-digit verification code sent to ${email}.`;
      case "password":
        return "Create a new password for your account. Make sure it is secure and easy for you to remember.";
    }
  };

  const getButtonLabel = () => {
    switch (step) {
      case "email":
        return "Send Verification Code";
      case "otp":
        return "Verify Code";
      case "password":
        return "Reset Password";
    }
  };

  const handleSubmit = () => {
    if (step === "email") {
      handleSendOtp();
    } else if (step === "otp") {
      handleVerifyOtp();
    } else {
      handleResetPassword();
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {/* Back Button */}
            <Pressable
              style={styles.backButton}
              onPress={handleBack}
              disabled={isLoading}
            >
              <Ionicons
                name="arrow-back"
                size={22}
                color="#002B5C"
              />
              <Text style={styles.backText}>Back</Text>
            </Pressable>

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                <Ionicons
                  name={
                    step === "email"
                      ? "lock-closed-outline"
                      : step === "otp"
                      ? "mail-outline"
                      : "key-outline"
                  }
                  size={36}
                  color="#002B5C"
                />
              </View>

              <Text style={styles.title}>{getStepTitle()}</Text>

              <Text style={styles.description}>
                {getStepDescription()}
              </Text>
            </View>

            {/* Progress Indicator */}
            <View style={styles.progressContainer}>
              {(["email", "otp", "password"] as const).map(
                (item, index) => {
                  const currentIndex =
                    step === "email" ? 0 : step === "otp" ? 1 : 2;

                  const completed = index < currentIndex;
                  const active = index === currentIndex;

                  return (
                    <React.Fragment key={item}>
                      <View
                        style={[
                          styles.progressStep,
                          (active || completed) &&
                            styles.progressStepActive,
                        ]}
                      >
                        {completed ? (
                          <Ionicons
                            name="checkmark"
                            size={15}
                            color="#FFFFFF"
                          />
                        ) : (
                          <Text
                            style={[
                              styles.progressNumber,
                              active && styles.progressNumberActive,
                            ]}
                          >
                            {index + 1}
                          </Text>
                        )}
                      </View>

                      {index !== 2 && (
                        <View
                          style={[
                            styles.progressLine,
                            completed && styles.progressLineActive,
                          ]}
                        />
                      )}
                    </React.Fragment>
                  );
                }
              )}
            </View>

            {/* Form */}
            <View style={styles.form}>
              {step === "email" && (
                <>
                  <Text style={styles.label}>Email Address</Text>

                  <View style={styles.inputContainer}>
                    <Ionicons
                      name="mail-outline"
                      size={20}
                      color="#64748B"
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Enter your registered email"
                      placeholderTextColor="#94A3B8"
                      value={email}
                      onChangeText={(value) => {
                        setEmail(value);
                        setValidationError("");
                      }}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!isLoading}
                    />
                  </View>
                </>
              )}

              {step === "otp" && (
                <>
                  <Text style={styles.label}>Verification Code</Text>

                  <View style={styles.inputContainer}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={20}
                      color="#64748B"
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Enter 6-digit OTP"
                      placeholderTextColor="#94A3B8"
                      value={otpCode}
                      onChangeText={(value) => {
                        setOtpCode(
                          value.replace(/[^0-9]/g, "").slice(0, 6)
                        );
                        setValidationError("");
                      }}
                      keyboardType="number-pad"
                      maxLength={6}
                      editable={!isLoading}
                    />
                  </View>

                  <View style={styles.resendContainer}>
                    <Text style={styles.resendText}>
                      Didn't receive the code?
                    </Text>

                    <Pressable
                      onPress={handleResendOtp}
                      disabled={isLoading}
                    >
                      <Text
                        style={[
                          styles.resendLink,
                          isLoading && styles.disabledText,
                        ]}
                      >
                        Resend OTP
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}

              {step === "password" && (
                <>
                  <Text style={styles.label}>New Password</Text>

                  <View style={styles.inputContainer}>
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color="#64748B"
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Enter your new password"
                      placeholderTextColor="#94A3B8"
                      value={newPassword}
                      onChangeText={(value) => {
                        setNewPassword(value);
                        setValidationError("");
                      }}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      editable={!isLoading}
                    />

                    <Pressable
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      <Ionicons
                        name={
                          showPassword ? "eye-off-outline" : "eye-outline"
                        }
                        size={20}
                        color="#64748B"
                      />
                    </Pressable>
                  </View>

                  <Text style={styles.passwordHint}>
                    Use at least 8 characters.
                  </Text>

                  <Text style={[styles.label, styles.secondLabel]}>
                    Confirm New Password
                  </Text>

                  <View style={styles.inputContainer}>
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color="#64748B"
                    />

                    <TextInput
                      style={styles.input}
                      placeholder="Confirm your new password"
                      placeholderTextColor="#94A3B8"
                      value={confirmPassword}
                      onChangeText={(value) => {
                        setConfirmPassword(value);
                        setValidationError("");
                      }}
                      secureTextEntry={!showConfirmPassword}
                      autoCapitalize="none"
                      editable={!isLoading}
                    />

                    <Pressable
                      onPress={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                    >
                      <Ionicons
                        name={
                          showConfirmPassword
                            ? "eye-off-outline"
                            : "eye-outline"
                        }
                        size={20}
                        color="#64748B"
                      />
                    </Pressable>
                  </View>
                </>
              )}

              {/* Validation Error */}
              {(validationError || error) && (
                <View style={styles.errorContainer}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={17}
                    color="#DC2626"
                  />

                  <Text style={styles.errorText}>
                    {validationError || error}
                  </Text>
                </View>
              )}

              {/* Submit Button */}
              <Pressable
                style={[
                  styles.submitButton,
                  isLoading && styles.submitButtonDisabled,
                ]}
                onPress={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.submitButtonText}>
                      {getButtonLabel()}
                    </Text>

                    <Ionicons
                      name="arrow-forward"
                      size={19}
                      color="#FFFFFF"
                    />
                  </>
                )}
              </Pressable>

              {/* Login Link */}
              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>
                  Remember your password?
                </Text>

                <Pressable
                  onPress={() => router.replace("/(auth)/login")}
                  disabled={isLoading}
                >
                  <Text style={styles.loginLink}>Log In</Text>
                </Pressable>
              </View>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>
                ACE NextGen Consultancy Inc.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* App Alert */}
      <AppAlert
        visible={alert.visible}
        type={alert.type}
        title={alert.title}
        message={alert.message}
        confirmText={alert.confirmText}
        showCancel={false}
        onConfirm={closeAppAlert}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  keyboardView: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
  },

  container: {
    flex: 1,
    paddingHorizontal: 25,
    paddingTop: 15,
    paddingBottom: 25,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 8,
    gap: 8,
  },

  backText: {
    color: "#002B5C",
    fontSize: 15,
    fontWeight: "600",
  },

  header: {
    alignItems: "center",
    marginTop: 35,
  },

  iconContainer: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#EAF1F8",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },

  title: {
    fontSize: 25,
    fontWeight: "800",
    color: "#002B5C",
    textAlign: "center",
  },

  description: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 22,
    marginTop: 10,
    maxWidth: 320,
  },

  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 35,
    marginBottom: 35,
  },

  progressStep: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
  },

  progressStepActive: {
    backgroundColor: "#002B5C",
  },

  progressNumber: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },

  progressNumberActive: {
    color: "#FFFFFF",
  },

  progressLine: {
    width: 55,
    height: 3,
    backgroundColor: "#E2E8F0",
    marginHorizontal: 8,
  },

  progressLineActive: {
    backgroundColor: "#002B5C",
  },

  form: {
    width: "100%",
  },

  label: {
    color: "#1E293B",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 9,
  },

  inputContainer: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: "#FFFFFF",
  },

  input: {
    flex: 1,
    height: 52,
    fontSize: 14,
    color: "#1E293B",
  },

  resendContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
    gap: 5,
  },

  resendText: {
    fontSize: 13,
    color: "#64748B",
  },

  resendLink: {
    fontSize: 13,
    fontWeight: "700",
    color: "#002B5C",
  },

  disabledText: {
    opacity: 0.5,
  },

  passwordHint: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 7,
  },

  secondLabel: {
    marginTop: 22,
  },

  errorContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    padding: 11,
    marginTop: 15,
    gap: 7,
  },

  errorText: {
    flex: 1,
    color: "#DC2626",
    fontSize: 12,
    lineHeight: 18,
  },

  submitButton: {
    height: 54,
    backgroundColor: "#002B5C",
    borderRadius: 10,
    marginTop: 25,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },

  submitButtonDisabled: {
    opacity: 0.65,
  },

  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 25,
    gap: 5,
  },

  loginText: {
    fontSize: 13,
    color: "#64748B",
  },

  loginLink: {
    fontSize: 13,
    fontWeight: "700",
    color: "#002B5C",
  },

  footer: {
    marginTop: 45,
    alignItems: "center",
  },

  footerText: {
    color: "#94A3B8",
    fontSize: 12,
  },
});
