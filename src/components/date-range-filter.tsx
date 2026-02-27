"use client";

import { CalendarDays, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { startOfMonth, endOfMonth, startOfYear, subMonths, format } from "date-fns";

export interface DateRange {
  from: Date;
  to: Date;
}

interface Preset {
  label: string;
  getRange: () => DateRange;
}

const PRESETS: Preset[] = [
  {
    label: "This Month",
    getRange: () => {
      const now = new Date();
      return { from: startOfMonth(now), to: endOfMonth(now) };
    },
  },
  {
    label: "Last Month",
    getRange: () => {
      const last = subMonths(new Date(), 1);
      return { from: startOfMonth(last), to: endOfMonth(last) };
    },
  },
  {
    label: "Last 3 Months",
    getRange: () => {
      const now = new Date();
      return { from: startOfMonth(subMonths(now, 2)), to: endOfMonth(now) };
    },
  },
  {
    label: "YTD",
    getRange: () => {
      const now = new Date();
      return { from: startOfYear(now), to: now };
    },
  },
  {
    label: "All Time",
    getRange: () => {
      return { from: new Date("2000-01-01"), to: new Date("2099-12-31") };
    },
  },
];

function isSameRange(a: DateRange, b: DateRange): boolean {
  return (
    format(a.from, "yyyy-MM-dd") === format(b.from, "yyyy-MM-dd") &&
    format(a.to, "yyyy-MM-dd") === format(b.to, "yyyy-MM-dd")
  );
}

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const defaultRange = getDefaultDateRange();
  const isDefault = isSameRange(value, defaultRange);

  const activePreset = PRESETS.find((p) =>
    isSameRange(p.getRange(), value)
  );

  function handlePreset(preset: Preset) {
    onChange(preset.getRange());
  }

  function handleFromChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.value) return;
    onChange({ from: new Date(e.target.value + "T00:00:00"), to: value.to });
  }

  function handleToChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.value) return;
    onChange({ from: value.from, to: new Date(e.target.value + "T23:59:59") });
  }

  function handleClear() {
    onChange(defaultRange);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <CalendarDays className="h-4 w-4" />
        <span className="hidden sm:inline">Filter:</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            onClick={() => handlePreset(preset)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activePreset?.label === preset.label
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="date"
          value={format(value.from, "yyyy-MM-dd")}
          onChange={handleFromChange}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <span className="text-xs text-muted-foreground">to</span>
        <input
          type="date"
          value={format(value.to, "yyyy-MM-dd")}
          onChange={handleToChange}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>

      {!isDefault && (
        <button
          onClick={handleClear}
          className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
        >
          <X className="h-3 w-3" />
          Clear
        </button>
      )}
    </div>
  );
}

export function getDefaultDateRange(): DateRange {
  const now = new Date();
  return { from: startOfMonth(now), to: endOfMonth(now) };
}
