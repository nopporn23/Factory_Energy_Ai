'use client';
/** เลขมิเตอร์สะสมแบบหน้าปัดตัวเลข: 7 หลักจำนวนเต็ม + 1 ทศนิยม (หลักทศนิยมพื้นแดง) */
export default function Odometer({ value, unit = 'kWh' }: { value: number; unit?: string }) {
  const v = Math.max(0, value);
  const int = Math.floor(v).toString().padStart(7, '0').slice(-7);
  const dec = Math.floor((v - Math.floor(v)) * 10).toString();
  return (
    <div className="odo" aria-label={`${v.toFixed(1)} ${unit}`}>
      {int.split('').map((d, i) => <span key={i}>{d}</span>)}
      <span className="dec">{dec}</span>
      <small>{unit}</small>
    </div>
  );
}
