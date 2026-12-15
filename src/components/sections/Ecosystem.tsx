'use client';

import { useRef, useState } from 'react';
import { dailyLog, REPORT_PERIOD } from '@/data/report';
import { upworkLabel } from '@/data/profile';
import { BarChart, ChartFrame, S } from '../charts/Charts';
import { SceneCanvas } from '../three/SceneCanvas';
import { ECO_EDGES, ECO_NODES } from '../three/ecoData';
import { SectionHead } from '../ui/Reveal';

const DETAIL: Record<string, { what: string; evidence: string; module: string; basis: 'Verified' | 'CV' | 'Simulated' }> = {
  research: { what: 'Daily review of the Upwork feed and saved searches for jobs that fit team capability.', evidence: 'Scope/timeline checks before bidding (report, Aug 2026).', module: 'bidding', basis: 'Verified' },
  invites: { what: 'Triage of incoming invitations across all assigned profiles.', evidence: `Managing Upwork invitations for ${upworkLabel} (since Sep 2024). 90% invite accept rate, 15–27 Aug 2026.`, module: 'invites', basis: 'Verified' },
  fit: { what: 'A weighted fit check (scope, budget, client history, profile match, competition) before Connects are spent.', evidence: 'Interactive fit checker in Module 02 (simulated scoring).', module: 'bidding', basis: 'Simulated' },
  proposal: { what: 'Tailored, problem-first proposals, with AI tools used for research and drafting.', evidence: 'Proposal development and AI tools listed on the CV; 59 bids in the report period.', module: 'ai', basis: 'Verified' },
  crm: { what: 'Every opportunity logged with stage, source and next step.', evidence: 'Zoho CRM and HubSpot listed on the CV. Demo CRM in Module 04.', module: 'crm', basis: 'CV' },
  followup: { what: 'Personalised follow-ups that keep every active thread moving.', evidence: '160+ follow-ups and 7+ leads in discussion / test task, 15–27 Aug 2026.', module: 'followups', basis: 'Verified' },
  handoff: { what: 'Coordination with internal teams so commitments are delivered.', evidence: 'Team coordination and project monitoring (CV, EurosHub and CEL).', module: 'projects', basis: 'CV' },
  report: { what: 'End-of-day reports in a fixed invite/bid/follow-up format.', evidence: '10/10 EOD reports filed, 15–27 Aug 2026.', module: 'analytics', basis: 'Verified' },
};

export function Ecosystem() {
  const [sel, setSel] = useState<string | null>(null);
  const ctl = useRef<{ select: (id: string | null) => void } | null>(null);
  const node = ECO_NODES.find((n) => n.id === sel);
  const d = sel ? DETAIL[sel] : null;
  const links = sel ? ECO_EDGES.filter(([a, b]) => a === sel || b === sel).map(([a, b]) => (a === sel ? b : a)) : [];

  return (
    <section id="ecosystem" data-tone="dark" className="dark-surface relative overflow-hidden bg-graphite py-28 text-[#efe9dd] md:py-36">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-[#cfc3ad] via-[#5a5249] to-graphite" />
      <div className="relative mx-auto max-w-site px-5 md:px-8">
        <p className="eyebrow mb-6 text-gold/70">Stage 03 — Futuristic 3D</p>
        <SectionHead
          index="05"
          eyebrow="Automation Ecosystem"
          dark
          title={
            <>
              The operation, <span className="italic text-gold-light">rendered as a living system.</span>
            </>
          }
          intro="Each glass cube is one stage of the business-development engine. Drag to orbit, click a cube to fly in and see what it does and the evidence behind it."
        />
      </div>

      <div className="relative mx-auto max-w-[1600px] px-3 md:px-6">
        <div className="relative h-[72vh] min-h-[520px] overflow-hidden rounded-[32px] border border-white/10">
          <SceneCanvas
            className="absolute inset-0"
            background="#121315"
            exposure={1.1}
            label="Interactive 3D automation ecosystem: glass cubes for each business-development stage connected by glowing conduits."
            load={() =>
              import('../three/ecosystemScene').then((m) => (stage) => {
                const c = m.buildEcosystemScene(stage, setSel);
              ctl.current = c;
              return () => {
                c.dispose();
                ctl.current = null;
              };
            })
            }
          />
          {/* Node chooser (keyboard + touch accessible) */}
          <div className="absolute left-3 top-3 z-10 max-w-[calc(100%-24px)] md:left-5 md:top-5">
            <ul className="flex flex-wrap gap-1.5" aria-label="Ecosystem stages">
              {ECO_NODES.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    aria-pressed={sel === n.id}
                    onClick={() => ctl.current?.select(sel === n.id ? null : n.id)}
                    className={`rounded-full border px-3 py-1 text-[11px] backdrop-blur-md transition ${sel === n.id ? 'border-gold bg-gold text-ink' : 'border-white/15 bg-black/30 text-[#efe9dd]/80 hover:bg-white/10'}`}
                  >
                    {n.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {node && d && (
            <aside className="glass absolute bottom-3 right-3 z-10 w-[min(380px,calc(100%-24px))] p-5 md:bottom-6 md:right-6" aria-live="polite">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow text-gold-light">Stage · {d.basis}</p>
                  <h3 className="mt-1 font-display text-2xl">{node.label}</h3>
                </div>
                <button type="button" className="btn-sm border border-white/15 hover:bg-white/10" onClick={() => ctl.current?.select(null)}>
                  Close
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#efe9dd]/85">{d.what}</p>
              <p className="mt-3 rounded-lg bg-white/5 p-3 text-xs text-[#a49c8e]">{d.evidence}</p>
              {links.length > 0 && (
                <p className="mt-3 text-xs text-[#a49c8e]">
                  Connected to:{' '}
                  {links.map((l, i) => (
                    <button key={l} type="button" className="text-gold-light underline-offset-2 hover:underline" onClick={() => ctl.current?.select(l)}>
                      {ECO_NODES.find((n) => n.id === l)?.label}
                      {i < links.length - 1 ? ', ' : ''}
                    </button>
                  ))}
                </p>
              )}
              <a href={`#command/${d.module}`} className="btn-gold mt-4 w-full py-2">
                Open in command center →
              </a>
            </aside>
          )}
          <p className="eyebrow pointer-events-none absolute bottom-4 left-5 z-10 hidden text-[#efe9dd]/40 md:block">Drag to orbit · click a cube</p>
        </div>
      </div>

      <div className="relative mx-auto mt-16 grid max-w-site gap-5 px-5 md:grid-cols-3 md:px-8">
        <div className="glass p-6 md:col-span-2">
          <ChartFrame
            title="Holographic analytics · daily activity"
            subtitle={`Verified daily log, ${REPORT_PERIOD}`}
            series={[S.invites, S.bids, S.followUps]}
            table={{ head: ['Date', 'Invites', 'Bids', 'Follow-ups'], rows: dailyLog.map((x) => [x.date, x.invites ?? 'not logged', x.bids, x.followUps]) }}
          >
            <BarChart data={dailyLog} xKey="date" series={[S.invites, S.bids, S.followUps]} height={240} />
          </ChartFrame>
        </div>
        <div className="glass flex flex-col justify-between p-6">
          <div>
            <p className="eyebrow text-gold-light">Data integrity</p>
            <p className="mt-3 font-display text-2xl leading-snug">Real numbers, clearly dated. Demos, clearly labelled.</p>
          </div>
          <ul className="mt-6 space-y-2 text-xs text-[#a49c8e]">
            <li>● Verified: the 15–27 Aug 2026 performance report and the CV.</li>
            <li>◌ Simulated: CRM, proposals, invites, tasks and workflow runs.</li>
            <li>✕ Never shown: earnings, Job Success Score, client names.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
