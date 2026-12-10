'use client';
import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls, Stars } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { UtilityId } from '@/lib/types';
import { Flow, type V3 } from './scene/parts';
import { CEMS_LIMITS } from '@/lib/limits';
import Cat from './scene/Cat';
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

const cl = (v: number) => Math.max(0, Math.min(1, v));

function World({ d, onSelect, sel, target }: { d: SceneData; onSelect: (u: UtilityId) => void; sel: UtilityId | null; target: V3 }) {
  const gridF = cl(d.gridKw / 700), furnF = cl(d.furnaceKw / 520);
  const pv1F = cl(d.pv1Kw / 215), pv2F = cl(d.pv2Kw / 129);
  const steamF = cl(d.steamTph / 8), fuelF = cl(d.fuel / 600), airF = cl(d.airFlow / 25);
  return (
    <>
      <color attach="background" args={['#050913']} />
      <fog attach="fog" args={['#050913', 45, 110]} />
      <Stars radius={90} depth={40} count={1500} factor={3.5} saturation={0} fade speed={0.4} />
      <ambientLight intensity={0.25} />
      <hemisphereLight args={['#9db8ff', '#1a2438', 0.55]} />
      <directionalLight
        position={[22, 30, 16]} intensity={1.6} color="#cfe0ff" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04}
        shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34} shadow-camera-near={1} shadow-camera-far={90}
      />
      <directionalLight position={[-20, 12, -14]} intensity={0.4} color="#7c9cff" />
      <Environment resolution={128} environmentIntensity={0.7}>
        <Lightformer form="rect" intensity={2.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} color="#b9ccff" />
        <Lightformer form="rect" intensity={1.2} position={[-15, 6, 10]} scale={[20, 8, 1]} color="#ffd9a8" />
        <Lightformer form="rect" intensity={1.0} position={[15, 5, -12]} scale={[20, 8, 1]} color="#9fc2ff" />
      </Environment>

      <Site />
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

      <Flow points={P_GRID} color={C.elec} rate={gridF} n={20} />
      <Flow points={P_FURN} color={C.elec} rate={furnF} n={12} />
      <Flow points={P_PV1} color={C.solar} rate={pv1F} n={10} />
      <Flow points={P_PV2} color={C.solar} rate={pv2F} n={12} />
      <Flow points={P_WATER} color={C.water} rate={cl(d.waterFlow / 50)} n={16} />
      <Flow points={P_FEED} color={C.feed} rate={cl(d.feedFlow / 9)} n={12} />
      <Flow points={P_COOL} color={C.water} rate={cl(d.coolFlow / 12)} n={6} />
      <Flow points={P_STEAM} color={C.steam} rate={steamF} n={10} />
      <Flow points={P_FUEL} color={C.oil} rate={fuelF} n={10} />
      <Flow points={P_AIR} color={C.air} rate={airF} n={14} />

      <Tag position={[-16, 9.2, 6]} title="ไฟฟ้าจากการไฟฟ้า" value={d.gridKw.toFixed(0)} unit=" kW" color={C.elec} active={sel === 'electric'} onClick={() => onSelect('electric')} />
      <Tag position={[-9.25, 8.2, 3]} title="เตาหลอม" value={d.furnaceKw.toFixed(0)} unit=" kW" color={C.elec} active={sel === 'electric'} onClick={() => onSelect('electric')} />
      <Tag position={[0, 7.2, 0]} title="Solar Cell รวม" value={d.solarKw.toFixed(0)} unit=" kW" color={C.solar} active={sel === 'solar'} onClick={() => onSelect('solar')} />
      <Tag position={[16, 11.4, -12]} title="น้ำเข้า · ถัง" value={d.waterFlow.toFixed(1)} unit={` m³/h · ${d.level.toFixed(0)}%`} color={C.water} active={sel === 'water'} onClick={() => onSelect('water')} />
 <Tag position={[7.7, 15.3, -7.1]} title="ไอน้ำ" value={d.steamTph.toFixed(2)} unit={` t/h · ${d.pressure.toFixed(1)} bar`} color={C.steam} active={sel === 'steam'} onClick={() => onSelect('steam')} />
      <CemsTag position={[7.7, 10.3, -7.1]} d={d} active={sel === 'steam'} onClick={() => onSelect('steam')} />
      <Tag position={[14.4, 4.6, -6.4]} title="น้ำเข้า Boiler" value={d.feedTemp.toFixed(1)} unit=" °C" color={C.feed} active={sel === 'steam'} onClick={() => onSelect('steam')} />
      <Tag position={[14.4, 3.2, 1.0]} title="น้ำมันเตา" value={d.fuelTemp.toFixed(1)} unit=" °C" color={C.oil} active={sel === 'steam'} onClick={() => onSelect('steam')} />
      <Tag position={[-9.5, 5.6, 9]} title="ลมอัด" value={d.airFlow.toFixed(1)} unit={` Nm³/min · ${d.airP.toFixed(1)} bar`} color={C.air} active={sel === 'air'} onClick={() => onSelect('air')} />

      <OrbitControls makeDefault target={target} enableDamping autoRotate={sel === null} autoRotateSpeed={0.3} minDistance={10} maxDistance={60} minPolarAngle={0.5} maxPolarAngle={1.5} />
      <EffectComposer>
        <Bloom intensity={0.8} luminanceThreshold={0.8} luminanceSmoothing={0.25} mipmapBlur />
        <Vignette eskil={false} offset={0.25} darkness={0.65} />
      </EffectComposer>
    </>
  );
}

export default function Scene({ data, selected, onSelect, cam }: { data: SceneData; selected: UtilityId | null; onSelect: (u: UtilityId) => void; cam?: [V3, V3] }) {
  const [ready, setReady] = useState(false);
  // ?cam=x,y,z,tx,ty,tz  — ใช้ตั้งมุมกล้องเริ่มต้น (สำหรับทดสอบ/ลิงก์ตรงไปยังจุดที่สนใจ)
  const [pos, target] = useState(() => {
    const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('cam') : null;
    const n = q?.split(',').map(Number);
    if (n && n.length === 6 && n.every((x) => !Number.isNaN(x))) return [n.slice(0, 3) as V3, n.slice(3) as V3] as const;
    return cam ?? ([[36, 18, 38], [0, 3, -2]] as [V3, V3]);
  })[0];
  return (
    <div className={`canvas-wrap ${ready ? 'ready' : ''}`}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: pos, fov: 38 }} onCreated={() => setReady(true)} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <World d={data} onSelect={onSelect} sel={selected} target={target} />
      </Canvas>
    </div>
  );
}
