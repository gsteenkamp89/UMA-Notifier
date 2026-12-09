"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HourSelector } from "@/components/hour-selector";
import { TelegramConnect } from "@/components/telegram-connect";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { useSignupForm } from "@/hooks/useSignupForm";
import { getTimezones } from "@/lib/utils";
import { useUserByWallet } from "@/queries";
import type { ConnectStep, SubmitResult } from "@/types/signup";
import { SubmitButton } from "./SubmitButton";
import { TimezoneSelector } from "./TimezoneSelector";
import { WalletInputSection } from "./WalletInputSection";

export function SignupForm() {
  const {
    wallets,
    addWallet,
    removeWallet,
    timezone,
    setTimezone,
    detectedTimezone,
    notificationHours,
    setNotificationHours,
    errors,
    clearWalletError,
    validateForm,
    validWalletCount,
  } = useSignupForm();

  const timezones = getTimezones();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [connectStep, setConnectStep] = useState<ConnectStep>("form");
  const [deepLink, setDeepLink] = useState<string | null>(null);

  // Check if first wallet belongs to existing user
  const firstValidWallet = wallets.find((w) => w.roleResult?.isValid)?.address;
  const { data: existingUser, isLoading: isCheckingUser } =
    useUserByWallet(firstValidWallet);

  const isExistingUser = !!existingUser;

  // Prefill form with existing user's schedule
  useEffect(() => {
    if (existingUser) {
      setNotificationHours(existingUser.user.notificationHours);
      setTimezone(existingUser.user.timezone);
    }
  }, [existingUser, setNotificationHours, setTimezone]);

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setSubmitResult(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    // Only include valid wallets
    const validWallets = wallets
      .filter(
        (w) => w.roleResult?.isValid === true && w.roleResult.responsibilities,
      )
      .map((w) => ({
        address: w.address,
        responsibilities: w.roleResult?.responsibilities ?? [],
      }));

    try {
      if (existingUser) {
        // Update existing user's schedule
        const response = await fetch("/api/users", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            userId: existingUser.user.id,
            timezone,
            notificationHours,
          }),
        });

        if (response.ok) {
          setSubmitResult({
            type: "success",
            message: "Your notification schedule has been updated!",
          });
        } else {
          const data = await response.json();
          setSubmitResult({
            type: "error",
            message: data.error || "Failed to update. Please try again.",
          });
        }
      } else {
        // New user - go through Telegram connect flow
        const response = await fetch("/api/telegram/connect", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            wallets: validWallets,
            timezone,
            notificationHours,
          }),
        });

        const data = await response.json();

        if (response.ok) {
          setDeepLink(data.deepLink);
          setConnectStep("connect");
        } else {
          setSubmitResult({
            type: "error",
            message: data.error || "Failed to connect. Please try again.",
          });
        }
      }
    } catch {
      setSubmitResult({
        type: "error",
        message: "Network error. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    setConnectStep("form");
    setDeepLink(null);
  };

  if (connectStep === "connect" && deepLink) {
    return (
      <TelegramConnect
        deepLink={deepLink}
        walletCount={validWalletCount}
        firstWalletAddress={firstValidWallet}
        onBack={handleBack}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {submitResult && (
        <Alert
          variant={submitResult.type === "error" ? "destructive" : "default"}
        >
          <AlertDescription>{submitResult.message}</AlertDescription>
        </Alert>
      )}

      <WalletInputSection
        wallets={wallets}
        onAddWallet={addWallet}
        onRemoveWallet={removeWallet}
        error={errors.wallets}
        onClearError={clearWalletError}
        isExistingUser={isExistingUser}
      />

      <TimezoneSelector
        value={timezone}
        onChange={setTimezone}
        detectedTimezone={detectedTimezone}
        timezones={timezones}
        error={errors.timezone}
      />

      <div className="space-y-2">
        <Label>Notification Hours</Label>
        <HourSelector
          value={notificationHours}
          onChange={setNotificationHours}
        />
        <p className="text-sm text-muted-foreground">
          Select the hours when you want to receive notifications. You'll get at
          most one notification per wallet per selected hour.
        </p>
        {errors.notificationHours && (
          <p className="text-sm text-destructive">{errors.notificationHours}</p>
        )}
      </div>

      <SubmitButton
        isSubmitting={isSubmitting}
        isCheckingUser={isCheckingUser}
        isExistingUser={isExistingUser}
        validWalletCount={validWalletCount}
      />

      <p className="text-center text-sm text-muted-foreground">
        Already subscribed?{" "}
        <Link href="/unsubscribe" className="underline hover:text-foreground">
          Unsubscribe here
        </Link>
      </p>
    </form>
  );
}
