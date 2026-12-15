import Image from 'next/image';
import type { ReactNode } from 'react';
import { cases, placeholders, processSteps, services, type Basis } from '@/data/studio';
import { careerLabel, education, languages, profile, roles, skillGroups, upworkLabel } from '@/data/profile';
import { dailyLog, REPORT_PERIOD, reportKpis } from '@/data/report';
import { BarChart, ChartFrame } from '../charts/Charts';
import { ContactForm } from '../ContactForm';

/* ---------- shared ---------- */

const WRAP = 'mx-auto max-w-[1440px] px-5 md:px-10';

function Head({ id, n, label, title, intro, dark }: { id: string; n: string; label: string; title: ReactNode; intro?: ReactNode; dark?: boolean }) {
  return (
    <div className="mb-12 grid gap-5 md:mb-16 lg:grid-cols-12 lg:gap-10">
      <p className={`pt-3 font-mono text-xs uppercase tracking-[0.16em] lg:col-span-3 ${dark ? 'text-st-oxide-light' : 'text-st-oxide'}`}>
        {n} — {label}
      </p>
      <div className="lg:col-span-9">
        <h2 id={`${id}-title`} tabIndex={-1} className="font-display text-[clamp(2.1rem,4.4vw,3.8rem)] font-light leading-[1.02] tracking-[-0.015em] outline-none">
          {title}
        </h2>
        {intro && <p className={`mt-5 max-w-2xl text-[17px] leading-relaxed ${dark ? 'text-st-paper/70' : 'text-st-mute'}`}>{intro}</p>}
      </div>
    </div>
  );
}

function Section({ id, tone = 'bg', children }: { id: string; tone?: 'bg' | 'paper' | 'ink'; children: ReactNode }) {
  const cls = { bg: 'border-t border-st-line', paper: 'bg-st-paper border-y border-st-line', ink: 'dark-surface bg-st-ink text-st-paper' }[tone];
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`py-24 md:py-32 ${cls}`}>
      <div className={WRAP}>{children}</div>
    </section>
  );
}

const BASIS: Record<Basis, string> = { verified: '● Verified report', cv: '● From CV', placeholder: '◌ Placeholder' };

/* ---------- 01 Overview ---------- */

const KPI_KEYS = ['bids', 'followups', 'leads', 'rate', 'profiles', 'eod'] as const;
// Defined here: values exported from a client module are not readable in a server component.
const SERIES = [
  { key: 'bids', label: 'Bids', color: '#2a2d31' },
  { key: 'followUps', label: 'Follow-ups', color: '#c0714f' },
];

export function Overview() {
  const kpis = KPI_KEYS.map((k) => reportKpis.find((x) => x.key === k)!);
  const tiles = [
    { label: 'Professional experience', value: careerLabel, note: 'CV · since Jan 2023' },
    { label: 'Upwork business development', value: upworkLabel, note: 'CV · EurosHub, since Sep 2024' },
    ...kpis.map((k) => ({ label: k.label, value: k.value, note: `Report · ${REPORT_PERIOD}` })),
  ];
  return (
    <Section id="overview">
      <Head
        id="overview"
        n="01"
        label="Overview"
        title={
          <>
            The pipeline, <em className="italic">on one screen.</em>
          </>
        }
        intro={<>Verified figures come from a performance report for {REPORT_PERIOD}. They are period results, not lifetime totals. What is not yet documented is shown as a placeholder.</>}
      />
      <div className="border border-st-line bg-st-paper">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-st-line px-5 py-3 md:px-6">
          <p className="font-mono text-[11px] uppercase tracking-wider text-st-mute">Dealflow / Overview</p>
          <p className="flex gap-5 font-mono text-[11px] uppercase tracking-wider text-st-mute">
            <span>
              <span className="text-st-oxide">●</span> Verified
            </span>
            <span>◌ Placeholder</span>
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-px bg-st-line md:grid-cols-4">
          {tiles.map((k) => (
            <li key={k.label} className="bg-st-paper p-5 md:p-6">
              <p className="text-xs text-st-mute">{k.label}</p>
              <p className="mt-3 font-display text-3xl font-light tracking-tight md:text-4xl">{k.value}</p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-st-mute">
                <span className="text-st-oxide">●</span> {k.note}
              </p>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-1 border-t border-st-line lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0 p-5 md:p-6">
            <ChartFrame
              title="Daily activity"
              subtitle={`Bids and follow-ups per working day · ${REPORT_PERIOD} · verified daily log`}
              series={SERIES}
              table={{ head: ['Date', 'Bids', 'Follow-ups'], rows: dailyLog.map((d) => [d.date, d.bids, d.followUps]) }}
            >
              <BarChart data={dailyLog} xKey="date" series={SERIES} height={230} />
            </ChartFrame>
          </div>
          <ul className="grid border-t border-st-line lg:border-l lg:border-t-0">
            {placeholders.map((p) => (
              <li key={p.label} className="border-b border-dashed border-st-line p-5 last:border-b-0 md:px-6">
                <p className="text-xs text-st-mute">{p.label}</p>
                <p className="mt-1 font-mono text-sm text-st-mute">◌ Placeholder</p>
                <p className="mt-1 text-[11px] text-st-mute">{p.note}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}

/* ---------- 02 Services ---------- */

export function Services() {
  return (
    <Section id="services">
      <Head id="services" n="02" label="Services" title="Six disciplines, one pipeline." intro="Everything between an Upwork job post and a client conversation, done the same careful way every day." />
      <ol className="grid border-t border-st-ink lg:grid-cols-2 lg:gap-x-16">
        {services.map((s, i) => (
          <li key={s.title} className="grid grid-cols-[3rem_1fr] border-b border-st-line py-8 md:py-10">
            <span className="pt-2 font-mono text-xs text-st-oxide">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <h3 className="font-display text-2xl font-normal tracking-tight md:text-[1.75rem]">{s.title}</h3>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-st-mute">{s.text}</p>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-wider text-st-ink/80">
                {s.points.map((p) => (
                  <li key={p}>/ {p}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* ---------- 03 Case studies ---------- */

export function CaseStudies() {
  return (
    <Section id="cases" tone="paper">
      <Head
        id="cases"
        n="03"
        label="Case studies"
        title={
          <>
            Challenge, action, <em className="italic">outcome.</em>
          </>
        }
        intro="Each case states where its facts come from. Client names stay private, and missing results are left as placeholders, never estimated."
      />
      <div className="space-y-6">
        {cases.map((c, i) => {
          const ph = c.basis === 'placeholder';
          return (
            <article key={c.id} aria-labelledby={`case-${c.id}`} className={`border p-6 md:p-10 ${ph ? 'border-dashed border-st-ink/25' : 'border-st-line bg-st-bg/60'}`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-st-mute">
                    Case {String(i + 1).padStart(2, '0')} · {c.context}
                  </p>
                  <h3 id={`case-${c.id}`} className={`mt-2 font-display text-2xl font-normal tracking-tight md:text-3xl ${ph ? 'text-st-mute' : ''}`}>
                    {c.title}
                  </h3>
                </div>
                <span className={`border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${ph ? 'border-dashed border-st-ink/30 text-st-mute' : 'border-st-ink/20 text-st-ink'}`}>
                  {BASIS[c.basis]}
                </span>
              </div>
              <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-0">
                {(
                  [
                    ['Challenge', [c.challenge]],
                    ['Action', c.action],
                    ['Outcome', c.outcome],
                  ] as const
                ).map(([k, items], j) => (
                  <div key={k} className={`md:px-8 md:first:pl-0 ${j ? 'md:border-l md:border-st-line' : ''}`}>
                    <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-st-oxide">
                      {k}
                      {j < 2 && <span aria-hidden>→</span>}
                    </p>
                    <ul className="mt-3 space-y-2 text-[15px] leading-relaxed">
                      {items.map((t) => (
                        <li key={t} className={k === 'Outcome' && c.basis === 'verified' ? 'font-display text-lg' : 'text-st-ink/85'}>
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </Section>
  );
}

/* ---------- 04 Process ---------- */

export function Process() {
  return (
    <Section id="process">
      <Head id="process" n="04" label="Process" title="A daily cadence." intro="The same five steps every working day, closed with an end-of-day report." />
      <ol className="grid gap-10 md:grid-cols-5 md:gap-6">
        {processSteps.map((s) => (
          <li key={s.n} className="relative border-t border-st-ink pt-6">
            <span aria-hidden className="absolute -top-[5px] left-0 h-[9px] w-[9px] bg-st-oxide" />
            <p className="font-mono text-xs text-st-mute">{s.n}</p>
            <h3 className="mt-2 font-display text-2xl font-normal">{s.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-st-mute">{s.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* ---------- 05 About ---------- */

/** Tools named in the CV that matter for business development. */
const TOOL_NAMES = ['HubSpot', 'Zoho CRM', 'Notion', 'Trello', 'Asana', 'Google Workspace', 'Slack', 'Google Meet', 'Calendly', 'ChatGPT', 'Canva'];
const TOOLS = ['Upwork', ...TOOL_NAMES.filter((t) => skillGroups.some((g) => g.items.includes(t))), 'Excel'];

export function About() {
  return (
    <Section id="about" tone="paper">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <div className="relative aspect-[4/5] max-w-sm overflow-hidden bg-st-stone">
            <Image src={profile.photo} alt={`Portrait of ${profile.name}`} fill sizes="(min-width: 1024px) 380px, 90vw" className="object-cover" />
          </div>
        </div>
        <div className="lg:col-span-8">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-st-oxide">05 — About</p>
          <h2 id="about-title" tabIndex={-1} className="mt-4 font-name text-[clamp(2rem,4vw,3.2rem)] font-extrabold leading-none tracking-[-0.03em] outline-none">
            {profile.name}
          </h2>
          <p className="mt-6 max-w-2xl font-display text-xl font-light leading-relaxed md:text-2xl">
            Business Development Executive at EurosHub since September 2024, focused on Upwork bidding, client communication and project coordination. Before that, business development and graphic design at CEL.
          </p>
          <dl className="mt-10 grid gap-px border border-st-line bg-st-line sm:grid-cols-2">
            <div className="bg-st-paper p-5">
              <dt className="font-mono text-[11px] uppercase tracking-wider text-st-mute">Experience</dt>
              {roles.map((r) => (
                <dd key={r.id} className="mt-3">
                  <p className="font-medium">{r.alt ?? r.role}</p>
                  <p className="text-sm text-st-mute">
                    {r.org} · {r.label}
                  </p>
                </dd>
              ))}
            </div>
            <div className="bg-st-paper p-5">
              <dt className="font-mono text-[11px] uppercase tracking-wider text-st-mute">Education</dt>
              <dd className="mt-3">
                <p className="font-medium">BS Computer Science</p>
                <p className="text-sm text-st-mute">
                  {education.school} · {education.period}
                </p>
              </dd>
              <dt className="mt-5 font-mono text-[11px] uppercase tracking-wider text-st-mute">Languages</dt>
              <dd className="mt-2 text-sm">{languages.map((l) => l.name).join(' · ')}</dd>
              <dd className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-2">
                <a href="/Muhammad-Fayyaz-CV.pdf" download className="border-b border-st-ink pb-0.5 text-sm font-medium transition hover:border-st-oxide hover:text-st-oxide">
                  Download CV (PDF, 2 pages)
                </a>
                <a href="/cv" className="whitespace-nowrap text-sm text-st-mute underline underline-offset-4 hover:text-st-ink">View online</a>
              </dd>
            </div>
            <div className="bg-st-paper p-5">
              <dt className="font-mono text-[11px] uppercase tracking-wider text-st-mute">Working hours</dt>
              <dd className="mt-2 text-sm">Pakistan, PKT (UTC+5)</dd>
              <dd className="mt-1 font-mono text-xs text-st-mute">◌ Placeholder · add usual overlap with client time zones</dd>
            </div>
            <div className="bg-st-paper p-5">
              <dt className="font-mono text-[11px] uppercase tracking-wider text-st-mute">Tools</dt>
              <dd className="mt-2 text-sm leading-relaxed">{TOOLS.join(' · ')}</dd>
            </div>
          </dl>
        </div>
      </div>
    </Section>
  );
}

/* ---------- 06 Contact ---------- */

export function Contact() {
  const links = [
    { k: 'Email', v: profile.email, href: `mailto:${profile.email}` },
    { k: 'Phone', v: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}` },
    { k: 'LinkedIn', v: 'muhammad-ffayyaz', href: profile.linkedin, ext: true },
    { k: 'CV', v: 'Download PDF', href: '/Muhammad-Fayyaz-CV.pdf', dl: true },
  ] as { k: string; v: string; href: string; ext?: boolean; dl?: boolean }[];
  return (
    <Section id="contact" tone="ink">
      <Head
        id="contact"
        n="06"
        label="Contact"
        dark
        title={
          <>
            Let’s look at <em className="italic">your pipeline.</em>
          </>
        }
        intro={`${profile.availability}. Based in Pakistan (PKT, UTC+5).`}
      />
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <ul className="border-t border-st-paper/20 lg:col-span-5">
          {links.map((l) => (
            <li key={l.k} className="border-b border-st-paper/20">
              <a href={l.href} {...(l.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...(l.dl ? { download: true } : {})} className="group flex items-baseline justify-between gap-4 py-5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-st-paper/60">{l.k}</span>
                <span className="font-display text-lg font-light transition group-hover:text-st-oxide-light md:text-xl">
                  {l.v}
                  {l.ext && <span className="sr-only"> (opens in a new tab)</span>}
                </span>
              </a>
            </li>
          ))}
        </ul>
        <div className="border border-st-paper/15 p-6 md:p-8 lg:col-span-7">
          <ContactForm dark studio />
        </div>
      </div>
      <footer className="mt-24 flex flex-wrap justify-between gap-3 border-t border-st-paper/15 pt-6 text-xs text-st-paper/60">
        <p>© {new Date().getFullYear()} {profile.name}</p>
        <p>Figures: CV and the {REPORT_PERIOD} performance report. Placeholders are marked ◌.</p>
      </footer>
    </Section>
  );
}
