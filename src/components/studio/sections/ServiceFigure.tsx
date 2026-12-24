/**
 * One small moving diagram per service, in the site's line style. Each plays once when its sheet opens and rests
 * on the finished drawing, which is also what reduced motion shows. Decorative: the sheet's text says the same.
 */
const INK = 'rgb(var(--st-ink))', GREEN = 'rgb(var(--st-oxide))', LINE = 'rgb(var(--st-line))', PAPER = 'rgb(var(--st-paper))';
const d = (s: number) => ({ animationDelay: `${s.toFixed(2)}s` });

const FIG = [
  // Lead research: a feed is scanned and a few posts are kept.
  () => (
    <>
      {Array.from({ length: 15 }, (_, i) => {
        const x = 20 + (i % 5) * 76, y = 18 + Math.floor(i / 5) * 42, keep = i === 3 || i === 6 || i === 12;
        return (
          <g key={i}>
            <rect x={x} y={y} width="64" height="30" fill={PAPER} stroke={LINE} />
            <path d={`M${x + 8} ${y + 11}h34M${x + 8} ${y + 19}h22`} stroke={INK} strokeOpacity=".35" />
            {keep && <rect className="fig-pop" style={d(0.5 + (i % 5) * 0.28)} x={x} y={y} width="64" height="30" fill={GREEN} fillOpacity=".14" stroke={GREEN} strokeWidth="1.6" />}
          </g>
        );
      })}
      <line className="fig-scan" x1="404" x2="404" y1="8" y2="142" stroke={GREEN} strokeWidth="1.5" />
    </>
  ),
  // Qualification: four checks, then through.
  () => (
    <>
      {['Fit', 'Scope', 'Budget', 'Competition'].map((t, i) => (
        <g key={t}>
          <rect x={20 + i * 78} y="46" width="66" height="58" fill={PAPER} stroke={LINE} />
          <text x={53 + i * 78} y="124" textAnchor="middle" fontSize="9" fill={INK} fontFamily="monospace">{t}</text>
          <path className="fig-draw" pathLength={1} style={d(0.3 + i * 0.3)} d={`M${40 + i * 78} 76l9 9 17-20`} fill="none" stroke={GREEN} strokeWidth="2.6" />
        </g>
      ))}
      <path className="fig-draw" pathLength={1} style={d(1.4)} d="M336 75h52m-9-8 9 8-9 8" fill="none" stroke={GREEN} strokeWidth="2" />
      <path className="fig-draw" pathLength={1} d="M20 28h304" stroke={INK} strokeOpacity=".5" fill="none" />
    </>
  ),
  // Proposal: the problem goes in first, the plan follows.
  () => (
    <>
      <rect x="110" y="8" width="200" height="136" fill={PAPER} stroke={INK} strokeOpacity=".5" />
      <rect className="fig-wide" x="124" y="22" width="172" height="26" fill={GREEN} fillOpacity=".16" stroke={GREEN} />
      {[62, 74, 86, 104, 116, 128].map((y, i) => (
        <path key={y} className="fig-draw" pathLength={1} style={d(0.5 + i * 0.16)} d={`M124 ${y}h${[172, 150, 110, 168, 130, 60][i]}`} stroke={INK} strokeOpacity=".55" fill="none" />
      ))}
      <text x="20" y="38" fontSize="9" fill={GREEN} fontFamily="monospace">PROBLEM</text>
      <text x="20" y="90" fontSize="9" fill={INK} fontFamily="monospace">PLAN</text>
      <path d="M66 35h44M48 87h62" stroke={LINE} />
    </>
  ),
  // Follow-ups: a thread that keeps getting an answer.
  () => (
    <>
      <path d="M210 8v136" stroke={LINE} />
      {[0, 1, 2, 3].map((i) => {
        const me = i % 2 === 0, y = 12 + i * 34;
        return (
          <g key={i} className="fig-pop" style={d(0.2 + i * 0.4)}>
            <rect x={me ? 40 : 230} y={y} width="150" height="24" fill={me ? GREEN : PAPER} stroke={me ? GREEN : LINE} />
            <path d={`M${me ? 50 : 240} ${y + 9}h${me ? 110 : 84}M${me ? 50 : 240} ${y + 16}h${me ? 70 : 52}`} stroke={me ? PAPER : INK} strokeOpacity=".6" />
            <circle cx="210" cy={y + 12} r="3.5" fill={me ? GREEN : INK} />
          </g>
        );
      })}
    </>
  ),
  // Pipeline: a card crosses the stages.
  () => (
    <>
      {['Invite', 'Bid', 'Thread', 'Discussion'].map((t, i) => (
        <g key={t}>
          <rect x={20 + i * 98} y="26" width="88" height="112" fill="none" stroke={LINE} />
          <text x={20 + i * 98} y="17" fontSize="9" fill={INK} fontFamily="monospace">{t}</text>
          {Array.from({ length: 3 - Math.min(i, 2) }, (_, j) => (
            <rect key={j} x={27 + i * 98} y={34 + (j + (i === 3 ? 1 : 0)) * 32} width="74" height="24" fill={PAPER} stroke={LINE} />
          ))}
        </g>
      ))}
      <rect className="fig-stage" x="321" y="34" width="74" height="24" fill={GREEN} />
    </>
  ),
  // Coordination: client and team, with the message passing through.
  () => (
    <>
      <path d="M96 75h228" stroke={LINE} strokeWidth="1.5" />
      {[['Client', 56, 0], ['Muhammad', 210, 1], ['Team', 364, 0]].map(([t, x, me]) => (
        <g key={t as string}>
          <rect x={(x as number) - 40} y="49" width="80" height="52" fill={me ? GREEN : PAPER} stroke={me ? GREEN : INK} strokeOpacity={me ? 1 : 0.5} />
          <text x={x as number} y="79" textAnchor="middle" fontSize="10" fill={me ? PAPER : INK} fontFamily="monospace">{t}</text>
        </g>
      ))}
      <rect className="fig-pass" x="126" y="70" width="10" height="10" fill={GREEN} />
      <rect className="fig-pass fig-pass--b" x="284" y="70" width="10" height="10" fill={GREEN} />
    </>
  ),
];

export function ServiceFigure({ i }: { i: number }) {
  return (
    <svg viewBox="0 0 420 152" className="fig block w-full border border-st-line bg-st-bg" aria-hidden>
      {FIG[i]()}
    </svg>
  );
}
