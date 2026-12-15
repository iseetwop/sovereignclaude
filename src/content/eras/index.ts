/** Регистрация пакетов эпох (как `src/modules/index.ts` для дополнений). Импортируется точкой входа и тестами. */
import { registerEra } from '../../core/content';
import { modern2026 } from './modern2026';

registerEra(modern2026, { default: true });
