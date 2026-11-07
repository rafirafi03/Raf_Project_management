"use client";

import { useState } from "react";
import { Loader2, Mail, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabase } from "@/lib/supabase/client";

/** Single-user sign-in. Create your user once in Supabase → Authentication → Users. */
export function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");
    setBusy(true);
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setError(error.message);
  }

  async function magicLink() {
    setError(null);
    if (!email.includes("@")) return setError("Enter your email first.");
    setBusy(true);
    const { error } = await getSupabase().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Wallet className="size-5" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">Earnings Tracker</h1>
          <p className="text-sm text-muted-foreground">Sign in to your personal workspace</p>
        </div>

        <form onSubmit={signIn} className="surface-card space-y-4 p-6">
          {sent ? (
            <div className="space-y-2 py-4 text-center">
              <Mail className="mx-auto size-6 text-muted-foreground" />
              <p className="text-sm font-medium">Check your inbox</p>
              <p className="text-sm text-muted-foreground">We sent a sign-in link to {email}.</p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error && <p className="text-sm text-overdue-ink">{error}</p>}
              <Button type="submit" className="h-9 w-full" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />} Sign in
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={magicLink} disabled={busy}>
                Email me a sign-in link instead
              </Button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
