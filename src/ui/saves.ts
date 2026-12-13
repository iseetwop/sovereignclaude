/**
 * Хранилище сохранений: IndexedDB (запасной вариант — localStorage), экспорт и импорт файлов.
 */
import type { GameState } from '../core/types';
import { serialize, loadSave, saveSummary, type LoadResult } from '../core/save';
import { formatDate } from '../core/calendar';
import { isNative, shareTextFile } from './native';

export interface SaveMeta { id: string; name: string; saved: string; country: string; date: string; mode: string; size: number; auto: boolean }
interface SaveRecord extends SaveMeta { data: string }

const DB = 'sovereign2';
const STORE = 'saves';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no idb')); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function put(rec: SaveRecord) {
  try {
    const db = await openDb();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(rec);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    localStorage.setItem(`sov2:${rec.id}`, JSON.stringify(rec));
  }
}

export async function listSaves(): Promise<SaveMeta[]> {
  let out: SaveMeta[] = [];
  try {
    const db = await openDb();
    out = await new Promise<SaveMeta[]>((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => res((req.result as SaveRecord[]).map(({ data, ...m }) => m));
      req.onerror = () => rej(req.error);
    });
  } catch {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!k.startsWith('sov2:')) continue;
      try { const { data, ...m } = JSON.parse(localStorage.getItem(k)!) as SaveRecord; out.push(m); } catch { /* пропуск */ }
    }
  }
  return out.sort((a, b) => b.saved.localeCompare(a.saved));
}

export async function readSave(id: string): Promise<LoadResult> {
  let rec: SaveRecord | undefined;
  try {
    const db = await openDb();
    rec = await new Promise<SaveRecord | undefined>((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => res(req.result as SaveRecord | undefined);
      req.onerror = () => rej(req.error);
    });
  } catch {
    const raw = localStorage.getItem(`sov2:${id}`);
    if (raw) rec = JSON.parse(raw);
  }
  if (!rec) return { state: null, warnings: [], errors: ['Сохранение не найдено.'] };
  return loadSave(rec.data);
}

export async function deleteSave(id: string) {
  try {
    const db = await openDb();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch { localStorage.removeItem(`sov2:${id}`); }
}

function meta(s: GameState, id: string, name: string, auto: boolean, size: number): SaveMeta {
  const sum = saveSummary(s);
  return { id, name, saved: new Date().toISOString(), country: sum.country, date: formatDate(s.clock.day, s.clock.calendar), mode: sum.mode, size, auto };
}

export async function saveGame(s: GameState, name: string): Promise<SaveMeta> {
  const data = serialize(s);
  const id = `s${Date.now().toString(36)}`;
  const m = meta(s, id, name || 'Сохранение', false, data.length);
  await put({ ...m, data });
  return m;
}

export async function autosave(s: GameState) {
  const data = serialize(s);
  const id = `auto:${s.campaign.id}`;
  await put({ ...meta(s, id, 'Автосохранение', true, data.length), data });
}

export async function exportSave(s: GameState): Promise<void> {
  const c = s.countries[s.player.country];
  const name = `sovereign-${c?.id ?? 'game'}-${formatDate(s.clock.day, s.clock.calendar).replace(/\s+/g, '-')}.json`;
  const text = serialize(s);
  // В Android-приложении ссылка download не работает — файл передаётся через «Поделиться»
  if (isNative()) { await shareTextFile(name, text); return; }
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function importSave(file: File): Promise<LoadResult> {
  return file.text().then((t) => loadSave(t));
}
