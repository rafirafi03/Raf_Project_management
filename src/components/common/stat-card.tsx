import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tone = "default" | "paid" | "pending" | "overdue";

const DOT: Record<Tone, string> = {
  default: "",
  paid: "bg-paid",
  pending: "bg-pending",
  overdue: "bg-overdue",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  delta,
  deltaLabel,
  className,
  size = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ElementType;
  tone?: Tone;
  /** Signed % change; `null` hides it. Up is treated as good. */
  delta?: number | null;
  deltaLabel?: string;
  className?: string;
  size?: "default" | "lg";
}) {
  return (
    <div className={cn("surface-card flex min-w-0 flex-col gap-2 p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
          {tone !== "default" && <span className={cn("size-2 rounded-full", DOT[tone])} aria-hidden />}
          {label}
        </span>
        {Icon && <Icon className="size-4 text-muted-foreground/70" aria-hidden />}
      </div>
      <div
        className={cn(
          "truncate font-semibold tracking-tight",
          size === "lg" ? "text-2xl sm:text-[28px]" : "text-xl sm:text-2xl",
        )}
      >
        {value}
      </div>
      {(hint || delta !== undefined) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {delta !== undefined && delta !== null && <Delta value={delta} label={deltaLabel} />}
          {hint && <span className="truncate">{hint}</span>}
        </div>
      )}
    </div>
  );
}

export function Delta({ value, label }: { value: number; label?: string }) {
  const up = value > 0.5;
  const down = value < -0.5;
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-medium",
        up && "text-paid-ink",
        down && "text-overdue-ink",
        !up && !down && "text-muted-foreground",
      )}
      title={label}
    >
      <Icon className="size-3.5" aria-hidden />
      {Math.abs(Math.round(value))}%{label && <span className="ml-1 font-normal text-muted-foreground">{label}</span>}
    </span>
  );
}
