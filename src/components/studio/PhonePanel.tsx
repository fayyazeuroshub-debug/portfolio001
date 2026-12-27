'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { LinkStatus, PhoneLink, PhoneNote } from './phoneLink';

/**
 * The desk phone's companion panel (owner only): pair the owner's Android phone with this tab and show its
 * notifications from the apps chosen on the phone. Non-modal, like the other desk panels: Esc or Close returns focus
 * to the phone. Only real notifications appear here, and only while paired and permitted; there is no sample data.
 */

type Props = { onClose: () => void; onContact: () => void };

const STATE_TEXT: Record<LinkStatus['state'], string> = {
  disconnected: 'Disconnected',
  pairing: 'Pairing',
  connected: 'Connected',
  permission: 'Permission needed',
  error: 'Error',
};

export function PhonePanel({ onClose, onContact }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const linkRef = useRef<PhoneLink | null>(null);
  const [s, setS] = useState<LinkStatus | null>(null);
  const [offer, setOffer] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // The link lives with the panel: closing the panel disconnects and drops everything shown.
  useEffect(() => {
    let off = () => {};
    let dead = false;
    import('./phoneLink').then(({ PhoneLink }) => {
      if (dead) return;
      const l = new PhoneLink();
      linkRef.current = l;
      off = l.subscribe(setS);
    });
    ref.current?.querySelector<HTMLElement>('h2')?.focus();
    return () => {
      dead = true;
      off();
      linkRef.current?.disconnect();
      linkRef.current = null;
    };
  }, []);

  const start = async () => {
    const l = linkRef.current;
    if (!l) return;
    setBusy(true);
    setMsg('');
    setPaste('');
    // A code from an earlier attempt must never be on screen: it would pair with nothing.
    setQr(null);
    setOffer(null);
    setScan(false);
    try {
      const code = await l.start();
      setOffer(code);
      const QR = await import('qrcode');
      setQr(await QR.toDataURL(code, { errorCorrectionLevel: 'M', margin: 2, width: 360, color: { dark: '#1b1d1a', light: '#f6f3ed' } }));
    } catch {
      setMsg('Could not start pairing in this browser.');
    } finally {
      setBusy(false);
    }
  };
  const accept = async (code: string) => {
    const l = linkRef.current;
    if (!l || !code.trim()) return;
    setBusy(true);
    try {
      await l.accept(code);
      setScan(false);
      setMsg('Code accepted. Connecting…');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'That code did not work.');
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const st = s?.state ?? 'disconnected';
  // Out of pairing, the old codes go.
  useEffect(() => {
    if (st !== 'pairing') {
      setQr(null);
      setOffer(null);
      setScan(false);
      setPaste('');
    }
    if (st === 'disconnected' || st === 'error') setMsg('');
  }, [st]);
  const btn =
    'inline-flex min-h-11 items-center justify-center gap-1.5 border border-st-ink/25 bg-st-paper px-3 text-[12px] font-medium text-st-ink transition hover:border-st-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-st-oxide disabled:cursor-not-allowed disabled:opacity-45 lg:min-h-9';
  const dark = `${btn} border-st-ink bg-st-ink text-st-paper hover:bg-st-ink/90`;
  const live = st === 'connected' || st === 'permission';
  const when = (n: PhoneNote) => {
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: s?.phone?.zone || undefined, hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }).format(n.time);
    } catch {
      return new Date(n.time).toLocaleString();
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby="phone-panel-title"
      onKeyDown={onKey}
      className="absolute inset-2 z-20 flex flex-col border border-st-ink bg-st-paper text-st-ink shadow-[8px_8px_0_rgba(22,24,27,0.12)] md:inset-auto md:bottom-5 md:right-5 md:top-12 md:w-[min(460px,62%)]"
    >
      <div className="flex flex-none items-center justify-between gap-3 border-b border-st-line px-4 py-2.5">
        <h2 id="phone-panel-title" tabIndex={-1} className="font-mono text-[11px] uppercase tracking-[0.16em] outline-none">
          <span className="text-st-oxide">●</span> Phone · Desk link
        </h2>
        <button type="button" onClick={onClose} className="min-h-11 px-2 font-mono lg:min-h-8 text-[10px] uppercase tracking-[0.14em] text-st-mute hover:text-st-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide">
          Close
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 text-[13px] leading-relaxed" data-lenis-prevent>
        <p className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
          <span aria-hidden className={`h-2 w-2 rounded-full ${st === 'connected' ? 'bg-st-oxide' : st === 'error' ? 'bg-[#b4462b]' : st === 'disconnected' ? 'border border-st-ink/40' : 'bg-[#c9a96a]'}`} />
          <span>{STATE_TEXT[st]}</span>
          {s?.check && live && <span className="text-st-mute normal-case tracking-normal">· check code {s.check}</span>}
        </p>
        <p aria-live="polite" className="sr-only">
          {STATE_TEXT[st]}. {msg}
        </p>

        {st === 'disconnected' && (
          <div className="mt-3 space-y-3">
            <p>Connect your own Android phone to show its notifications here, in this browser tab only.</p>
            <ul className="list-disc space-y-1 pl-5 text-st-mute">
              <li>Needs the Desk link app on the phone, with notification access switched on in Android Settings.</li>
              <li>Nothing is sent until you choose apps in Desk link. Message text stays hidden unless you turn privacy mode off there.</li>
              <li>Phone and tab talk directly, encrypted. No server keeps anything; closing this panel clears it all.</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={dark} onClick={start} disabled={busy}>
                Connect phone
              </button>
              <button type="button" className={btn} onClick={onContact}>
                Open contact
              </button>
            </div>
          </div>
        )}

        {st === 'pairing' && (
          <div className="mt-3 space-y-3">
            <ol className="list-decimal space-y-1 pl-5">
              <li>On the phone, open Desk link and tap <b>Scan desk code</b>, then scan this:</li>
            </ol>
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="Pairing code for the Desk link app (one-time)" className="mx-auto block w-[min(260px,100%)] border border-st-line" />
            ) : (
              <p className="text-st-mute">Making the pairing code…</p>
            )}
            <ol start={2} className="list-decimal space-y-1 pl-5">
              <li>The phone then shows its own code. Read it with this computer&apos;s camera, or paste its text.</li>
            </ol>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => setScan((v) => !v)} aria-pressed={scan} disabled={!offer}>
                {scan ? 'Stop camera' : 'Scan phone code'}
              </button>
              <button type="button" className={btn} onClick={() => linkRef.current?.disconnect()}>
                Cancel
              </button>
            </div>
            {scan && <Scanner onCode={(c) => void accept(c)} onError={(m) => { setScan(false); setMsg(m); }} />}
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-st-mute">Or paste the phone&apos;s code</span>
              <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={3} spellCheck={false} className="mt-1 block w-full border border-st-ink/25 bg-st-paper p-2 font-mono text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide" />
            </label>
            <button type="button" className={btn} onClick={() => void accept(paste)} disabled={busy || !paste.trim()}>
              Use this code
            </button>
            {s?.check && <p>Check code <b className="font-mono">{s.check}</b>: it must match the one on the phone.</p>}
            {msg && <p className="text-st-mute">{msg}</p>}
          </div>
        )}

        {live && s && (
          <div className="mt-3 space-y-3">
            {s.phone && (
              <p className="text-st-mute">
                {s.phone.model} · Android {s.phone.android} (API {s.phone.sdk}) · times in {s.phone.zone}
              </p>
            )}
            {st === 'permission' && <p>Notification access is off on the phone. In Desk link, tap <b>Allow notification access</b> and switch it on in Android Settings.</p>}
            {st === 'connected' && s.apps === 0 && <p>No apps chosen yet. Pick the apps that may show here in Desk link on the phone; until then nothing is sent.</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} aria-pressed={s.privacy} onClick={() => linkRef.current?.setPrivacy(!s.privacy)}>
                Privacy mode {s.privacy ? 'on' : 'off'}
              </button>
              <button type="button" className={btn} onClick={() => linkRef.current?.clear()} disabled={!s.notes.length}>
                Clear
              </button>
              <button type="button" className={btn} onClick={() => linkRef.current?.disconnect()}>
                Disconnect
              </button>
              <button type="button" className={btn} onClick={() => linkRef.current?.revoke()}>
                Revoke
              </button>
            </div>
            <p className="text-[11px] text-st-mute">Privacy mode shows app names and counts only. Revoke also makes the phone forget this desk and stop its link.</p>
            {st === 'connected' && (
              <ul className="divide-y divide-st-line border-y border-st-line" aria-label="Notifications from the phone">
                {s.notes.length === 0 && <li className="py-3 text-st-mute">No notifications from the chosen apps right now.</li>}
                {s.notes.map((n) => (
                  <li key={n.id} className="py-2.5">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">
                        {n.app}
                        {n.count > 1 && <span className="ml-1.5 font-mono text-[10px] text-st-mute">×{n.count}</span>}
                      </span>
                      <time className="font-mono text-[10px] text-st-mute" dateTime={new Date(n.time).toISOString()}>
                        {when(n)}
                      </time>
                    </p>
                    {n.title && <p className="mt-0.5">{n.title}</p>}
                    {n.text && <p className="text-st-mute">{n.text}</p>}
                    <button type="button" className="mt-1 min-h-11 font-mono lg:min-h-8 text-[10px] uppercase tracking-[0.12em] text-st-oxide underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-st-oxide" onClick={() => { linkRef.current?.open(n.id); setMsg(`A tap-to-open prompt for ${n.app} is on your phone.`); }}>
                      Open on phone
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {msg && st === 'connected' && <p className="text-st-mute">{msg}</p>}
          </div>
        )}

        {st === 'error' && (
          <div className="mt-3 space-y-3">
            <p>{s?.error ?? 'Something went wrong.'}</p>
            <button type="button" className={dark} onClick={start} disabled={busy}>
              Pair again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Reads a QR code from this computer's camera (only while open; the camera stops when it closes). */
function Scanner({ onCode, onError }: { onCode: (c: string) => void; onError: (m: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let dead = false;
    const cv = document.createElement('canvas');
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      } catch {
        onError('The camera is not available or permission was refused. Paste the code instead.');
        return;
      }
      if (dead) return stream.getTracks().forEach((t) => t.stop());
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      const jsQR = (await import('jsqr')).default;
      const tick = () => {
        if (dead) return;
        if (v.videoWidth) {
          cv.width = v.videoWidth;
          cv.height = v.videoHeight;
          const g = cv.getContext('2d', { willReadFrequently: true })!;
          g.drawImage(v, 0, 0);
          const hit = jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
          if (hit?.data) {
            onCode(hit.data);
            return;
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <video ref={video} muted playsInline aria-label="Camera view for the phone's code" className="mx-auto block w-[min(260px,100%)] border border-st-line bg-black" />;
}
