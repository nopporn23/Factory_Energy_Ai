import type { UtilityId } from '@/lib/types';

/** ระบบที่มี "มิเตอร์หลัก → มิเตอร์ย่อยแต่ละจุดใช้" (หน้า 3D แบบ manifold) */
export interface ManifoldCfg {
  utility: UtilityId;
  label: string;
  title: string;
  main: string;
  subs: string[];
  flowUnit: string;
  totalUnit: string;
  flowDec: number;
  totalDec: number;
  odoDigits: number;
  odoDec: number;
  accent: string;      // สีมิเตอร์ย่อย / ตัวเลข
  mainAccent: string;  // สีมิเตอร์หลัก
  pipe: string;        // สีท่อ
  body: string;        // สีตัววัดการไหล
  particle: string;    // สีอนุภาคที่ไหล
  threshold: number;   // เกณฑ์เตือนส่วนต่างหลัก-ย่อย (ค่าตัวอย่าง)
  lossLabel: string;
  showExtras: boolean; // แสดงมิเตอร์อื่นของระบบนี้ต่อท้ายหรือไม่
}

export const MANIFOLDS: Partial<Record<UtilityId, ManifoldCfg>> = {
  water: {
    utility: 'water', label: 'น้ำ', title: 'ระบบจ่ายน้ำ: มิเตอร์หลักการประปา → มิเตอร์ย่อยแต่ละแผนก',
    main: 'WM-01', subs: ['WM-02', 'WM-03', 'WM-04', 'WM-05', 'WM-06'],
    flowUnit: 'm³/h', totalUnit: 'm³', flowDec: 2, totalDec: 1, odoDigits: 6, odoDec: 2,
    accent: '#38bdf8', mainAccent: '#22d3ee', pipe: '#5b8db5', body: '#1d6fb8', particle: '#38bdf8',
    threshold: 0.1, lossLabel: 'รั่ว/จุดที่ไม่มีมิเตอร์', showExtras: false,
  },
  steam: {
    utility: 'steam', label: 'ไอน้ำ', title: 'ระบบจ่ายไอน้ำ: มิเตอร์ Header หลัก → มิเตอร์ย่อยแต่ละจุดใช้ไอน้ำ',
    main: 'SM-01', subs: ['SM-02', 'SM-03', 'SM-04', 'SM-05', 'SM-06'],
    flowUnit: 't/h', totalUnit: 't', flowDec: 2, totalDec: 1, odoDigits: 6, odoDec: 2,
    accent: '#e2e8f0', mainAccent: '#fde68a', pipe: '#c4ccd8', body: '#8b95a5', particle: '#f1f5f9',
    threshold: 0.1, lossLabel: 'รั่ว/สูญเสียในท่อ/จุดที่ไม่มีมิเตอร์', showExtras: true,
  },
  air: {
    utility: 'air', label: 'ลมอัด', title: 'ระบบลมอัด: มิเตอร์ Header หลัก → มิเตอร์ย่อยแต่ละพื้นที่',
    main: 'AM-01', subs: ['AM-02', 'AM-03', 'AM-04', 'AM-05', 'AM-06'],
    flowUnit: 'Nm³/min', totalUnit: 'Nm³', flowDec: 2, totalDec: 0, odoDigits: 9, odoDec: 0,
    accent: '#34d399', mainAccent: '#6ee7b7', pipe: '#2f9e8f', body: '#0f766e', particle: '#34d399',
    threshold: 0.15, lossLabel: 'ลมรั่ว/จุดที่ไม่มีมิเตอร์', showExtras: true,
  },
};

export const manifoldIds = (c: ManifoldCfg) => [c.main, ...c.subs];
