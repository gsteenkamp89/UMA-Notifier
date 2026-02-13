import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { WalletInputProps } from "@/types/signup";

export function WalletInput({
  value,
  onChange,
  onAdd,
  isInvalid,
  isLoading,
  canAdd,
}: WalletInputProps) {
  return (
    <div className="flex gap-2">
      <Input
        placeholder="0x..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (canAdd) {
              onAdd();
            }
          }
        }}
        className={cn(
          isInvalid && "border-destructive ring-2 ring-destructive/20",
        )}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={onAdd}
        disabled={!value.trim() || isLoading || !canAdd}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
      </Button>
    </div>
  );
}
