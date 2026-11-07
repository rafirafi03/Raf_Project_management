import type { PaymentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILL: Record<PaymentStatus, string> = {
  paid: "bg-paid",
  partial: "bg-pending",
  unpaid: "bg-pending",
  overdue: "bg-overdue",
  closed: "bg-muted-foreground/40",
  not_set: "bg-muted-foreground/40",
};

export function PaymentProgress({
  value,
  status,
  className,
}: {
  value: number;
  status: PaymentStatus;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div className={cn("h-full rounded-full transition-all duration-500", FILL[status])} style={{ width: `${pct}%` }} />
    </div>
  );
}
