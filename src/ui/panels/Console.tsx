import { useRef, useState } from 'react';
import { store, useStore, type PanelId } from '../store';
import { parseOrder, HELP_TEXT } from '../../core/parser';
import { saveGame } from '../saves';
import { llmAvailable, llmInterpret } from '../../llm/adapter';

interface Line { q: string; a: string }

export function Console() {
  const st = useStore();
  const [text, setText] = useState('');
  const [log, setLog] = useState<Line[]>([{ q: '', a: 'Канцелярия принимает распоряжения обычным языком. Наберите /help для примеров.' }]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const submit = async () => {
    const t = text.trim();
    if (!t || !st.s) return;
    setText('');
    const r = parseOrder(st.s, t);
    let answer = '';
    if (r.command) {
      if (r.command.kind === 'help') answer = HELP_TEXT;
      else if (r.command.kind === 'save') { await saveGame(st.s, 'Сохранение'); answer = 'Игра сохранена.'; }
      else if (r.command.kind === 'step') { store.stepOnce(); answer = 'Ход сделан.'; }
      else if (r.command.kind === 'panel') { store.openPanel(r.command.panel as PanelId, true); answer = 'Открываю раздел.'; }
    } else {
      let actions = r.actions;
      if (actions.length === 1 && actions[0].type === 'intent' && llmAvailable()) {
        setBusy(true);
        try {
          const proposed = await llmInterpret(st.s, t);
          if (proposed.length) { actions = proposed; answer = 'Помощник предложил толкование. '; }
        } catch (e) { answer = `Помощник недоступен: ${String((e as Error).message ?? e)}. `; }
        setBusy(false);
      }
      for (const a of actions) {
        const res = store.act(a, t);
        answer += res.message + ' ';
      }
      if (r.notes.length) answer += r.notes.join(' ');
    }
    setLog((l) => [...l.slice(-60), { q: t, a: answer.trim() }]);
    setTimeout(() => inputRef.current?.focus(), 0);
  };
  return (
    <div className="col">
      <div className="console-log">
        {log.map((l, i) => (
          <div key={i}>
            {l.q && <div className="q">› {l.q}</div>}
            <div className="a">{l.a}</div>
          </div>
        ))}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input ref={inputRef} type="text" className="grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="Например: повысить НДС до 22%" aria-label="Распоряжение" disabled={busy} />
        <button className="btn primary" type="submit" disabled={busy}>Отдать</button>
      </form>
      <p className="tiny dim">Распоряжение превращается в обычное действие игры с теми же проверками и последствиями. Нераспознанное записывается в журнал как «намерение» и мир не меняет.{llmAvailable() ? ' Подключён необязательный ИИ-помощник для толкования сложных фраз.' : ''}</p>
    </div>
  );
}
