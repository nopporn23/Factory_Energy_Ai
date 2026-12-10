'use client';
import { useState } from 'react';
import { ChartFrame, TipRows, useTip } from './ChartFrame';
import { HEAT_STOPS, clamp, lerpStops, nf } from './util';

export interface HeatmapProps {
  matrix: (number | null)[][]; rows: readonly string[]; unit: string; dec?: number; label: string; min: number; max: number;
  /** จำนวนตัวอย่างที่ใช้ต่อช่อง (ถ้ามี จะแสดงใน Tooltip) */ counts?: number[][]; countText?: string;
}
const hh = (h: number) => String(h).padStart(2, '0');

function Inner({ w, p }: { w: number; p: HeatmapProps }) {
  const tip = useTip(); const [sel, setSel] = useState<[number, number] | null>(null);
  const R = p.rows.length, dec = p.dec ?? 0;
  const ML = 26, MT = 4, MB = 20, MR = 2; const cw = (w - ML - MR) / 24, ch = clamp(cw * 1.6, 22, 30);
  const span = p.max - p.min || 1;
  const upd = (e: React.PointerEvent, r: number, c: number) => {
    setSel([r, c]); const v = p.matrix[r][c]; const n = p.counts?.[r]?.[c];
    tip.show(e, <TipRows title={`${p.rows[r]} · ${hh(c)}:00–${hh((c + 1) % 24)}:00`} rows={[{ name: 'ค่าเฉลี่ย', value: v == null ? 'ไม่มีข้อมูล' : `${nf(v, dec)} ${p.unit}` }]} sub={v != null && n ? `${p.countText ?? 'จาก'} ${n} ชั่วโมงที่บันทึก` : undefined} />);
  };
  return (
    <g onPointerLeave={(e) => { if (e.pointerType === 'mouse') { setSel(null); tip.hide(); } }}>
      {p.rows.map((r, i) => <text key={r} className="ch-tick" x={ML - 6} y={MT + i * ch + ch / 2 + 4} textAnchor="end">{r}</text>)}
      {Array.from({ length: 24 }, (_, c) => (c % 6 === 0 ? <text key={c} className="ch-tick" x={ML + c * cw + (c === 0 ? 0 : cw / 2)} y={MT + R * ch + 15} textAnchor={c === 0 ? 'start' : 'middle'}>{hh(c)}</text> : null))}
      {p.matrix.map((row, r) => row.map((v, c) => {
        const x = ML + c * cw, y = MT + r * ch; const on = sel && sel[0] === r && sel[1] === c;
        return v == null
          ? <rect key={`${r}-${c}`} x={x + 1} y={y + 1} width={Math.max(1, cw - 2)} height={ch - 2} rx={2} fill="none" stroke="var(--line-2)" strokeDasharray="2 2" onPointerEnter={(e) => e.pointerType === 'mouse' && upd(e, r, c)} onPointerDown={(e) => upd(e, r, c)} />
          : <rect key={`${r}-${c}`} className="ch-cell" style={{ ['--i' as string]: r + c }} x={x + 0.75} y={y + 0.75} width={Math.max(1, cw - 1.5)} height={ch - 1.5} rx={2} fill={lerpStops(HEAT_STOPS, (v - p.min) / span)} stroke={on ? '#fff' : 'none'} strokeWidth={1.5}
            onPointerEnter={(e) => e.pointerType === 'mouse' && upd(e, r, c)} onPointerMove={(e) => e.pointerType === 'mouse' && upd(e, r, c)} onPointerDown={(e) => upd(e, r, c)} />;
      }))}
    </g>
  );
}

export default function Heatmap(p: HeatmapProps) {
  const dec = p.dec ?? 0; const grad = `linear-gradient(90deg,${HEAT_STOPS.join(',')})`;
  return (
    <div>
      <ChartFrame h={(w) => 4 + p.rows.length * clamp(((w - 28) / 24) * 1.6, 22, 30) + 22} label={p.label}>{(w) => <Inner w={w} p={p} />}</ChartFrame>
      <div className="ch-heat-legend"><span>{nf(p.min, dec)} {p.unit}</span><span className="bar" style={{ background: grad }} role="img" aria-label={`สเกลสี ตั้งแต่ ${nf(p.min, dec)} ถึง ${nf(p.max, dec)} ${p.unit}`} /><span>{nf(p.max, dec)} {p.unit}</span></div>
    </div>
  );
}
