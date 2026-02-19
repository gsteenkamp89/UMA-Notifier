"use client";

import { useDebounce } from "@uidotdev/usehooks";
import { useCallback, useEffect, useMemo, useState } from "react";
import { isValidEthereumAddress } from "@/lib/utils";
import { detectWalletRole } from "@/queries";
import type {
  InputPreview,
  UseWalletInputReturn,
  WalletEntry,
} from "@/types/signup";

export function useWalletInput(
  existingWallets: WalletEntry[],
): UseWalletInputReturn {
  const [inputValue, setInputValue] = useState("");
  const [preview, setPreview] = useState<InputPreview | null>(null);

  const debouncedInput = useDebounce(inputValue.trim(), 300);
  const trimmedInput = inputValue.trim();

  // Stable key for existing wallet addresses to avoid effect re-fires
  const existingAddressesKey = useMemo(
    () => existingWallets.map((w) => w.address.toLowerCase()).join(","),
    [existingWallets],
  );

  const isInvalidFormat = useMemo(
    () => trimmedInput.length > 0 && !isValidEthereumAddress(trimmedInput),
    [trimmedInput],
  );

  const isDuplicate = useMemo(
    () =>
      trimmedInput.length > 0 &&
      isValidEthereumAddress(trimmedInput) &&
      existingAddressesKey.includes(trimmedInput.toLowerCase()),
    [trimmedInput, existingAddressesKey],
  );

  // Auto-detect role when user stops typing for 300ms
  useEffect(() => {
    const address = debouncedInput.toLowerCase();

    // Clear preview if input is empty
    if (!debouncedInput) {
      setPreview(null);
      return;
    }

    // Don't detect if invalid address format
    if (!isValidEthereumAddress(debouncedInput)) {
      setPreview(null);
      return;
    }

    // Don't detect if already added
    if (existingAddressesKey.includes(address)) {
      setPreview(null);
      return;
    }

    // Start detection
    setPreview({
      address,
      roleResult: null,
      isLoading: true,
      error: null,
    });

    detectWalletRole(debouncedInput)
      .then((roleResult) => {
        setPreview({
          address,
          roleResult,
          isLoading: false,
          error: null,
        });
      })
      .catch(() => {
        setPreview({
          address,
          roleResult: null,
          isLoading: false,
          error: "Failed to detect role",
        });
      });
  }, [debouncedInput, existingAddressesKey]);

  // Can add wallet if:
  // - Preview is loaded (not loading)
  // - Role result exists and is valid
  const canAddWallet =
    preview !== null &&
    !preview.isLoading &&
    preview.roleResult !== null &&
    preview.roleResult.isValid === true;

  const addWallet = useCallback((): WalletEntry | null => {
    if (!canAddWallet || !preview) {
      return null;
    }

    return {
      address: preview.address,
      roleResult: preview.roleResult,
      isLoading: false,
      error: preview.error,
    };
  }, [canAddWallet, preview]);

  const clearInput = useCallback(() => {
    setInputValue("");
    setPreview(null);
  }, []);

  return {
    inputValue,
    setInputValue,
    isInvalidFormat,
    isDuplicate,
    preview,
    canAddWallet,
    addWallet,
    clearInput,
  };
}
