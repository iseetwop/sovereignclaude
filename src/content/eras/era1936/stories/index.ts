/** Сюжеты эпохи 1936: одиночные события, общие цепочки и исторический каркас. */
import type { StoryDef } from '../../types';
import { EVENTS_1936 } from './events';
import { CHAINS_1936 } from './chains';
import { POLITICS_1936 } from './politics';
import { FOREIGN_1936 } from './foreign';
import { EAST_1936 } from './east';
import { POWERS_1936 } from './powers';
import { PRESS, TITLES } from './press';

export const STORIES: StoryDef[] = [...EVENTS_1936, ...CHAINS_1936, ...POLITICS_1936, ...FOREIGN_1936, ...EAST_1936, ...POWERS_1936];
export { PRESS, TITLES };
