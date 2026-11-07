"use client";

import { forwardRef } from "react";
import { useSettings } from "@/components/providers/settings-provider";
import { symbolFor } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Strip everything except digits and one decimal point (max 2 decimals). */
export function cleanAmount(raw: string) {
  let s = raw.replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  if (dot >= 0) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "").slice(0, 2);
  return s.replace(/^0+(?=\d)/, "");
}

export function parseAmount(raw: string | null | undefined): number {
  const n = Number(cleanAmount(raw ?? ""));
  return Number.isFinite(n) ? n : 0;
}

function group(raw: string, locale: string) {
  if (!raw) return "";
  const [int, dec] = raw.split(".");
  const grouped = int ? Number(int).toLocaleString(locale) : "0";
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
}

/** Currency input that shows Indian digit grouping (1,00,000) while storing a plain number string. */
export const MoneyInput = forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    id?: string;
    name?: string;
    placeholder?: string;
    invalid?: boolean;
    className?: string;
    autoFocus?: boolean;
  }
>(function MoneyInput({ value, onChange, invalid, className, ...rest }, ref) {
  const { settings } = useSettings();
  const locale = settings.currency === "INR" ? "en-IN" : "en-US";
  return (
    <div
      className={cn(
        "flex h-9 w-full items-center rounded-lg border border-input bg-background text-sm transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid && "border-destructive ring-3 ring-destructive/20",
        className,
      )}
    >
      <span className="pl-3 pr-1.5 text-muted-foreground select-none">{symbolFor(settings.currency)}</span>
      <input
        ref={ref}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        className="h-full w-full min-w-0 bg-transparent pr-3 outline-none tabular placeholder:text-muted-foreground"
        value={group(value, locale)}
        onChange={(e) => onChange(cleanAmount(e.target.value))}
        {...rest}
      />
    </div>
  );
});
