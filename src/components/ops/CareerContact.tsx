'use client';

import { careerLabel, education, monthsBetween, roles } from '@/data/profile';
import { ContactForm } from '../ContactForm';
import { profile } from '@/data/profile';
import { ModuleHeader } from './ui';

export function CareerModule() {
  return (
    <div>
      <ModuleHeader n="10" title="Career & experience" desc={`${careerLabel} of professional experience, Jan 2023 – present. Currently at EurosHub.`} tag="cv" />
      <ol className="relative ml-3 border-l border-[var(--line)]">
        {roles.map((r) => (
          <li key={r.id} className="mb-8 ml-6">
            <span className="absolute -left-[7px] mt-1.5 h-3.5 w-3.5 rounded-full border-2 border-paper bg-olive" />
            <p className="eyebrow text-gold-deep">
              {r.label} · {monthsBetween(r.start, r.end)} months
            </p>
            <p className="mt-1 font-display text-2xl text-ink">
              {r.role} <span className="text-muted">· {r.org}</span>
            </p>
            <p className="mt-2 max-w-2xl text-sm text-ink/80">{r.summary}</p>
            <ul className="mt-3 grid max-w-3xl gap-1.5 sm:grid-cols-2">
              {r.responsibilities.map((x) => (
                <li key={x} className="flex gap-2 text-xs text-ink/75">
                  <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-gold" />
                  {x}
                </li>
              ))}
            </ul>
          </li>
        ))}
        <li className="ml-6">
          <span className="absolute -left-[7px] mt-1.5 h-3.5 w-3.5 rounded-full border-2 border-paper bg-sand" />
          <p className="eyebrow text-gold-deep">{education.period}</p>
          <p className="mt-1 font-display text-2xl text-ink">{education.degree}</p>
          <p className="text-sm text-muted">{education.school}</p>
        </li>
      </ol>
      <a href="#career" className="btn-ghost mt-4">
        Open the full career section ↑
      </a>
    </div>
  );
}

export function ContactModule() {
  return (
    <div>
      <ModuleHeader n="12" title="Contact" desc="Reach Muhammad directly. The form opens your mail app; nothing is sent through a third party." tag="cv" />
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ContactForm />
        </div>
        <dl className="space-y-4 lg:col-span-2">
          {[
            ['Email', profile.email, `mailto:${profile.email}`],
            ['Phone / WhatsApp', profile.phone, `tel:${profile.phone.replace(/\s/g, '')}`],
            ['LinkedIn', 'muhammad-ffayyaz', profile.linkedin],
            ['Location', `${profile.location} (GMT+5)`, ''],
          ].map(([k, v, href]) => (
            <div key={k} className="rounded-xl border border-[var(--line)] bg-white/60 p-4">
              <dt className="eyebrow text-muted">{k}</dt>
              <dd className="mt-1 text-sm text-ink">
                {href ? (
                  <a href={href} className="underline-offset-4 hover:underline" target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
                    {v}
                  </a>
                ) : (
                  v
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
