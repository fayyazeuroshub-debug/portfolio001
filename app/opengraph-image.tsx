import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { site } from '@/data/site';

export const alt = `${site.name} — ${site.role}, Upwork`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Share preview in the Dealflow Studio palette. Text only: no client names, no figures. */
export default async function OpengraphImage() {
  // Manrope ExtraBold (OFL, assets/fonts/Manrope-OFL.txt): the name's font everywhere on the site. Read at build time.
  const manrope = await readFile(join(process.cwd(), 'assets/fonts/manrope-latin-800-normal.woff'));
  // Passing any font replaces next/og's default, so load that default (Noto Sans, shipped with Next) for all other text.
  const noto = await readFile(join(process.cwd(), 'node_modules/next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf'));
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#ECE8E1', color: '#16181B', padding: '72px 80px', fontFamily: 'Noto Sans' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, letterSpacing: 4, textTransform: 'uppercase', color: '#5C5852' }}>
          <span>The Dealflow Studio</span>
          <span style={{ color: '#9A3A20' }}>Upwork business development</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 84, lineHeight: 1.02, letterSpacing: -2, display: 'flex', flexWrap: 'wrap' }}>
            <span>From job post to&nbsp;</span>
            <span style={{ color: '#9A3A20', fontStyle: 'italic' }}>client conversation.</span>
          </div>
          <div style={{ marginTop: 28, height: 2, width: 160, background: '#9A3A20' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '2px solid #CEC7BB', paddingTop: 28 }}>
          <span style={{ fontSize: 44, fontWeight: 800, fontFamily: 'Manrope', letterSpacing: -1 }}>{site.name}</span>
          <span style={{ fontSize: 24, color: '#5C5852' }}>Lead research · Proposals · Follow-ups · Pipeline</span>
        </div>
      </div>
    ),
    { ...size, fonts: [
      { name: 'Noto Sans', data: noto, weight: 400, style: 'normal' },
      { name: 'Manrope', data: manrope, weight: 800, style: 'normal' },
    ] },
  );
}
