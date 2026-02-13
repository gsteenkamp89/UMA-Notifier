"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TimezoneSelectorProps } from "@/types/signup";

export function TimezoneSelector({
  value,
  onChange,
  detectedTimezone,
  timezones,
  error,
}: TimezoneSelectorProps) {
  const isDetected = detectedTimezone !== null && value === detectedTimezone;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Label htmlFor="timezone">Timezone</Label>
        {isDetected && (
          <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
            <Check className="h-3 w-3" />
            Detected
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="Select timezone" />
          </SelectTrigger>
          <SelectContent>
            {timezones.map((tz) => (
              <SelectItem key={tz.value} value={tz.value}>
                {tz.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {detectedTimezone && (
          <Button
            disabled={value === detectedTimezone}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(detectedTimezone)}
          >
            Use Location
          </Button>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
