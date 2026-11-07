"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowDownUp,
  CheckCircle2,
  CirclePlus,
  Banknote,
  MessageSquareText,
  PlayCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { useData } from "@/components/providers/data-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { Button } from "@/components/ui/button";
import type { ActivityType, Payment, TimelineEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<ActivityType, { icon: React.ElementType; cls: string }> = {
  created: { icon: CirclePlus, cls: "bg-muted text-foreground" },
  started: { icon: PlayCircle, cls: "bg-[#e9f1fb] text-[#1c5cab]" },
  payment: { icon: Banknote, cls: "bg-paid-soft text-paid-ink" },
  status_changed: { icon: RefreshCw, cls: "bg-[#fdf6e3] text-[#8a5a00]" },
  completed: { icon: CheckCircle2, cls: "bg-paid-soft text-paid-ink" },
  update: { icon: MessageSquareText, cls: "bg-muted text-muted-foreground" },
};

/** Same-day tie-break so the story reads naturally (created → started → … → completed). */
const ORDER: Record<ActivityType, number> = { created: 0, started: 1, update: 2, payment: 3, status_changed: 4, completed: 5 };

export function ProjectTimeline({ entries, payments }: { entries: TimelineEntry[]; payments: Payment[] }) {
  const { actions } = useData();
  const { money, date } = useSettings();
  const [newestFirst, setNewestFirst] = useState(true);
  const [toDelete, setToDelete] = useState<TimelineEntry | null>(null);
  const paymentById = new Map(payments.map((p) => [p.id, p]));

  const sorted = [...entries].sort((a, b) => {
    const c =
      a.activity_date.localeCompare(b.activity_date) ||
      ORDER[a.activity_type] - ORDER[b.activity_type] ||
      a.created_at.localeCompare(b.created_at);
    return newestFirst ? -c : c;
  });

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => setNewestFirst((v) => !v)}>
          <ArrowDownUp /> {newestFirst ? "Newest first" : "Oldest first"}
        </Button>
      </div>
      <ol className="relative">
        {sorted.map((e, i) => {
          const { icon: Icon, cls } = ICONS[e.activity_type];
          const pay = e.payment_id ? paymentById.get(e.payment_id) : undefined;
          return (
            <li key={e.id} className="group relative flex gap-3 pb-6 last:pb-0">
              {i < sorted.length - 1 && (
                <span className="absolute top-8 bottom-0 left-[15px] w-px bg-border" aria-hidden />
              )}
              <span className={cn("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-card", cls)}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <p className="text-sm font-medium">
                    {e.title}
                    {pay && <span className="ml-1.5 text-paid-ink tabular">{money(pay.amount)}</span>}
                  </p>
                  <time className="text-xs text-muted-foreground tabular" dateTime={e.activity_date}>
                    {date(e.activity_date)}
                  </time>
                </div>
                {e.description && <p className="mt-0.5 text-sm text-muted-foreground">{e.description}</p>}
                {e.activity_type === "update" && (
                  <button
                    type="button"
                    onClick={() => setToDelete(e)}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-overdue-ink focus-visible:opacity-100"
                  >
                    <Trash2 className="size-3" /> Remove
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Remove this update?"
        description={`“${toDelete?.title}” will be removed from the timeline.`}
        confirmLabel="Remove"
        onConfirm={async () => {
          try {
            await actions.removeTimelineEntry(toDelete!.id);
            toast.success("Update removed");
          } catch (err) {
            toast.error("Couldn't remove the update", { description: err instanceof Error ? err.message : undefined });
          }
        }}
      />
    </div>
  );
}
