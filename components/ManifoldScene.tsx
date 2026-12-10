'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Box, Cyl, Flow, type V3 } from './scene/parts';
import Lcd from './scene/Lcd';

export interface WaterMeter { id: string; name: string; flow: number; total: number }
export interface ManifoldStyle { accent: string; mainAccent: string; pipe: string; body: string; particle: string; flowUnit: string; flowDec: number; totalUnit: string; totalDec: number }

const ROW = 4.6;
const f1 = (v: number, d = 1) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

function Valve({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Cyl rad={0.17} h={0.3} c="#dc2626" m={0.3} ro={0.45} />
      <Cyl p={[0, 0.3, 0]} rad={0.03} h={0.3} c="#94a3b8" m={0.8} />
      <mesh position={[0, 0.46, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.03, 8, 24]} /><meshStandardMaterial color="#dc2626" /></mesh>
    </group>
  );
}

/* สถานีมิเตอร์: ท่อลงจาก header → ตัววัดการไหล (flow sensor) → วาล์ว + ป้าย LCD */
function Station({ m, main, selected, onSelect, rate, st }: { m: WaterMeter; main?: boolean; selected: boolean; onSelect: (id: string) => void; rate: number; st: ManifoldStyle }) {
  const accent = main ? st.mainAccent : st.accent;
  const pr = main ? 0.2 : 0.13;
  return (
    <group
      onClick={(e) => { e.stopPropagation(); onSelect(m.id); }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <Box p={[0, 0.05, 0]} s={[1.5, 0.1, 1.1]} c="#1f2937" />
      <Cyl p={[0, 1.7, 0]} rad={pr} h={3.2} c={st.pipe} m={0.85} ro={0.25} />
      {/* ตัววัดการไหล */}
      <Cyl p={[0, 1.0, 0]} rad={pr + 0.16} h={0.55} c={st.body} m={0.5} ro={0.35} />
      {[0.7, 1.3].map((y) => <Cyl key={y} p={[0, y, 0]} rad={pr + 0.1} h={0.07} c="#cbd5e1" m={0.8} ro={0.25} />)}
      <Box p={[pr + 0.28, 1.0, 0]} s={[0.22, 0.3, 0.3]} c="#0b1220" m={0.4} />
      <Valve p={[0, 0.3, 0]} />
      {/* ป้าย LCD */}
      {[-0.65, 0.65].map((x) => <Box key={x} p={[x, 0.8, 0.5]} s={[0.07, 1.6, 0.07]} c="#475569" m={0.5} />)}
      <Box p={[0, 1.95, 0.5]} s={[1.4, 1.0, 0.07]} c="#0b1220" m={0.5} />
      <group position={[0, 1.95, 0.55]}><Lcd d={{ id: m.id, name: m.name, value: f1(m.flow, st.flowDec), unit: st.flowUnit, subLabel: `สะสม ${st.totalUnit}`, sub: f1(m.total, st.totalDec) }} accent={accent} w={1.28} h={0.8} /></group>
      <Flow points={[[0, 3.25, 0], [0, 1.7, 0], [0, 0.3, 0]]} color={st.particle} rate={rate} n={main ? 10 : 7} pipe={0.02} size={main ? 0.1 : 0.07} />
      {selected && <Box p={[0, 1.7, 0.2]} s={[1.7, 3.5, 1.4]} c={accent} e={accent} ei={1} o={0.12} shadow={false} />}
    </group>
  );
}

function Rig({ cols, span, depth }: { cols: number; span: number; depth: number }) {
  const { camera, size, controls } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const portrait = cols < 6;
    const H = portrait ? 4.8 + depth : 4.6;
    const dist = Math.max((span / 2 + 0.7) / (t * aspect), (H / 2 + 0.3) / t) * 1.02;
    const ty = 1.7, tz = -depth / 2;
    cam.position.set(0, ty + (portrait ? dist * 0.9 : 0.6), tz + dist * (portrait ? 0.7 : 1));
    cam.lookAt(0, ty, tz);
    const c = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (c) { c.target.set(0, ty, tz); c.update(); }
  }, [camera, size, cols, span, depth, controls]);
  return null;
}

function Room({ meters, selected, onSelect, cols, st }: { meters: WaterMeter[]; selected: string | null; onSelect: (id: string) => void; cols: number; st: ManifoldStyle }) {
  const gap = 0.35;
  const W = (i: number) => (i === 0 ? 2.0 : 1.7);
  const rows: number[][] = [];
  if (cols >= 6) rows.push(meters.map((_, i) => i));
  else { rows.push([0, 1, 2]); rows.push([3, 4, 5].filter((i) => i < meters.length)); }
  const rowW = rows.map((r) => r.reduce((a, i) => a + W(i) + gap, -gap));
  const span = Math.max(...rowW);
  const depth = (rows.length - 1) * ROW;
  const pos: Record<number, [number, number]> = {};
  rows.forEach((r, ri) => { let x = -rowW[ri] / 2; r.forEach((i) => { pos[i] = [x + W(i) / 2, -ri * ROW]; x += W(i) + gap; }); });
  const mainFlow = Math.max(1, meters[0]?.flow ?? 1);
  const rateOf = (v: number) => Math.min(1, v / (mainFlow * 0.85));

  // header ของแต่ละแถว (แถวถัดไปรับน้ำต่อจากปลายขวาของแถวแรก)
  const x0r0 = pos[rows[0][0]][0], x1r0 = pos[rows[0][rows[0].length - 1]][0];
  const headers = rows.map((r, ri) => {
    const xs = r.map((i) => pos[i][0]);
    const a = ri === 0 ? Math.min(...xs) : Math.min(...xs), b = ri === 0 ? Math.max(...xs) : x1r0;
    return { a, b, z: -ri * ROW };
  });

  return (
    <>
      <color attach="background" args={['#050913']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 8, 8]} intensity={1.3} color="#dbe7ff" />
      <pointLight position={[0, 3.5, 3]} intensity={10} color="#9fd8ff" distance={14} />
      <Environment resolution={64} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={2} position={[0, 6, 4]} rotation-x={Math.PI / 2} scale={[20, 8, 1]} color="#cfe0ff" />
        <Lightformer form="rect" intensity={1} position={[-8, 3, 6]} scale={[8, 6, 1]} color="#bfe9ff" />
      </Environment>
      <Rig cols={cols} span={span} depth={depth} />

      <Box p={[0, -0.05, -depth / 2]} s={[span + 6, 0.1, depth + 7]} c="#18223a" ro={0.8} shadow={false} />
      <Box p={[0, 2.6, -depth - 1.8]} s={[span + 6, 5.6, 0.1]} c="#0d1626" shadow={false} />
      <gridHelper args={[60, 60, '#233456', '#141f36']} position={[0, 0.01, -depth / 2]} />

      {/* ท่อประปาเข้า (ใต้พื้น) → มิเตอร์หลัก */}
      {(() => {
        const mx = pos[0][0];
        const pts: V3[] = [[mx - 4.5, 0.3, 0], [mx - 2.2, 0.3, 0], [mx, 0.3, 0]];
        return (
          <group>
            <Cyl p={[mx - 2.25, 0.3, 0]} rad={0.2} h={4.5} rot={[0, 0, Math.PI / 2]} c={st.pipe} m={0.85} ro={0.25} />
            <Flow points={pts} color={st.particle} rate={rateOf(meters[0]?.flow ?? 0)} n={10} pipe={0.02} size={0.1} />
          </group>
        );
      })()}
      {/* header */}
      {headers.map((h, i) => (
        <group key={i}>
          <Cyl p={[(h.a + h.b) / 2, 3.3, h.z]} rad={0.17} h={h.b - h.a + 0.5} rot={[0, 0, Math.PI / 2]} c={st.pipe} m={0.85} ro={0.25} />
          <Flow points={[[h.a - 0.2, 3.3, h.z], [(h.a + h.b) / 2, 3.3, h.z], [h.b + 0.2, 3.3, h.z]]} color={st.particle} rate={rateOf(meters[0]?.flow ?? 0) * 0.8} n={14} pipe={0.02} size={0.08} />
        </group>
      ))}
      {rows.length > 1 && <Cyl p={[x1r0 + 0.25, 3.3, -ROW / 2]} rad={0.17} h={ROW} rot={[Math.PI / 2, 0, 0]} c={st.pipe} m={0.85} ro={0.25} />}

      {meters.map((m, i) => (
        <group key={m.id} position={[pos[i][0], 0, pos[i][1]]}>
          <Station m={m} main={i === 0} selected={selected === m.id} onSelect={onSelect} rate={i === 0 ? rateOf(m.flow) : rateOf(m.flow) * 1.2} st={st} />
        </group>
      ))}
      <OrbitControls makeDefault enablePan={false} enableZoom={false} enableDamping minAzimuthAngle={-0.7} maxAzimuthAngle={0.7} minPolarAngle={0.9} maxPolarAngle={1.65} />
      <TouchFix />
      <EffectComposer><Bloom intensity={0.6} luminanceThreshold={0.85} mipmapBlur /></EffectComposer>
    </>
  );
}

function TouchFix() {
  const { gl } = useThree();
  useEffect(() => { gl.domElement.style.touchAction = 'pan-y'; }, [gl]);
  return null;
}

export default function ManifoldScene({ meters, selected, onSelect, style }: { meters: WaterMeter[]; selected: string | null; onSelect: (id: string) => void; style: ManifoldStyle }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(6);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setCols(el.clientWidth / el.clientHeight < 1.4 ? 3 : 6));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const stable = useMemo(() => meters, [meters]);
  return (
    <div ref={wrap} className="mdb-wrap">
      <Canvas dpr={[1, 2]} camera={{ fov: 35, position: [0, 3, 12] }} gl={{ antialias: true }}>
        <Room meters={stable} selected={selected} onSelect={onSelect} cols={cols} st={style} />
      </Canvas>
      <div className="mdb-hint">แตะ/คลิกมิเตอร์เพื่อเลือก · ลากซ้าย-ขวาเพื่อหมุนมุมมอง</div>
    </div>
  );
}
