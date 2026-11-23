"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

const failureSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
export class TaskClientError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

export async function taskFetch<T>(url: string, schema: z.ZodType<T>, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(abort, 10000);
  try {
    const response = await fetch(url, {
      ...init, credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json", ...init.headers },
      signal: controller.signal,
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      const parsed = failureSchema.safeParse(body);
      if (!parsed.success) throw new TaskClientError("INVALID_RESPONSE", "Respons error server tidak sesuai kontrak.");
      throw new TaskClientError(parsed.data.error.code, parsed.data.error.message);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new TaskClientError("INVALID_RESPONSE", "Respons server tidak sesuai kontrak. Data tidak ditampilkan.");
    return parsed.data;
  } catch (error) {
    if (error instanceof TaskClientError) throw error;
    throw new TaskClientError("CONNECTION_FAILED", "Koneksi gagal atau melewati 10 detik. Muat ulang status sebelum mengulangi tindakan; permintaan mungkin sudah diterima server.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

export function useTaskResource<T>(url: string, schema: z.ZodType<T>, poll?: (data: T) => boolean) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<TaskClientError | null>(null);
  const [loading, setLoading] = useState(true);
  const controller = useRef<AbortController | null>(null);
  const load = useCallback(() => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    return taskFetch(url, schema, {}, current.signal).then((value) => {
      if (!current.signal.aborted) { setData(value); setError(null); }
    }).catch((failure: unknown) => {
      if (!current.signal.aborted) {
        setData(null);
        setError(failure instanceof TaskClientError ? failure : new TaskClientError("REQUEST_FAILED", "Data tidak dapat dimuat."));
      }
    }).finally(() => {
      if (!current.signal.aborted) setLoading(false);
    });
  }, [url, schema]);
  const reload = useCallback(async () => { setLoading(true); await load(); }, [load]);
  useEffect(() => { void load(); return () => controller.current?.abort(); }, [load]);
  useEffect(() => {
    if (!data || !poll?.(data) || error) return;
    const timer = setTimeout(() => { void reload(); }, 1000);
    return () => clearTimeout(timer);
  }, [data, error, poll, reload]);
  return { data, error, loading, reload };
}
