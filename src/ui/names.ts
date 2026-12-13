/** Русские названия перечислений для интерфейса. */
export const GOV_NAMES: Record<string, string> = {
  absmon: 'Абсолютная монархия', constmon: 'Конституционная монархия', feudal: 'Феодальное государство', imperial: 'Империя', pres: 'Президентская республика',
  parl: 'Парламентская республика', onepart: 'Однопартийное государство', junta: 'Военное правление', theocracy: 'Теократия', oligarchic: 'Олигархическая республика',
  tribal: 'Племенной союз', provisional: 'Переходная администрация',
};
export const REGIME_NAMES: Record<string, string> = { dem: 'демократия', hyb: 'гибридный режим', aut: 'авторитарный режим' };
export const ORDER_STATUS: Record<string, string> = {
  received: 'получен', approved: 'утверждён', waiting: 'ожидает условий', executing: 'исполняется', suspended: 'приостановлен',
  done: 'завершён', cancelled: 'отменён', failed: 'сорван', intent: 'намерение',
};
export const RUBRIC: Record<string, string> = { world: 'Мир', national: 'Страна', military: 'Война', economic: 'Экономика', special: 'Особое' };
export const ARMY_STATUS: Record<string, string> = { idle: 'на позициях', moving: 'на марше', battle: 'в бою', siege: 'осада', training: 'обучение', retreat: 'отступает' };
