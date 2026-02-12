"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface TelegramConnectProps {
  deepLink: string;
  walletCount: number;
  firstWalletAddress?: string;
  onBack: () => void;
}

export function TelegramConnect({
  deepLink,
  walletCount,
  firstWalletAddress,
  onBack,
}: TelegramConnectProps) {
  const [isRegistered, setIsRegistered] = useState(false);
  const [isPolling, setIsPolling] = useState(true);

  useEffect(() => {
    if (!firstWalletAddress || isRegistered) return;

    const checkRegistration = async () => {
      try {
        const response = await fetch(
          `/api/users?wallet=${encodeURIComponent(firstWalletAddress)}`,
        );
        if (response.ok) {
          setIsRegistered(true);
          setIsPolling(false);
        }
      } catch {
        // Ignore errors, keep polling
      }
    };

    // Poll every 2 seconds
    const interval = setInterval(checkRegistration, 2000);

    // Stop polling after 15 minutes (link expiry)
    const timeout = setTimeout(
      () => {
        setIsPolling(false);
        clearInterval(interval);
      },
      15 * 60 * 1000,
    );

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [firstWalletAddress, isRegistered]);

  if (isRegistered) {
    return (
      <div className="space-y-6 text-center">
        <div className="space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <svg
              className="h-6 w-6 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-label="Success checkmark"
              role="img"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold">Registration Complete!</h3>
          <p className="text-sm text-muted-foreground">
            You're all set with {walletCount} wallet{walletCount > 1 ? "s" : ""}
            . Check your Telegram for a confirmation message with your
            notification schedule.
          </p>
        </div>

        <Alert>
          <AlertDescription>
            You'll receive notifications when you need to commit or reveal votes
            during active UMA voting rounds.
          </AlertDescription>
        </Alert>

        <p className="text-sm text-muted-foreground">
          Want to unsubscribe or update your preferences?{" "}
          <Link href="/unsubscribe" className="underline hover:text-foreground">
            Manage subscription
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-center">
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Connect Your Telegram</h3>
        <p className="text-sm text-muted-foreground">
          Click the button below or scan the QR code to complete your
          registration.
        </p>
      </div>

      <Button asChild className="w-full" size="lg">
        <a href={deepLink} target="_blank" rel="noopener noreferrer">
          Open Telegram
        </a>
      </Button>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">
            Or scan QR code
          </span>
        </div>
      </div>

      <div className="flex justify-center">
        <div className="rounded-lg border bg-white p-4">
          <QRCodeSVG value={deepLink} size={200} />
        </div>
      </div>

      {isPolling && (
        <p className="text-xs text-muted-foreground">
          Waiting for Telegram connection...
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        This link expires in 15 minutes. After clicking, press Start in Telegram
        to complete setup.
      </p>

      <button
        type="button"
        onClick={onBack}
        className="text-sm text-muted-foreground underline hover:text-foreground"
      >
        Back to form
      </button>
    </div>
  );
}
