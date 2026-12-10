'use client';
import { Fragment, useEffect, useMemo, useState } from 'react';
import DataBadge from '@/components/DataBadge';
import { DEFAULT_INPUTS, GROUPS, SCEN_NAME, capex, runScenario, sensitivity, type Baseline, type Group, type Inputs, type Pct3, type Scen } from '@/lib/payback';

const f = (v: number, d = 0) => v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
const baht = (v: number) => (Math.abs(v) >= 1e6 ? `฿${(v / 1e6).toFixed(2)} ล้าน` : `฿${f(v)}`);
const mo = (m: number | null) => (m == null ? 'เกิน 10 ปี' : m < 12 ? `${m.toFixed(1)} เดือน` : `${(m / 12).toFixed(1)} ปี (${m.toFixed(0)} เดือน)`);
const SC: Scen[] = ['cons', 'base', 'opt'];
const COL: Record<Scen, string> = { cons: '#f97316', base: '#38bdf8', opt: '#34d399' };
const KEY = 'payback.v1';

function Num({ v, on, w = 90, step }: { v: number; on: (n: number) => void; w?: number; step?: number }) {
  return <input type="number" min={0} step={step} value={Number.isFinite(v) ? v : 0} onChange={(e) => on(Math.max(0, Number(e.target.value) || 0))} style={{ width: w, padding: '4px 6px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--bg2, transparent)', color: 'var(--tx)' }} />;
}

export default function Page() {
  const [inp, setInp] = useState<Inputs>(DEFAULT_INPUTS);
  const [bl, setBl] = useState<{ baseline: Baseline; flags: { dailyUploaded: boolean; productionUploaded: boolean; tariffIsSample: boolean } } | null>(null);
  const [useManual, setUseManual] = useState(false);
  const [manual, setManual] = useState<Baseline>({ electric: 0, water: 0, fuel: 0 });
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setInp({ ...DEFAULT_INPUTS, ...JSON.parse(s) }); } catch { /* ignore */ }
    void fetch('/api/payback', { cache: 'no-store' }).then((r) => r.json()).then(setBl);
  }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(inp)); } catch { /* ignore */ } }, [inp]);

  const base: Baseline | null = useManual ? manual : bl?.baseline ?? null;
  const res = useMemo(() => (base ? SC.map((s) => runScenario(inp, base, s)) : null), [inp, base]);
  const sens = useMemo(() => (base ? sensitivity(inp, base) : null), [inp, base]);
  const cap = useMemo(() => capex(inp), [inp]);
  if (!base || !res || !sens) return <div className="page"><h1>จุดคุ้มทุนโครงการ</h1><div className="skeleton" /></div>;

  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) => setInp((p) => ({ ...p, [k]: v }));
  const setSave = (c: 'electric' | 'water' | 'fuel', s: Scen, v: number) => setInp((p) => ({ ...p, save: { ...p.save, [c]: { ...p.save[c], [s]: v } as Pct3 } }));
  const setItem = (id: string, k: 'qty' | 'price', v: number) => setInp((p) => ({ ...p, bom: p.bom.map((b) => (b.id === id ? { ...b, [k]: v } : b)) }));
  const points = { el: inp.bom.find((b) => b.id === 'm-el')?.qty ?? 0, wa: inp.bom.find((b) => b.id === 'm-wa')?.qty ?? 0, air: inp.bom.find((b) => b.id === 'm-air')?.qty ?? 0, oth: inp.bom.find((b) => b.id === 'm-oth')?.qty ?? 0, st: inp.bom.find((b) => b.id === 'm-st')?.qty ?? 0 };
  const totalPts = points.el + points.wa + points.air + points.oth + points.st;
  const b = res[1];

  // ── กราฟกำไรสะสม ──
  const H = Math.round(inp.horizonYears * 12), W = 900, HT = 300, L = 70, R = 20, T = 16, B = 34;
  const all = res.flatMap((r) => r.cum.slice(0, H + 1));
  const ymin = Math.min(...all, 0), ymax = Math.max(...all, 1), pad = (ymax - ymin) * 0.06 || 1;
  const x = (m: number) => L + (m / H) * (W - L - R), y = (v: number) => T + (1 - (v - (ymin - pad)) / (ymax - ymin + 2 * pad)) * (HT - T - B);
  const ticks = Array.from({ length: 5 }, (_, i) => ymin + ((ymax - ymin) * i) / 4);
  const xt = Array.from({ length: Math.floor(H / 12) + 1 }, (_, i) => i * 12);

  const gTot = Object.entries(cap.byGroup) as [Group, number][];
  return (
    <div className="page">
      <h1>จุดคุ้มทุนโครงการ (Payback)</h1>
      <DataBadge mockData={!bl?.flags.dailyUploaded} sampleTariff={bl?.flags.tariffIsSample} />
      <div className="note" style={{ margin: '8px 0' }}>⚠ <b>การประมาณ:</b> ราคาอุปกรณ์ จำนวน ค่าติดตั้ง และ % ประหยัด ด้านล่างเป็น<b>ค่าสมมติ (placeholder)</b> ไม่ใช่ใบเสนอราคาจริง — แก้ตัวเลขในช่องได้ทันที (บันทึกในเบราว์เซอร์นี้) และต้องแทนด้วยใบเสนอราคา/ข้อมูลจริงก่อนนำเสนอเพื่อขออนุมัติ</div>

      <div className="card" style={{ borderLeft: '4px solid #38bdf8' }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>Executive Summary</b></div>
        <p style={{ margin: '6px 0', lineHeight: 1.7 }}>
          ติดตั้งมิเตอร์ {totalPts} จุด (ไฟฟ้า {points.el} · น้ำ {points.wa} · ลมอัด/อื่นๆ {points.air + points.oth} · ไอน้ำ {points.st}) รวมสายไฟ สายสัญญาณ และงานติดตั้ง
          ใช้เงินลงทุนสุทธิ <b>{baht(b.capex.net)}</b>{inp.grantPct > 0 && <> (หลังหักเงินสนับสนุน {inp.grantPct}%)</>}.
          กรณีคาดการณ์ประหยัดได้ประมาณ <b>{baht(b.saving.total)}/ปี</b> หัก OPEX {baht(b.opexYear)}/ปี → คืนทุนใน <b>{mo(b.payback)}</b>
          (ระมัดระวัง {mo(res[0].payback)} · ดีที่สุด {mo(res[2].payback)}). NPV {inp.horizonYears} ปี ที่ {inp.discountPct}% = <b style={{ color: b.npv >= 0 ? 'var(--ok)' : 'var(--crit)' }}>{baht(b.npv)}</b>{b.irr != null && <>, IRR ≈ {(b.irr * 100).toFixed(0)}%/ปี</>}.
        </p>
      </div>

      <div className="grid kpis" style={{ marginTop: 12 }}>
        <div className="card"><div className="lbl">เงินลงทุนสุทธิ (CAPEX)</div><div className="big sm">{baht(b.capex.net)}</div><div className="lbl">ก่อน VAT/สำรอง {baht(b.capex.subtotal)} · {totalPts} จุด ≈ {baht(b.capex.net / Math.max(1, totalPts))}/จุด</div></div>
        <div className="card"><div className="lbl">ประหยัดสุทธิต่อปี (คาดการณ์)</div><div className="big sm" style={{ color: 'var(--ok)' }}>{baht(b.netYear)}</div><div className="lbl">ประหยัด {baht(b.saving.total)} − OPEX {baht(b.opexYear)}</div></div>
        <div className="card"><div className="lbl">ระยะคืนทุน (คาดการณ์)</div><div className="big sm">{mo(b.payback)}</div><div className="lbl">รวมช่วงเริ่มต้นที่ผลประหยัดค่อยๆ เพิ่ม {inp.rampMonths} เดือน</div></div>
        <div className="card"><div className="lbl">กำไรสะสมสิ้นปีที่ {inp.horizonYears}</div><div className="big sm" style={{ color: b.gainH >= 0 ? 'var(--ok)' : 'var(--crit)' }}>{baht(b.gainH)}</div><div className="lbl">ROI {(b.roiH * 100).toFixed(0)}% ของเงินลงทุน</div></div>
      </div>

      <div className="card" style={{ marginTop: 14, overflowX: 'auto' }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>เปรียบเทียบ 3 สถานการณ์</b></div>
        <table className="devtbl"><thead><tr><th></th>{SC.map((s) => <th key={s} style={{ color: COL[s] }}>{SCEN_NAME[s]}</th>)}</tr></thead><tbody>
          <tr><td>ประหยัดไฟฟ้า/ปี</td>{res.map((r) => <td key={r.scen}>{baht(r.saving.electric)}</td>)}</tr>
          <tr><td>ประหยัดน้ำ/ปี</td>{res.map((r) => <td key={r.scen}>{baht(r.saving.water)}</td>)}</tr>
          <tr><td>ประหยัดน้ำมันเตา/ปี</td>{res.map((r) => <td key={r.scen}>{baht(r.saving.fuel)}</td>)}</tr>
          <tr><td>ประโยชน์อื่น/ปี</td>{res.map((r) => <td key={r.scen}>{baht(inp.otherBenefitYear)}</td>)}</tr>
          <tr><td>รวมประโยชน์ − OPEX = สุทธิ/ปี</td>{res.map((r) => <td key={r.scen}><b>{baht(r.netYear)}</b></td>)}</tr>
          <tr><td><b>ระยะคืนทุน</b></td>{res.map((r) => <td key={r.scen}><b>{mo(r.payback)}</b></td>)}</tr>
          <tr><td>NPV ({inp.horizonYears} ปี @ {inp.discountPct}%)</td>{res.map((r) => <td key={r.scen} style={{ color: r.npv >= 0 ? 'var(--ok)' : 'var(--crit)' }}>{baht(r.npv)}</td>)}</tr>
          <tr><td>IRR (ต่อปี)</td>{res.map((r) => <td key={r.scen}>{r.irr == null ? '—' : `${(r.irr * 100).toFixed(0)}%`}</td>)}</tr>
        </tbody></table>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>กำไรสะสม (฿) ตามเวลา — จุดตัดเส้นศูนย์ = จุดคุ้มทุน</b></div>
        <svg viewBox={`0 0 ${W} ${HT}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="กราฟกำไรสะสมของโครงการ">
          {ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--mut)">{(t / 1e6).toFixed(1)}M</text></g>)}
          {xt.map((m) => <text key={m} x={x(m)} y={HT - 10} textAnchor="middle" fontSize="11" fill="var(--mut)">{m / 12} ปี</text>)}
          <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--tx)" strokeDasharray="4 3" opacity=".6" />
          {res.map((r) => <polyline key={r.scen} fill="none" stroke={COL[r.scen]} strokeWidth="2.5" points={r.cum.slice(0, H + 1).map((v, m) => `${x(m)},${y(v)}`).join(' ')} />)}
          {res.map((r) => r.payback != null && r.payback <= H && <g key={r.scen}><circle cx={x(r.payback)} cy={y(0)} r="5" fill={COL[r.scen]} /><text x={x(r.payback)} y={y(0) - 9} textAnchor="middle" fontSize="11" fill={COL[r.scen]}>{r.payback.toFixed(1)} ด.</text></g>)}
        </svg>
        <div className="lbl">{SC.map((s) => <span key={s} style={{ marginRight: 14 }}><i style={{ display: 'inline-block', width: 10, height: 10, background: COL[s], borderRadius: 2, marginRight: 4 }} />{SCEN_NAME[s]}</span>)}</div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>เงินลงทุนแยกหมวด</b></div>
        <div style={{ display: 'flex', height: 22, borderRadius: 6, overflow: 'hidden', margin: '8px 0' }}>
          {gTot.map(([g, v]) => <div key={g} title={`${GROUPS[g].label} ${baht(v)}`} style={{ width: `${(v / cap.subtotal) * 100}%`, background: GROUPS[g].color }} />)}
        </div>
        <table className="devtbl"><tbody>
          {gTot.map(([g, v]) => <tr key={g}><td><i style={{ display: 'inline-block', width: 10, height: 10, background: GROUPS[g].color, borderRadius: 2, marginRight: 6 }} />{GROUPS[g].label}</td><td style={{ textAlign: 'right' }}>{baht(v)}</td><td style={{ textAlign: 'right' }}>{((v / cap.subtotal) * 100).toFixed(0)}%</td></tr>)}
          <tr><td>รวมก่อนสำรอง</td><td style={{ textAlign: 'right' }}><b>{baht(cap.subtotal)}</b></td><td /></tr>
          <tr><td>สำรองไม่คาดคิด {inp.contingencyPct}%</td><td style={{ textAlign: 'right' }}>{baht(cap.contingency)}</td><td /></tr>
          <tr><td>VAT {inp.vatPct}% {inp.vatRecoverable ? '(ขอคืนได้ → ไม่นับ)' : '(นับเป็นต้นทุน)'}</td><td style={{ textAlign: 'right' }}>{baht(cap.vat)}</td><td /></tr>
          {cap.grant > 0 && <tr><td>หัก เงินสนับสนุน {inp.grantPct}%</td><td style={{ textAlign: 'right' }}>−{baht(cap.grant)}</td><td /></tr>}
          <tr><td><b>เงินลงทุนสุทธิ</b></td><td style={{ textAlign: 'right' }}><b>{baht(cap.net)}</b></td><td /></tr>
        </tbody></table>
      </div>

      <div className="card" style={{ marginTop: 14, overflowX: 'auto' }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>ความไว (Sensitivity): ระยะคืนทุน (เดือน) กรณีคาดการณ์</b> — แถว = CAPEX จริงต่างจากประมาณ · คอลัมน์ = ผลประหยัดจริงต่างจากประมาณ</div>
        <table className="devtbl"><thead><tr><th>CAPEX ↓ / ประหยัด →</th>{[50, 75, 100, 125, 150].map((p) => <th key={p}>{p}%</th>)}</tr></thead><tbody>
          {sens.map((row, i) => <tr key={i}><td>{[80, 90, 100, 110, 120][i]}%</td>{row.map((v, j) => <td key={j} style={{ background: v == null ? 'rgba(239,68,68,.25)' : v <= 12 ? 'rgba(52,211,153,.22)' : v <= 24 ? 'rgba(251,191,36,.2)' : 'rgba(249,115,22,.22)', fontWeight: i === 2 && j === 2 ? 700 : 400 }}>{v == null ? '>10 ปี' : v.toFixed(1)}</td>)}</tr>)}
        </tbody></table>
        <div className="lbl" style={{ marginTop: 6 }}>เขียว ≤ 12 เดือน · เหลือง ≤ 24 เดือน · ส้ม &gt; 24 เดือน</div>
      </div>

      <div className="card noprint" style={{ marginTop: 14 }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>สมมติฐาน (แก้ได้)</b></div>
        <div style={{ margin: '8px 0' }}>
          <label><input type="checkbox" checked={useManual} onChange={(e) => { setUseManual(e.target.checked); if (e.target.checked && bl) setManual(bl.baseline); }} /> กรอกค่าใช้จ่ายพลังงานฐานเอง (฿/ปี) แทนข้อมูลจากระบบ</label>
        </div>
        <table className="devtbl"><thead><tr><th>ค่าใช้จ่ายฐาน (฿/ปี)</th><th>ฐาน</th>{SC.map((s) => <th key={s}>ประหยัด % ({SCEN_NAME[s]})</th>)}</tr></thead><tbody>
          {(['electric', 'water', 'fuel'] as const).map((c) => (
            <tr key={c}><td>{{ electric: 'ไฟฟ้า (พลังงาน+Demand)', water: 'น้ำประปา', fuel: 'น้ำมันเตา (Boiler)' }[c]}</td>
              <td>{useManual ? <Num v={manual[c]} w={120} on={(n) => setManual((m) => ({ ...m, [c]: n }))} /> : baht(base[c])}</td>
              {SC.map((s) => <td key={s}><Num v={inp.save[c][s]} step={0.5} w={70} on={(n) => setSave(c, s, n)} /> %</td>)}</tr>
          ))}
        </tbody></table>
        <div className="lbl" style={{ marginTop: 6 }}>% ประหยัดเป็นสมมติฐานของผู้ใช้ ไม่ใช่ค่าที่รับรอง — ควรกำหนดจากรายการแก้ไขที่ระบุได้จริง (เช่น ลดรั่วไหลน้ำ/ลมอัด, ปรับ Demand, ปรับ Boiler) และยืนยันภายหลังด้วยหน้า <a href="/results" style={{ textDecoration: 'underline' }}>ผลลัพธ์เทียบ Baseline</a></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 10, marginTop: 12 }}>
          <label>สำรองไม่คาดคิด (%) <Num v={inp.contingencyPct} w={70} on={(n) => set('contingencyPct', n)} /></label>
          <label>VAT (%) <Num v={inp.vatPct} w={70} on={(n) => set('vatPct', n)} /></label>
          <label><input type="checkbox" checked={inp.vatRecoverable} onChange={(e) => set('vatRecoverable', e.target.checked)} /> ขอคืน VAT ได้ (ไม่นับเป็นต้นทุน)</label>
          <label>เงินสนับสนุน/ทุน (% ของ CAPEX) <Num v={inp.grantPct} w={70} on={(n) => set('grantPct', Math.min(100, n))} /></label>
          <label>OPEX บำรุงรักษา (% CAPEX/ปี) <Num v={inp.opexPctOfCapex} step={0.5} w={70} on={(n) => set('opexPctOfCapex', n)} /></label>
          <label>OPEX คงที่ (Cloud/SIM ฯลฯ ฿/ปี) <Num v={inp.opexFixedYear} w={100} on={(n) => set('opexFixedYear', n)} /></label>
          <label>ประโยชน์อื่น (฿/ปี) <Num v={inp.otherBenefitYear} w={100} on={(n) => set('otherBenefitYear', n)} /></label>
          <label>ช่วงเริ่มต้นผลประหยัดค่อยๆ เพิ่ม (เดือน) <Num v={inp.rampMonths} w={60} on={(n) => set('rampMonths', n)} /></label>
          <label>อัตราคิดลด (%/ปี) <Num v={inp.discountPct} step={0.5} w={70} on={(n) => set('discountPct', n)} /></label>
          <label>ช่วงวิเคราะห์ (ปี) <Num v={inp.horizonYears} w={60} on={(n) => set('horizonYears', Math.min(10, Math.max(1, n)))} /></label>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          {[0, 30, 50, 70].map((g) => <button key={g} className="btn" onClick={() => set('grantPct', g)}>เงินสนับสนุน {g}%</button>)}
        </div>
        <div className="lbl" style={{ marginTop: 6 }}>ปุ่มด้านบนเป็นเพียงตัวอย่างสัดส่วนเพื่อดูผลกระทบ — สัดส่วนและเงื่อนไขที่แท้จริงขึ้นกับประกาศของแหล่งทุนและการอนุมัติ</div>
      </div>

      <div className="card noprint" style={{ marginTop: 14, overflowX: 'auto' }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>รายการอุปกรณ์และต้นทุน (BOM) — ราคาไม่รวม VAT, แก้จำนวน/ราคาได้</b></div>
        <table className="devtbl"><thead><tr><th>รายการ</th><th>หน่วย</th><th>จำนวน</th><th>ราคา/หน่วย (฿)</th><th style={{ textAlign: 'right' }}>รวม (฿)</th></tr></thead><tbody>
          {(Object.keys(GROUPS) as Group[]).map((g) => (
            <Fragment key={g}>
              <tr><td colSpan={5} style={{ background: 'rgba(148,163,184,.12)' }}><b style={{ color: GROUPS[g].color }}>{GROUPS[g].label}</b> — {baht(cap.byGroup[g])}</td></tr>
              {inp.bom.filter((it) => it.group === g).map((it) => (
                <tr key={it.id}><td>{it.name}</td><td>{it.unit}</td><td><Num v={it.qty} w={80} on={(n) => setItem(it.id, 'qty', n)} /></td><td><Num v={it.price} w={100} on={(n) => setItem(it.id, 'price', n)} /></td><td style={{ textAlign: 'right' }}>{f(it.qty * it.price)}</td></tr>
              ))}
            </Fragment>
          ))}
        </tbody></table>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => window.print()}>🖨 พิมพ์ / บันทึก PDF</button>
          <button className="btn" onClick={() => { if (confirm('รีเซ็ตสมมติฐานและรายการอุปกรณ์เป็นค่าเริ่มต้น?')) setInp(DEFAULT_INPUTS); }}>รีเซ็ตเป็นค่าเริ่มต้น</button>
        </div>
      </div>

      <div className="note" style={{ marginTop: 14 }}>
        <b>วิธีคำนวณ:</b> CAPEX สุทธิ = (Σ จำนวน×ราคา + สำรอง{inp.vatRecoverable ? '' : ' + VAT'}) × (1 − เงินสนับสนุน%) · ประหยัด/ปี = ค่าใช้จ่ายฐาน × % ประหยัด + ประโยชน์อื่น · กระแสเงินสดรายเดือน = ประหยัด/12 × ตัวคูณช่วงเริ่มต้น − OPEX/12 · ระยะคืนทุน = เดือนแรกที่กำไรสะสม ≥ 0 (ประมาณเชิงเส้น) · NPV คิดลดรายเดือนด้วย (1+r)^(1/12)−1 · ยังไม่รวมภาษีเงินได้/ค่าเสื่อมราคา/เงินเฟ้อ
        <br />⚠ <b>ความปลอดภัยในการติดตั้ง:</b> งานต่อ CT/มิเตอร์ไฟฟ้า ต้อง LOTO และห้ามเปิดวงจร CT ขณะมีโหลด · งานตัดท่อน้ำ/ไอน้ำต้องมี Permit to Work และระบายความดัน/อุณหภูมิก่อนทำงาน · ห้ามเปิด Modbus TCP port 502 สู่ internet · งานในที่อับอากาศ/ที่สูงปฏิบัติตามมาตรฐาน ISO 45001 ของโรงงาน
      </div>
    </div>
  );
}
