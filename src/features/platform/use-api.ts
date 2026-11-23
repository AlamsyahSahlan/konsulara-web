"use client";

import { useCallback, useEffect, useState } from "react";

import { api, errorText } from "@/features/platform/api-client";

type State<T> = { path: string | null; data: T | null; error: string | null };

// Memuat data dari API dan memuat ulang bila path berubah, reload() dipanggil, atau pollMs terlampaui.
// Pembaruan state hanya terjadi di callback hasil fetch, sehingga aman dipakai di dalam efek.
export function useApi<T>(path: string | null, pollMs?: number) {
  const [state, setState] = useState<State<T>>({ path: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let active = true;
    api<T>(path)
      .then((data) => { if (active) setState({ path, data, error: null }); })
      .catch((failure) => { if (active) setState((previous) => ({ path, data: previous.path === path ? previous.data : null, error: errorText(failure) })); });
    return () => { active = false; };
  }, [path, version]);

  useEffect(() => {
    if (!pollMs) return;
    const timer = window.setInterval(() => setVersion((value) => value + 1), pollMs);
    return () => window.clearInterval(timer);
  }, [pollMs]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const setData = useCallback((data: T) => setState({ path, data, error: null }), [path]);
  const current = state.path === path ? state : { path, data: null, error: null };

  return { data: current.data, error: current.error, reload, setData };
}
