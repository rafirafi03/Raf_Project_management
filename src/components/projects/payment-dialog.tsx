"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Field } from "@/components/forms/field";
import { MoneyInput, parseAmount } from "@/components/forms/money-input";
import { SimpleSelect } from "@/components/common/simple-select";
import { useData } from "@/components/providers/data-provider";
import { useSettings } from "@/components/providers/settings-provider";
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
import { PAYMENT_METHODS } from "@/lib/constants";
import { todayISO } from "@/lib/format";
import type { Payment } from "@/lib/types";

const schema = z.object({
  amount: z
    .string()
    .refine((v) => Number(v) > 0, "Enter an amount above 0")
    .refine((v) => Number(v) <= 1e11, "That amount is too large"),
  payment_date: z
    .string()
    .min(1, "Pick the date you received it")
    .refine((v) => v <= todayISO(), "Can't be in the future"),
  payment_method: z.enum(["upi", "bank_transfer", "cash", "razorpay", "other"]),
  transaction_reference: z.string().trim().max(120),
  notes: z.string().trim().max(500),
});
type Values = z.infer<typeof schema>;

const blank = (): Values => ({
  amount: "",
  payment_date: todayISO(),
  payment_method: "upi",
  transaction_reference: "",
  notes: "",
});

export function PaymentDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  pending,
  payment,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  /** Outstanding amount, offered as a one-click fill. */
  pending: number;
  /** When set, the dialog edits this payment. */
  payment?: Payment | null;
}) {
  const { actions } = useData();
  const { money } = useSettings();
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: blank() });

  useEffect(() => {
    if (!open) return;
    reset(
      payment
        ? {
            amount: String(payment.amount),
            payment_date: payment.payment_date,
            payment_method: payment.payment_method,
            transaction_reference: payment.transaction_reference ?? "",
            notes: payment.notes ?? "",
          }
        : blank(),
    );
  }, [open, payment, reset]);

  const amount = parseAmount(useWatch({ control, name: "amount" }));
  // When editing, the pending figure already excludes this payment's old amount.
  const available = pending + (payment?.amount ?? 0);
  const overpaying = available > 0 && amount > available;

  async function onSubmit(v: Values) {
    const input = {
      amount: parseAmount(v.amount),
      payment_date: v.payment_date,
      payment_method: v.payment_method,
      transaction_reference: v.transaction_reference || null,
      notes: v.notes || null,
    };
    try {
      if (payment) {
        await actions.editPayment(payment.id, input);
        toast.success("Payment updated");
      } else {
        await actions.addPayment(projectId, input);
        toast.success(`${money(input.amount)} recorded`, { description: projectName });
      }
      onOpenChange(false);
    } catch (e) {
      toast.error("Couldn't save the payment", { description: e instanceof Error ? e.message : undefined });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !isSubmitting && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{payment ? "Edit payment" : "Add payment"}</DialogTitle>
          <DialogDescription>
            {projectName}
            {pending > 0 && !payment && <> · {money(pending)} pending</>}
          </DialogDescription>
        </DialogHeader>
        <form id="payment-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
          <Field
            label="Amount received"
            required
            error={errors.amount?.message}
            hint={
              overpaying
                ? `This is ${money(amount - available)} more than what's pending.`
                : !payment && pending > 0 ? (
                    <button
                      type="button"
                      className="font-medium text-foreground underline underline-offset-2"
                      onClick={() => setValue("amount", String(pending), { shouldValidate: true })}
                    >
                      Fill full pending amount ({money(pending)})
                    </button>
                  ) : undefined
            }
          >
            <Controller
              control={control}
              name="amount"
              render={({ field }) => <MoneyInput autoFocus placeholder="0" invalid={!!errors.amount} {...field} />}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Payment date" required error={errors.payment_date?.message}>
              <Input
                type="date"
                className="h-9"
                max={todayISO()}
                aria-invalid={!!errors.payment_date || undefined}
                {...register("payment_date")}
              />
            </Field>
            <Field label="Method">
              <Controller
                control={control}
                name="payment_method"
                render={({ field }) => (
                  <SimpleSelect value={field.value} onChange={field.onChange} options={PAYMENT_METHODS} className="h-9" />
                )}
              />
            </Field>
          </div>
          <Field label="Transaction reference" error={errors.transaction_reference?.message}>
            <Input className="h-9" placeholder="UTR / UPI ref / receipt no. (optional)" {...register("transaction_reference")} />
          </Field>
          <Field label="Notes" error={errors.notes?.message}>
            <Textarea rows={2} placeholder="Advance, milestone 2, final… (optional)" {...register("notes")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="payment-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {payment ? "Save payment" : "Add payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
