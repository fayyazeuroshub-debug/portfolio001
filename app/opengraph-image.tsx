import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { LogoFull } from '@/components/studio/logoFull';
import { site } from '@/data/site';

export const alt = `${site.name} — ${site.role}, Upwork`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Share preview: the logo, name and services on deep green: no client names, no figures. */
export default async function OpengraphImage() {
  // Manrope ExtraBold (OFL, assets/fonts/Manrope-OFL.txt): the name's font everywhere on the site. Read at build time.
  const manrope = await readFile(join(process.cwd(), 'assets/fonts/manrope-latin-800-normal.woff'));
  // Passing any font replaces next/og's default, so load that default (Noto Sans, shipped with Next) for all other text.
  const noto = await readFile(join(process.cwd(), 'node_modules/next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf'));
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#17402F', color: '#F2EFE8', fontFamily: 'Noto Sans' }}>
        <LogoFull width={400} />
        <div style={{ marginTop: 44, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span style={{ fontSize: 70, lineHeight: 1, fontWeight: 800, fontFamily: 'Manrope', letterSpacing: -3 }}>{site.name}</span>
          <span style={{ marginTop: 20, fontSize: 32, lineHeight: 1, color: '#76BE9C' }}>Business Development</span>
        </div>
        <span style={{ marginTop: 36, fontSize: 22, color: '#C9D6CC' }}>Lead research · Proposals · Follow-ups · Pipeline</span>
      </div>
    ),
    { ...size, fonts: [
      { name: 'Noto Sans', data: noto, weight: 400, style: 'normal' },
      { name: 'Manrope', data: manrope, weight: 800, style: 'normal' },
    ] },
  );
}
