'use client';
import { useMemo, useState } from 'react';
import { ChartFrame, TipRows, useTip } from './ChartFrame';
import type { FlowLink, FlowNode } from './flows';
import { sankeyLayout, type LL, type LN } from './sankeyLayout';
import { nf } from './util';

export interface SankeyProps { nodes: FlowNode[]; links: FlowLink[]; unit: string; dec?: number; label: string; /** ฐานสำหรับ % (ปกติ = ปริมาณรวมที่ไหลผ่าน) */ total: number }
const EPS = 1e-9;
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, Math.max(1, n - 1))}…` : s);

function Inner({ w, p }: { w: number; p: SankeyProps }) {
  const tip = useTip(); const [hi, setHi] = useState<string | null>(null);
  const lay = useMemo(() => sankeyLayout(p.nodes, p.links, w), [p.nodes, p.links, w]);
  const dec = p.dec ?? 0; const T = p.total > EPS ? p.total : 1;
  const pc = (v: number) => `${nf((v / T) * 100, 1)} %`;
  const touches = (id: string, l: LL) => l.source === id || l.target === id;
  const showNode = (e: { clientX: number; clientY: number }, n: LN) => { setHi(`n:${n.id}`); tip.show(e, <TipRows title={n.label} rows={[{ color: n.color, name: 'ปริมาณ', value: `${nf(n.value, dec)} ${p.unit}` }, { name: 'สัดส่วนของรวม', value: pc(n.value) }]} sub={n.note} />); };
  const showLink = (e: { clientX: number; clientY: number }, l: LL, i: number) => { setHi(`l:${i}`); tip.show(e, <TipRows title={`${l.src.label} → ${l.dst.label}`} rows={[{ name: 'ปริมาณ', value: `${nf(l.value, dec)} ${p.unit}` }, { name: 'สัดส่วนของรวม', value: pc(l.value) }]} />); };
  const linkOn = (l: LL, i: number) => hi == null || hi === `l:${i}` || (hi.startsWith('n:') && touches(hi.slice(2), l));
  const nodeOn = (n: LN) => hi == null || hi === `n:${n.id}` || (hi.startsWith('l:') && touches(n.id, lay.links[Number(hi.slice(2))]));
  const half = lay.NW;
  return (
    <g onPointerLeave={(e) => { if (e.pointerType === 'mouse') { setHi(null); tip.hide(); } }}>
      <defs>{lay.links.map((l, i) => <linearGradient key={i} id={`sk${i}`} gradientUnits="userSpaceOnUse" x1={l.src.x + half} x2={l.dst.x}><stop offset="0" stopColor={l.src.color} /><stop offset="1" stopColor={l.dst.color} /></linearGradient>)}</defs>
      {lay.links.map((l, i) => {
        const x0 = l.src.x + half, x1 = l.dst.x, cx = (x0 + x1) / 2;
        const d = `M${x0},${l.sy}C${cx},${l.sy} ${cx},${l.ty} ${x1},${l.ty}L${x1},${l.ty + l.th}C${cx},${l.ty + l.th} ${cx},${l.sy + l.sh} ${x0},${l.sy + l.sh}Z`;
        const on = linkOn(l, i);
        return <path key={i} className="ch-rib ch-hl" style={{ ['--i' as string]: i }} d={d} fill={`url(#sk${i})`} opacity={on ? (hi ? 0.75 : 0.5) : 0.12}
          onPointerEnter={(e) => e.pointerType === 'mouse' && showLink(e, l, i)} onPointerMove={(e) => e.pointerType === 'mouse' && showLink(e, l, i)} onPointerDown={(e) => showLink(e, l, i)} />;
      })}
      {lay.nodes.map((n) => {
        const last = n.col === lay.C - 1, first = n.col === 0;
        const maxCh = Math.floor(((first ? lay.ML : lay.MR) - 10) / 5.4);
        const v = `${nf(n.value, dec)} ${p.unit}${lay.wide || (lay.mid && !first) ? ` · ${nf((n.value / T) * 100, 0)}%` : ''}`;
        const cy = n.y + n.h / 2;
        return (
          <g key={n.id} opacity={nodeOn(n) ? 1 : 0.55} className="ch-hl" onPointerEnter={(e) => e.pointerType === 'mouse' && showNode(e, n)} onPointerMove={(e) => e.pointerType === 'mouse' && showNode(e, n)} onPointerDown={(e) => showNode(e, n)}>
            <rect x={n.x} y={n.y} width={lay.NW} height={n.h} rx={2} fill={n.color} />
            {first && !last && <><text className="ch-lbl ch-halo" x={n.x - 6} y={cy - 1} textAnchor="end">{cut(n.label, maxCh)}</text><text className="ch-lbl-m ch-halo" x={n.x - 6} y={cy + 12} textAnchor="end">{v}</text></>}
            {last && <><text className="ch-lbl ch-halo" x={n.x + lay.NW + 6} y={cy - 1}>{cut(n.label, maxCh)}</text><text className="ch-lbl-m ch-halo" x={n.x + lay.NW + 6} y={cy + 12}>{v}</text></>}
            {!first && !last && lay.mid && <text className="ch-lbl ch-halo" x={n.x + lay.NW / 2} y={n.y - 6} textAnchor="middle">{n.label}</text>}
          </g>
        );
      })}
    </g>
  );
}

export default function Sankey(p: SankeyProps) {
  return <ChartFrame h={(w) => sankeyLayout(p.nodes, p.links, Math.max(w, 1)).H} label={p.label}>{(w) => <Inner w={w} p={p} />}</ChartFrame>;
}
