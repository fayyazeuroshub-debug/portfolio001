'use client';

import { useRef } from 'react';
import { education, languages, roles } from '@/data/profile';
import { BLEED, FRAME, Head, Marks, PAD, Reveal, ramp, usePassProgress } from '../kit';

/** 07 Experience: an editorial timeline. Dates sit in one column, the line fills as the section scrolls past. */
export function Experience() {
  const ref = useRef<HTMLOListElement>(null);
  const p = usePassProgress(ref);
  const fill = ramp(p, 0.15, 0.7);
  return (
    <section id="experience" aria-labelledby="experience-title" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} py-20 md:py-28`}>
          <Head id="experience" n="07" label="Experience" title="Where the work was done." intro="Two roles since January 2023: business development at EurosHub, and business development with graphic design at CEL. From the CV." />

          <ol ref={ref} className={`relative mt-14 border-t border-st-line ${BLEED}`}>
            {roles.map((r, i) => (
              <li key={r.id} className="grid gap-6 border-b border-st-line py-10 lg:grid-cols-12 lg:gap-0">
                <Reveal className={`relative lg:col-span-3 ${PAD}`}>
                  {/* timeline rail between the dates and the roles (large screens), filling with the scroll */}
                  <span aria-hidden className="absolute -bottom-10 -top-10 right-0 hidden w-px bg-st-line lg:block" />
                  <span aria-hidden className="absolute -top-10 right-0 hidden w-px bg-st-oxide lg:block" style={{ height: `calc((100% + 5rem) * ${Math.min(1, Math.max(0, fill * roles.length - i)).toFixed(3)})` }} />
                  <span aria-hidden className={`absolute -right-1 top-1.5 hidden h-[9px] w-[9px] lg:block ${fill * roles.length > i ? 'bg-st-oxide' : 'border border-st-ink/40 bg-st-bg'}`} />
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-st-oxide">{r.end === 'present' ? '● Now' : String(i + 1).padStart(2, '0')}</p>
                  <p className="mt-2 font-mono text-sm">{r.label}</p>
                </Reveal>
                <Reveal delay={80} className={`lg:col-span-4 ${PAD}`}>
                  <h3 className="font-name text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">{r.alt ?? r.role}</h3>
                  <p className="mt-2 text-st-mute">{r.org}</p>
                  {r.alt && <p className="mt-1 text-sm text-st-mute">CV title: {r.role}</p>}
                  <ul className="mt-5 flex flex-wrap gap-1.5">
                    {r.tags.map((t) => (
                      <li key={t} className="border border-st-line px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-st-ink/80">
                        {t}
                      </li>
                    ))}
                  </ul>
                </Reveal>
                <Reveal delay={160} className={`lg:col-span-5 ${PAD}`}>
                  <p className="text-[15px] leading-relaxed">{r.summary}</p>
                  <ul className="mt-5 space-y-2 border-t border-st-line pt-5">
                    {r.responsibilities.map((x) => (
                      <li key={x} className="flex gap-3 text-sm leading-relaxed text-st-mute">
                        <span aria-hidden className="mt-2 h-1 w-1 flex-none bg-st-ink/50" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              </li>
            ))}
            <li className="grid gap-6 py-10 lg:grid-cols-12 lg:gap-0">
              <Reveal className={`lg:col-span-3 ${PAD}`}>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-st-oxide">[E] Education</p>
                <p className="mt-2 font-mono text-sm">{education.period}</p>
              </Reveal>
              <Reveal delay={80} className={`lg:col-span-4 ${PAD}`}>
                <h3 className="font-name text-2xl font-extrabold leading-tight tracking-tight">BS Computer Science</h3>
                <p className="mt-2 text-st-mute">{education.schoolShort}</p>
              </Reveal>
              <Reveal delay={160} className={`lg:col-span-5 ${PAD}`}>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Languages</p>
                <ul className="mt-3 grid grid-cols-2 gap-px border border-st-line bg-st-line sm:grid-cols-4">
                  {languages.map((l) => (
                    <li key={l.name} className="bg-st-paper px-3 py-2.5 text-sm">
                      {l.name}
                      <span className="block font-mono text-[9px] uppercase tracking-[0.1em] text-st-mute">{l.speak ? 'Read · write · speak' : 'Read · write'}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
