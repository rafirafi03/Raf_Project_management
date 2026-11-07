"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown, FolderPlus, Plus, Search, SearchX, X } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { PaymentProgress } from "@/components/common/payment-progress";
import { SimpleSelect } from "@/components/common/simple-select";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/states";
import { PaymentStatusBadge, ProjectStatusBadge } from "@/components/common/status-badge";
import { useData } from "@/components/providers/data-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PAYMENT_STATUSES, PROJECT_STATUSES } from "@/lib/constants";
import type { ProjectView } from "@/lib/finance";
import { PERIODS, inRange, resolvePeriod, type PeriodKey } from "@/lib/periods";
import type { PaymentStatus, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ProjectRowActions } from "./project-actions";

type SortKey = "name" | "amount" | "earnings" | "received" | "pending" | "date";
type SortDir = "asc" | "desc";

const SORTERS: Record<SortKey, (a: ProjectView, b: ProjectView) => number> = {
  name: (a, b) => a.project_name.localeCompare(b.project_name),
  amount: (a, b) => a.total_project_amount - b.total_project_amount,
  earnings: (a, b) => a.my_earnings - b.my_earnings,
  received: (a, b) => a.fin.received - b.fin.received,
  pending: (a, b) => a.fin.pending - b.fin.pending,
  date: (a, b) => a.agreedOn.localeCompare(b.agreedOn) || a.created_at.localeCompare(b.created_at),
};

const DATE_OPTIONS = [{ value: "all", label: "Any date" }, ...PERIODS.filter((p) => p.value !== "custom" && p.value !== "all_time")];

export function ProjectsView() {
  const { projects, status, error, reload } = useData();
  const { money, date } = useSettings();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // Filters live in the URL so views can be linked (e.g. dashboard → overdue).
  const q = params.get("q") ?? "";
  const statusFilter = (params.get("status") ?? "all") as ProjectStatus | "all";
  const paymentFilter = (params.get("payment") ?? "all") as PaymentStatus | "all";
  const sourceFilter = params.get("source") ?? "all";
  const dateFilter = (params.get("date") ?? "all") as PeriodKey | "all";
  const sortKey = (params.get("sort") ?? "date") as SortKey;
  const sortDir = (params.get("dir") ?? "desc") as SortDir;
  const [search, setSearch] = useState(q);

  const setParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "" || v === "all") next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const sources = useMemo(
    () => [...new Set(projects.map((p) => p.project_source).filter((s): s is string => !!s))].sort(),
    [projects],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: projects.length };
    for (const p of projects) counts[p.status] = (counts[p.status] ?? 0) + 1;
    return counts;
  }, [projects]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const range = dateFilter !== "all" ? resolvePeriod(dateFilter) : null;
    const rows = projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (paymentFilter !== "all") {
        // "Pending" view groups everything still owed.
        if (paymentFilter === "unpaid") {
          if (!["unpaid", "partial", "overdue"].includes(p.fin.paymentStatus)) return false;
        } else if (p.fin.paymentStatus !== paymentFilter) return false;
      }
      if (sourceFilter !== "all" && (p.project_source ?? "") !== sourceFilter) return false;
      if (range && !inRange(p.agreedOn, range)) return false;
      if (needle) {
        const hay = [p.project_name, p.client_name, p.client_company, p.location, p.project_source, p.description]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const sorter = SORTERS[sortKey] ?? SORTERS.date;
    return rows.sort((a, b) => (sortDir === "asc" ? sorter(a, b) : sorter(b, a)));
  }, [projects, q, statusFilter, paymentFilter, sourceFilter, dateFilter, sortKey, sortDir]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (t, p) => ({
          value: t.value + (p.status === "cancelled" ? 0 : p.total_project_amount),
          earnings: t.earnings + (p.status === "cancelled" ? 0 : p.my_earnings),
          received: t.received + p.fin.received,
          pending: t.pending + p.fin.pending,
        }),
        { value: 0, earnings: 0, received: 0, pending: 0 },
      ),
    [filtered],
  );

  const hasFilters = q || paymentFilter !== "all" || sourceFilter !== "all" || dateFilter !== "all";

  const header = (
    <PageHeader
      title="My Projects"
      description="Every project, client and payment in one place."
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
            icon={FolderPlus}
            title="No projects yet"
            description="Add your first project. Its payments, timeline, dashboard numbers and reports all build from there."
            action={
              <Link href="/projects/new" className={buttonVariants()}>
                <Plus /> Add your first project
              </Link>
            }
          />
        </div>
      </>
    );

  const sortProps = {
    sortKey,
    sortDir,
    onSort: (k: SortKey) =>
      setParam({ sort: k, dir: sortKey === k ? (sortDir === "asc" ? "desc" : "asc") : k === "name" ? "asc" : "desc" }),
  };

  return (
    <>
      {header}

      <div className="surface-card overflow-hidden">
        {/* Status tabs */}
        <div className="flex gap-1 overflow-x-auto border-b px-2 pt-2" role="tablist" aria-label="Project status">
          {[{ value: "all", label: "All" }, ...PROJECT_STATUSES].map((s) => {
            const active = statusFilter === s.value;
            return (
              <button
                key={s.value}
                role="tab"
                aria-selected={active}
                onClick={() => setParam({ status: s.value })}
                className={cn(
                  "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1.5 text-sm transition-colors",
                  active
                    ? "border-foreground font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {s.label}
                <span className="rounded-full bg-muted px-1.5 text-[11px] tabular text-muted-foreground">
                  {statusCounts[s.value] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-2 border-b p-3 md:flex-row md:items-center">
          <form
            className="relative flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              setParam({ q: search });
            }}
          >
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setParam({ q: e.target.value });
              }}
              placeholder="Search projects, clients, locations…"
              className="h-9 pl-8"
              aria-label="Search projects"
            />
          </form>
          <div className="grid grid-cols-3 gap-2 md:flex">
            <SimpleSelect
              aria-label="Payment status"
              value={paymentFilter}
              onChange={(v) => setParam({ payment: v })}
              options={[
                { value: "all", label: "All payments" },
                ...PAYMENT_STATUSES.filter((s) => s.value !== "not_set").map((s) =>
                  s.value === "unpaid" ? { value: s.value, label: "Pending (any)" } : s,
                ),
              ]}
              className="h-9 md:w-40"
            />
            <SimpleSelect
              aria-label="Project source"
              value={sourceFilter}
              onChange={(v) => setParam({ source: v })}
              options={[{ value: "all", label: "All sources" }, ...sources.map((s) => ({ value: s, label: s }))]}
              className="h-9 md:w-44"
            />
            <SimpleSelect
              aria-label="Date"
              value={dateFilter}
              onChange={(v) => setParam({ date: v })}
              options={DATE_OPTIONS}
              className="h-9 md:w-36"
            />
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              className="h-9"
              onClick={() => {
                setSearch("");
                setParam({ q: null, payment: null, source: null, date: null });
              }}
            >
              <X /> Clear
            </Button>
          )}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No matching projects"
            description="Try a different search or clear the filters."
          />
        ) : (
          <>
            {/* Totals for the current view */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 border-b bg-surface/60 px-4 py-2.5 text-xs text-muted-foreground sm:flex sm:flex-wrap">
              <span>
                <b className="font-semibold text-foreground">{filtered.length}</b> project{filtered.length === 1 ? "" : "s"}
              </span>
              <span>
                Value <b className="font-semibold text-foreground tabular">{money(totals.value)}</b>
              </span>
              <span>
                Earnings <b className="font-semibold text-foreground tabular">{money(totals.earnings)}</b>
              </span>
              <span>
                Received <b className="font-semibold text-paid-ink tabular">{money(totals.received)}</b>
              </span>
              <span>
                Pending <b className="font-semibold text-pending-ink tabular">{money(totals.pending)}</b>
              </span>
            </div>

            <Table className="min-w-[980px]">
              <TableHeader>
                <TableRow className="bg-surface/40 text-xs hover:bg-surface/40">
                  <SortHead {...sortProps} k="name" className="pl-4">Project</SortHead>
                  <TableHead>Client</TableHead>
                  <SortHead {...sortProps} k="amount" className="text-right">Project amount</SortHead>
                  <SortHead {...sortProps} k="earnings" className="text-right">My earnings</SortHead>
                  <SortHead {...sortProps} k="received" className="text-right">Received</SortHead>
                  <SortHead {...sortProps} k="pending" className="text-right">Pending</SortHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <SortHead {...sortProps} k="date">Date</SortHead>
                  <TableHead className="w-10 pr-3"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => (
                  <TableRow
                    key={p.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/projects/${p.id}`)}
                  >
                    <TableCell className="max-w-[230px] pl-4">
                      <Link
                        href={`/projects/${p.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="block truncate font-medium hover:underline"
                      >
                        {p.project_name}
                      </Link>
                      <span className="block truncate text-xs text-muted-foreground">
                        {p.project_source ?? "No source"}
                        {p.location ? ` · ${p.location}` : ""}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[150px]">
                      <span className="block truncate">{p.client_name ?? "—"}</span>
                      {p.client_company && (
                        <span className="block truncate text-xs text-muted-foreground">{p.client_company}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular">{money(p.total_project_amount)}</TableCell>
                    <TableCell className="text-right tabular">{money(p.my_earnings)}</TableCell>
                    <TableCell className="text-right tabular">
                      <span className="text-paid-ink">{money(p.fin.received)}</span>
                      <PaymentProgress value={p.fin.completion} status={p.fin.paymentStatus} className="mt-1 ml-auto h-1 w-16" />
                    </TableCell>
                    <TableCell className={cn("text-right tabular", p.fin.pending > 0 ? "text-pending-ink" : "text-muted-foreground")}>
                      {money(p.fin.pending)}
                    </TableCell>
                    <TableCell>
                      <ProjectStatusBadge status={p.status} />
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={p.fin.paymentStatus} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{date(p.agreedOn)}</TableCell>
                    <TableCell className="pr-3">
                      <ProjectRowActions project={p} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </div>
    </>
  );
}

function SortHead({
  k,
  children,
  className,
  sortKey,
  sortDir,
  onSort,
}: {
  k: SortKey;
  children: React.ReactNode;
  className?: string;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (k: SortKey) => void;
}) {
  const active = sortKey === k;
  const Icon = !active ? ChevronsUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead className={className} aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(k)}
        className={cn(
          "inline-flex items-center gap-1 hover:text-foreground",
          className?.includes("text-right") && "flex-row-reverse",
          active && "text-foreground",
        )}
      >
        {children}
        <Icon className="size-3 opacity-60" />
      </button>
    </TableHead>
  );
}
