/**
 * Реестр подключаемых модулей (DLC). Модуль — отдельная папка src/modules/<id>, регистрируется
 * через registerModule. Ядро ничего не знает о конкретных модулях: оно вызывает крючки (hooks).
 * В сохранении хранится только версия и данные модуля: state.modules[id] = { version, data }.
 */
import type { Country, GameState } from './types';
import { ENGINE_VERSION } from './state';

export interface ActionResult { ok: boolean; message: string; orderId?: string }

export interface ModuleDef {
  id: string;
  name: string;
  version: string;
  desc: string;
  /** минимальная версия движка (мажорная должна совпадать) */
  engine: string;
  requires?: string[];
  conflicts?: string[];
  /** начальные данные модуля при создании кампании */
  init?: (s: GameState) => any;
  /** ежедневный и ежемесячный (на страну) расчёт */
  daily?: (s: GameState) => void;
  monthly?: (s: GameState, c: Country) => void;
  /** годовые потоки бюджета, которые добавляет модуль */
  annualFlows?: (s: GameState, c: Country) => { rev?: Record<string, number>; exp?: Record<string, number> } | null;
  /** дополнительные факторы роста и инфляции (объяснимые) */
  growthFactors?: (s: GameState, c: Country) => { label: string; value: number }[] | null;
  inflationFactors?: (s: GameState, c: Country) => { label: string; value: number }[] | null;
  /** миграция данных модуля из более старой версии */
  migrate?: (data: any, from: string) => any;
  /** действия модуля: имя → обработчик */
  actions?: Record<string, (s: GameState, args: Record<string, any>) => ActionResult>;
  /** проверка целостности данных при загрузке */
  validate?: (data: any) => string | null;
}

const registry = new Map<string, ModuleDef>();

export function registerModule(def: ModuleDef) {
  registry.set(def.id, def);
}
export const allModules = (): ModuleDef[] => [...registry.values()];
export const getModule = (id: string) => registry.get(id);
export const moduleActive = (s: GameState, id: string) => !!s.modules[id];

const major = (v: string) => Number(v.split('.')[0]);
const cmp = (a: string, b: string) => {
  const pa = a.split(/[.-]/).map((x) => parseInt(x, 10) || 0), pb = b.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
};

/** Проверка набора модулей перед запуском: зависимости, конфликты, версия движка. */
export function checkModuleSet(ids: string[]): string[] {
  const issues: string[] = [];
  for (const id of ids) {
    const m = registry.get(id);
    if (!m) { issues.push(`Модуль «${id}» не установлен.`); continue; }
    if (major(m.engine) !== major(ENGINE_VERSION) || cmp(ENGINE_VERSION, m.engine) < 0) issues.push(`Модуль «${m.name}» требует движок ${m.engine}, установлен ${ENGINE_VERSION}.`);
    for (const r of m.requires ?? []) if (!ids.includes(r)) issues.push(`Модуль «${m.name}» требует модуль «${registry.get(r)?.name ?? r}».`);
    for (const x of m.conflicts ?? []) if (ids.includes(x)) issues.push(`Модуль «${m.name}» несовместим с «${registry.get(x)?.name ?? x}».`);
  }
  return issues;
}

/** Проверка совместимости модулей сохранения с установленными; миграция данных модулей. */
export function checkSaveModules(s: GameState): { warnings: string[]; errors: string[] } {
  const warnings: string[] = [], errors: string[] = [];
  for (const [id, rec] of Object.entries(s.modules)) {
    const m = registry.get(id);
    if (!m) { errors.push(`Сохранение использует модуль «${id}» ${rec.version}, который не установлен.`); continue; }
    if (major(rec.version) !== major(m.version)) {
      if (m.migrate) { rec.data = m.migrate(rec.data, rec.version); warnings.push(`Данные модуля «${m.name}» перенесены с версии ${rec.version} на ${m.version}.`); rec.version = m.version; }
      else errors.push(`Модуль «${m.name}»: сохранение версии ${rec.version} несовместимо с установленной ${m.version}.`);
    } else if (cmp(rec.version, m.version) < 0) {
      if (m.migrate) rec.data = m.migrate(rec.data, rec.version);
      warnings.push(`Модуль «${m.name}» обновлён с ${rec.version} до ${m.version}.`);
      rec.version = m.version;
    } else if (cmp(rec.version, m.version) > 0) {
      warnings.push(`Сохранение создано более новой версией модуля «${m.name}» (${rec.version}); возможны расхождения.`);
    }
    const v = m.validate?.(rec.data);
    if (v) errors.push(`Модуль «${m.name}»: ${v}`);
  }
  return { warnings, errors };
}

export function initModules(s: GameState, ids: string[]) {
  for (const id of ids) {
    const m = registry.get(id);
    if (!m) continue;
    s.modules[id] = { version: m.version, data: m.init ? m.init(s) : {} };
  }
}

/** Вызвать крючок всех активных модулей. */
export function moduleHook(s: GameState, hook: 'annualFlows' | 'growthFactors' | 'inflationFactors', c: Country): any[] {
  const out: any[] = [];
  for (const id of Object.keys(s.modules)) {
    const m = registry.get(id);
    const f = m?.[hook] as ((s: GameState, c: Country) => any) | undefined;
    if (f) { const r = f(s, c); if (r) out.push(r); }
  }
  return out;
}
export function moduleDaily(s: GameState) {
  for (const id of Object.keys(s.modules)) registry.get(id)?.daily?.(s);
}
export function moduleMonthly(s: GameState, c: Country) {
  for (const id of Object.keys(s.modules)) registry.get(id)?.monthly?.(s, c);
}
export function moduleAction(s: GameState, name: string, args: Record<string, any>): ActionResult | null {
  for (const id of Object.keys(s.modules)) {
    const f = registry.get(id)?.actions?.[name];
    if (f) return f(s, args);
  }
  return null;
}
