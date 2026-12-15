'use client';

import { useMemo, useState } from 'react';
import { careerLabel, education, languages, monthsBetween, roles, skillGroups } from '@/data/profile';
import { Reveal, SectionHead } from '../ui/Reveal';

const AXIS_START = '2012-01';
const AXIS_END = '2026-12';
const span = monthsBetween(AXIS_START, AXIS_END);
const pos = (ym: string) => (monthsBetween(AXIS_START, ym) / span) * 100;

export function Career() {
  const [sel, setSel] = useState(roles[0].id);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string>('All');
  const role = roles.find((r) => r.id === sel)!;

  const skills = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return skillGroups
      .filter((g) => group === 'All' || g.title === group)
      .map((g) => ({ ...g, items: g.items.filter((s) => !needle || s.toLowerCase().includes(needle)) }))
      .filter((g) => g.items.length);
  }, [q, group]);

  const bars = [
    { id: 'edu', label: 'BS Computer Science · FURC', start: '2012-01', end: '2016-12', tone: 'bg-sand' },
    ...roles.map((r) => ({ id: r.id, label: `${r.org} · ${r.label}`, start: r.start, end: r.end, tone: r.id === 'euroshub' ? 'bg-olive' : 'bg-walnut-light' })),
  ];

  return (
    <section id="career" data-tone="light" className="relative bg-gradient-to-b from-ivory to-beige py-28 md:py-36">
      <div className="mx-auto max-w-site px-5 md:px-8">
        <SectionHead
          index="03"
          eyebrow="Career & Experience"
          title={
            <>
              {careerLabel} of professional work, <span className="italic text-walnut">two roles, one direction.</span>
            </>
          }
          intro="From business development and graphic design at CEL to AI research and strategic bidding at EurosHub, where I work today."
        />

        {/* Time axis */}
        <Reveal className="card p-5 md:p-8">
          <div className="relative h-40">
            {[2012, 2014, 2016, 2018, 2020, 2022, 2024, 2026].map((y) => (
              <div key={y} className="absolute bottom-0 top-0 border-l border-dashed border-black/10" style={{ left: `${pos(`${y}-01`)}%` }}>
                <span className="absolute -bottom-0 left-1 font-mono text-[10px] text-muted">{y}</span>
              </div>
            ))}
            {bars.map((b, i) => (
              <button
                key={b.id}
                type="button"
                disabled={b.id === 'edu'}
                onClick={() => setSel(b.id)}
                aria-pressed={sel === b.id}
                className={`absolute h-8 rounded-full ${b.tone} px-3 text-left text-[11px] font-medium text-white shadow-sm transition hover:brightness-110 disabled:cursor-default ${sel === b.id ? 'ring-2 ring-gold ring-offset-2 ring-offset-paper' : ''}`}
                style={{ left: `${pos(b.start)}%`, width: `${Math.max(pos(b.end) - pos(b.start), 7)}%`, top: `${8 + i * 40}px` }}
                title={b.label}
              >
                <span className={`block truncate ${b.id === 'edu' ? 'text-ink' : ''}`}>{b.label}</span>
              </button>
            ))}
          </div>
        </Reveal>

        <div className="mt-10 grid gap-8 md:grid-cols-12">
          <div className="md:col-span-4" role="tablist" aria-label="Roles">
            {roles.map((r) => (
              <button
                key={r.id}
                role="tab"
                aria-selected={sel === r.id}
                onClick={() => setSel(r.id)}
                className={`mb-3 block w-full rounded-2xl border p-5 text-left transition ${sel === r.id ? 'border-olive/40 bg-paper shadow-[0_20px_40px_-25px_rgba(60,40,20,0.5)]' : 'border-black/5 bg-paper/40 hover:bg-paper/70'}`}
              >
                <span className="eyebrow text-gold-deep">{r.label}</span>
                <span className="mt-2 block font-display text-2xl text-ink">{r.org}</span>
                <span className="block text-sm text-muted">{r.role}</span>
              </button>
            ))}
            <div className="rounded-2xl border border-black/5 bg-paper/40 p-5">
              <span className="eyebrow text-gold-deep">{education.period}</span>
              <span className="mt-2 block font-display text-xl text-ink">{education.degree}</span>
              <span className="block text-sm text-muted">{education.school}</span>
            </div>
          </div>
          <div className="md:col-span-8" role="tabpanel" aria-label={role.org}>
            <div className="card p-6 md:p-10">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="font-display text-3xl text-ink">{role.role}</h3>
                <span className="ver-badge">From CV</span>
              </div>
              {role.alt && <p className="mt-1 text-sm text-muted">Working title: {role.alt}</p>}
              <p className="mt-1 text-sm text-muted">
                {role.org} · {role.label} · {monthsBetween(role.start, role.end)} months
              </p>
              <p className="mt-6 text-lg leading-relaxed text-ink/85">{role.summary}</p>
              <ul className="mt-6 grid gap-3 md:grid-cols-2">
                {role.responsibilities.map((x) => (
                  <li key={x} className="flex gap-3 text-sm leading-relaxed text-ink/80">
                    <span className="mt-2 h-1.5 w-1.5 flex-none rounded-full bg-gold" />
                    {x}
                  </li>
                ))}
              </ul>
              <ul className="mt-6 flex flex-wrap gap-2">
                {role.tags.map((t) => (
                  <li key={t} className="chip bg-ivory text-walnut">{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Skills */}
        <div className="mt-20 grid gap-8 md:grid-cols-12">
          <div className="md:col-span-4">
            <p className="eyebrow text-olive">Skills & tools</p>
            <h3 className="h-display mt-3 text-4xl text-ink">The working toolkit</h3>
            <p className="mt-3 text-sm text-muted">Grouped exactly as on the CV. Search or filter.</p>
            <label className="mt-6 block">
              <span className="sr-only">Search skills</span>
              <input className="field" placeholder="Search e.g. HubSpot, Excel…" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['All', ...skillGroups.map((g) => g.title)].map((g) => (
                <button key={g} type="button" onClick={() => setGroup(g)} aria-pressed={group === g} className={`btn-sm border ${group === g ? 'border-ink bg-ink text-paper' : 'border-black/10 text-muted hover:text-ink'}`}>
                  {g}
                </button>
              ))}
            </div>
            <div className="mt-8">
              <p className="eyebrow text-muted">Languages</p>
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-1 font-medium">Language</th>
                    <th className="font-medium">Read</th>
                    <th className="font-medium">Write</th>
                    <th className="font-medium">Speak</th>
                  </tr>
                </thead>
                <tbody>
                  {languages.map((l) => (
                    <tr key={l.name} className="border-t border-black/5">
                      <td className="py-1.5 text-ink">{l.name}</td>
                      {[l.read, l.write, l.speak].map((v, i) => (
                        <td key={i} aria-label={v ? 'yes' : 'no'}>
                          <span className={`inline-block h-2.5 w-2.5 rounded-full ${v ? 'bg-olive' : 'border border-black/20'}`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:col-span-8">
            {skills.map((g) => (
              <div key={g.title} className="card p-5">
                <p className="font-display text-lg text-ink">{g.title}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {g.items.map((s) => (
                    <li key={s} className="chip border-black/10 bg-ivory/80 text-ink/80">{s}</li>
                  ))}
                </ul>
              </div>
            ))}
            {!skills.length && <p className="text-sm text-muted">No skill matches “{q}”.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
