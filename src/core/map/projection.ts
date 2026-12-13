/**
 * Цилиндрическая проекция Миллера. Общая для генератора карты и рантайма.
 * Ширина карты MAP_W единиц покрывает 360° долготы; широты обрезаны [LAT_MIN, LAT_MAX].
 */
export const MAP_W = 4000;
export const LAT_MAX = 84;
export const LAT_MIN = -57;
const SCALE = MAP_W / (2 * Math.PI);
const toRad = Math.PI / 180;
const millerRaw = (latDeg: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * latDeg * toRad));
const Y_TOP = millerRaw(LAT_MAX);
const EARTH_R = 6371;

export function project(lon: number, lat: number): [number, number] {
  const x = ((lon + 180) / 360) * MAP_W;
  const y = (Y_TOP - millerRaw(lat)) * SCALE;
  return [x, y];
}

export function unproject(x: number, y: number): [number, number] {
  const lon = (x / MAP_W) * 360 - 180;
  const raw = Y_TOP - y / SCALE;
  const lat = (2.5 * Math.atan(Math.exp(0.8 * raw)) - 0.625 * Math.PI) / toRad;
  return [lon, lat];
}

/** Километров на единицу карты по горизонтали и вертикали на широте lat. */
export function kmPerUnit(lat: number): [number, number] {
  const k = (2 * Math.PI) / MAP_W * EARTH_R;
  return [k * Math.cos(lat * toRad), k * Math.cos(0.8 * lat * toRad)];
}

/** Расстояние по большому кругу, км. */
export function greatCircleKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dla = (lat2 - lat1) * toRad, dlo = (lon2 - lon1) * toRad;
  const a = Math.sin(dla / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dlo / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(a)));
}
