'use client';

import { useState } from 'react';
import { profile } from '@/data/profile';
import { uid } from '@/lib/store';
import { useOutbox } from './ops/state';

const TOPICS = ['Business development role', 'Upwork operations support', 'Client acquisition project', 'AI research collaboration', 'Something else'];

/** Validated contact form. Sending opens the visitor's own mail app with the
 *  message pre-filled (no server, no third-party form service). A copy is kept
 *  in this browser so the visitor can resend. */
/** `studio`: square, ink-and-paper styling for the Dealflow Studio page (dark only). */
export function ContactForm({ dark = false, studio = false }: { dark?: boolean; studio?: boolean }) {
  const [outbox, setOutbox] = useOutbox();
  const [f, setF] = useState({ name: '', email: '', topic: TOPICS[0], message: '', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'opened'>('idle');
  const [copied, setCopied] = useState(false);

  const validate = () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email address.';
    if (f.message.trim().length < 15) e.message = 'Please write at least 15 characters.';
    setErrors(e);
    // Move keyboard and screen-reader focus to the first field that needs fixing.
    const first = (['name', 'email', 'message'] as const).find((k) => e[k]);
    if (first) requestAnimationFrame(() => document.getElementById(`cf-${first}`)?.focus());
    return !Object.keys(e).length;
  };

  const mailto = (m: { name: string; email: string; topic: string; message: string }) =>
    `mailto:${profile.email}?subject=${encodeURIComponent(`[Portfolio] ${m.topic} — ${m.name}`)}&body=${encodeURIComponent(`${m.message}\n\n— ${m.name}\n${m.email}`)}`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (f.website) return; // honeypot
    if (!validate()) return;
    const msg = { id: uid(), name: f.name.trim(), email: f.email.trim(), topic: f.topic, message: f.message.trim(), at: new Date().toISOString() };
    setOutbox((a) => [msg, ...a].slice(0, 10));
    window.location.href = mailto(msg);
    setStatus('opened');
    setF({ name: '', email: '', topic: TOPICS[0], message: '', website: '' });
  };

  const fieldCls = studio
    ? 'w-full border border-white/20 bg-white/[0.04] px-3 py-2.5 text-sm text-[#f7f5f0] outline-none placeholder:text-white/55 focus:border-[#f7f5f0] focus:ring-1 focus:ring-[#f7f5f0]/40'
    : dark
      ? 'w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-[#efe9dd] outline-none placeholder:text-white/55 focus:border-gold focus:ring-2 focus:ring-gold/20'
      : 'field py-2.5';
  const labelCls = `mb-1 block text-xs font-medium ${dark ? 'text-[#a49c8e]' : 'text-muted'}`;
  const errCls = 'mt-1 text-xs text-[#e2876a]';

  return (
    <div>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className={labelCls}>Name</span>
            <input id="cf-name" className={fieldCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'err-name' : undefined} autoComplete="name" />
            {errors.name && <p id="err-name" className={errCls}>{errors.name}</p>}
          </label>
          <label>
            <span className={labelCls}>Email</span>
            <input id="cf-email" type="email" className={fieldCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'err-email' : undefined} autoComplete="email" />
            {errors.email && <p id="err-email" className={errCls}>{errors.email}</p>}
          </label>
        </div>
        <label className="block">
          <span className={labelCls}>Topic</span>
          <select className={fieldCls} value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>
            {TOPICS.map((t) => (
              <option key={t} className="text-ink">{t}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelCls}>Message</span>
          <textarea id="cf-message" className={`${fieldCls} min-h-[140px]`} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'err-msg' : undefined} />
          {errors.message && <p id="err-msg" className={errCls}>{errors.message}</p>}
        </label>
        <input tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} aria-hidden />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={studio ? 'bg-[#f7f5f0] px-5 py-2.5 text-sm font-medium text-[#16181b] transition hover:bg-white' : dark ? 'btn-gold' : 'btn-dark'}>
            Send message
          </button>
          <button
            type="button"
            className={`btn ${dark ? 'border border-white/15 text-[#efe9dd] hover:bg-white/10' : 'btn-ghost'}`}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(profile.email);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              } catch {
                window.location.href = `mailto:${profile.email}`; // clipboard blocked: open the mail app instead
              }
            }}
          >
            {copied ? 'Email copied ✓' : 'Copy email address'}
          </button>
        </div>
        <p className={`text-[11px] ${dark ? 'text-[#a49c8e]' : 'text-muted'}`} role="status">
          {status === 'opened'
            ? 'Your mail app should now be open with the message ready to send. If nothing opened, copy the email address above.'
            : 'Sending opens your own email app with the message pre-filled. This site has no server and stores nothing except a local copy in your browser.'}
        </p>
      </form>
      {outbox.length > 0 && (
        <div className={`mt-6 rounded-xl p-4 ${dark ? 'bg-white/5' : 'bg-ivory'}`}>
          <div className="flex items-center justify-between">
            <p className={`text-xs font-semibold ${dark ? 'text-[#efe9dd]' : 'text-ink'}`}>Your drafts on this device</p>
            <button type="button" className={`btn-sm ${dark ? 'text-[#a49c8e] hover:text-white' : 'text-muted hover:text-ink'}`} onClick={() => setOutbox([])}>
              Clear
            </button>
          </div>
          <ul className="mt-2 space-y-1.5">
            {outbox.map((m) => (
              <li key={m.id} className={`flex items-center justify-between gap-2 text-xs ${dark ? 'text-[#a49c8e]' : 'text-muted'}`}>
                <span className="truncate">
                  {new Date(m.at).toLocaleDateString('en-GB')} · {m.topic}
                </span>
                <a className="underline" href={mailto(m)}>
                  Re-open
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
