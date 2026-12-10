'use client';
import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls, Stars } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { UtilityId } from '@/lib/types';
import { Flow, type V3 } from './scene/parts';
import { Boiler, C, CoolingTower, Compressor, FuelTank, FurnaceHouse, Hall, PVField, SilicateTanks, Site, Substation, WaterTower } from './scene/buildings';

export interface SceneData {
  gridKw: number; solarKw: number; loadKw: number;
  pv1Kw: number; pv2Kw: number; furnaceKw: number;
  waterFlow: number; coolFlow: number; feedFlow: number; level: number;
  steamTph: number; pressure: number; fuel: number;
  airFlow: number; airP: number;
}

/* ---------- เส้นทางท่อ/สายไฟ (คงที่) ---------- */
const P_GRID: V3[] = [[-16, 6.4, 3.6], [-12, 6.0, 4.4], [-7.5, 4.8, 5.0], [-5.4, 3.2, 4.8], [-5, 2.2, 4.6]];
const P_FURN: V3[] = [[-5, 0.9, 4.6], [-7, 0.5, 5.0], [-9.25, 0.6, 5.0], [-9.25, 1.2, 2.7]];
const P_PV1: V3[] = [[0, 4.6, 2.6], [-2.5, 4.5, 4.0], [-4, 3.4, 4.5], [-4.6, 2.4, 4.6]];
const P_PV2: V3[] = [[0, 0.5, -11.0], [0, 0.45, -7.5], [0, 0.45, -3.7]];
const P_WATER: V3[] = [[15, 0.4, 7.2], [12.5, 0.4, 8.2], [8, 0.4, 6.8], [6.6, 0.4, 5.0], [5.6, 0.9, 3.9]];
const P_FEED: V3[] = [[15.8, 0.3, 6], [15.8, 0.3, -2.0], [13.9, 0.6, -2.8]];
const P_COOL: V3[] = [[2.5, 0.6, -3.7], [3, 0.6, -6.4]];
const P_STEAM: V3[] = [[9.2, 4.05, -4], [7.4, 4.05, -4], [6.1, 3.2, -3.2]];
const P_FUEL: V3[] = [[11, 0.5, 2.6], [11, 0.5, -1.0], [11.0, 0.8, -2.7]];
const P_AIR: V3[] = [[-6.2, 1.0, 9], [-4.6, 0.5, 6.8], [-3, 0.6, 4.8], [-3, 2.0, 3.7]];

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

function World({ d, onSelect, sel }: { d: SceneData; onSelect: (u: UtilityId) => void; sel: UtilityId | null }) {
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
      <Tag position={[15, 11.2, 7]} title="น้ำเข้า · ถัง" value={d.waterFlow.toFixed(1)} unit={` m³/h · ${d.level.toFixed(0)}%`} color={C.water} active={sel === 'water'} onClick={() => onSelect('water')} />
      <Tag position={[10.5, 14, -4]} title="ไอน้ำ" value={d.steamTph.toFixed(2)} unit={` t/h · ${d.pressure.toFixed(1)} bar`} color={C.steam} active={sel === 'steam'} onClick={() => onSelect('steam')} />
      <Tag position={[-9.5, 5.6, 9]} title="ลมอัด" value={d.airFlow.toFixed(1)} unit={` Nm³/min · ${d.airP.toFixed(1)} bar`} color={C.air} active={sel === 'air'} onClick={() => onSelect('air')} />

      <OrbitControls makeDefault target={[0, 3, -2]} enableDamping autoRotate={sel === null} autoRotateSpeed={0.3} minDistance={10} maxDistance={60} minPolarAngle={0.5} maxPolarAngle={1.5} />
      <EffectComposer>
        <Bloom intensity={0.8} luminanceThreshold={0.8} luminanceSmoothing={0.25} mipmapBlur />
        <Vignette eskil={false} offset={0.25} darkness={0.65} />
      </EffectComposer>
    </>
  );
}

export default function Scene({ data, selected, onSelect }: { data: SceneData; selected: UtilityId | null; onSelect: (u: UtilityId) => void }) {
  const [ready, setReady] = useState(false);
  return (
    <div className={`canvas-wrap ${ready ? 'ready' : ''}`}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [36, 18, 38], fov: 38 }} onCreated={() => setReady(true)} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <World d={data} onSelect={onSelect} sel={selected} />
      </Canvas>
    </div>
  );
}
