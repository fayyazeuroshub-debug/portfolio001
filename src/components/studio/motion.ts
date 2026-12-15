'use client';

import { useEffect, useRef, useState } from 'react';

/** Small motion helpers for the desk. No dependencies; everything is instant with reduced motion. */

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Ease a number toward a target over `ms` (ease-in-out). */
export function useTween(target: number, ms = 420) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    if (prefersReduced()) {
      cur.current = target;
      setV(target);
      return;
    }
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / ms));
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cur.current = from + (target - from) * e;
      setV(cur.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/**
 * Follow a moving target smoothly (critically damped feel). `rate` is the share of the gap closed
 * per 60 fps frame. Stops scheduling frames once it has settled.
 */
export function useDamped(target: number, rate = 0.14) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  const goal = useRef(target);
  const raf = useRef(0);
  useEffect(() => {
    goal.current = target;
    if (rate >= 1 || !Number.isFinite(target) || prefersReduced()) {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      cur.current = target;
      setV(target);
      return;
    }
    if (raf.current) return;
    let last = performance.now();
    const step = (t: number) => {
      // rAF timestamps can be a hair older than `last`; never step backwards.
      const dt = Math.max(0, Math.min(64, t - last)) / 16.67;
      last = t;
      const gap = goal.current - cur.current;
      if (Math.abs(gap) < 0.0005 * Math.max(1, Math.abs(goal.current))) {
        cur.current = goal.current;
        setV(cur.current);
        raf.current = 0;
        return;
      }
      cur.current += gap * (1 - Math.pow(1 - rate, dt));
      setV(cur.current);
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [target, rate]);
  useEffect(() => () => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
  }, []);
  return v;
}

/** 0 → 1 once over `ms` after `start` becomes true (1 at once with reduced motion). */
export function useOnce(start: boolean, ms = 1600) {
  const [v, setV] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    if (!start || cur.current >= 1) return;
    if (prefersReduced()) {
      cur.current = 1;
      setV(1);
      return;
    }
    const t0 = performance.now() - cur.current * ms;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / ms));
      cur.current = k;
      setV(k);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [start, ms]);
  return v;
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOut = (k: number) => 1 - Math.pow(1 - clamp01(k), 3);
