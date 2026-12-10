'use client';
import { useMemo } from 'react';
import type { Confidence, Prov } from '@/lib/aiIntel';
import { useData } from '@/components/DataProvider';
import { equipDeviation, EQUIP_DEV_PCT, EQUIP_MIN_N, EQUIP_OK_N, EQUIP_Z } from './equipDeviation';
import { ConfBar, PanelHead, Support, nf } from './ui';

const IDS = ['EM-01', 'EM-02', 'EM-03', 'EM-04', 'EM-05', 'EM-06', 'EM-07', 'EM-08'];
const SCORE = { high: 90, medium: 60, low: 30 } as const;

/** 4) การใช้ไฟรายอุปกรณ์ผิดปกติ — เทียบค่าสดกับการกระจายตัวของตัวเอง (หน้าต่างสั้นจาก SSE ในเบราว์เซอร์นี้) */
export default function EquipmentPanel() {
  const { snap, hist } = useData();
  const demo = !snap || snap.source === 'mock';
  const rows = useMemo(() => {
    const all = [...IDS.map((id) => ({ id, key: `${id}.kw` })), { id: 'AC-01', key: 'AC-01.kw' }];
    return all.map(({ id, key }) => {
      const m = snap?.meters.find((x) => x.id === id);
      const e = equipDeviation(id, m?.name ?? id, m?.online === false ? undefined : hist[key], demo);
      return { ...e, offline: m ? !m.online : false };
    }).sort((a, b) => Number(b.status === 'high' || b.status === 'low') - Number(a.status === 'high' || a.status === 'low') || Math.abs(b.z) - Math.abs(a.z));
  }, [snap, hist, demo]);
  const nMax = Math.max(0, ...rows.map((r) => r.n));
  const flagged = rows.filter((r) => r.status === 'high' || r.status === 'low').length;
  const prov: Prov = !snap ? { kind: 'na', method: 'stat', why: 'ยังไม่ได้รับข้อมูลสด' } : demo ? { kind: 'demo', method: 'stat', why: 'ค่าสดจากมิเตอร์เป็นข้อมูลจำลอง (DATA_SOURCE=mock) — วิธีคำนวณเป็นสถิติจริง' } : { kind: 'stat', method: 'stat', why: 'สถิติจากค่าสดของมิเตอร์จริง' };
  const rule = `ตัวอย่าง ${nMax}: < ${EQUIP_MIN_N} = ยังไม่ประเมิน · < ${EQUIP_OK_N} = ต่ำ · ≥ ${EQUIP_OK_N} = กลาง (หน้าต่างสั้น ไม่ให้ระดับสูง)${demo ? ' · ข้อมูลจำลอง → ต่ำ' : ''}`;
  const lvl = demo || nMax < EQUIP_OK_N ? 'low' : 'medium';
  const conf: Confidence = { level: lvl, rawLevel: nMax >= EQUIP_OK_N ? 'medium' : 'low', score: SCORE[lvl], rule };
  return (
    <section className="ds-card ai-panel" aria-labelledby="ai-p4">
      <PanelHead n={4} title="การใช้ไฟรายอุปกรณ์ผิดปกติ" prov={prov} hint={snap ? `หน้าต่าง: ${nMax} ตัวอย่างล่าสุดของค่า kW จากเบราว์เซอร์นี้ (≈ ${nMax}×รอบอ่านมิเตอร์ 1–2 วินาที, เริ่มนับใหม่เมื่อรีโหลดหน้า) · พบเบี่ยง ${flagged}` : 'รอรับข้อมูลสด…'} />
      <div className="ds-note ai">เกณฑ์: |Modified z| &gt; {EQUIP_Z} และเบี่ยงจาก median ≥ {EQUIP_DEV_PCT}% (เกณฑ์ตัวอย่าง) — เป็นการเทียบกับพฤติกรรมช่วงสั้นของเครื่องเอง ไม่ใช่ค่ามาตรฐาน</div>
      <ul className="ai-list">
        {rows.map((r) => (
          <li key={r.id} className={`ai-item${r.status === 'high' || r.status === 'low' ? ' flag' : ''}`}>
            <div className="ai-item-h">
              <b className="ai-title">{r.id} · {r.name}</b>
              {r.offline ? <span className="ds-chip warn">ออฟไลน์</span>
                : r.status === 'wait' ? <span className="ds-chip">รวบรวมข้อมูล {r.n}/{EQUIP_MIN_N}</span>
                : r.status === 'ok' ? <span className="ds-chip ok">ปกติ</span>
                : <span className="ds-chip crit">{r.status === 'high' ? 'สูงผิดปกติ' : 'ต่ำผิดปกติ'}</span>}
            </div>
            {r.status !== 'wait' && !r.offline && (
              <div className="ai-nums">
                <div><span>ตอนนี้</span><b>{nf(r.now, 1)} <small>kW</small></b></div>
                <div><span>Median</span><b>{nf(r.median, 1)} <small>kW</small></b></div>
                <div><span>ต่างจาก median</span><b>{r.devPct >= 0 ? '+' : ''}{nf(r.devPct, 1)}%</b></div>
                <div><span>Modified z</span><b>{nf(r.z, 2)}</b></div>
              </div>
            )}
            {r.status !== 'wait' && !r.offline && <div className="ai-item-f"><ConfBar c={{ ...conf, level: r.level, score: SCORE[r.level] }} />
              <Support conf={{ ...conf, level: r.level, score: SCORE[r.level] }} inputs={[{ label: 'จำนวนตัวอย่างในหน้าต่าง', value: String(r.n) }, { label: 'ช่วง P5–P95 ของหน้าต่าง', value: `${nf(r.p5, 1)} – ${nf(r.p95, 1)} kW` }, { label: 'สูตร', value: 'z = 0.6745×(ค่าล่าสุด − median)/MAD ; MAD ขั้นต่ำ 0.5% ของ median' }]} /></div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
