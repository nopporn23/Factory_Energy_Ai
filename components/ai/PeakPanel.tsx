'use client';
import type { AiIntel } from '@/lib/aiIntel';
import { ConfBar, PanelHead, Support, baht, dshort, nf } from './ui';

/** กราฟเส้นแบบ SVG (ประวัติ 28 วัน + พยากรณ์ 7 วัน พร้อมช่วง 95%) */
function Chart({ d }: { d: AiIntel['peak'] }) {
  const W = 600, H = 170, P = 8;
  const all = [...d.history.map((x) => x.v), ...d.forecast.flatMap((x) => [x.lo ?? x.v, x.hi ?? x.v])];
  const lo = Math.min(...all) * 0.98, hi = Math.max(...all) * 1.02, n = d.history.length + d.forecast.length;
  const X = (i: number) => P + (i * (W - 2 * P)) / (n - 1), Y = (v: number) => H - P - ((v - lo) / (hi - lo || 1)) * (H - 2 * P);
  const hp = d.history.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(x.v).toFixed(1)}`).join('');
  const o = d.history.length - 1;
  const fp = [`M${X(o).toFixed(1)},${Y(d.history[o].v).toFixed(1)}`, ...d.forecast.map((x, k) => `L${X(o + 1 + k).toFixed(1)},${Y(x.v).toFixed(1)}`)].join('');
  const band = [...d.forecast.map((x, k) => `${k ? 'L' : 'M'}${X(o + 1 + k).toFixed(1)},${Y(x.hi ?? x.v).toFixed(1)}`), ...[...d.forecast].reverse().map((x, k) => `L${X(n - 1 - k).toFixed(1)},${Y(x.lo ?? x.v).toFixed(1)}`), 'Z'].join('');
  return (
    <figure className="ai-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`ประวัติ Peak 28 วันและพยากรณ์ 7 วัน ค่าสูงสุดที่พยากรณ์ ${nf(d.max.v, 0)} kW`}>
        <line x1={X(o)} x2={X(o)} y1={P} y2={H - P} className="ai-ch-now" />
        <path d={band} className="ai-ch-band" /><path d={hp} className="ai-ch-hist" /><path d={fp} className="ai-ch-fc" />
        {d.forecast.map((x, k) => <circle key={k} cx={X(o + 1 + k)} cy={Y(x.v)} r="2.6" className="ai-ch-pt" />)}
      </svg>
      <figcaption><span>{nf(lo, 0)} kW</span><span>เส้นทึบ = ข้อมูล 28 วัน · เส้นประ/แถบ = พยากรณ์ 7 วัน (±1.96σ)</span><span>{nf(hi, 0)} kW</span></figcaption>
    </figure>
  );
}

/** 5) พยากรณ์ Peak Demand 7 วัน */
export default function PeakPanel({ d }: { d: AiIntel['peak'] }) {
  const m = d.metrics, di = d.demandImpact;
  return (
    <section className="ds-card ai-panel" aria-labelledby="ai-p5">
      <PanelHead n={5} title="พยากรณ์ Peak Demand 7 วัน" prov={d.prov} hint={d.series} />
      <div className="ai-nums big">
        <div><span>Peak สูงสุดที่พยากรณ์</span><b>{nf(d.max.v, 0)} <small>kW · {dshort(d.max.date)}</small></b></div>
        <div><span>Backtest MAPE (14 วัน)</span><b>{nf(m.mape, 1)}%</b></div>
        <div><span>วิธีง่าย (สัปดาห์ก่อน)</span><b>{nf(m.naiveMape, 1)}%</b></div>
      </div>
      <Chart d={d} />
      <div className="ds-scroll"><table className="ds-table ai-tbl"><thead><tr><th>วันที่</th><th>Peak (kW)</th><th>ช่วง 95%</th></tr></thead>
        <tbody>{d.forecast.map((f) => <tr key={f.date}><td>{dshort(f.date)}</td><td className="num">{nf(f.v, 0)}</td><td className="num">{nf(f.lo, 0)} – {nf(f.hi, 0)}</td></tr>)}</tbody></table></div>
      <div className="ds-note" style={{ marginTop: 10 }}>
        {di.extraKw > 0
          ? <>ถ้า Peak ฝั่ง Grid เป็นไปตามพยากรณ์ ({nf(di.forecastGridKw, 0)} kW) จะสูงกว่า Peak ของเดือนนี้ที่เห็นแล้ว ({nf(di.currentMonthGridPeakKw, 0)} kW) อีก {nf(di.extraKw, 0)} kW → ค่า Demand เพิ่มราว {baht(di.extraBahtPerMonth)}/เดือน (การประมาณ)</>
          : <>Peak ฝั่ง Grid ที่พยากรณ์ ({nf(di.forecastGridKw, 0)} kW) ไม่เกิน Peak ของเดือนนี้ที่เห็นแล้ว ({nf(di.currentMonthGridPeakKw, 0)} kW) → ยังไม่ดันค่า Demand เพิ่ม (การประมาณ)</>}
      </div>
      <div className="ai-item-f"><ConfBar c={d.confidence} />
        <Support conf={d.confidence} inputs={[
          { label: 'ข้อมูลฝึก / Holdout', value: `${m.trainN} / ${m.holdout} วัน` }, { label: 'MAE / RMSE (holdout)', value: `${nf(m.mae, 1)} / ${nf(m.rmse, 1)} kW` }, { label: 'Skill เทียบวิธี "เท่ากับสัปดาห์ก่อน"', value: `${nf(m.skillPct, 0)}%` },
          { label: 'σ ของ residual (ใช้สร้างช่วง 95% = ±1.96σ)', value: `${nf(m.sigma, 1)} kW` }, { label: 'จุดผิดปกติที่ถูกตัดก่อน refit', value: String(m.outliers) },
          { label: 'สัดส่วน Grid (30 วัน)', value: `${nf(di.gridRatio * 100, 1)}% · Demand ${nf(di.rate, 0)} ฿/kW·เดือน` }, { label: 'แบบจำลอง', value: 'OLS: 1 + t/100 + dummy วันในสัปดาห์ (เหมือน lib/ml.ts) บนฟิลด์ peak' }]} />
      </div>
      <p className="ai-foot">{d.note}</p>
    </section>
  );
}
