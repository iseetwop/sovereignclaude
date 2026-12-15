import { useMemo, useState } from 'react';
import { store, useStore } from '../store';
import { Stat, Factors, Swatch, CertaintyTag, Tabs } from '../components/widgets';
import { opinion, opinionFactors, trust, evaluate, KIND_NAMES, TREATY_NAMES, OVERLORD_KIND } from '../../core/systems/diplomacy';
import { atWar, treatyBetween, sanctions, relGet, treatiesOf, defensiveAllies, warsOf, ownedProvs, living } from '../../core/state';
import { money, people, pct, signed, men, fromShown, perCapita } from '../../core/format';
import { gdpPerCapita } from '../../core/systems/economy';
import { militaryStrength, menUnderArms } from '../../core/systems/military';
import { GOV_NAMES, REGIME_NAMES } from '../names';
import { seen } from '../intel';
import { provinceNames } from '../../core/map/world';
import type { MessageKind } from '../../core/types';
import { formatDate } from '../../core/calendar';

export function Diplomacy() {
  const s = useStore().s!;
  const me = s.player.country;
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'countries' | 'treaties' | 'orgs' | 'messages'>('countries');
  const rows = useMemo(() => living(s).filter((c) => c.id !== me && (!c.faction || atWar(s, me, c.id)))
    .map((c) => ({ c, op: opinion(s, c.id, me), war: atWar(s, me, c.id) }))
    .sort((a, b) => (b.war ? 1 : 0) - (a.war ? 1 : 0) || b.c.eco.gdp - a.c.eco.gdp), [s, me, s.campaign.rev]);
  const f = q.trim().toLowerCase();
  const list = f ? rows.filter((r) => r.c.name.toLowerCase().includes(f)) : rows;
  const myTreaties = treatiesOf(s, me).filter((t) => t.status === 'in_force');
  const msgs = s.messages.filter((m) => m.from === me || m.to === me).slice(-30).reverse();
  return (
    <div className="col">
      <Tabs tabs={[['countries', 'Государства'], ['treaties', `Договоры (${myTreaties.length})`], ['orgs', 'Организации'], ['messages', 'Переписка']]} value={tab} onChange={setTab} />
      {tab === 'countries' && (
        <>
          <input type="search" placeholder="Поиск страны" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск страны" />
          <table className="list">
            <thead><tr><th>Государство</th><th className="r">ВВП</th><th className="r">Мнение о нас</th></tr></thead>
            <tbody>
              {list.slice(0, 250).map(({ c, op, war }) => (
                <tr key={c.id} className="click" onClick={() => store.selectCountry(c.id)}>
                  <td><span className="row"><Swatch color={c.color} />{c.name}{war && <span className="chip red">война</span>}{treatyBetween(s, 'alliance', me, c.id) && <span className="chip green">союз</span>}{sanctions(s, me, c.id) && <span className="chip">санкции</span>}</span></td>
                  <td className="r">{money(seen(s, c.id, c.eco.gdp, 'gdp').v)}</td>
                  <td className={`r ${op > 25 ? 'pos' : op < -25 ? 'neg' : ''}`}>{Math.round(op)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {tab === 'treaties' && (
        <div className="col">
          {!myTreaties.length && <p className="muted small">Действующих договоров нет.</p>}
          {myTreaties.map((t) => (
            <div key={t.id} className="card">
              <div className="row between"><b>{TREATY_NAMES[t.type]}</b>{['alliance', 'nap', 'trade', 'access', 'guarantee', 'subsidy'].includes(t.type) && (t.type !== 'subsidy' || t.parties[0] === me) && (
                <button className="btn sm danger" onClick={() => { if (confirm('Расторгнуть договор? Партнёры будут недовольны.')) store.act({ type: 'break_treaty', id: t.id }); }}>Расторгнуть</button>
              )}</div>
              <div className="small muted">{t.parties.map((p) => s.countries[p]?.name).join(' → ')}{t.terms.amount ? ` · ${money(t.terms.amount)} в год` : ''}{t.until ? ` · до ${formatDate(t.until, 'gregorian')}` : ''}</div>
            </div>
          ))}
        </div>
      )}
      {tab === 'orgs' && (
        <div className="col">
          {s.organizations.map((o) => {
            const member = o.members.includes(me);
            return (
              <div key={o.id} className="card">
                <div className="row between"><b>{o.name}</b><span className="chip">{o.defense ? 'коллективная оборона' : o.kind === 'economic' ? 'экономика' : 'политика'}</span></div>
                <div className="tiny muted">Членов: {o.members.length}{member ? ' · мы — член' : ''}</div>
                <div className="row" style={{ marginTop: 6 }}>
                  {member ? <button className="btn sm danger" onClick={() => { if (confirm(`Выйти из ${o.name}?`)) store.act({ type: 'leave_org', org: o.id }); }}>Выйти</button>
                    : <button className="btn sm" onClick={() => store.act({ type: 'join_org', org: o.id })}>Подать заявку</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'messages' && (
        <div className="col">
          {!msgs.length && <p className="muted small">Переписки пока нет.</p>}
          {msgs.map((m) => (
            <div key={m.id} className="card small">
              <b>{KIND_NAMES[m.kind]}</b> · {s.countries[m.from]?.name} → {s.countries[m.to]?.name}
              <div className="muted">Отправлено {formatDate(m.sent, 'gregorian')} · {({ in_transit: 'в пути', considering: 'рассматривается', reply_in_transit: 'ответ в пути', accepted: 'принято', rejected: 'отклонено', expired: 'истекло' } as Record<string, string>)[m.status]}</div>
              {m.reasons.length > 0 && <div className="tiny dim">{m.reasons.join('; ')}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CountryPanel({ id }: { id: string }) {
  const s = useStore().s!;
  const me = s.player.country;
  const c = s.countries[id];
  const [aid, setAid] = useState('1');
  if (!c) return null;
  if (id === me) return <p className="muted">Это ваше государство — см. «Обзор».</p>;
  const op = opinion(s, id, me), myOp = opinion(s, me, id);
  const war = atWar(s, me, id);
  const rel = relGet(s, me, id);
  const gdp = seen(s, id, c.eco.gdp, 'gdp'), pop = seen(s, id, c.demo.total, 'pop'), army = seen(s, id, menUnderArms(s, id), 'army');
  const stab = seen(s, id, c.stability, 'stab');
  const claims = s.countries[me].ai.claims.filter((p) => s.provinces[p].o === id);
  const names = provinceNames();
  const propose = (kind: MessageKind) => {
    const ev = evaluate(s, { kind, from: me, to: id, terms: {} });
    const verdict = ev.score > 0 ? 'Советники считают, что предложение скорее примут.' : 'Советники считают, что предложение скорее отклонят.';
    store.act({ type: 'propose', kind, to: id });
    store.toast(verdict, 'info');
  };
  const allies = defensiveAllies(s, id).map((x) => s.countries[x]?.name).filter(Boolean);
  return (
    <div className="col">
      <div className="row"><Swatch color={c.color} /><span className="small muted">{c.faction ? 'Повстанческое движение' : `${GOV_NAMES[c.gov]} · ${REGIME_NAMES[c.regime]}`} · {c.ruler.title}</span></div>
      {!c.recognized && <div className="chip red">Ограниченное международное признание</div>}
      <div className="stats">
        <Stat label="ВВП" value={money(gdp.v)} sub={<CertaintyTag c={gdp.c} />} />
        <Stat label="Население" value={people(pop.v)} sub={<CertaintyTag c={pop.c} />} />
        <Stat label="Армия" value={men(army.v)} sub={<CertaintyTag c={army.c} />} />
        <Stat label="Стабильность" value={Math.round(stab.v)} sub={<CertaintyTag c={stab.c} />} />
        <Stat label="Их мнение о нас" value={Math.round(op)} tone={op > 25 ? 'pos' : op < -25 ? 'neg' : undefined} />
        <Stat label="Доверие к нам" value={Math.round(trust(s, id, me))} />
      </div>
      <Factors title="Почему у них такое мнение о нас" factors={opinionFactors(s, id, me)} format={(v) => signed(v, 0)} />
      <Factors title="Наше мнение о них" factors={opinionFactors(s, me, id)} format={(v) => signed(v, 0)} />
      <div className="card small">
        {c.ruler.name && <div>{c.ruler.title}: <b>{c.ruler.name}</b></div>}
        {c.overlord && s.countries[c.overlord.id] && <div>Зависимость: {OVERLORD_KIND[c.overlord.kind]} — {s.countries[c.overlord.id].name} (лояльность ≈ {Math.round(c.overlord.loyalty / 10) * 10})</div>}
        {!c.recognized && <div className="warn">Признано немногими государствами</div>}
        <div>Организации: {c.organizations.map((o) => s.organizations.find((x) => x.id === o)?.name).filter(Boolean).join(', ') || 'нет'}</div>
        <div>Союзники: {allies.slice(0, 8).join(', ') || 'нет'}{allies.length > 8 ? ` и ещё ${allies.length - 8}` : ''}</div>
        <div>Войны: {warsOf(s, id).map((w) => w.name).join('; ') || 'нет'}</div>
        <div>Посольство: {rel.embassy ? 'есть' : 'отношения разорваны'} · ядерное оружие: {c.nuclear ? 'есть' : 'нет'}</div>
        <div className="muted">Военная мощь: {(militaryStrength(s, id) / Math.max(1, militaryStrength(s, me))).toFixed(2)} от нашей · ВВП на душу ≈ {perCapita(gdpPerCapita(c))}</div>
      </div>
      {!war && (
        <div className="card col">
          <h3>Предложения</h3>
          <div className="row wrap">
            {!rel.embassy && <button className="btn sm" onClick={() => propose('embassy')}>Восстановить отношения</button>}
            <button className="btn sm" onClick={() => store.act({ type: 'improve', target: id })}>Переговоры и визит</button>
            {!treatyBetween(s, 'trade', me, id) && <button className="btn sm" onClick={() => propose('trade')}>Торговое соглашение</button>}
            {!treatyBetween(s, 'nap', me, id) && <button className="btn sm" onClick={() => propose('nap')}>Пакт о ненападении</button>}
            {!treatyBetween(s, 'alliance', me, id) && <button className="btn sm" onClick={() => propose('alliance')}>Оборонительный союз</button>}
            {!treatyBetween(s, 'access', me, id) && <button className="btn sm" onClick={() => propose('access')}>Право прохода</button>}
            <button className="btn sm" onClick={() => propose('guarantee')}>Гарантировать независимость</button>
          </div>
          <div className="row wrap">
            <label className="row small">Помощь, млрд $ <input type="number" min={0} step={0.5} value={aid} onChange={(e) => setAid(e.target.value)} style={{ width: 90 }} /></label>
            <button className="btn sm" onClick={() => store.act({ type: 'aid', to: id, amount: fromShown(Number(aid)), oneOff: true })}>Разово</button>
            <button className="btn sm" onClick={() => store.act({ type: 'aid', to: id, amount: fromShown(Number(aid)), oneOff: false, years: 5 })}>Ежегодно, 5 лет</button>
          </div>
          <h3 style={{ marginTop: 6 }}>Давление</h3>
          <div className="row wrap">
            <button className="btn sm" onClick={() => store.act({ type: 'sanction', target: id, on: !sanctions(s, me, id) })}>{sanctions(s, me, id) ? 'Снять санкции' : 'Ввести санкции'}</button>
            {rel.embassy && <button className="btn sm danger" onClick={() => { if (confirm('Разорвать дипломатические отношения?')) store.act({ type: 'sever', target: id }); }}>Разорвать отношения</button>}
            {claims.length > 0 && <button className="btn sm danger" onClick={() => { if (confirm(`Предъявить ультиматум: передать ${claims.length} пров. (${claims.slice(0, 3).map((p) => names[p]).join(', ')}…)? Отказ — война.`)) store.act({ type: 'ultimatum', to: id, provinces: claims }); }}>Ультиматум ({claims.length} пров.)</button>}
            <button className="btn sm danger" onClick={() => { if (confirm(`Объявить войну стране ${c.name}? Это вызовет осуждение мира, разрыв договоров и вступление их союзников.`)) store.act({ type: 'declare_war', target: id }); }}>Объявить войну</button>
          </div>
        </div>
      )}
      {war && (
        <div className="card">
          <p className="small">Идёт война. Мирные условия — в разделе «Армия».</p>
          <button className="btn sm" onClick={() => store.openPanel('military', true)}>Перейти к войнам</button>
        </div>
      )}
      <div className="small dim">Территория: {ownedProvs(s, id).length} пров. · {pct(c.eco.debt / Math.max(1e-6, c.eco.gdp), 0)} госдолга к ВВП · {myOp >= 0 ? 'мы относимся к ним нейтрально-положительно' : 'мы относимся к ним настороженно'}</div>
    </div>
  );
}
