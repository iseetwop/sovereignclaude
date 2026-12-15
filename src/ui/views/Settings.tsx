import { store, useStore, FONT_SCALES } from '../store';
import { setStep } from '../../core/turn';
import type { StepUnit } from '../../core/types';

const STEPS: [string, string][] = [['auto', 'По обстановке: мир — месяц, война — неделя'], ['1:day', 'День'], ['1:week', 'Неделя'], ['1:month', 'Месяц'], ['3:month', 'Квартал'], ['6:month', 'Полгода'], ['1:year', 'Год']];
const FONT_NAMES = ['Мелкий', 'Обычный', 'Крупный', 'Очень крупный'];

export function Settings() {
  const st = useStore();
  const s = st.s!;
  const d = s.player.delegation;
  const stepKey = s.clock.auto ? 'auto' : `${s.clock.step.n}:${s.clock.step.unit}`;
  return (
    <div className="col">
      <div className="card col">
        <h3>Ход</h3>
        <label className="col small">Шаг хода
          <select value={stepKey} onChange={(e) => {
            const v = e.target.value;
            if (v === 'auto') setStep(s, { auto: true });
            else { const [n, unit] = v.split(':'); setStep(s, { auto: false, n: Number(n), unit: unit as StepUnit }); }
            store.bump();
          }}>
            {STEPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <Toggle label="Останавливать ход на важных новостях (кроме срочных развилок, которые останавливают всегда)" v={s.settings.pauseOnImportant} on={(v) => { s.settings.pauseOnImportant = v; store.bump(); }} />
        <p className="tiny dim">Срочные развилки — ультиматумы, призывы союзников, мир, кассовый разрыв, тяжёлые события — останавливают ход всегда. Обычные ждут во «Входящих» до срока; по сроку действует вариант по умолчанию.</p>
      </div>
      <div className="card col">
        <h3>Поручения аппарату</h3>
        <p className="small muted">Поручение — ваше решение: аппарат действует по тем же правилам и оценкам, что и ИИ, и пишет об этом в сводке хода. Срочные развилки не поручаются.</p>
        <Toggle label="Отвечать на обычные дипломатические предложения" v={d.autoDiplomacy} on={(v) => store.act({ type: 'delegation', key: 'autoDiplomacy', value: v })} />
        <Toggle label="Решать обычные события" v={d.autoDecisions} on={(v) => store.act({ type: 'delegation', key: 'autoDecisions', value: v })} />
        <Toggle label="Покрывать дефицит займами на рынке" v={d.autoBorrow} on={(v) => store.act({ type: 'delegation', key: 'autoBorrow', value: v })} />
        <Toggle label="Вести налоги и бюджет" v={d.autoBudget} on={(v) => store.act({ type: 'delegation', key: 'autoBudget', value: v })} />
      </div>
      <div className="card col">
        <h3>Текст</h3>
        <div className="row wrap">
          {FONT_SCALES.map((f, i) => <button key={f} className="btn sm" aria-pressed={st.fontScale === f} onClick={() => store.setFontScale(f)}>{FONT_NAMES[i]}</button>)}
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, v, on }: { label: string; v: boolean; on: (v: boolean) => void }) {
  return (
    <label className="module-toggle">
      <input type="checkbox" checked={v} onChange={(e) => on(e.target.checked)} />
      <span className="small">{label}</span>
    </label>
  );
}
