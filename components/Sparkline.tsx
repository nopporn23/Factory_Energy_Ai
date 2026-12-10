'use client';
export default function Sparkline({ data, color, height = 64, fill = true }: { data: number[]; color: string; height?: number; fill?: boolean }) {
  const W = 300;
  if (data.length < 2) return <svg viewBox={`0 0 ${W} ${height}`} className="spark" />;
  const min = Math.min(...data), max = Math.max(...data);
  const pad = (max - min) * 0.15 || 1;
  const lo = min - pad, hi = max + pad;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, height - ((v - lo) / (hi - lo)) * height]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const id = `g${color.replace('#', '')}${height}`;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="spark">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {fill && <path d={`${line} L${W},${height} L0,${height} Z`} fill={`url(#${id})`} />}
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
