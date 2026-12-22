'use client';

import { useRef } from 'react';
import { careerLabel, education, languages, profile, roles } from '@/data/profile';
import { services } from '@/data/studio';
import { FillWords, PixelPortrait } from '../AboutReveal';
import { FRAME, Label, Marks, MaskWords, PAD, Reveal, Rule, usePassProgress } from '../kit';

const [now, before] = roles;

const ROWS: [string, string, string][] = [
  ['Role', `${now.alt ?? now.role}`, `${now.org} · ${now.label}`],
  ['Previously', before.role, `${before.org} · ${before.label}`],
  ['Experience', careerLabel, 'Since January 2023'],
  ['Education', 'BS Computer Science', `${education.school} · ${education.period}`],
  ['Languages', languages.map((l) => l.name).join(' · '), 'Arabic: reading and writing'],
  ['Based in', 'Pakistan', 'PKT · UTC+5'],
];

/** 02 About: portrait and headline side by side, a filling lead, ruled facts, then a moving strip of disciplines. */
export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="relative">
      <div className={FRAME}>
        <Marks />
        <div className={`grid gap-12 ${PAD} pb-20 pt-20 md:pt-28 lg:grid-cols-12 lg:gap-10 lg:pb-28`}>
          <div className="lg:col-span-5">
            <figure className="max-w-[460px] border border-st-line bg-st-paper lg:sticky lg:top-[96px]">
              <figcaption className="flex items-center justify-between border-b border-st-line px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-st-mute">
                <span>Fig. 02</span>
                <span className="text-st-ink">{profile.name}</span>
              </figcaption>
              <PixelPortrait src={profile.photo} alt={`Portrait of ${profile.name}`} wide />
              <p className="flex items-center justify-between gap-3 border-t border-st-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">
                <span>Pakistan · PKT</span>
                <span>
                  <span className="text-st-oxide">●</span> {profile.availability.split(' roles')[0]}
                </span>
              </p>
            </figure>
          </div>

          <div className="lg:col-span-7">
            <Reveal>
              <Label n="02">About</Label>
            </Reveal>
            <h2 id="about-title" tabIndex={-1} className="mt-6 font-name text-[clamp(2.4rem,5.6vw,5rem)] font-extrabold leading-[0.96] tracking-[-0.04em] outline-none">
              <MaskWords text="I turn job posts into client conversations." />
            </h2>
            <FillWords
              className="mt-10 max-w-2xl text-[clamp(1.15rem,1.7vw,1.5rem)] font-medium leading-snug tracking-[-0.01em]"
              text={`Business Development Executive at EurosHub since September 2024, focused on Upwork bidding, client communication and project coordination. Before that, business development and graphic design at CEL.`}
            />
            <Reveal delay={100} className="mt-6 max-w-2xl space-y-4 text-[15px] leading-relaxed text-st-mute">
              <p>{now.summary}</p>
              <p>{before.summary}</p>
            </Reveal>

            <dl className="mt-12">
              <Rule />
              {ROWS.map(([k, v, note], i) => (
                <Reveal key={k} delay={i * 60} className="grid grid-cols-[2.5rem_7.5rem_1fr] items-baseline gap-x-4 border-b border-st-line py-4 sm:grid-cols-[3rem_9rem_1fr]">
                  <span className="font-mono text-[11px] text-st-oxide">{String(i + 1).padStart(2, '0')}</span>
                  <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-st-mute">{k}</dt>
                  <dd>
                    <p className="font-medium">{v}</p>
                    <p className="mt-0.5 text-sm text-st-mute">{note}</p>
                  </dd>
                </Reveal>
              ))}
            </dl>
            <Reveal className="mt-8 flex flex-wrap items-baseline gap-x-6 gap-y-3">
              <a href="/Muhammad-Fayyaz-CV.pdf" download className="border-b border-st-ink pb-0.5 text-sm font-medium transition hover:border-st-oxide hover:text-st-oxide">
                Download CV (PDF, 2 pages)
              </a>
              <a href="/cv" className="text-sm text-st-mute underline underline-offset-4 hover:text-st-ink">
                View online
              </a>
            </Reveal>
          </div>
        </div>
        <Strip />
      </div>
    </section>
  );
}

/** A row of disciplines that drifts sideways with the scroll (both directions). Decorative copy is hidden from screen readers. */
function Strip() {
  const ref = useRef<HTMLDivElement>(null);
  const p = usePassProgress(ref);
  const items = ['Currently at EurosHub', ...services.map((s) => s.title), 'EOD reporting'];
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex flex-none items-center gap-8 pr-8">
      {items.map((t) => (
        <li key={t} className="flex items-center gap-8 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.16em]">
          {t}
          <span aria-hidden className="text-st-oxide">
            +
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <div ref={ref} className="overflow-hidden border-y border-st-line bg-st-paper py-4">
      <div className="flex w-max will-change-transform" style={{ transform: `translateX(${(-8 - p * 30).toFixed(2)}%)` }}>
        {row(false)}
        {row(true)}
        {row(true)}
      </div>
    </div>
  );
}
