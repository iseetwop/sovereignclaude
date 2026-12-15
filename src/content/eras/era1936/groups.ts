/**
 * Группы общества 1930-х годов (docs/eras/1936/SYSTEMS.md, §1). Ядро знает девять общественных
 * ролей — по ним считаются доли населения, вес в политике и явка; эпоха даёт им своё содержание.
 *
 * Отличие от черновика дизайна: землевладельцы входят в группу крупных собственников (вместе с
 * промышленниками и банкирами), а колониальное общество представлено национальными движениями
 * в колониях (беспорядки в колониальных провинциях), а не группой внутри метрополии.
 */
import type { GroupId, GroupDef } from '../types';
export type { GroupId, GroupDef } from '../types';

export const GROUPS: Record<GroupId, GroupDef> = {
  business: {
    id: 'business', name: 'Крупные собственники', desc: 'Промышленники, банкиры и помещики. Хотят прибыли, порядка, твёрдой валюты и госзаказа; боятся аграрной реформы и профсоюзов. Ответ на угрозу — бегство капитала и деньги оппозиции.',
    budget: { infra: 0.5, military: 0.2, social: -0.5 }, tax: { direct: 1.6, indirect: 0.2, tariff: -0.3 },
    growth: 1.4, inflation: 1.0, unemployment: 0.1, war: -0.1, freedom: 0.1,
  },
  workers: {
    id: 'workers', name: 'Промышленные рабочие', desc: 'Заводы, шахты, железные дороги, порты. Хотят работы, зарплаты, восьмичасового дня и права на профсоюзы. Ответ на обиду — забастовка и голос за левые партии.',
    budget: { social: 1.0, health: 0.4, infra: 0.3 }, tax: { direct: 0.4, indirect: 1.3, tariff: 0.3 },
    growth: 0.8, inflation: 1.3, unemployment: 1.8, war: -0.7, freedom: 0.4,
  },
  specialists: {
    id: 'specialists', name: 'Интеллигенция и служащие', desc: 'Инженеры, врачи, учителя, конторские служащие. Ценят стабильные цены, образование и свободы. Ответ на гонения — эмиграция специалистов.',
    budget: { education: 1.0, research: 0.6, health: 0.4, court: 0.3 }, tax: { direct: 0.9, indirect: 0.6, tariff: 0.2 },
    growth: 1.0, inflation: 1.0, unemployment: 0.6, war: -0.6, freedom: 1.5,
  },
  pensioners: {
    id: 'pensioners', name: 'Мелкие собственники', desc: 'Лавочники, ремесленники, мелкие предприниматели, рантье. Пережили инфляцию и депрессию; больше всего боятся обесценения сбережений и разорения. Голосуют активно; легко поддаются радикальным движениям.',
    budget: { social: 0.3, court: 0.3 }, tax: { direct: 0.8, indirect: 1.0, tariff: -0.4 },
    growth: 0.8, inflation: 1.8, unemployment: 0.5, war: 0.0, freedom: 0.0,
  },
  youth: {
    id: 'youth', name: 'Молодёжь и студенчество', desc: 'Люди 15–25 лет: ученики, студенты, молодые рабочие. Вступают в молодёжные союзы и выходят на улицы первыми; восприимчивы к радикальным идеям слева и справа.',
    budget: { education: 1.2, social: 0.2 }, tax: { direct: 0.2, indirect: 0.6, tariff: 0.1 },
    growth: 0.8, inflation: 0.6, unemployment: 1.5, war: -0.2, freedom: 1.0,
  },
  rural: {
    id: 'rural', name: 'Крестьянство', desc: 'Большинство населения в большинстве стран. Хотят земли, низких налогов, цен на зерно и кредита. Ответ на обиду — бунт, отказ сдавать хлеб, поддержка радикалов.',
    budget: { infra: 0.5, education: 0.2, social: 0.2 }, tax: { direct: 1.0, indirect: 0.9, tariff: -0.8 },
    growth: 0.4, inflation: 0.6, unemployment: 0.2, war: -0.5, freedom: 0.2,
  },
  security: {
    id: 'security', name: 'Офицерство', desc: 'Кадровые офицеры армии и флота, руководство полиции. Ценят бюджет армии, статус и порядок; в недемократических странах — решающая сила. Ответ на пренебрежение — заговор и переворот.',
    budget: { military: 1.8, court: 0.3, social: -0.2 }, tax: { direct: 0, indirect: 0, tariff: 0 },
    growth: 0.3, inflation: 0.3, unemployment: 0, war: 0.7, freedom: -1.0,
  },
  clergy: {
    id: 'clergy', name: 'Духовенство', desc: 'Церковь и верующие активисты. Отстаивают место церкви в школе и законах и церковное имущество. Ответ на гонения — проповедь против власти и поддержка консерваторов.',
    budget: { education: 0.3, social: 0.3 }, tax: { direct: 0.2, indirect: 0.3, tariff: 0 },
    growth: 0.2, inflation: 0.5, unemployment: 0.3, war: -0.2, freedom: -0.4,
  },
  officials: {
    id: 'officials', name: 'Чиновничество', desc: 'Государственные служащие всех уровней. Хотят жалованья, стабильности и полномочий; не любят перемен. Ответ на реформы против их интересов — саботаж.',
    budget: { admin: 1.5, court: 0.3 }, tax: { direct: -0.3, indirect: -0.3, tariff: -0.2 },
    growth: 0.3, inflation: 0.8, unemployment: 0, war: 0, freedom: -0.4,
  },
};

export const GROUP_IDS = Object.keys(GROUPS) as GroupId[];
