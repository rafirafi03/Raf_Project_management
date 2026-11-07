"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  formatDate,
  formatMoney,
  formatMoneyCompact,
  type CurrencyCode,
  type DateFormat,
} from "@/lib/format";
import { getSupabase } from "@/lib/supabase/client";
import { useAuth } from "./auth-provider";

export interface Profile {
  name: string;
  email: string;
  phone: string;
  business: string;
  location: string;
}

export interface Settings {
  currency: CurrencyCode;
  dateFormat: DateFormat;
  profile: Profile;
}

const DEFAULTS: Settings = {
  currency: "INR",
  dateFormat: "dd MMM yyyy",
  profile: { name: "", email: "", phone: "", business: "", location: "" },
};

const KEY = "earnings-tracker:settings:v1";

interface SettingsState {
  settings: Settings;
  saveSettings: (next: Settings) => Promise<void>;
  money: (n: number) => string;
  moneyCompact: (n: number) => string;
  date: (iso: string | null | undefined) => string;
}

const SettingsContext = createContext<SettingsState | null>(null);

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}

function merge(base: Settings, patch: Partial<Settings> | undefined | null): Settings {
  if (!patch) return base;
  return { ...base, ...patch, profile: { ...base.profile, ...(patch.profile ?? {}) } };
}

/** Settings are saved to the Supabase user profile (and cached in the browser). */
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);

  useEffect(() => {
    let next = DEFAULTS;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) next = merge(next, JSON.parse(raw));
    } catch {
      /* ignore unavailable storage */
    }
    if (user?.user_metadata?.settings) next = merge(next, user.user_metadata.settings);
    if (user?.email && !next.profile.email) next = merge(next, { profile: { ...next.profile, email: user.email } });
    // Hydrate from browser storage / user profile after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettings(next);
  }, [user]);

  const saveSettings = useCallback(
    async (next: Settings) => {
      setSettings(next);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      const { error } = await getSupabase().auth.updateUser({ data: { settings: next } });
      if (error) throw new Error(error.message);
    },
    [],
  );

  const value = useMemo<SettingsState>(
    () => ({
      settings,
      saveSettings,
      money: (n) => formatMoney(n, settings.currency),
      moneyCompact: (n) => formatMoneyCompact(n, settings.currency),
      date: (iso) => formatDate(iso, settings.dateFormat),
    }),
    [settings, saveSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
