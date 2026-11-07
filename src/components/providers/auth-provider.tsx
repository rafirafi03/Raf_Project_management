"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { LoginScreen } from "@/components/auth/login-screen";
import { SetupRequired } from "@/components/auth/setup-required";
import { FullPageLoader } from "@/components/common/full-page-loader";

interface AuthState {
  user: User;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Everything sits behind a Supabase sign-in. Without the env vars, show setup steps. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupRequired />;
  return <SupabaseAuth>{children}</SupabaseAuth>;
}

function SupabaseAuth({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
  }, []);

  if (!ready) return <FullPageLoader />;
  if (!user) return <LoginScreen />;

  return <AuthContext.Provider value={{ user, signOut }}>{children}</AuthContext.Provider>;
}
