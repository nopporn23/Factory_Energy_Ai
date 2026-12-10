'use client';
import Link from 'next/link';
import type { AiIntel } from '@/lib/aiIntel';
import { ConfBar, PanelHead, Support, baht, dshort, nf } from './ui';

/** 6) พยากรณ์ค่าใช้จ่ายพลังงาน: สิ้นเดือน + 7 วันข้างหน้า */
export default function CostPanel({ d }: { d: AiIntel['cost'] }) {
  const me = d.monthEnd, n7 = d.next7, T = d.tariff;
  return (
    <section className="ds-card ai-panel" aria-labelledby="ai-p6">
      <PanelHead n={6} title="พยากรณ์ค่าใช้จ่ายพลังงาน" prov={d.prov} hint="การประมาณจากข้อมูลปริมาณ × อัตราค่าพลังงาน" extra={<Link className="ai-link" href="/cost">หน้า /cost →</Link>} />
      {d.tariffIsSample && <div className="ds-note">อัตราค่าพลังงานเป็น<b>ค่าตัวอย่าง</b> (ไม่ได้ตั้ง RATE_* ในเซิร์ฟเวอร์) — ตัวเลข ฿ ทั้งหมดเป็นการประมาณ ไม่ใช่ใบแจ้งหนี้จริง</div>}
      <h4 className="ai-h4">พยากรณ์สิ้นเดือน ({me.label})</h4>
      <div className="ai-nums big">
        <div><span>คาดการณ์สิ้นเดือน</span><b>{baht(me.forecast)}</b></div>
        <div><span>สะสมถึงเมื่อวาน ({me.daysPassed}/{me.daysInMonth} วัน)</span><b>{baht(me.spent)}</b></div>
        <div><span>เทียบเดือนที่แล้ว ({baht(me.lastMonthTotal)})</span><b>{me.vsLastPct == null ? '—' : `${me.vsLastPct >= 0 ? '+' : ''}${nf(me.vsLastPct, 1)}%`}</b></div>
      </div>
      <div className="ai-item-f"><ConfBar c={me.confidence} />
        <Support conf={me.confidence} inputs={[{ label: 'ไฟฟ้า (Grid) ถึงเมื่อวาน', value: baht(me.energyParts.electric) }, { label: 'น้ำ', value: baht(me.energyParts.water) }, { label: 'น้ำมัน', value: baht(me.energyParts.fuel) }, { label: 'Demand (Peak ที่เห็นแล้ว)', value: baht(me.demand) },
          { label: 'ตัวคูณ วันในเดือน ÷ วันที่ผ่าน', value: nf(me.scale, 3) }, { label: 'สูตร', value: me.formula }]} /></div>

      <h4 className="ai-h4">7 วันข้างหน้า (ไม่รวมค่า Demand)</h4>
      <div className="ai-nums big">
        <div><span>รวม 7 วัน (การประมาณ)</span><b>{baht(n7.total)}</b></div>
        <div><span>7 วันที่ผ่านมา (จริงตามข้อมูล)</span><b>{baht(n7.prev7)}</b></div>
        <div><span>เปลี่ยนแปลง</span><b>{n7.vsPrevPct == null ? '—' : `${n7.vsPrevPct >= 0 ? '+' : ''}${nf(n7.vsPrevPct, 1)}%`}</b></div>
      </div>
      <div className="ds-scroll"><table className="ds-table ai-tbl"><thead><tr><th>วันที่</th><th>kWh Grid</th><th>น้ำ m³</th><th>น้ำมัน L</th><th>฿</th></tr></thead>
        <tbody>{n7.days.map((x) => <tr key={x.date}><td>{dshort(x.date)}</td><td className="num">{nf(x.kwhGrid, 0)}</td><td className="num">{nf(x.waterM3, 0)}</td><td className="num">{nf(x.fuelL, 0)}</td><td className="num">{nf(x.cost, 0)}</td></tr>)}</tbody></table></div>
      <div className="ai-item-f"><ConfBar c={n7.confidence} />
        <Support conf={n7.confidence} inputs={[{ label: 'อัตราตัวอย่าง/จริง', value: `ไฟ ${nf(T.elec, 2)} ฿/kWh · น้ำ ${nf(T.water, 2)} ฿/m³ · น้ำมัน ${nf(T.fuel, 2)} ฿/L · Demand ${nf(T.demand, 0)} ฿/kW` }, { label: 'L น้ำมัน ต่อ t ไอน้ำ (เฉลี่ย 30 วัน)', value: nf(n7.fuelPerTon, 2) },
          { label: 'ชุดพยากรณ์ที่ MAPE สูงสุด (ใช้กำหนดความเชื่อมั่น)', value: n7.worstSeries }, { label: 'สูตรรายวัน', value: n7.formula }]} /></div>
      <p className="ai-foot">kWh Grid = kWh รวมพยากรณ์ − kWh Solar พยากรณ์ (Solar ลดการซื้อไฟ) · เป็นการประมาณเชิงสถิติ ไม่รวมสัญญา/TOU/ค่า Ft จริง</p>
    </section>
  );
}
