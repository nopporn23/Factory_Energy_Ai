'use client';
import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { UtilityId } from '@/lib/types';

export interface SceneData {
  gridKw: number; solarKw: number; loadKw: number;
  waterFlow: number; level: number;
  steamTph: number; pressure: number; fuel: number;
  airFlow: number; airP: number;
}
type V3 = [number, number, number];

const C = { elec: '#fbbf24', solar: '#fb923c', water: '#38bdf8', steam: '#e2e8f0', air: '#34d399' };
const glow = (hex: string, k = 2.2) => new THREE.Color(hex).multiplyScalar(k);

/** เก็บค่าล่าสุดไว้ใน ref เพื่อให้ useFrame อ่านได้โดยไม่ต้อง re-create */
function useLive<T>(v: T) { const r = useRef(v); r.current = v; return r; }

/* ---------- อนุภาคไหลตามท่อ/สายไฟ ---------- */
function Flow({ points, color, rate, n = 16, size = 0.13 }: { points: V3[]; color: string; rate: number; n?: number; size?: number }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), [points]);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 48, 0.045, 6, false), [curve]);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const r = useLive(rate);
  const phase = useRef(Math.random());
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    const m = mesh.current; if (!m) return;
    phase.current = (phase.current + dt * (0.02 + 0.3 * r.current)) % 1;
    for (let i = 0; i < n; i++) {
      curve.getPointAt((i / n + phase.current) % 1, tmp.v);
      tmp.o.position.copy(tmp.v);
      tmp.o.scale.setScalar(r.current > 0.01 ? 0.6 + r.current * 0.8 : 0);
      tmp.o.updateMatrix();
      m.setMatrixAt(i, tmp.o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={tube}><meshStandardMaterial color="#1e293b" emissive={color} emissiveIntensity={0.25} metalness={0.6} roughness={0.4} /></mesh>
      <instancedMesh ref={mesh} args={[undefined, undefined, n]}>
        <sphereGeometry args={[size, 10, 10]} />
        <meshBasicMaterial color={glow(color)} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ---------- ป้ายค่า real-time ---------- */
function Tag({ position, title, value, unit, color, onClick, active }: { position: V3; title: string; value: string; unit: string; color: string; onClick: () => void; active: boolean }) {
  return (
    <Html position={position} center distanceFactor={20} zIndexRange={[10, 0]}>
      <button className={`tag ${active ? 'active' : ''}`} style={{ ['--c' as string]: color }} onClick={onClick}>
        <span>{title}</span>
        <b>{value}<small>{unit}</small></b>
      </button>
    </Html>
  );
}

/* ---------- อาคารโรงงาน + Solar บนหลังคา ---------- */
function Factory({ solarFrac }: { solarFrac: number }) {
  const panels: { p: V3 }[] = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 7; c++) panels.push({ p: [-4.2 + c * 1.4, 3.45 + r * 0.0, -1.35 + r * 2.3] });
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  const f = useLive(solarFrac);
  useFrame(() => mats.current.forEach((m) => { if (m) m.emissiveIntensity = 0.05 + f.current * 1.6; }));
  return (
    <group>
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[11, 3, 6.4]} />
        <meshStandardMaterial color="#33496b" metalness={0.2} roughness={0.75} />
      </mesh>
      {/* แถบหน้าต่าง */}
      <mesh position={[0, 1.7, 3.21]}><boxGeometry args={[9.5, 0.5, 0.02]} /><meshStandardMaterial color="#0b1220" emissive="#3b82f6" emissiveIntensity={0.6} /></mesh>
      <mesh position={[0, 3.05, 0]}><boxGeometry args={[11.2, 0.12, 6.6]} /><meshStandardMaterial color="#0f172a" /></mesh>
      {panels.map((x, i) => (
        <mesh key={i} position={x.p} rotation={[i < 7 ? -0.35 : 0.35, 0, 0]}>
          <boxGeometry args={[1.25, 0.06, 1.9]} />
          <meshStandardMaterial ref={(m) => { if (m) mats.current[i] = m; }} color="#0b2a55" emissive={C.solar} emissiveIntensity={0.1} metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- สถานีไฟฟ้า / หม้อแปลง ---------- */
function Substation({ gridFrac }: { gridFrac: number }) {
  const m = useRef<THREE.MeshStandardMaterial>(null);
  const f = useLive(gridFrac);
  useFrame(({ clock }) => { if (m.current) m.current.emissiveIntensity = 0.3 + f.current * 0.9 + Math.sin(clock.elapsedTime * 6) * 0.08; });
  return (
    <group position={[-9, 0, 3]}>
      <mesh position={[0, 0.9, 0]}><boxGeometry args={[2.2, 1.8, 1.6]} /><meshStandardMaterial ref={m} color="#334155" emissive={C.elec} metalness={0.7} roughness={0.35} /></mesh>
      {[-0.7, 0, 0.7].map((x) => (
        <group key={x} position={[x, 1.8, 0]}>
          <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.1, 0.13, 0.7, 12]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
          <mesh position={[0, 0.78, 0]}><sphereGeometry args={[0.12, 12, 12]} /><meshBasicMaterial color={glow(C.elec)} toneMapped={false} /></mesh>
        </group>
      ))}
      <mesh position={[-3.2, 3, 0]}><boxGeometry args={[0.15, 6, 0.15]} /><meshStandardMaterial color="#475569" /></mesh>
      <mesh position={[-3.2, 5.5, 0]}><boxGeometry args={[0.15, 0.15, 2.4]} /><meshStandardMaterial color="#475569" /></mesh>
    </group>
  );
}

/* ---------- ถังน้ำ ---------- */
function WaterTank({ level }: { level: number }) {
  const w = useRef<THREE.Mesh>(null);
  const l = useLive(level);
  useFrame(() => {
    if (!w.current) return;
    const k = Math.max(0.02, l.current / 100);
    w.current.scale.y += (k - w.current.scale.y) * 0.05;
    w.current.position.y = 2.2 + (w.current.scale.y * 2.4) / 2 - 0.0;
  });
  return (
    <group position={[9.5, 0, 3.5]}>
      {[[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.1, z]}><cylinderGeometry args={[0.08, 0.08, 2.2, 8]} /><meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.4} /></mesh>
      ))}
      <mesh position={[0, 3.4, 0]}><cylinderGeometry args={[1.35, 1.35, 2.4, 32, 1, true]} /><meshStandardMaterial color="#7dd3fc" transparent opacity={0.18} side={THREE.DoubleSide} metalness={0.2} roughness={0.1} /></mesh>
      <mesh ref={w} position={[0, 3.4, 0]}><cylinderGeometry args={[1.28, 1.28, 2.4, 32]} /><meshStandardMaterial color="#0ea5e9" emissive={C.water} emissiveIntensity={0.7} transparent opacity={0.85} /></mesh>
      <mesh position={[0, 4.7, 0]}><cylinderGeometry args={[1.4, 1.4, 0.1, 32]} /><meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} /></mesh>
    </group>
  );
}

/* ---------- Boiler + ปล่อง + ไอน้ำ + ถังน้ำมัน ---------- */
function Puffs({ rate }: { rate: number }) {
  const N = 14;
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const r = useLive(rate);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      const u = (clock.elapsedTime * (0.12 + r.current * 0.18) + i / N) % 1;
      m.position.set(Math.sin(i * 2.3 + u * 3) * 0.25 + u * 0.9, u * 4, Math.cos(i * 1.7) * 0.2);
      m.scale.setScalar((0.25 + u * 1.1) * (r.current > 0.02 ? 1 : 0));
      (m.material as THREE.MeshStandardMaterial).opacity = (1 - u) * 0.5 * Math.min(1, r.current * 1.6);
    });
  });
  return (
    <group position={[-0.1, 4.4, 0]}>
      {Array.from({ length: N }).map((_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }}>
          <sphereGeometry args={[0.5, 12, 12]} />
          <meshStandardMaterial color="#e2e8f0" transparent opacity={0.4} depthWrite={false} emissive="#94a3b8" emissiveIntensity={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function Boiler({ steamFrac, fuelFrac }: { steamFrac: number; fuelFrac: number }) {
  const lamp = useRef<THREE.PointLight>(null);
  const flame = useRef<THREE.MeshStandardMaterial>(null);
  const f = useLive(fuelFrac);
  useFrame(({ clock }) => {
    const fl = 0.6 + Math.sin(clock.elapsedTime * 9) * 0.15 + Math.sin(clock.elapsedTime * 23) * 0.08;
    if (lamp.current) lamp.current.intensity = f.current * 14 * fl;
    if (flame.current) flame.current.emissiveIntensity = 0.3 + f.current * 2.2 * fl;
  });
  return (
    <group position={[7.5, 0, -5.5]}>
      <mesh position={[0, 1.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.1, 1.1, 4.2, 32]} /><meshStandardMaterial color="#7b8aa3" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[-2.2, 1.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.7, 0.7, 0.3, 24]} /><meshStandardMaterial ref={flame} color="#7c2d12" emissive="#f97316" /></mesh>
      <pointLight ref={lamp} position={[-2.8, 1.2, 0]} color="#fb923c" distance={7} />
      <mesh position={[1.4, 3.2, 0]}><cylinderGeometry args={[0.28, 0.36, 4.4, 16]} /><meshStandardMaterial color="#8b8b96" metalness={0.5} roughness={0.5} /></mesh>
      <group position={[1.4, 0, 0]}><Puffs rate={steamFrac} /></group>
      {[-1.4, 0, 1.4].map((x) => (
        <mesh key={x} position={[x, 0.15, 0]}><boxGeometry args={[0.5, 0.3, 1.8]} /><meshStandardMaterial color="#1f2937" /></mesh>
      ))}
      {/* ถังน้ำมัน */}
      <mesh position={[4, 0.9, 0.3]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.8, 0.8, 2.6, 24]} /><meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.5} /></mesh>
    </group>
  );
}

/* ---------- Air compressor ---------- */
function Compressor({ frac }: { frac: number }) {
  const fan = useRef<THREE.Mesh>(null);
  const f = useLive(frac);
  useFrame((_, dt) => { if (fan.current) fan.current.rotation.z += dt * (1 + f.current * 14); });
  return (
    <group position={[-8.5, 0, -5.5]}>
      <mesh position={[0, 0.8, 0]}><boxGeometry args={[2.4, 1.6, 1.6]} /><meshStandardMaterial color="#0f766e" metalness={0.5} roughness={0.5} /></mesh>
      <mesh ref={fan} position={[0, 0.9, 0.82]}>
        <torusGeometry args={[0.45, 0.06, 8, 4]} />
        <meshStandardMaterial color="#99f6e4" emissive={C.air} emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[2.1, 1.3, 0]}><cylinderGeometry args={[0.7, 0.7, 2.6, 24]} /><meshStandardMaterial color="#14b8a6" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[2.1, 2.7, 0]}><sphereGeometry args={[0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#14b8a6" metalness={0.6} roughness={0.35} /></mesh>
    </group>
  );
}

/* ---------- เส้นทางท่อ/สายไฟ (คงที่) ---------- */
const P_GRID: V3[] = [[-9, 2.9, 3], [-7.6, 3.6, 3.2], [-6, 2.6, 3.4], [-5.3, 1.7, 3.3]];
const P_SOLAR: V3[] = [[0, 3.5, 1.4], [1.5, 3.2, 3.5], [0, 2.4, 4.4], [-3.5, 1.3, 4.0], [-5.3, 1.0, 3.4]];
const P_WATER: V3[] = [[9.5, 0.5, 3.5], [8, 0.5, 4], [6.4, 0.7, 3.4], [5.5, 1.1, 2.6]];
const P_STEAM: V3[] = [[6.2, 1.6, -5.5], [5.7, 2.2, -4], [5.5, 2.0, -3.4], [5.2, 1.6, -2.4]];
const P_AIR: V3[] = [[-8.5, 1.3, -5.5], [-7, 0.6, -4], [-5.8, 0.8, -3], [-5.4, 1.2, -2.4]];

function World({ d, onSelect, sel }: { d: SceneData; onSelect: (u: UtilityId) => void; sel: UtilityId | null }) {
  const gridFrac = Math.min(1, d.gridKw / 700);
  const solarFrac = Math.min(1, d.solarKw / 340);
  const steamFrac = Math.min(1, d.steamTph / 8);
  return (
    <>
      <color attach="background" args={['#060b14']} />
      <fog attach="fog" args={['#060b14', 28, 70]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[14, 20, 10]} intensity={1.1} color="#b6c8ff" />
      <directionalLight position={[-12, 8, -10]} intensity={0.35} color="#7c9cff" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}><planeGeometry args={[120, 120]} /><meshStandardMaterial color="#0a1322" roughness={1} /></mesh>
      <gridHelper args={[60, 60, '#1d3557', '#0e1d33']} position={[0, 0.01, 0]} />

      <Factory solarFrac={solarFrac} />
      <Substation gridFrac={gridFrac} />
      <WaterTank level={d.level} />
      <Boiler steamFrac={steamFrac} fuelFrac={Math.min(1, d.fuel / 600)} />
      <Compressor frac={Math.min(1, d.airFlow / 25)} />

      <Flow points={P_GRID} color={C.elec} rate={gridFrac} n={18} />
      <Flow points={P_SOLAR} color={C.solar} rate={solarFrac} n={18} />
      <Flow points={P_WATER} color={C.water} rate={Math.min(1, d.waterFlow / 50)} />
      <Flow points={P_STEAM} color={C.steam} rate={steamFrac} />
      <Flow points={P_AIR} color={C.air} rate={Math.min(1, d.airFlow / 25)} />

      <Tag position={[-9, 7, 3]} title="ไฟฟ้าจากการไฟฟ้า" value={d.gridKw.toFixed(0)} unit=" kW" color={C.elec} active={sel === 'electric'} onClick={() => onSelect('electric')} />
      <Tag position={[0, 5.6, 0]} title="Solar Cell" value={d.solarKw.toFixed(0)} unit=" kW" color={C.solar} active={sel === 'solar'} onClick={() => onSelect('solar')} />
      <Tag position={[9.5, 6.6, 3.5]} title="น้ำเข้า · ถัง" value={`${d.waterFlow.toFixed(1)}`} unit={` m³/h · ${d.level.toFixed(0)}%`} color={C.water} active={sel === 'water'} onClick={() => onSelect('water')} />
      <Tag position={[7.5, 7.3, -5.5]} title="ไอน้ำ" value={d.steamTph.toFixed(2)} unit={` t/h · ${d.pressure.toFixed(1)} bar`} color={C.steam} active={sel === 'steam'} onClick={() => onSelect('steam')} />
      <Tag position={[-8.5, 4.7, -5.5]} title="ลมอัด" value={d.airFlow.toFixed(1)} unit={` Nm³/min · ${d.airP.toFixed(1)} bar`} color={C.air} active={sel === 'air'} onClick={() => onSelect('air')} />

      <OrbitControls makeDefault target={[0, 1.5, 0]} enableDamping autoRotate={sel === null} autoRotateSpeed={0.35} minDistance={10} maxDistance={55} maxPolarAngle={Math.PI / 2.08} />
      <EffectComposer>
        <Bloom intensity={0.9} luminanceThreshold={0.75} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette eskil={false} offset={0.2} darkness={0.7} />
      </EffectComposer>
    </>
  );
}

export default function Scene({ data, selected, onSelect }: { data: SceneData; selected: UtilityId | null; onSelect: (u: UtilityId) => void }) {
  const [ready, setReady] = useState(false);
  return (
    <div className={`canvas-wrap ${ready ? 'ready' : ''}`}>
      <Canvas dpr={[1, 1.75]} camera={{ position: [22, 14, 24], fov: 40 }} onCreated={() => setReady(true)} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <World d={data} onSelect={onSelect} sel={selected} />
      </Canvas>
    </div>
  );
}
