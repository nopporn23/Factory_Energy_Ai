'use client';
import { useId, useState } from 'react';
import { ChartFrame, TipRows, useTip } from './ChartFrame';
import { clamp, labelEvery, niceTicks, nf, nfAxis, runs, smoothPath } from './util';

export interface LineSeries { key: string; name: string; color: string; values: (number | null)[]; area?: boolean; dash?: string; width?: number }
export interface RefLine { value: number; label: string; color: string; dash?: string; /** ไม่วาดป้ายในกราฟ (ใช้ Legend แทน) */ hideLabel?: boolean }
export interface AreaLineProps {
  xLabels: string[]; series: LineSeries[]; unit: string; dec?: number; h?: number; label: string;
  refs?: RefLine[]; yZero?: boolean; points?: boolean; smooth?: boolean; xLabelW?: number;
  /** หัวข้อใน Tooltip ของแต่ละจุด (ค่าเริ่มต้น = xLabels[i]) */ tipTitle?: (i: number) => string;
}

function Inner({ w, h, p }: { w: number; h: number; p: AreaLineProps }) {
  const tip = useTip(); const uid = useId().replace(/:/g, '');
  const [hi, setHi] = useState<number | null>(null);
  const { xLabels, series, unit, refs = [], yZero = true, points = false, smooth = true } = p; const dec = p.dec ?? 0;
  const n = xLabels.length;
  const all = series.flatMap((s) => s.values).filter((v): v is number => v != null && Number.isFinite(v));
  const lo0 = Math.min(...all, ...refs.map((r) => r.value)), hi0 = Math.max(...all, ...refs.map((r) => r.value));
  const pad = (hi0 - lo0) * 0.08 || Math.abs(hi0) * 0.05 || 1;
  const sc = niceTicks(yZero ? Math.min(0, lo0) : lo0 - pad, hi0 + pad, 5);
  const ML = 8 + Math.max(...sc.ticks.map((t) => nfAxis(t, sc.step).length)) * 6.6, MR = 10, MT = 12, MB = 24;
  const pw = Math.max(20, w - ML - MR), ph = h - MT - MB;
  const x = (i: number) => ML + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
  const y = (v: number) => MT + ph - ((v - sc.lo) / (sc.hi - sc.lo || 1)) * ph;
  const every = labelEvery(n, pw, p.xLabelW ?? 46);

  const upd = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const px = e.clientX - r.left;
    const i = clamp(Math.round(n === 1 ? 0 : (px / r.width) * (n - 1)), 0, n - 1); setHi(i);
    tip.show({ clientX: r.left + (n === 1 ? r.width / 2 : (i / (n - 1)) * r.width), clientY: e.clientY },
      <TipRows title={p.tipTitle ? p.tipTitle(i) : xLabels[i]} rows={series.map((s) => ({ color: s.color, name: s.name, value: s.values[i] == null ? '—' : `${nf(s.values[i]!, dec)} ${unit}` }))} />);
  };
  const clear = () => { setHi(null); tip.hide(); };

  return (
    <g>
      <defs>{series.filter((s) => s.area).map((s) => (
        <linearGradient key={s.key} id={`g${uid}${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity=".42" /><stop offset="1" stopColor={s.color} stopOpacity=".02" /></linearGradient>
      ))}</defs>
      {sc.ticks.map((t) => (
        <g key={t}><line className="ch-grid" x1={ML} x2={w - MR} y1={y(t)} y2={y(t)} /><text className="ch-tick" x={ML - 6} y={y(t) + 4} textAnchor="end">{nfAxis(t, sc.step)}</text></g>
      ))}
      {xLabels.map((l, i) => (i % every === 0 && i <= n - 1 ? <text key={i} className="ch-tick" x={x(i)} y={h - 6} textAnchor={n > 1 && i === 0 ? 'start' : i === n - 1 && n > 1 && every === 1 ? 'end' : 'middle'}>{l}</text> : null))}
      {series.map((s) => runs(s.values).map((idx, k) => {
        const pts = idx.map((i) => [x(i), y(s.values[i]!)] as [number, number]);
        const d = smooth ? smoothPath(pts) : pts.map((q, j) => `${j ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('');
        const dArea = pts.length > 1 ? `${d}L${pts[pts.length - 1][0].toFixed(1)},${y(Math.max(sc.lo, Math.min(0, sc.hi)))}L${pts[0][0].toFixed(1)},${y(Math.max(sc.lo, Math.min(0, sc.hi)))}Z` : '';
        return (
          <g key={`${s.key}${k}`}>
            {s.area && dArea && <path className="ch-area" d={dArea} fill={`url(#g${uid}${s.key})`} />}
            <path className={s.dash ? 'ch-fade' : 'ch-line'} pathLength={s.dash ? undefined : 1} d={d} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeDasharray={s.dash} strokeLinecap="round" strokeLinejoin="round" />
            {(points || pts.length === 1) && pts.map((q, j) => <circle key={j} className="ch-fade" cx={q[0]} cy={q[1]} r={3.2} fill={s.color} stroke="var(--bg)" strokeWidth={1.5} />)}
          </g>
        );
      }))}
      {refs.map((r) => {
        // วางป้ายฝั่งที่เส้นข้อมูลอยู่ไกลกว่า เพื่อไม่ทับเส้น
        const v0 = series[0]?.values.find((v) => v != null), v1 = [...(series[0]?.values ?? [])].reverse().find((v) => v != null);
        const dL = v0 == null ? 99 : Math.abs(y(v0) - y(r.value)), dR = v1 == null ? 99 : Math.abs(y(v1) - y(r.value));
        const left = dL > dR;
        return (
          <g key={r.label}><line x1={ML} x2={w - MR} y1={y(r.value)} y2={y(r.value)} stroke={r.color} strokeWidth={1.5} strokeDasharray={r.dash ?? '6 4'} />
            {!r.hideLabel && <text className="ch-ref-t ch-halo" x={left ? ML + 4 : w - MR - 2} y={y(r.value) - 5} textAnchor={left ? 'start' : 'end'} fill={r.color}>{r.label}</text>}</g>
        );
      })}
      {hi != null && (
        <g>
          <line className="ch-cross" x1={x(hi)} x2={x(hi)} y1={MT} y2={MT + ph} />
          {series.map((s) => s.values[hi] != null && <circle key={s.key} className="ch-dot" cx={x(hi)} cy={y(s.values[hi]!)} r={4.5} fill={s.color} />)}
        </g>
      )}
      <rect className="ch-hit" x={ML} y={MT} width={pw} height={ph} onPointerMove={(e) => e.pointerType === 'mouse' && upd(e)} onPointerDown={upd} onPointerLeave={(e) => e.pointerType === 'mouse' && clear()} />
    </g>
  );
}

export default function AreaLine(p: AreaLineProps) {
  return <ChartFrame h={p.h ?? 240} label={p.label}>{(w, h) => <Inner w={w} h={h} p={p} />}</ChartFrame>;
}
