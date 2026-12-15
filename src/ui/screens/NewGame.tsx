import { useMemo, useState, useEffect } from 'react';
import { store, useStore } from '../store';
import { newGame, playableCountries } from '../../core/scenario';
import { eraList } from '../../core/content';
import { provinceNames } from '../../core/map/world';
import { OVERLORD_KIND } from '../../core/systems/diplomacy';
import { allModules, checkModuleSet } from '../../core/modules';
import { Swatch, Stat } from '../components/widgets';
import { money, people, pct, men, perCapita } from '../../core/format';
import { gdpPerCapita } from '../../core/systems/economy';
import { warsOf, MODE_NAMES, MODE_DESC } from '../../core/state';
import { GOV_NAMES, REGIME_NAMES } from '../names';
import type { Mode } from '../../core/types';
import { menUnderArms } from '../../core/systems/military';

export function NewGame() {
  useStore();
  const eras = eraList();
  const [eraId, setEraId] = useState(eras[0].id);
  const era = eras.find((e) => e.id === eraId) ?? eras[0];
  const [sel, setSel] = useState<string>(era.featured[0]);
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>('realistic');
  const [mods, setMods] = useState<string[]>(allModules().map((m) => m.id));
  const [busy, setBusy] = useState(false);

  // Предварительный мир выбранной эпохи для справки о странах (делает эпоху активной)
  const preview = useMemo(() => newGame({ country: era.featured[0], mode: 'realistic', seed: 1, modules: [], era: era.id }), [era]);
  const chooseEra = (id: string) => { if (id === eraId) return; setEraId(id); setSel(eras.find((e) => e.id === id)!.featured[0]); setQ(''); };
  useEffect(() => { store.s = preview; store.bump(); return () => { if (store.s === preview) store.s = null; }; }, [preview]);

  const list = useMemo(() => {
    const all = playableCountries().map((g) => preview.countries[g.code]).filter(Boolean);
    const qq = q.trim().toLowerCase();
    const f = qq ? all.filter((c) => c.name.toLowerCase().includes(qq)) : all;
    return f.sort((a, b) => b.eco.gdp - a.eco.gdp);
  }, [q, preview]);
  const c = preview.countries[sel] ?? preview.countries[era.featured[0]];
  const issues = checkModuleSet(mods);

  const start = () => {
    setBusy(true);
    setTimeout(() => { store.start({ country: c.id, mode, modules: mods, era: era.id }); setBusy(false); }, 30);
  };
  const pick = (id: string) => { setSel(id); document.getElementById('ng-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  const situation = (id: string) => {
    const x = preview.countries[id];
    const notes: string[] = [];
    if (warsOf(preview, id).length) notes.push('ведёт войну');
    if (x.eco.inflation > 0.2) notes.push('высокая инфляция');
    if (x.eco.debt / x.eco.gdp > 1) notes.push('большой госдолг');
    if (x.stability < 45) notes.push('нестабильность');
    return notes;
  };
  const row = (id: string) => {
    const x = preview.countries[id];
    return (
      <button key={id} className="country-item" aria-pressed={sel === id} onClick={() => pick(id)}>
        <Swatch color={x.color} /><span className="grow">{x.name}</span>
        {warsOf(preview, id).length > 0 && <span className="chip red">война</span>}
        <span className="small dim num">{money(x.eco.gdp)}</span>
      </button>
    );
  };

  return (
    <div className="newgame">
      <section className="ng-list">
        <header>
          <div className="row between"><h2>Выбор государства</h2><button className="btn sm" onClick={() => { store.s = null; store.setScreen('menu'); }}>Назад</button></div>
          {eras.length > 1 && (
            <div className="row wrap" role="group" aria-label="Эпоха" style={{ marginTop: 6 }}>
              {eras.map((e) => <button key={e.id} className={`btn sm ${e.id === era.id ? 'primary' : ''}`} aria-pressed={e.id === era.id} onClick={() => chooseEra(e.id)}>{e.title}</button>)}
            </div>
          )}
          <div className="small muted" style={{ marginTop: 4 }}>{era.summary}</div>
          <input type="search" placeholder="Поиск страны" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%', marginTop: 8 }} aria-label="Поиск страны" />
        </header>
        <div className="scroll">
          {!q && <div className="small dim" style={{ margin: '4px 0 6px' }}>Ключевые державы</div>}
          {!q && era.featured.filter((id) => preview.countries[id]).map(row)}
          {!q && <div className="small dim" style={{ margin: '10px 0 6px' }}>Все государства ({list.length})</div>}
          {list.map((x) => row(x.id))}
        </div>
      </section>
      <section className="ng-details" id="ng-details">
        <header>
          <div className="row"><Swatch color={c.color} /><h2 className="grow">{c.name}</h2></div>
          <div className="small muted">{GOV_NAMES[c.gov]} · {REGIME_NAMES[c.regime]}</div>
        </header>
        <div className="scroll">
          <div className="stats">
            <Stat label="Население" value={people(c.demo.total)} />
            <Stat label="ВВП" value={money(c.eco.gdp)} sub={`${perCapita(gdpPerCapita(c))} на душу`} />
            <Stat label="Госдолг" value={pct(c.eco.debt / c.eco.gdp, 0)} sub="ВВП" />
            <Stat label="Армия" value={men(menUnderArms(preview, c.id))} sub="сухопутные силы" />
            <Stat label="Стабильность" value={Math.round(c.stability)} tone={c.stability < 40 ? 'neg' : undefined} />
            <Stat label="Инфляция" value={pct(c.eco.inflation, 0)} tone={c.eco.inflation > 0.15 ? 'neg' : undefined} />
          </div>
          <div className="card" style={{ marginTop: 10 }}>
            {c.ruler.name && <div className="small">{c.ruler.title}: <b>{c.ruler.name}</b></div>}
            <div className="small muted">Столица: {provinceNames()[c.capital] ?? '—'}</div>
            {c.overlord && <div className="small muted">Зависимость: {OVERLORD_KIND[c.overlord.kind]} — {preview.countries[c.overlord.id]?.name}</div>}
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
      </section>
    </div>
  );
}
