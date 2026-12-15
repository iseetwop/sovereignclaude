/**
 * Границы архитектуры (AGENTS.md, §2 и решение 7):
 * - ядро не импортирует React, DOM-интерфейс и данные эпох — только порт `src/core/content.ts`
 *   (разрешены `import type`: типы не попадают в код);
 * - интерфейс, дополнения и ИИ-адаптер получают справочники эпохи через порт;
 * - пакеты эпох подключает только регистрация `src/content/eras/index.ts`.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

interface Imp { from: string; target: string; typeOnly: boolean }
function imports(file: string): Imp[] {
  const text = readFileSync(file, 'utf8');
  const out: Imp[] = [];
  const re = /^\s*(import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s+)?'([^']+)'/gm;
  for (const m of text.matchAll(re)) {
    const spec = m[3];
    const target = spec.startsWith('.') ? relative(SRC, resolve(dirname(file), spec)) : spec;
    out.push({ from: relative(SRC, file), target, typeOnly: !!m[2] });
  }
  return out;
}

const all = walk(SRC).flatMap(imports);
const runtime = all.filter((i) => !i.typeOnly);
const ERA_DATA = /^content\/eras\//;

describe('архитектура', () => {
  it('ядро не импортирует интерфейс, React и данные эпох', () => {
    const bad = runtime.filter((i) => i.from.startsWith('core/') && (
      i.target.startsWith('ui/') || i.target === 'react' || i.target.startsWith('react-') ||
      ERA_DATA.test(i.target) || (i.target.startsWith('content/') && i.target !== 'content/terrain')
    ));
    expect(bad).toEqual([]);
  });

  it('интерфейс, дополнения и ИИ-адаптер берут справочники эпохи только через порт', () => {
    const bad = runtime.filter((i) => /^(ui|modules|llm)\//.test(i.from) && ERA_DATA.test(i.target));
    expect(bad).toEqual([]);
  });

  it('пакеты эпох подключаются только регистрацией', () => {
    const bad = runtime.filter((i) => /^content\/eras\/[^/]+(\/index)?$/.test(i.target) && !i.from.startsWith('content/eras/'));
    expect(bad).toEqual([]);
    expect(runtime.some((i) => i.from === 'main.tsx' && /^content\/eras(\/index)?$/.test(i.target))).toBe(true);
  });
});
