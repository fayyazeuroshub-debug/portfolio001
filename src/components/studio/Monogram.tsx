/**
 * MF monogram: a high-contrast serif M whose heavy right stem is also the stem of the F,
 * with a thin green trend line rising under the F (a pipeline moving forward) ending in a small square.
 * Original artwork. Ink follows currentColor; the accent is the site green.
 */
export function Monogram({ className = '', title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 47 26" className={`mf-mono ${className}`} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <g fill="currentColor">
        {/* M */}
        <rect x="4.2" y="3" width="1.15" height="20" />
        <rect x="2.1" y="22.15" width="5.4" height="0.85" />
        <rect x="2.6" y="3" width="2.2" height="0.85" />
        <polygon points="4.2,3 8.3,3 14.7,19.4 13.5,23 12.8,23" />
        <polygon points="12.9,23 14.1,23 21.5,5.3 20.6,3" />
        {/* shared stem */}
        <rect x="20.6" y="3" width="3.4" height="20" />
        <rect x="18.6" y="22.15" width="7.6" height="0.85" />
        {/* F */}
        <rect x="24" y="3" width="12.2" height="1.05" />
        <polygon points="35.1,3 36.2,3 36.2,8.4 35.7,8.4" />
        <rect x="24" y="12.35" width="7.6" height="1.05" />
        <rect x="31" y="10.4" width="0.9" height="5" />
      </g>
      {/* trend line */}
      <polyline className="mf-mono-line" points="27.2,21.2 31.6,18.4 34.6,19.6 41.4,12.6" fill="none" stroke="#1F5A43" strokeWidth="1.1" strokeLinecap="square" strokeLinejoin="miter" pathLength={1} />
      <rect className="mf-mono-tip" x="41.1" y="10.2" width="2.5" height="2.5" fill="#1F5A43" />
    </svg>
  );
}
