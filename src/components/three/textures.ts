import * as THREE from 'three';
import { dailyLog } from '@/data/report';
import { upworkYearsShort } from '@/data/profile';

/* Procedural canvas textures: no image downloads, crisp at any DPR.
   On-screen numbers come only from the verified report. */

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function toTex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

export function woodTexture() {
  seed = 11;
  const [c, g] = canvas(1024, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#6a4a32');
  grad.addColorStop(0.5, '#5b3f2a');
  grad.addColorStop(1, '#4b3322');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 140; i++) {
    const y = rnd() * 512;
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '40,24,14' : '140,100,66'},${0.06 + rnd() * 0.12})`;
    g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * 0.006 + i) * 6 + (rnd() - 0.5) * 2);
    g.stroke();
  }
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Soft garden bokeh seen through the glass walls. */
export function gardenTexture(evening = false) {
  seed = 3;
  const [c, g] = canvas(1024, 512);
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, evening ? '#2a2a24' : '#e9e2cf');
  sky.addColorStop(0.55, evening ? '#3a3b2a' : '#c9c6a2');
  sky.addColorStop(1, evening ? '#1d2016' : '#59633a');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 1024;
    const y = 140 + rnd() * 380;
    const r = 10 + rnd() * 60;
    const greens = ['94,106,55', '62,71,36', '120,132,80', '76,92,44', '140,150,96'];
    const col = greens[Math.floor(rnd() * greens.length)];
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(${col},${0.35 + rnd() * 0.4})`);
    rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 40; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 300;
    const r = 4 + rnd() * 16;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(255,236,190,0.55)');
    rg.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return toTex(c);
}

type PanelKind = 'overview' | 'bids' | 'pipeline' | 'invites' | 'ai' | 'analytics';

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Transparent HUD-style dashboard drawn onto a canvas. */
export function panelTexture(kind: PanelKind, opts: { dark?: boolean; opaque?: boolean } = {}) {
  const [c, g] = canvas(1024, 640);
  const ink = opts.dark ? 'rgba(240,232,214,' : 'rgba(250,244,230,';
  const gold = '#d9bd84';
  const olive = '#a9b878';
  if (opts.opaque) {
    const bg = g.createLinearGradient(0, 0, 1024, 640);
    bg.addColorStop(0, '#1d1f22');
    bg.addColorStop(1, '#141517');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 640);
  } else {
    g.fillStyle = 'rgba(30,28,24,0.28)';
    roundRect(g, 4, 4, 1016, 632, 36);
    g.fill();
    g.strokeStyle = 'rgba(226,204,156,0.55)';
    g.lineWidth = 3;
    g.stroke();
  }
  g.font = '600 30px Inter, system-ui, sans-serif';
  g.fillStyle = ink + '0.95)';
  const titles: Record<PanelKind, string> = {
    overview: 'Operations Overview',
    bids: 'Bids · 15–27 Aug 2026',
    pipeline: 'Client Pipeline · demo',
    invites: 'Invitation management',
    ai: 'AI Research Lab',
    analytics: 'Follow-ups · 15–27 Aug 2026',
  };
  g.fillText(titles[kind], 48, 72);
  g.fillStyle = gold;
  g.fillRect(48, 92, 60, 3);

  const chartArea = { x: 48, y: 140, w: 928, h: 420 };
  const series = (k: 'bids' | 'invites' | 'followUps') => dailyLog.map((d) => d[k] ?? 0);

  if (kind === 'bids' || kind === 'invites') {
    const vals = series(kind);
    const max = Math.max(...vals) * 1.15;
    const bw = chartArea.w / vals.length;
    vals.forEach((v, i) => {
      const h = (v / max) * chartArea.h;
      const grad = g.createLinearGradient(0, chartArea.y + chartArea.h - h, 0, chartArea.y + chartArea.h);
      grad.addColorStop(0, kind === 'bids' ? gold : olive);
      grad.addColorStop(1, 'rgba(255,255,255,0.05)');
      g.fillStyle = grad;
      roundRect(g, chartArea.x + i * bw + bw * 0.2, chartArea.y + chartArea.h - h, bw * 0.6, h, 8);
      g.fill();
      g.fillStyle = ink + '0.7)';
      g.font = '500 20px Inter, system-ui, sans-serif';
      g.fillText(dailyLog[i].date.split(' ')[0], chartArea.x + i * bw + bw * 0.28, chartArea.y + chartArea.h + 34);
    });
    g.font = '300 64px Georgia, serif';
    g.fillStyle = ink + '0.95)';
    g.fillText(kind === 'bids' ? '59' : upworkYearsShort, kind === 'bids' ? 830 : 770, 76);
  } else if (kind === 'analytics') {
    const vals = series('followUps');
    const max = 30;
    g.strokeStyle = gold;
    g.lineWidth = 5;
    g.beginPath();
    vals.forEach((v, i) => {
      const x = chartArea.x + (chartArea.w * i) / (vals.length - 1);
      const y = chartArea.y + chartArea.h - (v / max) * chartArea.h;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.stroke();
    vals.forEach((v, i) => {
      const x = chartArea.x + (chartArea.w * i) / (vals.length - 1);
      const y = chartArea.y + chartArea.h - (v / max) * chartArea.h;
      g.fillStyle = '#f5e6c4';
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
    });
    g.font = '300 64px Georgia, serif';
    g.fillStyle = ink + '0.95)';
    g.fillText('160+', 790, 76);
  } else if (kind === 'pipeline') {
    const stages = ['Prospect', 'Contacted', 'Discussion', 'Test task', 'Won'];
    stages.forEach((s, i) => {
      const x = 48 + i * 188;
      g.fillStyle = 'rgba(255,255,255,0.06)';
      roundRect(g, x, 140, 172, 430, 18);
      g.fill();
      g.fillStyle = ink + '0.8)';
      g.font = '600 20px Inter, system-ui, sans-serif';
      g.fillText(s, x + 16, 176);
      const n = [3, 2, 3, 2, 1][i];
      for (let k = 0; k < n; k++) {
        g.fillStyle = k === 0 && i === 2 ? 'rgba(217,189,132,0.55)' : 'rgba(255,255,255,0.13)';
        roundRect(g, x + 14, 200 + k * 96, 144, 80, 12);
        g.fill();
        g.fillStyle = ink + '0.35)';
        g.fillRect(x + 28, 222 + k * 96, 90, 8);
        g.fillRect(x + 28, 242 + k * 96, 60, 8);
      }
    });
  } else if (kind === 'ai') {
    const nodes = [
      [160, 330], [380, 210], [380, 450], [620, 330], [860, 330],
    ];
    g.strokeStyle = 'rgba(217,189,132,0.8)';
    g.lineWidth = 4;
    [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]].forEach(([a, b]) => {
      g.beginPath();
      g.moveTo(nodes[a][0], nodes[a][1]);
      g.bezierCurveTo(nodes[a][0] + 120, nodes[a][1], nodes[b][0] - 120, nodes[b][1], nodes[b][0], nodes[b][1]);
      g.stroke();
    });
    const labels = ['Invite', 'Fit check', 'CRM log', 'AI draft', 'Follow-up'];
    nodes.forEach(([x, y], i) => {
      g.fillStyle = i === 3 ? 'rgba(217,189,132,0.9)' : 'rgba(255,255,255,0.16)';
      roundRect(g, x - 80, y - 36, 160, 72, 16);
      g.fill();
      g.fillStyle = i === 3 ? '#1d1a14' : ink + '0.9)';
      g.font = '600 22px Inter, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(labels[i], x, y + 8);
      g.textAlign = 'left';
    });
  } else {
    // overview
    const tiles = [
      ['59', 'Bids'],
      [upworkYearsShort, 'Upwork invitations'],
      ['160+', 'Follow-ups'],
      ['9', 'Profiles'],
    ];
    tiles.forEach(([v, l], i) => {
      const x = 48 + (i % 2) * 470;
      const y = 140 + Math.floor(i / 2) * 150;
      g.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(g, x, y, 450, 130, 18);
      g.fill();
      g.font = '300 60px Georgia, serif';
      g.fillStyle = i === 0 ? gold : ink + '0.95)';
      g.fillText(v, x + 24, y + 76);
      g.font = '500 22px Inter, system-ui, sans-serif';
      g.fillStyle = ink + '0.7)';
      g.fillText(l, x + 24, y + 112);
    });
    const vals = series('bids');
    vals.forEach((v, i) => {
      g.fillStyle = i % 2 ? olive : gold;
      roundRect(g, 48 + i * 92, 560 - v * 9, 60, v * 9, 6);
      g.fill();
    });
    g.font = '500 18px Inter, system-ui, sans-serif';
    g.fillStyle = ink + '0.55)';
    g.fillText('Verified snapshot · 15–27 Aug 2026', 640, 72);
  }
  return toTex(c);
}

/** Soft radial glow sprite. */
export function glowTexture(color = '255,214,150') {
  const [c, g] = canvas(128, 128);
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, `rgba(${color},1)`);
  rg.addColorStop(0.25, `rgba(${color},0.5)`);
  rg.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  return toTex(c);
}
