'use client';
import '../design.css';
import './analytics.css';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useData } from '@/components/DataProvider';
import { AreaLine, Bars, Donut, Heatmap, Legend, Sankey, UC, electricFlows, nf, steamFlows } from '@/components/charts';
import type { AnalyticsReport, CmpGran } from '@/lib/analytics';

type Src = 'live' | 'demo' | 'upload' | 'mixed' | 'rec';
const CHIP: Record<Src, [string, string]> = { live: ['ok', 'ข้อมูลสด'], demo: ['demo', 'ข้อมูลจำลอง'], upload: ['info', 'อัปโหลด'], mixed: ['warn', 'อัปโหลดบางส่วน + จำลอง'], rec: ['ok', 'ข้อมูลสดที่บันทึกไว้'] };
const Chip = ({ k, text }: { k: Src; text?: string }) => <span className={`ds-chip ${CHIP[k][0]}`}>{text ?? CHIP[k][1]}</span>;
const Est = ({ text = 'การประมาณ' }: { text?: string }) => <span className="ds-chip warn">{text}</span>;

function Card({ no, title, unit, chips, ac = '#00d9ff', span, children, id }: { no: string; title: string; unit?: string; chips?: ReactNode; ac?: string; span?: boolean; children: ReactNode; id: string }) {
  return (
    <section className={`ds-card an-card${span ? ' an-span' : ''}`} style={{ ['--ac' as string]: ac }} aria-labelledby={id}>
      <header><h3 id={id}><b>{no}</b>{title}</h3>{unit && <span className="unit">หน่วย: {unit}</span>}{chips && <div className="chips">{chips}</div>}</header>
      {children}
    </section>
  );
}
const Seg = <T extends string>({ value, opts, onChange, label }: { value: T; opts: [T, string][]; onChange: (v: T) => void; label: string }) => (
  <div className="ds-seg" role="group" aria-label={label}>{opts.map(([k, t]) => <button key={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => onChange(k)}>{t}</button>)}</div>
);
const Pct = ({ v }: { v: number | null }) => v == null ? <span className="an-flat">—</span> : <span className={Math.abs(v) < 0.5 ? 'an-flat' : v > 0 ? 'an-up' : 'an-down'}>{v > 0 ? '▲' : v < 0 ? '▼' : '■'} {v >= 0 ? '+' : ''}{nf(v, 1)}%</span>;
const mmss = (s: number) => (s < 1 ? 'ตอนนี้' : s >= 60 ? `-${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `-${Math.round(s)}s`);

export default function AnalyticsPage() {
  const { snap, hist, connected } = useData();
  const [r, setR] = useState<AnalyticsReport | null>(null);
  const [err, setErr] = useState(false);
  const [updated, setUpdated] = useState<number | null>(null);
  const load = useCallback(async () => {
    try { const x = await fetch('/api/analytics', { cache: 'no-store' }); if (!x.ok) throw new Error(String(x.status)); setR(await x.json()); setUpdated(Date.now()); setErr(false); } catch { setErr(true); }
  }, []);
  useEffect(() => { void load(); const t = setInterval(() => { void load(); }, 60_000); return () => clearInterval(t); }, [load]);

  // ช่วงเวลาระหว่างจุดข้อมูลสด (วัดจริงจาก snap.ts) — ใช้ทำป้ายแกนเวลา
  const lastTs = useRef(0); const dts = useRef<number[]>([]);
  useEffect(() => { if (!snap) return; if (lastTs.current && snap.ts > lastTs.current) { dts.current.push((snap.ts - lastTs.current) / 1000); if (dts.current.length > 30) dts.current.shift(); } lastTs.current = snap.ts; }, [snap]);

  const [cg, setCg] = useState<CmpGran>('month'); const [cu, setCu] = useState<'electric' | 'water' | 'steam' | 'air'>('electric');
  const [sm, setSm] = useState<'kwhPerTon' | 'fuelLPerTon' | 'waterPerTon'>('kwhPerTon');
  const [shave, setShave] = useState(10);
  const [tgt, setTgt] = useState<number>(0);
  useEffect(() => { try { const v = Number(localStorage.getItem('analytics.targetPct')); if (Number.isFinite(v) && v > 0 && v < 100) setTgt(v); } catch { /* ignore */ } }, []);
  const setTarget = (v: number) => { const x = Number.isFinite(v) ? Math.max(0, Math.min(60, v)) : 0; setTgt(x); try { if (x > 0) localStorage.setItem('analytics.targetPct', String(x)); else localStorage.removeItem('analytics.targetPct'); } catch { /* ignore */ } };

  const liveSrc: Src | null = snap ? (snap.source === 'mock' ? 'demo' : 'live') : null;
  const flows = useMemo(() => (snap ? electricFlows(snap.meters) : null), [snap]);
  const steam = useMemo(() => (snap ? steamFlows(snap.meters) : null), [snap]);

  if (!r) {
    return (
      <div className="an-root"><div className="ds-page an-page">
        <div className="ds-head an-head"><h1>Analytics <small>Advanced Data Visualization</small></h1></div>
        {err ? <div className="ds-note crit">โหลดข้อมูลวิเคราะห์ไม่สำเร็จ — <button className="ds-btn" onClick={() => void load()}>ลองใหม่</button></div> : <div className="an-skel" role="status" aria-label="กำลังโหลด" />}
      </div></div>
    );
  }
  const F = r.flags;
  const histSrc: Src = F.dailyUploaded ? 'upload' : 'demo';
  const secSrc: Src = F.dailyUploaded && F.productionUploaded ? 'upload' : !F.dailyUploaded && !F.productionUploaded ? 'demo' : 'mixed';

  /* ---- 1) live trend ---- */
  const L = hist['kpi.loadKw'] ?? [], G = hist['kpi.gridKw'] ?? [], S = hist['kpi.solarKw'] ?? [];
  const n = L.length; const dt = dts.current.length ? dts.current.reduce((a, b) => a + b, 0) / dts.current.length : 1;
  const liveX = L.map((_, i) => mmss((n - 1 - i) * dt));
  const lAvg = n ? L.reduce((a, b) => a + b, 0) / n : 0;
  const H = r.hourly;
  const hrX = H.recent.map((x) => { const t = x.label.slice(-5); return t === '00:00' ? x.label.slice(0, -6) : t; });
  const hrOk = H.recentHours >= 3;
  const hrSrc: Src = H.recentSource === 'real' ? 'rec' : H.recentSource === 'mixed' ? 'mixed' : 'demo';

  /* ---- 5) comparison ---- */
  const cmp = r.comparison.data[cu][cg]; const cmeta = r.comparison.units[cu]; const lastP = cmp[cmp.length - 1];
  const GN: Record<CmpGran, [string, string]> = { day: ['วัน', 'วันนั้น'], week: ['สัปดาห์ (7 วัน)', 'สัปดาห์นั้น'], month: ['เดือน', 'เดือนนั้น'], year: ['ปี', 'ปีนั้น'] };

  /* ---- 6) peak ---- */
  const P = r.peak; const shaveKw = (P.maxGridKw * shave) / 100; const shaveBaht = shaveKw * P.rate;

  /* ---- 7/9) SEC ---- */
  const SM = { kwhPerTon: { n: 'ไฟฟ้า', u: 'kWh/ตัน', d: 1, c: UC.elec }, fuelLPerTon: { n: 'น้ำมันเตา', u: 'L/ตัน', d: 2, c: UC.fuel }, waterPerTon: { n: 'น้ำ', u: 'm³/ตัน', d: 3, c: UC.water } } as const;
  const sd = SM[sm]; const secVals = r.sec.months.map((m) => m[sm]);
  const baseVal = r.sec.baselineIsUser ? r.sec.baseline[sm] : r.sec.avg12[sm];
  const baseTxt = r.sec.baselineIsUser ? `Baseline ที่ตั้งไว้ ${nf(baseVal, sd.d)}` : `ค่าเฉลี่ย 12 เดือน ${nf(baseVal, sd.d)}`;
  const tBase = r.sec.baselineIsUser ? r.sec.baseline.kwhPerTon : r.sec.avg12.kwhPerTon;
  const tVal = tgt > 0 ? tBase * (1 - tgt / 100) : null;
  const kwhSec = r.sec.months.map((m) => m.kwhPerTon);
  const met = tVal == null ? 0 : kwhSec.filter((v) => v <= tVal).length;
  const lastSec = r.sec.months[r.sec.months.length - 1];

  const carbonLast = r.carbon.months[r.carbon.months.length - 1];

  return (
    <div className="an-root"><div className="ds-page an-page">
      <div className="ds-head an-head">
        <div>
          <h1>Analytics <small>Advanced Data Visualization</small></h1>
          <div className="sub">มุมมองรวมการใช้พลังงาน · ต้นทุน · คาร์บอน · SEC — ทุกกราฟติดป้ายแหล่งข้อมูล (สด / จำลอง / อัปโหลด)</div>
        </div>
        <div className="tools">
          <span className={`ds-dot ${connected ? 'ok' : 'crit'}`} aria-hidden="true" /><span>{connected ? 'เชื่อมต่อข้อมูลสด' : 'ขาดการเชื่อมต่อข้อมูลสด'}</span>
          <span>อัปเดตรายงาน {updated ? new Date(updated).toLocaleTimeString('th-TH') : '—'} (ทุก 60 วินาที)</span>
          <button className="ds-btn" onClick={() => void load()}>รีเฟรช</button>
        </div>
      </div>
      {err && <div className="ds-note crit" style={{ marginBottom: 12 }}>รีเฟรชรายงานไม่สำเร็จ — กำลังแสดงข้อมูลชุดล่าสุดที่โหลดได้</div>}
      {(!F.dailyUploaded || !F.productionUploaded || F.tariffIsSample || F.efIsSample || liveSrc === 'demo') && (
        <div className="ds-note" style={{ marginBottom: 14 }}>
          ⚠ {[liveSrc === 'demo' && 'ข้อมูลสดมาจากตัวจำลองมิเตอร์ (DATA_SOURCE=mock)', !F.dailyUploaded && 'ข้อมูลย้อนหลังรายวันเป็นข้อมูลจำลอง', !F.productionUploaded && 'ยอดผลิตเป็นข้อมูลจำลอง', F.tariffIsSample && 'อัตราค่าพลังงานเป็นค่าตัวอย่าง', F.efIsSample && 'Emission Factor เป็นค่าตัวอย่าง'].filter(Boolean).join(' · ')} — ตัวเลขทางการเงิน/คาร์บอน/SEC เป็น<b>การประมาณ</b> · <Link href="/data" style={{ textDecoration: 'underline' }}>อัปโหลดข้อมูลจริง →</Link>
        </div>
      )}

      <div className="ds-grid c4 an-stats" style={{ marginBottom: 14 }}>
        <div className="st" style={{ ['--ac' as string]: UC.elec }}><div className="k">โหลดรวมขณะนี้</div><div className="v">{snap ? nf(snap.kpi.loadKw, 0) : '—'}<small>kW</small></div><div className="n">Grid {snap ? nf(snap.kpi.gridKw, 0) : '—'} · Solar {snap ? nf(snap.kpi.solarKw, 0) : '—'} kW</div></div>
        <div className="st" style={{ ['--ac' as string]: UC.solar }}><div className="k">สัดส่วน Solar</div><div className="v">{snap ? nf(snap.kpi.solarSharePct, 1) : '—'}<small>%</small></div><div className="n">ของโหลดรวมขณะนี้</div></div>
        <div className="st" style={{ ['--ac' as string]: UC.crit }}><div className="k">Peak สูงสุด 30 วัน</div><div className="v">{nf(P.maxKw, 0)}<small>kW</small></div><div className="n">{P.maxLabel} · {histSrc === 'demo' ? 'ข้อมูลจำลอง' : 'อัปโหลด'}</div></div>
        <div className="st" style={{ ['--ac' as string]: UC.air }}><div className="k">SEC ไฟฟ้า เดือนล่าสุด</div><div className="v">{nf(lastSec.kwhPerTon, 1)}<small>kWh/ตัน</small></div><div className="n">{lastSec.label} · {secSrc === 'demo' ? 'ข้อมูลจำลอง' : secSrc === 'upload' ? 'อัปโหลด' : 'อัปโหลดบางส่วน'}</div></div>
      </div>

      <div className="an-grid">
        {/* 1 */}
        <Card id="c1" no="01" title="แนวโน้มพลังงานแบบเรียลไทม์" unit="kW" ac={UC.elec} span chips={liveSrc ? <Chip k={liveSrc} /> : <span className="ds-chip">กำลังเชื่อมต่อ…</span>}>
          {n < 2 ? <div className="an-empty">รอข้อมูลสดจากเซิร์ฟเวอร์ (ต้องการอย่างน้อย 2 จุด)…</div> : <>
            <p className="sub">ล่าสุด {n} จุด ≈ {nf(((n - 1) * dt) / 60, 1)} นาที (จุดละ ≈ {nf(dt, 1)} วินาที, วัดจากข้อมูลที่เข้ามา) · เก็บในหน่วยความจำของเบราว์เซอร์ — รีเฟรชหน้าแล้วเริ่มสะสมใหม่</p>
            <AreaLine h={250} label={`แนวโน้มกำลังไฟฟ้าเรียลไทม์ ${n} จุดล่าสุด หน่วย kW: โหลดรวม ล่าสุด ${nf(L[n - 1], 0)}, Grid ${nf(G[n - 1] ?? 0, 0)}, Solar ${nf(S[n - 1] ?? 0, 0)}`} unit="kW" dec={0} xLabels={liveX} xLabelW={52}
              series={[{ key: 'load', name: 'โหลดรวม', color: UC.elec, values: L, area: true, width: 2.2 }, { key: 'grid', name: 'Grid', color: UC.grid, values: G }, { key: 'solar', name: 'Solar', color: UC.solar, values: S, dash: '5 4' }]} />
            <Legend items={[{ name: 'โหลดรวม (Grid + Solar)', color: UC.elec, line: true }, { name: 'Grid', color: UC.grid, line: true }, { name: 'Solar', color: UC.solar, line: true, dash: true }]} />
            <div className="an-mini"><span>ล่าสุด <b>{nf(L[n - 1], 0)}</b> kW</span><span>เฉลี่ยในช่วง <b>{nf(lAvg, 0)}</b> kW</span><span>สูงสุดในช่วง <b>{nf(Math.max(...L), 0)}</b> kW</span><span>ต่ำสุดในช่วง <b>{nf(Math.min(...L), 0)}</b> kW</span></div>
          </>}
          <div className="an-sec">
            <h4>แนวโน้มรายชั่วโมง 48 ชั่วโมงล่าสุด <span className="unit" style={{ fontWeight: 400, fontSize: 12, color: 'var(--mut)' }}>(kW เฉลี่ยรายชั่วโมง)</span> {hrOk && <Chip k={hrSrc} text={hrSrc === 'demo' ? 'ข้อมูลจำลอง (บันทึกจากตัวจำลอง)' : hrSrc === 'mixed' ? 'บันทึกจริงบางส่วน + จำลอง' : undefined} />}</h4>
            {hrOk
              ? <><AreaLine h={210} label={`แนวโน้มกำลังไฟฟ้าเฉลี่ยรายชั่วโมง 48 ชั่วโมงล่าสุด หน่วย kW มีข้อมูล ${H.recentHours} ชั่วโมง`} unit="kW" xLabels={hrX} xLabelW={44} tipTitle={(i) => H.recent[i].label + (H.recent[i].partial ? ' (ชั่วโมงที่ยังไม่ครบ)' : '')}
                  series={[{ key: 'load', name: 'โหลดรวม', color: UC.elec, values: H.recent.map((x) => x.load), area: true }, { key: 'grid', name: 'Grid', color: UC.grid, values: H.recent.map((x) => x.grid) }, { key: 'solar', name: 'Solar', color: UC.solar, values: H.recent.map((x) => x.solar), dash: '5 4' }]} />
                <p className="sub" style={{ marginTop: 6 }}>มีข้อมูล {H.recentHours} จาก 48 ชั่วโมง · ช่วงที่ไม่ได้บันทึก (เซิร์ฟเวอร์ปิด/มิเตอร์หลักออฟไลน์) จะเป็นช่องว่างในเส้น</p></>
              : <div className="an-empty">ยังไม่มีข้อมูลรายชั่วโมงที่บันทึกพอ (มี {H.recentHours} ชั่วโมง ต้องการ ≥ 3) — ระบบกำลังสะสมจากข้อมูลสดทุกชั่วโมง</div>}
          </div>
        </Card>

        {/* 2 */}
        <div className="an-grid two an-span">
          <Card id="c2" no="02" title="สัดส่วนการใช้ไฟฟ้าตามผู้ใช้" unit="kW (% ของโหลดรวม)" ac={UC.elec} chips={liveSrc ? <Chip k={liveSrc} /> : undefined}>
            {flows && flows.total > 0
              ? <><Donut label="สัดส่วนการใช้ไฟฟ้าตามผู้ใช้" unit="kW" dec={0} centerTitle="โหลดรวม" size={200}
                  items={[...flows.nodes.filter((x) => x.id.startsWith('EM-') || x.id === 'other').map((x) => ({ key: x.id, label: x.label, value: x.value, color: x.color, note: x.note }))]} />
                <p className="sub" style={{ marginTop: 8 }}>โหลดรวม = Grid + Solar = {nf(flows.sourceTotal, 0)} kW · มิเตอร์ย่อยรวม {nf(flows.consumerSum, 0)} kW · อื่นๆ/ไม่ได้วัด = ส่วนที่เหลือ {nf(flows.otherKw, 0)} kW ({nf((flows.otherKw / flows.total) * 100, 1)}%){flows.imbalanceKw > 0 ? ' · ⚠ มิเตอร์ย่อยรวมสูงกว่าแหล่งจ่าย' : ''}</p></>
              : <div className="an-empty">รอข้อมูลสด…</div>}
          </Card>
          <Card id="c2b" no="02b" title={`ต้นทุนและคาร์บอนตามชนิดพลังงาน · ${r.split.cost.label}`} unit="฿ และ tCO₂e" ac={UC.fuel} chips={<><Chip k={histSrc} />{F.tariffIsSample && <Est text="อัตราตัวอย่าง" />}{F.efIsSample && <Est text="EF ตัวอย่าง" />}</>}>
            <h4 style={{ margin: '0 0 6px', fontSize: 13 }}>ต้นทุนพลังงาน (฿/เดือน)</h4>
            <Donut label="สัดส่วนต้นทุนพลังงานตามชนิด" unit="฿" dec={0} centerTitle="รวม" size={150}
              items={r.split.cost.items.map((x) => ({ key: x.key, label: x.label, value: x.baht, color: x.key === 'electric' ? UC.elec : x.key === 'demand' ? '#f59e0b' : x.key === 'water' ? UC.water : UC.fuel }))} />
            <h4 style={{ margin: '14px 0 6px', fontSize: 13 }}>คาร์บอน (tCO₂e/เดือน)</h4>
            <Donut label="สัดส่วนคาร์บอนตามขอบเขต" unit="tCO₂e" dec={1} centerTitle="รวม" size={150}
              items={[{ key: 's1', label: 'Scope 1 (น้ำมันเตา)', value: r.split.carbon.scope1, color: UC.fuel }, { key: 's2', label: 'Scope 2 (ไฟฟ้า Grid)', value: r.split.carbon.scope2, color: UC.elec }]} />
            <p className="sub" style={{ marginTop: 8 }}>ต้นทุน = ปริมาณ × อัตราใน config/tariffs · คาร์บอน = ปริมาณ × EF (Scope 1 = {r.ef.fuel} kgCO₂e/L, Scope 2 = {r.ef.grid} kgCO₂e/kWh) · ยังไม่รวมเชื้อเพลิงเตาหลอม/ยานพาหนะ/สารทำความเย็น</p>
          </Card>
        </div>

        {/* 3 */}
        <Card id="c3" no="03" title="Sankey แผนภาพการไหลของพลังงาน" unit="kW · t/h" ac={UC.air} span chips={liveSrc ? <Chip k={liveSrc} /> : undefined}>
          {flows && flows.total > 0 ? <>
            <p className="sub">ไฟฟ้า (kW): แหล่งจ่าย → แผงจ่ายไฟหลัก → ผู้ใช้ย่อย · ความหนาของแถบ ∝ kW · แตะ/วางเมาส์เพื่อดูค่าและ %</p>
            <Sankey nodes={flows.nodes} links={flows.links} unit="kW" dec={0} total={flows.total} label={`Sankey การไหลของไฟฟ้า หน่วย kW รวม ${nf(flows.total, 0)}: ${flows.nodes.filter((x) => x.value > 0).map((x) => `${x.label} ${nf(x.value, 0)}`).join(', ')}`} />
            <p className="sub" style={{ marginTop: 6 }}>สมดุล: Grid {nf(flows.nodes[0].value, 0)} + Solar {nf(flows.nodes[1].value, 0)}{flows.imbalanceKw > 0 ? ` + ส่วนต่างมิเตอร์ ${nf(flows.imbalanceKw, 0)}` : ''} = {nf(flows.total, 0)} kW = ผู้ใช้ย่อย {nf(flows.consumerSum, 0)} + อื่นๆ {nf(flows.otherKw, 0)} kW{flows.offline.length ? ` · มิเตอร์ออฟไลน์ (ใช้ค่าค้าง): ${flows.offline.join(', ')}` : ''}</p>
          </> : <div className="an-empty">รอข้อมูลสด…</div>}
          {steam && steam.total > 0 && <div className="an-sec">
            <h4>ไอน้ำ (t/h): Header → จุดใช้งาน</h4>
            <Sankey nodes={steam.nodes} links={steam.links} unit="t/h" dec={2} total={steam.total} label={`Sankey การไหลของไอน้ำ หน่วย t/h รวม ${nf(steam.total, 2)}: ${steam.nodes.filter((x) => x.value > 0).map((x) => `${x.label} ${nf(x.value, 2)}`).join(', ')}`} />
            <p className="sub" style={{ marginTop: 6 }}>สูญเสีย/ไม่ได้วัด = Header − ผลรวมมิเตอร์ย่อย = {nf(steam.otherKw, 2)} t/h ({nf((steam.otherKw / steam.total) * 100, 1)}%) — ค่านี้เป็น<b>การประมาณ</b>จากส่วนต่างมิเตอร์ ไม่ใช่การวัดการรั่วโดยตรง</p>
          </div>}
        </Card>

        {/* 4 */}
        <Card id="c4" no="04" title="Heatmap การใช้พลังงาน ชั่วโมง × วันในสัปดาห์" unit="kW (ค่าเฉลี่ยโหลดรวม)" ac={UC.water} span
          chips={H.source === 'demo' ? <Chip k="demo" /> : <Chip k={H.recordedSource === 'real' ? 'rec' : H.recordedSource === 'mixed' ? 'mixed' : 'demo'} text={H.recordedSource === 'mock' ? 'ข้อมูลจำลอง (บันทึกจากตัวจำลอง)' : H.recordedSource === 'mixed' ? 'บันทึกจริงบางส่วน + จำลอง' : undefined} />}>
          <p className="sub">{H.source === 'recorded' ? `ค่าเฉลี่ยโหลดรวมจริงที่บันทึกรายชั่วโมง (เวลาไทย) ตั้งแต่ ${H.since} · ${H.recordedHours} ชั่วโมงที่ครบ` : 'DEMO — ยังบันทึกข้อมูลจริงไม่ถึงเกณฑ์ จึงแสดงโปรไฟล์จำลองแทน'}</p>
          <Heatmap matrix={H.matrix} rows={H.rows} unit="kW" dec={0} min={H.min} max={H.max} counts={H.counts} countText="เฉลี่ยจาก" label={`Heatmap โหลดรวมเฉลี่ยตามชั่วโมงและวันในสัปดาห์ ต่ำสุด ${nf(H.min, 0)} สูงสุด ${nf(H.max, 0)} kW ${H.source === 'demo' ? 'ข้อมูลจำลอง' : ''}`} />
          {H.source === 'demo' && <>
            <div className="ds-note" style={{ marginTop: 10 }}><b>ข้อมูลจำลอง:</b> {H.demoNote}</div>
            <div className="sub" style={{ marginTop: 8 }}>ความคืบหน้าการบันทึกข้อมูลจริง: {H.recordedHours} / {H.minRequired} ชั่วโมง<div className="an-prog" role="progressbar" aria-valuemin={0} aria-valuemax={H.minRequired} aria-valuenow={Math.min(H.minRequired, H.recordedHours)}><i style={{ width: `${Math.min(100, (H.recordedHours / H.minRequired) * 100)}%` }} /></div></div>
          </>}
          {H.source === 'recorded' && H.recordedSource !== 'real' && <div className="ds-note" style={{ marginTop: 10 }}>ข้อมูลที่บันทึกมาจากระบบจำลองมิเตอร์ (DATA_SOURCE=mock) จึงไม่ใช่การใช้พลังงานจริงของโรงงาน · ช่องที่ยังไม่มีข้อมูลแสดงเป็นเส้นประ</div>}
          {H.source === 'recorded' && H.recordedSource === 'real' && <p className="sub" style={{ marginTop: 8 }}>ช่องเส้นประ = ยังไม่มีข้อมูลบันทึกในชั่วโมง/วันนั้น</p>}
        </Card>

        {/* 5 */}
        <Card id="c5" no="05" title="เปรียบเทียบ รายวัน · รายสัปดาห์ · รายเดือน · รายปี" unit={cmeta.unit} ac={UC.steam} span chips={<Chip k={histSrc} />}>
          <div className="an-ctl">
            <Seg label="ช่วงเวลา" value={cg} onChange={setCg} opts={[['day', 'รายวัน'], ['week', 'รายสัปดาห์'], ['month', 'รายเดือน'], ['year', 'รายปี']]} />
            <Seg label="หมวดพลังงาน" value={cu} onChange={setCu} opts={[['electric', 'ไฟฟ้า'], ['water', 'น้ำ'], ['steam', 'ไอน้ำ'], ['air', 'ลมอัด']]} />
          </div>
          <Bars h={250} label={`เปรียบเทียบ${cmeta.label} หน่วย ${cmeta.unit} รายช่วง ${GN[cg][0]} เทียบ${r.comparison.refText[cg]} ล่าสุด ${lastP.label} ${nf(lastP.cur, cmeta.dec)} เทียบ ${nf(lastP.ref, cmeta.dec)}`} unit={cmeta.unit} dec={cmeta.dec} cats={cmp.map((p) => p.short)} xLabelW={cg === 'week' ? 48 : 34}
            tipTitle={(i) => cmp[i].label} tipExtra={(i) => <>เทียบ {cmp[i].refLabel} · <Pct v={cmp[i].changePct} /></>}
            series={[{ key: 'ref', name: 'ช่วงเปรียบเทียบ', color: 'rgba(167,139,250,.55)', values: cmp.map((p) => p.ref) }, { key: 'cur', name: GN[cg][1], color: UC.steam, values: cmp.map((p) => p.cur) }]} />
          <Legend items={[{ name: `${GN[cg][1]} (ครบช่วงแล้ว)`, color: UC.steam }, { name: `เทียบ: ${r.comparison.refText[cg]}`, color: 'rgba(167,139,250,.55)' }]} />
          <div className="an-mini"><span>ล่าสุด ({lastP.label}) <b>{nf(lastP.cur, cmeta.dec)}</b> {cmeta.unit}</span><span>{lastP.refLabel} <b>{nf(lastP.ref, cmeta.dec)}</b> {cmeta.unit}</span><span>เปลี่ยนแปลง <b><Pct v={lastP.changePct} /></b></span></div>
          <p className="sub" style={{ marginTop: 6 }}>เฉพาะช่วงที่ครบแล้ว (ไม่รวมวันนี้/ช่วงปัจจุบัน) · สีแดง ▲ = ใช้เพิ่มขึ้น, สีเขียว ▼ = ใช้ลดลง · {histSrc === 'demo' ? 'ข้อมูลย้อนหลังเป็นข้อมูลจำลอง' : 'วันที่ไม่มีข้อมูลอัปโหลดใช้ค่าจำลอง'}</p>
        </Card>

        <div className="an-grid two an-span">
          {/* 6 */}
          <Card id="c6" no="06" title="Peak Demand รายวัน 30 วันล่าสุด" unit="kW" ac={UC.crit} chips={<><Chip k={histSrc} />{P.rateIsSample && <Est text="อัตราตัวอย่าง" />}</>}>
            <Bars h={230} label={`Peak demand รายวัน 30 วันล่าสุด หน่วย kW สูงสุด ${nf(P.maxKw, 0)} เมื่อ ${P.maxLabel} เฉลี่ย ${nf(P.avgKw, 0)}`} unit="kW" dec={0} cats={P.days.map((d) => d.label.split(' ')[0])} xLabelW={26} highlight={P.maxIdx} valueLabel
              barColor={(_, i) => (i === P.maxIdx ? UC.crit : undefined)} tipTitle={(i) => P.days[i].label} tipExtra={(i) => i === P.maxIdx ? 'Peak สูงสุดของช่วง' : undefined}
              refs={[{ value: P.avgKw, label: `เฉลี่ย ${nf(P.avgKw, 0)}`, color: UC.mut, dash: '3 4', hideLabel: true }]}
              series={[{ key: 'peak', name: 'Peak', color: UC.elec, values: P.days.map((d) => d.peakKw) }]} />
            <Legend items={[{ name: 'Peak รายวัน', color: UC.elec }, { name: `สูงสุด (${P.maxLabel})`, color: UC.crit }, { name: `เส้นประ = เฉลี่ย 30 วัน ${nf(P.avgKw, 0)} kW`, color: UC.mut, line: true, dash: true }]} />
            <div className="an-sec">
              <h4>ผลกระทบค่า Demand <Est /></h4>
              <div className="an-mini" style={{ marginTop: 0 }}><span>อัตรา Demand (TARIFF.demand) <b>{nf(P.rate, 0)}</b> ฿/kW·เดือน</span><span>Peak ฝั่ง Grid <b>{nf(P.maxGridKw, 0)}</b> kW</span><span>ค่า Demand ≈ <b>{nf(P.demandCostBaht, 0)}</b> ฿/เดือน</span></div>
              <div className="an-formula">ค่า Demand ≈ {nf(P.maxGridKw, 0)} kW × {nf(P.rate, 0)} ฿/kW = {nf(P.demandCostBaht, 0)} ฿</div>
              <label className="an-ctl" style={{ marginBottom: 4 }}>ถ้าลด Peak ลง <b style={{ color: 'var(--tx)' }}>{shave}%</b>
                <input className="an-range" type="range" min={0} max={20} step={1} value={shave} onChange={(e) => setShave(Number(e.target.value))} aria-label="เปอร์เซ็นต์ที่ลด Peak" /></label>
              <div className="an-formula">ประหยัด ≈ Peak Grid × %ลด × อัตรา = {nf(P.maxGridKw, 0)} × {shave}% × {nf(P.rate, 0)} = <b>{nf(shaveBaht, 0)} ฿/เดือน</b> (ลด {nf(shaveKw, 0)} kW)</div>
              <p className="sub">{P.formula} · เป็นการประมาณเชิงสถานการณ์ ไม่ใช่ใบแจ้งหนี้จริง (ยังไม่แยก TOU / ค่าปรับ Power Factor)</p>
            </div>
          </Card>
          {/* 7 */}
          <Card id="c7" no="07" title="SEC พลังงานต่อตันผลิตภัณฑ์ รายเดือน" unit={sd.u} ac={sd.c} chips={<><Chip k={secSrc} />{secSrc !== 'upload' && <Est />}</>}>
            <div className="an-ctl"><Seg label="ตัวชี้วัด SEC" value={sm} onChange={setSm} opts={[['kwhPerTon', 'ไฟฟ้า kWh/ตัน'], ['fuelLPerTon', 'น้ำมัน L/ตัน'], ['waterPerTon', 'น้ำ m³/ตัน']]} /></div>
            <AreaLine h={240} label={`SEC ${sd.n} รายเดือน 12 เดือน หน่วย ${sd.u} ล่าสุด ${nf(secVals[secVals.length - 1], sd.d)} ${baseTxt}`} unit={sd.u} dec={sd.d} yZero={false} points xLabels={r.sec.months.map((m) => m.label.split(' ')[0])} xLabelW={34}
              tipTitle={(i) => `${r.sec.months[i].label} · ผลิต ${nf(r.sec.months[i].tons, 0)} ตัน`}
              series={[{ key: 'sec', name: `SEC ${sd.n}`, color: sd.c, values: secVals, width: 2.4 }]} refs={[{ value: baseVal, label: baseTxt, color: '#e8eef8', dash: '6 4', hideLabel: true }]} />
            <Legend items={[{ name: `SEC ${sd.n}`, color: sd.c, line: true }, { name: baseTxt, color: '#e8eef8', line: true, dash: true }]} />
            <p className="sub" style={{ marginTop: 6 }}>SEC = ปริมาณ ÷ ยอดผลิต (ตัน) · แกนตั้งไม่เริ่มที่ 0 เพื่อให้เห็นการเปลี่ยนแปลง · {r.sec.baselineIsUser ? `Baseline = ค่าเฉลี่ยช่วง ${r.sec.baselineRange.start} ถึง ${r.sec.baselineRange.end} ที่ตั้งไว้` : 'ยังไม่ได้ตั้ง Baseline จึงใช้ค่าเฉลี่ย 12 เดือนเป็นเส้นอ้างอิง'}{secSrc !== 'upload' ? ' · ยอดผลิต/ปริมาณบางส่วนเป็นข้อมูลจำลอง' : ''}</p>
          </Card>
          {/* 8 */}
          <Card id="c8" no="08" title="แนวโน้มการปล่อยคาร์บอน รายเดือน (Scope 1 + 2)" unit="tCO₂e" ac={UC.fuel} chips={<><Chip k={histSrc} />{r.carbon.efIsSample && <Est text="EF ตัวอย่าง" />}</>}>
            <Bars h={240} mode="stacked" label={`การปล่อยคาร์บอนรายเดือน 12 เดือน หน่วย tCO₂e เดือนล่าสุด ${carbonLast.label} Scope 1 ${nf(carbonLast.scope1, 1)} Scope 2 ${nf(carbonLast.scope2, 1)} รวม ${nf(carbonLast.total, 1)}`} unit="tCO₂e" dec={1} cats={r.carbon.months.map((m) => m.label.split(' ')[0])} xLabelW={34}
              tipTitle={(i) => r.carbon.months[i].label}
              series={[{ key: 's2', name: 'Scope 2 ไฟฟ้า Grid', color: UC.elec, values: r.carbon.months.map((m) => m.scope2) }, { key: 's1', name: 'Scope 1 น้ำมันเตา', color: UC.fuel, values: r.carbon.months.map((m) => m.scope1) }]} />
            <Legend items={[{ name: 'Scope 2 (ไฟฟ้า Grid)', color: UC.elec }, { name: 'Scope 1 (น้ำมันเตา Boiler)', color: UC.fuel }]} />
            <p className="sub" style={{ marginTop: 6 }}>Scope 2 = kWh Grid × {r.ef.grid} kgCO₂e/kWh ÷ 1000 · Scope 1 = L น้ำมัน × {r.ef.fuel} kgCO₂e/L ÷ 1000 · {r.carbon.efIsSample ? 'EF เป็นค่าตัวอย่าง ต้องแทนด้วยค่าอ้างอิงจริง (เช่น อบก./IPCC) · ' : ''}ไม่รวม Scope 1 อื่นๆ (เตาหลอม/ยานพาหนะ/สารทำความเย็น) → ผลเป็นการประมาณ</p>
          </Card>
          {/* 9 */}
          <Card id="c9" no="09" title="ผลจริงเทียบเป้าหมาย SEC ไฟฟ้า" unit="kWh/ตัน" ac={UC.air} chips={<><Chip k={secSrc} />{tgt > 0 && <span className="ds-chip demo">เป้าหมายสมมติ</span>}</>}>
            <div className="an-ctl">
              <span>เป้าหมายลด SEC จากฐานอ้างอิง</span>
              <Seg label="เป้าหมายลด" value={String(tgt)} onChange={(v) => setTarget(Number(v))} opts={[['0', 'ไม่ตั้ง'], ['3', '3%'], ['5', '5%'], ['10', '10%'], ['15', '15%']]} />
              <label>กำหนดเอง <input className="an-inp" type="number" min={0} max={60} step={0.5} value={tgt || ''} placeholder="%" onChange={(e) => setTarget(Number(e.target.value))} aria-label="เปอร์เซ็นต์เป้าหมายลด SEC" /> %</label>
            </div>
            {tgt > 0 && tVal != null
              ? <div className="ds-note ai" style={{ margin: '0 0 8px' }}>เป้าหมาย = {nf(tBase, 1)} × (1 − {tgt}%) = <b>{nf(tVal, 1)} kWh/ตัน</b> · ฐานอ้างอิง: {r.sec.baselineIsUser ? 'Baseline ที่ตั้งไว้ในระบบ' : 'ค่าเฉลี่ย 12 เดือน (ยังไม่ได้ตั้ง Baseline)'} · <b>เป้าหมายสมมติ</b> เก็บในเบราว์เซอร์นี้เท่านั้น ไม่ใช่เป้าหมายขององค์กร</div>
              : <div className="ds-note" style={{ margin: '0 0 8px' }}><b>ยังไม่ได้ตั้งเป้าหมาย</b> — เลือกเปอร์เซ็นต์ด้านบนเพื่อสร้างเส้นเป้าหมายสมมติ (เก็บในเบราว์เซอร์นี้เท่านั้น)</div>}
            <AreaLine h={240} label={`SEC ไฟฟ้ารายเดือนเทียบเป้าหมาย หน่วย kWh/ตัน ${tVal == null ? 'ยังไม่ได้ตั้งเป้าหมาย' : `เป้าหมายสมมติ ${nf(tVal, 1)} ผ่านเป้า ${met} จาก 12 เดือน`}`} unit="kWh/ตัน" dec={1} yZero={false} points xLabels={r.sec.months.map((m) => m.label.split(' ')[0])} xLabelW={34}
              tipTitle={(i) => r.sec.months[i].label} series={[{ key: 'a', name: 'SEC จริง', color: UC.air, values: kwhSec, width: 2.4 }]}
              refs={tVal != null ? [{ value: tVal, label: `เป้าหมายสมมติ ${nf(tVal, 1)}`, color: '#ffb020', dash: '6 4', hideLabel: true }] : []} />
            <Legend items={[{ name: 'SEC ไฟฟ้า (จริง)', color: UC.air, line: true }, ...(tVal != null ? [{ name: `เป้าหมายสมมติ ${nf(tVal, 1)} kWh/ตัน`, color: '#ffb020', line: true, dash: true }] : [])]} />
            {tVal != null && <div className="an-mini"><span>ผ่านเป้า <b>{met}</b> / 12 เดือน</span><span>เดือนล่าสุด {lastSec.label} <b>{nf(lastSec.kwhPerTon, 1)}</b> {lastSec.kwhPerTon <= tVal ? '✔ ผ่าน' : '✘ ยังไม่ผ่าน'}</span></div>}
          </Card>
        </div>
      </div>
    </div></div>
  );
}
