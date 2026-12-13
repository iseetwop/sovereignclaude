/** Общие элементы интерфейса: показатели, объяснения причин, графики, ползунки. */
import { useMemo, useState, type ReactNode } from 'react';
import type { Factor } from '../../core/systems/economy';
import type { Certainty } from '../../core/types';

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'pos' | 'neg' | 'warn' }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className={`value ${tone ?? ''}`}>{value}</div>
      {sub !== undefined && <div className="sub">{sub}</div>}
    </div>
  );
}

const CERT: Record<Certainty, string> = { fact: 'факт', estimate: 'оценка', simulation: 'симуляция', rumor: 'слухи' };
export function CertaintyTag({ c }: { c: Certainty }) {
  return <span className={`certainty ${c}`} title="Достоверность сведений">{CERT[c]}</span>;
}

/** Разложение величины на причины («почему так?»). */
export function Factors({ title, factors, format, open }: { title: string; factors: Factor[]; format: (v: number) => string; open?: boolean }) {
  const list = factors.filter((f) => Math.abs(f.value) > 1e-6).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return (
    <details className="factors" open={open}>
      <summary>{title}</summary>
      <div style={{ marginTop: 4 }}>
        {list.map((f, i) => (
          <div className="factor" key={i}>
            <span className="muted">{f.label}</span>
            <span className={`num ${f.value > 0 ? 'pos' : f.value < 0 ? 'neg' : ''}`}>{format(f.value)}</span>
          </div>
        ))}
        {!list.length && <div className="dim small">Нет значимых факторов</div>}
      </div>
    </details>
  );
}

export function Bar({ value, max = 1, color }: { value: number; max?: number; color?: string }) {
  const w = Math.max(0, Math.min(100, (value / max) * 100));
  return <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><i style={{ width: `${w}%`, background: color }} /></div>;
}

/** Линейный график (SVG) с подписью последнего значения и наведением. */
export function LineChart({ points, format, height = 120, color = '#c9a45c', labels }: { points: { x: number; y: number }[]; format: (v: number) => string; height?: number; color?: string; labels?: (x: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 400, H = height, pad = 6;
  const geo = useMemo(() => {
    if (points.length < 2) return null;
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (y0 === y1) { y0 -= 1; y1 += 1; }
    const sx = (x: number) => pad + ((x - x0) / Math.max(1e-9, x1 - x0)) * (W - pad * 2);
    const sy = (y: number) => H - pad - ((y - y0) / (y1 - y0)) * (H - pad * 2 - 12);
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
    const area = `${d}L${sx(x1)},${H - pad}L${sx(x0)},${H - pad}Z`;
    return { d, area, sx, sy, y0, y1 };
  }, [points, H]);
  if (!geo) return <div className="dim small">Недостаточно данных — график появится по мере хода времени.</div>;
  const hp = hover !== null ? points[hover] : points[points.length - 1];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`График: последнее значение ${format(points[points.length - 1].y)}`}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * W;
          let best = 0, bd = Infinity;
          points.forEach((p, i) => { const d = Math.abs(geo.sx(p.x) - x); if (d < bd) { bd = d; best = i; } });
          setHover(best);
        }}
        onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`g${color.slice(1)}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
        </defs>
        <path d={geo.area} fill={`url(#g${color.slice(1)})`} />
        <path d={geo.d} fill="none" stroke={color} strokeWidth={1.8} vectorEffect="non-scaling-stroke" />
        <circle cx={geo.sx(hp.x)} cy={geo.sy(hp.y)} r={3.5} fill={color} />
        <text x={W - pad} y={12} textAnchor="end" fontSize="11" fill="#b3ab98">макс. {format(geo.y1)}</text>
        <text x={pad} y={12} fontSize="11" fill="#b3ab98">мин. {format(geo.y0)}</text>
      </svg>
      <div className="small muted num">{labels ? `${labels(hp.x)}: ` : ''}{format(hp.y)}</div>
    </div>
  );
}

/** Ползунок с подтверждением при отпускании (чтобы не засорять журнал). */
export function Slider({ value, min, max, step, onCommit, format, label }: { value: number; min: number; max: number; step: number; onCommit: (v: number) => void; format: (v: number) => string; label: string }) {
  const [v, setV] = useState<number | null>(null);
  const cur = v ?? value;
  return (
    <label className="col" style={{ gap: 2 }}>
      <span className="row between small"><span className="muted">{label}</span><b className="num">{format(cur)}</b></span>
      <input type="range" min={min} max={max} step={step} value={cur}
        aria-label={label}
        onChange={(e) => setV(Number(e.target.value))}
        onPointerUp={() => { if (v !== null) { onCommit(v); setV(null); } }}
        onKeyUp={() => { if (v !== null) { onCommit(v); setV(null); } }}
        onBlur={() => { if (v !== null) { onCommit(v); setV(null); } }} />
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([id, name]) => <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}>{name}</button>)}
    </div>
  );
}

export function Swatch({ color }: { color: string }) {
  return <span className="swatch" style={{ background: color }} aria-hidden="true" />;
}
