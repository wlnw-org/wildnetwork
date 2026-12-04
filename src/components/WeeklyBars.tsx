/** Records per week as small bars (one series, inline SVG, no script). The label is read out by screen readers. */
export default function WeeklyBars({ weeks, label, height = 28, className = "" }: { weeks: number[]; label: string; height?: number; className?: string }) {
  const max = Math.max(1, ...weeks);
  const w = 6, gap = 1.5;
  return (
    <svg viewBox={`0 0 ${Math.max(1, weeks.length) * w} ${height}`} preserveAspectRatio="none" role="img" aria-label={label}
      className={`block w-full ${className}`} style={{ height }}>
      <title>{label}</title>
      <line x1="0" x2={weeks.length * w} y1={height - 0.5} y2={height - 0.5} stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {weeks.map((n, i) => {
        if (!n) return null;
        const h = Math.max(1.5, (n / max) * (height - 2));
        return <rect key={i} x={i * w + gap / 2} y={height - h} width={w - gap} height={h} rx="1" className="fill-cyan-400/80" />;
      })}
    </svg>
  );
}
