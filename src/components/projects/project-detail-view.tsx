"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  Building2,
  Calendar,
  ChevronDown,
  ExternalLink,
  FileQuestion,
  GitBranch,
  Globe,
  History,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PageHeader } from "@/components/common/page-header";
import { PaymentProgress } from "@/components/common/payment-progress";
import { StatCard } from "@/components/common/stat-card";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/states";
import { PaymentStatusBadge, ProjectStatusBadge } from "@/components/common/status-badge";
import { useData } from "@/components/providers/data-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PAYMENT_METHOD_LABEL, PROJECT_STATUSES } from "@/lib/constants";
import type { ProjectView } from "@/lib/finance";
import { displayUrl } from "@/lib/format";
import type { Payment, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DeleteProjectDialog } from "./project-actions";
import { PaymentDialog } from "./payment-dialog";
import { ProjectTimeline } from "./project-timeline";
import { TimelineDialog } from "./timeline-dialog";

function whatsappLink(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`; // assume Indian mobile without country code
  return `https://wa.me/${digits}`;
}

function Card({
  title,
  icon: Icon,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  icon?: React.ElementType;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("surface-card", className)}>
      <header className="flex min-h-13 items-center justify-between gap-2 border-b px-5 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {Icon && <Icon className="size-4 text-muted-foreground" />}
          {title}
        </h2>
        {action}
      </header>
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

function Detail({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm break-words">{children}</dd>
      </div>
    </div>
  );
}

export function ProjectDetailView({ id }: { id: string }) {
  const { status, error, reload, getProject } = useData();
  const project = getProject(id);

  if (status === "loading") return <PageSkeleton />;
  if (status === "error") return <ErrorState message={error ?? "Unknown error"} onRetry={reload} />;
  if (!project)
    return (
      <div className="surface-card">
        <EmptyState
          icon={FileQuestion}
          title="Project not found"
          description="It may have been deleted."
          action={
            <Link href="/projects" className={buttonVariants({ variant: "outline" })}>
              Back to My Projects
            </Link>
          }
        />
      </div>
    );
  return <ProjectDetail project={project} />;
}

function ProjectDetail({ project: p }: { project: ProjectView }) {
  const router = useRouter();
  const { actions } = useData();
  const { money, date } = useSettings();
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState<Payment | null>(null);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { fin } = p;
  const payments = [...p.payments].sort(
    (a, b) => b.payment_date.localeCompare(a.payment_date) || b.created_at.localeCompare(a.created_at),
  );
  const hasContact = !!(p.client_phone || p.client_email);

  async function setStatus(s: ProjectStatus) {
    try {
      await actions.changeStatus(p, s);
      toast.success(`Status changed to ${PROJECT_STATUSES.find((x) => x.value === s)?.label}`);
    } catch (e) {
      toast.error("Couldn't change status", { description: e instanceof Error ? e.message : undefined });
    }
  }

  const openPayment = (payment: Payment | null) => {
    setEditingPayment(payment);
    setPaymentOpen(true);
  };

  return (
    <>
      <PageHeader
        back={{ href: "/projects", label: "My Projects" }}
        title={p.project_name}
        meta={
          <>
            <ProjectStatusBadge status={p.status} />
            <PaymentStatusBadge status={fin.paymentStatus} />
          </>
        }
        description={[p.client_company ?? p.client_name, p.location].filter(Boolean).join(" · ") || undefined}
        actions={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ variant: "outline" })}>
                Change status <ChevronDown className="opacity-60" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {PROJECT_STATUSES.map((s) => (
                  <DropdownMenuItem key={s.value} disabled={s.value === p.status} onClick={() => setStatus(s.value)}>
                    {s.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {hasContact && (
              <DropdownMenu>
                <DropdownMenuTrigger className={buttonVariants({ variant: "outline" })}>
                  <Phone /> Contact <ChevronDown className="opacity-60" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{p.client_name ?? "Client"}</DropdownMenuLabel>
                    {p.client_phone && (
                      <>
                        <DropdownMenuItem onClick={() => (window.location.href = `tel:${p.client_phone}`)}>
                          <Phone /> Call {p.client_phone}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => window.open(whatsappLink(p.client_phone!), "_blank", "noopener")}>
                          <MessageCircle /> WhatsApp
                        </DropdownMenuItem>
                      </>
                    )}
                    {p.client_email && (
                      <DropdownMenuItem onClick={() => (window.location.href = `mailto:${p.client_email}`)}>
                        <Mail /> Email
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {p.website_url && (
              <a href={p.website_url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                <ExternalLink /> Live site
              </a>
            )}

            <Link href={`/projects/${p.id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <Pencil /> Edit
            </Link>

            <Button onClick={() => openPayment(null)}>
              <Plus /> Add payment
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
                <MoreHorizontal />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setTimelineOpen(true)}>
                  <History /> Add timeline update
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
                  <Trash2 /> Delete project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {/* Financial summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total project amount" value={money(p.total_project_amount)} hint="Agreed with client" />
        <StatCard
          label="My earnings"
          value={money(p.my_earnings)}
          hint={p.additional_expenses > 0 ? `Net ${money(fin.netEarnings)} after expenses` : "Your share"}
        />
        <StatCard
          label="Total received"
          tone="paid"
          value={<span className="text-paid-ink">{money(fin.received)}</span>}
          hint={`${p.payments.length} payment${p.payments.length === 1 ? "" : "s"}${fin.lastPaymentDate ? ` · last ${date(fin.lastPaymentDate)}` : ""}`}
        />
        <StatCard
          label="Pending amount"
          tone={fin.paymentStatus === "overdue" ? "overdue" : fin.pending > 0 ? "pending" : "paid"}
          value={
            <span className={fin.paymentStatus === "overdue" ? "text-overdue-ink" : fin.pending > 0 ? "text-pending-ink" : ""}>
              {money(fin.pending)}
            </span>
          }
          hint={
            fin.paymentStatus === "overdue"
              ? `Overdue by ${fin.daysOverdue} day${fin.daysOverdue === 1 ? "" : "s"}`
              : p.due_date
                ? `Due ${date(p.due_date)}`
                : p.status === "cancelled"
                  ? "Project cancelled"
                  : "No due date"
          }
        />
      </div>
      <div className="surface-card mt-3 flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex items-center justify-between gap-3 text-sm sm:w-56 sm:shrink-0">
          <span className="text-muted-foreground">Payment completion</span>
          <span className="font-semibold tabular">{Math.round(fin.completion)}%</span>
        </div>
        <PaymentProgress value={fin.completion} status={fin.paymentStatus} className="h-2" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Card title="Project overview" icon={Receipt}>
            {p.description ? (
              <p className="text-sm leading-relaxed whitespace-pre-line">{p.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No description added.</p>
            )}
            <dl className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2">
              <Detail icon={Globe} label="Website">
                {p.website_url ? (
                  <a href={p.website_url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">
                    {displayUrl(p.website_url)}
                  </a>
                ) : (
                  "—"
                )}
              </Detail>
              <Detail icon={GitBranch} label="GitHub">
                {p.github_url ? (
                  <a href={p.github_url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">
                    {displayUrl(p.github_url).replace(/^github\.com\//, "")}
                  </a>
                ) : (
                  "—"
                )}
              </Detail>
              <Detail icon={MapPin} label="Location">{p.location ?? "—"}</Detail>
              <Detail icon={Megaphone} label="Source">{p.project_source ?? "—"}</Detail>
              <Detail icon={Calendar} label="Start date">{date(p.start_date)}</Detail>
              <Detail icon={Calendar} label="Expected delivery">{date(p.expected_delivery_date)}</Detail>
              <Detail icon={Calendar} label="Completed on">{date(p.completion_date)}</Detail>
              <Detail icon={Calendar} label="Payment due">{date(p.due_date)}</Detail>
            </dl>
          </Card>

          <Card
            title="Payment history"
            icon={Wallet}
            bodyClassName="p-0"
            action={
              <Button variant="outline" size="sm" onClick={() => openPayment(null)}>
                <Plus /> Add payment
              </Button>
            }
          >
            {payments.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No payments recorded"
                description="Record advances and installments as they arrive. Totals update automatically."
                action={
                  <Button onClick={() => openPayment(null)}>
                    <Plus /> Add first payment
                  </Button>
                }
                className="py-10"
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="text-xs hover:bg-transparent">
                    <TableHead className="pl-5">Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="w-20 pr-5"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((pay) => (
                    <TableRow key={pay.id} className="group">
                      <TableCell className="pl-5 whitespace-nowrap">{date(pay.payment_date)}</TableCell>
                      <TableCell className="text-right font-medium text-paid-ink tabular">{money(pay.amount)}</TableCell>
                      <TableCell>{PAYMENT_METHOD_LABEL[pay.payment_method]}</TableCell>
                      <TableCell className="max-w-[140px] truncate text-muted-foreground">{pay.transaction_reference ?? "—"}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-muted-foreground">{pay.notes ?? "—"}</TableCell>
                      <TableCell className="pr-5">
                        <div className="flex justify-end gap-0.5">
                          <Button variant="ghost" size="icon-sm" aria-label="Edit payment" onClick={() => openPayment(pay)}>
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label="Delete payment" onClick={() => setDeletingPayment(pay)}>
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="hover:bg-transparent">
                    <TableCell className="pl-5 font-medium">Total received</TableCell>
                    <TableCell className="text-right font-semibold tabular">{money(fin.received)}</TableCell>
                    <TableCell colSpan={4} className="pr-5 text-right text-muted-foreground">
                      {fin.pending > 0 ? `${money(fin.pending)} pending` : "Fully paid"}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </Card>

          <Card
            title="Project timeline"
            icon={History}
            action={
              <Button variant="outline" size="sm" onClick={() => setTimelineOpen(true)}>
                <Plus /> Add update
              </Button>
            }
          >
            <ProjectTimeline entries={p.timeline} payments={p.payments} />
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          <Card title="Client details" icon={User}>
            {p.client_name || p.client_company || hasContact ? (
              <dl className="space-y-4">
                <Detail icon={User} label="Name">{p.client_name ?? "—"}</Detail>
                <Detail icon={Building2} label="Company">{p.client_company ?? "—"}</Detail>
                <Detail icon={Phone} label="Phone">
                  {p.client_phone ? (
                    <a href={`tel:${p.client_phone}`} className="font-medium hover:underline">
                      {p.client_phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </Detail>
                <Detail icon={Mail} label="Email">
                  {p.client_email ? (
                    <a href={`mailto:${p.client_email}`} className="font-medium hover:underline">
                      {p.client_email}
                    </a>
                  ) : (
                    "—"
                  )}
                </Detail>
                {hasContact && (
                  <div className="flex gap-2 border-t pt-4">
                    {p.client_phone && (
                      <a href={whatsappLink(p.client_phone)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "flex-1")}>
                        <MessageCircle /> WhatsApp
                      </a>
                    )}
                    {p.client_email && (
                      <a href={`mailto:${p.client_email}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "flex-1")}>
                        <Mail /> Email
                      </a>
                    )}
                  </div>
                )}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                No client details yet.{" "}
                <Link href={`/projects/${p.id}/edit`} className="font-medium text-foreground underline underline-offset-4">
                  Add them
                </Link>
              </p>
            )}
          </Card>

          <Card title="Financial breakdown" icon={Receipt}>
            <dl className="space-y-2.5 text-sm">
              {[
                ["Project amount", money(p.total_project_amount)],
                ["My earnings", money(p.my_earnings)],
                ["Additional expenses", p.additional_expenses ? `− ${money(p.additional_expenses)}` : money(0)],
                ["Net earnings", money(fin.netEarnings)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium tabular">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t pt-2.5">
                <dt className="text-muted-foreground">Received</dt>
                <dd className="font-medium text-paid-ink tabular">{money(fin.received)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Pending</dt>
                <dd className={cn("font-semibold tabular", fin.pending > 0 && (fin.paymentStatus === "overdue" ? "text-overdue-ink" : "text-pending-ink"))}>
                  {money(fin.pending)}
                </dd>
              </div>
            </dl>
          </Card>

          <p className="px-1 text-xs text-muted-foreground">
            Added {date(p.created_at.slice(0, 10))} · Last updated {date(p.updated_at.slice(0, 10))}
          </p>
        </div>
      </div>

      <PaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        projectId={p.id}
        projectName={p.project_name}
        pending={fin.pending}
        payment={editingPayment}
      />
      <TimelineDialog open={timelineOpen} onOpenChange={setTimelineOpen} projectId={p.id} projectName={p.project_name} />
      <ConfirmDialog
        open={!!deletingPayment}
        onOpenChange={(o) => !o && setDeletingPayment(null)}
        title="Delete this payment?"
        description={
          deletingPayment &&
          `${money(deletingPayment.amount)} received on ${date(deletingPayment.payment_date)} will be removed. Received and pending totals update immediately.`
        }
        confirmLabel="Delete payment"
        onConfirm={async () => {
          try {
            await actions.removePayment(deletingPayment!.id);
            toast.success("Payment deleted");
          } catch (e) {
            toast.error("Couldn't delete the payment", { description: e instanceof Error ? e.message : undefined });
          }
        }}
      />
      <DeleteProjectDialog project={p} open={deleteOpen} onOpenChange={setDeleteOpen} onDeleted={() => router.push("/projects")} />
    </>
  );
}
