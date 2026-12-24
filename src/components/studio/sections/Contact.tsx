'use client';

import { useEffect, useState } from 'react';
import { profile } from '@/data/profile';
import { SECTIONS } from '@/data/studio';
import { REPORT_PERIOD } from '@/data/report';
import { CAR_CREDIT } from '@/data/carModel';
import { DESK_MODEL_CREDITS } from '@/data/deskModels';
import { ContactForm } from '../../ContactForm';
import { FirstMessage } from './Details';
import { DotText } from '../DotText';
import { BLEED, Cross, FRAME, Label, Marks, MaskWords, PAD, Reveal, Rule } from '../kit';

const LINKS = [
  { k: 'Email', v: profile.email, href: `mailto:${profile.email}` },
  { k: 'Phone', v: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}` },
  { k: 'LinkedIn', v: 'muhammad-ffayyaz', href: profile.linkedin, ext: true },
  { k: 'CV', v: 'Download PDF', href: '/Muhammad-Fayyaz-CV.pdf', dl: true },
] as { k: string; v: string; href: string; ext?: boolean; dl?: boolean }[];

/** 09 Contact: a large heading, direct actions (with copy email), and the working form. */
export function Contact() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  };
  return (
    <section id="contact" aria-labelledby="contact-title" className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} py-20 md:py-28`}>
          <Reveal>
            <Label n="09">Contact</Label>
          </Reveal>
          <h2 id="contact-title" tabIndex={-1} className="mt-6 max-w-5xl font-name text-[clamp(2.8rem,7.4vw,7rem)] font-extrabold leading-[0.95] tracking-[-0.045em] outline-none">
            <MaskWords text="Let’s talk about your pipeline." step={60} />
          </h2>
          <Reveal delay={120} className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={copy}
              className="group inline-flex items-center gap-3 bg-st-ink px-5 py-3 font-mono text-[12px] uppercase tracking-[0.12em] text-st-paper transition hover:bg-st-oxide focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-st-oxide"
            >
              {copied ? 'Email copied ✓' : 'Copy email'}
              <span className="normal-case tracking-normal text-st-paper/70">{profile.email}</span>
            </button>
            <a href={`mailto:${profile.email}`} className="inline-flex items-center gap-2 border border-st-ink px-5 py-3 font-mono text-[12px] uppercase tracking-[0.12em] transition hover:bg-st-ink hover:text-st-paper">
              Write an email →
            </a>
            <span role="status" className="sr-only">
              {copied ? 'Email address copied to the clipboard.' : ''}
            </span>
          </Reveal>

          {/* Split on the same 5/12 line as the hero and About. */}
          <div className={`relative mt-16 grid grid-cols-1 gap-12 border-st-line lg:grid-cols-12 lg:gap-0 lg:border-y ${BLEED}`}>
            <Cross className="left-[41.6667%] top-0 hidden lg:block" />
            <div className={`${PAD} lg:col-span-5 lg:py-10`}>
              <p className="text-[15px] leading-relaxed text-st-mute">{profile.availability}. Based in Pakistan (PKT, UTC+5).</p>
              <ul className="mt-8">
                <Rule />
                {LINKS.map((l, i) => (
                  <Reveal as="li" key={l.k} delay={i * 60} className="border-b border-st-line">
                    <a href={l.href} {...(l.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...(l.dl ? { download: true } : {})} className="group flex items-baseline justify-between gap-3 py-5">
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-st-mute">
                        <span className="mr-2 text-st-oxide sm:mr-3">{String(i + 1).padStart(2, '0')}</span>
                        {l.k}
                      </span>
                      <span className="whitespace-nowrap text-right text-[14px] font-medium transition-transform duration-300 group-hover:-translate-x-1 group-hover:text-st-oxide sm:text-base md:text-lg lg:text-[15px] xl:text-lg">
                        {l.v} {l.ext ? '↗' : '→'}
                        {l.ext && <span className="sr-only"> (opens in a new tab)</span>}
                      </span>
                    </a>
                  </Reveal>
                ))}
              </ul>
            </div>
            <Reveal delay={100} className={`dark-surface bg-st-ink py-8 text-st-paper lg:col-span-7 lg:py-10 ${PAD}`}>
              <p className="mb-6 font-mono text-[11px] uppercase tracking-[0.16em] text-st-paper/60">
                <span className="text-st-oxide-light">●</span> Send a message
              </p>
              <ContactForm dark studio />
            </Reveal>
          </div>
          <FirstMessage />
        </div>
      </div>
    </section>
  );
}

/** The footer: name, a numbered index, elsewhere, the local time in Pakistan, credits and back to top. */
export function Footer() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: profile.timezone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <footer className="relative">
      <div className={`${FRAME} border-t border-st-line`}>
        <Marks />
        <div className={`${PAD} pt-16`}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <p className="font-name text-[clamp(3rem,9vw,8.5rem)] font-extrabold leading-[0.9] tracking-[-0.05em]">
              <MaskWords text={profile.name} step={80} />
            </p>
            <p className="pb-3 font-mono text-[11px] uppercase tracking-[0.16em] text-st-mute">Business development · Upwork operations</p>
          </div>
          <div className={`mt-12 grid gap-px border-y border-st-line bg-st-line md:grid-cols-3 ${BLEED}`}>
            <nav aria-label="Footer" className={`bg-st-bg py-5 ${PAD}`}>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Index</p>
              <ol className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2">
                <li>
                  <a href="#top" className="font-mono text-[11px] uppercase tracking-[0.12em] hover:text-st-oxide">
                    <span className="text-st-mute">01</span> Workspace
                  </a>
                </li>
                {SECTIONS.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="font-mono text-[11px] uppercase tracking-[0.12em] hover:text-st-oxide">
                      <span className="text-st-mute">{s.n}</span> {s.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <div className={`bg-st-bg py-5 ${PAD}`}>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Elsewhere</p>
              <ul className="mt-4 space-y-2 font-mono text-[11px] uppercase tracking-[0.12em]">
                {LINKS.map((l) => (
                  <li key={l.k}>
                    <a href={l.href} {...(l.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...(l.dl ? { download: true } : {})} className="hover:text-st-oxide">
                      {l.k === 'Email' || l.k === 'Phone' ? l.v : l.k} {l.ext ? '↗' : ''}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className={`bg-st-bg py-5 ${PAD}`}>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-st-mute">Local time</p>
              <p className="mt-5">
                <DotText text={time ?? '--:--:--'} className="h-[28px] max-w-full lg:h-[36px]" />
                <span className="sr-only">{time ? `${time.slice(0, 5)} in Pakistan` : ''}</span>
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">Pakistan · PKT · UTC+5</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6 font-mono text-[10px] uppercase tracking-[0.12em] text-st-mute">
            <p>© {new Date().getFullYear()} {profile.name}</p>
            <p>Figures: CV and the {REPORT_PERIOD} report · ◌ marks a placeholder</p>
            <p>
              Desk car after{' '}
              <a href={CAR_CREDIT.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-st-ink">
                “{CAR_CREDIT.title}”
              </a>{' '}
              by{' '}
              <a href={CAR_CREDIT.authorUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-st-ink">
                {CAR_CREDIT.author}
              </a>
              , {CAR_CREDIT.license}
            </p>
            <a href="#top" className="text-st-ink hover:text-st-oxide">
              Back to top ↑
            </a>
            <p className="basis-full normal-case tracking-normal">
              Desk models, recoloured and split into parts:{' '}
              {DESK_MODEL_CREDITS.map((c, i) => (
                <span key={c.part}>
                  {i > 0 && ' · '}
                  {c.part}{' '}
                  <a href={c.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-st-ink">
                    “{c.title}”
                  </a>{' '}
                  by {c.author}
                </span>
              ))}
              {' · '}
              <a href={CAR_CREDIT.licenseUrl} target="_blank" rel="noopener noreferrer license" className="underline underline-offset-2 hover:text-st-ink">
                CC BY 4.0
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
