"use client";

import { SimpleSelect } from "@/components/common/simple-select";
import { Input } from "@/components/ui/input";
import { PERIODS, type DateRange, type PeriodKey } from "@/lib/periods";

export function PeriodFilter({
  period,
  onPeriodChange,
  custom,
  onCustomChange,
}: {
  period: PeriodKey;
  onPeriodChange: (p: PeriodKey) => void;
  custom: DateRange;
  onCustomChange: (r: DateRange) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SimpleSelect
        aria-label="Period"
        value={period}
        onChange={onPeriodChange}
        options={PERIODS}
        className="h-9 w-40"
      />
      {period === "custom" && (
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            aria-label="From"
            className="h-9 w-[150px]"
            value={custom.from}
            max={custom.to}
            onChange={(e) => onCustomChange({ ...custom, from: e.target.value })}
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="To"
            className="h-9 w-[150px]"
            value={custom.to}
            min={custom.from}
            onChange={(e) => onCustomChange({ ...custom, to: e.target.value })}
          />
        </div>
      )}
    </div>
  );
}
