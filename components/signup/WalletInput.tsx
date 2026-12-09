import { memo, useCallback } from "react";
import { Input } from "@/components/ui/input";
import type { WalletInputProps } from "@/types/signup";

export const WalletInput = memo(function WalletInput({
  value,
  onChange,
  onAdd,
  canAdd,
}: WalletInputProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    [onChange],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (canAdd) {
          onAdd();
        }
      }
    },
    [canAdd, onAdd],
  );

  return (
    <Input
      placeholder="0x..."
      value={value}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      className="border-0 shadow-none focus-visible:ring-0"
    />
  );
});
