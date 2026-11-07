export type ProjectStatus =
  | "not_started"
  | "in_progress"
  | "on_hold"
  | "completed"
  | "cancelled";

export type PaymentMethod = "upi" | "bank_transfer" | "cash" | "razorpay" | "other";

export type ActivityType =
  | "created"
  | "started"
  | "payment"
  | "status_changed"
  | "completed"
  | "update";

/** Derived, never stored. */
export type PaymentStatus = "paid" | "partial" | "unpaid" | "overdue" | "closed" | "not_set";

/** ISO date string, `yyyy-MM-dd`. */
export type ISODate = string;

export interface Project {
  id: string;
  project_name: string;
  description: string | null;
  website_url: string | null;
  github_url: string | null;
  location: string | null;
  client_name: string | null;
  client_company: string | null;
  client_phone: string | null;
  client_email: string | null;
  project_source: string | null;
  total_project_amount: number;
  my_earnings: number;
  additional_expenses: number;
  due_date: ISODate | null;
  start_date: ISODate | null;
  expected_delivery_date: ISODate | null;
  completion_date: ISODate | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  project_id: string;
  amount: number;
  payment_date: ISODate;
  payment_method: PaymentMethod;
  transaction_reference: string | null;
  notes: string | null;
  created_at: string;
}

export interface TimelineEntry {
  id: string;
  project_id: string;
  /** Set for automatic "payment" entries so they follow edits/deletes of the payment. */
  payment_id: string | null;
  title: string;
  description: string | null;
  activity_type: ActivityType;
  activity_date: ISODate;
  created_at: string;
}

/** A project with everything that belongs to it. */
export interface ProjectRecord extends Project {
  payments: Payment[];
  timeline: TimelineEntry[];
}

export type ProjectInput = Omit<Project, "id" | "created_at" | "updated_at">;
export type PaymentInput = Omit<Payment, "id" | "project_id" | "created_at">;
export type TimelineInput = Pick<TimelineEntry, "title" | "description" | "activity_date">;
