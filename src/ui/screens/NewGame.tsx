import { useMemo, useState, useEffect } from 'react';
import { store, useStore } from '../store';
import { newGame, playableCountries } from '../../core/scenario';
import { allModules, checkModuleSet } from '../../core/modules';
import { MapCanvas } from '../map/MapCanvas';
import { Swatch, Stat } from '../components/widgets';
import { money, people, pct, men } from '../../core/format';
import { gdpPerCapita } from '../../core/systems/economy';
import { warsOf, MODE_NAMES, MODE_DESC } from '../../core/state';
import { GOV_NAMES, REGIME_NAMES } from '../names';
import type { Mode } from '../../core/types';
import { geoByCode } from '../../core/content';
import { menUnderArms } from '../../core/systems/military';

const FEATURED = ['USA', 'CHN', 'RUS', 'IND', 'DEU', 'GBR', 'FRA', 'JPN', 'BRA', 'TUR', 'UKR', 'IRN', 'SAU', 'POL', 'KAZ', 'ISR', 'EGY', 'NGA', 'IDN', 'MEX'];

export function NewGame() {
  useStore();
  const [sel, setSel] = useState<string>('RUS');
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>('realistic');
  const [mods, setMods] = useState<string[]>(allModules().map((m) => m.id));
  const [busy, setBusy] = useState(false);

  // Предварительный мир для карты и справки
  const preview = useMemo(() => newGame({ country: 'RUS', mode: 'realistic', seed: 1, modules: [] }), []);
  useEffect(() => { store.s = preview; store.selCountry = null; store.bump(); return () => { if (store.s === preview) store.s = null; }; }, [preview]);

  const list = useMemo(() => {
    const all = playableCountries().map((g) => preview.countries[g.code]).filter(Boolean);
    const qq = q.trim().toLowerCase();
    const f = qq ? all.filter((c) => c.name.toLowerCase().includes(qq)) : all;
    return f.sort((a, b) => b.eco.gdp - a.eco.gdp);
  }, [q, preview]);
  const c = preview.countries[sel];
  const issues = checkModuleSet(mods);

  const start = () => {
    setBusy(true);
    setTimeout(() => {
      store.start({ country: sel, mode, modules: mods });
      setBusy(false);
    }, 30);
  };

  const situation = (id: string) => {
    const x = preview.countries[id];
    const notes: string[] = [];
    if (warsOf(preview, id).length) notes.push('ведёт войну');
    if (x.eco.inflation > 0.2) notes.push('высокая инфляция');
    if (x.eco.debt / x.eco.gdp > 1) notes.push('большой госдолг');
    if (x.stability < 45) notes.push('нестабильность');
    return notes;
  };

  return (
    <div className="newgame">
      <aside className="side">
        <header>
          <div className="row between"><h2>Выбор государства</h2><button className="btn sm" onClick={() => { store.s = null; store.setScreen('menu'); }}>Назад</button></div>
          <input type="search" placeholder="Поиск страны" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%', marginTop: 8 }} aria-label="Поиск страны" />
        </header>
        <div className="scroll">
          {!q && <div className="small dim" style={{ margin: '4px 0 6px' }}>Ключевые державы</div>}
          {!q && FEATURED.filter((id) => preview.countries[id]).map((id) => (
            <button key={id} className="country-item" aria-pressed={sel === id} onClick={() => { setSel(id); store.focus = { prov: preview.countries[id].capital, t: Date.now() }; store.bump(); }}>
              <Swatch color={preview.countries[id].color} /><span className="grow">{preview.countries[id].name}</span><span className="small dim num">{money(preview.countries[id].eco.gdp)}</span>
            </button>
          ))}
          {!q && <div className="small dim" style={{ margin: '10px 0 6px' }}>Все государства ({list.length})</div>}
          {list.map((x) => (
            <button key={x.id} className="country-item" aria-pressed={sel === x.id} onClick={() => { setSel(x.id); store.focus = { prov: x.capital, t: Date.now() }; store.bump(); }}>
              <Swatch color={x.color} /><span className="grow">{x.name}</span><span className="small dim num">{money(x.eco.gdp)}</span>
            </button>
          ))}
        </div>
      </aside>
      <div className="map-wrap">
        <MapCanvas pickMode highlight={sel} initialFocus={preview.countries[sel]?.capital ?? null} onPick={(p) => { const o = preview.provinces[p].o; if (o && preview.countries[o]) setSel(o); }} />
        <div className="map-hint">Нажмите на страну на карте, чтобы выбрать её</div>
      </div>
      <aside className="side right">
        <header>
          <div className="row"><Swatch color={c.color} /><h2 className="grow">{c.name}</h2></div>
          <div className="small muted">{GOV_NAMES[c.gov]} · {REGIME_NAMES[c.regime]}</div>
        </header>
        <div className="scroll">
          <div className="stats">
            <Stat label="Население" value={people(c.demo.total)} />
            <Stat label="ВВП" value={money(c.eco.gdp)} sub={`${Math.round(gdpPerCapita(c)).toLocaleString('ru-RU')} $ на душу`} />
            <Stat label="Госдолг" value={pct(c.eco.debt / c.eco.gdp, 0)} sub="ВВП" />
            <Stat label="Армия" value={men(menUnderArms(preview, c.id))} sub="сухопутные силы" />
            <Stat label="Стабильность" value={Math.round(c.stability)} tone={c.stability < 40 ? 'neg' : undefined} />
            <Stat label="Инфляция" value={pct(c.eco.inflation, 0)} tone={c.eco.inflation > 0.15 ? 'neg' : undefined} />
          </div>
          <div className="card" style={{ marginTop: 10 }}>
            <div className="small muted">Столица: {geoByCode(c.id)?.capital || '—'}</div>
            <div className="small muted">Организации: {c.organizations.map((o) => preview.organizations.find((x) => x.id === o)?.name).filter(Boolean).join(', ') || 'нет'}</div>
            {situation(c.id).length > 0 && <div className="small warn">Особенности: {situation(c.id).join(', ')}</div>}
            {c.nuclear && <div className="small">Ядерная держава</div>}
            <div className="small dim" style={{ marginTop: 4 }}>{c.origin.note}</div>
          </div>
          <h3 style={{ marginTop: 14 }}>Режим</h3>
          {(['arcade', 'realistic', 'hardcore'] as Mode[]).map((m) => (
            <label key={m} className="module-toggle">
              <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
              <span><b>{MODE_NAMES[m]}</b><br /><span className="small muted">{MODE_DESC[m]}</span></span>
            </label>
          ))}
          <h3 style={{ marginTop: 10 }}>Дополнения</h3>
          {allModules().map((m) => (
            <label key={m.id} className="module-toggle">
              <input type="checkbox" checked={mods.includes(m.id)} onChange={(e) => setMods(e.target.checked ? [...mods, m.id] : mods.filter((x) => x !== m.id))} />
              <span><b>{m.name}</b> <span className="chip">v{m.version}</span><br /><span className="small muted">{m.desc}</span></span>
            </label>
          ))}
          {issues.map((i, k) => <p key={k} className="neg small">{i}</p>)}
        </div>
        <div className="footer">
          <button className="btn primary" style={{ width: '100%', minHeight: 48 }} disabled={busy || issues.length > 0} onClick={start}>
            {busy ? 'Подготовка мира…' : `Возглавить: ${c.name}`}
          </button>
        </div>
      </aside>
    </div>
  );
}
