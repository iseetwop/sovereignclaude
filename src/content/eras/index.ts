/** Регистрация пакетов эпох (как `src/modules/index.ts` для дополнений). Импортируется точкой входа и тестами. */
import { registerEra } from '../../core/content';
import { era1936 } from './era1936';
import { modern2026 } from './modern2026';

// Разработка ведётся на эпохе 1936 г. (AGENTS.md, решение 7); эпоха 2026 отложена, но остаётся рабочей
registerEra(era1936, { default: true });
registerEra(modern2026);
