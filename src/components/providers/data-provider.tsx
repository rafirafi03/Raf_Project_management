"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Repository } from "@/lib/data/repository";
import * as service from "@/lib/data/service";
import { SupabaseRepository } from "@/lib/data/supabase-repository";
import { withFinancials, type ProjectView } from "@/lib/finance";
import { getSupabase } from "@/lib/supabase/client";
import type {
  PaymentInput,
  ProjectInput,
  ProjectRecord,
  ProjectStatus,
  TimelineInput,
} from "@/lib/types";

type Status = "loading" | "ready" | "error";

interface DataState {
  status: Status;
  error: string | null;
  /** Every project with payments, timeline and derived financials. */
  projects: ProjectView[];
  getProject: (id: string) => ProjectView | undefined;
  reload: () => Promise<void>;
  actions: {
    createProject: (input: ProjectInput, payments?: PaymentInput[]) => Promise<string>;
    updateProject: (before: ProjectRecord, input: ProjectInput) => Promise<void>;
    deleteProject: (id: string) => Promise<void>;
    changeStatus: (before: ProjectRecord, status: ProjectStatus) => Promise<void>;
    addPayment: (projectId: string, input: PaymentInput) => Promise<void>;
    editPayment: (paymentId: string, input: PaymentInput) => Promise<void>;
    removePayment: (paymentId: string) => Promise<void>;
    addTimelineUpdate: (projectId: string, input: TimelineInput) => Promise<void>;
    removeTimelineEntry: (id: string) => Promise<void>;
  };
}

const DataContext = createContext<DataState | null>(null);

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}

const sortNewest = (a: ProjectRecord, b: ProjectRecord) => b.created_at.localeCompare(a.created_at);

/** Browser storage key used by the old demo/local mode. */
const LEGACY_LOCAL_KEY = "earnings-tracker:db:v1";

/**
 * Loads the whole portfolio from Supabase once (a personal dataset is small) and
 * recomputes every derived number in memory, so all pages stay consistent after any change.
 */
export function DataProvider({ children }: { children: React.ReactNode }) {
  const repo = useMemo<Repository>(() => new SupabaseRepository(getSupabase()), []);
  const [records, setRecords] = useState<ProjectRecord[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const data = await repo.loadAll();
      setRecords(data.sort(sortNewest));
      setError(null);
      setStatus("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your projects.");
      setStatus("error");
    }
  }, [repo]);

  useEffect(() => {
    // Remove any demo data left in this browser by the old local mode.
    try {
      localStorage.removeItem(LEGACY_LOCAL_KEY);
    } catch {
      /* storage unavailable */
    }
    // Initial client-side load from Supabase.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const projects = useMemo(() => withFinancials(records), [records]);

  const actions = useMemo<DataState["actions"]>(() => {
    const run = async <T,>(fn: () => Promise<T>) => {
      const result = await fn();
      await reload();
      return result;
    };
    return {
      createProject: (input, payments) =>
        run(async () => (await service.createProject(repo, input, payments)).id),
      updateProject: (before, input) => run(() => service.updateProject(repo, before, input).then(() => {})),
      deleteProject: (id) => run(() => repo.deleteProject(id)),
      changeStatus: (before, s) => run(() => service.changeStatus(repo, before, s)),
      addPayment: (projectId, input) => run(() => service.addPayment(repo, projectId, input).then(() => {})),
      editPayment: (id, input) => run(() => service.editPayment(repo, id, input).then(() => {})),
      removePayment: (id) => run(() => service.removePayment(repo, id)),
      addTimelineUpdate: (projectId, input) =>
        run(() => service.addTimelineUpdate(repo, projectId, input).then(() => {})),
      removeTimelineEntry: (id) => run(() => repo.deleteTimeline(id)),
    };
  }, [repo, reload]);

  const value = useMemo<DataState>(
    () => ({
      status,
      error,
      projects,
      getProject: (id) => projects.find((p) => p.id === id),
      reload,
      actions,
    }),
    [status, error, projects, reload, actions],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
