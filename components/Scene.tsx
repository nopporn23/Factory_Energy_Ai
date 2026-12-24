'use client';
import { Component, memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls, PerformanceMonitor, Sparkles, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { UtilityId } from '@/lib/types';
import { Flow, type V3 } from './scene/parts';
import { CEMS_LIMITS } from '@/lib/limits';
import Cat from './scene/Cat';
import SceneFallback from './scene/SceneFallback';
import { STATUS_COLOR, type EquipState, type Layer } from './scene/equipment';
import { Boiler, C, CoolingTower, Compressor, FuelTank, FurnaceHouse, Hall, PVField, SilicateTanks, Site, Substation, WaterTower } from './scene/buildings';

export interface SceneData {
  gridKw: number; solarKw: number; loadKw: number;
  pv1Kw: number; pv2Kw: number; furnaceKw: number;
  waterFlow: number; coolFlow: number; feedFlow: number; level: number;
  steamTph: number; pressure: number; fuel: number;
  feedTemp: number; fuelTemp: number; stackTemp: number;
  o2: number; co: number; nox: number; so2: number; dust: number;
  airFlow: number; airP: number;
}

/* ---------- เส้นทางท่อ/สายไฟ (คงที่) ---------- */
const P_GRID: V3[] = [[-16, 6.4, 3.6], [-12, 6.0, 4.4], [-7.5, 4.8, 5.0], [-5.4, 3.2, 4.8], [-5, 2.2, 4.6]];
const P_FURN: V3[] = [[-5, 0.9, 4.6], [-7, 0.5, 5.0], [-9.25, 0.6, 5.0], [-9.25, 1.2, 2.7]];
const P_PV1: V3[] = [[0, 4.6, 2.6], [-2.5, 4.5, 4.0], [-4, 3.4, 4.5], [-4.6, 2.4, 4.6]];
const P_PV2: V3[] = [[0, 0.5, -11.0], [0, 0.45, -7.5], [0, 0.45, -3.7]];
const P_WATER: V3[] = [[16, 0.4, -10.8], [12.8, 0.4, -10.2], [9, 0.4, -9.6], [5.2, 0.4, -9.4], [5.2, 0.5, -3.8]];
const P_FEED: V3[] = [[16, 0.3, -11.8], [16, 0.3, -6.4], [14.0, 0.4, -6.4], [12.9, 0.45, -6.4]];
const P_COOL: V3[] = [[2.5, 0.6, -3.7], [3, 0.6, -6.4]];
const P_STEAM: V3[] = [[11.1, 5.0, -4], [8.5, 5.0, -4], [6.2, 5.0, -4], [6.0, 4.3, -4]];
const P_FUEL: V3[] = [[13.3, 0.5, 2.8], [14.4, 0.5, 0.9], [14.4, 1.0, -2.2], [14.1, 1.6, -3.1]];
const P_AIR: V3[] = [[-6.2, 1.0, 9], [-4.6, 0.5, 6.8], [-3, 0.6, 4.8], [-3, 2.0, 3.7]];

function CemsTag({ position, d, onClick, active }: { position: V3; d: SceneData; onClick: () => void; active: boolean }) {
  const over = (v: number, k: 'nox' | 'so2' | 'dust') => (v > CEMS_LIMITS[k] ? 'over' : v > CEMS_LIMITS[k] * 0.9 ? 'near' : '');
  const rows: [string, string, string, string][] = [
    ['O₂', d.o2.toFixed(1), '%', ''], ['CO', d.co.toFixed(0), 'ppm', ''],
    ['NOx', d.nox.toFixed(0), 'ppm', over(d.nox, 'nox')], ['SO₂', d.so2.toFixed(0), 'ppm', over(d.so2, 'so2')],
    ['Dust', d.dust.toFixed(0), 'mg/Nm³', over(d.dust, 'dust')], ['Temp', d.stackTemp.toFixed(0), '°C', ''],
  ];
  return (
    <Html position={position} center distanceFactor={22} zIndexRange={[10, 0]}>
      <button className={`tag cems ${active ? 'active' : ''}`} style={{ ['--c' as string]: '#a78bfa' }} onClick={onClick}>
        <span>CEMS ปล่อง Boiler</span>
        <div className="rows">{rows.map(([k, v, u, st]) => <i key={k} className={st}><em>{k}</em><b>{v}</b><small>{u}</small></i>)}</div>
      </button>
    </Html>
  );
}

function Tag({ position, title, value, unit, color, onClick, active }: { position: V3; title: string; value: string; unit: string; color: string; onClick: () => void; active: boolean }) {
  return (
    <Html position={position} center distanceFactor={22} zIndexRange={[10, 0]}>
      <button className={`tag ${active ? 'active' : ''}`} style={{ ['--c' as string]: color }} onClick={onClick}>
        <span>{title}</span>
        <b>{value}<small>{unit}</small></b>
      </button>
    </Html>
  );
}


/* ---------- สัญลักษณ์สถานะอุปกรณ์ (คลิกเลือกได้) ---------- */
function Beacon({ e, selected, onPick }: { e: EquipState; selected: boolean; onPick: () => void }) {
  const core = useRef<THREE.Mesh>(null), halo = useRef<THREE.Mesh>(null);
  const col = STATUS_COLOR[e.status];
  useFrame(({ clock }) => {
    if (!core.current || !halo.current) return;
    const pulse = e.status === 'alarm' ? 1 + Math.sin(clock.elapsedTime * 2.2) * 0.12 : 1; // Alarm เต้นช้าๆ เท่านั้น ไม่กะพริบถี่
    core.current.scale.setScalar(pulse * (selected ? 1.25 : 1));
    halo.current.visible = selected; if (selected) halo.current.rotation.z = clock.elapsedTime * 0.6;
  });
  return (
    <group position={e.pos}>
      <mesh ref={core}><sphereGeometry args={[0.26, 16, 16]} /><meshBasicMaterial color={new THREE.Color(col).multiplyScalar(e.status === 'stopped' ? 0.8 : 2)} toneMapped={false} /></mesh>
      <mesh ref={halo} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.55, 0.035, 8, 40]} /><meshBasicMaterial color="#00D9FF" toneMapped={false} /></mesh>
      <mesh onClick={(ev) => { ev.stopPropagation(); onPick(); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}><sphereGeometry args={[0.95, 8, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

export type Preset = 'overview' | 'furnace' | 'boiler' | 'compressor' | 'solar' | 'water';
export const PRESETS: Record<Preset, { label: string; pos: V3; target: V3 }> = {
  overview: { label: 'ภาพรวม', pos: [36, 18, 38], target: [0, 3, -2] },
  furnace: { label: 'เตาหลอม', pos: [-22, 10, 18], target: [-9, 3, 3] },
  boiler: { label: 'Boiler', pos: [27, 11, 10], target: [11, 4, -4] },
  compressor: { label: 'คอมเพรสเซอร์', pos: [-14, 8, 24], target: [-9.5, 2, 9] },
  solar: { label: 'Solar', pos: [10, 17, 22], target: [0, 4, 0] },
  water: { label: 'น้ำ', pos: [26, 12, -2], target: [12, 4, -10] },
};
const TOUR: Preset[] = ['overview', 'furnace', 'boiler', 'compressor', 'solar', 'water'];

/** เลื่อนกล้องแบบนุ่มนวลไปยังมุมมองที่เลือก (ยกเลิกทันทีเมื่อผู้ใช้เริ่มลาก/ซูม) */
function CameraRig({ preset, tour, interval = 18 }: { preset: Preset | null; tour: boolean; interval?: number }) {
  const { camera, controls } = useThree();
  const anim = useRef<{ t: number; p0: THREE.Vector3; t0: THREE.Vector3; p1: THREE.Vector3; t1: THREE.Vector3 } | null>(null);
  const go = (k: Preset) => {
    const c = controls as unknown as { target: THREE.Vector3 } | null; if (!c) return;
    const pr = PRESETS[k]; anim.current = { t: 0, p0: camera.position.clone(), t0: c.target.clone(), p1: new THREE.Vector3(...pr.pos), t1: new THREE.Vector3(...pr.target) };
  };
  useEffect(() => { if (preset) go(preset); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [preset, controls]);
  useEffect(() => {
    if (!tour) return; let i = 0; const t = setInterval(() => { i = (i + 1) % TOUR.length; go(TOUR[i]); }, interval * 1000); return () => clearInterval(t); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour, controls, interval]);
  useEffect(() => {
    const c = controls as unknown as { addEventListener: (n: string, f: () => void) => void; removeEventListener: (n: string, f: () => void) => void } | null; if (!c) return;
    const stop = () => { anim.current = null; }; c.addEventListener('start', stop); return () => c.removeEventListener('start', stop);
  }, [controls]);
  useFrame((_, dt) => {
    const a = anim.current, c = controls as unknown as { target: THREE.Vector3; update: () => void } | null; if (!a || !c) return;
    a.t = Math.min(1, a.t + dt / 1.6); const e = a.t * a.t * (3 - 2 * a.t);
    camera.position.lerpVectors(a.p0, a.p1, e); c.target.lerpVectors(a.t0, a.t1, e); c.update();
    if (a.t >= 1) anim.current = null;
  });
  return null;
}

const cl = (v: number) => Math.max(0, Math.min(1, v));

interface WorldOpts { layers: Record<Layer, boolean>; night: boolean; quality: 'high' | 'low'; compact: boolean; equip: EquipState[]; selEquip: string | null; onEquip: (id: string) => void; preset: Preset | null; tour: boolean; autoRotate: boolean }
function World({ d, onSelect, sel, target, o }: { d: SceneData; onSelect: (u: UtilityId) => void; sel: UtilityId | null; target: V3; o: WorldOpts }) {
  const { layers: L, night, quality, compact } = o; const hi = quality === 'high';
  const gridF = cl(d.gridKw / 700), furnF = cl(d.furnaceKw / 520);
  const pv1F = cl(d.pv1Kw / 215), pv2F = cl(d.pv2Kw / 129);
  const steamF = cl(d.steamTph / 8), fuelF = cl(d.fuel / 600), airF = cl(d.airFlow / 25);
  return (
    <>
      <color attach="background" args={[night ? '#050913' : '#8fb4e0']} />
      <fog attach="fog" args={[night ? '#050913' : '#8fb4e0', 45, 110]} />
      {hi && !compact && <Sparkles count={night ? 90 : 40} scale={[46, 12, 46]} position={[0, 6, 0]} size={night ? 3.2 : 2} speed={0.25} opacity={night ? 0.8 : 0.4} color={night ? '#7be8ff' : '#ffffff'} />}
      {night && <Stars radius={90} depth={40} count={hi ? 1500 : 500} factor={3.5} saturation={0} fade speed={0.4} />}
      <ambientLight intensity={night ? 0.25 : 0.7} />
      <hemisphereLight args={night ? ['#9db8ff', '#1a2438', 0.55] : ['#dcebff', '#7b8ea8', 1.0]} />
      <directionalLight
        position={[22, 30, 16]} intensity={night ? 1.6 : 2.8} color={night ? '#cfe0ff' : '#fff1d6'} castShadow={hi}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04}
        shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34} shadow-camera-near={1} shadow-camera-far={90}
      />
      <directionalLight position={[-20, 12, -14]} intensity={night ? 0.4 : 0.8} color="#7c9cff" />
      <Environment resolution={hi ? 128 : 64} environmentIntensity={night ? 0.7 : 1.1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} color="#b9ccff" />
        <Lightformer form="rect" intensity={1.2} position={[-15, 6, 10]} scale={[20, 8, 1]} color="#ffd9a8" />
        <Lightformer form="rect" intensity={1.0} position={[15, 5, -12]} scale={[20, 8, 1]} color="#9fc2ff" />
      </Environment>

      <Site night={night} />
      <Hall pv={pv1F} />
      <FurnaceHouse frac={furnF} />
      <SilicateTanks />
      <Substation frac={gridF} />
      <Compressor frac={airF} />
      <Boiler steam={steamF} fuel={fuelF} />
      <FuelTank />
      <WaterTower level={d.level} />
      <CoolingTower frac={cl(d.coolFlow / 12)} />
      <PVField frac={pv2F} />
      <Cat />

      {L.electric && <><Flow points={P_GRID} color={C.elec} rate={gridF} n={20} /><Flow points={P_FURN} color={C.elec} rate={furnF} n={12} /></>}
      {L.solar && <><Flow points={P_PV1} color={C.solar} rate={pv1F} n={10} /><Flow points={P_PV2} color={C.solar} rate={pv2F} n={12} /></>}
      {L.water && <><Flow points={P_WATER} color={C.water} rate={cl(d.waterFlow / 50)} n={16} /><Flow points={P_FEED} color={C.feed} rate={cl(d.feedFlow / 9)} n={12} /><Flow points={P_COOL} color={C.water} rate={cl(d.coolFlow / 12)} n={6} /></>}
      {L.steam && <Flow points={P_STEAM} color={C.steam} rate={steamF} n={10} />}
      {L.fuel && <Flow points={P_FUEL} color={C.oil} rate={fuelF} n={10} />}
      {L.air && <Flow points={P_AIR} color={C.air} rate={airF} n={14} />}

      {L.electric && <Tag position={[-16, 9.2, 6]} title="ไฟฟ้าจากการไฟฟ้า" value={d.gridKw.toFixed(0)} unit=" kW" color={C.elec} active={sel === 'electric'} onClick={() => onSelect('electric')} />}
      {L.electric && !compact && <Tag position={[-9.25, 8.2, 3]} title="เตาหลอม" value={d.furnaceKw.toFixed(0)} unit=" kW" color={C.elec} active={sel === 'electric'} onClick={() => onSelect('electric')} />}
      {L.solar && <Tag position={[0, 7.2, 0]} title="Solar Cell รวม" value={d.solarKw.toFixed(0)} unit=" kW" color={C.solar} active={sel === 'solar'} onClick={() => onSelect('solar')} />}
      {L.water && <Tag position={[16, 11.4, -12]} title="น้ำเข้า · ถัง" value={d.waterFlow.toFixed(1)} unit={` m³/h · ${d.level.toFixed(0)}%`} color={C.water} active={sel === 'water'} onClick={() => onSelect('water')} />}
      {L.steam && <Tag position={[7.7, 15.3, -7.1]} title="ไอน้ำ" value={d.steamTph.toFixed(2)} unit={` t/h · ${d.pressure.toFixed(1)} bar`} color={C.steam} active={sel === 'steam'} onClick={() => onSelect('steam')} />}
      {L.steam && !compact && <CemsTag position={[7.7, 10.3, -7.1]} d={d} active={sel === 'steam'} onClick={() => onSelect('steam')} />}
      {L.steam && !compact && <Tag position={[14.4, 4.6, -6.4]} title="น้ำเข้า Boiler" value={d.feedTemp.toFixed(1)} unit=" °C" color={C.feed} active={sel === 'steam'} onClick={() => onSelect('steam')} />}
      {L.fuel && !compact && <Tag position={[14.4, 3.2, 1.0]} title="น้ำมันเตา" value={d.fuelTemp.toFixed(1)} unit=" °C" color={C.oil} active={sel === 'steam'} onClick={() => onSelect('steam')} />}
      {L.air && <Tag position={[-9.5, 5.6, 9]} title="ลมอัด" value={d.airFlow.toFixed(1)} unit={` Nm³/min · ${d.airP.toFixed(1)} bar`} color={C.air} active={sel === 'air'} onClick={() => onSelect('air')} />}

      {o.equip.map((e) => <Beacon key={e.id} e={e} selected={o.selEquip === e.id} onPick={() => o.onEquip(e.id)} />)}
      <CameraRig preset={o.preset} tour={o.tour} />

      <OrbitControls makeDefault target={target} enableDamping autoRotate={o.autoRotate && sel === null && !o.tour && !o.selEquip} autoRotateSpeed={0.3} minDistance={10} maxDistance={60} minPolarAngle={0.5} maxPolarAngle={1.5} />
      {hi && (
        <EffectComposer>
          <Bloom intensity={night ? 0.8 : 0.3} luminanceThreshold={0.8} luminanceSmoothing={0.25} mipmapBlur />
          <Vignette eskil={false} offset={0.25} darkness={night ? 0.65 : 0.35} />
        </EffectComposer>
      )}
    </>
  );
}

const ALL_ON: Record<Layer, boolean> = { electric: true, solar: true, water: true, steam: true, air: true, fuel: true };

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch() { /* ไม่ส่งข้อมูลออกนอก */ }
  render() { return this.state.err ? this.props.fallback : this.props.children; }
}
const hasWebGL = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; } };

export interface SceneProps {
  data: SceneData; selected: UtilityId | null; onSelect: (u: UtilityId) => void; cam?: [V3, V3];
  layers?: Record<Layer, boolean>; night?: boolean; equip?: EquipState[]; selEquip?: string | null; onEquip?: (id: string) => void;
  preset?: Preset | null; tour?: boolean; autoRotate?: boolean;
}

function Scene({ data, selected, onSelect, cam, layers = ALL_ON, night = true, equip = [], selEquip = null, onEquip = () => undefined, preset = null, tour = false, autoRotate = true }: SceneProps) {
  const [ready, setReady] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const [gl, setGl] = useState<boolean | null>(null);
  const [compact, setCompact] = useState(false);
  // คุณภาพ: มือถือ/จอสัมผัสเริ่มที่ low; PerformanceMonitor ลดลงอัตโนมัติถ้า FPS ตก
  const [quality, setQuality] = useState<'high' | 'low'>('high');
  useEffect(() => {
    setGl(hasWebGL());
    const coarse = window.matchMedia?.('(pointer:coarse)').matches || window.innerWidth < 900; if (coarse) setQuality('low');
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setCompact(el.clientWidth < 640)); ro.observe(el); setCompact(el.clientWidth < 640);
    return () => ro.disconnect();
  }, []);
  // ?cam=x,y,z,tx,ty,tz  — ใช้ตั้งมุมกล้องเริ่มต้น (สำหรับทดสอบ/ลิงก์ตรงไปยังจุดที่สนใจ)
  const [pos, target] = useState(() => {
    const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('cam') : null;
    const n = q?.split(',').map(Number);
    if (n && n.length === 6 && n.every((x) => !Number.isNaN(x))) return [n.slice(0, 3) as V3, n.slice(3) as V3] as const;
    return cam ?? ([[36, 18, 38], [0, 3, -2]] as [V3, V3]);
  })[0];
  const fb = <SceneFallback d={data} reason={gl === false ? 'อุปกรณ์นี้ไม่รองรับ WebGL' : 'การเรนเดอร์ 3D ล้มเหลว'} />;
  const hi = quality === 'high';
  return (
    <div ref={wrap} className={`canvas-wrap ${ready || gl === false ? 'ready' : ''}`}>
      {gl === false ? fb : gl && (
        <Boundary fallback={fb}>
          <Canvas shadows={hi} dpr={hi ? [1, 2] : [1, 1.25]} camera={{ position: pos, fov: compact ? 52 : 38 }} onCreated={() => setReady(true)} gl={{ antialias: hi, powerPreference: 'high-performance' }}>
            <PerformanceMonitor onDecline={() => setQuality('low')} flipflops={2} />
            <World d={data} onSelect={onSelect} sel={selected} target={target} o={{ layers, night, quality, compact, equip, selEquip, onEquip, preset, tour, autoRotate }} />
          </Canvas>
        </Boundary>
      )}
    </div>
  );
}
export default memo(Scene);
