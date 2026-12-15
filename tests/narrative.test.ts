/**
 * Проверка художественных текстов эпохи 1936 (docs/eras/1936/narrative).
 * Пока генератор текста не написан, тест держит черновики в едином формате (STYLE.md, §6):
 * - каждая вставка разбирается по грамматике;
 * - числа — только через {число:…}, {процент:…}, {деньги:…}, без голых {N} и {X};
 * - вставка либо общая (таблица STYLE.md, §6), либо объявлена в том же файле в обратных кавычках
 *   (вставки в обратных кавычках — объявления и описание грамматики, сами не проверяются);
 * - события имеют приставку ev., цепочки — обязательную шапку и причину без календарных дат.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../docs/eras/1936/narrative/', import.meta.url));

function mdFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? mdFiles(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : [],
  );
}

const files = mdFiles(ROOT);
const read = (p: string) => readFileSync(p, 'utf8');
const rel = (p: string) => p.slice(ROOT.length);

/** Общие вставки — из таблицы STYLE.md, §6 (первая колонка). */
function genericNames(): Set<string> {
  const style = read(join(ROOT, 'STYLE.md'));
  const sec = style.slice(style.indexOf('## 6.'), style.indexOf('## 7.'));
  const names = new Set<string>();
  for (const line of sec.split('\n')) {
    if (!line.startsWith('| `{')) continue;
    const firstCell = line.split('|')[1];
    for (const m of firstCell.matchAll(/\{([^:{}]+)/g)) names.add(m[1]);
  }
  return names;
}

const PLACEHOLDER = /\{([^{}\s]+)\}/g;
const NAME = /^[а-яёa-z][а-яёa-z0-9_]*$/i;
const CASES = new Set(['р', 'д', 'в', 'т', 'п', 'оконч']);

function problemsOf(token: string, generic: Set<string>, declared: Set<string>): string | null {
  const [name, ...args] = token.split(':');
  if (/^[NX](_|$)/.test(name)) return 'голое число — нужно {число:имя}, {процент:имя} или {деньги:имя}';
  if (!NAME.test(name)) return 'имя вставки не разбирается';
  if (name === 'число') {
    if (args.length < 1 || args.length > 3 || !args.every((a) => NAME.test(a))) return 'формат {число:имя[:слово[:падеж]]}';
    if (args.length === 3 && !CASES.has(args[2])) return 'неизвестный падеж';
    return null;
  }
  if (name === 'процент' || name === 'деньги') return args.length === 1 && NAME.test(args[0]) ? null : `формат {${name}:имя}`;
  if (!generic.has(name) && !declared.has(name)) return 'вставка не общая и не объявлена в файле';
  return null;
}

describe('тексты эпохи 1936', () => {
  const generic = genericNames();

  it('общие вставки читаются из STYLE.md', () => {
    for (const n of ['страна', 'город', 'издание', 'число', 'процент', 'деньги', 'дата']) expect(generic.has(n), n).toBe(true);
  });

  it('все вставки в едином формате и объявлены', () => {
    const errors: string[] = [];
    for (const f of files) {
      const text = read(f);
      // Объявление — вставка в обратных кавычках: `{имя}` или `{имя:…}`.
      const declared = new Set([...text.matchAll(/`\{([^:{}`]+)[^`]*\}`/g)].map((m) => m[1]));
      // Вставки в обратных кавычках — объявления и описание грамматики, а не текст игры: их не проверяем.
      const usage = text.replace(/`[^`\n]*`/g, '');
      for (const m of usage.matchAll(PLACEHOLDER)) {
        const err = problemsOf(m[1], generic, declared);
        if (err) errors.push(`${rel(f)}: {${m[1]}} — ${err}`);
      }
    }
    expect(errors).toEqual([]);
  });

  it('события имеют приставку ev.', () => {
    const ids = [...read(join(ROOT, 'EVENTS.md')).matchAll(/^### (\S+) —/gm)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id) => !id.startsWith('ev.'))).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('у цепочек есть шапка, а причина не привязана к календарной дате', () => {
    const chains = files.filter((f) => f.includes('/chains/'));
    expect(chains.length).toBeGreaterThan(0);
    for (const f of chains) {
      const text = read(f);
      for (const row of ['**Где возможна**', '**Причина**', '**Участники**', '**Флаги памяти**']) expect(text.includes(row), `${rel(f)}: ${row}`).toBe(true);
      const cause = text.split('\n').find((l) => l.startsWith('| **Причина**')) ?? '';
      expect(/1[89]\d\d/.test(cause), `${rel(f)}: дата в причине`).toBe(false);
    }
  });
});
