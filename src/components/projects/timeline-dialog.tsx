"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Field } from "@/components/forms/field";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todayISO } from "@/lib/format";

const schema = z.object({
  title: z.string().trim().min(1, "Give the update a title").max(140),
  description: z.string().trim().max(1000),
  activity_date: z.string().min(1, "Pick a date"),
});
type Values = z.infer<typeof schema>;

export function TimelineDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
}) {
  const { actions } = useData();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (open) reset({ title: "", description: "", activity_date: todayISO() });
  }, [open, reset]);

  async function onSubmit(v: Values) {
    try {
      await actions.addTimelineUpdate(projectId, {
        title: v.title,
        description: v.description || null,
        activity_date: v.activity_date,
      });
      toast.success("Update added to timeline");
      onOpenChange(false);
    } catch (e) {
      toast.error("Couldn't add the update", { description: e instanceof Error ? e.message : undefined });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !isSubmitting && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add timeline update</DialogTitle>
          <DialogDescription>{projectName}</DialogDescription>
        </DialogHeader>
        <form id="timeline-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
          <Field label="Activity title" required error={errors.title?.message}>
            <Input
              autoFocus
              className="h-9"
              placeholder="e.g. Design approved, Deployed to production"
              aria-invalid={!!errors.title || undefined}
              {...register("title")}
            />
          </Field>
          <Field label="Description" error={errors.description?.message}>
            <Textarea rows={3} placeholder="Optional details" {...register("description")} />
          </Field>
          <Field label="Date" required error={errors.activity_date?.message}>
            <Input type="date" className="h-9" {...register("activity_date")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="timeline-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            Add update
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
