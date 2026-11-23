"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import { AGENTS, type AgentId } from "@/features/agents/definitions";
import {
  createSeedSimulation,
  currentTaskFor,
  deriveAgentStatus,
  getStartBlockReason,
  simulationReducer,
  summarizeOffice,
  type OfficeSummary,
} from "@/features/office/simulation";
import type { AgentStatus, OfficeTask, SimulationState } from "@/features/office/types";

const TICK_INTERVAL_MS = 1000;

export type OfficeSimulationContextValue = {
  state: SimulationState;
  summary: OfficeSummary;
  statuses: Record<AgentId, AgentStatus>;
  currentTasks: Record<AgentId, OfficeTask | undefined>;
  // Mengembalikan alasan bila tugas tidak bisa dimulai, atau null bila berhasil dimulai.
  startTask: (templateId: string) => string | null;
  setPaused: (paused: boolean) => void;
};

const OfficeSimulationContext = createContext<OfficeSimulationContextValue | null>(null);

export function OfficeSimulationProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(simulationReducer, undefined, createSeedSimulation);

  useEffect(() => {
    const timer = window.setInterval(() => {
      dispatch({ type: "tick", dtSec: TICK_INTERVAL_MS / 1000 });
    }, TICK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const statuses = useMemo(() => {
    const result = {} as Record<AgentId, AgentStatus>;
    for (const agent of AGENTS) {
      result[agent.id] = deriveAgentStatus(state.tasks, agent.id);
    }
    return result;
  }, [state.tasks]);

  const currentTasks = useMemo(() => {
    const result = {} as Record<AgentId, OfficeTask | undefined>;
    for (const agent of AGENTS) {
      result[agent.id] = currentTaskFor(state.tasks, agent.id);
    }
    return result;
  }, [state.tasks]);

  const summary = useMemo(() => summarizeOffice(state.tasks), [state.tasks]);

  const startTask = useCallback(
    (templateId: string) => {
      const reason = getStartBlockReason(state, templateId);
      if (reason) {
        return reason;
      }
      dispatch({ type: "start", templateId });
      return null;
    },
    [state],
  );

  const setPaused = useCallback((paused: boolean) => {
    dispatch({ type: "setPaused", paused });
  }, []);

  const value = useMemo<OfficeSimulationContextValue>(
    () => ({ state, summary, statuses, currentTasks, startTask, setPaused }),
    [state, summary, statuses, currentTasks, startTask, setPaused],
  );

  return (
    <OfficeSimulationContext.Provider value={value}>{children}</OfficeSimulationContext.Provider>
  );
}

export function useOfficeSimulation(): OfficeSimulationContextValue {
  const context = useContext(OfficeSimulationContext);
  if (!context) {
    throw new Error("useOfficeSimulation harus dipakai di dalam OfficeSimulationProvider.");
  }
  return context;
}
