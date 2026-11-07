"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { differenceInCalendarDays, parseISO, startOfMonth, subMonths } from "date-fns";
import { BarChart3, CalendarDays, CheckCircle2, Clock, FolderKanban, Megaphone } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { SimpleSelect } from "@/components/common/simple-select";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/states";
import { PaymentStatusBadge, ProjectStatusBadge } from "@/components/common/status-badge";
import { useData } from "@/components/providers/data-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { buttonVariants } from "@/components/ui/button";
import { PAYMENT_STATUS_LABEL, PROJECT_STATUS_LABEL } from "@/lib/constants";
import {
  earliestDate,
  isCountable,
  monthlySeries,
  percentChange,
  sourceBreakdown,
  yearlySeries,
  type MonthRow,
  type ProjectView,
  type SourceRow,
  type YearRow,
} from "@/lib/finance";
import { toISODate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ReportTable, type Column } from "./report-table";

type ReportKey = "monthly" | "yearly" | "projects" | "sources" | "pending" | "completed";

const REPORTS: { key: ReportKey; label: string; icon: React.ElementType }[] = [
  { key: "monthly", label: "Monthly revenue", icon: CalendarDays },
  { key: "yearly", label: "Yearly revenue", icon: BarChart3 },
  { key: "projects", label: "Project-wise", icon: FolderKanban },
  { key: "sources", label: "Source analysis", icon: Megaphone },
  { key: "pending", label: "Pending payments", icon: Clock },
  { key: "completed", label: "Completed projects", icon: CheckCircle2 },
];

const sum = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((a, r) => a + f(r), 0);
const r2 = (n: number) => Math.round(n * 100) / 100;

export function ReportsView() {
  const { projects, status, error, reload } = useData();
  const [active, setActive] = useState<ReportKey>("monthly");

  const header = (
    <PageHeader title="Reports" description="Generated automatically from your projects and payment records." />
  );

  if (status === "loading")
    return (
      <>
        {header}
        <PageSkeleton cards={0} />
      </>
    );
  if (status === "error")
    return (
      <>
        {header}
        <ErrorState message={error ?? "Unknown error"} onRetry={reload} />
      </>
    );
  if (projects.length === 0)
    return (
      <>
        {header}
        <div className="surface-card">
          <EmptyState
            icon={BarChart3}
            title="No reports yet"
            description="Reports build themselves once you add projects and payments."
            action={
              <Link href="/projects/new" className={buttonVariants()}>
                Add a project
              </Link>
            }
          />
        </div>
      </>
    );

  return (
    <>
      {header}
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl border bg-surface p-1" role="tablist" aria-label="Reports">
        {REPORTS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            role="tab"
            aria-selected={active === key}
            onClick={() => setActive(key)}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors",
              active === key
                ? "bg-card font-medium text-foreground shadow-(--shadow-card) ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
      </div>
      {active === "monthly" && <MonthlyReport projects={projects} />}
      {active === "yearly" && <YearlyReport projects={projects} />}
      {active === "projects" && <ProjectWiseReport projects={projects} />}
      {active === "sources" && <SourceReport projects={projects} />}
      {active === "pending" && <PendingReport projects={projects} />}
      {active === "completed" && <CompletedReport projects={projects} />}
    </>
  );
}

/* ------------------------------------------------------------------ */

function MonthlyReport({ projects }: { projects: ProjectView[] }) {
  const { money } = useSettings();
  const years = useMemo(() => yearlySeries(projects).map((y) => String(y.year)).toReversed(), [projects]);
  const [scope, setScope] = useState("last_12");

  const rows = useMemo(() => {
    const now = new Date();
    if (scope === "all") return monthlySeries(projects, earliestDate(projects) ?? toISODate(now), toISODate(now)).toReversed();
    if (scope === "last_12")
      return monthlySeries(projects, toISODate(startOfMonth(subMonths(now, 11))), toISODate(now)).toReversed();
    const end = scope === String(now.getFullYear()) ? toISODate(now) : `${scope}-12-31`;
    return monthlySeries(projects, `${scope}-01-01`, end).toReversed();
  }, [projects, scope]);

  const t = {
    payments: sum(rows, (r) => r.payments),
    revenue: r2(sum(rows, (r) => r.revenue)),
    projects: sum(rows, (r) => r.projects),
    projectValue: r2(sum(rows, (r) => r.projectValue)),
    earnings: r2(sum(rows, (r) => r.earnings)),
  };

  const columns: Column<MonthRow>[] = [
    { header: "Month", cell: (r) => <span className="font-medium">{r.fullLabel}</span>, csv: (r) => r.key },
    { header: "Payments", align: "right", cell: (r) => r.payments, csv: (r) => r.payments, total: t.payments, csvTotal: t.payments },
    { header: "Revenue received", align: "right", cell: (r) => <span className="font-medium">{money(r.revenue)}</span>, csv: (r) => r.revenue, total: money(t.revenue), csvTotal: t.revenue },
    { header: "Projects agreed", align: "right", cell: (r) => r.projects, csv: (r) => r.projects, total: t.projects, csvTotal: t.projects },
    { header: "Project value", align: "right", cell: (r) => money(r.projectValue), csv: (r) => r.projectValue, total: money(t.projectValue), csvTotal: t.projectValue },
    { header: "Earnings", align: "right", cell: (r) => money(r.earnings), csv: (r) => r.earnings, total: money(t.earnings), csvTotal: t.earnings },
  ];

  return (
    <ReportTable
      title="Monthly revenue report"
      description="Revenue by payment date. Project value and earnings by agreement date."
      columns={columns}
      rows={rows}
      rowKey={(r) => r.key}
      filename={`monthly-revenue-${scope}`}
      toolbar={
        <SimpleSelect
          aria-label="Report period"
          value={scope}
          onChange={setScope}
          options={[
            { value: "last_12", label: "Last 12 months" },
            ...years.map((y) => ({ value: y, label: y })),
            { value: "all", label: "All time" },
          ]}
          className="h-9 w-40"
        />
      }
    />
  );
}

function YearlyReport({ projects }: { projects: ProjectView[] }) {
  const { money } = useSettings();
  const rows = useMemo(() => {
    const ys = yearlySeries(projects);
    return ys
      .map((y, i) => ({ ...y, growth: i > 0 ? percentChange(y.revenue, ys[i - 1].revenue) : null }))
      .toReversed();
  }, [projects]);
  type Row = YearRow & { growth: number | null };
  const t = {
    revenue: r2(sum(rows, (r) => r.revenue)),
    projectValue: r2(sum(rows, (r) => r.projectValue)),
    earnings: r2(sum(rows, (r) => r.earnings)),
    projects: sum(rows, (r) => r.projects),
    payments: sum(rows, (r) => r.payments),
  };
  const columns: Column<Row>[] = [
    { header: "Year", cell: (r) => <span className="font-medium">{r.year}</span>, csv: (r) => r.year },
    { header: "Payments", align: "right", cell: (r) => r.payments, csv: (r) => r.payments, total: t.payments, csvTotal: t.payments },
    { header: "Revenue received", align: "right", cell: (r) => <span className="font-medium">{money(r.revenue)}</span>, csv: (r) => r.revenue, total: money(t.revenue), csvTotal: t.revenue },
    {
      header: "Growth",
      align: "right",
      cell: (r) =>
        r.growth === null ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <span className={r.growth >= 0 ? "text-paid-ink" : "text-overdue-ink"}>
            {r.growth >= 0 ? "+" : ""}
            {Math.round(r.growth)}%
          </span>
        ),
      csv: (r) => (r.growth === null ? "" : Math.round(r.growth * 10) / 10),
    },
    { header: "Projects", align: "right", cell: (r) => r.projects, csv: (r) => r.projects, total: t.projects, csvTotal: t.projects },
    { header: "Project value", align: "right", cell: (r) => money(r.projectValue), csv: (r) => r.projectValue, total: money(t.projectValue), csvTotal: t.projectValue },
    { header: "Earnings", align: "right", cell: (r) => money(r.earnings), csv: (r) => r.earnings, total: money(t.earnings), csvTotal: t.earnings },
    {
      header: "Avg. project value",
      align: "right",
      cell: (r) => money(r.projects ? r.projectValue / r.projects : 0),
      csv: (r) => (r.projects ? r2(r.projectValue / r.projects) : 0),
    },
  ];
  return (
    <ReportTable
      title="Yearly revenue report"
      description="Calendar-year totals with growth in revenue received."
      columns={columns}
      rows={rows}
      rowKey={(r) => String(r.year)}
      filename="yearly-revenue"
    />
  );
}

function ProjectWiseReport({ projects }: { projects: ProjectView[] }) {
  const { money, date } = useSettings();
  const rows = useMemo(() => [...projects].sort((a, b) => b.agreedOn.localeCompare(a.agreedOn)), [projects]);
  const c = rows.filter(isCountable);
  const t = {
    value: r2(sum(c, (r) => r.total_project_amount)),
    earnings: r2(sum(c, (r) => r.my_earnings)),
    expenses: r2(sum(c, (r) => r.additional_expenses)),
    net: r2(sum(c, (r) => r.fin.netEarnings)),
    received: r2(sum(rows, (r) => r.fin.received)),
    pending: r2(sum(rows, (r) => r.fin.pending)),
  };
  const columns: Column<ProjectView>[] = [
    {
      header: "Project",
      className: "max-w-[220px]",
      cell: (r) => (
        <Link href={`/projects/${r.id}`} className="block truncate font-medium hover:underline">
          {r.project_name}
        </Link>
      ),
      csv: (r) => r.project_name,
    },
    { header: "Client", className: "max-w-[160px] truncate", cell: (r) => r.client_name ?? "—", csv: (r) => r.client_name },
    { header: "Source", cell: (r) => r.project_source ?? "—", csv: (r) => r.project_source },
    { header: "Status", cell: (r) => <ProjectStatusBadge status={r.status} />, csv: (r) => PROJECT_STATUS_LABEL[r.status] },
    { header: "Agreed", cell: (r) => <span className="whitespace-nowrap">{date(r.agreedOn)}</span>, csv: (r) => r.agreedOn },
    { header: "Amount", align: "right", cell: (r) => money(r.total_project_amount), csv: (r) => r.total_project_amount, total: money(t.value), csvTotal: t.value },
    { header: "Earnings", align: "right", cell: (r) => money(r.my_earnings), csv: (r) => r.my_earnings, total: money(t.earnings), csvTotal: t.earnings },
    { header: "Expenses", align: "right", cell: (r) => money(r.additional_expenses), csv: (r) => r.additional_expenses, total: money(t.expenses), csvTotal: t.expenses },
    { header: "Net", align: "right", cell: (r) => money(r.fin.netEarnings), csv: (r) => r.fin.netEarnings, total: money(t.net), csvTotal: t.net },
    { header: "Received", align: "right", cell: (r) => <span className="text-paid-ink">{money(r.fin.received)}</span>, csv: (r) => r.fin.received, total: money(t.received), csvTotal: t.received },
    {
      header: "Pending",
      align: "right",
      cell: (r) => <span className={r.fin.pending > 0 ? "text-pending-ink" : "text-muted-foreground"}>{money(r.fin.pending)}</span>,
      csv: (r) => r.fin.pending,
      total: money(t.pending),
      csvTotal: t.pending,
    },
    { header: "Paid %", align: "right", cell: (r) => `${Math.round(r.fin.completion)}%`, csv: (r) => Math.round(r.fin.completion) },
    { header: "Payment", cell: (r) => <PaymentStatusBadge status={r.fin.paymentStatus} />, csv: (r) => PAYMENT_STATUS_LABEL[r.fin.paymentStatus] },
  ];
  return (
    <ReportTable
      title="Project-wise financial report"
      description="Every project with amounts, expenses, collections and outstanding balance. Cancelled projects are excluded from value totals."
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      filename="project-financials"
    />
  );
}

function SourceReport({ projects }: { projects: ProjectView[] }) {
  const { money } = useSettings();
  const rows = useMemo(() => sourceBreakdown(projects), [projects]);
  const max = Math.max(...rows.map((r) => r.share), 1);
  const t = {
    projects: sum(rows, (r) => r.projects),
    value: r2(sum(rows, (r) => r.projectValue)),
    earnings: r2(sum(rows, (r) => r.earnings)),
    net: r2(sum(rows, (r) => r.netEarnings)),
    received: r2(sum(rows, (r) => r.received)),
    pending: r2(sum(rows, (r) => r.pending)),
  };
  const columns: Column<SourceRow>[] = [
    { header: "Source", cell: (r) => <span className="font-medium">{r.source}</span>, csv: (r) => r.source },
    { header: "Projects", align: "right", cell: (r) => r.projects, csv: (r) => r.projects, total: t.projects, csvTotal: t.projects },
    { header: "Project value", align: "right", cell: (r) => money(r.projectValue), csv: (r) => r.projectValue, total: money(t.value), csvTotal: t.value },
    { header: "Earnings", align: "right", cell: (r) => money(r.earnings), csv: (r) => r.earnings, total: money(t.earnings), csvTotal: t.earnings },
    { header: "Net earnings", align: "right", cell: (r) => <span className="font-medium">{money(r.netEarnings)}</span>, csv: (r) => r.netEarnings, total: money(t.net), csvTotal: t.net },
    { header: "Received", align: "right", cell: (r) => money(r.received), csv: (r) => r.received, total: money(t.received), csvTotal: t.received },
    { header: "Pending", align: "right", cell: (r) => money(r.pending), csv: (r) => r.pending, total: money(t.pending), csvTotal: t.pending },
    {
      header: "Avg. value",
      align: "right",
      cell: (r) => money(r.projects ? r.projectValue / r.projects : 0),
      csv: (r) => (r.projects ? r2(r.projectValue / r.projects) : 0),
    },
    {
      header: "Share of earnings",
      className: "w-48",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-muted">
            <div className="h-full rounded-full bg-[#2a78d6]" style={{ width: `${(r.share / max) * 100}%` }} />
          </div>
          <span className="w-10 text-right text-xs tabular text-muted-foreground">{Math.round(r.share)}%</span>
        </div>
      ),
      csv: (r) => Math.round(r.share * 10) / 10,
    },
  ];
  return (
    <ReportTable
      title="Project source analysis"
      description="Where your work comes from and which channels pay best. Net earnings subtract additional expenses."
      columns={columns}
      rows={rows}
      rowKey={(r) => r.source}
      filename="source-analysis"
    />
  );
}

function PendingReport({ projects }: { projects: ProjectView[] }) {
  const { money, date } = useSettings();
  const rows = useMemo(
    () =>
      projects
        .filter((p) => p.fin.pending > 0)
        .sort((a, b) => b.fin.daysOverdue - a.fin.daysOverdue || b.fin.pending - a.fin.pending),
    [projects],
  );
  const t = {
    earnings: r2(sum(rows, (r) => r.my_earnings)),
    received: r2(sum(rows, (r) => r.fin.received)),
    pending: r2(sum(rows, (r) => r.fin.pending)),
  };
  const columns: Column<ProjectView>[] = [
    {
      header: "Project",
      className: "max-w-[220px]",
      cell: (r) => (
        <Link href={`/projects/${r.id}`} className="block truncate font-medium hover:underline">
          {r.project_name}
        </Link>
      ),
      csv: (r) => r.project_name,
    },
    { header: "Client", cell: (r) => r.client_name ?? "—", csv: (r) => r.client_name },
    {
      header: "Contact",
      cell: (r) =>
        r.client_phone ? (
          <a href={`tel:${r.client_phone}`} className="whitespace-nowrap hover:underline">
            {r.client_phone}
          </a>
        ) : (
          r.client_email ?? "—"
        ),
      csv: (r) => r.client_phone ?? r.client_email,
    },
    { header: "Earnings", align: "right", cell: (r) => money(r.my_earnings), csv: (r) => r.my_earnings, total: money(t.earnings), csvTotal: t.earnings },
    { header: "Received", align: "right", cell: (r) => <span className="text-paid-ink">{money(r.fin.received)}</span>, csv: (r) => r.fin.received, total: money(t.received), csvTotal: t.received },
    {
      header: "Pending",
      align: "right",
      cell: (r) => (
        <span className={cn("font-semibold", r.fin.paymentStatus === "overdue" ? "text-overdue-ink" : "text-pending-ink")}>
          {money(r.fin.pending)}
        </span>
      ),
      csv: (r) => r.fin.pending,
      total: money(t.pending),
      csvTotal: t.pending,
    },
    { header: "Due date", cell: (r) => <span className="whitespace-nowrap">{date(r.due_date)}</span>, csv: (r) => r.due_date },
    {
      header: "Overdue",
      align: "right",
      cell: (r) => (r.fin.daysOverdue ? <span className="text-overdue-ink">{r.fin.daysOverdue} days</span> : "—"),
      csv: (r) => r.fin.daysOverdue,
    },
    { header: "Status", cell: (r) => <PaymentStatusBadge status={r.fin.paymentStatus} />, csv: (r) => PAYMENT_STATUS_LABEL[r.fin.paymentStatus] },
  ];
  return (
    <ReportTable
      title="Pending payment report"
      description="Everything still owed to you, overdue first."
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      filename="pending-payments"
      emptyText="No pending payments. Everything has been collected."
    />
  );
}

function CompletedReport({ projects }: { projects: ProjectView[] }) {
  const { money, date } = useSettings();
  const rows = useMemo(
    () =>
      projects
        .filter((p) => p.status === "completed")
        .sort((a, b) => (b.completion_date ?? "").localeCompare(a.completion_date ?? "")),
    [projects],
  );
  const duration = (r: ProjectView) =>
    r.start_date && r.completion_date
      ? differenceInCalendarDays(parseISO(r.completion_date), parseISO(r.start_date))
      : null;
  const onTime = (r: ProjectView) =>
    r.expected_delivery_date && r.completion_date ? r.completion_date <= r.expected_delivery_date : null;
  const t = {
    value: r2(sum(rows, (r) => r.total_project_amount)),
    earnings: r2(sum(rows, (r) => r.my_earnings)),
    received: r2(sum(rows, (r) => r.fin.received)),
    pending: r2(sum(rows, (r) => r.fin.pending)),
  };
  const columns: Column<ProjectView>[] = [
    {
      header: "Project",
      className: "max-w-[220px]",
      cell: (r) => (
        <Link href={`/projects/${r.id}`} className="block truncate font-medium hover:underline">
          {r.project_name}
        </Link>
      ),
      csv: (r) => r.project_name,
    },
    { header: "Client", cell: (r) => r.client_name ?? "—", csv: (r) => r.client_name },
    { header: "Started", cell: (r) => <span className="whitespace-nowrap">{date(r.start_date)}</span>, csv: (r) => r.start_date },
    { header: "Completed", cell: (r) => <span className="whitespace-nowrap">{date(r.completion_date)}</span>, csv: (r) => r.completion_date },
    {
      header: "Duration",
      align: "right",
      cell: (r) => {
        const d = duration(r);
        return d === null ? "—" : `${d} days`;
      },
      csv: (r) => duration(r),
    },
    {
      header: "Delivery",
      cell: (r) => {
        const ok = onTime(r);
        return ok === null ? "—" : ok ? <span className="text-paid-ink">On time</span> : <span className="text-pending-ink">Late</span>;
      },
      csv: (r) => {
        const ok = onTime(r);
        return ok === null ? "" : ok ? "On time" : "Late";
      },
    },
    { header: "Amount", align: "right", cell: (r) => money(r.total_project_amount), csv: (r) => r.total_project_amount, total: money(t.value), csvTotal: t.value },
    { header: "Earnings", align: "right", cell: (r) => money(r.my_earnings), csv: (r) => r.my_earnings, total: money(t.earnings), csvTotal: t.earnings },
    { header: "Received", align: "right", cell: (r) => <span className="text-paid-ink">{money(r.fin.received)}</span>, csv: (r) => r.fin.received, total: money(t.received), csvTotal: t.received },
    {
      header: "Pending",
      align: "right",
      cell: (r) => <span className={r.fin.pending > 0 ? "text-pending-ink" : "text-muted-foreground"}>{money(r.fin.pending)}</span>,
      csv: (r) => r.fin.pending,
      total: money(t.pending),
      csvTotal: t.pending,
    },
  ];
  return (
    <ReportTable
      title="Completed projects report"
      description="Delivered work with timelines and collection status."
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      filename="completed-projects"
      emptyText="No completed projects yet."
    />
  );
}
