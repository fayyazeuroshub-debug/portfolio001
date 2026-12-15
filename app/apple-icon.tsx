import { ImageResponse } from 'next/og';

/** Square 180×180 home-screen icon (iOS crops non-square icons). */
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#16181B', color: '#F7F5F0', fontSize: 84, fontWeight: 800, letterSpacing: -4, fontFamily: 'sans-serif' }}>
        MF
        <div style={{ position: 'absolute', bottom: 34, left: 52, width: 76, height: 6, background: '#D9896B' }} />
      </div>
    ),
    size,
  );
}
