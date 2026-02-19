"use client";

import { AlertCircle, Loader2, Plus } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useWalletInput } from "@/hooks/useWalletInput";
import { cn } from "@/lib/utils";
import type { WalletInputSectionProps } from "@/types/signup";
import { ResponsibilityBadge } from "./ResponsibilityBadge";
import { WalletCard } from "./WalletCard";
import { WalletInput } from "./WalletInput";

export function WalletInputSection({
  wallets,
  onAddWallet,
  onRemoveWallet,
  error,
  onClearError,
  isExistingUser,
}: WalletInputSectionProps) {
  const [isAddingMode, setIsAddingMode] = useState(wallets.length === 0);

  const {
    inputValue,
    setInputValue,
    isInvalidFormat,
    isDuplicate,
    preview,
    canAddWallet,
    addWallet,
    clearInput,
  } = useWalletInput(wallets);

  const handleAdd = useCallback(() => {
    const entry = addWallet();
    if (entry) {
      onAddWallet(entry);
      clearInput();
      setIsAddingMode(false);
    }
  }, [addWallet, onAddWallet, clearInput]);

  const handleInputChange = useCallback(
    (value: string) => {
      setInputValue(value);
      onClearError();
    },
    [setInputValue, onClearError],
  );

  const invalidWalletCount = useMemo(
    () => wallets.filter((w) => w.roleResult && !w.roleResult.isValid).length,
    [wallets],
  );

  const roleResult = preview?.roleResult ?? null;
  const isLoadingRole = preview?.isLoading ?? false;
  const roleError = preview?.error ?? null;

  const containerBorderClass = useMemo(
    () =>
      cn(
        "rounded-lg border",
        isInvalidFormat || isDuplicate
          ? "border-destructive ring-2 ring-destructive/20"
          : roleResult
            ? roleResult.isValid
              ? "border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-950"
              : "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950"
            : "border-input",
      ),
    [isInvalidFormat, isDuplicate, roleResult],
  );

  return (
    <div className="space-y-3">
      <Label>Voting Wallets</Label>

      {/* Added wallets list */}
      {wallets.length > 0 && (
        <div className="space-y-2">
          {wallets.map((wallet) => (
            <WalletCard
              key={wallet.address}
              wallet={wallet}
              onRemove={onRemoveWallet}
            />
          ))}
        </div>
      )}

      {/* Input field or "Add another" button */}
      {isAddingMode ? (
        <div className={containerBorderClass}>
          {/* Top row: input + conditional plus button */}
          <div className="flex items-center gap-2 p-1">
            <WalletInput
              value={inputValue}
              onChange={handleInputChange}
              onAdd={handleAdd}
              canAdd={canAddWallet}
            />
            {canAddWallet && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleAdd}
                className="shrink-0"
              >
                <Plus className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Below input: status messages */}
          {(isDuplicate || isLoadingRole || roleError || roleResult) && (
            <div className="border-t px-3 py-2">
              {isDuplicate && (
                <p className="text-sm text-destructive">
                  This wallet is already added
                </p>
              )}

              {isLoadingRole && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Detecting role...
                </div>
              )}

              {roleError && (
                <p className="text-sm text-destructive">{roleError}</p>
              )}

              {roleResult?.isValid && (
                <div className="space-y-1">
                  <div className="flex flex-wrap gap-1">
                    {roleResult.responsibilities.map((resp) => (
                      <ResponsibilityBadge
                        key={
                          resp.type === "staker"
                            ? `staker-${resp.stakeAmount}`
                            : `delegate-${resp.delegatorAddress}`
                        }
                        responsibility={resp}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Press Enter or click + to add
                  </p>
                </div>
              )}

              {roleResult && !roleResult.isValid && (
                <div className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{roleResult.rejectReason}</span>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setIsAddingMode(true)}
        >
          <Plus className="mr-2 h-4 w-4" />
          Add another wallet
        </Button>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      {wallets.length === 0 && !isAddingMode && (
        <p className="text-sm text-muted-foreground">
          Add wallet addresses that are responsible for voting. We&apos;ll
          automatically detect if each is a staker or delegate.
        </p>
      )}

      {wallets.length === 0 && isAddingMode && !inputValue && (
        <p className="text-sm text-muted-foreground">
          Add wallet addresses that are responsible for voting. We&apos;ll
          automatically detect if each is a staker or delegate.
        </p>
      )}

      {invalidWalletCount > 0 && (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          {invalidWalletCount} wallet(s) cannot receive notifications and will
          be excluded.
        </p>
      )}

      {isExistingUser && (
        <p className="text-sm text-green-600 dark:text-green-400">
          Telegram connected. You can update your schedule below.
        </p>
      )}
    </div>
  );
}
