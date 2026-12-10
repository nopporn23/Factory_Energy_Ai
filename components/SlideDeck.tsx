'use client';
// สไลด์นำเสนอเต็มจอ + เสียงพูดภาษาไทย (Web Speech API — ใช้เสียงที่ติดตั้งในอุปกรณ์/เบราว์เซอร์ ไม่ส่งข้อความออกเซิร์ฟเวอร์ภายนอกโดยโค้ดของเรา)
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export interface Slide { title: string; sub?: string; accent?: string; bullets?: string[]; visual?: ReactNode; say: string[] }

const FEMALE = /premwadee|kanya|narisa|achara|female|woman|หญิง|google.*(th|ไทย)|(th|ไทย).*google/i;
const MALE = /niwat|\bmale\b|ชาย/i;
const VKEY = 'deck.voice', RKEY = 'deck.rate';

function rankVoices(all: SpeechSynthesisVoice[]) {
  const th = all.filter((v) => /^th([-_]|$)/i.test(v.lang) || /thai|ไทย/i.test(v.name));
  const score = (v: SpeechSynthesisVoice) => (MALE.test(v.name) ? 0 : FEMALE.test(v.name) ? 3 : 1) + (v.localService ? 0 : 0.2);
  return th.sort((a, b) => score(b) - score(a));
}

export default function SlideDeck({ slides, onClose }: { slides: Slide[]; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const [speakOn, setSpeakOn] = useState(true);
  const [auto, setAuto] = useState(true);
  const [rate, setRate] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [caption, setCaption] = useState('');
  const [fs, setFs] = useState(false);
  const run = useRef(0), autoRef = useRef(auto); autoRef.current = auto;
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // เสียง: โหลดแบบ async แล้วเลือกเสียงไทยที่น่าจะเป็นเสียงผู้หญิงก่อน (จำค่าที่ผู้ใช้เลือกไว้)
  useEffect(() => {
    if (!supported) return;
    const load = () => { const r = rankVoices(window.speechSynthesis.getVoices()); setVoices(r); setVoiceURI((cur) => cur || (localStorage.getItem(VKEY) && r.find((v) => v.voiceURI === localStorage.getItem(VKEY))?.voiceURI) || r[0]?.voiceURI || ''); };
    load(); window.speechSynthesis.addEventListener('voiceschanged', load);
    try { const r = Number(localStorage.getItem(RKEY)); if (r >= 0.6 && r <= 1.6) setRate(r); } catch { /* ignore */ }
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, [supported]);

  const go = useCallback((i: number) => setIdx(Math.max(0, Math.min(slides.length - 1, i))), [slides.length]);
  const close = useCallback(() => { run.current++; if (supported) window.speechSynthesis.cancel(); if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); onClose(); }, [onClose, supported]);

  // เต็มจอ: เข้าเมื่อเปิด และปิดสไลด์เมื่อออกจากโหมดเต็มจอ (Esc)
  useEffect(() => {
    const el = box.current; let entered = false;
    void el?.requestFullscreen?.().then(() => { entered = true; setFs(true); }).catch(() => undefined);
    const h = () => { if (document.fullscreenElement) { setFs(true); entered = true; } else if (entered) close(); };
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, [close]);

  // พูดทีละประโยค (กัน Chrome ตัดเสียงเมื่อข้อความยาว) แล้วเลื่อนสไลด์อัตโนมัติเมื่อพูดจบ
  useEffect(() => {
    run.current++; const id = run.current; let timer: ReturnType<typeof setTimeout> | undefined;
    if (supported) window.speechSynthesis.cancel();
    const say = slides[idx].say;
    if (!speakOn) { setCaption(''); return; }
    const voice = voices.find((v) => v.voiceURI === voiceURI);
    const done = () => { setCaption(''); if (autoRef.current && idx < slides.length - 1) timer = setTimeout(() => { if (id === run.current) setIdx(idx + 1); }, 900); };
    const step = (k: number) => {
      if (id !== run.current) return;
      if (k >= say.length) { done(); return; }
      setCaption(say[k]);
      if (!supported || !voice) { timer = setTimeout(() => step(k + 1), Math.max(1500, say[k].length * 85 / rate)); return; } // ไม่มีเสียงไทย → แสดงคำบรรยายตามเวลาอ่านโดยประมาณ
      const u = new SpeechSynthesisUtterance(say[k]);
      u.voice = voice; u.lang = voice.lang || 'th-TH'; u.rate = rate; u.pitch = 1.05;
      u.onend = () => step(k + 1); u.onerror = () => { if (id === run.current) timer = setTimeout(() => step(k + 1), 300); };
      window.speechSynthesis.speak(u);
    };
    timer = setTimeout(() => step(0), 350);
    return () => { run.current++; if (timer) clearTimeout(timer); if (supported) window.speechSynthesis.cancel(); };
  }, [idx, speakOn, rate, voiceURI, voices, slides, supported]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(idx + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(idx - 1);
      else if (e.key === ' ') { e.preventDefault(); setSpeakOn((s) => !s); }
      else if (e.key === 'Escape' && !document.fullscreenElement) close();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [idx, go, close]);

  const s = slides[idx], accent = s.accent ?? '#38bdf8';
  const noThai = supported && voices.length === 0;
  const touch = useRef<number | null>(null);
  return (
    <div ref={box} className="deck" style={{ ['--ac' as string]: accent }} onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={(e) => { if (touch.current != null) { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 60) go(idx + (d < 0 ? 1 : -1)); touch.current = null; } }}>
      <div className="deck-top">
        <div className="deck-prog">{slides.map((_, i) => <button key={i} className={i === idx ? 'on' : i < idx ? 'done' : ''} onClick={() => go(i)} aria-label={`สไลด์ ${i + 1}`} />)}</div>
        <span className="deck-n">{idx + 1} / {slides.length}</span>
        <button className="deck-x" onClick={close} aria-label="ปิด">✕</button>
      </div>
      <div className="deck-stage" key={idx}>
        <h2>{s.title}</h2>
        {s.sub && <div className="deck-sub">{s.sub}</div>}
        {s.visual}
        {s.bullets && <ul>{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
      </div>
      {noThai && <div className="deck-warn">เครื่อง/เบราว์เซอร์นี้ไม่มีเสียงภาษาไทย — แสดงเฉพาะคำบรรยาย (ติดตั้งเสียงไทยที่ ตั้งค่า → การแปลงข้อความเป็นเสียง แล้วเปิดใหม่)</div>}
      {!supported && <div className="deck-warn">เบราว์เซอร์นี้ไม่รองรับเสียงพูด — แสดงเฉพาะคำบรรยาย</div>}
      <div className="deck-cap">{speakOn ? caption : ''}</div>
      <div className="deck-bar">
        <button onClick={() => go(idx - 1)} disabled={idx === 0}>◀ ก่อนหน้า</button>
        <button className="main" onClick={() => setSpeakOn((v) => !v)}>{speakOn ? '⏸ หยุดเสียง' : '▶ เล่นเสียง'}</button>
        <button onClick={() => go(idx + 1)} disabled={idx === slides.length - 1}>ถัดไป ▶</button>
        <label><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> เลื่อนอัตโนมัติ</label>
        <label>ความเร็ว <select value={rate} onChange={(e) => { setRate(Number(e.target.value)); try { localStorage.setItem(RKEY, e.target.value); } catch { /* ignore */ } }}>{[0.8, 0.9, 1, 1.1, 1.25].map((r) => <option key={r} value={r}>{r}×</option>)}</select></label>
        {voices.length > 0 && <label>เสียง <select value={voiceURI} onChange={(e) => { setVoiceURI(e.target.value); try { localStorage.setItem(VKEY, e.target.value); } catch { /* ignore */ } }}>{voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}</select></label>}
        {!fs && <button onClick={() => void box.current?.requestFullscreen?.().catch(() => undefined)}>⛶ เต็มจอ</button>}
      </div>
    </div>
  );
}
