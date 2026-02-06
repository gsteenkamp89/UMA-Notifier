"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HourSelectorProps {
  value: number[];
  onChange: (hours: number[]) => void;
}

const WORKING_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];

export function HourSelector({ value, onChange }: HourSelectorProps) {
  const toggleHour = (hour: number) => {
    if (value.includes(hour)) {
      onChange(value.filter((h) => h !== hour));
    } else {
      onChange([...value, hour].sort((a, b) => a - b));
    }
  };

  const selectAll = () => {
    onChange(Array.from({ length: 24 }, (_, i) => i));
  };

  const clearAll = () => {
    onChange([]);
  };

  const selectWorkingHours = () => {
    onChange(WORKING_HOURS);
  };

  // Create 6x4 grid (6 columns, 4 rows)
  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={selectWorkingHours}
        >
          Working Hours (9-17)
        </Button>
        <Button type="button" variant="outline" size="xs" onClick={selectAll}>
          Select All
        </Button>
        <Button type="button" variant="outline" size="xs" onClick={clearAll}>
          Clear All
        </Button>
      </div>

      <div className="grid grid-cols-6 gap-1.5">
        {hours.map((hour) => {
          const isSelected = value.includes(hour);
          return (
            <Button
              key={hour}
              type="button"
              variant={isSelected ? "default" : "outline"}
              size="sm"
              className={cn(
                "h-9 px-0 font-mono text-xs",
                !isSelected && "text-muted-foreground",
              )}
              onClick={() => toggleHour(hour)}
            >
              {hour.toString().padStart(2, "0")}:00
            </Button>
          );
        })}
      </div>

      <p className="text-sm text-muted-foreground">
        {value.length === 0
          ? "No hours selected"
          : `${value.length} hour${value.length !== 1 ? "s" : ""} selected`}
      </p>
    </div>
  );
}
