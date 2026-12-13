/**
 * Местность провинций: определяется по координатам опорной точки и набору условных зон.
 * Это ОЦЕНКА крупного масштаба (горные системы, пустыни, леса), а не рельеф каждой точки.
 */
export type Terrain = 'plains' | 'forest' | 'hills' | 'mountains' | 'desert' | 'steppe' | 'jungle' | 'tundra' | 'arctic';

export const TERRAIN_NAME: Record<Terrain, string> = {
  plains: 'Равнины', forest: 'Леса', hills: 'Холмы', mountains: 'Горы', desert: 'Пустыня',
  steppe: 'Степь', jungle: 'Тропический лес', tundra: 'Тундра', arctic: 'Ледники',
};

/** Пригодность для расселения (относительный вес сельского населения). */
export const HABITABILITY: Record<Terrain, number> = {
  plains: 1, hills: 0.7, forest: 0.45, steppe: 0.4, mountains: 0.28, jungle: 0.35, desert: 0.04, tundra: 0.025, arctic: 0.003,
};
/** Стоимость движения (множитель времени марша). */
export const MOVE_COST: Record<Terrain, number> = {
  plains: 1, steppe: 1, forest: 1.3, hills: 1.3, jungle: 1.7, desert: 1.5, mountains: 1.9, tundra: 1.6, arctic: 2.4,
};
/** Бонус обороны (доля к силе обороняющегося). */
export const DEFENSE_BONUS: Record<Terrain, number> = {
  plains: 0, steppe: 0, desert: 0.05, forest: 0.15, hills: 0.2, jungle: 0.25, tundra: 0.1, mountains: 0.45, arctic: 0.2,
};
/** Ёмкость местного снабжения войск. */
export const SUPPLY_FACTOR: Record<Terrain, number> = {
  plains: 1, steppe: 0.7, forest: 0.6, hills: 0.7, mountains: 0.4, jungle: 0.4, desert: 0.2, tundra: 0.2, arctic: 0.08,
};

type Box = [number, number, number, number]; // lon1, lat1, lon2, lat2
const MOUNTAINS: Box[] = [
  [5.5, 44.2, 16, 47.8], [-1.8, 42.2, 2.8, 43.1], [39, 42, 48.5, 43.8], [75, 27.5, 97, 36.5], [67, 36, 81, 43.5],
  [64, 33.5, 73.5, 37], [46, 28.5, 54, 35.5], [40, 37.5, 44.5, 40.5], [-76, -45, -69, -18], [-72, -18, -66, -14],
  [-79, -14, -73.5, -3], [-79.5, -3, -74, 8], [-123, 36, -105, 49], [-128, 49, -114, 60], [-150, 60, -136, 64],
  [36.5, 6.5, 40.5, 14.5], [84, 49, 100, 53], [92, 27, 104, 34], [6, 61, 13, 66.5], [86, 42, 95, 45],
  [-108, 18.5, -100, 27], [-118, 36, -116, 39], [69, 37, 75, 40], [79, 29, 82, 31.5], [12.5, 41.5, 14.5, 43],
];
const HILLS: Box[] = [
  [18, 45.5, 27, 49.5], [-85, 34, -75, 42], [-10, 29, 8, 36], [56, 50, 61, 66], [19, 41, 25, 44.5],
  [15, 42, 20, 45], [27, 36.5, 40, 41], [126, 33, 142, 41.5], [124.5, 34, 129.5, 39], [145, -38, 152, -25],
  [8, 44, 13, 47.5], [-6, 37, -2, 42], [-9, 40, -6, 43], [-5, 54.5, -2, 58.5], [101, 44, 110, 50],
  [104, 22, 110, 29], [100, 18, 104, 23], [-100, 17, -96, 20], [27, -30, 31, -24], [31, -23, 34, -17],
  [43, 12, 46, 16], [35, 30, 37, 34], [47, -25, 49, -13], [10, 49, 14, 51], [-4, 51.5, -3, 53],
];
const DESERTS: Box[] = [
  [-16, 16, 30.5, 30], [33.5, 16, 35, 28], [35, 16, 56, 31.5], [56, 18, 59, 21], [69, 24, 74.5, 29],
  [77, 37, 89, 41], [95, 40, 112, 45.5], [54, 37.5, 66, 45], [12, -28, 24, -18], [119, -31, 141, -20],
  [-71, -27, -68.5, -17.5], [-117, 31, -109, 37], [52, 28, 62, 35], [-114, 26, -111, 32], [59, 25, 66, 30],
  [89, 36, 96, 40], [41, 17, 44, 24], [44, 15, 52, 21],
];
const STEPPE: Box[] = [
  [46, 45, 85, 53], [30, 45, 48, 50], [88, 45.5, 120, 50], [-106, 32, -96, 50], [-64, -39, -57, -30],
  [-17, 12, 40, 16], [31, 37, 36, 40], [111, 40, 122, 45.5], [36, 32, 42, 37], [-110, 40, -104, 49],
  [40, 47.5, 50, 52], [-68, -40, -63, -34], [16, -18, 30, -14], [62, 50, 75, 55], [55, 47, 62, 51],
];
const JUNGLE: Box[] = [
  [-75, -12, -48, 4], [12, -6, 30, 5], [-13, 4, 10, 8], [95, -8, 125, 8], [-92, 7, -77, 17.5],
  [130, -10, 151, -1], [100, 8, 110, 20], [-60, 2, -51, 6], [114, -4, 120, 7], [119, -6, 126, 2],
];

const inBox = (lon: number, lat: number, b: Box) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];

export function terrainAt(lon: number, lat: number): Terrain {
  // Гренландский щит и высокие широты
  if (lat > 75 || (lon > -60 && lon < -22 && lat > 62 && lat < 82)) return 'arctic';
  if (lat > 66.5) return 'tundra';
  if (lat > 59 && lon > -170 && lon < -55) return 'tundra';
  if (lat > 63 && lon > 60) return 'tundra';
  for (const b of MOUNTAINS) if (inBox(lon, lat, b)) return 'mountains';
  for (const b of DESERTS) if (inBox(lon, lat, b)) return 'desert';
  for (const b of JUNGLE) if (inBox(lon, lat, b)) return 'jungle';
  for (const b of HILLS) if (inBox(lon, lat, b)) return 'hills';
  for (const b of STEPPE) if (inBox(lon, lat, b)) return 'steppe';
  // тайга и бореальные леса
  if (lat > 50 && lon > 60 && lon < 145) return 'forest';
  if (lat > 50 && lon > -140 && lon < -55) return 'forest';
  if (lat > 58 && lon > 10 && lon < 60) return 'forest';
  return 'plains';
}
