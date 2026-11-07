"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

/** Thin wrapper so call sites only deal with an options array and a string value. */
export function SimpleSelect<T extends string>({
  value,
  onChange,
  options,
  placeholder = "Select…",
  className,
  id,
  invalid,
  size,
  "aria-label": ariaLabel,
}: {
  value: T | "" | null | undefined;
  onChange: (value: T) => void;
  options: Option<T>[];
  placeholder?: string;
  className?: string;
  id?: string;
  invalid?: boolean;
  size?: "sm" | "default";
  "aria-label"?: string;
}) {
  return (
    <Select
      items={options}
      value={value || null}
      onValueChange={(v) => {
        if (v !== null) onChange(v as T);
      }}
    >
      <SelectTrigger
        id={id}
        size={size}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={cn("w-full bg-background", className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
