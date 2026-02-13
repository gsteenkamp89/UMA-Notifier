import { Button } from "@/components/ui/button";
import type { SubmitButtonProps } from "@/types/signup";

export function SubmitButton({
  isSubmitting,
  isCheckingUser,
  isExistingUser,
  validWalletCount,
}: SubmitButtonProps) {
  const isDisabled = isSubmitting || isCheckingUser || validWalletCount === 0;

  const getButtonText = () => {
    if (isSubmitting) {
      return isExistingUser ? "Updating..." : "Connecting...";
    }
    if (isExistingUser) {
      return "Update Schedule";
    }
    const walletSuffix =
      validWalletCount > 0
        ? ` (${validWalletCount} wallet${validWalletCount > 1 ? "s" : ""})`
        : "";
    return `Connect Telegram${walletSuffix}`;
  };

  return (
    <Button type="submit" className="w-full" disabled={isDisabled}>
      {getButtonText()}
    </Button>
  );
}
