import { ImageResponse } from 'next/og';
import { LogoFull } from '@/components/studio/logoFull';

/** Square 180×180 home-screen icon (iOS crops non-square icons). Full cut of the logo. */
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#17402F' }}>
        <LogoFull width={132} />
      </div>
    ),
    size,
  );
}
