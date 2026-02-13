import { AlertCircle, Loader2 } from "lucide-react";
import type { WalletPreviewProps } from "@/types/signup";
import { ResponsibilityBadge } from "./ResponsibilityBadge";

export function WalletPreview({ preview }: WalletPreviewProps) {
  const { isLoading, error, roleResult } = preview;

  const borderClass = roleResult
    ? roleResult.isValid
      ? "border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-950"
      : "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950"
    : "border-border";

  return (
    <div className={`rounded-lg border p-3 ${borderClass}`}>
      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          Detecting role...
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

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
  );
}
