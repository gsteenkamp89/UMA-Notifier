import { formatUnits, parseUnits } from "viem";
import { truncateAddress } from "@/lib/utils";
import type { ResponsibilityBadgeProps } from "@/types/signup";

function formatStakeAmount(amount: string): string {
  const num = formatUnits(BigInt(amount), 18);
  return Number(num).toFixed(3);
}

export function ResponsibilityBadge({
  responsibility,
}: ResponsibilityBadgeProps) {
  console.log(responsibility);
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
