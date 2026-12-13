import { useEffect, useRef, useState } from 'react';
import { store, useStore } from '../store';
import { saveGame, listSaves, readSave, deleteSave, exportSave, importSave, type SaveMeta } from '../saves';
import type { LoadResult } from '../../core/save';
import { stepLabel } from '../../core/calendar';
import type { StepUnit } from '../../core/types';
import { MODE_NAMES } from '../../core/state';
import { getLlmConfig, setLlmConfig } from '../../llm/adapter';

export function SavesPanel() {
  const st = useStore();
  const s = st.s!;
  const [saves, setSaves] = useState<SaveMeta[]>([]);
  const [name, setName] = useState('');
  const [errs, setErrs] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => listSaves().then(setSaves).catch(() => setSaves([]));
  useEffect(() => { refresh(); }, []);
  const apply = (r: LoadResult) => { if (r.state) { store.load(r.state); if (r.warnings.length) store.toast(r.warnings.join(' ')); } else setErrs(r.errors); };
  const llm = getLlmConfig();
  const [llmUrl, setLlmUrl] = useState(llm.endpoint);
  const [llmModel, setLlmModel] = useState(llm.model);
  return (
    <div className="col">
      <div className="card col">
        <h3>Сохранить</h3>
        <div className="row"><input type="text" className="grow" placeholder="Название" value={name} onChange={(e) => setName(e.target.value)} aria-label="Название сохранения" />
          <button className="btn primary" onClick={() => saveGame(s, name).then(() => { store.toast('Игра сохранена', 'ok'); setName(''); refresh(); }).catch(() => store.toast('Не удалось сохранить', 'err'))}>Сохранить</button></div>
        <div className="row wrap">
          <button className="btn" onClick={() => exportSave(s).catch((e) => store.toast(`Не удалось экспортировать: ${String(e?.message ?? e)}`, 'err'))}>Экспорт в файл</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Импорт из файла</button>
          <input ref={fileRef} type="file" accept=".json,application/json,text/plain,application/octet-stream" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importSave(f).then(apply); e.target.value = ''; }} />
        </div>
        {errs.map((x, i) => <p key={i} className="neg small">{x}</p>)}
      </div>
      <div className="card">
        <h3>Сохранения</h3>
        {saves.map((sv) => (
          <div key={sv.id} className="row between" style={{ padding: '5px 0', borderBottom: '1px solid var(--line-soft)' }}>
            <div className="grow small"><b>{sv.name}</b> — {sv.country}, {sv.date}<div className="tiny dim">{new Date(sv.saved).toLocaleString('ru-RU')}</div></div>
            <button className="btn sm" onClick={() => { if (confirm('Загрузить? Несохранённый прогресс будет потерян.')) readSave(sv.id).then(apply); }}>Загрузить</button>
            <button className="btn sm danger" aria-label="Удалить" onClick={() => deleteSave(sv.id).then(refresh)}>✕</button>
          </div>
        ))}
        {!saves.length && <p className="small muted">Сохранений нет.</p>}
      </div>
      <div className="card col">
        <h3>Время</h3>
        <label className="row small">Шаг кнопки «Ход»
          <select value={`${s.clock.step.n}:${s.clock.step.unit}`} onChange={(e) => { const [n, u] = e.target.value.split(':'); s.clock.step = { n: Number(n), unit: u as StepUnit }; store.bump(); }}>
            {['1:day', '1:week', '2:week', '1:month', '3:month', '6:month', '1:year'].map((v) => { const [n, u] = v.split(':'); return <option key={v} value={v}>{stepLabel(Number(n), u as StepUnit)}</option>; })}
          </select>
        </label>
        <label className="module-toggle"><input type="checkbox" checked={s.settings.pauseOnDecisions} onChange={(e) => { s.settings.pauseOnDecisions = e.target.checked; store.bump(); }} /><span className="small">Останавливать время, когда нужно решение</span></label>
        <label className="module-toggle"><input type="checkbox" checked={s.settings.pauseOnImportant} onChange={(e) => { s.settings.pauseOnImportant = e.target.checked; store.bump(); }} /><span className="small">Останавливать время на важных событиях</span></label>
        <div className="tiny dim">Режим кампании: {MODE_NAMES[s.campaign.mode]}. Дополнения: {Object.keys(s.modules).join(', ') || 'нет'}.</div>
      </div>
      <details className="card">
        <summary className="small">Необязательный ИИ-помощник для распоряжений (по умолчанию выключен)</summary>
        <p className="tiny muted">Работает только с указанным вами сервером, совместимым с OpenAI API (например, локальная модель). Помощник лишь предлагает типизированные действия; игра проверяет их по своим правилам. Платные сервисы автоматически не подключаются.</p>
        <label className="module-toggle"><input type="checkbox" checked={llm.enabled} onChange={(e) => { setLlmConfig({ ...llm, enabled: e.target.checked, endpoint: llmUrl, model: llmModel }); store.bump(); }} /><span className="small">Включить</span></label>
        <input type="text" value={llmUrl} onChange={(e) => setLlmUrl(e.target.value)} placeholder="http://localhost:11434/v1" aria-label="Адрес сервера" style={{ width: '100%' }} />
        <input type="text" value={llmModel} onChange={(e) => setLlmModel(e.target.value)} placeholder="Название модели" aria-label="Модель" style={{ width: '100%', marginTop: 6 }} />
        <button className="btn sm" style={{ marginTop: 6 }} onClick={() => { setLlmConfig({ ...llm, endpoint: llmUrl, model: llmModel }); store.toast('Настройки помощника сохранены', 'ok'); }}>Сохранить настройки</button>
      </details>
      <button className="btn danger" onClick={() => { if (confirm('Выйти в главное меню? Несохранённый прогресс будет потерян (автосохранение делается каждые 3 месяца игрового времени).')) store.quit(); }}>Выйти в главное меню</button>
    </div>
  );
}
