import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Payment,
  PaymentInput,
  Project,
  ProjectInput,
  ProjectRecord,
  TimelineEntry,
} from "../types";
import type { NewTimelineEntry, Repository } from "./repository";

type Row = Record<string, unknown>;

/** Postgres numerics can arrive as strings; normalise to numbers. */
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

function toProject(r: Row): Project {
  const { payments: _p, project_timeline: _t, user_id: _u, ...rest } = r;
  void _p;
  void _t;
  void _u;
  return {
    ...(rest as unknown as Project),
    total_project_amount: num(r.total_project_amount),
    my_earnings: num(r.my_earnings),
    additional_expenses: num(r.additional_expenses),
  };
}

function toPayment(r: Row): Payment {
  const { user_id: _u, ...rest } = r;
  void _u;
  return { ...(rest as unknown as Payment), amount: num(r.amount) };
}

function toTimeline(r: Row): TimelineEntry {
  const { user_id: _u, ...rest } = r;
  void _u;
  return rest as unknown as TimelineEntry;
}

function check<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    // Table missing → the schema hasn't been applied to this Supabase project yet.
    if (res.error.code === "PGRST205" || res.error.code === "42P01")
      throw new Error(
        "Database tables not found. Run supabase/schema.sql in the Supabase SQL Editor, then reload.",
      );
    throw new Error(res.error.message);
  }
  return res.data as T;
}

export class SupabaseRepository implements Repository {
  constructor(private db: SupabaseClient) {}

  async loadAll(): Promise<ProjectRecord[]> {
    const rows = check(
      await this.db
        .from("projects")
        .select("*, payments(*), project_timeline(*)")
        .order("created_at", { ascending: false }),
    ) as Row[];
    return rows.map((r) => ({
      ...toProject(r),
      payments: ((r.payments as Row[]) ?? []).map(toPayment),
      timeline: ((r.project_timeline as Row[]) ?? []).map(toTimeline),
    }));
  }

  async insertProject(input: ProjectInput) {
    return toProject(check(await this.db.from("projects").insert(input).select().single()));
  }

  async updateProject(id: string, patch: Partial<ProjectInput>) {
    return toProject(check(await this.db.from("projects").update(patch).eq("id", id).select().single()));
  }

  async deleteProject(id: string) {
    check(await this.db.from("projects").delete().eq("id", id));
  }

  async insertPayment(projectId: string, input: PaymentInput) {
    return toPayment(
      check(await this.db.from("payments").insert({ ...input, project_id: projectId }).select().single()),
    );
  }

  async updatePayment(id: string, input: PaymentInput) {
    return toPayment(check(await this.db.from("payments").update(input).eq("id", id).select().single()));
  }

  async deletePayment(id: string) {
    check(await this.db.from("payments").delete().eq("id", id));
  }

  async insertTimeline(projectId: string, entry: NewTimelineEntry) {
    return toTimeline(
      check(
        await this.db
          .from("project_timeline")
          .insert({ ...entry, project_id: projectId })
          .select()
          .single(),
      ),
    );
  }

  async updateTimelineForPayment(paymentId: string, patch: Partial<NewTimelineEntry>) {
    check(await this.db.from("project_timeline").update(patch).eq("payment_id", paymentId));
  }

  async deleteTimeline(id: string) {
    check(await this.db.from("project_timeline").delete().eq("id", id));
  }
}
