'use client';
import { DEVICES, fieldMeta } from '@/config/devices';
import { utilityInfo } from '@/lib/utilities';
import { fmt } from '@/lib/format';
import { useData } from './DataProvider';
import Sparkline from './Sparkline';
import KpiStrip from './KpiStrip';
import ElectricMdb from './ElectricMdb';
import ManifoldMeters from './ManifoldMeters';
import { MANIFOLDS, manifoldIds } from '@/lib/manifold';

export default function UtilityDetail({ id }: { id: string }) {
  const { snap, hist } = useData();
  const u = utilityInfo(id)!;
  const mf = MANIFOLDS[u.id];
  const devs = DEVICES.filter((d) => d.utility === id && !(mf && manifoldIds(mf).includes(d.id)) && !(mf && !mf.showExtras));
  const alerts = snap?.alerts.filter((a) => a.utility === id) ?? [];
  return (
    <div className="page">
      <h1><i style={{ background: u.color }} />{u.name}</h1>
      <KpiStrip utility={u.id} />
      {alerts.map((a) => <div key={a.id} className={`alert ${a.level}`}>{a.text}</div>)}

      {id === 'electric' && <ElectricMdb />}
      {mf && <ManifoldMeters utility={u.id} />}

      <h2>แนวโน้ม Real-time (ย้อนหลัง ~3 นาที)</h2>
      <div className="grid trends">
        {u.trends.map(([mid, key]) => {
          const fm = fieldMeta(mid, key)!;
          const d = DEVICES.find((x) => x.id === mid)!;
          const data = hist[`${mid}.${key}`] ?? [];
          const cur = data[data.length - 1];
          return (
            <div key={mid + key} className="card">
              <div className="lbl">{d.name} · {fm.label}</div>
              <div className="big" style={{ color: u.color }}>{cur === undefined ? '—' : fmt(cur, fm.dec)} <small>{fm.unit}</small></div>
              <Sparkline data={data} color={u.color} />
            </div>
          );
        })}
      </div>

      {id !== 'electric' && devs.length > 0 && <h2>{mf ? 'มิเตอร์อื่นๆ ของระบบ' : 'มิเตอร์ทั้งหมด'}</h2>}
      <div className="grid meters">
        {(id === 'electric' ? [] : devs).map((d) => {
          const m = snap?.meters.find((x) => x.id === d.id);
          return (
            <div key={d.id} className="card">
              <div className="mhead"><b>{d.id}</b> {d.name}<span className={`dot ${m?.online ? 'ok' : 'bad'}`} title={m?.online ? 'online' : 'offline'} /></div>
              <table><tbody>
                {d.fields.map((fl) => (
                  <tr key={fl.key}><td>{fl.label}</td><td className="num">{m ? fmt(m.v[fl.key], fl.dec) : '—'} <small>{fl.unit}</small></td></tr>
                ))}
              </tbody></table>
            </div>
          );
        })}
      </div>
    </div>
  );
}
