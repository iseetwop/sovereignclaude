import { store, useStore } from '../store';
import { Slider, Bar, Stat } from '../components/widgets';
import { TECHS, TECH, STAGES } from '../../core/content';
import { canResearch, techCost, researchEfficiency, stageName } from '../../core/systems/development';
import { money, pct } from '../../core/format';

const FIELD: Record<string, string> = { digital: 'Цифровые', energy: 'Энергетика', bio: 'Биотехнологии', military: 'Военные', space: 'Космос', industry: 'Промышленность' };
const EFFECT_NAMES: Record<string, string> = { growth: 'рост ВВП', health: 'здоровье', military: 'качество армии', research: 'эффективность науки', collection: 'собираемость налогов', food: 'продовольствие', navy: 'флот', aging: 'смягчение старения' };

export function Tech() {
  const s = useStore().s!;
  const c = s.countries[s.player.country];
  const progs = c.tech.programs.filter((p) => p.status !== 'done');
  const funds = c.eco.budget.research * c.eco.gdp;
  return (
    <div className="col">
      <div className="stats">
        <Stat label="Научный бюджет" value={money(funds)} sub={`${pct(c.eco.budget.research, 2)} ВВП`} />
        <Stat label="Эффективность" value={researchEfficiency(c).toFixed(2)} sub="образованность, законы, аппарат" />
        <Stat label="Освоено" value={Object.values(c.tech.known).filter((v) => v >= 1).length} sub={`из ${TECHS.length}`} />
      </div>
      <div className="card"><Slider label="Наука, % ВВП" value={c.eco.budget.research} min={0} max={0.05} step={0.0005} format={(v) => pct(v, 2)} onCommit={(v) => store.act({ type: 'set_budget', line: 'research', value: v })} />
        <p className="tiny dim">Половина бюджета идёт на фундаментальную науку, половина делится между программами по выбранным долям. Программа проходит этапы: {STAGES.join(' → ')}.</p></div>
      {progs.length > 0 && <h3>Программы</h3>}
      {progs.map((p) => {
        const t = TECH[p.tech];
        return (
          <div className="card" key={p.id}>
            <div className="row between"><b>{t.name}</b><span className="chip">{p.status === 'paused' ? 'приостановлена' : stageName(p.progress)}</span></div>
            <Bar value={p.progress} />
            <div className="row between small" style={{ marginTop: 6 }}>
              <span className="muted">Готовность {pct(p.progress, 0)} · доля бюджета {pct(p.share, 0)}</span>
              <span className="row">
                <button className="btn sm" onClick={() => store.act({ type: 'research_share', id: p.id, share: p.share * 1.5 })}>Больше</button>
                <button className="btn sm" onClick={() => store.act({ type: 'research_share', id: p.id, share: p.share / 1.5 })}>Меньше</button>
                <button className="btn sm" onClick={() => store.act({ type: 'research_stop', id: p.id })}>{p.status === 'paused' ? 'Продолжить' : 'Пауза'}</button>
              </span>
            </div>
          </div>
        );
      })}
      <h3>Доступные направления</h3>
      {TECHS.filter((t) => (c.tech.known[t.id] ?? 0) < 1 && !c.tech.programs.some((p) => p.tech === t.id && p.status !== 'done')).map((t) => {
        const err = canResearch(c, t.id);
        return (
          <div className="card" key={t.id}>
            <div className="row between"><b>{t.name}</b><span className="chip">{FIELD[t.field]}</span></div>
            <div className="small muted">{t.desc}</div>
            <div className="tiny" style={{ marginTop: 4 }}>
              Стоимость ≈ {money(techCost(s, c, t.id))} · не быстрее {t.years} лет · {Object.entries(t.effects).map(([k, v]) => `${EFFECT_NAMES[k] ?? k} ${v! > 0 ? '+' : ''}${k === 'growth' ? pct(v!, 1) : (v! * 100).toFixed(0) + '%'}`).join(', ') || (t.special === 'nuclear' ? 'ядерный статус, санкции' : '')}
            </div>
            {err ? <div className="tiny warn">{err}</div> : <button className="btn sm primary" style={{ marginTop: 6 }} onClick={() => store.act({ type: 'research', tech: t.id })}>Начать программу</button>}
          </div>
        );
      })}
      <details className="factors"><summary>Освоенные технологии</summary>
        <div className="small">{TECHS.filter((t) => (c.tech.known[t.id] ?? 0) >= 1).map((t) => t.name).join(', ') || 'нет'}</div>
      </details>
    </div>
  );
}
