import { PAYMENT_METHOD_LABEL, PROJECT_STATUS_LABEL } from "../constants";
import { todayISO } from "../format";
import type {
  PaymentInput,
  Project,
  ProjectInput,
  ProjectRecord,
  ProjectStatus,
  TimelineInput,
} from "../types";
import type { NewTimelineEntry, Repository } from "./repository";

function paymentTimelineEntry(paymentId: string, input: PaymentInput): NewTimelineEntry {
  const parts = [PAYMENT_METHOD_LABEL[input.payment_method]];
  if (input.transaction_reference) parts.push(`Ref ${input.transaction_reference}`);
  if (input.notes) parts.push(input.notes);
  return {
    payment_id: paymentId,
    title: "Payment Received",
    description: parts.join(" · "),
    activity_type: "payment",
    activity_date: input.payment_date,
  };
}

/**
 * Fill dates a status implies, so analytics stay correct without extra typing:
 * starting work sets the start date, completing sets the completion date.
 */
export function applyStatusDefaults<T extends Partial<ProjectInput>>(input: T, status: ProjectStatus): T {
  const today = todayISO();
  const next = { ...input };
  if ((status === "in_progress" || status === "completed") && !next.start_date) next.start_date = today;
  if (status === "completed" && !next.completion_date) next.completion_date = today;
  return next;
}

/** Timeline entries for moving a project from `from` to `to`. */
function statusEntries(
  from: ProjectStatus | null,
  to: ProjectStatus,
  project: Pick<Project, "start_date" | "completion_date">,
  alreadyStarted: boolean,
): NewTimelineEntry[] {
  const today = todayISO();
  const entries: NewTimelineEntry[] = [];
  const base = { payment_id: null };
  const fromText = from ? `Status changed from ${PROJECT_STATUS_LABEL[from]}.` : null;

  if (to === "in_progress" && !alreadyStarted) {
    entries.push({
      ...base,
      title: "Project Started",
      description: fromText,
      activity_type: "started",
      activity_date: project.start_date ?? today,
    });
  } else if (to === "completed") {
    if (!alreadyStarted && project.start_date) {
      entries.push({
        ...base,
        title: "Project Started",
        description: null,
        activity_type: "started",
        activity_date: project.start_date,
      });
    }
    entries.push({
      ...base,
      title: "Project Completed",
      description: fromText,
      activity_type: "completed",
      activity_date: project.completion_date ?? today,
    });
  } else if (from !== null) {
    entries.push({
      ...base,
      title: `Status changed to ${PROJECT_STATUS_LABEL[to]}`,
      description: `Previously ${PROJECT_STATUS_LABEL[from]}.`,
      activity_type: "status_changed",
      activity_date: today,
    });
  }
  return entries;
}

export async function createProject(
  repo: Repository,
  input: ProjectInput,
  initialPayments: PaymentInput[] = [],
): Promise<Project> {
  const data = applyStatusDefaults(input, input.status);
  const project = await repo.insertProject(data);

  await repo.insertTimeline(project.id, {
    payment_id: null,
    title: "Project Created",
    description: project.client_name ? `Added project for ${project.client_name}.` : null,
    activity_type: "created",
    activity_date: todayISO(),
  });
  for (const e of statusEntries(null, project.status, project, false)) {
    await repo.insertTimeline(project.id, e);
  }
  for (const pay of initialPayments) {
    const payment = await repo.insertPayment(project.id, pay);
    await repo.insertTimeline(project.id, paymentTimelineEntry(payment.id, pay));
  }
  return project;
}

export async function updateProject(
  repo: Repository,
  before: ProjectRecord,
  input: ProjectInput,
): Promise<Project> {
  const statusChanged = before.status !== input.status;
  const data = statusChanged ? applyStatusDefaults(input, input.status) : input;
  const project = await repo.updateProject(before.id, data);
  if (statusChanged) {
    const started = before.timeline.some((t) => t.activity_type === "started");
    for (const e of statusEntries(before.status, project.status, project, started)) {
      await repo.insertTimeline(project.id, e);
    }
  }
  return project;
}

export async function changeStatus(repo: Repository, before: ProjectRecord, status: ProjectStatus) {
  if (before.status === status) return;
  const patch = applyStatusDefaults(
    { status, start_date: before.start_date, completion_date: before.completion_date },
    status,
  );
  const project = await repo.updateProject(before.id, patch);
  const started = before.timeline.some((t) => t.activity_type === "started");
  for (const e of statusEntries(before.status, status, project, started)) {
    await repo.insertTimeline(project.id, e);
  }
}

export async function addPayment(repo: Repository, projectId: string, input: PaymentInput) {
  const payment = await repo.insertPayment(projectId, input);
  await repo.insertTimeline(projectId, paymentTimelineEntry(payment.id, input));
  return payment;
}

export async function editPayment(repo: Repository, paymentId: string, input: PaymentInput) {
  const payment = await repo.updatePayment(paymentId, input);
  const { title, description, activity_date } = paymentTimelineEntry(paymentId, input);
  await repo.updateTimelineForPayment(paymentId, { title, description, activity_date });
  return payment;
}

/** The linked timeline entry is removed with it (FK cascade). */
export async function removePayment(repo: Repository, paymentId: string) {
  await repo.deletePayment(paymentId);
}

export async function addTimelineUpdate(repo: Repository, projectId: string, input: TimelineInput) {
  return repo.insertTimeline(projectId, {
    payment_id: null,
    title: input.title,
    description: input.description,
    activity_type: "update",
    activity_date: input.activity_date,
  });
}
