'use client';

import { useRef } from 'react';
import { careerLabel, education, languages, profile, roles, upworkLabel } from '@/data/profile';
import { services } from '@/data/studio';
import { REPORT_PERIOD, reportKpis } from '@/data/report';
import { FillWords, PixelPortrait } from '../AboutReveal';
import { Strengths } from './Details';
import { Cross, FRAME, Label, Marks, MaskWords, PAD, Reveal, Rule, StatusDot, usePassProgress } from '../kit';

const [now, before] = roles;
const kpi = (k: string) => reportKpis.find((x) => x.key === k)!.value;
const EXPO = 'cubic-bezier(.16,1,.3,1)';

/** Ruled facts. Everything comes from the CV or the dated report; the report figure carries its period. */
const ROWS: { k: string; v: string; note?: string }[] = [
  { k: 'Name', v: profile.name, note: 'Business Development Executive · Upwork operations' },
  { k: 'Current', v: `${now.org} · ${now.label}`, note: `${now.alt} (CV title: ${now.role})` },
  { k: 'Previously', v: `${before.org} · ${before.label}`, note: before.role },
  { k: 'Focus', v: services.slice(0, 3).map((s) => s.title).join(' · '), note: services.slice(3).map((s) => s.title).join(' · ') },
  { k: 'Experience', v: careerLabel, note: `Professional, since January 2023 · ${upworkLabel} in Upwork business development` },
  { k: 'Recent period', v: `${kpi('bids')} bids · ${kpi('followups')} follow-ups · ${kpi('leads')} leads`, note: `${REPORT_PERIOD}, from daily end-of-day reports` },
  { k: 'Education', v: 'BS Computer Science', note: `${education.schoolShort} · ${education.period}` },
  { k: 'Skills', v: 'Client communication · Inquiry handling · Reporting & dashboards', note: 'Performance tracking · Content planning · Workflow automation' },
  { k: 'Tools', v: 'Upwork · HubSpot · Zoho CRM · Notion · Trello · Asana', note: 'Slack · Google Workspace · Excel · ChatGPT · Canva' },
  { k: 'Languages', v: languages.map((l) => l.name).join(' · '), note: 'Arabic: reading and writing' },
  { k: 'Based in', v: `${profile.region} · PKT (UTC+5)`, note: profile.availability },
];

/**
 * 02 About. Twelve columns: the portrait takes five, the text seven, split by a ruled divider with crosshairs.
 * The heading rises word by word and the lead fills with the scroll; both play again after scrolling back up.
 */
export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="relative">
      <div className={FRAME}>
        <Marks />
        <div className={`relative grid gap-12 pb-16 pt-16 sm:gap-14 md:pt-24 lg:grid-cols-12 lg:gap-0 lg:pb-28 lg:pt-32`}>
          {/* Column divider on the frame's 5/12 line, the same line as the hero's, with crosshairs where it meets the rules. */}
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-[41.6667%] hidden w-px -translate-x-px bg-st-line lg:block">
            <Cross className="left-1/2 top-0" />
            <Cross className="left-1/2 top-full" />
          </span>
          <div className={`${PAD} lg:col-span-5`}>
            <Portrait />
          </div>

          <div className={`${PAD} lg:col-span-7`}>
            <Reveal replay>
              <Label n="02">About</Label>
            </Reveal>
            <h2 id="about-title" tabIndex={-1} className="mt-4 max-w-[13ch] font-name text-[clamp(1.85rem,5.48vw,4.75rem)] font-extrabold leading-[0.92] tracking-[-0.04em] outline-none sm:mt-6">
              <MaskWords text="I turn Upwork job posts into client conversations." replay step={70} dur={1.1} ease={EXPO} delay={80} />
            </h2>

            <FillWords
              className="mt-8 max-w-[38rem] text-[clamp(1.1rem,2vw,1.6rem)] font-medium leading-[1.35] tracking-[-0.01em] sm:mt-10"
              text="I’m a Business Development Executive specialising in Upwork operations. I find the right opportunities, qualify the clients behind them and write proposals that open real conversations."
            />

            <div className="mt-8 max-w-[38rem] space-y-5 text-[16px] leading-relaxed text-st-ink/80">
              <Reveal replay y={12}>
                <p>
                  At <strong className="font-semibold text-st-ink">EurosHub</strong>, since September 2024, I run strategic bidding across freelance platforms: reviewing the job feed, analysing each client’s requirements and building tailored proposals. Once a thread opens, I manage the
                  relationship, keep follow-ups moving and coordinate with internal teams so projects start well and stay on track.
                </p>
              </Reveal>
              <Reveal replay y={12} delay={90}>
                <p>
                  From January 2023 to September 2024 at <strong className="font-semibold text-st-ink">CEL</strong>, I combined business development with graphic design: client communication, outreach, project coordination, branded graphics and social media content.
                </p>
              </Reveal>
              <Reveal replay y={12} delay={180}>
                <p>
                  Every working day closes with an end-of-day report. Across {REPORT_PERIOD}, that came to {kpi('bids')} bids, {kpi('followups')} client follow-ups and {kpi('leads')} leads moved to discussion or a test task, across {kpi('profiles')} Upwork profiles.
                </p>
              </Reveal>
            </div>

            <dl className="mt-12 sm:mt-14">
              <Rule />
              {ROWS.map((r, i) => (
                <Reveal key={r.k} replay delay={i * 45} y={10} className="grid grid-cols-[2rem_6.5rem_1fr] items-baseline gap-x-3 border-b border-st-line py-4 sm:grid-cols-[2.75rem_9rem_1fr] sm:gap-x-4">
                  <span aria-hidden className="font-mono text-[11px] text-st-oxide">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-st-mute">{r.k}</dt>
                  <dd>
                    <p className="font-medium leading-snug">{r.v}</p>
                    {r.note && <p className="mt-1 text-sm leading-snug text-st-mute">{r.note}</p>}
                  </dd>
                </Reveal>
              ))}
            </dl>
            <Reveal replay className="mt-8 flex flex-wrap items-baseline gap-x-6 gap-y-3">
              <a href="/Muhammad-Fayyaz-CV.pdf" download className="border-b border-st-ink pb-0.5 text-sm font-medium transition hover:border-st-oxide hover:text-st-oxide">
                Download CV (PDF, 2 pages)
              </a>
              <a href="/cv" className="text-sm text-st-mute underline underline-offset-4 hover:text-st-ink">
                View online
              </a>
            </Reveal>
          </div>
        </div>
        <div className={PAD}><Strengths /></div>
        <Strip />
      </div>
    </section>
  );
}

/** The portrait: a figure label above, a thin 4:5 frame with corner marks, a caption below. Sticky beside the text on desktop. */
function Portrait() {
  const corner = 'pointer-events-none absolute h-3.5 w-3.5 border-st-paper/85';
  return (
    <figure className="mx-auto max-w-[300px] sm:max-w-[420px] lg:sticky lg:top-[calc(var(--nav-h)+2.5rem)] lg:mx-0">
      <div className="flex items-center justify-between border border-b-0 border-st-line bg-st-bg px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em]">
        <span className="text-st-mute">Fig. 02</span>
        <span>{profile.name}</span>
      </div>
      <PixelPortrait src={profile.photo} alt={`${profile.name}, portrait`} wide pos={[0.56, 0.4]} className="border border-st-ink/15 [filter:grayscale(1)_contrast(1.08)_brightness(1.02)]">
        <span aria-hidden className={`${corner} left-3 top-3 border-l border-t`} />
        <span aria-hidden className={`${corner} right-3 top-3 border-r border-t`} />
        <span aria-hidden className={`${corner} bottom-3 left-3 border-b border-l`} />
        <span aria-hidden className={`${corner} bottom-3 right-3 border-b border-r`} />
      </PixelPortrait>
      <figcaption className="space-y-1.5 border border-t-0 border-st-line px-4 py-3 font-mono text-[11px] uppercase tracking-[0.12em]">
        <span className="block text-st-mute">{profile.region} · PKT</span>
        <span className="flex items-center gap-2 text-st-oxide">
          <StatusDot />
          Business development · Upwork operations
        </span>
      </figcaption>
    </figure>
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
      <div className="flex w-max will-change-transform motion-reduce:!transform-none" style={{ transform: `translateX(${(-8 - p * 30).toFixed(2)}%)` }}>
        {row(false)}
        {row(true)}
        {row(true)}
      </div>
    </div>
  );
}
