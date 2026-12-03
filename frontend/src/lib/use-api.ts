"use client";

import { useCallback, useEffect, useState } from "react";

type State<T> = { key?: string; data?: T; error: string | null };

/**
 * Loads data on mount, when deps change, or when reload() is called. Previous data stays
 * visible while the next load runs. With Cache Components, hidden routes keep their state
 * and their Effects re-run when shown again, so data refreshes when the user comes back.
 * deps must be JSON-serialisable (ids, strings, numbers).
 */
export function useApi<T>(load: (() => Promise<T>) | null, deps: unknown[] = []) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<State<T>>({ error: null });
  const key = JSON.stringify([tick, ...deps]);

  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    load()
      .then((data) => !cancelled && setState({ key, data, error: null }))
      .catch((e: Error) => !cancelled && setState((s) => ({ key, data: s.data, error: e.message })));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback(
    (next: T | undefined | ((prev: T | undefined) => T | undefined)) =>
      setState((s) => ({ ...s, data: typeof next === "function" ? (next as (p: T | undefined) => T | undefined)(s.data) : next })),
    [],
  );

  return { data: state.data, error: state.error, loading: load !== null && state.key !== key, reload, setData };
}
