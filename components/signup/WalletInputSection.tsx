"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useWalletInput } from "@/hooks/useWalletInput";
import type { WalletInputSectionProps } from "@/types/signup";
import { WalletCard } from "./WalletCard";
import { WalletInput } from "./WalletInput";
import { WalletPreview } from "./WalletPreview";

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

  const handleAdd = () => {
    const entry = addWallet();
    if (entry) {
      onAddWallet(entry);
      clearInput();
      setIsAddingMode(false);
    }
  };

  const handleInputChange = (value: string) => {
    setInputValue(value);
    onClearError();
  };

  const invalidWalletCount = wallets.filter(
    (w) => w.roleResult && !w.roleResult.isValid,
  ).length;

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
        <>
          <WalletInput
            value={inputValue}
            onChange={handleInputChange}
            onAdd={handleAdd}
            isInvalid={isInvalidFormat}
            isLoading={preview?.isLoading ?? false}
            canAdd={canAddWallet}
          />

          {/* Duplicate address error */}
          {isDuplicate && (
            <p className="text-sm text-destructive">
              This wallet is already added
            </p>
          )}

          {/* Role detection preview */}
          {preview && <WalletPreview preview={preview} />}
        </>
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
          Add wallet addresses that are responsible for voting. We'll
          automatically detect if each is a staker or delegate.
        </p>
      )}

      {wallets.length === 0 && isAddingMode && !inputValue && (
        <p className="text-sm text-muted-foreground">
          Add wallet addresses that are responsible for voting. We'll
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
