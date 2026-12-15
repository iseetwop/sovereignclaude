import { useEffect, useRef, useState } from 'react';
import { store } from '../store';
import { listSaves, readSave, importSave, deleteSave, type SaveMeta } from '../saves';
import { ENGINE_VERSION } from '../../core/state';
import { allModules } from '../../core/modules';
import { eraList } from '../../core/content';
import type { LoadResult } from '../../core/save';

export function MainMenu() {
  const [saves, setSaves] = useState<SaveMeta[]>([]);
  const [view, setView] = useState<'main' | 'load' | 'about'>('main');
  const [msg, setMsg] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => listSaves().then(setSaves).catch(() => setSaves([]));
  useEffect(() => { refresh(); }, []);

  const apply = (r: LoadResult) => {
    if (r.state) { if (r.warnings.length) store.toast(r.warnings.join(' '), 'info'); store.load(r.state); }
    else setMsg(r.errors);
  };
  const latest = saves[0];

  return (
    <div className="screen-center">
      <div className="menu">
        <h1 className="logo">SOVEREIGN</h1>
        <p className="tagline">Глобальная стратегия. Эпохи: {eraList().map((e) => e.startYear).join(' и ')}.</p>
        {view === 'main' && (
          <div className="stack">
            {latest && <button className="btn primary" onClick={() => readSave(latest.id).then(apply)}>Продолжить — {latest.country}, {latest.date}</button>}
            <button className={`btn ${latest ? '' : 'primary'}`} onClick={() => store.setScreen('newgame')}>Новая кампания</button>
            <button className="btn" onClick={() => { setMsg([]); setView('load'); }}>Загрузить игру</button>
            <button className="btn" onClick={() => setView('about')}>Об игре и дополнениях</button>
          </div>
        )}
        {view === 'load' && (
          <div className="card" style={{ textAlign: 'left' }}>
            <div className="row between"><h3>Сохранения</h3><button className="btn sm" onClick={() => setView('main')}>Назад</button></div>
            {!saves.length && <p className="muted">Сохранений пока нет.</p>}
            {saves.map((sv) => (
              <div key={sv.id} className="row between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line-soft)' }}>
                <div className="grow">
                  <div>{sv.name} — <b>{sv.country}</b></div>
                  <div className="small dim">{sv.date} · сохранено {new Date(sv.saved).toLocaleString('ru-RU')} · {(sv.size / 1024 / 1024).toFixed(1)} МБ</div>
                </div>
                <button className="btn sm primary" onClick={() => readSave(sv.id).then(apply)}>Загрузить</button>
                <button className="btn sm danger" aria-label={`Удалить ${sv.name}`} onClick={() => { if (confirm('Удалить сохранение?')) deleteSave(sv.id).then(refresh); }}>✕</button>
              </div>
            ))}
            <div className="divider" />
            <button className="btn" onClick={() => fileRef.current?.click()}>Загрузить из файла…</button>
            <input ref={fileRef} type="file" accept=".json,application/json,text/plain,application/octet-stream" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importSave(f).then(apply); e.target.value = ''; }} />
            {msg.map((m, i) => <p key={i} className="neg small">{m}</p>)}
          </div>
        )}
        {view === 'about' && (
          <div className="card" style={{ textAlign: 'left' }}>
            <div className="row between"><h3>SOVEREIGN 2.0</h3><button className="btn sm" onClick={() => setView('main')}>Назад</button></div>
            <p className="muted">Вы — руководитель государства. Мир живёт сам: другие страны торгуют, воюют, заключают союзы и реагируют на ваши решения. Время останавливается, когда нужно ваше решение.</p>
            <p className="muted small">Нет искусственных «очков власти»: ваши ограничения — деньги, кадры аппарата, голоса в парламенте, терпение общества и время.</p>
            <h3 style={{ marginTop: 10 }}>Установленные дополнения</h3>
            {allModules().map((m) => (
              <div key={m.id} style={{ padding: '6px 0' }}>
                <b>{m.name}</b> <span className="chip">v{m.version}</span>
                <div className="small muted">{m.desc}</div>
              </div>
            ))}
            <p className="small dim" style={{ marginTop: 10 }}>Карта: Natural Earth (общественное достояние). Стартовые данные — оценки по открытым источникам: для 1936 г. — переписи 1930-х годов и база Мэддисона, для 2026 г. — сводки МВФ, ООН и IISS. В эпохе 1936 руководители названы историческими именами (их действия в кампании — симуляция), в эпохе 2026 — только должностями.</p>
          </div>
        )}
        <div className="menu-foot">Версия {ENGINE_VERSION}</div>
      </div>
    </div>
  );
}
