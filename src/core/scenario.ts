/**
 * Начало кампании: ядро не знает, как устроен мир конкретной эпохи — оно делает эпоху активной
 * и просит её пакет построить стартовое состояние (AGENTS.md, решение 7).
 */
import type { CountryId, GameState, Mode } from './types';
import { useEra, activeEra, type GeoDef } from './content';

export interface NewGameOptions {
  country: CountryId;
  mode: Mode;
  seed?: number;
  modules: string[];
  /** идентификатор эпохи; по умолчанию — эпоха, отмеченная при регистрации */
  era?: string;
}

export function newGame(opts: NewGameOptions): GameState {
  const era = useEra(opts.era);
  const s = era.newGame(opts);
  s.meta.era = { id: era.id, version: era.version };
  return s;
}

/** Государства, доступные игроку в активной эпохе. */
export function playableCountries(): GeoDef[] {
  return activeEra().playable();
}
