import { ImageResponse } from 'next/og';

/** Square 180×180 home-screen icon (iOS crops non-square icons). Same shapes as Monogram.tsx. */
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1B1D1A' }}>
        <svg width="124" height="86" viewBox="0 0 46 32">
          <path d="M21 0H25L22 6V12L14 28L10.5 21Z" fill="#A5A59F" />
          <path d="M0 0H7L17.5 21L14 28L6.4 12.8V32H0Z" fill="#F9F7F2" />
          <path d="M22 0H46L43 6H28.4V13H40L37 19H28.4V32H22Z" fill="#7DBB9C" />
        </svg>
      </div>
    ),
    size,
  );
}
