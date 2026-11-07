"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { format, parseISO, startOfMonth, subMonths } from "date-fns";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  CalendarRange,
  CheckCircle2,
  Clock,
  Crown,
  FolderKanban,
  Gauge,
  Megaphone,
  PiggyBank,
  Plus,
  Rocket,
  Sparkles,
  Trophy,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { PaymentProgress } from "@/components/common/payment-progress";
import { StatCard } from "@/components/common/stat-card";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/states";
import { PaymentStatusBadge, ProjectStatusBadge } from "@/components/common/status-badge";
import { useData } from "@/components/providers/data-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { buttonVariants } from "@/components/ui/button";
import {
  earliestDate,
  insights as computeInsights,
  monthlySeries,
  percentChange,
  periodMetrics,
  portfolioTotals,
  yearOverlay,
  yearlySeries,
} from "@/lib/finance";
import { YEAR_SERIES } from "@/lib/constants";
import { toISODate } from "@/lib/format";
import { PERIODS, describeRange, previousRange, resolvePeriod, type DateRange, type PeriodKey } from "@/lib/periods";
import { cn } from "@/lib/utils";
import { ComparisonChart, Legend, METRIC_META, MetricBarChart, YearTrendChart, type MetricKey } from "./charts";
import { PeriodFilter } from "./period-filter";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("surface-card min-w-0", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </header>
      <div className="p-5 pt-4">{children}</div>
    </section>
  );
}

export function DashboardView() {
  const { projects, status, error, reload } = useData();
  const { money, date, settings } = useSettings();

  const [period, setPeriod] = useState<PeriodKey>("this_month");
  const [custom, setCustom] = useState<DateRange>(() => ({
    from: toISODate(startOfMonth(subMonths(new Date(), 2))),
    to: toISODate(new Date()),
  }));
  const [metric, setMetric] = useState<MetricKey>("revenue");

  const data = useMemo(() => {
    const now = new Date();
    const earliest = earliestDate(projects);
    const range = resolvePeriod(period, { custom, earliest });
    const prev = previousRange(period, range);
    const current = periodMetrics(projects, range);
    const previous = prev ? periodMetrics(projects, prev) : null;

    // Chart window: the selected range, padded back to at least 6 months for context.
    const minStart = toISODate(startOfMonth(subMonths(parseISO(range.to), 5)));
    const chartFrom = range.from < minStart ? range.from : minStart;
    const months = monthlySeries(projects, chartFrom, range.to);
    const inRangeKeys = new Set(months.filter((m) => m.key >= range.from.slice(0, 7) && m.key <= range.to.slice(0, 7)).map((m) => m.key));
    const rangeMonths = months.filter((m) => inRangeKeys.has(m.key));

    const thisYear = now.getFullYear();
    const years = yearlySeries(projects, now)
      .map((y) => y.year)
      .filter((y) => y >= thisYear - 2);
    const overlay = yearOverlay(projects, years.toReversed(), now);

    return {
      range,
      prev,
      current,
      previous,
      months,
      inRangeKeys,
      comparisonMonths: rangeMonths.length >= 3 ? rangeMonths : months,
      yearly: yearlySeries(projects, now),
      overlay,
      overlayYears: years.toReversed(),
      totals: portfolioTotals(projects),
      insights: computeInsights(projects, now),
      recent: [...projects].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6),
      awaiting: projects
        .filter((p) => p.fin.pending > 0)
        .sort((a, b) => {
          const rank = (s: string) => (s === "overdue" ? 0 : 1);
          return rank(a.fin.paymentStatus) - rank(b.fin.paymentStatus) || b.fin.pending - a.fin.pending;
        })
        .slice(0, 5),
    };
  }, [projects, period, custom]);

  const name = settings.profile.name.split(" ")[0];
  const header = (
    <PageHeader
      title={name ? `${greeting()}, ${name}` : "Dashboard"}
      description="Everything here is calculated from your projects and their payments."
      actions={
        <Link href="/projects/new" className={buttonVariants()}>
          <Plus /> Add Project
        </Link>
      }
    />
  );

  if (status === "loading")
    return (
      <>
        {header}
        <PageSkeleton cards={8} />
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
            icon={Rocket}
            title="Your dashboard is waiting for its first project"
            description="Add a project with its amount and payments. Revenue, earnings, charts and insights will appear here automatically."
            action={
              <Link href="/projects/new" className={buttonVariants()}>
                <Plus /> Add your first project
              </Link>
            }
          />
        </div>
      </>
    );

  const { totals, current, previous, insights } = data;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? "";
  const deltaLabel = previous ? "vs previous period" : undefined;
  const d = (a: number, b: number | undefined) => (previous && b !== undefined ? percentChange(a, b) : undefined);

  return (
    <>
      {header}

      {/* ---------------- Portfolio totals ---------------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total project value" icon={BriefcaseBusiness} value={money(totals.totalValue)} hint="All active & completed projects" />
        <StatCard label="Total my earnings" icon={PiggyBank} value={money(totals.totalEarnings)} hint={totals.totalExpenses ? `${money(totals.totalEarnings - totals.totalExpenses)} after expenses` : "Your share"} />
        <StatCard
          label="Total received"
          tone="paid"
          icon={Wallet}
          value={money(totals.totalReceived)}
          hint={totals.totalEarnings > 0 ? `${Math.round((totals.totalReceived / totals.totalEarnings) * 100)}% of earnings collected` : undefined}
        />
        <Link href="/projects?payment=unpaid" className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <StatCard
            label="Total pending"
            tone="pending"
            icon={Clock}
            value={money(totals.totalPending)}
            hint={<span className="group-hover:text-foreground">View pending projects →</span>}
            className="h-full transition-shadow group-hover:shadow-md"
          />
        </Link>
        <StatCard label="Total projects" icon={FolderKanban} value={totals.totalProjects} hint={`${totals.inProgress} in progress`} />
        <StatCard label="Active projects" icon={Gauge} value={totals.activeProjects} hint="Not started, in progress or on hold" />
        <StatCard label="Completed projects" icon={CheckCircle2} value={totals.completedProjects} hint={totals.totalProjects ? `${Math.round((totals.completedProjects / totals.totalProjects) * 100)}% of all projects` : undefined} />
        <Link href="/projects?payment=overdue" className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <StatCard
            label="Overdue payments"
            tone={totals.overdueProjects ? "overdue" : "default"}
            icon={AlertCircle}
            value={totals.overdueProjects}
            hint={<span className="group-hover:text-foreground">{totals.overdueProjects ? "Follow up now →" : "All on schedule"}</span>}
            className="h-full transition-shadow group-hover:shadow-md"
          />
        </Link>
      </div>

      {/* ---------------- Monthly financial overview ---------------- */}
      <section className="surface-card mt-6">
        <header className="flex flex-col gap-3 border-b px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-semibold">Monthly financial overview</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarRange className="size-3.5" />
              {periodLabel} · {describeRange(data.range, date)}
            </p>
          </div>
          <PeriodFilter period={period} onPeriodChange={setPeriod} custom={custom} onCustomChange={setCustom} />
        </header>

        <div className="grid grid-cols-2 border-b lg:grid-cols-4">
          {(
            [
              { key: "revenue", label: "Revenue", value: current.revenue, prev: previous?.revenue, hint: `${current.paymentsCount} payment${current.paymentsCount === 1 ? "" : "s"} received`, tone: "text-foreground" },
              { key: "projectValue", label: "Project value", value: current.projectValue, prev: previous?.projectValue, hint: `${current.projectsCount} project${current.projectsCount === 1 ? "" : "s"} agreed`, tone: "text-foreground" },
              { key: "earnings", label: "Earnings", value: current.earnings, prev: previous?.earnings, hint: "Your share of those projects", tone: "text-foreground" },
              { key: "pending", label: "Pending", value: current.pending, prev: undefined, hint: "Still owed on those projects", tone: current.pending > 0 ? "text-pending-ink" : "text-foreground" },
            ] as const
          ).map((m, i) => {
            const selectable = m.key !== "pending";
            const active = selectable && metric === m.key;
            const delta = d(m.value, m.prev);
            const content = (
              <>
                <span className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
                  {selectable && (
                    <span className="size-2 rounded-[2px]" style={{ background: METRIC_META[m.key as MetricKey].color }} />
                  )}
                  {m.key === "pending" && <span className="size-2 rounded-full bg-pending" />}
                  Monthly {m.label.toLowerCase()}
                </span>
                <span className={cn("mt-1.5 block truncate text-xl font-semibold tracking-tight sm:text-2xl", m.tone)}>{money(m.value)}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  {delta !== undefined && delta !== null && (
                    <span className={cn("font-medium", delta > 0.5 ? "text-paid-ink" : delta < -0.5 ? "text-overdue-ink" : "")}>
                      {delta > 0.5 ? "↑" : delta < -0.5 ? "↓" : ""}
                      {Math.abs(Math.round(delta))}%
                    </span>
                  )}
                  <span className="truncate">{m.hint}</span>
                </span>
              </>
            );
            const cls = cn(
              "relative min-w-0 px-5 py-4 text-left",
              i % 2 === 1 && "border-l",
              i >= 2 && "border-t lg:border-t-0",
              i === 2 && "lg:border-l",
            );
            return selectable ? (
              <button
                key={m.key}
                type="button"
                aria-pressed={active}
                onClick={() => setMetric(m.key as MetricKey)}
                className={cn(cls, "transition-colors hover:bg-surface/70", active && "bg-surface")}
              >
                {active && <span className="absolute inset-x-0 top-0 h-0.5 bg-foreground" aria-hidden />}
                {content}
              </button>
            ) : (
              <div key={m.key} className={cls}>
                {content}
              </div>
            );
          })}
        </div>

        <div className="px-5 pt-4 pb-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{METRIC_META[metric].label} by month</span> ·{" "}
              {METRIC_META[metric].description}
              {previous && deltaLabel ? ` · % change ${deltaLabel}` : ""}
            </p>
            <Link href="/reports" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              View as table →
            </Link>
          </div>
          <MetricBarChart data={data.months} metric={metric} inRangeKeys={data.inRangeKeys} />
        </div>
      </section>

      {/* ---------------- Comparison & yearly trends ---------------- */}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel
          title="Monthly revenue comparison"
          description="Money received vs value and earnings agreed each month"
          action={<Legend items={(["revenue", "projectValue", "earnings"] as MetricKey[]).map((k) => ({ label: METRIC_META[k].label, color: METRIC_META[k].color }))} />}
        >
          <ComparisonChart data={data.comparisonMonths} />
        </Panel>
        <Panel
          title="Yearly revenue trends"
          description="Revenue received each month, year over year"
          action={<Legend items={data.overlayYears.map((y, i) => ({ label: String(y), color: YEAR_SERIES[i] }))} />}
        >
          <YearTrendChart data={data.overlay} years={data.overlayYears} />
          <div className="mt-4 grid grid-cols-2 gap-2 border-t pt-4 sm:grid-cols-3">
            {data.yearly
              .slice(-3)
              .toReversed()
              .map((y) => (
                <div key={y.year} className="rounded-lg bg-surface px-3 py-2">
                  <div className="text-xs text-muted-foreground">{y.year} revenue</div>
                  <div className="text-sm font-semibold tabular">{money(y.revenue)}</div>
                </div>
              ))}
          </div>
        </Panel>
      </div>

      {/* ---------------- Insights ---------------- */}
      <section className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-muted-foreground" /> Insights
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Insight icon={Trophy} label="Best revenue month" value={insights.bestRevenueMonth ? money(insights.bestRevenueMonth.revenue) : "—"} sub={insights.bestRevenueMonth?.fullLabel} />
          <Insight icon={Award} label="Best earning month" value={insights.bestEarningMonth ? money(insights.bestEarningMonth.earnings) : "—"} sub={insights.bestEarningMonth?.fullLabel} />
          <Insight
            icon={Crown}
            label="Highest value project"
            value={insights.highestValueProject ? money(insights.highestValueProject.total_project_amount) : "—"}
            sub={insights.highestValueProject?.project_name}
            href={insights.highestValueProject ? `/projects/${insights.highestValueProject.id}` : undefined}
          />
          <Insight
            icon={PiggyBank}
            label="Highest earning project"
            value={insights.highestEarningProject ? money(insights.highestEarningProject.my_earnings) : "—"}
            sub={insights.highestEarningProject?.project_name}
            href={insights.highestEarningProject ? `/projects/${insights.highestEarningProject.id}` : undefined}
          />
          <Insight icon={TrendingUp} label="Avg. monthly revenue" value={money(insights.averageMonthlyRevenue)} sub="Since your first payment" />
          <Insight icon={BriefcaseBusiness} label="Avg. project value" value={money(insights.averageProjectValue)} sub="Excludes cancelled" />
          <Insight icon={CalendarRange} label={`Revenue in ${format(new Date(), "yyyy")}`} value={money(insights.revenueThisYear)} sub="Year to date" />
          <Insight icon={Wallet} label="Revenue all time" value={money(insights.totalRevenue)} sub="Every payment received" />
          <Insight
            icon={Megaphone}
            label="Most frequent source"
            value={insights.mostFrequentSource?.source ?? "—"}
            sub={insights.mostFrequentSource ? `${insights.mostFrequentSource.projects} projects` : undefined}
          />
          <Insight
            icon={Sparkles}
            label="Most profitable source"
            value={insights.mostProfitableSource?.source ?? "—"}
            sub={insights.mostProfitableSource ? `${money(insights.mostProfitableSource.netEarnings)} net earnings` : undefined}
          />
        </div>
      </section>

      {/* ---------------- Recent & awaiting ---------------- */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Recent projects"
          description="Latest projects you added"
          action={
            <Link href="/projects" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
              View all <ArrowRight className="size-3" />
            </Link>
          }
          className="[&>div]:px-0 [&>div]:pb-1"
        >
          <ul className="divide-y">
            {data.recent.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-surface/70">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{p.project_name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {p.client_name ?? "No client"} · {date(p.agreedOn)}
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <ProjectStatusBadge status={p.status} />
                  </div>
                  <div className="w-28 shrink-0 text-right">
                    <div className="text-sm font-semibold tabular">{money(p.my_earnings)}</div>
                    <PaymentProgress value={p.fin.completion} status={p.fin.paymentStatus} className="mt-1 ml-auto h-1 w-20" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Awaiting payment"
          description="Overdue first, then largest pending"
          action={
            <Link href="/projects?payment=unpaid&sort=pending" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
              View all <ArrowRight className="size-3" />
            </Link>
          }
          className="[&>div]:px-0 [&>div]:pb-1"
        >
          {data.awaiting.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All caught up" description="No pending payments right now." className="py-8" />
          ) : (
            <ul className="divide-y">
              {data.awaiting.map((p) => (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface/70">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{p.project_name}</div>
                      <div className="mt-1">
                        <PaymentStatusBadge status={p.fin.paymentStatus} />
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={cn("text-sm font-semibold tabular", p.fin.paymentStatus === "overdue" ? "text-overdue-ink" : "text-pending-ink")}>
                        {money(p.fin.pending)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {p.fin.paymentStatus === "overdue" ? `${p.fin.daysOverdue}d overdue` : p.due_date ? `Due ${date(p.due_date)}` : "No due date"}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function Insight({
  icon: Icon,
  label,
  value,
  sub,
  href,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  sub?: string;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="mt-2 truncate text-base font-semibold tracking-tight">{value}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
    </>
  );
  return href ? (
    <Link href={href} className="surface-card block min-w-0 p-4 transition-shadow hover:shadow-md">
      {body}
    </Link>
  ) : (
    <div className="surface-card min-w-0 p-4">{body}</div>
  );
}
