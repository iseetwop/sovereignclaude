/**
 * Сохранения: формат SOVEREIGN, версия SAVE_VERSION. Состояние уже является чистым JSON.
 * Загрузка проверяет формат и целостность, применяет миграции версий и проверяет модули.
 * Распознаётся и сохранение текстовой версии 1.x — с понятным объяснением, что из него переносится.
 */
import type { GameState } from './types';
import { SAVE_VERSION, ENGINE_VERSION } from './state';
import { checkSaveModules } from './modules';
import { getWorld } from './map/world';
import { eraInstalled, useEra } from './content';

export function serialize(s: GameState): string {
  return JSON.stringify(s);
}

export interface LoadResult { state: GameState | null; warnings: string[]; errors: string[] }

/** Миграции: ключ — исходная версия; функция поднимает на одну версию. */
const MIGRATIONS: Record<number, (raw: any) => any> = {
  // v1 — формат текстовой игры: перенос невозможен без потерь (см. loadSave)
  // v2 → v3 (2.0.0-alpha.2): ход вместо непрерывного времени, пакеты эпох, сводки ходов, поручение ответов.
  2: (raw) => {
    raw.meta.era ??= { id: 'modern2026', version: '1' };
    raw.clock.auto ??= true;
    raw.turns ??= [];
    raw.player.delegation.autoDiplomacy ??= false;
    // Раньше важные новости останавливали непрерывное время; при ходах они попадают в сводку.
    raw.settings.pauseOnImportant = false;
    return raw;
  },
  // v3 → v4 (2.0.0-alpha.3): колонии — отдельный тип владения (не входят в ВВП и население метрополии).
  // В эпохе 2026 несамостоятельные территории остаются частью экономики владельца, как и раньше.
  3: (raw) => {
    if ((raw.meta?.era?.id ?? 'modern2026') === 'modern2026') for (const p of raw.provinces ?? []) p.colony = false;
    return raw;
  },
  // v4 → v5 (2.0.0-alpha.4): сюжеты — цепочки событий с памятью (решение 15).
  4: (raw) => {
    raw.stories ??= { active: [], mem: {}, last: {}, later: [], done: [], docs: [], seq: 0 };
    return raw;
  },
};

export function loadSave(text: string): LoadResult {
  const warnings: string[] = [], errors: string[] = [];
  let raw: any;
  try { raw = JSON.parse(text); } catch { return { state: null, warnings, errors: ['Файл не является корректным JSON.'] }; }
  if (!raw || raw.format !== 'SOVEREIGN') return { state: null, warnings, errors: ['Это не сохранение SOVEREIGN (нет поля format: "SOVEREIGN").'] };
  let v = Number(raw.v);
  if (!Number.isFinite(v)) return { state: null, warnings, errors: ['В сохранении нет номера версии.'] };
  if (v < 2) {
    return {
      state: null, warnings,
      errors: [
        'Это сохранение текстовой версии SOVEREIGN 1.x. Его данные описаны свободным текстом и не имеют карты провинций, поэтому перенести их в графическую версию автоматически нельзя.',
        `Из него можно вручную взять: дату (${raw.clock?.date ?? '—'}), государство (${raw.player?.state ?? raw.player?.country ?? raw.player ?? '—'}) и режим (${raw.campaign?.mode ?? '—'}) и начать новую кампанию.`,
      ],
    };
  }
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) return { state: null, warnings, errors: [`Нет миграции с версии ${v}.`] };
    raw = m(raw);
    v++;
    warnings.push(`Сохранение обновлено до версии ${v}.`);
  }
  if (v > SAVE_VERSION) errors.push(`Сохранение создано более новой версией игры (формат ${v}, поддерживается ${SAVE_VERSION}).`);
  raw.v = v;
  const s = raw as GameState;
  // Эпоха: пакет должен быть установлен; он становится активным до проверок, зависящих от справочников.
  const eraId = s.meta?.era?.id;
  if (!eraId || !eraInstalled(eraId)) return { state: null, warnings, errors: [`Сохранение сделано для эпохи «${eraId ?? 'неизвестной'}», она не установлена.`] };
  const era = useEra(eraId);
  if (s.meta.era.version !== era.version) warnings.push(`Данные эпохи «${era.title}» обновились (было ${s.meta.era.version}, стало ${era.version}).`);
  // Целостность
  const need = ['meta', 'clock', 'countries', 'provinces', 'armies', 'wars', 'treaties', 'rng', 'player'];
  for (const k of need) if (!(k in s)) errors.push(`Повреждено сохранение: нет раздела «${k}».`);
  if (errors.length) return { state: null, warnings, errors };
  try {
    const w = getWorld();
    if (s.provinces.length !== w.provinces.length) errors.push(`Сохранение сделано для другой карты (${s.provinces.length} провинций, установлено ${w.provinces.length}).`);
  } catch { /* карта ещё не загружена — проверка пропущена */ }
  if (!s.countries[s.player.country]) errors.push('В сохранении нет государства игрока.');
  if (s.meta.engine !== ENGINE_VERSION) warnings.push(`Сохранение сделано версией ${s.meta.engine}, запущена ${ENGINE_VERSION}.`);
  const mod = checkSaveModules(s);
  warnings.push(...mod.warnings);
  errors.push(...mod.errors);
  return { state: errors.length ? null : s, warnings, errors };
}

/** Краткое описание сохранения для списка. */
export function saveSummary(s: GameState) {
  const c = s.countries[s.player.country];
  return { country: c?.name ?? s.player.country, day: s.clock.day, mode: s.campaign.mode, rev: s.campaign.rev, modules: Object.keys(s.modules) };
}
