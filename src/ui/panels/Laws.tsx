import { useState } from 'react';
import { store, useStore } from '../store';
import { POLICIES, type Policy } from '../../core/content';
import { voteOnLaw, GROUP_NAME } from '../../core/systems/politics';
import { moduleActive } from '../../core/modules';
import { BILL_STAGES, type LJData } from '../../modules/laws_justice';
import { formatDate } from '../../core/calendar';
import { pct } from '../../core/format';
import { Bar } from '../components/widgets';
import { colonyProvs } from '../../core/state';

const CATS: [Policy['category'], string][] = [['state', 'Государственное устройство'], ['rights', 'Права и свободы'], ['economy', 'Экономика'], ['social', 'Социальная политика'], ['security', 'Безопасность']];
const DECREE_FORMS = ['pres', 'absmon', 'junta', 'theocracy', 'onepart'];

export function Laws() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  const [open, setOpen] = useState<string | null>(null);
  const dlc = moduleActive(s, 'laws_justice');
  const lj = dlc ? (s.modules.laws_justice.data as LJData) : null;
  const active = lj?.bills.filter((b) => b.status === 'active') ?? [];
  const hasColonies = colonyProvs(s, c.id).length > 0;
  const visible = POLICIES.filter((p) => (!p.module || moduleActive(s, p.module)) && (!p.colonial || hasColonies || c.laws[p.id] !== undefined));
  return (
    <div className="col">
      <p className="small muted">
        {c.legislature ? `Законы принимает ${c.legislature.name}: нужно больше половины из ${c.legislature.total} мест (конституционные — две трети). Прогноз голосования показан для каждого варианта.` : 'Законодательного органа нет — законы вводятся указом.'}
        {' '}После принятия закон внедряется постепенно и нагружает аппарат.
      </p>
      {active.length > 0 && (
        <div className="card">
          <h3>Законопроекты на рассмотрении</h3>
          {active.map((b) => {
            const pol = POLICIES.find((p) => p.id === b.policy)!;
            const opt = pol.options.find((o) => o.id === b.option)!;
            return (
              <div key={b.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--line-soft)' }}>
                <div className="row between"><b>{opt.name}</b><button className="btn sm danger" onClick={() => store.act({ type: 'module', name: 'bill_withdraw', args: { id: b.id } })}>Отозвать</button></div>
                <div className="tiny muted">{pol.name} · стадия «{BILL_STAGES[b.stage]}» до {formatDate(b.stageEnd, 'gregorian')}</div>
                <div className="row" style={{ gap: 3, marginTop: 4 }}>{BILL_STAGES.slice(0, 5).map((st, i) => <span key={st} className={`chip ${i < b.stage ? 'green' : i === b.stage ? 'gold' : ''}`}>{st}</span>)}</div>
                {b.votes.map((v, i) => <div key={i} className="tiny">{BILL_STAGES[v.stage]}: за {v.yes}, против {v.no}, возд. {v.abstain} (нужно {v.needed})</div>)}
              </div>
            );
          })}
          <p className="tiny dim">Поддержку фракции можно повысить, договорившись с ней (раздел «Политика» — одобрение групп; кнопки ниже у прогноза голосования).</p>
        </div>
      )}
      {CATS.map(([cat, name]) => (
        <div key={cat}>
          <h3 style={{ margin: '8px 0 4px' }}>{name}</h3>
          {visible.filter((p) => p.category === cat).map((p) => {
            const cur = p.options.find((o) => o.id === c.laws[p.id]);
            const impl = c.lawImpl[p.id] ?? 1;
            return (
              <div className="card" key={p.id}>
                <button className="row between" style={{ width: '100%', background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                  <span><span className="muted small">{p.name}{p.constitutional ? ' · конституционный' : ''}</span><br /><b>{cur?.name ?? '—'}</b></span>
                  <span className="small gold">{open === p.id ? 'Свернуть' : 'Изменить'}</span>
                </button>
                {impl < 1 && <div style={{ marginTop: 6 }}><div className="tiny muted">Внедрение: {pct(impl, 0)}</div><Bar value={impl} /></div>}
                {open === p.id && (
                  <div className="col" style={{ marginTop: 8 }}>
                    {p.options.filter((o) => o.id !== c.laws[p.id]).map((o) => {
                      const v = voteOnLaw(c, p.id, o.id);
                      const stances = Object.entries(o.stances).filter(([, x]) => x !== 0);
                      const decree = dlc && DECREE_FORMS.includes(c.laws.constitution) && !(p.constitutional && c.laws.constitution === 'pres');
                      return (
                        <div key={o.id} style={{ borderTop: '1px solid var(--line-soft)', paddingTop: 8 }}>
                          <b>{o.name}</b>
                          <div className="small muted">{o.desc}</div>
                          {o.requires && <div className="tiny warn">Требует финансирования: не менее {pct(o.requires.min, 1)} ВВП на статью «{o.requires.line}».</div>}
                          {stances.length > 0 && <div className="tiny" style={{ marginTop: 3 }}>{stances.map(([g, x]) => <span key={g} className={`chip ${(x ?? 0) > 0 ? 'green' : 'red'}`} style={{ marginRight: 3 }}>{GROUP_NAME(g)} {(x ?? 0) > 0 ? '+' : ''}{x}</span>)}</div>}
                          {v && (
                            <div className="tiny" style={{ marginTop: 4 }}>
                              Прогноз: <b className={v.passed ? 'pos' : 'neg'}>за {v.yes}</b>, против {v.no}, возд. {v.abstain} из {v.total}; нужно {v.needed} — {v.passed ? 'пройдёт' : 'не пройдёт'}
                              {!v.passed && dlc && (
                                <div className="row wrap" style={{ marginTop: 4 }}>
                                  {v.blocs.filter((b) => b.no > 0).slice(0, 3).map((b) => (
                                    <button key={b.group} className="btn sm" onClick={() => store.act({ type: 'module', name: 'bill_lobby', args: { group: b.group } })}>Договориться: {GROUP_NAME(b.group)}</button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          <div className="row wrap" style={{ marginTop: 6 }}>
                            <button className="btn sm primary" onClick={() => store.act({ type: 'change_law', policy: p.id, option: o.id })}>{c.legislature ? (dlc ? 'Внести законопроект' : 'Поставить на голосование') : 'Ввести указом'}</button>
                            {decree && c.legislature && <button className="btn sm" onClick={() => { if (confirm('Указ в обход парламента снизит легитимность. Продолжить?')) store.act({ type: 'module', name: 'decree', args: { policy: p.id, option: o.id } }); }}>Указом</button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
