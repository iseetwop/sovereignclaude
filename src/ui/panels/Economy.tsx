import { useState } from 'react';
import { store, useStore } from '../store';
import { Stat, Slider, Factors, LineChart, Tabs } from '../components/widgets';
import { money, pct, signedPct, fromShown } from '../../core/format';
import {
  BUDGET_LINES, BUDGET_NAMES, REV_NAMES, EXP_NAMES, annualFlows, growthFactors, rateFactors, inflationFactors, marketAccess, monthLabel, collectionRate,
} from '../../core/systems/economy';
import { TAX_NAMES } from '../../core/content';
import { formatMonth } from '../../core/calendar';
import { sum } from '../../core/state';

export function Economy() {
  const st = useStore();
  const s = st.s!;
  const c = s.countries[s.player.country];
  const e = c.eco;
  const [tab, setTab] = useState<'budget' | 'debt' | 'ledger' | 'analysis'>('budget');
  const fl = annualFlows(s, c);
  const rev = sum(Object.values(fl.rev)), exp = sum(Object.values(fl.exp));
  const acc = marketAccess(s, c);
  const [amount, setAmount] = useState('10');
  const stats = s.stats[c.id] ?? [];
  return (
    <div className="col">
      <div className="stats">
        <Stat label="ВВП" value={money(e.gdp)} sub={`рост ${signedPct(e.growth, 1)}`} />
        <Stat label="Доходы" value={money(rev)} sub={`${pct(rev / e.gdp, 1)} ВВП в год`} />
        <Stat label="Расходы" value={money(exp)} sub={`${pct(exp / e.gdp, 1)} ВВП в год`} />
        <Stat label="Баланс" value={money(rev - exp)} tone={rev < exp ? 'neg' : 'pos'} sub={`${signedPct((rev - exp) / e.gdp, 1)} ВВП`} />
        <Stat label="Инфляция" value={pct(e.inflation, 1)} tone={e.inflation > 0.1 ? 'neg' : undefined} />
        <Stat label="Безработица" value={pct(e.unemployment, 1)} tone={e.unemployment > 0.1 ? 'neg' : undefined} />
      </div>
      <Tabs tabs={[['budget', 'Налоги и бюджет'], ['debt', 'Долг и деньги'], ['ledger', 'Отчёт казны'], ['analysis', 'Анализ']]} value={tab} onChange={setTab} />
      {tab === 'budget' && (
        <>
          <div className="card col">
            <h3>Налоги</h3>
            <p className="small muted">Собираемость {pct(collectionRate(s, c), 0)}. Общество привыкло к прежним ставкам: резкое повышение вызовет недовольство, со временем ожидания подстраиваются.</p>
            {(['direct', 'indirect', 'tariff'] as const).map((k) => (
              <div key={k}>
                <Slider label={TAX_NAMES[k]} value={e.tax[k]} min={0} max={k === 'direct' ? 0.7 : k === 'indirect' ? 0.4 : 0.6} step={0.0025} format={(v) => pct(v, 2)} onCommit={(v) => store.act({ type: 'set_tax', kind: k, value: v })} />
                <div className="tiny dim">Привычная ставка: {pct(c.expect.tax[k], 2)} · даёт ≈ {money(fl.rev[k])} в год</div>
              </div>
            ))}
          </div>
          <div className="card col">
            <h3>Расходы по статьям, % ВВП</h3>
            {BUDGET_LINES.map((l) => (
              <div key={l}>
                <Slider label={BUDGET_NAMES[l]} value={e.budget[l]} min={0} max={l === 'military' ? 0.35 : 0.25} step={0.0005} format={(v) => `${pct(v, 2)} · ${money(v * e.gdp)}`} onCommit={(v) => store.act({ type: 'set_budget', line: l, value: v })} />
                <div className="tiny dim">Привычный уровень: {pct(c.expect.budget[l], 2)}{l === 'military' && c.mil.upkeep > 0 ? ` · армии требуется ${money(c.mil.upkeep)} в год` : ''}</div>
              </div>
            ))}
            <div className="small muted">Проценты по долгу: {money(fl.exp.interest)} в год · субсидии другим странам: {money(fl.exp.aid)} · проекты: {money(fl.exp.projects)}</div>
          </div>
        </>
      )}
      {tab === 'debt' && (
        <>
          <div className="stats">
            <Stat label="Госдолг" value={money(e.debt)} sub={`${pct(e.debt / e.gdp, 0)} ВВП`} />
            <Stat label="Средняя ставка" value={pct(e.avgRate, 2)} sub="по накопленному долгу" />
            <Stat label="Рыночная ставка" value={pct(e.marketRate, 2)} sub="для новых займов" />
            <Stat label="Эмиссия" value={money(e.printing)} sub="в месяц" tone={e.printing > 0 ? 'warn' : undefined} />
          </div>
          <div className="card col">
            <h3>Заимствования</h3>
            {!acc.ok && <p className="neg small">Рынок закрыт: {acc.reason}.</p>}
            <div className="row wrap">
              <label className="row small">Сумма, млрд $ <input type="number" min="0" step="1" value={amount} onChange={(ev) => setAmount(ev.target.value)} style={{ width: 110 }} /></label>
              <button className="btn" disabled={!acc.ok} onClick={() => store.act({ type: 'borrow', amount: fromShown(Number(amount)) })}>Разместить облигации</button>
              <button className="btn" onClick={() => store.act({ type: 'repay', amount: fromShown(Number(amount)) })}>Погасить долг</button>
            </div>
            <Slider label="Денежная эмиссия на нужды бюджета" value={e.printing} min={0} max={Math.max(0.1, e.gdp * 0.01)} step={Math.max(0.001, e.gdp * 0.0001)} format={(v) => `${money(v)} в месяц`} onCommit={(v) => store.act({ type: 'set_printing', value: v })} />
            {c.laws.cbank === 'independent' && <p className="tiny warn">Центробанк независим: эмиссия вопреки ему повышает премию за риск.</p>}
            {e.loans.length > 0 && (
              <table className="list">
                <thead><tr><th>Кредитор</th><th className="r">Остаток</th><th className="r">Ставка</th><th className="r">Срок</th></tr></thead>
                <tbody>{e.loans.map((l) => <tr key={l.id}><td>{l.lender}</td><td className="r">{money(l.principal)}</td><td className="r">{pct(l.rate, 2)}</td><td className="r">{formatMonth(l.maturity, 'gregorian')}</td></tr>)}</tbody>
              </table>
            )}
          </div>
          <Factors title="Из чего складывается рыночная ставка" factors={rateFactors(s, c)} format={(v) => signedPct(v, 2)} open />
          <div className="card"><h3>Госдолг</h3><LineChart points={stats.map((p) => ({ x: p.d, y: p.debt }))} format={money} color="#d0614f" labels={(d) => formatMonth(d, 'gregorian')} /></div>
        </>
      )}
      {tab === 'ledger' && <Ledger />}
      {tab === 'analysis' && (
        <div className="col">
          <Factors title="Рост экономики" factors={growthFactors(s, c)} format={(v) => signedPct(v, 2)} open />
          <Factors title="Инфляция" factors={inflationFactors(s, c)} format={(v) => signedPct(v, 1)} open />
          <div className="card"><h3>Казна</h3><LineChart points={stats.map((p) => ({ x: p.d, y: p.tre }))} format={money} labels={(d) => formatMonth(d, 'gregorian')} /></div>
          <div className="card small muted">
            Открытость экономики: {pct(e.openness, 0)} ВВП · валютные резервы ЦБ: {money(e.reserves)}{c.flags.frozenReserves ? ` (заморожено ${money(c.flags.frozenReserves)})` : ''} · индекс цен: {e.priceIndex.toFixed(2)}
          </div>
        </div>
      )}
    </div>
  );
}

function Ledger() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  const led = c.eco.ledger;
  const [i, setI] = useState(led.length - 1);
  const m = led[Math.max(0, Math.min(led.length - 1, i))];
  if (!m) return <p className="muted small">Первый месячный отчёт появится после расчёта месяца (1-го числа).</p>;
  const rev = sum(Object.values(m.revenue)), exp = sum(Object.values(m.expense));
  const check = m.start + rev - exp + m.financing - m.principalRepaid;
  return (
    <div className="card">
      <div className="row between">
        <button className="btn sm" disabled={i <= 0} onClick={() => setI(i - 1)}>←</button>
        <h3>{monthLabel(s, m.key)}</h3>
        <button className="btn sm" disabled={i >= led.length - 1} onClick={() => setI(i + 1)}>→</button>
      </div>
      <div className="kv small" style={{ marginTop: 6 }}>
        <span>Казна на начало</span><span>{money(m.start)}</span>
        {Object.entries(m.revenue).filter(([, v]) => Math.abs(v) > 1e-6).map(([k, v]) => [<span key={k + 'l'}>+ {REV_NAMES[k] ?? k}</span>, <span key={k + 'v'} className="pos">{money(v)}</span>])}
        {Object.entries(m.expense).filter(([, v]) => Math.abs(v) > 1e-6).map(([k, v]) => [<span key={k + 'l'}>− {EXP_NAMES[k] ?? k}</span>, <span key={k + 'v'} className="neg">{money(v)}</span>])}
        <span>+ Заимствования</span><span>{money(m.financing)}</span>
        <span>− Погашение основного долга</span><span>{money(m.principalRepaid)}</span>
        <span><b>Казна на конец</b></span><span><b>{money(m.end)}</b></span>
      </div>
      <p className="tiny dim" style={{ marginTop: 6 }}>Проверка баланса: начало + доходы − расходы + заимствования − погашение = {money(check)} {Math.abs(check - m.end) < 1e-3 ? '✓' : '✗'}</p>
    </div>
  );
}
