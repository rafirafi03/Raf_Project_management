import type { ActivityType, PaymentMethod, PaymentStatus, ProjectStatus } from "./types";

export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export const PROJECT_STATUS_LABEL = Object.fromEntries(
  PROJECT_STATUSES.map((s) => [s.value, s.label]),
) as Record<ProjectStatus, string>;

export const PAYMENT_STATUSES: { value: PaymentStatus; label: string }[] = [
  { value: "paid", label: "Paid" },
  { value: "partial", label: "Partially Paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "closed", label: "Closed" },
  { value: "not_set", label: "No Amount" },
];

export const PAYMENT_STATUS_LABEL = Object.fromEntries(
  PAYMENT_STATUSES.map((s) => [s.value, s.label]),
) as Record<PaymentStatus, string>;

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cash", label: "Cash" },
  { value: "razorpay", label: "Razorpay" },
  { value: "other", label: "Other" },
];

export const PAYMENT_METHOD_LABEL = Object.fromEntries(
  PAYMENT_METHODS.map((m) => [m.value, m.label]),
) as Record<PaymentMethod, string>;

export const PROJECT_SOURCES = [
  "Referral",
  "Friend / Personal Connection",
  "Instagram",
  "LinkedIn",
  "Facebook",
  "WhatsApp",
  "Website / Portfolio",
  "Previous Client",
  "Freelance Platform",
  "Direct Contact",
] as const;

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  created: "Created",
  started: "Started",
  payment: "Payment",
  status_changed: "Status",
  completed: "Completed",
  update: "Update",
};

/** Statuses that count as "active" work on the dashboard. */
export const ACTIVE_STATUSES: ProjectStatus[] = ["in_progress", "on_hold", "not_started"];

/**
 * Chart series colours (validated categorical slots 1-3, light surface).
 * Colour follows the metric everywhere it appears.
 */
export const SERIES = {
  revenue: "#2a78d6",
  projectValue: "#eb6834",
  earnings: "#1baf7a",
} as const;

export const YEAR_SERIES = ["#2a78d6", "#eb6834", "#1baf7a"] as const;
