# Earnings Tracker

A personal, project-centric tracker for client work. Add a project once with its client,
source, amounts and payments. The dashboard, charts, insights and reports are all
calculated from that data.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui (Base UI) · Lucide · Recharts · Supabase

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

All data is stored in Supabase. The app needs the setup below before it can be used.

## Set up Supabase

1. Create a Supabase project.
2. Open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql) and run it. This creates
   `projects`, `payments` and `project_timeline` with Row Level Security.
3. Under **Authentication → Users**, add your user (email + password). Disable public
   sign-ups in **Authentication → Sign In / Providers**, since this is a single-user app.
4. Copy `.env.example` to `.env.local` and fill in:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>
   ```
5. Restart `npm run dev` and sign in with that user.

Settings (currency, date format, profile) are saved to your Supabase user profile, so they
follow you across devices.

## Calculation rules

All money maths lives in [`src/lib/finance.ts`](src/lib/finance.ts). Pages never sum numbers themselves.

| Figure | Rule |
| --- | --- |
| Total received | Sum of payment records. Each installment is its own row, so nothing is double-counted. |
| Pending | `My earnings − received` per project, never below 0 |
| Payment status | Paid · Partially paid · Unpaid · **Overdue** (pending after the due date) · Closed (cancelled) |
| Monthly revenue | Payments by **payment date** |
| Monthly project value / earnings | Projects by **agreement date** = start date, or the date added if there's no start date |
| Monthly pending | Outstanding on projects agreed in the selected period |
| Cancelled projects | Their payments still count as revenue (real cash), but they add nothing to value, earnings or pending |
| Net earnings | `My earnings − additional expenses` (used for "most profitable source") |

Creating a project never counts as revenue. Only payments do.

## Automatic timeline

The service layer ([`src/lib/data/service.ts`](src/lib/data/service.ts)) writes timeline entries for:
project created, started (moved to In Progress), payment received, status changed and
completed. Payment entries are linked by `payment_id`, so editing or deleting a payment
updates or removes its timeline entry. Moving a project to Completed fills in the
completion date if it's empty.

## Structure

```
src/
  app/                    routes: / · /projects · /projects/new · /projects/[id] · /projects/[id]/edit · /reports · /settings
  components/
    dashboard/            stat tiles, period filter, Recharts charts
    projects/             project form, table, detail page, payment & timeline dialogs
    reports/              six generated reports with CSV export
    providers/            auth gate, settings, data store
  lib/
    finance.ts            every calculation
    periods.ts            This Month / Last 3 Months / … / Custom range
    data/                 repository interface + Supabase implementation + service layer
supabase/schema.sql       tables, constraints, RLS policies
```
