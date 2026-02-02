"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { isValidEthereumAddress } from "@/lib/utils";
import Link from "next/link";

function UnsubscribeForm() {
  const searchParams = useSearchParams();
  const [walletAddress, setWalletAddress] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [result, setResult] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    const wallet = searchParams.get("wallet");
    if (wallet) {
      setWalletAddress(wallet);
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResult(null);

    if (!walletAddress) {
      setError("Wallet address is required");
      return;
    }

    if (!isValidEthereumAddress(walletAddress)) {
      setError("Invalid Ethereum address format");
      return;
    }

    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(
        `/api/users?wallet=${encodeURIComponent(walletAddress)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_API_SECRET_TOKEN}`,
          },
        }
      );

      const data = await response.json();

      if (response.ok) {
        setResult({
          type: "success",
          message: "Successfully unsubscribed. You will no longer receive notifications.",
        });
        setWalletAddress("");
        setIsConfirming(false);
      } else {
        setResult({
          type: "error",
          message: data.error || "Failed to unsubscribe. Please try again.",
        });
        setIsConfirming(false);
      }
    } catch {
      setResult({
        type: "error",
        message: "Network error. Please try again.",
      });
      setIsConfirming(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setIsConfirming(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {result && (
        <Alert
          variant={result.type === "error" ? "destructive" : "default"}
        >
          <AlertDescription>{result.message}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="walletAddress">Wallet Address</Label>
        <Input
          id="walletAddress"
          placeholder="0x..."
          value={walletAddress}
          onChange={(e) => {
            setWalletAddress(e.target.value);
            setIsConfirming(false);
          }}
          disabled={isConfirming}
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>

      {isConfirming ? (
        <div className="space-y-4">
          <Alert>
            <AlertDescription>
              Are you sure you want to unsubscribe? You will stop receiving
              vote notifications for this wallet.
            </AlertDescription>
          </Alert>
          <div className="flex gap-2">
            <Button
              type="submit"
              variant="destructive"
              className="flex-1"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Unsubscribing..." : "Yes, Unsubscribe"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button type="submit" variant="destructive" className="w-full">
          Unsubscribe
        </Button>
      )}

      <p className="text-center text-sm text-muted-foreground">
        Want to subscribe instead?{" "}
        <Link href="/" className="underline hover:text-foreground">
          Sign up here
        </Link>
      </p>
    </form>
  );
}

export default function UnsubscribePage() {
  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-lg">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Unsubscribe</CardTitle>
            <CardDescription>
              Stop receiving UMA vote notifications for your wallet address.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<div>Loading...</div>}>
              <UnsubscribeForm />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
