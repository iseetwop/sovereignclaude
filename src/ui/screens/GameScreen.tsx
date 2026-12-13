import { useEffect, useState } from 'react';
import { store, useStore, type PanelId, type MapMode } from '../store';
import { MapCanvas } from '../map/MapCanvas';
import { Icon } from '../components/Icon';
import { formatDate } from '../../core/calendar';
import { money, pct } from '../../core/format';
import { MODE_NAMES } from '../map/colors';
import { Panel } from '../panels/Panel';
import { ProvinceCard } from '../panels/ProvinceCard';
import { ArmyBar } from '../panels/ArmyBar';
import { DecisionModal } from '../panels/DecisionModal';
import { Legend } from '../panels/Legend';
import { RUBRIC } from '../names';
import { moduleActive } from '../../core/modules';
import { warsOf } from '../../core/state';

interface NavItem { id: PanelId; label: string; icon: string; module?: string }
const NAV: NavItem[] = [
  { id: 'overview', label: 'Обзор', icon: 'overview' },
  { id: 'economy', label: 'Экономика', icon: 'economy' },
  { id: 'treasury', label: 'Казна', icon: 'treasury', module: 'treasury_credit' },
  { id: 'politics', label: 'Политика', icon: 'politics' },
  { id: 'population', label: 'Население', icon: 'population' },
  { id: 'laws', label: 'Законы', icon: 'laws' },
  { id: 'military', label: 'Армия', icon: 'military' },
  { id: 'diplomacy', label: 'Дипломатия', icon: 'diplomacy' },
  { id: 'tech', label: 'Наука', icon: 'tech' },
  { id: 'projects', label: 'Проекты', icon: 'projects' },
  { id: 'cities', label: 'Торговля', icon: 'cities', module: 'cities_trade' },
  { id: 'justice', label: 'Правосудие', icon: 'justice', module: 'laws_justice' },
  { id: 'world', label: 'Мир', icon: 'world' },
  { id: 'news', label: 'Новости', icon: 'news' },
  { id: 'journal', label: 'Журнал', icon: 'journal' },
  { id: 'console', label: 'Канцелярия', icon: 'console' },
  { id: 'saves', label: 'Меню', icon: 'saves' },
];
const MOBILE_NAV: NavItem[] = [
  { id: 'overview', label: 'Страна', icon: 'overview' },
  { id: 'military', label: 'Армия', icon: 'military' },
  { id: 'diplomacy', label: 'Дипломатия', icon: 'diplomacy' },
  { id: 'news', label: 'Новости', icon: 'news' },
  { id: 'console', label: 'Канцелярия', icon: 'console' },
];
const MODES: MapMode[] = ['political', 'relations', 'blocs', 'economy', 'population', 'unrest', 'infra', 'terrain'];

export function GameScreen() {
  const st = useStore();
  const s = st.s!;
  const me = s.countries[s.player.country];
  const [decisionHidden, setDecisionHidden] = useState(false);
  const pending = s.pending.filter((d) => d.country === s.player.country);
  const unreadNews = s.news.filter((n) => n.known <= s.clock.day && n.importance >= 2 && (n.scope === me.id || n.scope === null) && n.day > st.seenNewsDay).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return;
      if (e.code === 'Space') { e.preventDefault(); store.toggle(); }
      else if (e.key >= '1' && e.key <= '5') store.setSpeed(Number(e.key));
      else if (e.key === 'Escape') { if (store.targeting) { store.targeting = false; store.bump(); } else if (store.selArmy) { store.selArmy = null; store.bump(); } else if (store.selProv !== null) store.selectProvince(null); else if (store.panel) store.openPanel(null); }
      else if (e.key === 'Enter' && !store.s?.pending.length) store.stepOnce();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (pending.length) setDecisionHidden(false); }, [pending.length]);

  if (!me) return null;
  const nav = NAV.filter((n) => !n.module || moduleActive(s, n.module));
  const last = s.news.filter((n) => n.known <= s.clock.day && n.importance >= 1).slice(-1)[0];
  const atWarNow = warsOf(s, me.id).length > 0;

  return (
    <div className="game">
      <header className="topbar">
        <div className="who">
          <span className="swatch" style={{ background: me.color, width: 18, height: 18 }} aria-hidden="true" />
          <button className="btn ghost" style={{ padding: '0 4px' }} onClick={() => store.openPanel('overview')}><span className="name">{me.name}</span></button>
          {atWarNow && <span className="chip red">война</span>}
        </div>
        <div className="res">
          <Res label="Казна" value={money(me.eco.treasury)} tone={me.eco.treasury < me.eco.expense / 24 ? 'neg' : undefined} onClick={() => store.openPanel(moduleActive(s, 'treasury_credit') ? 'treasury' : 'economy')} />
          <Res label="Баланс" value={`${me.eco.revenue - me.eco.expense >= 0 ? '+' : '−'}${pct(Math.abs(me.eco.revenue - me.eco.expense) / me.eco.gdp, 1)} ВВП`} tone={me.eco.revenue < me.eco.expense ? 'neg' : 'pos'} onClick={() => store.openPanel('economy')} />
          <Res label="Рост" value={pct(me.eco.growth, 1)} tone={me.eco.growth < 0 ? 'neg' : undefined} onClick={() => store.openPanel('economy')} />
          <Res label="Стабильность" value={Math.round(me.stability)} tone={me.stability < 40 ? 'neg' : undefined} onClick={() => store.openPanel('politics')} />
          <Res label="Легитимность" value={Math.round(me.legitimacy)} cls="opt" onClick={() => store.openPanel('politics')} />
          <Res label="Инфляция" value={pct(me.eco.inflation, 1)} cls="opt" tone={me.eco.inflation > 0.1 ? 'neg' : undefined} onClick={() => store.openPanel('economy')} />
        </div>
        <div className="time">
          {pending.length > 0 && <button className="btn sm danger" onClick={() => setDecisionHidden(false)}>Решений: {pending.length}</button>}
          <span className="date" aria-live="polite">{formatDate(s.clock.day, s.clock.calendar)}</span>
          <button className="btn icon" aria-label={st.speed > 0 ? 'Пауза' : 'Пуск'} title="Пуск/пауза (пробел)" onClick={() => store.toggle()}><Icon name={st.speed > 0 ? 'pause' : 'play'} size={16} /></button>
          <button className="btn icon" aria-label="Сделать ход (на шаг кампании)" title={`Ход: ${s.clock.step.n} ${s.clock.step.unit === 'month' ? 'мес.' : s.clock.step.unit === 'week' ? 'нед.' : 'дн.'} (Enter)`} onClick={() => store.stepOnce()}><Icon name="step" size={16} /></button>
          <div className="speed" role="group" aria-label="Скорость времени">
            {[1, 2, 3, 4, 5].map((v) => <button key={v} aria-pressed={st.speed === v} aria-label={`Скорость ${v}`} onClick={() => store.setSpeed(v)}>{v}</button>)}
          </div>
        </div>
      </header>
      <nav className="nav" aria-label="Разделы">
        {nav.map((n) => (
          <button key={n.id} aria-current={st.panel === n.id ? 'page' : undefined} onClick={() => store.openPanel(n.id)}>
            <Icon name={n.icon} />{n.label}
            {n.id === 'news' && unreadNews > 0 && <span className="badge">{unreadNews}</span>}
          </button>
        ))}
      </nav>
      <main className="stage">
        <MapCanvas />
        <div className="mapmodes" role="group" aria-label="Режим карты">
          {MODES.map((m) => <button key={m} aria-pressed={st.mapMode === m} onClick={() => store.setMapMode(m)}>{MODE_NAMES[m]}</button>)}
        </div>
        <Legend />
        {st.selProv !== null && !st.selArmy && <ProvinceCard id={st.selProv} />}
        {st.selArmy && s.armies[st.selArmy] && <ArmyBar id={st.selArmy} />}
        {st.panel && <Panel id={st.panel} />}
        <div className="ticker" role="button" tabIndex={0} onClick={() => store.openPanel('news')} onKeyDown={(e) => { if (e.key === 'Enter') store.openPanel('news'); }}>
          <span className="tag">{st.stopNote ? '⏸' : '✦'}</span>
          <span className="item">{st.stopNote ? `${st.stopNote}. ` : ''}{last ? `${RUBRIC[last.rubric]}: ${last.title}` : 'Новостей пока нет'}</span>
        </div>
      </main>
      <nav className="bnav" aria-label="Разделы">
        {MOBILE_NAV.map((n) => (
          <button key={n.id} aria-current={st.panel === n.id ? 'page' : undefined} onClick={() => store.openPanel(n.id)}>
            <Icon name={n.icon} />{n.label}
            {n.id === 'news' && unreadNews > 0 && <span className="badge">{unreadNews}</span>}
          </button>
        ))}
      </nav>
      {pending.length > 0 && !decisionHidden && <DecisionModal d={pending[0]} onHide={() => setDecisionHidden(true)} />}
      <div className="toasts" aria-live="polite">
        {st.toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
    </div>
  );
}

function Res({ label, value, tone, onClick, cls }: { label: string; value: React.ReactNode; tone?: string; onClick?: () => void; cls?: string }) {
  return (
    <button className={`res-item btn ghost ${cls ?? ''}`} style={{ padding: '0 4px', alignItems: 'flex-start' }} onClick={onClick}>
      <span className="l">{label}</span>
      <span className={`v ${tone ?? ''}`}>{value}</span>
    </button>
  );
}
