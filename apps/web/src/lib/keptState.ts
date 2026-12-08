import { useCallback, useSyncExternalStore } from 'react';

/*
 * useState that outlives the screen: values live in memory for the whole app session, so a
 * draft or an in-flight analysis survives switching tabs, and a result that lands while the
 * screen is away is there when you come back.
 */
const values = new Map<string, unknown>();
const listeners = new Map<string, Set<() => void>>();

export function useKeptState<T>(
  key: string,
  initial: T,
): [T, (next: T | ((prev: T) => T)) => void] {
  const subscribe = useCallback(
    (cb: () => void) => {
      const set = listeners.get(key) ?? new Set();
      set.add(cb);
      listeners.set(key, set);
      return () => set.delete(cb);
    },
    [key],
  );
  const value = useSyncExternalStore(subscribe, () =>
    values.has(key) ? (values.get(key) as T) : initial,
  );
  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = values.has(key) ? (values.get(key) as T) : initial;
      values.set(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next);
      listeners.get(key)?.forEach((cb) => cb());
    },
    // `initial` is only the fallback before the first write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, update];
}
