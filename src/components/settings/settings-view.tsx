"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Cloud,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  LogOut,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { SimpleSelect } from "@/components/common/simple-select";
import { Field, FormSection } from "@/components/forms/field";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { useSettings, type Settings } from "@/components/providers/settings-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAYMENT_METHOD_LABEL, PROJECT_STATUS_LABEL } from "@/lib/constants";
import { downloadFile, toCSV } from "@/lib/csv";
import { CURRENCIES, DATE_FORMATS, formatDate, formatMoney, todayISO } from "@/lib/format";

export function SettingsView() {
  const { settings, saveSettings } = useSettings();
  const { user, signOut } = useAuth();
  const { projects } = useData();
  const [draft, setDraft] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Re-sync the draft when stored settings load after mount.
  const [synced, setSynced] = useState(settings);
  if (synced !== settings) {
    setSynced(settings);
    setDraft(settings);
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const setProfile = (k: keyof Settings["profile"], v: string) =>
    setDraft((d) => ({ ...d, profile: { ...d.profile, [k]: v } }));

  async function save() {
    if (draft.profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.profile.email)) {
      setEmailError("Enter a valid email address");
      return;
    }
    setEmailError(null);
    setSaving(true);
    try {
      await saveSettings(draft);
      toast.success("Settings saved");
    } catch (e) {
      toast.error("Couldn't save settings", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  /* ---------------- Exports ---------------- */
  const stamp = todayISO();

  function exportJson() {
    const data = {
      exported_at: new Date().toISOString(),
      app: "earnings-tracker",
      version: 1,
      projects: projects.map(({ fin: _fin, agreedOn: _a, ...p }) => {
        void _fin;
        void _a;
        return p;
      }),
    };
    downloadFile(`earnings-tracker-backup-${stamp}.json`, JSON.stringify(data, null, 2), "application/json");
    toast.success("Backup downloaded", { description: `${projects.length} projects` });
  }

  function exportProjectsCsv() {
    const headers = [
      "Project", "Description", "Status", "Source", "Client", "Company", "Phone", "Email", "Location",
      "Website", "GitHub", "Start date", "Expected delivery", "Completion date", "Payment due date",
      "Project amount", "My earnings", "Additional expenses", "Received", "Pending", "Payment status", "Created at",
    ];
    const rows = projects.map((p) => [
      p.project_name, p.description, PROJECT_STATUS_LABEL[p.status], p.project_source, p.client_name, p.client_company,
      p.client_phone, p.client_email, p.location, p.website_url, p.github_url, p.start_date, p.expected_delivery_date,
      p.completion_date, p.due_date, p.total_project_amount, p.my_earnings, p.additional_expenses, p.fin.received,
      p.fin.pending, p.fin.paymentStatus, p.created_at,
    ]);
    downloadFile(`projects-${stamp}.csv`, toCSV(headers, rows));
    toast.success("Projects CSV downloaded");
  }

  function exportPaymentsCsv() {
    const rows = projects
      .flatMap((p) => p.payments.map((x) => ({ ...x, project: p.project_name, client: p.client_name })))
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date))
      .map((x) => [x.payment_date, x.project, x.client, x.amount, PAYMENT_METHOD_LABEL[x.payment_method], x.transaction_reference, x.notes]);
    downloadFile(
      `payments-${stamp}.csv`,
      toCSV(["Date", "Project", "Client", "Amount", "Method", "Reference", "Notes"], rows),
    );
    toast.success("Payments CSV downloaded", { description: `${rows.length} payments` });
  }

  return (
    <>
      <PageHeader title="Settings" description="Preferences, profile and your data." />

      <div className="grid max-w-3xl gap-5 pb-8">
        <FormSection title="Preferences" icon={SlidersHorizontal} description="How amounts and dates are shown everywhere.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Currency" hint={`Example: ${formatMoney(100000, draft.currency)}`}>
              <SimpleSelect
                value={draft.currency}
                onChange={(v) => setDraft((d) => ({ ...d, currency: v }))}
                options={CURRENCIES}
                className="h-9"
              />
            </Field>
            <Field label="Date format" hint={`Example: ${formatDate(todayISO(), draft.dateFormat)}`}>
              <SimpleSelect
                value={draft.dateFormat}
                onChange={(v) => setDraft((d) => ({ ...d, dateFormat: v }))}
                options={DATE_FORMATS}
                className="h-9"
              />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            Changing currency only changes the symbol and formatting. Amounts are not converted.
          </p>
        </FormSection>

        <FormSection title="Profile" icon={UserRound} description="Shown in the sidebar and greeting.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name">
              <Input className="h-9" value={draft.profile.name} onChange={(e) => setProfile("name", e.target.value)} placeholder="Rafi" />
            </Field>
            <Field label="Business / brand name">
              <Input className="h-9" value={draft.profile.business} onChange={(e) => setProfile("business", e.target.value)} placeholder="Freelance Developer" />
            </Field>
            <Field label="Email" error={emailError ?? undefined}>
              <Input
                className="h-9"
                type="email"
                value={draft.profile.email}
                aria-invalid={!!emailError || undefined}
                onChange={(e) => setProfile("email", e.target.value)}
              />
            </Field>
            <Field label="Phone">
              <Input className="h-9" type="tel" value={draft.profile.phone} onChange={(e) => setProfile("phone", e.target.value)} />
            </Field>
            <Field label="Location" className="sm:col-span-2">
              <Input className="h-9" value={draft.profile.location} onChange={(e) => setProfile("location", e.target.value)} placeholder="Kochi, India" />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" disabled={!dirty || saving} onClick={() => setDraft(settings)}>
              Discard
            </Button>
            <Button disabled={!dirty || saving} onClick={save}>
              {saving && <Loader2 className="animate-spin" />} Save settings
            </Button>
          </div>
        </FormSection>

        <FormSection title="Data export" icon={Download} description="Download everything you've recorded.">
          <div className="grid gap-2 sm:grid-cols-3">
            <Button variant="outline" className="h-10 justify-start" onClick={exportProjectsCsv} disabled={!projects.length}>
              <FileSpreadsheet /> Projects (CSV)
            </Button>
            <Button variant="outline" className="h-10 justify-start" onClick={exportPaymentsCsv} disabled={!projects.length}>
              <FileSpreadsheet /> Payments (CSV)
            </Button>
            <Button variant="outline" className="h-10 justify-start" onClick={exportJson} disabled={!projects.length}>
              <FileJson /> Full backup (JSON)
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Report-specific CSVs are available on the Reports page.
          </p>
        </FormSection>

        <FormSection
          title="Account & storage"
          icon={Database}
          description="Your projects, payments and timeline are stored in Supabase."
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-paid-soft">
                <Cloud className="size-4 text-paid-ink" />
              </span>
              <div>
                <p className="text-sm font-medium">Signed in with Supabase</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => signOut()}>
              <LogOut /> Sign out
            </Button>
          </div>
        </FormSection>
      </div>
    </>
  );
}
