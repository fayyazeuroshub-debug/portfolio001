'use client';

import { useRef, useState } from 'react';
import type { FlowNode, FlowNodeType, Workflow } from '@/data/seed';
import { seedWorkflow } from '@/data/seed';
import { uid } from '@/lib/store';
import { useWorkflow } from './state';

const W = 160;
const H = 56;
const TYPE_META: Record<FlowNodeType, { label: string; fill: string; stroke: string; glyph: string }> = {
  trigger: { label: 'Trigger', fill: '#eef1e4', stroke: '#5f7a1e', glyph: '⚡' },
  filter: { label: 'Filter', fill: '#f6efe0', stroke: '#b07e1c', glyph: '⧩' },
  ai: { label: 'AI step', fill: '#f3ece3', stroke: '#8a6446', glyph: '✦' },
  action: { label: 'Action', fill: '#e8eef6', stroke: '#2f6db0', glyph: '▸' },
  delay: { label: 'Delay', fill: '#efefef', stroke: '#6b6357', glyph: '◷' },
};
const PRESETS: { type: FlowNodeType; label: string }[] = [
  { type: 'trigger', label: 'New Upwork invite' },
  { type: 'trigger', label: 'Proposal viewed' },
  { type: 'filter', label: 'Fit score ≥ 70' },
  { type: 'filter', label: 'Budget verified' },
  { type: 'ai', label: 'Draft proposal outline' },
  { type: 'ai', label: 'Summarise job post' },
  { type: 'action', label: 'Log to CRM' },
  { type: 'action', label: 'Notify team on Slack' },
  { type: 'action', label: 'Queue follow-up' },
  { type: 'delay', label: 'Wait 48 h' },
];

type Run = { active: Set<string>; done: Set<string>; failed: Set<string>; edges: Set<string> };

export function WorkflowBuilder() {
  const [wf, setWf] = useWorkflow();
  const svg = useRef<SVGSVGElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const dragOff = useRef({ x: 0, y: 0 });
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [selEdge, setSelEdge] = useState<string | null>(null);
  const [selNode, setSelNode] = useState<string | null>(null);
  const [preset, setPreset] = useState(0);
  const [run, setRun] = useState<Run | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);

  const toSvg = (e: React.PointerEvent) => {
    const pt = svg.current!.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };
  const patch = (fn: (w: Workflow) => Workflow) => setWf((w) => fn(w));

  const onNodeDown = (e: React.PointerEvent, n: FlowNode) => {
    if ((e.target as Element).getAttribute('data-port')) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toSvg(e);
    dragOff.current = { x: p.x - n.x, y: p.y - n.y };
    setDragId(n.id);
    setSelNode(n.id);
    setSelEdge(null);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragId) return;
    const p = toSvg(e);
    const x = Math.max(0, Math.min(1000 - W, p.x - dragOff.current.x));
    const y = Math.max(0, Math.min(320 - H, p.y - dragOff.current.y));
    patch((w) => ({ ...w, nodes: w.nodes.map((n) => (n.id === dragId ? { ...n, x, y } : n)) }));
  };

  const connect = (to: string) => {
    if (!connectFrom || connectFrom === to) return setConnectFrom(null);
    if (!wf.edges.some((e) => e.from === connectFrom && e.to === to)) patch((w) => ({ ...w, edges: [...w.edges, { id: uid(), from: connectFrom, to }] }));
    setConnectFrom(null);
  };

  const addNode = () => {
    const p = PRESETS[preset];
    const n: FlowNode = { id: uid(), type: p.type, label: p.label, x: 40 + ((wf.nodes.length * 47) % 760), y: 20 + ((wf.nodes.length * 61) % 240) };
    patch((w) => ({ ...w, nodes: [...w.nodes, n] }));
  };
  const delSelected = () => {
    if (selEdge) patch((w) => ({ ...w, edges: w.edges.filter((e) => e.id !== selEdge) }));
    if (selNode) patch((w) => ({ nodes: w.nodes.filter((n) => n.id !== selNode), edges: w.edges.filter((e) => e.from !== selNode && e.to !== selNode) }));
    setSelEdge(null);
    setSelNode(null);
  };

  const simulate = async () => {
    if (running) return;
    setRunning(true);
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const r: Run = { active: new Set(), done: new Set(), failed: new Set(), edges: new Set() };
    const lines: string[] = [];
    const push = (s: string) => {
      lines.push(`${new Date().toLocaleTimeString('en-GB')}  ${s}`);
      setLog([...lines]);
    };
    const fit = 55 + Math.floor(Math.random() * 45);
    let frontier = wf.nodes.filter((n) => n.type === 'trigger').map((n) => n.id);
    if (!frontier.length) {
      push('No trigger node: add a Trigger to start the workflow.');
      setRunning(false);
      return;
    }
    push(`Simulated run started · sample job fit score ${fit}`);
    const seen = new Set<string>();
    while (frontier.length) {
      r.active = new Set(frontier);
      setRun({ ...r, active: new Set(r.active) });
      await sleep(750);
      const next: string[] = [];
      for (const id of frontier) {
        seen.add(id);
        const n = wf.nodes.find((x) => x.id === id)!;
        let ok = true;
        if (n.type === 'filter') {
          ok = /fit/i.test(n.label) ? fit >= 70 : Math.random() > 0.15;
          push(`${n.label}: ${ok ? 'passed' : 'stopped this branch'}`);
        } else if (n.type === 'ai') push(`${n.label}: outline generated (template, no external AI call)`);
        else if (n.type === 'delay') push(`${n.label}: fast-forwarded`);
        else push(`${n.label}: done`);
        (ok ? r.done : r.failed).add(id);
        if (ok)
          wf.edges
            .filter((e) => e.from === id)
            .forEach((e) => {
              r.edges.add(e.id);
              if (!seen.has(e.to) && !next.includes(e.to)) next.push(e.to);
            });
      }
      frontier = next;
    }
    r.active = new Set();
    setRun({ ...r });
    push(`Run complete · ${r.done.size} steps succeeded, ${r.failed.size} stopped`);
    setRunning(false);
  };

  const byId = (id: string) => wf.nodes.find((n) => n.id === id);

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-white/60 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-semibold text-ink">Workflow builder</p>
        <select className="field w-auto py-1.5 text-xs" value={preset} onChange={(e) => setPreset(+e.target.value)} aria-label="Node to add">
          {PRESETS.map((p, i) => (
            <option key={i} value={i}>
              {TYPE_META[p.type].label}: {p.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn-sm border border-[var(--line)]" onClick={addNode}>
          + Add node
        </button>
        <button type="button" className="btn-sm border border-[var(--line)] disabled:opacity-30" disabled={!selEdge && !selNode} onClick={delSelected}>
          Delete selected
        </button>
        <button
          type="button"
          className="btn-sm border border-[var(--line)]"
          onClick={() => {
            setWf(seedWorkflow);
            setRun(null);
            setLog([]);
          }}
        >
          Reset
        </button>
        <button type="button" className="btn-sm bg-ink text-paper hover:bg-walnut disabled:opacity-50" onClick={simulate} disabled={running}>
          {running ? 'Running…' : '▶ Run simulation'}
        </button>
      </div>
      <p className="mb-2 text-[11px] text-muted">
        Drag nodes to arrange. Click a node’s right port, then another node’s left port, to connect. Click a line to select it. {connectFrom && <b className="text-gold-deep">Connecting… pick a target input port (Esc to cancel).</b>}
      </p>
      <div className="overflow-x-auto rounded-xl bg-[radial-gradient(circle,rgba(31,27,22,0.12)_1px,transparent_1px)] [background-size:18px_18px] scroll-thin">
        <svg
          ref={svg}
          viewBox="0 0 1000 320"
          className="block h-auto w-full min-w-[720px] touch-none select-none"
          onPointerMove={onMove}
          onPointerUp={() => setDragId(null)}
          onPointerLeave={() => setDragId(null)}
          onPointerDown={() => {
            setSelEdge(null);
            setSelNode(null);
          }}
          onKeyDown={(e) => e.key === 'Escape' && setConnectFrom(null)}
          tabIndex={0}
          role="application"
          aria-label="Workflow canvas"
        >
          {wf.edges.map((e) => {
            const a = byId(e.from);
            const b = byId(e.to);
            if (!a || !b) return null;
            const x1 = a.x + W;
            const y1 = a.y + H / 2;
            const x2 = b.x;
            const y2 = b.y + H / 2;
            const dx = Math.max(40, Math.abs(x2 - x1) / 2);
            const d = `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
            const lit = run?.edges.has(e.id);
            return (
              <g key={e.id}>
                <path d={d} stroke="transparent" strokeWidth="14" fill="none" className="cursor-pointer" onPointerDown={(ev) => { ev.stopPropagation(); setSelEdge(e.id); setSelNode(null); }} />
                <path d={d} fill="none" stroke={selEdge === e.id ? '#a4482a' : lit ? '#b07e1c' : '#8a8172'} strokeWidth={lit || selEdge === e.id ? 2.5 : 1.6} className={lit && running ? 'edge-flow' : ''} pointerEvents="none" />
              </g>
            );
          })}
          {wf.nodes.map((n) => {
            const m = TYPE_META[n.type];
            const state = run?.active.has(n.id) ? 'active' : run?.failed.has(n.id) ? 'failed' : run?.done.has(n.id) ? 'done' : 'idle';
            return (
              <g key={n.id} transform={`translate(${n.x},${n.y})`} onPointerDown={(e) => onNodeDown(e, n)} className="cursor-grab">
                <rect
                  width={W}
                  height={H}
                  rx="12"
                  fill={state === 'active' ? '#fff3d6' : m.fill}
                  stroke={state === 'failed' ? '#a4482a' : selNode === n.id ? '#1f1b16' : m.stroke}
                  strokeWidth={state === 'active' || selNode === n.id ? 2.5 : 1.4}
                />
                <text x="14" y="22" fontSize="10" fill={m.stroke} fontFamily="var(--font-mono)">
                  {m.glyph} {m.label.toUpperCase()}
                </text>
                <text x="14" y="41" fontSize="12.5" fill="#1f1b16" fontWeight="500">
                  {n.label.length > 22 ? n.label.slice(0, 21) + '…' : n.label}
                </text>
                {state === 'done' && <text x={W - 20} y="22" fontSize="12" fill="#5f7a1e">✓</text>}
                {state === 'failed' && <text x={W - 20} y="22" fontSize="12" fill="#a4482a">✕</text>}
                {n.type !== 'trigger' && (
                  <circle
                    data-port="in"
                    cx="0"
                    cy={H / 2}
                    r="7"
                    fill={connectFrom ? '#c2a165' : '#fbf8f2'}
                    stroke="#6b6357"
                    className="cursor-crosshair"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      connect(n.id);
                    }}
                  />
                )}
                <circle
                  data-port="out"
                  cx={W}
                  cy={H / 2}
                  r="7"
                  fill={connectFrom === n.id ? '#c2a165' : '#fbf8f2'}
                  stroke="#6b6357"
                  className="cursor-crosshair"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setConnectFrom(connectFrom === n.id ? null : n.id);
                  }}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-3 rounded-xl bg-graphite p-3 font-mono text-[11px] leading-relaxed text-[#cfc6b4]" aria-live="polite">
        {log.length ? log.map((l, i) => <div key={i}>{l}</div>) : <div className="opacity-60">Execution log: press “Run simulation”. Runs are simulated locally; nothing is sent to Upwork, Slack or any AI service.</div>}
      </div>
    </div>
  );
}
