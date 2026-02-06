"use client";

import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { HourSelector } from "@/components/hour-selector";
import { TelegramConnect } from "@/components/telegram-connect";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  detectTimezone,
  getTimezones,
  isValidEthereumAddress,
} from "@/lib/utils";

type ConnectStep = "form" | "connect";

interface FormData {
  name: string;
  walletAddress: string;
  timezone: string;
  notificationHours: number[];
}

interface FormErrors {
  name?: string;
  walletAddress?: string;
  timezone?: string;
  notificationHours?: string;
}

interface User {
  id: string;
  name: string;
  walletAddress: string;
  telegramChatId: string;
  timezone: string;
  notificationHours: number[];
}

async function fetchUser(walletAddress: string): Promise<User | null> {
  const response = await fetch(
    `/api/users?wallet=${encodeURIComponent(walletAddress)}`,
  );
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error("Failed to fetch user");
  }
  return response.json();
}

export default function SignupPage() {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    walletAddress: "",
    timezone: "UTC",
    notificationHours: [],
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [connectStep, setConnectStep] = useState<ConnectStep>("form");
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [detectedTimezone, setDetectedTimezone] = useState<string | null>(null);

  const isValidWallet = isValidEthereumAddress(formData.walletAddress);

  const {
    data: existingUser,
    isLoading: isCheckingUser,
    isFetched: hasCheckedUser,
  } = useQuery({
    queryKey: ["user", formData.walletAddress.toLowerCase()],
    queryFn: () => fetchUser(formData.walletAddress),
    enabled: isValidWallet,
    retry: false,
  });

  // Detect timezone on mount
  useEffect(() => {
    const detected = detectTimezone();
    const allTimezones = getTimezones();
    const exists = allTimezones.some((tz) => tz.value === detected);
    if (exists) {
      setDetectedTimezone(detected);
      setFormData((prev) => ({ ...prev, timezone: detected }));
    }
  }, []);

  // Populate form when existing user is found
  useEffect(() => {
    if (existingUser) {
      setFormData((prev) => ({
        ...prev,
        name: existingUser.name,
        timezone: existingUser.timezone,
        notificationHours: existingUser.notificationHours,
      }));
    }
  }, [existingUser]);

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!formData.walletAddress) {
      newErrors.walletAddress = "Wallet address is required";
    } else if (!isValidEthereumAddress(formData.walletAddress)) {
      newErrors.walletAddress = "Invalid Ethereum address format";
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitResult(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      if (existingUser) {
        // Update existing user's schedule
        const response = await fetch("/api/users", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            walletAddress: formData.walletAddress,
            name: formData.name.trim(),
            timezone: formData.timezone,
            notificationHours: formData.notificationHours,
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
            name: formData.name.trim(),
            walletAddress: formData.walletAddress,
            timezone: formData.timezone,
            notificationHours: formData.notificationHours,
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

  const timezones = getTimezones();
  const isExistingUser = hasCheckedUser && existingUser !== null;
  const isTimezoneDetected =
    detectedTimezone && formData.timezone === detectedTimezone;

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-lg">
        <Card>
          <CardHeader>
            <CardDescription>
              Get Telegram notifications when you need to commit or reveal votes
              during active UMA voting rounds.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {connectStep === "connect" && deepLink ? (
              <TelegramConnect
                deepLink={deepLink}
                walletAddress={formData.walletAddress}
                onBack={handleBack}
              />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {submitResult && (
                  <Alert
                    variant={
                      submitResult.type === "error" ? "destructive" : "default"
                    }
                  >
                    <AlertDescription>{submitResult.message}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="walletAddress">
                    Wallet / Delegate Address
                  </Label>
                  <div className="relative">
                    <Input
                      id="walletAddress"
                      placeholder="0x..."
                      value={formData.walletAddress}
                      onChange={(e) => {
                        setFormData({
                          ...formData,
                          walletAddress: e.target.value,
                        });
                        setSubmitResult(null);
                      }}
                    />
                    {isCheckingUser && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                      </div>
                    )}
                  </div>
                  {errors.walletAddress && (
                    <p className="text-sm text-destructive">
                      {errors.walletAddress}
                    </p>
                  )}
                  {isExistingUser && (
                    <p className="text-sm text-green-600 dark:text-green-400">
                      Telegram connected. You can update your schedule below.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    placeholder="Your name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                  />
                  {errors.name && (
                    <p className="text-sm text-destructive">{errors.name}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="timezone">Timezone</Label>
                    {isTimezoneDetected && (
                      <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                        <Check className="h-3 w-3" />
                        Detected
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2 items-center">
                    <Select
                      value={formData.timezone}
                      onValueChange={(value) => {
                        if (value) {
                          setFormData((prev) => ({ ...prev, timezone: value }));
                        }
                      }}
                    >
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Select timezone" />
                      </SelectTrigger>
                      <SelectContent>
                        {timezones.map((tz) => (
                          <SelectItem key={tz.value} value={tz.value}>
                            {tz.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {detectedTimezone && (
                      <Button
                        disabled={formData.timezone === detectedTimezone}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            timezone: detectedTimezone,
                          }))
                        }
                      >
                        Use Location
                      </Button>
                    )}
                  </div>
                  {errors.timezone && (
                    <p className="text-sm text-destructive">
                      {errors.timezone}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Notification Hours</Label>
                  <HourSelector
                    value={formData.notificationHours}
                    onChange={(hours) =>
                      setFormData({ ...formData, notificationHours: hours })
                    }
                  />
                  <p className="text-sm text-muted-foreground">
                    Select the hours when you want to receive notifications.
                    You'll get at most one notification per selected hour.
                  </p>
                  {errors.notificationHours && (
                    <p className="text-sm text-destructive">
                      {errors.notificationHours}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting || isCheckingUser}
                >
                  {isSubmitting
                    ? isExistingUser
                      ? "Updating..."
                      : "Connecting..."
                    : isExistingUser
                      ? "Update Schedule"
                      : "Connect Telegram"}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  Already subscribed?{" "}
                  <Link
                    href="/unsubscribe"
                    className="underline hover:text-foreground"
                  >
                    Unsubscribe here
                  </Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
