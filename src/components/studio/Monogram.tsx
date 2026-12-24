/**
 * MF monogram, "folded proposal": the M is a folded sheet (its middle fold in shade) and the last fold
 * turns green and opens into the F. Every slanted edge shares one 2:1 angle. Original artwork.
 * Ink follows currentColor. The favicon (public/favicon.svg) and app/apple-icon.tsx use the same shapes.
 */
export function Monogram({ className = '', title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 46 32" className={`mf-mono ${className}`} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path className="mf-mono-fold" d="M21 0H25L22 6V12L14 28L10.5 21Z" fill="currentColor" opacity="0.6" />
      <path d="M0 0H7L17.5 21L14 28L6.4 12.8V32H0Z" fill="currentColor" />
      <path className="mf-mono-f" d="M22 0H46L43 6H28.4V13H40L37 19H28.4V32H22Z" fill="rgb(var(--st-oxide))" />
    </svg>
  );
}
