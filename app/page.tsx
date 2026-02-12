"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import { AlertCircle, Check, Loader2, Plus, Trash2 } from "lucide-react";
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
import type { VotingResponsibility, WalletRoleResult } from "@/types";

type ConnectStep = "form" | "connect";

interface WalletEntry {
  address: string;
  roleResult: WalletRoleResult | null;
  isLoading: boolean;
  error: string | null;
}

interface FormData {
  wallets: WalletEntry[];
  timezone: string;
  notificationHours: number[];
}

interface FormErrors {
  wallets?: string;
  timezone?: string;
  notificationHours?: string;
}

async function detectRole(address: string): Promise<WalletRoleResult> {
  const response = await fetch(
    `/api/wallets/detect-role?address=${encodeURIComponent(address)}`,
  );
  if (!response.ok) {
    throw new Error("Failed to detect role");
  }
  return response.json();
}

async function fetchUserByWallet(walletAddress: string): Promise<{
  user: { id: string };
  wallets: Array<{ address: string }>;
} | null> {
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

function truncateAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function formatStakeAmount(amount: string): string {
  const num = BigInt(amount);
  const uma = Number(num / BigInt(10 ** 18));
  return uma.toLocaleString();
}

function ResponsibilityBadge({
  responsibility,
}: {
  responsibility: VotingResponsibility;
}) {
  if (responsibility.type === "staker") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900 dark:text-blue-200">
        Staker ({formatStakeAmount(responsibility.stakeAmount)} UMA)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-800 dark:bg-purple-900 dark:text-purple-200">
      Delegate for {truncateAddress(responsibility.delegatorAddress)}
    </span>
  );
}

export default function SignupPage() {
  const [newWalletInput, setNewWalletInput] = useState("");
  const debouncedWalletInput = useDebounce(newWalletInput.trim(), 300);

  // Preview state for the address being typed
  const [inputPreview, setInputPreview] = useState<{
    address: string;
    roleResult: WalletRoleResult | null;
    isLoading: boolean;
    error: string | null;
  } | null>(null);

  const [formData, setFormData] = useState<FormData>({
    wallets: [],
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

  // Check if first wallet belongs to existing user
  const firstValidWallet = formData.wallets.find(
    (w) => w.roleResult?.isValid,
  )?.address;

  const { data: existingUser, isLoading: isCheckingUser } = useQuery({
    queryKey: ["user", firstValidWallet?.toLowerCase()],
    queryFn: () =>
      firstValidWallet ? fetchUserByWallet(firstValidWallet) : null,
    enabled: !!firstValidWallet,
    retry: false,
  });

  const detectRoleMutation = useMutation({
    mutationFn: detectRole,
  });

  // Auto-detect role when user stops typing for 300ms
  useEffect(() => {
    const address = debouncedWalletInput.toLowerCase();

    // Clear preview if input is empty
    if (!debouncedWalletInput) {
      setInputPreview(null);
      return;
    }

    // Don't detect if invalid address format
    if (!isValidEthereumAddress(debouncedWalletInput)) {
      setInputPreview(null);
      return;
    }

    // Don't detect if already added
    if (formData.wallets.some((w) => w.address.toLowerCase() === address)) {
      setInputPreview(null);
      setErrors((prev) => ({
        ...prev,
        wallets: "This wallet is already added",
      }));
      return;
    }

    // Start detection
    setInputPreview({
      address,
      roleResult: null,
      isLoading: true,
      error: null,
    });

    detectRole(debouncedWalletInput)
      .then((roleResult) => {
        setInputPreview({
          address,
          roleResult,
          isLoading: false,
          error: null,
        });
      })
      .catch(() => {
        setInputPreview({
          address,
          roleResult: null,
          isLoading: false,
          error: "Failed to detect role",
        });
      });
  }, [debouncedWalletInput, formData.wallets]);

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

  const handleAddWallet = () => {
    // Use the preview if available, otherwise validate manually
    if (inputPreview && !inputPreview.isLoading) {
      // Add the wallet from preview
      setFormData((prev) => ({
        ...prev,
        wallets: [
          ...prev.wallets,
          {
            address: inputPreview.address,
            roleResult: inputPreview.roleResult,
            isLoading: false,
            error: inputPreview.error,
          },
        ],
      }));
      setNewWalletInput("");
      setInputPreview(null);
      setErrors((prev) => ({ ...prev, wallets: undefined }));
      return;
    }

    // Fallback: validate and add with loading state if no preview
    const address = newWalletInput.trim();

    if (!address) return;

    if (!isValidEthereumAddress(address)) {
      setErrors({ ...errors, wallets: "Invalid Ethereum address format" });
      return;
    }

    if (
      formData.wallets.some(
        (w) => w.address.toLowerCase() === address.toLowerCase(),
      )
    ) {
      setErrors({ ...errors, wallets: "This wallet is already added" });
      return;
    }

    setErrors({ ...errors, wallets: undefined });
    setNewWalletInput("");
    setInputPreview(null);

    // Add wallet with loading state and fetch
    const newWallet: WalletEntry = {
      address: address.toLowerCase(),
      roleResult: null,
      isLoading: true,
      error: null,
    };

    setFormData((prev) => ({
      ...prev,
      wallets: [...prev.wallets, newWallet],
    }));

    detectRoleMutation
      .mutateAsync(address)
      .then((roleResult) => {
        setFormData((prev) => ({
          ...prev,
          wallets: prev.wallets.map((w) =>
            w.address.toLowerCase() === address.toLowerCase()
              ? { ...w, roleResult, isLoading: false }
              : w,
          ),
        }));
      })
      .catch(() => {
        setFormData((prev) => ({
          ...prev,
          wallets: prev.wallets.map((w) =>
            w.address.toLowerCase() === address.toLowerCase()
              ? { ...w, isLoading: false, error: "Failed to detect role" }
              : w,
          ),
        }));
      });
  };

  const handleRemoveWallet = (address: string) => {
    setFormData((prev) => ({
      ...prev,
      wallets: prev.wallets.filter(
        (w) => w.address.toLowerCase() !== address.toLowerCase(),
      ),
    }));
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitResult(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    // Only include valid wallets (filter ensures roleResult is valid and has responsibilities)
    const validWallets = formData.wallets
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
            wallets: validWallets,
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
  const isExistingUser = !!existingUser;
  const isTimezoneDetected =
    detectedTimezone && formData.timezone === detectedTimezone;

  const validWalletCount = formData.wallets.filter(
    (w) => w.roleResult?.isValid,
  ).length;
  const invalidWalletCount = formData.wallets.filter(
    (w) => w.roleResult && !w.roleResult.isValid,
  ).length;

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
                walletCount={validWalletCount}
                firstWalletAddress={firstValidWallet}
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

                <div className="space-y-3">
                  <Label>Voting Wallets</Label>

                  {/* Add wallet input */}
                  <div className="flex gap-2">
                    <Input
                      placeholder="0x..."
                      value={newWalletInput}
                      onChange={(e) => {
                        setNewWalletInput(e.target.value);
                        setErrors({ ...errors, wallets: undefined });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddWallet();
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleAddWallet}
                      disabled={
                        !newWalletInput.trim() ||
                        (inputPreview?.isLoading ?? false)
                      }
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Role detection preview */}
                  {inputPreview && (
                    <div
                      className={`rounded-lg border p-3 ${
                        inputPreview.roleResult &&
                        !inputPreview.roleResult.isValid
                          ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950"
                          : inputPreview.roleResult?.isValid
                            ? "border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-950"
                            : "border-border"
                      }`}
                    >
                      {inputPreview.isLoading && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Detecting role...
                        </div>
                      )}

                      {inputPreview.error && (
                        <p className="text-sm text-destructive">
                          {inputPreview.error}
                        </p>
                      )}

                      {inputPreview.roleResult?.isValid && (
                        <div className="space-y-1">
                          <div className="flex flex-wrap gap-1">
                            {inputPreview.roleResult.responsibilities.map(
                              (resp) => (
                                <ResponsibilityBadge
                                  key={
                                    resp.type === "staker"
                                      ? `staker-${resp.stakeAmount}`
                                      : `delegate-${resp.delegatorAddress}`
                                  }
                                  responsibility={resp}
                                />
                              ),
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Press Enter or click + to add
                          </p>
                        </div>
                      )}

                      {inputPreview.roleResult &&
                        !inputPreview.roleResult.isValid && (
                          <div className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300">
                            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                            <span>{inputPreview.roleResult.rejectReason}</span>
                          </div>
                        )}
                    </div>
                  )}

                  {errors.wallets && (
                    <p className="text-sm text-destructive">{errors.wallets}</p>
                  )}

                  {/* Added wallets list */}
                  {formData.wallets.length > 0 && (
                    <div className="space-y-2">
                      {formData.wallets.map((wallet) => (
                        <div
                          key={wallet.address}
                          className={`flex items-start justify-between rounded-lg border p-3 ${
                            wallet.roleResult && !wallet.roleResult.isValid
                              ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950"
                              : "border-border"
                          }`}
                        >
                          <div className="space-y-1 flex-1 min-w-0">
                            <code className="text-sm font-mono break-all">
                              {wallet.address}
                            </code>

                            {wallet.isLoading && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                Detecting role...
                              </div>
                            )}

                            {wallet.error && (
                              <p className="text-sm text-destructive">
                                {wallet.error}
                              </p>
                            )}

                            {wallet.roleResult?.isValid && (
                              <div className="flex flex-wrap gap-1">
                                {wallet.roleResult.responsibilities.map(
                                  (resp) => (
                                    <ResponsibilityBadge
                                      key={
                                        resp.type === "staker"
                                          ? `staker-${resp.stakeAmount}`
                                          : `delegate-${resp.delegatorAddress}`
                                      }
                                      responsibility={resp}
                                    />
                                  ),
                                )}
                              </div>
                            )}

                            {wallet.roleResult &&
                              !wallet.roleResult.isValid && (
                                <div className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300">
                                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                                  <span>{wallet.roleResult.rejectReason}</span>
                                </div>
                              )}
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="shrink-0 ml-2"
                            onClick={() => handleRemoveWallet(wallet.address)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {formData.wallets.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Add wallet addresses that are responsible for voting.
                      We'll automatically detect if each is a staker or
                      delegate.
                    </p>
                  )}

                  {invalidWalletCount > 0 && (
                    <p className="text-sm text-amber-600 dark:text-amber-400">
                      {invalidWalletCount} wallet(s) cannot receive
                      notifications and will be excluded.
                    </p>
                  )}

                  {isExistingUser && (
                    <p className="text-sm text-green-600 dark:text-green-400">
                      Telegram connected. You can update your schedule below.
                    </p>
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
                    You'll get at most one notification per wallet per selected
                    hour.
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
                  disabled={
                    isSubmitting || isCheckingUser || validWalletCount === 0
                  }
                >
                  {isSubmitting
                    ? isExistingUser
                      ? "Updating..."
                      : "Connecting..."
                    : isExistingUser
                      ? "Update Schedule"
                      : `Connect Telegram${validWalletCount > 0 ? ` (${validWalletCount} wallet${validWalletCount > 1 ? "s" : ""})` : ""}`}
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
