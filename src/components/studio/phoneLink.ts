/**
 * A private link between this browser tab and the owner's Android phone (the "Desk link" companion app).
 *
 * How it travels: WebRTC, straight from the phone to this tab over an encrypted data channel (DTLS). No server
 * passes, sees or stores notifications. Pairing is two QR codes: this tab shows its offer, the phone scans it and
 * shows its answer, this tab reads that back (camera or pasted text). A public STUN server is asked only for the
 * network address of each side, so the two can find each other across networks; it sees no content.
 * Both screens show the same check code (from the two encryption fingerprints), to compare before trusting it.
 *
 * Nothing is stored: notifications live in memory while connected and are dropped on disconnect.
 * Loaded only when the owner opens the phone panel.
 */

export type LinkState = 'disconnected' | 'pairing' | 'connected' | 'permission' | 'error';

export type PhoneNote = {
  id: string;
  /** App name as the phone shows it. */
  app: string;
  /** Only when privacy mode is off on the phone (and the app is not one whose content is never sent). */
  title?: string;
  text?: string;
  /** When it was posted (ms since 1970). */
  time: number;
  /** Notifications from this app now showing on the phone. */
  count: number;
};

export type PhoneInfo = {
  model: string;
  android: string;
  sdk: number;
  /** The phone's time zone (IANA id), for its timestamps. */
  zone: string;
};

export type LinkStatus = {
  state: LinkState;
  /** What went wrong, in words (state 'error'). */
  error?: string;
  /** Short code both screens show for the same connection. */
  check?: string;
  phone?: PhoneInfo;
  /** Notification access is on in Android Settings. */
  access: boolean;
  /** Apps chosen on the phone to send to the desk. */
  apps: number;
  /** Message text hidden: app names and counts only. */
  privacy: boolean;
  notes: PhoneNote[];
};

const PREFIX = 'MFD1.';
const STUN: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

/** Text → deflate → base64url (the same on the phone: Deflater(nowrap) + Base64 URL_SAFE). */
export async function packSignal(obj: unknown): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  const zipped = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let bin = '';
  zipped.forEach((b) => (bin += String.fromCharCode(b)));
  return PREFIX + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function unpackSignal<T>(code: string): Promise<T> {
  const s = code.trim();
  if (!s.startsWith(PREFIX)) throw new Error('That is not a Desk link code.');
  const b64 = s.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  return JSON.parse(text) as T;
}

/**
 * What a pairing code carries: only the parts of the connection description that differ each time (one-time ICE
 * login, the encryption fingerprint, the DTLS role and the IPv4/UDP network addresses). The rest is the same for every
 * data-only link and is rebuilt on the other side (the phone does the same), so the QR stays small enough to scan.
 */
export type Compact = { v: 1; r: 'desk' | 'phone'; u: string; p: string; f: string; s: string; c: string[] };

export function compactSdp(sdp: string, r: Compact['r']): Compact {
  const get = (k: string) => {
    const line = sdp.split(/\r?\n/).find((l) => l.startsWith('a=' + k + ':'));
    return line ? line.slice(k.length + 3).trim() : '';
  };
  const c = sdp
    .split(/\r?\n/)
    .filter((l) => l.startsWith('a=candidate:'))
    .map((l) => l.slice('a=candidate:'.length).trim())
    .filter((x) => {
      const f = x.split(' ');
      return f[2]?.toLowerCase() === 'udp' && !f[4]?.includes(':');
    })
    .slice(0, 6);
  return { v: 1, r, u: get('ice-ufrag'), p: get('ice-pwd'), f: (get('fingerprint').split(' ')[1] ?? '').replace(/:/g, ''), s: get('setup'), c };
}

export function expandSdp(k: Compact): string {
  if (!k.u || !k.p || !/^[0-9A-F]{64}$/i.test(k.f)) throw new Error('That code is incomplete.');
  const fp = (k.f.toUpperCase().match(/../g) ?? []).join(':');
  const setup = k.s || (k.r === 'desk' ? 'actpass' : 'active');
  return [
    'v=0',
    'o=- ' + Date.now() + ' 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    ...k.c.map((x) => 'a=candidate:' + x),
    'a=ice-ufrag:' + k.u,
    'a=ice-pwd:' + k.p,
    'a=fingerprint:sha-256 ' + fp,
    'a=setup:' + setup,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
    '',
  ].join('\r\n');
}

const fingerprint = (sdp: string) => /a=fingerprint:\S+ (\S+)/.exec(sdp)?.[1]?.toUpperCase() ?? '';
/** Six digits from both fingerprints (same sum on the phone), shown as "482 913". */
export async function checkCode(offerSdp: string, answerSdp: string): Promise<string> {
  const data = new TextEncoder().encode(fingerprint(offerSdp) + '|' + fingerprint(answerSdp));
  const h = new DataView(await crypto.subtle.digest('SHA-256', data));
  const n = (h.getUint32(0) % 1_000_000).toString().padStart(6, '0');
  return n.slice(0, 3) + ' ' + n.slice(3);
}

type FromPhone =
  | { t: 'hello'; v: 1; model: string; android: string; sdk: number; zone: string; access: boolean; apps: number; privacy: boolean }
  | { t: 'status'; access: boolean; apps: number; privacy: boolean }
  | { t: 'notes'; items: PhoneNote[] }
  | { t: 'bye' };
type ToPhone = { t: 'privacy'; on: boolean } | { t: 'clear' } | { t: 'open'; id: string } | { t: 'bye'; revoke: boolean };

const EMPTY: LinkStatus = { state: 'disconnected', access: false, apps: 0, privacy: true, notes: [] };

export class PhoneLink {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private offerSdp = '';
  private st: LinkStatus = { ...EMPTY };
  private subs = new Set<(s: LinkStatus) => void>();

  status() {
    return this.st;
  }
  subscribe(fn: (s: LinkStatus) => void) {
    this.subs.add(fn);
    fn(this.st);
    return () => void this.subs.delete(fn);
  }
  private set(next: Partial<LinkStatus>) {
    this.st = { ...this.st, ...next };
    // Notifications only ever show while paired and permitted.
    if (this.st.state !== 'connected' || !this.st.access) this.st.notes = [];
    this.subs.forEach((f) => f(this.st));
  }

  /** Start pairing: returns the code for the QR the phone scans. */
  async start(): Promise<string> {
    this.close();
    this.set({ ...EMPTY, state: 'pairing' });
    try {
      const pc = new RTCPeerConnection({ iceServers: STUN });
      this.pc = pc;
      const dc = pc.createDataChannel('desk', { ordered: true });
      this.dc = dc;
      // Open, but nothing is shown until the phone says notification access is on.
      dc.onopen = () => this.set({ state: 'permission' });
      dc.onclose = () => this.lost('The phone closed the link.');
      dc.onmessage = (e) => this.onMessage(e.data);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') this.lost('The connection failed. The two devices could not reach each other; pair again (same Wi-Fi works best).');
        if (pc.connectionState === 'disconnected') this.lost('The connection dropped.');
      };
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      this.offerSdp = pc.localDescription!.sdp;
      return await packSignal(compactSdp(this.offerSdp, 'desk'));
    } catch (e) {
      this.fail(e);
      throw e;
    }
  }

  /** The phone's answer (scanned or pasted). */
  async accept(code: string) {
    const pc = this.pc;
    if (!pc || this.st.state !== 'pairing') throw new Error('Start pairing first.');
    try {
      const a = await unpackSignal<Compact>(code);
      if (a.r !== 'phone') throw new Error('That code is not from the Desk link app.');
      const sdp = expandSdp(a);
      await pc.setRemoteDescription({ type: 'answer', sdp });
      this.set({ check: await checkCode(this.offerSdp, sdp) });
    } catch (e) {
      this.fail(e);
      throw e;
    }
  }

  setPrivacy(on: boolean) {
    this.send({ t: 'privacy', on });
  }
  /** Drop what the desk shows now (the phone also stops sending those). */
  clear() {
    this.send({ t: 'clear' });
    this.set({ notes: [] });
  }
  /** Ask the phone to show a tap-to-open prompt for this notification (Android does not let it open by itself). */
  open(id: string) {
    this.send({ t: 'open', id });
  }
  disconnect() {
    this.send({ t: 'bye', revoke: false });
    this.close();
    this.set({ ...EMPTY });
  }
  /** Disconnect and tell the phone to stop its link service. */
  revoke() {
    this.send({ t: 'bye', revoke: true });
    this.close();
    this.set({ ...EMPTY });
  }

  private send(m: ToPhone) {
    if (this.dc?.readyState === 'open') this.dc.send(JSON.stringify(m));
  }
  private onMessage(data: unknown) {
    let m: FromPhone;
    try {
      m = JSON.parse(String(data));
    } catch {
      return;
    }
    if (m.t === 'hello') {
      this.set({ phone: { model: m.model, android: m.android, sdk: m.sdk, zone: m.zone }, access: m.access, apps: m.apps, privacy: m.privacy, state: m.access ? 'connected' : 'permission' });
    } else if (m.t === 'status') {
      this.set({ access: m.access, apps: m.apps, privacy: m.privacy, state: m.access ? 'connected' : 'permission' });
    } else if (m.t === 'notes' && this.st.state === 'connected' && this.st.access) {
      this.set({ notes: (Array.isArray(m.items) ? m.items : []).filter(okNote).slice(0, 50) });
    } else if (m.t === 'bye') {
      this.close();
      this.set({ ...EMPTY });
    }
  }
  private lost(why: string) {
    if (this.st.state === 'disconnected' || this.st.state === 'error') return;
    this.close();
    this.set({ ...EMPTY, state: 'error', error: why });
  }
  private fail(e: unknown) {
    this.close();
    this.set({ ...EMPTY, state: 'error', error: e instanceof Error ? e.message : 'Something went wrong.' });
  }
  private close() {
    const dc = this.dc, pc = this.pc;
    this.dc = null;
    this.pc = null;
    if (dc) {
      dc.onopen = dc.onclose = dc.onmessage = null;
      try {
        dc.close();
      } catch {}
    }
    if (pc) {
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {}
    }
  }
}

/** Only well-formed notes, with strings kept short. */
function okNote(n: PhoneNote): boolean {
  if (!n || typeof n.id !== 'string' || typeof n.app !== 'string' || typeof n.time !== 'number') return false;
  n.app = n.app.slice(0, 60);
  if (n.title != null) n.title = String(n.title).slice(0, 120);
  if (n.text != null) n.text = String(n.text).slice(0, 400);
  n.count = Math.max(1, Math.min(99, Number(n.count) || 1));
  return true;
}

/** Wait for the network addresses to be gathered (the QR carries them all), at most 4 s. */
function gathered(pc: RTCPeerConnection) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise<void>((done) => {
    const t = setTimeout(done, 4000);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(t);
        done();
      }
    });
  });
}
