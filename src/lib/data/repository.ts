import type {
  Payment,
  PaymentInput,
  Project,
  ProjectInput,
  ProjectRecord,
  TimelineEntry,
} from "../types";

export type NewTimelineEntry = Omit<TimelineEntry, "id" | "project_id" | "created_at">;

/**
 * Plain storage operations. Business rules (automatic timeline entries,
 * status side effects) live in `service.ts` so every backend behaves the same.
 */
export interface Repository {
  loadAll(): Promise<ProjectRecord[]>;

  insertProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, patch: Partial<ProjectInput>): Promise<Project>;
  deleteProject(id: string): Promise<void>;

  insertPayment(projectId: string, input: PaymentInput): Promise<Payment>;
  updatePayment(id: string, input: PaymentInput): Promise<Payment>;
  deletePayment(id: string): Promise<void>;

  insertTimeline(projectId: string, entry: NewTimelineEntry): Promise<TimelineEntry>;
  updateTimelineForPayment(paymentId: string, patch: Partial<NewTimelineEntry>): Promise<void>;
  deleteTimeline(id: string): Promise<void>;
}
