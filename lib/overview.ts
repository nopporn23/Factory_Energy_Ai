// ข้อมูลฐาน (Baseline) สำหรับการ์ด KPI หน้า Command Center — ค่าเฉลี่ย 7 วันก่อนหน้า (จากข้อมูลย้อนหลัง: อัปโหลด/จำลอง)
// ⚠ ค่าเงิน/คาร์บอนเป็น "การประมาณ" จากอัตราตัวอย่างใน config/tariffs.ts และ config/emission.ts จนกว่าจะตั้งค่าจริง
import { dayRecord, thDayIndex } from '@/lib/history';
import { dayTons } from '@/lib/data/production';
import { hasUploadedDaily } from '@/lib/data/store';
import { productionIsUploaded } from '@/lib/data/production';
import { TARIFF, TARIFF_IS_SAMPLE } from '@/config/tariffs';
import { EF, EF_IS_SAMPLE } from '@/config/emission';

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** ค่ารายวัน (ไม่รวมค่า Demand) ของวันที่ di */
function day(di: number) {
  const e = dayRecord('electric', di), s = dayRecord('steam', di), w = dayRecord('water', di), a = dayRecord('air', di);
  const tons = dayTons(di);
  const cost = e.grid * TARIFF.elec + s.fuel * TARIFF.fuel + w.main * TARIFF.water;
  const co2 = e.grid * EF.grid + s.fuel * EF.fuel;
  return { kwh: e.kwh, grid: e.grid, peak: e.peak, steamT: s.tons, fuelL: s.fuel, waterM3: w.main, airNm3: a.nm3, tons, cost, co2, intensity: tons ? e.kwh / tons : 0 };
}

export function overviewReport(now = Date.now()) {
  const today = thDayIndex(now);
  const last = day(today - 1);
  const prev = Array.from({ length: 7 }, (_, i) => day(today - 2 - i)); // 7 วันก่อนเมื่อวาน
  const b = (k: keyof ReturnType<typeof day>) => avg(prev.map((d) => d[k]));
  const d14 = Array.from({ length: 14 }, (_, i) => day(today - 14 + i));
  return {
    ts: now,
    flags: { dailyUploaded: hasUploadedDaily(), productionUploaded: productionIsUploaded(), tariffIsSample: TARIFF_IS_SAMPLE, efIsSample: EF_IS_SAMPLE },
    tariff: { elec: TARIFF.elec, fuel: TARIFF.fuel, water: TARIFF.water }, ef: EF,
    /** ค่าเฉลี่ยต่อชั่วโมง/นาที จากฐาน 7 วัน */
    base: {
      loadKw: b('kwh') / 24, steamTph: b('steamT') / 24, fuelLh: b('fuelL') / 24, airNm3min: b('airNm3') / 1440, waterM3h: b('waterM3') / 24,
      costPerH: b('cost') / 24, co2PerH: b('co2') / 24,
      kwhDay: b('kwh'), intensity: b('intensity'),
    },
    yesterday: { kwh: last.kwh, cost: last.cost, co2: last.co2, tons: last.tons, intensity: last.intensity },
    daily14: { kwh: d14.map((d) => d.kwh), intensity: d14.map((d) => d.intensity) },
  };
}
export type OverviewReport = ReturnType<typeof overviewReport>;
