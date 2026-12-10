// ตัววิเคราะห์สรุปพลังงานแบบอิงกฎ/สถิติ (rule-based) — ไม่ต้องใช้ API ภายนอก
// ผลลัพธ์เป็น "ข้อสังเกต/ข้อเสนอแนะ" ไม่ใช่ข้อสรุปที่ยืนยันสาเหตุ
import type { Snapshot, UtilityId } from '@/lib/types';
import { UTILITIES } from '@/lib/utilities';
import { DEFS, MONTHS, summary, type Gran, type Point } from '@/lib/history';
import { MANIFOLDS } from '@/lib/manifold';
import { fmt } from '@/lib/format';

export type Level = 'info' | 'watch' | 'alert';
export interface Bullet { text: string; level: Level }
export interface Insight {
  utility: UtilityId; name: string; status: 'ok' | 'watch' | 'alert';
  headline: string; bullets: Bullet[]; suggestions: string[];
  narrative?: string; source: 'rules' | 'llm';
}

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
const sg = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;

export function computeInsights(snap: Snapshot): Insight[] {
  return UTILITIES.map((ui) => {
    const u = ui.id, def = DEFS[u], sm = summary(u);
    const b: Bullet[] = []; const tips: string[] = [];
    const push = (text: string, level: Level = 'info') => b.push({ text, level });
    const unit = def.primary.unit, dec = def.primary.dec;

    // --- เมื่อวาน เทียบ 7 วันก่อนหน้า ---
    const ch7 = pct(sm.yesterday.p, sm.avg7);
    const z = sm.std30 > 0 ? (sm.yesterday.p - sm.avg30) / sm.std30 : 0;
    const bad = def.upBad ? ch7 : -ch7;
    let lv: Level = 'info';
    if (u === 'solar') lv = ch7 <= -35 ? 'watch' : 'info';
    else lv = bad >= 20 ? 'alert' : bad >= 10 ? 'watch' : 'info';
    push(`เมื่อวาน ${fmt(sm.yesterday.p, dec)} ${unit} (${sg(ch7)} เทียบค่าเฉลี่ย 7 วันก่อนหน้า)`, lv);
    if (Math.abs(z) >= 2.5 && u !== 'solar') push(`ค่าเมื่อวานเบี่ยงจากค่าเฉลี่ย 30 วัน ${z.toFixed(1)} เท่าของส่วนเบี่ยงเบนมาตรฐาน — ผิดปกติทางสถิติ (ประมาณ)`, 'alert');

    // --- สะสมเดือนนี้ / ปีนี้ ---
    if (sm.mtd.days > 0) push(`เดือนนี้สะสม ${fmt(sm.mtd.p, dec)} ${unit} (${sg(pct(sm.mtd.p, sm.mtd.prev))} เทียบช่วงเดียวกันของเดือนก่อน)`);
    push(`ปีนี้สะสม ${fmt(sm.ytd.p, dec)} ${unit} (${sg(pct(sm.ytd.p, sm.ytd.prev))} เทียบช่วงเดียวกันของปีก่อน)`);

    // --- เฉพาะหมวด ---
    const m = (id: string, k: string) => snap.meters.find((x) => x.id === id)?.v[k] ?? 0;
    if (u === 'electric') {
      push(`ขณะนี้โหลดรวม ${fmt(snap.kpi.loadKw, 0)} kW · ซื้อจากการไฟฟ้า ${fmt(snap.kpi.gridKw, 0)} kW · Solar ${fmt(snap.kpi.solarSharePct, 0)}% ของโหลด`);
      const pf = m('EM-01', 'pf');
      if (pf > 0 && pf < 0.9) { push(`Power Factor ที่ Main ${pf.toFixed(2)} ค่อนข้างต่ำ`, 'watch'); tips.push('ตรวจ Capacitor bank / โหลดมอเตอร์ที่ทำงานเบา (ข้อเสนอแนะ)'); }
      if (bad >= 10) tips.push('เทียบโหลดเตาหลอมและ Compressor ช่วงที่สูงผิดปกติ และตรวจว่ามีเครื่องเปิดค้างหรือไม่ (ข้อเสนอแนะ)');
    } else if (u === 'solar') {
      push(`ขณะนี้ผลิต ${fmt(snap.kpi.solarKw, 0)} kW (${fmt((snap.kpi.solarKw / 400) * 100, 0)}% ของพิกัด 400 kWp) · Yield เฉลี่ย 30 วัน ${fmt(sm.s30, 2)} kWh/kWp ต่อวัน`);
      if (ch7 <= -35) { push('ผลิตต่ำกว่าปกติมาก อาจเกิดจากสภาพอากาศหรือ Inverter/แผงมีปัญหา', 'watch'); tips.push('ถ้าอากาศปกติแต่ผลิตต่ำ ให้ตรวจ Inverter, สายและความสะอาดของแผง (ข้อเสนอแนะ)'); }
    } else if (u === 'water') {
      const lossY = sm.yesterday.s;
      push(`เมื่อวานมิเตอร์หลักสูงกว่าผลรวมมิเตอร์ย่อย ${lossY.toFixed(1)}%`, lossY > 10 ? 'watch' : 'info');
      if (lossY > 10) tips.push('ตรวจท่อรั่ว/ จุดใช้น้ำที่ไม่มีมิเตอร์ และสอบเทียบมิเตอร์ (ข้อเสนอแนะ)');
    } else if (u === 'steam') {
      const dEff = sm.yesterday.s - sm.s30;
      push(`ประสิทธิภาพ Boiler เมื่อวาน ${sm.yesterday.s.toFixed(1)}% (ประมาณ) เทียบเฉลี่ย 30 วัน ${sm.s30.toFixed(1)}%`, dEff <= -2 ? 'watch' : 'info');
      if (dEff <= -2) tips.push('ตรวจ O₂/อุณหภูมิก๊าซปล่อง, Blowdown, อุณหภูมิน้ำมันเตา และสภาพฉนวน/หัวเผา (ข้อเสนอแนะ)');
      push(`ขณะนี้ไอน้ำ ${fmt(snap.kpi.steamTph, 2)} t/h ความดัน ${fmt(m('SM-01', 'pressure'), 2)} bar · O₂ ปล่อง ${fmt(m('CE-01', 'o2'), 1)}%`);
    } else if (u === 'air') {
      const dSp = pct(sm.yesterday.s, sm.s30);
      push(`Specific Energy เมื่อวาน ${sm.yesterday.s.toFixed(1)} kWh/1000Nm³ (${sg(dSp)} เทียบเฉลี่ย 30 วัน)`, dSp >= 10 ? 'alert' : dSp >= 5 ? 'watch' : 'info');
      if (dSp >= 5) tips.push('ตรวจลมรั่วและความดันตั้งของ Compressor ว่าสูงเกินความจำเป็นหรือไม่ (ข้อเสนอแนะ)');
    }

    // --- แจ้งเตือนสดจากมิเตอร์ ---
    for (const a of snap.alerts.filter((x) => x.utility === u)) push(`ตอนนี้: ${a.text}`, a.level === 'crit' ? 'alert' : 'watch');
    const mf = MANIFOLDS[u];
    if (mf && !snap.alerts.some((x) => x.utility === u && x.id.startsWith('bal-'))) {
      const main = m(mf.main, 'flow'), subs = mf.subs.reduce((a2, id) => a2 + m(id, 'flow'), 0);
      if (main > 0.05) push(`ขณะนี้ส่วนต่างมิเตอร์หลัก-ย่อย ${(((main - subs) / main) * 100).toFixed(1)}%`);
    }

    const worst = b.some((x) => x.level === 'alert') ? 'alert' : b.some((x) => x.level === 'watch') ? 'watch' : 'ok';
    const first = b.find((x) => x.level === (worst === 'ok' ? 'info' : worst));
    const headline = worst === 'ok' ? `ปกติ — เมื่อวาน ${fmt(sm.yesterday.p, dec)} ${unit} (${sg(ch7)} เทียบ 7 วัน)` : `${worst === 'alert' ? 'ผิดปกติ' : 'เฝ้าระวัง'} — ${first!.text}`;
    if (!tips.length) tips.push('ไม่พบความผิดปกติสำคัญ ติดตามแนวโน้มต่อเนื่อง');
    return { utility: u, name: ui.name, status: worst, headline, bullets: b, suggestions: tips, source: 'rules' };
  });
}

/** ข้อสังเกตประกอบรายวัน/เดือน/ปี */
export function explainSeries(u: UtilityId, g: Gran, pts: Point[]): string[] {
  const def = DEFS[u]; const unit = def.primary.unit, dec = def.primary.dec;
  const out: string[] = [];
  if (!pts.length) return out;
  const vals = pts.map((x) => x.p);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const mx = pts.reduce((a, b) => (b.p > a.p ? b : a)), mn = pts.reduce((a, b) => (b.p < a.p ? b : a));
  const per = g === 'day' ? 'วัน' : g === 'month' ? 'เดือน' : 'ปี';
  out.push(`${per}ที่สูงสุดคือ ${mx.label} (${fmt(mx.p, dec)} ${unit}, ${sg(pct(mx.p, avg))} จากค่าเฉลี่ย) · ต่ำสุดคือ ${mn.label} (${fmt(mn.p, dec)} ${unit}, ${sg(pct(mn.p, avg))})`);

  if (g === 'day') {
    const sun = pts.filter((x) => x.label.includes('(อา)')), wk = pts.filter((x) => !x.label.includes('(อา)'));
    if (sun.length && wk.length) {
      const d = pct(sun.reduce((a, b) => a + b.p, 0) / sun.length, wk.reduce((a, b) => a + b.p, 0) / wk.length);
      if (Math.abs(d) >= 4 && u !== 'solar') out.push(`วันอาทิตย์${d < 0 ? 'ต่ำกว่า' : 'สูงกว่า'}วันอื่นเฉลี่ย ${Math.abs(d).toFixed(1)}% (สอดคล้องกับรูปแบบการผลิตรายสัปดาห์ในข้อมูล)`);
    }
    // หาวันผิดปกติโดยเทียบกับ "วันประเภทเดียวกัน" (วันอาทิตย์เทียบวันอาทิตย์) เพื่อไม่ให้รูปแบบรายสัปดาห์ถูกนับเป็นความผิดปกติ
    const mean = (a: Point[]) => (a.length ? a.reduce((x, y) => x + y.p, 0) / a.length : 0);
    const mS = mean(sun), mW = mean(wk);
    const dev = (x: Point) => pct(x.p, x.label.includes('(อา)') ? mS : mW);
    const sd = Math.sqrt(pts.reduce((a, x) => a + dev(x) ** 2, 0) / pts.length);
    const odd = pts.filter((x) => sd > 0 && Math.abs(dev(x)) / sd >= 2).slice(0, 3);
    if (odd.length) out.push(`วันที่เบี่ยงจากวันประเภทเดียวกันมาก (≥ 2σ): ${odd.map((x) => `${x.label} ${sg(dev(x))}`).join(', ')} — ควรตรวจสอบสาเหตุ`);
    const h = Math.floor(pts.length / 2);
    const a1 = pts.slice(0, h).reduce((a, b) => a + b.p, 0) / h, a2 = pts.slice(h).reduce((a, b) => a + b.p, 0) / (pts.length - h);
    out.push(`ครึ่งหลังของช่วง${a2 >= a1 ? 'สูงกว่า' : 'ต่ำกว่า'}ครึ่งแรก ${Math.abs(pct(a2, a1)).toFixed(1)}%`);
  } else if (g === 'month') {
    const hot = pts.filter((x) => ['มี.ค.', 'เม.ย.', 'พ.ค.'].some((m) => x.label.startsWith(m))), rest = pts.filter((x) => !hot.includes(x));
    if (hot.length && rest.length) {
      const d = pct(hot.reduce((a, b) => a + b.p, 0) / hot.length, rest.reduce((a, b) => a + b.p, 0) / rest.length);
      if (u === 'solar') out.push(`ช่วง มี.ค.–พ.ค. ผลิต${d >= 0 ? 'สูงกว่า' : 'ต่ำกว่า'}เดือนอื่นเฉลี่ย ${Math.abs(d).toFixed(1)}% ส่วนฤดูฝนมักผลิตต่ำลง (ข้อสังเกตทั่วไป — ควรเทียบกับข้อมูลสภาพอากาศจริง)`);
      else if (Math.abs(d) >= 2) out.push(`ช่วง มี.ค.–พ.ค. ${d >= 0 ? 'สูงกว่า' : 'ต่ำกว่า'}เดือนอื่นเฉลี่ย ${Math.abs(d).toFixed(1)}% (อาจเกี่ยวกับอุณหภูมิ/ฤดูกาล — เป็นข้อสังเกต ยังไม่ยืนยันสาเหตุ)`);
    }
    const last = pts[pts.length - 1];
    if (last.change !== null) out.push(`${last.label} ${sg(last.change)} เมื่อเทียบเดือนเดียวกันของปีก่อน`);
  } else {
    pts.forEach((x) => { if (x.change !== null) out.push(`ปี ${x.label}: ${sg(x.change)} เมื่อเทียบปีก่อน`); });
  }
  void MONTHS;
  return out;
}
