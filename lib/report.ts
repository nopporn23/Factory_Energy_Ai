// รายงานสรุปผู้บริหารประจำเดือน — ประกอบจากข้อมูลย้อนหลัง/ค่าใช้จ่าย/คาร์บอน
// ⚠ ข้อมูลย้อนหลังเป็นข้อมูลจำลอง, อัตราค่าพลังงานและ Emission Factor อาจเป็นค่าตัวอย่าง → ทุกตัวเลข "การประมาณ"
//   ข้อสรุปและข้อเสนอแนะสร้างจากกฎ (rule-based) ไม่ใช่การวินิจฉัยของวิศวกร — ต้องให้ผู้เชี่ยวชาญทบทวนก่อนใช้ตัดสินใจ
import { DEFS, MONTHS, series, thDayIndex, HISTORY_SOURCE, type Point } from '@/lib/history';
import { monthCost, type MonthCost } from '@/lib/cost';
import { EF, EF_IS_SAMPLE } from '@/config/emission';
import { TARIFF, TARIFF_IS_SAMPLE } from '@/config/tariffs';
import { UTILITIES } from '@/lib/utilities';
import type { UtilityId } from '@/lib/types';

const DAY = 86_400_000;
const mStart = (y: number, m: number) => Math.floor(Date.UTC(y, m, 1) / DAY);
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
const thYY = (y: number) => String((y + 543) % 100).padStart(2, '0');
const f = (v: number, d = 0) => v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
const sgn = (v: number | null, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`);
const baht = (v: number) => (Math.abs(v) >= 1e6 ? `฿${(v / 1e6).toFixed(2)} ล้าน` : `฿${f(v)}`);

export interface ReportUtil {
  id: UtilityId; name: string; color: string; label: string; unit: string; dec: number; value: number;
  momPct: number | null; yoyPct: number | null; secLabel: string; secUnit: string; secDec: number; sec: number; secPrev: number;
  status: 'ok' | 'watch' | 'alert'; upBad: boolean;
}
export interface ReportMonthOpt { key: string; label: string }

export function monthlyReport(key?: string, now = Date.now()) {
  // 13 เดือนที่ครบแล้ว (เก่า→ใหม่): ตัวแรกใช้เป็น "เดือนก่อนหน้า" ของเดือนที่เก่าที่สุดในรายการ
  const base = series('electric', 'month', 13, now);
  const options: ReportMonthOpt[] = base.slice(1).map((p) => ({ key: p.key, label: p.label })).reverse();
  const idx = Math.max(1, base.findIndex((p) => p.key === key) === -1 ? base.length - 1 : base.findIndex((p) => p.key === key));
  const pt = base[idx], pv = base[idx - 1];
  const [Y, M1] = pt.key.split('-').map(Number); const M = M1 - 1;
  const cost = (p: Point) => monthCost(p.from, p.to, p.key, p.label);
  const cur = cost(pt), prev = cost(pv);
  const ya = monthCost(mStart(Y - 1, M), mStart(Y - 1, M + 1), 'ya', 'ปีก่อน');
  const hist: MonthCost[] = base.slice(1).map(cost);
  const avg12 = hist.reduce((a, m) => a + m.total, 0) / hist.length;

  const carbon = (m: MonthCost) => { const s2 = (m.kwhGrid * EF.grid) / 1000, s1 = (m.fuelL * EF.fuel) / 1000; return { scope1: s1, scope2: s2, total: s1 + s2, avoided: (m.solarKwh * EF.grid) / 1000 }; };
  const cc = carbon(cur), cp = carbon(prev), cy = carbon(ya);

  const utils: ReportUtil[] = (['electric', 'solar', 'water', 'steam', 'air'] as UtilityId[]).map((id) => {
    const s = series(id, 'month', 13, now); const p = s[idx], q = s[idx - 1]; const d = DEFS[id]; const ui = UTILITIES.find((u) => u.id === id)!;
    const mom = pct(p.p, q.p);
    const bad = mom == null ? 0 : d.upBad ? mom : -mom; // % ที่ "แย่ลง"
    return {
      id, name: ui.short, color: ui.color, label: d.primary.label, unit: d.primary.unit, dec: d.primary.dec, value: p.p,
      momPct: mom, yoyPct: p.change, secLabel: id === 'electric' ? 'Peak รวม Grid+Solar (ประมาณ)' : d.secondary.label, secUnit: d.secondary.unit, secDec: d.secondary.dec, sec: p.s, secPrev: q.s,
      status: bad > 20 ? 'alert' : bad > 10 ? 'watch' : 'ok', upBad: d.upBad,
    };
  });
  const U = (id: UtilityId) => utils.find((u) => u.id === id)!;

  // ---------- ข้อสรุป (rule-based) ----------
  const momT = pct(cur.total, prev.total), yoyT = pct(cur.total, ya.total), vsAvg = pct(cur.total, avg12);
  const items = [
    { k: 'ค่าไฟ (พลังงาน)', v: cur.electric }, { k: 'ค่าไฟ (Demand)', v: cur.demand }, { k: 'ค่าน้ำประปา', v: cur.water }, { k: 'ค่าน้ำมันเตา (Boiler)', v: cur.fuel },
  ];
  const top = [...items].sort((a, b) => b.v - a.v)[0];
  const findings: { text: string; level: 'info' | 'watch' | 'alert' }[] = [];
  findings.push({ text: `ค่าพลังงานรวม ${baht(cur.total)} (${sgn(momT)} เทียบเดือนก่อน, ${sgn(yoyT)} เทียบเดือนเดียวกันปีก่อน, ${sgn(vsAvg)} เทียบค่าเฉลี่ย 12 เดือน ${baht(avg12)})`, level: momT != null && momT > 10 ? 'watch' : 'info' });
  findings.push({ text: `สัดส่วนค่าใช้จ่ายสูงสุดคือ ${top.k} ${baht(top.v)} (${f((top.v / cur.total) * 100, 1)}% ของทั้งหมด)`, level: 'info' });
  const dem = pct(cur.peakKw, prev.peakKw);
  findings.push({ text: `Peak Demand ฝั่ง Grid ≈ ${f(cur.peakKw)} kW (${sgn(dem)} เทียบเดือนก่อน) → ค่า Demand ${baht(cur.demand)}`, level: dem != null && dem > 5 ? 'watch' : 'info' });
  findings.push({ text: `Solar ผลิต ${f(cur.solarKwh)} kWh ลดค่าไฟได้ประมาณ ${baht(cur.solarSaving)} (${f(cur.solarKwh * 100 / Math.max(1, cur.kwhGrid + cur.solarKwh), 1)}% ของพลังงานไฟฟ้าทั้งหมด)`, level: 'info' });
  const st = U('steam'); const effD = st.sec - st.secPrev;
  findings.push({ text: `ประสิทธิภาพ Boiler (ประมาณ) ${f(st.sec, 1)}% (${effD >= 0 ? '+' : ''}${f(effD, 1)} จุด เทียบเดือนก่อน)`, level: effD < -2 ? 'watch' : 'info' });
  const wt = U('water');
  findings.push({ text: `ส่วนต่างมิเตอร์น้ำหลัก–ย่อย ${f(wt.sec, 1)}% ของน้ำเข้า (ส่วนที่ไม่มีมิเตอร์ย่อยรองรับ รวมถึงอาจเป็นการรั่ว/ใช้ที่ไม่ได้วัด)`, level: wt.sec > 10 ? 'watch' : 'info' });
  const ar = U('air'); const arD = pct(ar.sec, ar.secPrev);
  findings.push({ text: `Specific Energy ลมอัด ${f(ar.sec, 1)} kWh/1000 Nm³ (${sgn(arD)} เทียบเดือนก่อน)`, level: arD != null && arD > 5 ? 'watch' : 'info' });
  const cm = pct(cc.total, cp.total);
  findings.push({ text: `Carbon Footprint ≈ ${f(cc.total, 1)} tCO₂e (Scope 1 ${f(cc.scope1, 1)} · Scope 2 ${f(cc.scope2, 1)}) ${sgn(cm)} เทียบเดือนก่อน; Solar ช่วยหลีกเลี่ยงได้ ≈ ${f(cc.avoided, 1)} tCO₂e`, level: cm != null && cm > 10 ? 'watch' : 'info' });

  const recs: string[] = [];
  if (dem != null && dem > 5) recs.push('ตรวจช่วงเวลาที่เกิด Peak Demand และเลื่อนการสตาร์ทมอเตอร์/เตาหลอมขนาดใหญ่ไม่ให้ซ้อนกัน (Demand 1 kW ≈ ' + baht(TARIFF.demand) + '/เดือน)');
  if (effD < -2 || st.sec < 80) recs.push('ตรวจสภาพการเผาไหม้ Boiler (O₂ ปล่อง, อุณหภูมิปล่อง, ความสะอาดผิวแลกเปลี่ยนความร้อน) และอุณหภูมิน้ำป้อน/น้ำมันเตา');
  if (wt.sec > 10) recs.push('สำรวจจุดรั่วและจุดใช้น้ำที่ยังไม่มีมิเตอร์ย่อย เพื่อลดส่วนต่างระหว่างมิเตอร์หลักกับมิเตอร์ย่อย');
  if (arD != null && arD > 5) recs.push('ตรวจการรั่วของระบบลมอัด (ช่วงไม่เดินเครื่อง) และปรับ Setpoint ความดัน/การทำงานแบบ Load-Unload ของคอมเพรสเซอร์');
  if (cur.solarKwh > 0 && cc.avoided > 0) recs.push('ติดตามผลผลิต Solar เทียบกับสภาพอากาศ และกำหนดรอบทำความสะอาดแผงเมื่อผลผลิตต่อวันลดลงผิดปกติ');
  if (recs.length === 0) recs.push('ไม่พบความผิดปกติเชิงตัวเลขที่เกินเกณฑ์เฝ้าระวังภายใน — ติดตามต่อเนื่องและทบทวนเป้าหมายรายเดือน');
  recs.push('ตั้งเป้าหมายรายเดือนจากข้อมูลจริง (Baseline) และเทียบกับยอดผลิต เพื่อคำนวณ SEC (kWh/ตัน) ซึ่งรายงานนี้ยังไม่มี เพราะยังไม่ได้เชื่อมข้อมูลยอดผลิต');

  const headline = `เดือน ${pt.label} ค่าพลังงานรวม ${baht(cur.total)} ${momT == null ? '' : momT >= 0 ? `เพิ่มขึ้น ${f(momT, 1)}%` : `ลดลง ${f(-momT, 1)}%`} จากเดือนก่อน` +
    ` · ปล่อย CO₂e ≈ ${f(cc.total, 1)} ตัน · Solar ช่วยลดค่าไฟ ≈ ${baht(cur.solarSaving)}`;

  return {
    ts: now, dataIsMock: HISTORY_SOURCE === 'mock', tariffIsSample: TARIFF_IS_SAMPLE, efIsSample: EF_IS_SAMPLE, tariff: TARIFF, ef: EF,
    period: { key: pt.key, label: pt.label, days: cur.days, fullName: `${MONTHS[M]} ${Y + 543}` }, options,
    headline,
    cost: {
      cur, prev, yearAgo: ya, avg12, momPct: momT, yoyPct: yoyT, vsAvgPct: vsAvg,
      lines: items.map((i) => ({ ...i, share: (i.v / cur.total) * 100 })),
      months: hist.map((m) => ({ label: m.label, electric: m.electric, demand: m.demand, water: m.water, fuel: m.fuel, total: m.total, selected: m.key === pt.key })),
    },
    carbon: { cur: cc, prev: cp, yearAgo: cy, momPct: cm },
    utils, findings, recs,
  };
}
export type MonthlyReport = ReturnType<typeof monthlyReport>;

/** ข้อความสรุปรายงานสำหรับส่งทาง LINE/Telegram/Email (ข้อความล้วน) */
export function reportText(r: MonthlyReport, baseUrl = process.env.PUBLIC_URL ?? ''): string {
  const tag = r.dataIsMock ? '[ข้อมูลจำลอง] ' : '';
  const L = [`${tag}📊 รายงานพลังงานประจำเดือน ${r.period.fullName}`, '', r.headline, ''];
  L.push(`• ค่าพลังงานรวม ${baht(r.cost.cur.total)} (${sgn(r.cost.momPct)} MoM)`);
  L.push(`• ไฟฟ้า ${f(r.utils[0].value)} kWh · Peak ≈ ${f(r.cost.cur.peakKw)} kW`);
  L.push(`• Carbon ≈ ${f(r.carbon.cur.total, 1)} tCO₂e (${sgn(r.carbon.momPct)} MoM)`);
  const watch = r.utils.filter((u) => u.status !== 'ok'); if (watch.length) L.push(`• ⚠ เฝ้าระวัง: ${watch.map((u) => u.name).join(', ')}`);
  L.push('', 'ประเด็นสำคัญ:'); r.findings.filter((x) => x.level !== 'info').slice(0, 3).forEach((x) => L.push(`- ${x.text}`));
  if (r.dataIsMock || r.tariffIsSample || r.efIsSample) L.push('', '⚠ ตัวเลขเป็นการประมาณ (ข้อมูลจำลอง/อัตราตัวอย่าง)');
  if (baseUrl) L.push('', `ดูรายงานเต็ม: ${baseUrl.replace(/\/$/, '')}/report?month=${r.period.key}`);
  return L.join('\n');
}
