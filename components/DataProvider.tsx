'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { MeterReading, Snapshot } from '@/lib/types';

const MAX_POINTS = 180;

interface Ctx {
  snap: Snapshot | null;
  connected: boolean;
  /** ประวัติค่า: key = "METER.field" */
  hist: Record<string, number[]>;
  meter: (id: string) => MeterReading | undefined;
}
const C = createContext<Ctx>({ snap: null, connected: false, hist: {}, meter: () => undefined });
export const useData = () => useContext(C);

export default function DataProvider({ children }: { children: ReactNode }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [hist, setHist] = useState<Record<string, number[]>>({});
  const histRef = useRef<Record<string, number[]>>({});

  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (e) => {
      const s: Snapshot = JSON.parse(e.data);
      const h = histRef.current;
      for (const m of s.meters) for (const [k, v] of Object.entries(m.v)) {
        const key = `${m.id}.${k}`;
        const arr = (h[key] ??= []);
        arr.push(v);
        if (arr.length > MAX_POINTS) arr.shift();
      }
      // KPI ที่ใช้เป็นกราฟ
      for (const [k, v] of Object.entries(s.kpi)) {
        const arr = (h[`kpi.${k}`] ??= []);
        arr.push(v as number);
        if (arr.length > MAX_POINTS) arr.shift();
      }
      setHist({ ...h });
      setSnap(s);
      setConnected(true);
    };
    return () => es.close();
  }, []);

  const meter = (id: string) => snap?.meters.find((m) => m.id === id);
  return <C.Provider value={{ snap, connected, hist, meter }}>{children}</C.Provider>;
}
