export type UtilityId = 'electric' | 'solar' | 'water' | 'steam' | 'air';

export interface RegDef {
  addr: number;
  /** Modbus function: 3 = holding registers, 4 = input registers */
  fc?: 3 | 4;
  type: 'f32' | 'u16' | 'i16' | 'u32';
  scale?: number;
  /** true = low word first (word-swapped) for 32-bit types */
  wordSwap?: boolean;
}

export interface FieldDef {
  key: string;
  label: string;
  unit: string;
  dec: number;
  reg: RegDef;
}

export interface DeviceDef {
  id: string;
  utility: UtilityId;
  name: string;
  host: string;
  port: number;
  unit: number;
  fields: FieldDef[];
}

export interface MeterReading {
  id: string;
  utility: UtilityId;
  name: string;
  online: boolean;
  v: Record<string, number>;
}

export interface Kpi {
  gridKw: number;
  solarKw: number;
  loadKw: number;
  solarSharePct: number;
  steamTph: number;
  boilerEffPct: number;
  steamPerFuel: number; // kg steam / L fuel oil
  waterM3h: number;
  airFlow: number;
  airSpecific: number; // kW / (Nm3/min)
}

export interface Alert {
  id: string;
  level: 'warn' | 'crit';
  utility: UtilityId;
  text: string;
  /** (ไม่บังคับ) ข้อมูลเชิงโครงสร้างสำหรับ Alarm Center */
  equipment?: string;
  value?: number | null;
  unit?: string;
  threshold?: number | null;
}

export interface Snapshot {
  ts: number;
  source: 'mock' | 'modbus' | 'push';
  meters: MeterReading[];
  kpi: Kpi;
  alerts: Alert[];
}
