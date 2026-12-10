'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Ball, Box, Cyl, Fan, PVArray, Puffs, useLive, glow, type V3 } from './parts';

export const C = { elec: '#facc15', solar: '#ffb020', water: '#00d9ff', feed: '#7be8ff', steam: '#b69cff', air: '#00e5a0', oil: '#ff8a3d' };

/* ================= โรงงานหลัก + Solar หลังคา ================= */
export function Hall({ pv }: { pv: number }) {
  const ribs = Array.from({ length: 13 }, (_, i) => -5.5 + i * 0.917);
  const roofPanels = useMemo(() => {
    const a: { p: V3; rot: V3 }[] = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) a.push({ p: [-3.75 + i * 1.5, 4.5, -1.5 + r * 3.0], rot: [0.35, 0, 0] });
    return a;
  }, []);
  return (
    <group>
      <Box p={[0, 2, 0]} s={[12, 4, 7]} c="#7088ad" m={0.15} ro={0.7} />
      {ribs.map((x) => <Box key={x} p={[x, 2, 3.53]} s={[0.1, 3.9, 0.08]} c="#586e92" shadow={false} />)}
      <Box p={[0, 3.2, 3.54]} s={[10.8, 0.5, 0.04]} c="#0b1220" e="#7dd3fc" ei={0.9} shadow={false} />
      {[-2.6, 2.6].map((x) => (
        <group key={x}>
          <Box p={[x, 1.2, 3.56]} s={[3.2, 2.4, 0.06]} c="#334155" />
          {[0.3, 0.7, 1.1, 1.5, 1.9].map((y) => <Box key={y} p={[x, y, 3.6]} s={[3.1, 0.03, 0.02]} c="#1e293b" shadow={false} />)}
          <Box p={[x, 2.5, 3.6]} s={[3.2, 0.07, 0.03]} c="#fbbf24" e="#fbbf24" ei={1.2} shadow={false} />
        </group>
      ))}
      {/* ขอบหลังคา */}
      <Box p={[0, 4.12, 3.45]} s={[12.1, 0.25, 0.12]} c="#475569" />
      <Box p={[0, 4.12, -3.45]} s={[12.1, 0.25, 0.12]} c="#475569" />
      <Box p={[5.95, 4.12, 0]} s={[0.12, 0.25, 7]} c="#475569" />
      <Box p={[-5.95, 4.12, 0]} s={[0.12, 0.25, 7]} c="#475569" />
      {/* Solar หลังคา (PV-01) */}
      <PVArray items={roofPanels} frac={pv} />
      {/* พัดลมระบายอากาศ */}
      {[-4.8, 4.8].map((x) => (
        <group key={x}><Cyl p={[x, 4.4, -2.6]} rad={0.45} h={0.5} c="#94a3b8" /><Fan p={[x, 4.7, -2.6]} rad={0.4} speed={3} /></group>
      ))}
      {/* ห้อง MDB */}
      <Box p={[-5, 1.1, 4.05]} s={[1.5, 2.2, 1.0]} c="#94a3b8" m={0.4} />
      <Box p={[-5, 1.5, 4.56]} s={[1.0, 0.5, 0.03]} c="#0b1220" e="#22d3ee" ei={1.2} shadow={false} />
      <Ball p={[-5.5, 0.6, 4.58]} rad={0.05} glowColor="#4ade80" />
      <Ball p={[-5.2, 0.6, 4.58]} rad={0.05} glowColor="#fbbf24" />
    </group>
  );
}

/* ================= ตึกเตาหลอม (Sodium Silicate Furnace) ================= */
export function FurnaceHouse({ frac }: { frac: number }) {
  const door = useRef<THREE.MeshStandardMaterial>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const f = useLive(frac);
  useFrame(({ clock }) => {
    const fl = 0.85 + Math.sin(clock.elapsedTime * 7) * 0.08 + Math.sin(clock.elapsedTime * 19) * 0.05;
    if (door.current) door.current.emissiveIntensity = (0.4 + f.current * 2.4) * fl;
    if (lamp.current) lamp.current.intensity = f.current * 9 * fl;
  });
  return (
    <group position={[-9.25, 0, -0.5]}>
      <Box p={[0, 3, 0]} s={[6, 6, 6]} c="#8a7a6e" m={0.1} ro={0.85} />
      <Box p={[0, 6.1, 0]} s={[6.2, 0.25, 6.2]} c="#4b5563" />
      <mesh position={[0, 1.3, 3.02]}><boxGeometry args={[2.4, 2.6, 0.06]} /><meshStandardMaterial ref={door} color="#7c2d12" emissive="#f97316" emissiveIntensity={1} /></mesh>
      <Box p={[0, 1.3, 3.1]} s={[2.9, 3.0, 0.08]} c="#1f2937" shadow={false} o={0.9} />
      <Box p={[0, 1.3, 3.04]} s={[2.4, 2.6, 0.04]} c="#7c2d12" e="#f97316" ei={1.6} shadow={false} />
      <pointLight ref={lamp} position={[0, 1.5, 4.5]} color="#fb923c" distance={9} />
      {/* ปล่องเตา */}
      <Cyl p={[1.8, 9.3, -1.8]} rad={0.55} rtop={0.4} h={6.4} c="#6b7280" m={0.5} />
      {[7, 9.4, 11.4].map((y) => <Cyl key={y} p={[1.8, y, -1.8]} rad={0.5} rtop={0.5} h={0.12} c="#374151" />)}
      <Puffs p={[1.8, 12.5, -1.8]} rate={f.current} rise={4} color="#b8c4d6" size={0.5} drift={1.2} />
      {/* ท่อ/วาล์วบนหลังคา */}
      <Cyl p={[-1.5, 6.5, 0]} rad={0.25} h={4} rot={[0, 0, Math.PI / 2]} c="#94a3b8" m={0.6} />
      <Cyl p={[-2.5, 6.9, 1]} rad={0.45} h={0.7} c="#94a3b8" />
    </group>
  );
}

/* ================= ถังเก็บ Sodium Silicate ================= */
export function SilicateTanks() {
  return (
    <group position={[-9.25, 0, -8.5]}>
      {[-3, 0, 3].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Cyl p={[0, 2.3, 0]} rad={1.1} h={4.6} c="#dbe4f0" m={0.55} ro={0.35} />
          <Cyl p={[0, 4.85, 0]} rad={1.15} rtop={0.1} h={0.55} c="#94a3b8" m={0.5} />
          <Cyl p={[0, 0.1, 0]} rad={1.25} h={0.2} c="#475569" />
          {[1.2, 2.4, 3.6].map((y) => <Cyl key={y} p={[0, y, 0]} rad={1.115} h={0.06} c="#94a3b8" m={0.7} />)}
          <Box p={[1.12, 2.3, 0]} s={[0.05, 4.4, 0.45]} c="#64748b" />
          <Box p={[-0.7, 2.3, 1.0]} s={[0.1, 3.8, 0.04]} c="#0b1220" e="#38bdf8" ei={1.2} shadow={false} />
        </group>
      ))}
      <Cyl p={[0, 0.6, 1.5]} rad={0.12} h={6} rot={[0, 0, Math.PI / 2]} c="#64748b" m={0.7} />
    </group>
  );
}

/* ================= สถานีไฟฟ้า / หม้อแปลง ================= */
export function Substation({ frac }: { frac: number }) {
  const m = useRef<THREE.MeshStandardMaterial>(null);
  const f = useLive(frac);
  useFrame(({ clock }) => { if (m.current) m.current.emissiveIntensity = 0.08 + f.current * 0.25 + Math.sin(clock.elapsedTime * 6) * 0.03; });
  const fence: V3[] = [[0, 0, 3], [0, 0, -3]];
  return (
    <group position={[-16, 0, 6]}>
      <Box p={[0, 0.05, 0]} s={[7.4, 0.1, 6.4]} c="#3b4658" ro={0.95} shadow={false} />
      {fence.map((q, i) => (
        <group key={i}>
          <Box p={[0, 1.0, q[2]]} s={[7.2, 0.05, 0.05]} c="#94a3b8" shadow={false} />
          <Box p={[0, 0.5, q[2]]} s={[7.2, 0.05, 0.05]} c="#94a3b8" shadow={false} />
        </group>
      ))}
      {[-3.6, 3.6].map((x) => (
        <group key={x}>
          <Box p={[x, 1.0, 0]} s={[0.05, 0.05, 6.2]} c="#94a3b8" shadow={false} />
          <Box p={[x, 0.5, 0]} s={[0.05, 0.05, 6.2]} c="#94a3b8" shadow={false} />
        </group>
      ))}
      {[-3.6, 3.6].flatMap((x) => [-3.1, 0, 3.1].map((z) => <Box key={`${x}${z}`} p={[x, 0.55, z]} s={[0.1, 1.1, 0.1]} c="#64748b" />))}
      {/* หม้อแปลง */}
      <mesh position={[0, 1.2, 0]} castShadow><boxGeometry args={[2.4, 1.8, 1.6]} /><meshStandardMaterial ref={m} color="#5b6f8a" emissive={C.elec} metalness={0.7} roughness={0.35} /></mesh>
      {[-1.3, 1.3].flatMap((x) => [-0.6, -0.3, 0, 0.3, 0.6].map((z) => <Box key={`${x}${z}`} p={[x, 1.1, z]} s={[0.1, 1.4, 0.12]} c="#475569" m={0.6} />))}
      <Cyl p={[0, 2.35, -0.2]} rad={0.32} h={2} rot={[0, 0, Math.PI / 2]} c="#7c8da6" m={0.6} />
      {[-0.8, 0, 0.8].map((x) => (
        <group key={x} position={[x, 2.1, 0.3]}>
          <Cyl p={[0, 0.4, 0]} rad={0.11} rtop={0.07} h={0.8} c="#f1f5f9" ro={0.3} />
          {[0.15, 0.3, 0.45, 0.6].map((y) => <Cyl key={y} p={[0, y, 0]} rad={0.16} h={0.04} c="#e2e8f0" />)}
          <Ball p={[0, 0.88, 0]} rad={0.09} glowColor={C.elec} />
        </group>
      ))}
      {/* เสาโครง + สายส่ง */}
      {[-3, 3].map((x) => <Box key={x} p={[x, 3.5, -2.4]} s={[0.22, 7, 0.22]} c="#64748b" m={0.6} />)}
      <Box p={[0, 6.7, -2.4]} s={[6.6, 0.18, 0.2]} c="#64748b" m={0.6} />
      {[-2.2, 0, 2.2].map((x) => <Cyl key={x} p={[x, 6.4, -2.4]} rad={0.08} h={0.4} c="#e2e8f0" />)}
    </group>
  );
}

/* ================= Air Compressor ================= */
export function Compressor({ frac }: { frac: number }) {
  const f = useLive(frac);
  return (
    <group position={[-9.5, 0, 9]}>
      <Box p={[0, 0.1, 0]} s={[8, 0.2, 3.2]} c="#3b4658" ro={0.95} shadow={false} />
      <Box p={[0, 1.4, 0]} s={[4, 2.6, 2.2]} c="#0f9d8f" m={0.45} ro={0.5} />
      {[-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((x) => <Box key={x} p={[x, 1.4, 1.12]} s={[0.1, 1.8, 0.03]} c="#0b5f58" shadow={false} />)}
      <Box p={[0, 2.7, 0]} s={[4.1, 0.1, 2.3]} c="#0b5f58" />
      <Cyl p={[1, 2.95, 0]} rad={0.6} h={0.35} c="#334155" />
      <Fan p={[1, 3.15, 0]} rad={0.52} speed={2 + f.current * 14} />
      <Box p={[-1.4, 1.5, 1.14]} s={[0.7, 0.4, 0.03]} c="#0b1220" e="#34d399" ei={1.5} shadow={false} />
      {/* ถังลม */}
      {[-0.7, 0.9].map((z) => (
        <group key={z} position={[3.1, 0, z]}>
          <Cyl p={[0, 1.4, 0]} rad={0.62} h={2.6} c="#14b8a6" m={0.55} ro={0.35} />
          <mesh position={[0, 2.7, 0]} castShadow><sphereGeometry args={[0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#14b8a6" metalness={0.55} roughness={0.35} /></mesh>
          <Cyl p={[0, 0.2, 0]} rad={0.7} h={0.2} c="#334155" />
          <Ball p={[0.64, 2.0, 0]} rad={0.1} glowColor={C.air} />
        </group>
      ))}
      <Box p={[-3.3, 0.7, 0.2]} s={[1.2, 1.4, 1.1]} c="#6b7f99" m={0.5} />
      <Cyl p={[2.0, 1.0, 0.2]} rad={0.1} h={2.5} rot={[Math.PI / 2, 0, 0]} c="#64748b" m={0.7} />
    </group>
  );
}

/* ================= Boiler (fire-tube หุ้มฉนวน) + ปล่อง + CEMS ================= */
const Ring = ({ p, rad, tube = 0.035, rot = [0, 0, 0] as V3, c = '#9aa4b2' }: { p: V3; rad: number; tube?: number; rot?: V3; c?: string }) => (
  <mesh position={p} rotation={rot} castShadow><torusGeometry args={[rad, tube, 8, 40]} /><meshStandardMaterial color={c} metalness={0.8} roughness={0.3} /></mesh>
);
const Valve = ({ p }: { p: V3 }) => (
  <group position={p}>
    <Cyl rad={0.13} h={0.3} c="#dc2626" m={0.3} ro={0.45} />
    <Cyl p={[0, 0.3, 0]} rad={0.03} h={0.3} c="#94a3b8" m={0.8} />
    <Ring p={[0, 0.46, 0]} rad={0.2} tube={0.03} rot={[Math.PI / 2, 0, 0]} c="#dc2626" />
  </group>
);

export function Boiler({ steam, fuel }: { steam: number; fuel: number }) {
  const lamp = useRef<THREE.PointLight>(null);
  const flame = useRef<THREE.MeshStandardMaterial>(null);
  const led = useRef<THREE.MeshBasicMaterial>(null);
  const f = useLive(fuel);
  useFrame(({ clock }) => {
    const fl = 0.7 + Math.sin(clock.elapsedTime * 9) * 0.15 + Math.sin(clock.elapsedTime * 23) * 0.08;
    if (lamp.current) lamp.current.intensity = f.current * 10 * fl;
    if (flame.current) flame.current.emissiveIntensity = 0.3 + f.current * 2.6 * fl;
    if (led.current) led.current.color.set(Math.sin(clock.elapsedTime * 3) > 0 ? '#86efac' : '#14532d').multiplyScalar(2);
  });
  const WHITE = '#eef1f6';
  const bands = [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4];
  return (
    <group position={[10.5, 0, -4]}>
      <Box p={[0, 0.1, -1.2]} s={[11, 0.2, 7.6]} c="#2a3446" ro={0.95} shadow={false} />
      {/* ฐาน + ตัวหม้อ */}
      <Box p={[0, 0.35, 0]} s={[6.6, 0.3, 2.8]} c="#141922" m={0.4} />
      {[-2, 2].map((x) => <Box key={x} p={[x, 0.78, 0]} s={[0.5, 0.6, 2.2]} c="#1f2937" />)}
      <Cyl p={[0, 2.15, 0]} rad={1.4} h={5.6} rot={[0, 0, Math.PI / 2]} c={WHITE} m={0.55} ro={0.3} seg={48} />
      {bands.map((x) => <Ring key={x} p={[x, 2.15, 0]} rad={1.41} rot={[0, Math.PI / 2, 0]} />)}
      <mesh position={[-2.8, 2.15, 0]} scale={[0.3, 1, 1]} castShadow><sphereGeometry args={[1.4, 32, 20]} /><meshStandardMaterial color={WHITE} metalness={0.55} roughness={0.3} /></mesh>
      {/* หัวหม้อสีแดง + หัวเผา */}
      <Cyl p={[3.05, 2.15, 0]} rad={1.43} h={0.5} rot={[0, 0, Math.PI / 2]} c="#c81e1e" m={0.3} ro={0.45} seg={48} />
      <Cyl p={[3.35, 2.15, 0]} rad={0.95} h={0.14} rot={[0, 0, Math.PI / 2]} c="#9f1717" m={0.4} />
      <Box p={[3.85, 2.15, 0]} s={[0.9, 1.0, 1.1]} c="#111827" m={0.5} />
      <Cyl p={[3.95, 3.0, 0]} rad={0.55} h={0.9} rot={[Math.PI / 2, 0, 0]} c="#c81e1e" m={0.3} ro={0.4} />
      <mesh position={[4.34, 2.15, 0]}><sphereGeometry args={[0.14, 14, 14]} /><meshStandardMaterial ref={flame} color="#7c2d12" emissive="#f97316" /></mesh>
      <pointLight ref={lamp} position={[5, 2.15, 0]} color="#fb923c" distance={7} />
      <Cyl p={[3.6, 0.95, 1.3]} rad={0.26} h={1.7} rot={[0, 0, Math.PI / 2]} c="#475569" m={0.7} />
      {/* ตู้ควบคุม */}
      <Box p={[3.3, 1.0, -1.9]} s={[0.8, 1.6, 0.5]} c="#cbd5e1" m={0.4} />
      <mesh position={[3.3, 1.5, -1.64]}><sphereGeometry args={[0.06, 10, 10]} /><meshBasicMaterial ref={led} toneMapped={false} /></mesh>
      <Box p={[3.3, 1.1, -1.64]} s={[0.5, 0.3, 0.02]} c="#0b1220" e="#38bdf8" ei={0.9} shadow={false} />

      {/* header ไอน้ำ (หุ้มฉนวน) + วาล์วแดง */}
      <Cyl p={[0.6, 4.3, 0]} rad={0.18} h={1.5} c={WHITE} m={0.6} ro={0.35} />
      <Valve p={[0.6, 3.85, 0]} />
      <Cyl p={[-1.95, 5.0, 0]} rad={0.28} h={5.1} rot={[0, 0, Math.PI / 2]} c={WHITE} m={0.55} ro={0.3} />
      {[-4, -3, -2, -1, 0].map((x) => <Ring key={x} p={[x + 0.1, 5.0, 0]} rad={0.29} rot={[0, Math.PI / 2, 0]} />)}
      <Cyl p={[-1, 5.0, 0.3]} rad={0.17} h={0.06} rot={[Math.PI / 2, 0, 0]} c="#f8fafc" />
      <Ball p={[-1, 5.0, 0.35]} rad={0.05} glowColor="#4ade80" />
      {[-0.7, -1.3].map((x) => <Cyl key={x} p={[x, 3.95, 0.5]} rad={0.08} h={0.8} c="#cbd5e1" m={0.9} ro={0.2} />)}

      {/* Flue + ปล่อง + บันไดกรง */}
      <Box p={[-2.8, 3.95, 0]} s={[1.0, 0.9, 1.0]} c={WHITE} m={0.5} />
      <Cyl p={[-2.8, 4.2, -1.5]} rad={0.42} h={2.4} rot={[Math.PI / 2, 0, 0]} c={WHITE} m={0.55} ro={0.3} />
      <Box p={[-2.8, 0.2, -3.1]} s={[1.8, 0.4, 1.8]} c="#4b5563" ro={0.9} />
      <Cyl p={[-2.8, 6.4, -3.1]} rad={0.5} rtop={0.42} h={12} c="#d3d9e2" m={0.85} ro={0.22} />
      {[2, 4, 6, 8, 10, 12].map((y) => <Ring key={y} p={[-2.8, y, -3.1]} rad={y < 6 ? 0.5 - (y - 0.4) * 0.0067 : 0.47 - (y - 6) * 0.004} tube={0.03} rot={[Math.PI / 2, 0, 0]} />)}
      {[-3.4, -2.8].map((z) => <Box key={z} p={[-2.15, 4.8, z]} s={[0.05, 8.8, 0.05]} c="#6b7280" m={0.6} />)}
      {Array.from({ length: 17 }, (_, i) => 0.7 + i * 0.5).map((y) => <Box key={y} p={[-2.15, y, -3.1]} s={[0.04, 0.04, 0.6]} c="#6b7280" m={0.6} shadow={false} />)}
      {[3, 5, 7, 8.8].map((y) => <Ring key={y} p={[-2.15, y, -3.1]} rad={0.45} tube={0.015} rot={[0, Math.PI / 2, 0]} c="#6b7280" />)}
      <Puffs p={[-2.8, 12.4, -3.1]} rate={steam} rise={4.5} size={0.5} drift={1.1} color="#c6cfdc" />

      {/* CEMS: ช่องเก็บตัวอย่างที่ปล่อง + ตู้วิเคราะห์ */}
      <Cyl p={[-2.8, 7.0, -3.1]} rad={1.05} h={0.08} c="#475569" m={0.6} />
      <Ring p={[-2.8, 7.9, -3.1]} rad={1.05} tube={0.02} rot={[Math.PI / 2, 0, 0]} c="#cbd5e1" />
      {Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((a) => <Box key={a} p={[-2.8 + Math.cos(a) * 1.05, 7.45, -3.1 + Math.sin(a) * 1.05]} s={[0.04, 0.9, 0.04]} c="#cbd5e1" shadow={false} />)}
      <Cyl p={[-2.8 - 0.62, 7.5, -3.1]} rad={0.09} h={0.5} rot={[0, 0, Math.PI / 2]} c="#94a3b8" m={0.8} />
      <Cyl p={[-3.1, 4.3, -2.75]} rad={0.035} h={6.4} c="#64748b" m={0.7} />
      <Box p={[-1.0, 1.1, -3.9]} s={[1.0, 2.2, 0.7]} c="#f1f5f9" m={0.3} />
      <Box p={[-1.0, 1.5, -3.53]} s={[0.7, 0.5, 0.02]} c="#0b1220" e="#22d3ee" ei={1.4} shadow={false} />
      <Ball p={[-1.0, 0.8, -3.53]} rad={0.05} glowColor="#4ade80" />

      {/* แท่น Deaerator + ท่อ + ปั๊ม */}
      <group position={[2.6, 0, -3.6]}>
        {[[-1.6, -0.9], [1.6, -0.9], [-1.6, 0.9], [1.6, 0.9]].map(([x, z], i) => <Box key={i} p={[x, 1.65, z]} s={[0.12, 3.3, 0.12]} c="#111827" m={0.5} />)}
        <Box p={[0, 3.3, 0]} s={[3.6, 0.12, 2.1]} c="#1f2937" m={0.5} />
        {[-1.7, 0, 1.7].flatMap((x) => [-1, 1].map((z) => <Box key={`${x}${z}`} p={[x, 3.8, z]} s={[0.04, 1.0, 0.04]} c="#e2e8f0" shadow={false} />))}
        {[-1, 1].map((z) => <Box key={z} p={[0, 4.3, z]} s={[3.5, 0.04, 0.04]} c="#e2e8f0" shadow={false} />)}
        <Cyl p={[0, 4.1, 0]} rad={0.68} h={2.7} rot={[0, 0, Math.PI / 2]} c="#dfe5ee" m={0.6} ro={0.3} />
        {[-1.35, 1.35].map((x) => <mesh key={x} position={[x, 4.1, 0]} scale={[0.35, 1, 1]} castShadow><sphereGeometry args={[0.68, 20, 14]} /><meshStandardMaterial color="#dfe5ee" metalness={0.6} roughness={0.3} /></mesh>)}
        {[-0.8, 0.8].map((x) => <Box key={x} p={[x, 3.5, 0]} s={[0.3, 0.3, 1.0]} c="#334155" />)}
        <Cyl p={[0.3, 5.0, 0]} rad={0.07} h={1.0} c="#cbd5e1" m={0.8} />
        <Cyl p={[-1.0, 1.7, 0.7]} rad={0.13} h={3.2} c={WHITE} m={0.5} />
        <Valve p={[-1.0, 0.9, 0.7]} />
        <Cyl p={[-1.0, 0.45, 1.2]} rad={0.22} h={0.9} rot={[0, 0, Math.PI / 2]} c="#1d4ed8" m={0.5} />
        <Box p={[-1.0, 0.1, 1.2]} s={[1.4, 0.2, 0.7]} c="#111827" />
        {[0, 1, 2, 3].map((i) => (
          <group key={i} position={[0.9 + i * 0.4, 0, 1.3]}>
            <Cyl p={[0, 1.5, 0]} rad={0.1} h={3} c="#d1d5db" m={0.8} ro={0.25} />
            <Valve p={[0, 1.1, 0]} />
          </group>
        ))}
        <Cyl p={[1.5, 0.35, 1.3]} rad={0.13} h={1.8} rot={[0, 0, Math.PI / 2]} c="#d1d5db" m={0.8} ro={0.25} />
      </group>
    </group>
  );
}

/* ================= ถังน้ำมัน Boiler ================= */
export function FuelTank({ level = 0.7 }: { level?: number }) {
  return (
    <group position={[11, 0, 4]}>
      <Box p={[0, 0.1, 0]} s={[6.4, 0.2, 3.6]} c="#3b4658" ro={0.95} shadow={false} />
      {[[-3.1, 0], [3.1, 0]].map(([x]) => <Box key={x} p={[x, 0.2, 0]} s={[0.12, 0.4, 3.6]} c="#52607a" />)}
      {[[0, -1.75], [0, 1.75]].map(([, z]) => <Box key={z} p={[0, 0.2, z]} s={[6.4, 0.4, 0.12]} c="#52607a" />)}
      <Cyl p={[0, 1.55, 0]} rad={1.2} h={4.6} rot={[0, 0, Math.PI / 2]} c="#c26a1a" m={0.5} ro={0.45} />
      {[-2.3, 2.3].map((x) => <mesh key={x} position={[x, 1.55, 0]} scale={[0.3, 1, 1]} castShadow><sphereGeometry args={[1.2, 20, 14]} /><meshStandardMaterial color="#c26a1a" metalness={0.5} roughness={0.45} /></mesh>)}
      {[-1.4, 1.4].map((x) => <Box key={x} p={[x, 0.55, 0]} s={[0.4, 1.1, 1.8]} c="#334155" />)}
      <Cyl p={[0, 2.85, 0]} rad={0.25} h={0.3} c="#475569" />
      <Box p={[2.0, 1.55, 1.22]} s={[0.1, 1.6, 0.05]} c="#0b1220" e={C.oil} ei={level * 1.4} shadow={false} />
    </group>
  );
}

/* ================= ถังน้ำสูง + Pump house ================= */
export function WaterTower({ level }: { level: number }) {
  const w = useRef<THREE.Mesh>(null);
  const l = useLive(level);
  useFrame(() => {
    if (!w.current) return;
    const k = Math.max(0.02, l.current / 100);
    w.current.scale.y += (k - w.current.scale.y) * 0.05;
    w.current.position.y = 5 + w.current.scale.y * 1.3;
  });
  return (
    <group position={[16, 0, -12]}>
      {[[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]].map(([x, z], i) => <Cyl key={i} p={[x, 2.5, z]} rad={0.1} h={5} c="#7a8aa3" m={0.8} ro={0.4} />)}
      {[1.2, 2.8, 4.4].map((y) => <Box key={y} p={[0, y, 0]} s={[2.3, 0.06, 0.06]} c="#64748b" />)}
      {[1.2, 2.8, 4.4].map((y) => <Box key={'z' + y} p={[0, y, 0]} s={[0.06, 0.06, 2.3]} c="#64748b" />)}
      <Cyl p={[0, 6.3, 0]} rad={1.5} h={2.6} open c="#9bd5f5" o={0.18} m={0.3} ro={0.1} />
      <mesh ref={w} position={[0, 6.3, 0]}><cylinderGeometry args={[1.42, 1.42, 2.6, 32]} /><meshStandardMaterial color="#0ea5e9" emissive={C.water} emissiveIntensity={0.8} transparent opacity={0.88} /></mesh>
      <Cyl p={[0, 5.0, 0]} rad={1.55} h={0.12} c="#475569" m={0.8} />
      <Cyl p={[0, 7.6, 0]} rad={1.55} h={0.12} c="#475569" m={0.8} />
      <Cyl p={[0, 8.05, 0]} rad={1.6} rtop={0.1} h={0.8} c="#64748b" m={0.7} />
      <Box p={[1.75, 4.0, 0]} s={[0.05, 8, 0.5]} c="#94a3b8" />
      {/* Pump house */}
      <group position={[-3.2, 0, 1.2]}>
        <Box p={[0, 0.8, 0]} s={[2.6, 1.6, 1.9]} c="#71829e" m={0.3} />
        <Box p={[0, 1.65, 0]} s={[2.8, 0.12, 2.1]} c="#475569" />
        <Box p={[0, 0.9, 0.96]} s={[1.2, 1.1, 0.04]} c="#0b1220" e={C.water} ei={0.5} shadow={false} />
      </group>
    </group>
  );
}

/* ================= Cooling tower ================= */
export function CoolingTower({ frac }: { frac: number }) {
  const f = useLive(frac);
  return (
    <group position={[3, 0, -8]}>
      <Box p={[0, 0.15, 0]} s={[4, 0.3, 4]} c="#2a3446" ro={0.95} shadow={false} />
      <Box p={[0, 1.7, 0]} s={[3.2, 3, 3.2]} c="#a5b8d0" m={0.2} ro={0.6} />
      {[0.5, 0.9, 1.3, 1.7, 2.1, 2.5].map((y) => <Box key={y} p={[0, y + 0.3, 1.62]} s={[3.0, 0.1, 0.06]} c="#334155" shadow={false} />)}
      <Cyl p={[0, 3.45, 0]} rad={1.25} h={0.7} open c="#64748b" m={0.5} />
      <Fan p={[0, 3.5, 0]} rad={1.1} speed={2 + f.current * 6} />
      <Puffs p={[0, 3.8, 0]} rate={f.current} rise={3.2} color="#f1f5f9" size={0.7} drift={0.4} n={12} />
      <Box p={[0, 0.65, -1.62]} s={[0.4, 1.2, 0.06]} c="#0b1220" e={C.water} ei={0.5} shadow={false} />
    </group>
  );
}

/* ================= ลานโซลาร์ภาคพื้น (PV-02) ================= */
export function PVField({ frac }: { frac: number }) {
  const items = useMemo(() => {
    const a: { p: V3; rot: V3 }[] = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) a.push({ p: [-3.9 + i * 1.3, 1.0, -12.2 - r * 2.6], rot: [0.42, 0, 0] });
    return a;
  }, []);
  return (
    <group>
      <Box p={[0, 0.02, -13.5]} s={[11, 0.04, 7]} c="#26364c" ro={1} shadow={false} />
      <PVArray items={items} frac={frac} />
      {[-12.2, -14.8].flatMap((z) => [-3.9, -0.65, 2.6, 4.5].map((x) => <Box key={`${x}${z}`} p={[x, 0.45, z - 0.1]} s={[0.08, 0.9, 0.08]} c="#64748b" />))}
      <Box p={[5.6, 0.7, -11]} s={[0.9, 1.4, 0.6]} c="#9ca3af" m={0.4} />
      <Box p={[5.6, 1.0, -10.68]} s={[0.5, 0.3, 0.03]} c="#0b1220" e={C.solar} ei={1.2} shadow={false} />
    </group>
  );
}

/* ================= พื้น ถนน โคมไฟ ================= */
export function Site({ night = true }: { night?: boolean }) {
  const dashes = Array.from({ length: 16 }, (_, i) => -28 + i * 3.8);
  const lamps = [-24, -14, -4, 6, 16, 26];
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow><planeGeometry args={[200, 200]} /><meshStandardMaterial color={night ? "#0a1220" : "#6f86a3"} roughness={1} /></mesh>
      <Box p={[0, 0.02, -1]} s={[48, 0.04, 32]} c={night ? "#1c2940" : "#95a6bd"} ro={0.95} shadow={false} />
      <Box p={[0, 0.03, 15.5]} s={[70, 0.05, 5]} c={night ? "#151d2c" : "#5d6b7e"} ro={0.9} shadow={false} />
      {dashes.map((x) => <Box key={x} p={[x, 0.07, 15.5]} s={[1.8, 0.02, 0.12]} c="#e2e8f0" e="#e2e8f0" ei={0.35} shadow={false} />)}
      {lamps.map((x) => (
        <group key={x} position={[x, 0, 12.4]}>
          <Cyl p={[0, 2.5, 0]} rad={0.06} h={5} c="#64748b" m={0.7} />
          <Box p={[0, 5.05, 0.4]} s={[0.15, 0.12, 0.9]} c="#475569" />
          <Box p={[0, 4.97, 0.75]} s={[0.35, 0.08, 0.25]} c="#fff7d6" e="#fde68a" ei={night ? 2.2 : 0} shadow={false} />
        </group>
      ))}
      {/* ป้ายโรงงาน */}
      <Box p={[0, 4.55, 3.7]} s={[4.5, 0.55, 0.08]} c="#0b1220" e="#38bdf8" ei={0.8} shadow={false} />
    </group>
  );
}
