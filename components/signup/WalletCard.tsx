import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import { memo } from "react";
import { Button } from "@/components/ui/button";
import type { WalletCardProps } from "@/types/signup";
import { ResponsibilityBadge } from "./ResponsibilityBadge";

export const WalletCard = memo(function WalletCard({
  wallet,
  onRemove,
}: WalletCardProps) {
  const { address, roleResult, isLoading, error } = wallet;

  const borderClass =
    roleResult && !roleResult.isValid
      ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950"
      : "border-border";

  return (
    <div
      className={`flex items-start justify-between rounded-lg border p-3 ${borderClass}`}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <code className="break-all font-mono text-sm">{address}</code>

        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Detecting role...
          </div>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}

        {roleResult?.isValid && (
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
        )}

        {roleResult && !roleResult.isValid && (
          <div className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{roleResult.rejectReason}</span>
          </div>
        )}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="ml-2 shrink-0"
        onClick={() => onRemove(address)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
});
