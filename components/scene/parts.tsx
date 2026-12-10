'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type V3 = [number, number, number];
export const glow = (hex: string, k = 2.2) => new THREE.Color(hex).multiplyScalar(k);
/** เก็บค่าล่าสุดใน ref เพื่อให้ useFrame อ่านได้โดยไม่ต้องสร้างใหม่ */
export function useLive<T>(v: T) { const r = useRef(v); r.current = v; return r; }

interface MatProps { c?: string; m?: number; ro?: number; e?: string; ei?: number; o?: number }
const mat = ({ c = '#64748b', m = 0.3, ro = 0.6, e, ei = 0, o }: MatProps) => (
  <meshStandardMaterial color={c} metalness={m} roughness={ro} emissive={e ?? '#000000'} emissiveIntensity={ei} transparent={o !== undefined} opacity={o ?? 1} />
);

export function Box({ p = [0, 0, 0], s, rot, shadow = true, ...mp }: { p?: V3; s: V3; rot?: V3; shadow?: boolean } & MatProps) {
  return <mesh position={p} rotation={rot} castShadow={shadow} receiveShadow><boxGeometry args={s} />{mat(mp)}</mesh>;
}

export function Cyl({ p = [0, 0, 0], rad = 0.5, rtop, h, rot, seg = 28, open = false, shadow = true, ...mp }:
  { p?: V3; rad?: number; rtop?: number; h: number; rot?: V3; seg?: number; open?: boolean; shadow?: boolean } & MatProps) {
  return <mesh position={p} rotation={rot} castShadow={shadow} receiveShadow><cylinderGeometry args={[rtop ?? rad, rad, h, seg, 1, open]} />{mat(mp)}</mesh>;
}

export function Ball({ p, rad, glowColor, k = 2.2 }: { p: V3; rad: number; glowColor: string; k?: number }) {
  return <mesh position={p}><sphereGeometry args={[rad, 12, 12]} /><meshBasicMaterial color={glow(glowColor, k)} toneMapped={false} /></mesh>;
}

/* ---------- อนุภาคไหลตามท่อ/สายไฟ ---------- */
export function Flow({ points, color, rate, n = 16, size = 0.12, pipe = 0.07 }: { points: V3[]; color: string; rate: number; n?: number; size?: number; pipe?: number }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), [points]);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 64, pipe, 8, false), [curve, pipe]);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const r = useLive(rate);
  const phase = useRef(Math.random());
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    const m = mesh.current; if (!m) return;
    phase.current = (phase.current + dt * (0.02 + 0.28 * r.current)) % 1;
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
      <mesh geometry={tube} castShadow><meshStandardMaterial color="#26354d" emissive={color} emissiveIntensity={0.22} metalness={0.7} roughness={0.35} /></mesh>
      <instancedMesh ref={mesh} args={[undefined, undefined, n]}>
        <sphereGeometry args={[size, 10, 10]} />
        <meshBasicMaterial color={glow(color)} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ---------- ไอน้ำ / ควัน ---------- */
export function Puffs({ p, rate, rise = 4, color = '#e2e8f0', n = 14, size = 0.5, drift = 0.9 }: { p: V3; rate: number; rise?: number; color?: string; n?: number; size?: number; drift?: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const r = useLive(rate);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      const u = (clock.elapsedTime * (0.1 + r.current * 0.16) + i / n) % 1;
      m.position.set(Math.sin(i * 2.3 + u * 3) * 0.25 + u * drift, u * rise, Math.cos(i * 1.7) * 0.25);
      m.scale.setScalar((0.25 + u * 1.2) * (r.current > 0.02 ? 1 : 0));
      (m.material as THREE.MeshStandardMaterial).opacity = (1 - u) * 0.5 * Math.min(1, r.current * 1.6);
    });
  });
  return (
    <group position={p}>
      {Array.from({ length: n }).map((_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }}>
          <sphereGeometry args={[size, 12, 12]} />
          <meshStandardMaterial color={color} transparent opacity={0.4} depthWrite={false} emissive={color} emissiveIntensity={0.15} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- พัดลม ---------- */
export function Fan({ p, rad = 0.5, speed }: { p: V3; rad?: number; speed: number }) {
  const g = useRef<THREE.Group>(null);
  const sp = useLive(speed);
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * sp.current; });
  return (
    <group position={p}>
      <group ref={g}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, (i * Math.PI) / 2, 0]} position={[0, 0, 0]}>
            <boxGeometry args={[rad * 2, 0.03, rad * 0.22]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        <mesh><cylinderGeometry args={[rad * 0.14, rad * 0.14, 0.1, 12]} /><meshStandardMaterial color="#475569" /></mesh>
      </group>
    </group>
  );
}

/* ---------- แผง Solar (texture เซลล์ + ความสว่างตามกำลังผลิต) ---------- */
function cellTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 128, 192);
  g.addColorStop(0, '#0f3a7a'); g.addColorStop(1, '#0a2552');
  x.fillStyle = g; x.fillRect(0, 0, 128, 192);
  x.strokeStyle = 'rgba(160,200,255,.55)'; x.lineWidth = 1.5;
  for (let i = 0; i <= 6; i++) { x.beginPath(); x.moveTo(i * (128 / 6), 0); x.lineTo(i * (128 / 6), 192); x.stroke(); }
  for (let j = 0; j <= 10; j++) { x.beginPath(); x.moveTo(0, j * 19.2); x.lineTo(128, j * 19.2); x.stroke(); }
  x.strokeStyle = 'rgba(220,235,255,.35)'; x.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const cx = i * (128 / 6) + 128 / 12; x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx, 192); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function PVArray({ items, frac }: { items: { p: V3; rot?: V3 }[]; frac: number }) {
  const material = useMemo(() => new THREE.MeshStandardMaterial({ map: cellTexture(), emissive: new THREE.Color('#5b9bff'), emissiveIntensity: 0.1, metalness: 0.75, roughness: 0.22 }), []);
  const f = useLive(frac);
  useFrame(() => { material.emissiveIntensity = 0.05 + f.current * 0.55; });
  return (
    <group>
      {items.map((it, i) => (
        <group key={i} position={it.p} rotation={it.rot}>
          <mesh castShadow><boxGeometry args={[1.22, 0.06, 1.82]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.35} /></mesh>
          <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} material={material}><planeGeometry args={[1.14, 1.74]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------- ป้ายค่า ---------- */
export const EMPTY: V3 = [0, 0, 0];
