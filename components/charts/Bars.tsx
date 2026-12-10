'use client';
import { useState, type ReactNode } from 'react';
import { ChartFrame, TipRows, useTip } from './ChartFrame';
import { clamp, labelEvery, niceTicks, nf, nfAxis } from './util';
import type { RefLine } from './AreaLine';

export interface BarSeries { key: string; name: string; color: string; values: number[] }
export interface BarsProps {
  cats: string[]; series: BarSeries[]; mode?: 'grouped' | 'stacked'; unit: string; dec?: number; h?: number; label: string;
  refs?: RefLine[]; highlight?: number; /** สีรายแท่ง (เช่น เน้นค่าสูงสุด) */ barColor?: (si: number, i: number) => string | undefined;
  tipTitle?: (i: number) => string; tipExtra?: (i: number) => ReactNode; xLabelW?: number; showTotal?: boolean;
  /** ป้ายค่าเหนือแท่งที่เน้น */ valueLabel?: boolean;
}

function Inner({ w, h, p }: { w: number; h: number; p: BarsProps }) {
  const tip = useTip(); const [hi, setHi] = useState<number | null>(null);
  const { cats, series, unit, mode = 'grouped', refs = [] } = p; const dec = p.dec ?? 0; const n = cats.length;
  const tot = (i: number) => series.reduce((a, s) => a + (s.values[i] ?? 0), 0);
  const maxV = Math.max(...(mode === 'stacked' ? cats.map((_, i) => tot(i)) : series.flatMap((s) => s.values)), ...refs.map((r) => r.value), 0);
  const sc = niceTicks(0, maxV * 1.06 || 1, 5);
  const ML = 8 + Math.max(...sc.ticks.map((t) => nfAxis(t, sc.step).length)) * 6.6, MR = 8, MT = 14, MB = 24;
  const pw = Math.max(20, w - ML - MR), ph = h - MT - MB;
  const step = pw / n, gap = Math.min(10, step * 0.22), bw = step - gap;
  const y = (v: number) => MT + ph - (v / (sc.hi || 1)) * ph;
  const sw = mode === 'grouped' ? Math.max(2, (bw - (series.length - 1) * 2) / series.length) : bw;
  const every = labelEvery(n, pw, p.xLabelW ?? 40);

  const upd = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const i = clamp(Math.floor(((e.clientX - r.left) / r.width) * n), 0, n - 1); setHi(i);
    const rows = series.map((s) => ({ color: s.color, name: s.name, value: `${nf(s.values[i], dec)} ${unit}` }));
    if (mode === 'stacked' && series.length > 1) rows.push({ color: '', name: 'รวม', value: `${nf(tot(i), dec)} ${unit}` });
    tip.show({ clientX: r.left + (i + 0.5) * step, clientY: e.clientY }, <TipRows title={p.tipTitle ? p.tipTitle(i) : cats[i]} rows={rows} sub={p.tipExtra?.(i)} />);
  };
  return (
    <g>
      {sc.ticks.map((t) => <g key={t}><line className="ch-grid" x1={ML} x2={w - MR} y1={y(t)} y2={y(t)} /><text className="ch-tick" x={ML - 6} y={y(t) + 4} textAnchor="end">{nfAxis(t, sc.step)}</text></g>)}
      {cats.map((c, i) => (i % every === 0 ? <text key={i} className="ch-tick" x={ML + (i + 0.5) * step} y={h - 6} textAnchor="middle">{c}</text> : null))}
      {cats.map((_, i) => {
        const x0 = ML + i * step + gap / 2; let acc = 0;
        return (
          <g key={i} opacity={hi == null || hi === i ? 1 : 0.55} className="ch-hl">
            {series.map((s, si) => {
              const v = Math.max(0, s.values[i] ?? 0); const col = p.barColor?.(si, i) ?? s.color;
              const bx = mode === 'stacked' ? x0 : x0 + si * (sw + 2); const y1 = mode === 'stacked' ? y(acc + v) : y(v); const hh = mode === 'stacked' ? y(acc) - y(acc + v) : y(0) - y(v); acc += v;
              return <rect key={s.key} className="ch-bar" style={{ ['--i' as string]: i }} x={bx} y={y1} width={sw} height={Math.max(0, hh)} rx={Math.min(3, sw / 2)} fill={col} stroke={p.highlight === i ? '#fff' : 'none'} strokeWidth={p.highlight === i ? 1.2 : 0} />;
            })}
            {p.valueLabel && p.highlight === i && <text className="ch-lbl" x={x0 + bw / 2} y={y(mode === 'stacked' ? tot(i) : Math.max(...series.map((s) => s.values[i]))) - 5} textAnchor="middle">{nf(mode === 'stacked' ? tot(i) : Math.max(...series.map((s) => s.values[i])), dec)}</text>}
          </g>
        );
      })}
      {refs.map((r) => <g key={r.label}><line x1={ML} x2={w - MR} y1={y(r.value)} y2={y(r.value)} stroke={r.color} strokeWidth={1.5} strokeDasharray={r.dash ?? '6 4'} />{!r.hideLabel && <text className="ch-ref-t ch-halo" x={w - MR - 2} y={y(r.value) - 4} textAnchor="end" fill={r.color}>{r.label}</text>}</g>)}
      <rect className="ch-hit" x={ML} y={MT} width={pw} height={ph + 4} onPointerMove={(e) => e.pointerType === 'mouse' && upd(e)} onPointerDown={upd} onPointerLeave={(e) => { if (e.pointerType === 'mouse') { setHi(null); tip.hide(); } }} />
    </g>
  );
}
export default function Bars(p: BarsProps) {
  return <ChartFrame h={p.h ?? 240} label={p.label}>{(w, h) => <Inner w={w} h={h} p={p} />}</ChartFrame>;
}
