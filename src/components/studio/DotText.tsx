/* ---------- Dot-matrix figures ---------- */

/** 5 × 7 dots, one row per entry, read as 5-bit numbers. */
const DOTS: Record<string, number[]> = {
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [14, 17, 1, 6, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  ':': [0, 4, 4, 0, 4, 4, 0],
  '-': [0, 0, 0, 31, 0, 0, 0],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '/': [1, 1, 2, 4, 8, 16, 16],
  '%': [24, 25, 2, 4, 8, 19, 3],
};

/** Figures drawn from small squares: the opening percentage and the footer clock. */
export function DotText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${text.length * 6 - 1} 7`} className={`w-auto flex-none ${className}`} aria-hidden fill="currentColor">
      {[...text].map((c, i) => (DOTS[c] ?? []).map((row, y) => [0, 1, 2, 3, 4].map((x) => (row >> (4 - x)) & 1 ? <rect key={`${i}-${x}-${y}`} x={i * 6 + x + 0.07} y={y + 0.07} width={0.86} height={0.86} /> : null)))}
    </svg>
  );
}
