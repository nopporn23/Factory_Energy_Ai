'use client';
import './charts.css';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export interface TipApi { show: (e: { clientX: number; clientY: number }, node: ReactNode) => void; hide: () => void; /** พิกัดเมาส์/นิ้วเทียบกับกรอบกราฟ */ local: (e: { clientX: number; clientY: number }) => { x: number; y: number } }
const Ctx = createContext<TipApi>({ show() {}, hide() {}, local: () => ({ x: 0, y: 0 }) });
export const useTip = () => useContext(Ctx);

interface Tip { x: number; y: number; node: ReactNode }
function TipBox({ tip, w }: { tip: Tip; w: number }) {
  const r = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = r.current; if (!el) return;
    const tw = el.offsetWidth, th = el.offsetHeight;
    el.style.left = `${Math.max(0, Math.min(Math.max(0, w - tw), tip.x - tw / 2))}px`;
    el.style.top = `${tip.y - th - 14 < 0 ? tip.y + 18 : tip.y - th - 14}px`;
  });
  return <div ref={r} className="ch-tip" aria-hidden="true">{tip.node}</div>;
}

/** กรอบกราฟ: วัดความกว้างจริง → viewBox = พิกเซลจริง (ตัวอักษรไม่ย่อตามจอ) · จัดการ Tooltip (เมาส์ hover / แตะบนจอสัมผัส) · role="img" + aria-label */
export function ChartFrame({ h, label, children, className }: { h: number | ((w: number) => number); label: string; className?: string; children: (w: number, h: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [tip, setTip] = useState<Tip | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!; setW(Math.floor(el.clientWidth));
    const ro = new ResizeObserver(() => setW(Math.floor(el.clientWidth))); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const open = !!tip;
  useEffect(() => { // แตะนอกกราฟ → ปิด Tooltip
    if (!open) return;
    const f = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setTip(null); };
    document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f);
  }, [open]);
  const local = useCallback((e: { clientX: number; clientY: number }) => { const r = ref.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, []);
  const api = useMemo<TipApi>(() => ({ show: (e, node) => setTip({ ...local(e), node }), hide: () => setTip(null), local }), [local]);
  const H = typeof h === 'function' ? h(w) : h;
  return (
    <Ctx.Provider value={api}>
      <div className={`ch-frame ${className ?? ''}`} ref={ref} style={{ height: H }}>
        {w > 0 && (
          <svg className="ch-svg" width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={label}>
            {children(w, H)}
          </svg>
        )}
        {tip && w > 0 && <TipBox tip={tip} w={w} />}
      </div>
    </Ctx.Provider>
  );
}

export const TipRows = ({ title, rows, sub }: { title?: ReactNode; rows: { color?: string; name: ReactNode; value: ReactNode }[]; sub?: ReactNode }) => (
  <>
    {title != null && <div className="t">{title}</div>}
    {rows.map((r, i) => <div className="r" key={i}>{r.color && <i style={{ background: r.color }} />}<span>{r.name}</span><span>{r.value}</span></div>)}
    {sub != null && <div className="s">{sub}</div>}
  </>
);

export const Legend = ({ items }: { items: { name: string; color: string; line?: boolean; dash?: boolean }[] }) => (
  <ul className="ch-legend">{items.map((i) => <li key={i.name}><i className={i.line ? 'ln' : ''} style={{ background: i.dash ? `repeating-linear-gradient(90deg,${i.color} 0 4px,transparent 4px 7px)` : i.color }} />{i.name}</li>)}</ul>
);
