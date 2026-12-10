'use client';
import { useState } from 'react';
import { ChartFrame, TipRows, useTip } from './ChartFrame';
import { nf } from './util';

export interface DonutItem { key: string; label: string; value: number; color: string; note?: string }
interface P { items: DonutItem[]; unit: string; dec?: number; size?: number; label: string; centerTitle: string; /** แสดงเป็นสัดส่วนของผลรวมเท่านั้น (ไม่ใช่ค่าสัมบูรณ์) */ valueFmt?: (v: number) => string }

const pol = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
function arc(cx: number, cy: number, R: number, r: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0; const [x0, y0] = pol(cx, cy, R, a0), [x1, y1] = pol(cx, cy, R, a1), [x2, y2] = pol(cx, cy, r, a1), [x3, y3] = pol(cx, cy, r, a0);
  return `M${x0},${y0}A${R},${R} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r},${r} 0 ${large} 0 ${x3},${y3}Z`;
}

function Ring({ w, h, p }: { w: number; h: number; p: P }) {
  const tip = useTip(); const [hi, setHi] = useState<string | null>(null);
  const dec = p.dec ?? 0; const fmt = p.valueFmt ?? ((v: number) => `${nf(v, dec)} ${p.unit}`);
  const items = p.items.filter((i) => i.value > 0); const total = items.reduce((a, i) => a + i.value, 0);
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 4, r = R * 0.62;
  let a = -Math.PI / 2;
  const showTip = (e: { clientX: number; clientY: number }, it: DonutItem) => { setHi(it.key); tip.show(e, <TipRows title={it.label} rows={[{ color: it.color, name: 'ค่า', value: fmt(it.value) }, { name: 'สัดส่วน', value: `${nf((it.value / total) * 100, 1)} %` }]} sub={it.note} />); };
  const hl = items.find((i) => i.key === hi);
  return (
    <g onPointerLeave={(e) => { if (e.pointerType === 'mouse') { setHi(null); tip.hide(); } }}>
      {total > 0 && items.map((it, i) => {
        const frac = it.value / total; const a0 = a, a1 = a + frac * Math.PI * 2 - (items.length > 1 ? 0.012 : 0.0001); a += frac * Math.PI * 2;
        const d = frac > 0.9999 ? `${arc(cx, cy, R, r, a0, a0 + Math.PI)}${arc(cx, cy, R, r, a0 + Math.PI, a0 + Math.PI * 2 - 0.0001)}` : arc(cx, cy, R, r, a0, a1);
        return <path key={it.key} className="ch-arc ch-hl" style={{ ['--i' as string]: i }} d={d} fill={it.color} opacity={hi == null || hi === it.key ? 1 : 0.4}
          onPointerEnter={(e) => e.pointerType === 'mouse' && showTip(e, it)} onPointerMove={(e) => e.pointerType === 'mouse' && showTip(e, it)} onPointerDown={(e) => showTip(e, it)} />;
      })}
      <text className="ch-lbl-m" x={cx} y={cy - 6} textAnchor="middle">{hl ? hl.label.slice(0, 14) : p.centerTitle}</text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="var(--tx)" fontSize={16} fontWeight={600} style={{ fontFamily: 'var(--f-num)' }}>{hl ? `${nf((hl.value / total) * 100, 1)}%` : nf(total, dec)}</text>
      {!hl && <text className="ch-lbl-m" x={cx} y={cy + 30} textAnchor="middle">{p.unit}</text>}
    </g>
  );
}

export default function Donut(p: P) {
  const items = p.items.filter((i) => i.value > 0); const total = items.reduce((a, i) => a + i.value, 0); const dec = p.dec ?? 0;
  const size = p.size ?? 200; const fmt = p.valueFmt ?? ((v: number) => `${nf(v, dec)}`);
  const aria = `${p.label}: ${items.map((i) => `${i.label} ${nf((i.value / (total || 1)) * 100, 1)}%`).join(', ')}`;
  return (
    <div className="ch-donut">
      <div style={{ width: size, maxWidth: '100%' }}><ChartFrame h={size} label={aria}>{(w, h) => <Ring w={w} h={h} p={p} />}</ChartFrame></div>
      <ul>{items.map((i) => <li key={i.key}><i style={{ background: i.color }} /><span>{i.label}</span><span className="v">{fmt(i.value)}</span><span className="p">{nf((i.value / (total || 1)) * 100, 1)}%</span></li>)}</ul>
    </div>
  );
}
