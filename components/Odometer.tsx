'use client';
/** เลขมิเตอร์สะสมแบบหน้าปัดตัวเลข: หลักทศนิยมพื้นแดง */
export default function Odometer({ value, unit = 'kWh', digits = 7, dec = 1 }: { value: number; unit?: string; digits?: number; dec?: number }) {
  const v = Math.max(0, value);
  const scaled = Math.floor(v * 10 ** dec + 1e-6);
  const str = scaled.toString().padStart(digits + dec, '0').slice(-(digits + dec));
  const ints = str.slice(0, digits), decs = str.slice(digits);
  return (
    <div className="odo" aria-label={`${v.toFixed(dec)} ${unit}`}>
      {ints.split('').map((d, i) => <span key={i}>{d}</span>)}
      {decs.split('').map((d, i) => <span key={'d' + i} className="dec">{d}</span>)}
      <small>{unit}</small>
    </div>
  );
}
