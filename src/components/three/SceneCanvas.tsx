'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Stage } from './engine';

type Builder = (stage: Stage) => (() => void) | void;

/** Mounts a vanilla three.js stage into a div. three.js and the scene builder are
 *  loaded lazily (separate chunk), and only when the scene nears the viewport. */
export function SceneCanvas({
  load,
  className,
  background,
  exposure,
  fallback,
  label,
  demand,
}: {
  load: () => Promise<Builder>;
  className?: string;
  background?: string | null;
  exposure?: number;
  fallback?: ReactNode;
  label: string;
  /** Render only when something changes (no idle animation). */
  demand?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'nogl'>('loading');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let stage: Stage | null = null;
    let cleanup: (() => void) | void;

    const start = async () => {
      try {
        const [engine, build] = await Promise.all([import('./engine'), load()]);
        if (cancelled) return;
        if (!engine.webglAvailable()) return setState('nogl');
        stage = engine.createStage(el, { background, exposure, demand });
        cleanup = build(stage);
        setState('ready');
      } catch (err) {
        console.error(err);
        if (!cancelled) setState('nogl');
      }
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(el);

    return () => {
      cancelled = true;
      io.disconnect();
      cleanup?.();
      stage?.dispose();
    };
    // load is intentionally run once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={className} role="img" aria-label={label}>
      <div ref={ref} className="absolute inset-0" />
      {state === 'loading' && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="eyebrow animate-pulse opacity-60 motion-reduce:animate-none">Rendering scene…</span>
        </div>
      )}
      {state === 'nogl' &&
        (fallback ?? (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm opacity-70">
            3D view unavailable on this device: WebGL is turned off or unsupported. All content remains available.
          </div>
        ))}
    </div>
  );
}
