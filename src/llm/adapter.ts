/**
 * НЕОБЯЗАТЕЛЬНЫЙ помощник толкования распоряжений через языковую модель.
 * По умолчанию ВЫКЛЮЧЕН. Подключается только к серверу, который игрок указал сам
 * (OpenAI-совместимый API, например локальная модель). Ключи и платные сервисы игра не использует.
 * Модель лишь предлагает типизированные действия; ядро проверяет их по обычным правилам.
 */
import type { GameState } from '../core/types';
import type { Action } from '../core/actions';
import { living } from '../core/state';
import { POLICIES } from '../core/content';
import { TECHS, WORLD } from '../core/content';
import { fromShown } from '../core/format';

export interface LlmConfig { enabled: boolean; endpoint: string; model: string }
const KEY = 'sov2:llm';

export function getLlmConfig(): LlmConfig {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) return { enabled: false, endpoint: '', model: '', ...JSON.parse(raw) };
  } catch { /* по умолчанию */ }
  return { enabled: false, endpoint: '', model: '' };
}
export function setLlmConfig(c: LlmConfig) {
  localStorage.setItem(KEY, JSON.stringify(c));
}
export const llmAvailable = () => { const c = getLlmConfig(); return c.enabled && !!c.endpoint && !!c.model; };

const ALLOWED: Record<string, string[]> = {
  set_tax: ['kind', 'value'], set_budget: ['line', 'value'], set_printing: ['value'], borrow: ['amount'], repay: ['amount'],
  change_law: ['policy', 'option'], research: ['tech'], project: ['project', 'prov'], recruit: ['prov', 'men'], mobilization: ['level'],
  declare_war: ['target'], propose: ['kind', 'to'], sanction: ['target', 'on'], improve: ['target'], aid: ['to', 'amount', 'oneOff'],
};

function validate(a: any): Action | null {
  if (!a || typeof a.type !== 'string' || !ALLOWED[a.type]) return null;
  const out: any = { type: a.type };
  for (const k of ALLOWED[a.type]) out[k] = a[k];
  // Суммы приходят в денежной единице эпохи, ядро считает в расчётной
  if (typeof out.amount === 'number') out.amount = fromShown(out.amount);
  if (out.type === 'set_printing' && typeof out.value === 'number') out.value = fromShown(out.value);
  return out as Action;
}

export async function llmInterpret(s: GameState, text: string): Promise<Action[]> {
  const cfg = getLlmConfig();
  if (!llmAvailable()) return [];
  const countries = living(s).filter((c) => !c.faction).map((c) => `${c.id}=${c.name}`).join(', ');
  const laws = POLICIES.map((p) => `${p.id}: ${p.options.map((o) => `${o.id} (${o.name})`).join(' | ')}`).join('\n');
  const techs = TECHS.map((t) => `${t.id}=${t.name}`).join(', ');
  const system = `Ты переводишь распоряжения главы государства в JSON-массив действий игры. Отвечай ТОЛЬКО JSON без пояснений.
Допустимые действия: ${Object.entries(ALLOWED).map(([k, v]) => `${k}{${v.join(',')}}`).join('; ')}.
Налоги kind: direct|indirect|tariff, value — доля (0.2 = 20%). Бюджет line: admin|military|infra|education|health|social|research|court, value — доля ВВП.
Суммы — в млрд долларов ${WORLD.money.note}. propose.kind: alliance|nap|trade|access|guarantee|embassy.
Страны (код=название): ${countries}
Законы:\n${laws}
Технологии: ${techs}
Если распоряжение нельзя выразить этими действиями, верни [].`;
  const res = await fetch(`${cfg.endpoint.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: cfg.model, temperature: 0, messages: [{ role: 'system', content: system }, { role: 'user', content: `Наша страна: ${s.player.country}. Распоряжение: ${text}` }] }),
  });
  if (!res.ok) throw new Error(`сервер ответил ${res.status}`);
  const data = await res.json();
  const content: string = data?.choices?.[0]?.message?.content ?? '[]';
  const json = content.slice(content.indexOf('['), content.lastIndexOf(']') + 1);
  const arr = JSON.parse(json || '[]');
  return (Array.isArray(arr) ? arr : []).map(validate).filter((x): x is Action => !!x).slice(0, 5);
}
