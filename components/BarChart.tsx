'use client';
import { useState } from 'react';
import { fmt } from '@/lib/format';

/** กราฟแท่ง (HTML/CSS) แตะ/วางเมาส์เพื่อดูค่า */
export default function BarChart({ data, color, unit, dec = 0 }: { data: { label: string; v: number; change?: number | null }[]; color: string; unit: string; dec?: number }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.v), 1);
  const avg = data.reduce((a, b) => a + b.v, 0) / Math.max(1, data.length);
  const step = data.length > 20 ? 4 : data.length > 12 ? 2 : 1;
  const cur = sel ?? data.length - 1;
  const c = data[cur];
  return (
    <div className="bchart">
      <div className="breadout">
        <b style={{ color }}>{c ? fmt(c.v, dec) : '—'}</b> <small>{unit}</small>
        <span>{c?.label}{c?.change != null && ` · ${c.change >= 0 ? '+' : ''}${c.change.toFixed(1)}% เทียบช่วงเดียวกันก่อนหน้า`}</span>
      </div>
      <div className="bplot" onMouseLeave={() => setSel(null)}>
        <div className="bavg" style={{ bottom: `${(avg / max) * 100}%` }}><span>เฉลี่ย {fmt(avg, dec)}</span></div>
        {data.map((d, i) => (
          <button key={i} className={`bar-col ${i === cur ? 'on' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} aria-label={`${d.label} ${fmt(d.v, dec)} ${unit}`}>
            <i style={{ height: `${Math.max(2, (d.v / max) * 100)}%`, background: color }} />
          </button>
        ))}
      </div>
      <div className="blabels">
        {data.map((d, i) => <span key={i}>{i % step === 0 ? d.label.replace(/ \(.*\)/, '') : ''}</span>)}
      </div>
    </div>
  );
}
