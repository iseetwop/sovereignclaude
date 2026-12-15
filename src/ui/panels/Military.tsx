import { useState } from 'react';
import { store, useStore } from '../store';
import { Stat, Slider, Bar } from '../components/widgets';
import { armiesOf, armyPower, menUnderArms, militaryQualityCap, militaryStrength, soldierCost } from '../../core/systems/military';
import { warsOf, sideOf, ownedProvs } from '../../core/state';
import { men, money, pct, people } from '../../core/format';
import { provinceNames } from '../../core/map/world';
import { ARMY_STATUS } from '../names';
import { WORLD } from '../../core/content';
import { demandableProvinces, peaceAcceptance, PEACE_NAMES, type PeaceKind, type PeaceTerms } from '../../core/systems/war';
import { formatDate } from '../../core/calendar';
import { gdpPerCapita } from '../../core/systems/economy';

export function Military() {
  const st = useStore();
  const s = st.s!;
  const c = s.countries[s.player.country];
  const names = provinceNames(2026);
  const armies = armiesOf(s, c.id);
  const fund = c.mil.upkeep > 0 ? (c.eco.budget.military * c.eco.gdp) / c.mil.upkeep : 2;
  const own = ownedProvs(s, c.id).filter((p) => s.provinces[p].c === c.id).sort((a, b) => s.provinces[b].pop - s.provinces[a].pop);
  const [rp, setRp] = useState<number>(c.capital);
  const [rm, setRm] = useState('20000');
  const recruitCost = Number(rm) * WORLD.equipCost * (0.5 + gdpPerCapita(c) / 60000);
  return (
    <div className="col">
      <div className="stats">
        <Stat label="Под ружьём" value={men(menUnderArms(s, c.id))} />
        <Stat label="Резерв" value={men(c.mil.manpower)} />
        <Stat label="Флот" value={c.mil.navy.toFixed(0)} sub={`готовность ${pct(c.mil.navyReady, 0)}`} />
        <Stat label="Содержание" value={fund >= 3 ? '>300%' : pct(fund, 0)} tone={fund < 1 ? 'neg' : 'pos'} sub={`бюджет / нужно ${money(c.mil.upkeep)} в год`} />
        <Stat label="Военная мощь" value={(militaryStrength(s, c.id) / 1000).toFixed(0)} sub="усл. ед." />
        <Stat label="Усталость" value={pct(c.mil.exhaustion, 0)} tone={c.mil.exhaustion > 0.5 ? 'neg' : undefined} />
      </div>
      <p className="tiny dim">Содержание солдата ≈ {money(soldierCost(c))} в год. Предел качества вооружения при нынешней экономике и технологиях: {militaryQualityCap(c).toFixed(2)}. Избыток оборонного бюджета идёт на модернизацию и флот, нехватка — на износ.</p>
      <div className="card col">
        <h3>Мобилизация</h3>
        <Slider label="Уровень мобилизации" value={c.mil.mobilization} min={0} max={1} step={0.05} format={(v) => pct(v, 0)} onCommit={(v) => store.act({ type: 'mobilization', level: v })} />
        <p className="tiny dim">Расширяет призывной резерв, но снижает рост экономики и одобрение работников и молодёжи.</p>
      </div>
      <div className="card col">
        <h3>Набор войск</h3>
        <label className="col small">Провинция
          <select value={rp} onChange={(e) => setRp(Number(e.target.value))}>
            {own.slice(0, 200).map((p) => <option key={p} value={p}>{names[p]} ({people(s.provinces[p].pop)})</option>)}
          </select>
        </label>
        <div className="row wrap">
          <label className="row small">Численность <input type="number" min={1000} step={1000} value={rm} onChange={(e) => setRm(e.target.value)} style={{ width: 120 }} /></label>
          <button className="btn primary" onClick={() => store.act({ type: 'recruit', prov: rp, men: Number(rm) })}>Сформировать</button>
        </div>
        <p className="tiny dim">Снаряжение ≈ {money(recruitCost)}; обучение около {Math.round(WORLD.trainingDays * 0.6 / 30)}–{Math.round(WORLD.trainingDays / 30)} мес.</p>
      </div>
      <h3>Армии ({armies.length})</h3>
      {armies.map((a) => (
        <div className="card" key={a.id}>
          <div className="row between">
            <b>{a.name}</b>
            <span className="chip">{ARMY_STATUS[a.status]}</span>
          </div>
          <div className="small muted">{names[a.prov]}{a.path.length ? ` → ${names[a.path[a.path.length - 1]]}` : ''}</div>
          <div className="kv small" style={{ marginTop: 4 }}>
            <span>Личный состав</span><span>{men(a.men)}{a.wounded > 1 ? ` (+${men(a.wounded)} ран.)` : ''}</span>
            <span>Боевая мощь</span><span>{(armyPower(a) / 1000).toFixed(1)}</span>
            <span>Вооружение / выучка</span><span>{a.equip.toFixed(2)} / {pct(a.training, 0)}</span>
            <span>Боевой дух / снабжение</span><span>{pct(a.morale, 0)} / {pct(a.supply, 0)}</span>
          </div>
          <ArmyOrders id={a.id} />
        </div>
      ))}
      <Wars />
    </div>
  );
}

function Wars() {
  const s = useStore().s!;
  const me = s.player.country;
  const wars = warsOf(s, me);
  const [kind, setKind] = useState<PeaceKind>('white');
  if (!wars.length) return <p className="small muted">Страна не ведёт войн. Объявить войну можно в разделе «Дипломатия» на странице государства.</p>;
  return (
    <div className="col">
      <h3>Войны</h3>
      {wars.map((w) => {
        const side = sideOf(w, me)!;
        const my = side === 'att' ? w.score : -w.score;
        const enemy = side === 'att' ? w.defenders.leader : w.attackers.leader;
        const leader = (side === 'att' ? w.attackers.leader : w.defenders.leader) === me;
        const gains = demandableProvinces(s, w, me, enemy);
        const losses = demandableProvinces(s, w, enemy, me);
        const terms: PeaceTerms = kind === 'cede' ? { kind, winner: me, provinces: gains } : kind === 'reparations' ? { kind, winner: me, amount: Math.max(0.01, s.countries[enemy].eco.gdp * 0.01) } : kind === 'annex' ? { kind, winner: me } : kind === 'independence' ? { kind, winner: enemy } : { kind: 'white', winner: me };
        const ev = peaceAcceptance(s, w, enemy, terms);
        return (
          <div className="card" key={w.id}>
            <b>{w.name}</b>
            <div className="small muted">С {formatDate(w.start, 'gregorian')} · сражений {w.battles}</div>
            <div className="row between small" style={{ marginTop: 4 }}><span>Счёт войны (в нашу пользу)</span><b className={my >= 0 ? 'pos' : 'neg'}>{my > 0 ? '+' : ''}{Math.round(my)}</b></div>
            <Bar value={(my + 100) / 2} max={100} color={my >= 0 ? 'var(--green)' : 'var(--red)'} />
            <div className="tiny muted" style={{ marginTop: 4 }}>
              {[...w.attackers.members, ...w.defenders.members].map((m) => {
                const cas = w.casualties[m];
                return cas ? <div key={m}>{s.countries[m]?.name}: убито {men(cas.killed)}, ранено {men(cas.wounded)}, в плену {men(cas.captured)}</div> : null;
              })}
            </div>
            <div className="tiny muted">Мы удерживаем провинций противника: {gains.length}; противник удерживает наших: {losses.length}.</div>
            {leader ? (
              <div className="col" style={{ marginTop: 8 }}>
                <label className="col small">Условия мира
                  <select value={kind} onChange={(e) => setKind(e.target.value as PeaceKind)}>
                    {(['white', 'cede', 'reparations', 'annex'] as PeaceKind[]).map((k) => <option key={k} value={k}>{PEACE_NAMES[k]}</option>)}
                  </select>
                </label>
                <div className="tiny">Оценка советников: противник {ev.score > 0 ? <b className="pos">скорее согласится</b> : <b className="neg">скорее откажет</b>} ({ev.reasons.map((r) => `${r.label} ${r.value > 0 ? '+' : ''}${r.value}`).join('; ')})</div>
                <button className="btn primary" disabled={kind === 'cede' && !gains.length} onClick={() => store.act({ type: 'peace', war: w.id, terms })}>Предложить мир</button>
              </div>
            ) : <p className="tiny dim">Мир заключает лидер коалиции.</p>}
          </div>
        );
      })}
    </div>
  );
}

/** Приказы армии текстом: марш в провинцию по названию, остановка, разделение, объединение, роспуск. */
function ArmyOrders({ id }: { id: string }) {
  const s = useStore().s!;
  const a = s.armies[id];
  const [q, setQ] = useState('');
  const names = provinceNames(2026);
  if (!a) return null;
  const here = Object.values(s.armies).filter((x) => x.prov === a.prov && x.owner === a.owner && x.id !== a.id);
  const f = q.trim().toLowerCase();
  const matches = f.length >= 2 ? names.map((n, i) => [n, i] as [string, number]).filter(([n, i]) => i !== a.prov && n.toLowerCase().includes(f)).slice(0, 8) : [];
  return (
    <div className="col" style={{ marginTop: 6 }}>
      <input type="search" placeholder="Марш в провинцию: начните вводить название" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Цель марша: ${a.name}`} />
      {matches.length > 0 && (
        <div className="row wrap">
          {matches.map(([n, i]) => <button key={i} className="btn sm" onClick={() => { if (store.act({ type: 'move', army: a.id, to: i }).ok) setQ(''); }}>{n}</button>)}
        </div>
      )}
      {f.length >= 2 && !matches.length && <span className="tiny dim">Провинций с таким названием нет.</span>}
      <div className="row wrap">
        {a.path.length > 0 && <button className="btn sm" onClick={() => store.act({ type: 'army_stop', army: a.id })}>Остановить марш</button>}
        <button className="btn sm" onClick={() => store.act({ type: 'split', army: a.id })}>Разделить</button>
        {here.length > 0 && <button className="btn sm" onClick={() => store.act({ type: 'merge', armies: [a.id, ...here.map((x) => x.id)] })}>Объединить ({here.length + 1})</button>}
        <button className="btn sm danger" onClick={() => { if (confirm(`Расформировать ${a.name}?`)) store.act({ type: 'disband', army: a.id }); }}>Распустить</button>
      </div>
    </div>
  );
}
