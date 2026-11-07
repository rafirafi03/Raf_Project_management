import { AlertCircle, Ban, CheckCircle2, CircleDashed, Clock, MinusCircle, PauseCircle, PlayCircle } from "lucide-react";
import { PAYMENT_STATUS_LABEL, PROJECT_STATUS_LABEL } from "@/lib/constants";
import type { PaymentStatus, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const base =
  "inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5";

const PROJECT_STYLE: Record<ProjectStatus, { cls: string; icon: React.ElementType }> = {
  not_started: { cls: "bg-muted text-muted-foreground", icon: CircleDashed },
  in_progress: { cls: "bg-[#e9f1fb] text-[#1c5cab]", icon: PlayCircle },
  on_hold: { cls: "bg-[#fdf6e3] text-[#8a5a00]", icon: PauseCircle },
  completed: { cls: "bg-paid-soft text-paid-ink", icon: CheckCircle2 },
  cancelled: { cls: "bg-muted text-muted-foreground line-through decoration-1", icon: Ban },
};

export function ProjectStatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  const { cls, icon: Icon } = PROJECT_STYLE[status];
  return (
    <span className={cn(base, cls, className)}>
      <Icon aria-hidden />
      {PROJECT_STATUS_LABEL[status]}
    </span>
  );
}

/** Green = received, orange = pending, red = overdue. Always icon + label. */
const PAYMENT_STYLE: Record<PaymentStatus, { cls: string; icon: React.ElementType }> = {
  paid: { cls: "bg-paid-soft text-paid-ink", icon: CheckCircle2 },
  partial: { cls: "bg-pending-soft text-pending-ink", icon: Clock },
  unpaid: { cls: "bg-pending-soft text-pending-ink", icon: Clock },
  overdue: { cls: "bg-overdue-soft text-overdue-ink", icon: AlertCircle },
  closed: { cls: "bg-muted text-muted-foreground", icon: MinusCircle },
  not_set: { cls: "bg-muted text-muted-foreground", icon: MinusCircle },
};

export function PaymentStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const { cls, icon: Icon } = PAYMENT_STYLE[status];
  return (
    <span className={cn(base, cls, className)}>
      <Icon aria-hidden />
      {PAYMENT_STATUS_LABEL[status]}
    </span>
  );
}
