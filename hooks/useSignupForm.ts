"use client";

import { useCallback, useEffect, useState } from "react";
import { detectTimezone, getTimezones } from "@/lib/utils";
import type {
  FormData,
  FormErrors,
  UseSignupFormReturn,
  WalletEntry,
} from "@/types/signup";

export function useSignupForm(): UseSignupFormReturn {
  const [formData, setFormData] = useState<FormData>({
    wallets: [],
    timezone: "UTC",
    notificationHours: [],
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [detectedTimezone, setDetectedTimezone] = useState<string | null>(null);

  useEffect(() => {
    const detected = detectTimezone();
    const timezones = getTimezones();
    const exists = timezones.some((tz) => tz.value === detected);
    if (exists) {
      setDetectedTimezone(detected);
      setFormData((prev) => {
        return { ...prev, timezone: detected };
      });
    }
  }, []);

  const addWallet = useCallback((entry: WalletEntry) => {
    setFormData((prev) => ({
      ...prev,
      wallets: [...prev.wallets, entry],
    }));
    setErrors((prev) => ({ ...prev, wallets: undefined }));
  }, []);

  const removeWallet = useCallback((address: string) => {
    setFormData((prev) => ({
      ...prev,
      wallets: prev.wallets.filter(
        (w) => w.address.toLowerCase() !== address.toLowerCase(),
      ),
    }));
  }, []);

  const setTimezone = (timezone: string) => {
    if (!timezone) return; // Guard against empty string from Select
    setFormData((prev) => ({ ...prev, timezone }));
  };

  const setNotificationHours = (notificationHours: number[]) => {
    setFormData((prev) => ({ ...prev, notificationHours }));
  };

  const clearWalletError = useCallback(() => {
    setErrors((prev) => {
      if (prev.wallets === undefined) return prev;
      return { ...prev, wallets: undefined };
    });
  }, []);

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    const validWallets = formData.wallets.filter(
      (w) => w.roleResult?.isValid === true,
    );

    if (validWallets.length === 0) {
      newErrors.wallets = "At least one valid wallet is required";
    }

    if (!formData.timezone) {
      newErrors.timezone = "Timezone is required";
    }

    if (formData.notificationHours.length === 0) {
      newErrors.notificationHours =
        "At least one notification hour is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validWalletCount = formData.wallets.filter(
    (w) => w.roleResult?.isValid,
  ).length;

  const invalidWalletCount = formData.wallets.filter(
    (w) => w.roleResult && !w.roleResult.isValid,
  ).length;

  return {
    wallets: formData.wallets,
    addWallet,
    removeWallet,
    timezone: formData.timezone,
    setTimezone,
    detectedTimezone,
    notificationHours: formData.notificationHours,
    setNotificationHours,
    errors,
    setErrors,
    clearWalletError,
    validateForm,
    validWalletCount,
    invalidWalletCount,
  };
}
