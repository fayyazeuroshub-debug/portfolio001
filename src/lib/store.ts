'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Tiny persistent store: one localStorage key per collection, shared across
 * components via useSyncExternalStore. Server render uses the seed value.
 */

const PREFIX = 'mf-ops-v1:';
const cache = new Map<string, unknown>();
const listeners = new Map<string, Set<() => void>>();

function read<T>(key: string, seed: T): T {
  if (cache.has(key)) return cache.get(key) as T;
  let value = seed;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw) value = JSON.parse(raw) as T;
  } catch {
    /* storage unavailable or corrupted: fall back to seed */
  }
  cache.set(key, value);
  return value;
}

function write<T>(key: string, value: T) {
  cache.set(key, value);
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* quota / private mode: keep in memory */
  }
  listeners.get(key)?.forEach((l) => l());
}

export function usePersisted<T>(key: string, seed: T) {
  const subscribe = useCallback(
    (cb: () => void) => {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key)!.add(cb);
      return () => listeners.get(key)!.delete(cb);
    },
    [key],
  );
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, seed),
    () => seed,
  );
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, seed);
      write(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next);
    },
    // seed is stable module data
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set] as const;
}

export function resetAll(keys: string[]) {
  keys.forEach((k) => {
    cache.delete(k);
    try {
      window.localStorage.removeItem(PREFIX + k);
    } catch {}
    listeners.get(k)?.forEach((l) => l());
  });
}

export const uid = () => Math.random().toString(36).slice(2, 9);

export const STORE_KEYS = ['proposals', 'invites', 'clients', 'profiles', 'tasks', 'followups', 'workflow', 'career', 'messages'];
