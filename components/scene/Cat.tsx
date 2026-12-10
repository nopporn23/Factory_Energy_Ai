'use client';
// แมวส้มตัวน้อยเดินเล่นหน้าโรงงาน: เดิน · นั่ง · หาว · นอนหลับ · กลิ้ง · กระโดด (แตะที่ตัวแมวให้กระโดดดีใจ)
import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

type St = 'walk' | 'sit' | 'yawn' | 'sleep' | 'roll' | 'jump';
const FUR = '#f59e42', STRIPE = '#c2570c', WHITE = '#fff4e6', PINK = '#f9a8c0', DARK = '#1f1308';
const BOUNDS = { x0: -3.5, x1: 12, z0: 6.8, z1: 11.2 }; // ลานว่างหน้าโรงงาน (ไม่ชนอาคาร/ท่อ)
const WEIGHTS: Record<St, [St, number][]> = {
  walk: [['sit', 3], ['jump', 2], ['roll', 2], ['sleep', 2], ['yawn', 1], ['walk', 2]],
  sit: [['walk', 3], ['yawn', 2], ['sleep', 3], ['roll', 1]],
  yawn: [['sit', 2], ['sleep', 2], ['walk', 2]],
  sleep: [['yawn', 1]],
  roll: [['sit', 2], ['walk', 3], ['yawn', 1]],
  jump: [['walk', 3], ['sit', 2], ['roll', 1]],
};
const pick = (from: St): St => { const w = WEIGHTS[from], tot = w.reduce((a, b) => a + b[1], 0); let r = Math.random() * tot; for (const [s, k] of w) { if ((r -= k) <= 0) return s; } return 'sit'; };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (u: number) => u * u * (3 - 2 * u);
const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

const M = ({ c, e = 0.12 }: { c: string; e?: number }) => <meshStandardMaterial color={c} roughness={0.85} emissive={c} emissiveIntensity={e} />;
const Ball = ({ p, s, c, e }: { p: [number, number, number]; s: [number, number, number]; c: string; e?: number }) => (
  <mesh position={p} scale={s} castShadow><sphereGeometry args={[1, 16, 12]} /><M c={c} e={e} /></mesh>
);

export default function Cat({ scale = 1.4, start = [3, 0, 9] as [number, number, number] }) {
  const root = useRef<THREE.Group>(null), rollG = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null), eyeL = useRef<THREE.Mesh>(null), eyeR = useRef<THREE.Mesh>(null);
  const legs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)]; // FL FR BL BR
  const tail = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const [zzz, setZzz] = useState(false);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const S = useRef({
    st: (reduced ? 'sleep' : 'sit') as St, t: 0, dur: 2, heading: 0, target: [start[0], start[2]] as [number, number], jumps: 0, hopDir: 0,
    lie: reduced ? 1 : 0, sit: 0, walk: 0, yawn: 0, eye: 1, phase: 0, roll: 0, clock: 0,
  });
  const go = (st: St) => {
    const s = S.current; s.st = st; s.t = 0; setZzz(st === 'sleep');
    if (st === 'walk') { const p = root.current!.position; let tx = 0, tz = 0; for (let i = 0; i < 8; i++) { tx = rnd(BOUNDS.x0, BOUNDS.x1); tz = rnd(BOUNDS.z0, BOUNDS.z1); if (Math.hypot(tx - p.x, tz - p.z) > 3) break; } s.target = [tx, tz]; s.dur = 30; }
    else if (st === 'sit') s.dur = rnd(2, 4.5);
    else if (st === 'yawn') s.dur = 1.9;
    else if (st === 'sleep') s.dur = rnd(7, 12);
    else if (st === 'roll') s.dur = 3.2;
    else if (st === 'jump') { s.dur = 0.85; s.hopDir = s.heading; if (s.jumps <= 0) s.jumps = Math.random() < 0.5 ? 1 : 2; }
  };

  useFrame((_, dt0) => {
    const r = root.current; if (!r || !body.current || !head.current || !rollG.current) return;
    const dt = Math.min(dt0, 0.05), s = S.current; s.t += dt; s.clock += dt;
    if (reduced) { /* นอนนิ่งๆ */ } else {
      if (s.st === 'walk') {
        const dx = s.target[0] - r.position.x, dz = s.target[1] - r.position.z, d = Math.hypot(dx, dz);
        if (d < 0.25 || s.t > s.dur) go(pick('walk'));
        else { const want = Math.atan2(dx, dz); s.heading += angDiff(s.heading, want) * Math.min(1, dt * 5); const sp = 1.25; r.position.x += Math.sin(s.heading) * sp * dt; r.position.z += Math.cos(s.heading) * sp * dt; s.phase += dt * sp * 8; }
      } else if (s.st === 'jump') {
        const u = Math.min(1, s.t / s.dur), air = u < 0.15 ? 0 : (u - 0.15) / 0.85;
        r.position.y = 1.0 * 4 * air * (1 - air);
        if (air > 0) { r.position.x += Math.sin(s.hopDir) * 1.4 * dt; r.position.z += Math.cos(s.hopDir) * 1.4 * dt; }
        s.phase += dt * 10;
        if (s.t >= s.dur) { r.position.y = 0; if (--s.jumps > 0) { s.t = 0; s.hopDir += rnd(-0.8, 0.8); } else go(pick('jump')); }
      } else if (s.t >= s.dur) go(pick(s.st));
      r.position.x = THREE.MathUtils.clamp(r.position.x, BOUNDS.x0 - 0.5, BOUNDS.x1 + 0.5); r.position.z = THREE.MathUtils.clamp(r.position.z, BOUNDS.z0 - 0.5, BOUNDS.z1 + 0.5);
    }
    // ── เป้าหมายท่าทาง ──
    const k = 1 - Math.exp(-7 * dt), st = s.st;
    s.lie = lerp(s.lie, st === 'sleep' || st === 'roll' ? 1 : 0, k);
    s.sit = lerp(s.sit, st === 'sit' || st === 'yawn' ? 1 : 0, k);
    s.walk = lerp(s.walk, st === 'walk' ? 1 : 0, k);
    s.yawn = lerp(s.yawn, st === 'yawn' ? Math.sin(Math.min(1, s.t / 1.9) * Math.PI) ** 0.6 : 0, 1 - Math.exp(-14 * dt));
    s.eye = lerp(s.eye, st === 'sleep' ? 0.05 : st === 'yawn' ? 0.15 : (Math.sin(s.clock * 0.9) > 0.985 ? 0.1 : 1), 1 - Math.exp(-14 * dt));
    r.rotation.y = s.heading;
    // กลิ้ง (หมุนรอบแกนลำตัว)
    s.roll = st === 'roll' ? ease(Math.min(1, s.t / s.dur)) * Math.PI * 4 : 0;
    rollG.current.rotation.z = s.roll;
    // ลำตัว
    const breathe = Math.sin(s.clock * (st === 'sleep' ? 2 : 3.2)) * 0.025;
    const crouch = st === 'jump' ? (s.t / s.dur < 0.15 ? 0.25 * ease(s.t / s.dur / 0.15) : 0) : 0;
    body.current.position.y = 0.38 - 0.17 * s.lie + 0.07 * s.sit - crouch * 0.2 + Math.sin(s.phase * 2) * 0.02 * s.walk;
    body.current.rotation.x = -0.6 * s.sit;
    body.current.scale.set(1 + 0.05 * s.lie, 1 - 0.1 * s.lie - crouch + breathe, 1);
    // หัว/ปาก/ตา
    head.current.position.y = 0.58 - 0.2 * s.lie + 0.1 * s.sit; head.current.position.z = 0.55 - 0.02 * s.sit;
    head.current.rotation.x = 0.5 * s.lie - 0.75 * s.yawn + 0.5 * s.sit + (st === 'walk' ? Math.sin(s.phase) * 0.05 : 0) - (st === 'jump' ? 0.2 : 0);
    head.current.rotation.y = st === 'sleep' ? 0.5 : st === 'sit' ? Math.sin(s.clock * 0.8) * 0.4 : 0;
    if (mouth.current) mouth.current.scale.set(1, 0.2 + 1.8 * s.yawn, 1);
    for (const e of [eyeL.current, eyeR.current]) e?.scale.set(1, Math.max(0.05, s.eye) * 1.1, 1);
    // ขา
    const sw = Math.sin(s.phase) * 0.75 * s.walk, flail = st === 'roll' ? Math.sin(s.clock * 14) * 0.9 : 0, air = st === 'jump' && s.t / s.dur > 0.15 ? 0.6 : 0;
    const set = (i: number, v: number, hind = false) => { const g = legs[i].current; if (!g) return; g.rotation.x = v + (hind ? -1.3 * s.sit : 0) + flail * (i % 2 ? -1 : 1) + air * (hind ? -1 : 1); g.scale.y = 1 - 0.6 * s.lie; };
    set(0, sw); set(1, -sw); set(2, -sw, true); set(3, sw, true);
    // หาง (โบกไปมา; ขดตอนนอน)
    tail.forEach((t, i) => { const g = t.current; if (!g) return; const wag = Math.sin(s.clock * (st === 'walk' ? 3 : 1.6) + i * 0.8) * (0.35 + 0.25 * s.walk) * (1 - 0.7 * s.lie);
      g.rotation.y = wag + 0.85 * s.lie; g.rotation.x = i === 0 ? -1.0 + 0.5 * s.lie + 0.25 * s.sit : 0.45 - 0.2 * s.lie; });
  });

  const hop = () => { const s = S.current; if (s.st !== 'jump') { s.jumps = 2; go('jump'); } };
  return (
    <group ref={root} position={start} scale={scale} onClick={(e) => { e.stopPropagation(); hop(); }}>
      <group ref={rollG} position={[0, 0.25, 0]}>
        <group position={[0, -0.25, 0]}>
          <group ref={body} position={[0, 0.38, 0]}>
            <Ball p={[0, 0, 0]} s={[0.27, 0.25, 0.55]} c={FUR} />
            <Ball p={[0, -0.12, 0.05]} s={[0.2, 0.15, 0.4]} c={WHITE} />
            {[-0.2, 0, 0.2].map((z) => <Ball key={z} p={[0, 0.2, z]} s={[0.12, 0.03, 0.05]} c={STRIPE} />)}
            {[[-0.14, 0.32], [0.14, 0.32], [-0.14, -0.3], [0.14, -0.3]].map(([x, z], i) => (
              <group key={i} ref={legs[i]} position={[x, -0.08, z]}>
                <mesh position={[0, -0.14, 0]} castShadow><cylinderGeometry args={[0.055, 0.05, 0.3, 8]} /><M c={FUR} /></mesh>
                <Ball p={[0, -0.3, 0.02]} s={[0.07, 0.045, 0.09]} c={WHITE} />
              </group>
            ))}
            <group ref={tail[0]} position={[0, 0.05, -0.5]}>
              <mesh position={[0, 0.12, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 0.26, 8]} /><M c={FUR} /></mesh>
              <group ref={tail[1]} position={[0, 0.25, 0]}>
                <mesh position={[0, 0.12, 0]} castShadow><cylinderGeometry args={[0.04, 0.04, 0.26, 8]} /><M c={STRIPE} /></mesh>
                <group ref={tail[2]} position={[0, 0.25, 0]}>
                  <mesh position={[0, 0.12, 0]} castShadow><cylinderGeometry args={[0.035, 0.04, 0.26, 8]} /><M c={FUR} /></mesh>
                  <Ball p={[0, 0.26, 0]} s={[0.045, 0.045, 0.045]} c={WHITE} />
                </group>
              </group>
            </group>
            <group ref={head} position={[0, 0.2, 0.55]}>
              <Ball p={[0, 0, 0]} s={[0.25, 0.22, 0.22]} c={FUR} />
              <Ball p={[0, -0.06, 0.16]} s={[0.12, 0.08, 0.08]} c={WHITE} />
              <Ball p={[0, -0.01, 0.23]} s={[0.035, 0.025, 0.025]} c={PINK} e={0.3} />
              <mesh ref={mouth} position={[0, -0.1, 0.2]} scale={[1, 0.2, 1]}><sphereGeometry args={[0.045, 10, 8]} /><meshStandardMaterial color="#7f1d1d" emissive="#7f1d1d" emissiveIntensity={0.2} /></mesh>
              {[-0.11, 0.11].map((x, i) => <mesh key={x} ref={i ? eyeR : eyeL} position={[x, 0.04, 0.19]} scale={[1, 1.1, 1]}><sphereGeometry args={[0.032, 10, 8]} /><meshStandardMaterial color={DARK} emissive="#facc15" emissiveIntensity={0.35} /></mesh>)}
              {[-0.14, 0.14].map((x) => <mesh key={x} position={[x, 0.2, -0.02]} rotation={[0, 0, x > 0 ? -0.25 : 0.25]} castShadow><coneGeometry args={[0.08, 0.17, 4]} /><M c={FUR} /></mesh>)}
              {[-0.14, 0.14].map((x) => <mesh key={x} position={[x, 0.19, 0.01]} rotation={[0, 0, x > 0 ? -0.25 : 0.25]}><coneGeometry args={[0.045, 0.11, 4]} /><M c={PINK} e={0.2} /></mesh>)}
              {[-1, 1].map((sx) => [0.05, 0.015, -0.02].map((y, i) => <mesh key={`${sx}${i}`} position={[sx * 0.16, y - 0.02 + (i - 1) * 0.02, 0.12]} rotation={[0, 0, sx * (0.9 + i * 0.25)]}><boxGeometry args={[0.2, 0.004, 0.004]} /><meshBasicMaterial color="#fef3c7" /></mesh>))}
            </group>
          </group>
        </group>
      </group>
      {zzz && <Html position={[0, 1.1, 0.3]} center distanceFactor={22} style={{ pointerEvents: 'none' }}><span className="catz"><i>z</i><i>z</i><i>Z</i></span></Html>}
    </group>
  );
}
