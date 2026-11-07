import { DatabaseZap } from "lucide-react";

/** Shown when the Supabase environment variables are missing. */
export function SetupRequired() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-surface px-4">
      <div className="surface-card w-full max-w-md p-6">
        <span className="mb-4 flex size-10 items-center justify-center rounded-xl bg-muted">
          <DatabaseZap className="size-5 text-muted-foreground" />
        </span>
        <h1 className="text-lg font-semibold tracking-tight">Connect Supabase</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This app stores everything in Supabase. Add your project keys to get started.
        </p>
        <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            Create <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.local</code> in the project root.
          </li>
          <li>
            Set <code className="rounded bg-muted px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>.
          </li>
          <li>Restart the dev server.</li>
        </ol>
      </div>
    </div>
  );
}
