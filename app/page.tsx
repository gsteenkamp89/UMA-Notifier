"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TelegramConnect } from "@/components/telegram-connect";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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

type NotificationInterval = 30 | 60 | 120;
type ConnectStep = "form" | "connect";

interface FormData {
  name: string;
  walletAddress: string;
  timezone: string;
  startHour: number;
  endHour: number;
  notificationInterval: NotificationInterval;
}

interface FormErrors {
  name?: string;
  walletAddress?: string;
  timezone?: string;
  window?: string;
}

export default function SignupPage() {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    walletAddress: "",
    timezone: "UTC",
    startHour: 9,
    endHour: 21,
    notificationInterval: 60,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [connectStep, setConnectStep] = useState<ConnectStep>("form");
  const [deepLink, setDeepLink] = useState<string | null>(null);

  useEffect(() => {
    const detected = detectTimezone();
    const timezones = getTimezones();
    const isSupported = timezones.some((tz) => tz.value === detected);
    if (isSupported) {
      setFormData((prev) => ({ ...prev, timezone: detected }));
    }
  }, []);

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
      const response = await fetch("/api/telegram/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          walletAddress: formData.walletAddress,
          timezone: formData.timezone,
          notificationWindow: {
            startHour: formData.startHour,
            endHour: formData.endHour,
          },
          notificationInterval: formData.notificationInterval,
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

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const timezones = getTimezones();

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-lg">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">UMA Vote Notifier</CardTitle>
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
                  <Label htmlFor="walletAddress">
                    Wallet / Delegate Address
                  </Label>
                  <Input
                    id="walletAddress"
                    placeholder="0x..."
                    value={formData.walletAddress}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        walletAddress: e.target.value,
                      })
                    }
                  />
                  {errors.walletAddress && (
                    <p className="text-sm text-destructive">
                      {errors.walletAddress}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select
                    value={formData.timezone}
                    onValueChange={(value) =>
                      setFormData({ ...formData, timezone: value })
                    }
                  >
                    <SelectTrigger>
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
                  {errors.timezone && (
                    <p className="text-sm text-destructive">
                      {errors.timezone}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Notification Window</Label>
                  <div className="flex items-center gap-2">
                    <Select
                      value={formData.startHour.toString()}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          startHour: parseInt(value, 10),
                        })
                      }
                    >
                      <SelectTrigger className="w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {hours.map((h) => (
                          <SelectItem key={h} value={h.toString()}>
                            {h.toString().padStart(2, "0")}:00
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-muted-foreground">to</span>
                    <Select
                      value={formData.endHour.toString()}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          endHour: parseInt(value, 10),
                        })
                      }
                    >
                      <SelectTrigger className="w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {hours.map((h) => (
                          <SelectItem key={h} value={h.toString()}>
                            {h.toString().padStart(2, "0")}:00
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Only receive notifications during these hours in your
                    timezone.
                  </p>
                  {errors.window && (
                    <p className="text-sm text-destructive">{errors.window}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notificationInterval">
                    Notification Interval
                  </Label>
                  <Select
                    value={formData.notificationInterval.toString()}
                    onValueChange={(value) =>
                      setFormData({
                        ...formData,
                        notificationInterval: parseInt(
                          value,
                          10,
                        ) as NotificationInterval,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">Every 30 minutes</SelectItem>
                      <SelectItem value="60">Every hour</SelectItem>
                      <SelectItem value="120">Every 2 hours</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    How often to send reminders if action is still required.
                  </p>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Connecting..." : "Connect Telegram"}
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
