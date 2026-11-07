"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Briefcase,
  CalendarClock,
  Check,
  FileText,
  History,
  Banknote,
  Loader2,
  Megaphone,
  Plus,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { Field, FormSection } from "@/components/forms/field";
import { MoneyInput, parseAmount } from "@/components/forms/money-input";
import { SimpleSelect } from "@/components/common/simple-select";
import { PaymentStatusBadge } from "@/components/common/status-badge";
import { PaymentProgress } from "@/components/common/payment-progress";
import { useData } from "@/components/providers/data-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PAYMENT_METHODS, PROJECT_SOURCES, PROJECT_STATUSES } from "@/lib/constants";
import { projectFinancials } from "@/lib/finance";
import { normalizeUrl, todayISO } from "@/lib/format";
import type { PaymentInput, PaymentMethod, ProjectInput, ProjectRecord, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

const optionalText = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);
const isUrl = (v: string) => {
  if (!v) return true;
  try {
    const u = new URL(normalizeUrl(v)!);
    return u.hostname.includes(".");
  } catch {
    return false;
  }
};
const amount = z
  .string()
  .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0), "Enter a valid amount")
  .refine((v) => v === "" || Number(v) <= 1e11, "That amount is too large");

const paymentRow = z.object({
  amount: z.string().refine((v) => Number(v) > 0, "Enter an amount above 0"),
  payment_date: z.string().min(1, "Pick a date"),
  payment_method: z.enum(["upi", "bank_transfer", "cash", "razorpay", "other"]),
  transaction_reference: optionalText(120),
  notes: optionalText(300),
});

const schema = z
  .object({
    project_name: z.string().trim().min(1, "Project name is required").max(120, "Keep it under 120 characters"),
    description: optionalText(2000),
    website_url: z.string().trim().refine(isUrl, "Enter a valid website, e.g. example.com"),
    github_url: z
      .string()
      .trim()
      .refine(isUrl, "Enter a valid URL")
      .refine((v) => !v || /github\.com\//i.test(v), "Use a github.com repository link"),
    city: optionalText(80),
    country: optionalText(80),
    start_date: z.string(),
    expected_delivery_date: z.string(),
    completion_date: z.string(),

    client_name: optionalText(120),
    client_company: optionalText(120),
    client_phone: z
      .string()
      .trim()
      .refine((v) => !v || /^\+?[\d\s\-()]{7,20}$/.test(v), "Enter a valid phone number"),
    client_email: z
      .string()
      .trim()
      .refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email address"),

    source_choice: z.string(),
    source_custom: optionalText(60),

    total_project_amount: amount,
    my_earnings: amount,
    additional_expenses: amount,
    due_date: z.string(),

    status: z.enum(["not_started", "in_progress", "on_hold", "completed", "cancelled"]),
    payments: z.array(paymentRow),
  })
  .superRefine((v, ctx) => {
    if (v.start_date && v.expected_delivery_date && v.expected_delivery_date < v.start_date)
      ctx.addIssue({ code: "custom", path: ["expected_delivery_date"], message: "Must be on or after the start date" });
    if (v.start_date && v.completion_date && v.completion_date < v.start_date)
      ctx.addIssue({ code: "custom", path: ["completion_date"], message: "Must be on or after the start date" });
    if (v.source_choice === "__other" && !v.source_custom)
      ctx.addIssue({ code: "custom", path: ["source_custom"], message: "Type the source" });
    const today = todayISO();
    v.payments.forEach((p, i) => {
      if (p.payment_date > today)
        ctx.addIssue({ code: "custom", path: ["payments", i, "payment_date"], message: "Can't be in the future" });
    });
  });

type FormValues = z.infer<typeof schema>;

/* ------------------------------------------------------------------ */
/* Mapping                                                             */
/* ------------------------------------------------------------------ */

const nn = (v: string) => (v.trim() ? v.trim() : null);

function splitLocation(location: string | null) {
  if (!location) return { city: "", country: "" };
  const i = location.lastIndexOf(",");
  return i < 0
    ? { city: location.trim(), country: "" }
    : { city: location.slice(0, i).trim(), country: location.slice(i + 1).trim() };
}

function toFormValues(p: ProjectRecord | undefined): FormValues {
  const loc = splitLocation(p?.location ?? null);
  return {
    project_name: p?.project_name ?? "",
    description: p?.description ?? "",
    website_url: p?.website_url ?? "",
    github_url: p?.github_url ?? "",
    city: loc.city,
    country: loc.country || (p ? "" : "India"),
    start_date: p?.start_date ?? (p ? "" : todayISO()),
    expected_delivery_date: p?.expected_delivery_date ?? "",
    completion_date: p?.completion_date ?? "",
    client_name: p?.client_name ?? "",
    client_company: p?.client_company ?? "",
    client_phone: p?.client_phone ?? "",
    client_email: p?.client_email ?? "",
    source_choice: p?.project_source ?? "",
    source_custom: "",
    total_project_amount: p ? String(p.total_project_amount || "") : "",
    my_earnings: p ? String(p.my_earnings || "") : "",
    additional_expenses: p ? String(p.additional_expenses || "") : "",
    due_date: p?.due_date ?? "",
    status: p?.status ?? "not_started",
    payments: [],
  };
}

function toProjectInput(v: FormValues): ProjectInput {
  const source = v.source_choice === "__other" ? v.source_custom.trim() : v.source_choice;
  const location = [v.city.trim(), v.country.trim()].filter(Boolean).join(", ");
  return {
    project_name: v.project_name.trim(),
    description: nn(v.description),
    website_url: normalizeUrl(v.website_url),
    github_url: normalizeUrl(v.github_url),
    location: location || null,
    client_name: nn(v.client_name),
    client_company: nn(v.client_company),
    client_phone: nn(v.client_phone),
    client_email: nn(v.client_email)?.toLowerCase() ?? null,
    project_source: source || null,
    total_project_amount: parseAmount(v.total_project_amount),
    my_earnings: parseAmount(v.my_earnings),
    additional_expenses: parseAmount(v.additional_expenses),
    due_date: v.due_date || null,
    start_date: v.start_date || null,
    expected_delivery_date: v.expected_delivery_date || null,
    completion_date: v.completion_date || null,
    status: v.status,
  };
}

function toPaymentInputs(v: FormValues): PaymentInput[] {
  return v.payments.map((p) => ({
    amount: parseAmount(p.amount),
    payment_date: p.payment_date,
    payment_method: p.payment_method,
    transaction_reference: nn(p.transaction_reference),
    notes: nn(p.notes),
  }));
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function ProjectForm({ project }: { project?: ProjectRecord }) {
  const router = useRouter();
  const { actions, projects } = useData();
  const { money, settings } = useSettings();
  const editing = !!project;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(project),
    mode: "onTouched",
  });
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = form;
  const payments = useFieldArray({ control, name: "payments" });

  // My Earnings mirrors Total Amount until the user edits it.
  const [earningsLinked, setEarningsLinked] = useState(
    !project || project.my_earnings === project.total_project_amount,
  );

  const watched = useWatch({ control });
  const sourceChoice = watched.source_choice ?? "";

  // Custom sources used on earlier projects become one-click chips.
  const customSources = useMemo(() => {
    const preset = new Set<string>(PROJECT_SOURCES);
    return [...new Set(projects.map((p) => p.project_source).filter((s): s is string => !!s && !preset.has(s)))];
  }, [projects]);
  const sourceOptions = [...PROJECT_SOURCES, ...customSources];

  // Live financial preview from the values being typed.
  const preview = useMemo(() => {
    const draft = toProjectInput({ ...toFormValues(project), ...(watched as FormValues), payments: [] });
    const pays = editing
      ? project!.payments
      : (watched.payments ?? []).map((p, i) => ({
          id: String(i),
          project_id: "draft",
          amount: parseAmount(p?.amount),
          payment_date: p?.payment_date ?? todayISO(),
          payment_method: (p?.payment_method ?? "upi") as PaymentMethod,
          transaction_reference: null,
          notes: null,
          created_at: "",
        }));
    const record: ProjectRecord = {
      ...draft,
      id: "draft",
      created_at: new Date().toISOString(),
      updated_at: "",
      payments: pays,
      timeline: [],
    };
    return { ...projectFinancials(record), earnings: draft.my_earnings, total: draft.total_project_amount };
  }, [watched, project, editing]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!isDirty || isSubmitting) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, isSubmitting]);

  async function onSubmit(values: FormValues) {
    try {
      const input = toProjectInput(values);
      if (editing) {
        await actions.updateProject(project!, input);
        toast.success("Project updated");
        router.push(`/projects/${project!.id}`);
      } else {
        const id = await actions.createProject(input, toPaymentInputs(values));
        toast.success("Project added", { description: input.project_name });
        router.push(`/projects/${id}`);
      }
    } catch (e) {
      toast.error("Couldn't save the project", {
        description: e instanceof Error ? e.message : "Please try again.",
      });
    }
  }

  function onInvalid() {
    toast.error("Please fix the highlighted fields");
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    });
  }

  const earningsWarning =
    preview.total > 0 && preview.earnings > preview.total
      ? "Your earnings are higher than the project amount. Double-check if that's intended."
      : null;

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="pb-24">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ---------------- Main column ---------------- */}
        <div className="min-w-0 space-y-5">
          <FormSection title="Basic information" description="What the project is and where it lives." icon={FileText}>
            <Field label="Project name" htmlFor="project_name" required error={errors.project_name?.message}>
              <Input
                id="project_name"
                autoFocus={!editing}
                placeholder="e.g. Spice Route Restaurant Website"
                className="h-9"
                aria-invalid={!!errors.project_name || undefined}
                {...register("project_name")}
              />
            </Field>
            <Field label="Description" htmlFor="description" error={errors.description?.message}>
              <Textarea
                id="description"
                rows={3}
                placeholder="Scope, tech stack, key deliverables…"
                {...register("description")}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Website / live link" htmlFor="website_url" error={errors.website_url?.message}>
                <Input
                  id="website_url"
                  placeholder="example.com"
                  className="h-9"
                  inputMode="url"
                  aria-invalid={!!errors.website_url || undefined}
                  {...register("website_url")}
                />
              </Field>
              <Field label="GitHub repository" htmlFor="github_url" error={errors.github_url?.message}>
                <Input
                  id="github_url"
                  placeholder="github.com/you/repo"
                  className="h-9"
                  inputMode="url"
                  aria-invalid={!!errors.github_url || undefined}
                  {...register("github_url")}
                />
              </Field>
              <Field label="City" htmlFor="city" error={errors.city?.message}>
                <Input id="city" placeholder="Bengaluru" className="h-9" {...register("city")} />
              </Field>
              <Field label="Country" htmlFor="country" error={errors.country?.message}>
                <Input id="country" placeholder="India" className="h-9" {...register("country")} />
              </Field>
            </div>
            <div className="grid gap-4 border-t pt-4 sm:grid-cols-3">
              <Field
                label="Start date"
                htmlFor="start_date"
                hint="Counts as the agreement month in analytics"
                error={errors.start_date?.message}
              >
                <Input id="start_date" type="date" className="h-9" {...register("start_date")} />
              </Field>
              <Field label="Expected delivery" htmlFor="expected_delivery_date" error={errors.expected_delivery_date?.message}>
                <Input
                  id="expected_delivery_date"
                  type="date"
                  className="h-9"
                  aria-invalid={!!errors.expected_delivery_date || undefined}
                  {...register("expected_delivery_date")}
                />
              </Field>
              <Field label="Actual completion" htmlFor="completion_date" error={errors.completion_date?.message}>
                <Input
                  id="completion_date"
                  type="date"
                  className="h-9"
                  aria-invalid={!!errors.completion_date || undefined}
                  {...register("completion_date")}
                />
              </Field>
            </div>
          </FormSection>

          <FormSection title="Client information" description="Stored with this project only." icon={User}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Client name" htmlFor="client_name" error={errors.client_name?.message}>
                <Input id="client_name" placeholder="Arjun Mehta" className="h-9" autoComplete="off" {...register("client_name")} />
              </Field>
              <Field label="Company / business" htmlFor="client_company" error={errors.client_company?.message}>
                <Input id="client_company" placeholder="Spice Route Kitchens" className="h-9" {...register("client_company")} />
              </Field>
              <Field label="Phone" htmlFor="client_phone" error={errors.client_phone?.message}>
                <Input
                  id="client_phone"
                  type="tel"
                  placeholder="+91 98450 22781"
                  className="h-9"
                  aria-invalid={!!errors.client_phone || undefined}
                  {...register("client_phone")}
                />
              </Field>
              <Field label="Email" htmlFor="client_email" error={errors.client_email?.message}>
                <Input
                  id="client_email"
                  type="email"
                  placeholder="client@company.com"
                  className="h-9"
                  aria-invalid={!!errors.client_email || undefined}
                  {...register("client_email")}
                />
              </Field>
            </div>
          </FormSection>

          <FormSection
            title="Financial details"
            description="Pending, completion and payment status are calculated for you."
            icon={Banknote}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Total project amount"
                htmlFor="total_project_amount"
                hint="Total agreed with the client"
                error={errors.total_project_amount?.message}
              >
                <Controller
                  control={control}
                  name="total_project_amount"
                  render={({ field }) => (
                    <MoneyInput
                      id="total_project_amount"
                      placeholder="0"
                      invalid={!!errors.total_project_amount}
                      {...field}
                      onChange={(v) => {
                        field.onChange(v);
                        if (earningsLinked) setValue("my_earnings", v, { shouldDirty: true });
                      }}
                    />
                  )}
                />
              </Field>
              <Field
                label="My earnings"
                htmlFor="my_earnings"
                hint={
                  earningsWarning ??
                  (earningsLinked ? "Same as total until you change it" : "What you personally take home")
                }
                error={errors.my_earnings?.message}
              >
                <Controller
                  control={control}
                  name="my_earnings"
                  render={({ field }) => (
                    <MoneyInput
                      id="my_earnings"
                      placeholder="0"
                      invalid={!!errors.my_earnings}
                      {...field}
                      onChange={(v) => {
                        field.onChange(v);
                        setEarningsLinked(false);
                      }}
                    />
                  )}
                />
              </Field>
              <Field
                label="Additional expenses"
                htmlFor="additional_expenses"
                hint="Hosting, plugins, subcontracting…"
                error={errors.additional_expenses?.message}
              >
                <Controller
                  control={control}
                  name="additional_expenses"
                  render={({ field }) => (
                    <MoneyInput id="additional_expenses" placeholder="0" invalid={!!errors.additional_expenses} {...field} />
                  )}
                />
              </Field>
              <Field label="Payment due date" htmlFor="due_date" hint="Marks the project overdue after this date">
                <Input id="due_date" type="date" className="h-9" {...register("due_date")} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
              {[
                { label: "Total received", value: money(preview.received), tone: "text-paid-ink" },
                { label: "Pending", value: money(preview.pending), tone: preview.pending > 0 ? "text-pending-ink" : "" },
                { label: "Completion", value: `${Math.round(preview.completion)}%`, tone: "" },
                { label: "Status", value: <PaymentStatusBadge status={preview.paymentStatus} />, tone: "" },
              ].map((s) => (
                <div key={s.label} className="bg-surface px-3 py-2.5">
                  <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{s.label}</div>
                  <div className={cn("mt-1 text-sm font-semibold tabular", s.tone)}>{s.value}</div>
                </div>
              ))}
            </div>
            <PaymentProgress value={preview.completion} status={preview.paymentStatus} />
          </FormSection>

          {editing ? (
            <FormSection title="Payments" icon={Wallet}>
              <p className="text-sm text-muted-foreground">
                {project!.payments.length} payment{project!.payments.length === 1 ? "" : "s"} recorded (
                {money(preview.received)}). Add, edit or delete payments from the{" "}
                <Link href={`/projects/${project!.id}`} className="font-medium text-foreground underline underline-offset-4">
                  project page
                </Link>
                .
              </p>
            </FormSection>
          ) : (
            <FormSection
              title="Payments received"
              description="Optional. Record advances or installments you've already received."
              icon={Wallet}
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    payments.append({
                      amount: "",
                      payment_date: todayISO(),
                      payment_method: "upi",
                      transaction_reference: "",
                      notes: "",
                    })
                  }
                >
                  <Plus /> Add payment
                </Button>
              }
            >
              {payments.fields.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No payments yet. You can also add them later from the project page.
                </p>
              ) : (
                <div className="space-y-3">
                  {payments.fields.map((f, i) => {
                    const err = errors.payments?.[i];
                    return (
                      <div key={f.id} className="rounded-lg border bg-surface/60 p-3">
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-xs font-medium text-muted-foreground">Payment {i + 1}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove payment ${i + 1}`}
                            onClick={() => payments.remove(i)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <Field label="Amount" required error={err?.amount?.message}>
                            <Controller
                              control={control}
                              name={`payments.${i}.amount`}
                              render={({ field }) => <MoneyInput placeholder="0" invalid={!!err?.amount} {...field} />}
                            />
                          </Field>
                          <Field label="Date" required error={err?.payment_date?.message}>
                            <Input type="date" className="h-9" max={todayISO()} {...register(`payments.${i}.payment_date`)} />
                          </Field>
                          <Field label="Method">
                            <Controller
                              control={control}
                              name={`payments.${i}.payment_method`}
                              render={({ field }) => (
                                <SimpleSelect
                                  value={field.value}
                                  onChange={field.onChange}
                                  options={PAYMENT_METHODS}
                                  className="h-9"
                                />
                              )}
                            />
                          </Field>
                          <Field label="Transaction reference" className="sm:col-span-1">
                            <Input className="h-9" placeholder="Optional" {...register(`payments.${i}.transaction_reference`)} />
                          </Field>
                          <Field label="Notes" className="sm:col-span-2">
                            <Input className="h-9" placeholder="Optional" {...register(`payments.${i}.notes`)} />
                          </Field>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </FormSection>
          )}
        </div>

        {/* ---------------- Side column ---------------- */}
        <div className="min-w-0 space-y-5">
          <FormSection title="Project status" icon={Briefcase}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <div role="radiogroup" aria-label="Project status" className="grid gap-1.5">
                  {PROJECT_STATUSES.map((s) => {
                    const active = field.value === s.value;
                    return (
                      <button
                        key={s.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => field.onChange(s.value as ProjectStatus)}
                        className={cn(
                          "flex h-9 items-center justify-between rounded-lg border px-3 text-sm transition-colors",
                          active ? "border-foreground/80 bg-surface font-medium" : "hover:bg-surface",
                        )}
                      >
                        {s.label}
                        {active && <Check className="size-4" />}
                      </button>
                    );
                  })}
                </div>
              )}
            />
            {watched.status === "completed" && !watched.completion_date && (
              <p className="text-xs text-muted-foreground">Completion date will be set to today.</p>
            )}
          </FormSection>

          <FormSection title="Project source" description="How did this project reach you?" icon={Megaphone}>
            <div className="flex flex-wrap gap-1.5">
              {sourceOptions.map((s) => (
                <SourceChip key={s} label={s} active={sourceChoice === s} onClick={() => setValue("source_choice", sourceChoice === s ? "" : s, { shouldDirty: true })} />
              ))}
              <SourceChip
                label="Other…"
                active={sourceChoice === "__other"}
                onClick={() => setValue("source_choice", "__other", { shouldDirty: true })}
              />
            </div>
            {sourceChoice === "__other" && (
              <Field label="Custom source" htmlFor="source_custom" error={errors.source_custom?.message}>
                <Input
                  id="source_custom"
                  autoFocus
                  placeholder="e.g. Tech meetup, YouTube"
                  className="h-9"
                  aria-invalid={!!errors.source_custom || undefined}
                  {...register("source_custom")}
                />
              </Field>
            )}
          </FormSection>

          <FormSection title="Timeline" icon={History}>
            <p className="flex gap-2 text-sm text-muted-foreground">
              <CalendarClock className="mt-0.5 size-4 shrink-0" />
              Creation, start, payments, status changes and completion are logged automatically. Add your own
              updates from the project page.
            </p>
          </FormSection>
        </div>
      </div>

      {/* ---------------- Save bar ---------------- */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur lg:left-60">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <span className="hidden truncate text-sm text-muted-foreground sm:block">
            {isDirty ? "Unsaved changes" : editing ? "No changes yet" : "Only the project name is required"}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Link href={editing ? `/projects/${project!.id}` : "/projects"} className={buttonVariants({ variant: "outline" })}>
              Cancel
            </Link>
            <Button type="submit" disabled={isSubmitting || (editing && !isDirty)} className="min-w-28">
              {isSubmitting && <Loader2 className="animate-spin" />}
              {editing ? "Save changes" : "Save project"}
            </Button>
          </div>
        </div>
      </div>
      <span className="sr-only">Amounts are in {settings.currency}.</span>
    </form>
  );
}

function SourceChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-7 rounded-full border px-2.5 text-xs font-medium transition-colors",
        active ? "border-foreground bg-foreground text-background" : "bg-background text-foreground hover:bg-surface",
      )}
    >
      {label}
    </button>
  );
}
