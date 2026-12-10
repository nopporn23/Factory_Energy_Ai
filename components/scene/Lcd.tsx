'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export interface LcdData { id: string; name: string; value: string; unit: string; subLabel: string; sub: string; foot?: string }

/** จอ LCD วาดด้วย canvas texture (อัปเดตเมื่อค่าเปลี่ยน) */
export default function Lcd({ d, accent, w = 1.1, h = 0.6875 }: { d: LcdData; accent: string; w?: number; h?: number }) {
  const canvas = useMemo(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 250; return c; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, [canvas]);
  useEffect(() => {
    const x = canvas.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 250); g.addColorStop(0, '#06202c'); g.addColorStop(1, '#03111a');
    x.fillStyle = g; x.fillRect(0, 0, 400, 250);
    x.textAlign = 'left';
    x.fillStyle = accent; x.font = 'bold 26px monospace'; x.fillText(d.id, 16, 36);
    x.fillStyle = '#cbd5e1'; x.font = '600 21px "Noto Sans Thai", Tahoma, sans-serif';
    let name = d.name; while (x.measureText(name).width > 290 && name.length > 3) name = name.slice(0, -2);
    if (name !== d.name) name += '…';
    x.fillText(name, 96, 36);
    x.fillStyle = 'rgba(126,231,255,.25)'; x.fillRect(16, 46, 368, 2);
    const fit = (t: string, px: number, maxW: number) => { let n = px; x.font = `bold ${n}px monospace`; while (x.measureText(t).width > maxW && n > 20) { n -= 2; x.font = `bold ${n}px monospace`; } };
    x.fillStyle = '#7ee7ff'; fit(d.value, 74, 270); x.textAlign = 'right'; x.fillText(d.value, 290, 120);
    x.fillStyle = '#94a3b8'; x.font = '600 26px sans-serif'; x.textAlign = 'left'; x.fillText(d.unit, 300, 118);
    x.fillStyle = '#94a3b8'; x.font = '600 20px "Noto Sans Thai", sans-serif'; x.fillText(d.subLabel, 16, 160);
    x.fillStyle = accent; fit(d.sub, 50, 340); x.textAlign = 'right'; x.fillText(d.sub, 384, 208);
    if (d.foot) { x.fillStyle = '#64748b'; x.font = '19px monospace'; x.textAlign = 'left'; x.fillText(d.foot, 16, 238); }
    tex.needsUpdate = true;
  }, [d, accent, canvas, tex]);
  return <mesh position={[0, 0, 0.001]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>;
}
