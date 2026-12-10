'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Ball, Box, Cyl, Flow, type V3 } from './scene/parts';

export interface MdbMeter { id: string; name: string; kw: number; kwh: number; v: number; a: number; pf: number }

const AMBER = '#fbbf24';
const ROW = 4.6; // ระยะห่างแถวตู้ (แสดงผลแนวตั้งบนมือถือ)
const fmtN = (v: number, d = 1) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- จอ LCD ของมิเตอร์ (วาดลง canvas texture ทุกวินาที) ---------- */
function Lcd({ m, accent }: { m: MdbMeter; accent: string }) {
  const canvas = useMemo(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 250; return c; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, [canvas]);
  useEffect(() => {
    const x = canvas.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 250); g.addColorStop(0, '#06202c'); g.addColorStop(1, '#03111a');
    x.fillStyle = g; x.fillRect(0, 0, 400, 250);
    x.textBaseline = 'alphabetic';
    // หัวข้อ
    x.fillStyle = accent; x.font = 'bold 26px monospace'; x.fillText(m.id, 16, 36);
    x.fillStyle = '#cbd5e1'; x.font = '600 21px "Noto Sans Thai", Tahoma, sans-serif';
    let name = m.name; while (x.measureText(name).width > 300 && name.length > 3) name = name.slice(0, -2);
    if (name !== m.name) name += '…';
    x.fillText(name, 96, 36);
    x.fillStyle = 'rgba(126,231,255,.25)'; x.fillRect(16, 46, 368, 2);
    // kW ปัจจุบัน
    x.fillStyle = '#7ee7ff'; x.font = 'bold 74px monospace'; x.textAlign = 'right';
    x.fillText(fmtN(m.kw, 1), 300, 120);
    x.fillStyle = '#94a3b8'; x.font = '600 28px sans-serif'; x.textAlign = 'left'; x.fillText('kW', 312, 118);
    // kWh สะสม
    x.fillStyle = '#94a3b8'; x.font = '600 20px sans-serif'; x.fillText('kWh สะสม', 16, 160);
    x.fillStyle = accent; x.font = 'bold 50px monospace'; x.textAlign = 'right';
    x.fillText(fmtN(m.kwh, 1), 384, 208);
    // V A PF
    x.fillStyle = '#64748b'; x.font = '19px monospace'; x.textAlign = 'left';
    x.fillText(`${m.v.toFixed(0)}V  ${m.a.toFixed(0)}A  PF ${m.pf.toFixed(2)}`, 16, 238);
    tex.needsUpdate = true;
  }, [m.id, m.name, m.kw, m.kwh, m.v, m.a, m.pf, accent, canvas, tex]);
  return <mesh position={[0, 0, 0.001]}><planeGeometry args={[1.1, 0.6875]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>;
}

/* ---------- ตู้ MDB / ตู้มิเตอร์ ---------- */
function Cabinet({ m, w, main, selected, onSelect }: { m: MdbMeter; w: number; main?: boolean; selected: boolean; onSelect: (id: string) => void }) {
  const accent = main ? AMBER : '#4ade80';
  const H = main ? 3.0 : 2.8;
  return (
    <group
      onClick={(e) => { e.stopPropagation(); onSelect(m.id); }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      <Box p={[0, 0.08, 0]} s={[w + 0.04, 0.16, 0.84]} c="#1f2937" />
      <Box p={[0, H / 2 + 0.08, 0]} s={[w, H, 0.8]} c="#b9c4d2" m={0.3} ro={0.5} />
      <Box p={[0, H / 2 + 0.08, 0.42]} s={[w - 0.12, H - 0.25, 0.04]} c="#d2d9e3" m={0.25} ro={0.5} />
      {/* จอมิเตอร์ */}
      <group position={[0, H - 0.62, 0.45]}>
        <Box s={[1.22, 0.8, 0.05]} c="#0b1220" m={0.5} />
        <group position={[0, 0, 0.03]}><Lcd m={m} accent={accent} /></group>
      </group>
      {/* ไฟแสดงเฟส R Y B */}
      {(['#ef4444', '#facc15', '#3b82f6'] as const).map((c, i) => <Ball key={c} p={[-0.22 + i * 0.22, H - 1.3, 0.47]} rad={0.055} glowColor={c} k={1.6} />)}
      {/* เบรกเกอร์ */}
      <Box p={[0, H - 1.85, 0.46]} s={[Math.min(w - 0.35, 1.0), 0.5, 0.05]} c="#1f2937" m={0.4} />
      {(main ? [-0.55, -0.18, 0.18, 0.55] : [-0.28, 0, 0.28]).map((x) => <Box key={x} p={[x, H - 1.85, 0.51]} s={[main ? 0.22 : 0.16, 0.26, 0.06]} c={main ? '#dc2626' : '#f97316'} />)}
      {main && <Box p={[0, H - 2.35, 0.46]} s={[1.2, 0.3, 0.04]} c="#7f1d1d" e="#ef4444" ei={0.5} shadow={false} />}
      {/* ช่องระบายอากาศ + มือจับ */}
      {[0.35, 0.47, 0.59, 0.71].map((y) => <Box key={y} p={[0, y, 0.45]} s={[w - 0.4, 0.04, 0.02]} c="#7b8aa0" shadow={false} />)}
      <Box p={[w / 2 - 0.1, 1.2, 0.47]} s={[0.05, 0.4, 0.06]} c="#111827" m={0.6} />
      {/* ท่อ busbar ขึ้นด้านบน */}
      <Cyl p={[0, H + 0.38, 0]} rad={0.06} h={0.6} c="#d97706" m={0.9} ro={0.25} e="#f59e0b" ei={0.3} />
      {selected && <Box p={[0, H / 2 + 0.08, 0]} s={[w + 0.12, H + 0.14, 0.92]} c={accent} e={accent} ei={1.1} o={0.16} shadow={false} />}
    </group>
  );
}

/* ---------- วางกล้องให้พอดีกับความกว้างจอ ---------- */
function Rig({ cols, span, depth }: { cols: number; span: number; depth: number }) {
  const { camera, size, controls } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const portrait = cols < 8;
    const H = portrait ? 4.5 + depth : 4.9;
    const dist = Math.max((span / 2 + 0.6) / (t * aspect), (H / 2 + 0.3) / t) * 1.02;
    const ty = portrait ? 1.6 : 1.9, tz = -depth / 2;
    cam.position.set(0, ty + (portrait ? dist * 0.9 : 0.5), tz + dist * (portrait ? 0.7 : 1));
    cam.lookAt(0, ty, tz);
    const c = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (c) { c.target.set(0, ty, tz); c.update(); }
  }, [camera, size, cols, span, depth, controls]);
  return null;
}

function Room({ meters, selected, onSelect, cols }: { meters: MdbMeter[]; selected: string | null; onSelect: (id: string) => void; cols: number }) {
  const widths = meters.map((_, i) => (i === 0 ? 1.9 : 1.36));
  const gap = 0.06;
  // แบ่งแถว
  const rows: number[][] = [];
  if (cols >= 8) rows.push(meters.map((_, i) => i));
  else { rows.push([0, 1, 2, 3]); rows.push([4, 5, 6, 7].filter((i) => i < meters.length)); }
  const rowW = rows.map((r) => r.reduce((a, i) => a + widths[i] + gap, -gap));
  const span = Math.max(...rowW);
  const depth = (rows.length - 1) * ROW;
  const pos: Record<number, [number, number]> = {};
  rows.forEach((r, ri) => {
    let x = -rowW[ri] / 2;
    r.forEach((i) => { pos[i] = [x + widths[i] / 2, -ri * ROW]; x += widths[i] + gap; });
  });
  const flowRate = Math.min(1, (meters[0]?.kw ?? 0) / 800);

  return (
    <>
      <color attach="background" args={['#050913']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 8, 8]} intensity={1.3} color="#dbe7ff" />
      <pointLight position={[0, 3.5, 3]} intensity={12} color="#9db8ff" distance={14} />
      <Environment resolution={64} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={2} position={[0, 6, 4]} rotation-x={Math.PI / 2} scale={[20, 8, 1]} color="#cfe0ff" />
        <Lightformer form="rect" intensity={1} position={[-8, 3, 6]} scale={[8, 6, 1]} color="#ffe2b8" />
      </Environment>
      <Rig cols={cols} span={span} depth={depth} />

      {/* พื้น + ผนัง */}
      <Box p={[0, -0.05, -depth / 2]} s={[span + 6, 0.1, depth + 7]} c="#18223a" ro={0.8} shadow={false} />
      <Box p={[0, 2.6, -depth - 1.6]} s={[span + 6, 5.6, 0.1]} c="#0d1626" shadow={false} />
      <gridHelper args={[60, 60, '#233456', '#141f36']} position={[0, 0.01, -depth / 2]} />

      {rows.map((r, ri) => {
        const z = -ri * ROW;
        const x0 = -rowW[ri] / 2 - 0.3, x1 = rowW[ri] / 2 + 0.3;
        const y = (ri === 0 ? 3.0 : 2.8) + 0.72;
        const bus: V3[] = [[x0, y, z], [(x0 + x1) / 2, y, z], [x1, y, z]];
        return (
          <group key={ri}>
            <Box p={[(x0 + x1) / 2, y, z]} s={[x1 - x0, 0.12, 0.22]} c="#d97706" m={0.9} ro={0.25} e="#f59e0b" ei={0.3} />
            <Flow points={bus} color={AMBER} rate={flowRate} n={22} pipe={0.015} size={0.045} />
          </group>
        );
      })}
      {/* สายเข้าจากหม้อแปลง */}
      <Flow points={[[pos[0][0] - 1.9, 4.9, pos[0][1] - 0.2], [pos[0][0] - 1.0, 4.3, pos[0][1] - 0.1], [pos[0][0] - 0.2, 3.72, pos[0][1]]]} color={AMBER} rate={flowRate} n={8} pipe={0.05} size={0.05} />

      {meters.map((m, i) => (
        <group key={m.id} position={[pos[i][0], 0, pos[i][1]]}>
          <Cabinet m={m} w={widths[i]} main={i === 0} selected={selected === m.id} onSelect={onSelect} />
        </group>
      ))}

      <OrbitControls makeDefault enablePan={false} enableZoom={false} enableDamping minAzimuthAngle={-0.7} maxAzimuthAngle={0.7} minPolarAngle={0.9} maxPolarAngle={1.65} />
      <TouchFix />
      <EffectComposer><Bloom intensity={0.7} luminanceThreshold={0.85} mipmapBlur /></EffectComposer>
    </>
  );
}

/* ให้ปัดแนวตั้งบนมือถือเลื่อนหน้าได้ (ปัดแนวนอนเพื่อหมุนมุมมอง) */
function TouchFix() {
  const { gl } = useThree();
  const done = useRef(false);
  useEffect(() => { if (!done.current) { gl.domElement.style.touchAction = 'pan-y'; done.current = true; } }, [gl]);
  return null;
}

export default function MdbScene({ meters, selected, onSelect }: { meters: MdbMeter[]; selected: string | null; onSelect: (id: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  return <MdbInner meters={meters} selected={selected} onSelect={onSelect} wrapRef={wrap} />;
}

function MdbInner({ meters, selected, onSelect, wrapRef }: { meters: MdbMeter[]; selected: string | null; onSelect: (id: string) => void; wrapRef: React.RefObject<HTMLDivElement | null> }) {
  const [cols, setCols] = useState(8);
  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setCols(el.clientWidth / el.clientHeight < 1.4 ? 4 : 8));
    ro.observe(el); return () => ro.disconnect();
  }, [wrapRef]);
  return (
    <div ref={wrapRef} className="mdb-wrap">
      <Canvas dpr={[1, 2]} camera={{ fov: 35, position: [0, 3, 12] }} gl={{ antialias: true }}>
        <Room meters={meters} selected={selected} onSelect={onSelect} cols={cols} />
      </Canvas>
      <div className="mdb-hint">แตะ/คลิกตู้เพื่อเลือกมิเตอร์ · ลากซ้าย-ขวาเพื่อหมุนมุมมอง</div>
    </div>
  );
}
