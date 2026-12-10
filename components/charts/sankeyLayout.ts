// Sankey layout (ฟังก์ชันล้วน ไม่พึ่ง React/CSS)
import type { FlowLink, FlowNode } from './flows';

export interface LN extends FlowNode { col: number; x: number; y: number; h: number; ks: number }
export interface LL extends FlowLink { sy: number; ty: number; sh: number; th: number; src: LN; dst: LN }

const EPS = 1e-9;
/** คำนวณตำแหน่ง Sankey (ฟังก์ชันล้วน) — แต่ละโหนดสูงอย่างน้อย minH เพื่อให้ป้ายสองบรรทัดไม่ทับกัน */
export function sankeyLayout(nodes: FlowNode[], links: FlowLink[], w: number) {
  const L = links.filter((l) => l.value > EPS); const used = new Set(L.flatMap((l) => [l.source, l.target]));
  const ns = nodes.filter((n) => used.has(n.id)); const idx = new Map(ns.map((n, i) => [n.id, i]));
  const col = ns.map(() => 0);
  for (let it = 0; it < ns.length; it++) for (const l of L) { const a = idx.get(l.source)!, b = idx.get(l.target)!; if (col[b] < col[a] + 1) col[b] = col[a] + 1; }
  const C = Math.max(0, ...col) + 1; const wide = w >= 560, mid = w >= 380;
  const ML = wide ? 104 : mid ? 76 : 52, MR = wide ? 184 : mid ? 146 : 98, NW = mid ? 12 : 8;
  const TOP = 22, BOT = 6, GAP = 8;
  const val = ns.map((n) => Math.max(L.filter((l) => l.source === n.id).reduce((a, l) => a + l.value, 0), L.filter((l) => l.target === n.id).reduce((a, l) => a + l.value, 0)));
  const minH = (i: number) => (col[i] === C - 1 || col[i] === 0 ? 28 : 14);
  const colsIdx = Array.from({ length: C }, (_, c) => ns.map((_, i) => i).filter((i) => col[i] === c));
  const nLast = colsIdx[C - 1]?.length ?? 1;
  const H = Math.max(250, nLast * (28 + GAP) + TOP + BOT);
  const inner = H - TOP - BOT;
  const total = Math.max(EPS, ...colsIdx.map((c) => c.reduce((a, i) => a + val[i], 0)));
  const colH = (k: number, c: number[]) => c.reduce((a, i) => a + Math.max(minH(i), val[i] * k), 0) + GAP * Math.max(0, c.length - 1);
  let k = (inner - GAP * 8) / total;
  for (let it = 0; it < 80 && Math.max(...colsIdx.map((c) => colH(k, c))) > inner; it++) k *= 0.94;
  const pw = Math.max(10, w - ML - MR - NW); const lns: LN[] = [];
  colsIdx.forEach((c, ci) => {
    let y = TOP + (inner - colH(k, c)) / 2;
    for (const i of c) { const h = Math.max(minH(i), val[i] * k); lns[i] = { ...ns[i], value: val[i], col: ci, x: ML + (C === 1 ? 0 : (ci / (C - 1)) * pw), y, h, ks: val[i] > EPS ? h / val[i] : 0 }; y += h + GAP; }
  });
  const byId = new Map(lns.map((n) => [n.id, n]));
  const ll: LL[] = L.map((l) => ({ ...l, src: byId.get(l.source)!, dst: byId.get(l.target)!, sy: 0, ty: 0, sh: 0, th: 0 }));
  for (const n of lns) {
    let o = n.y; for (const l of ll.filter((x) => x.src === n).sort((a, b) => a.dst.y - b.dst.y)) { l.sy = o; l.sh = l.value * n.ks; o += l.sh; }
    let t = n.y; for (const l of ll.filter((x) => x.dst === n).sort((a, b) => a.src.y - b.src.y)) { l.ty = t; l.th = l.value * n.ks; t += l.th; }
  }
  return { nodes: lns, links: ll, H, ML, MR, NW, C, wide, mid };
}

