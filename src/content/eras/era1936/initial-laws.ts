/**
 * Законы государств на 1 января 1936 г. Значения по умолчанию выводятся из формы правления и
 * режима; отличия задаются явно по историческому положению на дату старта (оценка). Например:
 * в Германии действуют Нюрнбергские законы (сентябрь 1935 г.) и чрезвычайный декрет 1933 г.,
 * в СССР — коллективизация, преследование религии и массовые политические заключения.
 */
import type { StateDef } from './states';

type Laws = Record<string, string>;
const set = (codes: string, value: string, into: Record<string, string>) => { for (const c of codes.split(' ')) into[c] = value; };

function table(entries: [string, string][]): Record<string, string> {
  const t: Record<string, string> = {};
  for (const [codes, value] of entries) set(codes, value, t);
  return t;
}

const SUFFRAGE = table([
  ['GBR USA DEU SOV POL ESP CSK AUT DNK NOR SWE FIN EST LVA LTU IRL CAN AUS NZL NLD LUX ISL TUR BRA URY CUB ECU SIA MNG TUV', 'universal'],
  ['HUN PRT ZAF EGY IRQ', 'census'],
]);
const PRESS = table([
  ['POL YUG EST LVA LTU PRT AUT BGR GRC JPN HUN ROU ETH SIA EGY IRQ ARG BRA', 'restricted'],
  ['TUR', 'state'],
]);
const COURTS = table([['DEU SOV ITA', 'tribunals'], ['POL JPN', 'dependent']]);
const POLICE = table([
  ['NOR SWE DNK FIN ISL NZL NLD CHE LUX IRL', 'limited'],
  ['DEU SOV ITA POL JPN PRT AUT HUN ROU YUG BGR TUR', 'repressive'],
]);
const UNIONS = table([['DEU ITA AUT PRT SOV CHN MNG', 'corporate'], ['JPN', 'free']]);
const LABOR = table([
  ['DEU FRA GBR SWE DNK NOR NLD BEL AUT CSK SOV POL NZL', 'protective'],
  ['USA JPN ITA CHE FIN IRL CAN AUS LUX ESP HUN ROU YUG BGR GRC EST LVA LTU URY CHL ARG', 'standard'],
]);
const PROPERTY = table([['SOV MNG TUV', 'state'], ['DEU USA', 'works'], ['ITA JPN GBR FRA SWE TUR CHN MAN NZL', 'mixed']]);
const CURRENCY = table([
  ['FRA NLD CHE POL', 'open'],
  ['DEU ITA AUT HUN ROU YUG BGR GRC TUR SOV CSK ESP JPN DNK EST LVA LTU ARG BRA CHL URY MAN MNG', 'controls'],
]);
const CBANK = table([['GBR FRA USA NLD CHE BEL SWE NOR DNK FIN CAN POL CSK IRL ZAF NZL AUS', 'independent']]);
const TRADE = table([
  ['GBR FRA JPN CAN AUS NZL ZAF', 'imperial'],
  ['DEU SOV', 'autarky'],
  ['USA ITA CHE POL ESP IRL CHN ARG BRA CHL MEX URY COL PER VEN TUR ROU HUN YUG CSK', 'protectionist'],
]);
const AGRARIAN = table([
  ['ESP HUN ITA PRT CHN SHX GXI GDG YUN SCH NEA MAC HBC EHB XJG MAN JPN IRN EGY IRQ ETH ZAF GTM HND SLV NIC PER BOL ECU CHL BRA ARG VEN COL PRY CUB DOM HTI SAU YEM AFG NPL TIB', 'estates'],
  ['POL MEX', 'reform'],
  ['SOV', 'collective'],
]);
const RELIGION = table([
  ['SOV', 'persecution'],
  ['MEX ESP FRA USA TUR CHN MNG URY TUV', 'secular'],
  ['GBR NOR SWE DNK FIN ISL GRC ROU BGR ITA JPN SAU YEM AFG IRN EGY IRQ ETH TIB NPL ARG', 'state'],
]);
const MINORITIES = table([
  ['DEU ZAF', 'discrimination'],
  ['POL ROU YUG TUR ITA JPN HUN BGR GRC IRN SIA CHN USA AUS', 'assimilation'],
  ['SOV ESP CHE BEL FIN', 'autonomy'],
]);
const CONSCRIPTION = table([
  ['FRA DEU ITA SOV POL CSK ROU YUG GRC TUR JPN FIN EST LVA LTU CHE IRN MNG TUV', 'universal'],
  ['USA GBR CAN AUS NZL IRL ZAF MEX HUN AUT BGR LUX ISL DNZ LBR', 'volunteer'],
]);
const COLONIAL = table([
  ['GBR NLD ESP NZL', 'indirect'], ['FRA PRT', 'assimilation'], ['ITA BEL JPN AUS ZAF DNK', 'direct'], ['USA', 'self_rule'],
]);
const MIGRATION = table([['SOV MNG TUV', 'closed'], ['CHN', 'open']]);
const EMERGENCY = table([['DEU BRA ETH', 'full'], ['CHN AUT EST LVA ROU', 'partial']]);
const EDUCATION = table([
  ['SOV USA', 'free'],
  ['GBR FRA DEU ITA POL ESP PRT BEL NLD LUX CHE AUT CSK HUN ROU YUG BGR GRC DNK ISL NOR SWE FIN EST LVA LTU DNZ IRL CAN AUS NZL ZAF JPN ARG URY CHL TUR', 'public'],
]);
const CORRUPTION = table([
  ['GBR NLD CHE SWE NOR DNK FIN ISL NZL', 'strict'],
  ['CHN SHX GXI GDG YUN SCH NEA MAC HBC EHB XJG MAN ROU YUG GTM HND SLV NIC CUB HTI DOM VEN PRY BOL ECU PER IRN IRQ EGY ETH LBR AFG', 'lax'],
]);
const DEATH = table([['NLD NOR SWE DNK ROU PRT BEL LUX ISL URY CRI COL VEN ECU PAN BRA ARG', 'abolished']]);
const POLITICAL = table([
  ['SOV', 'mass'],
  ['DEU ITA POL JPN PRT AUT HUN ROU YUG BGR TUR CHN MAN EST LVA LTU GRC BRA', 'selective'],
]);

export function initialLaws(st: StateDef): Laws {
  const code = st.code, reg = st.regime, gov = st.gov;
  const law: Laws = {};
  const map: Record<string, string> = { constmon: 'constmon', absmon: 'absmon', pres: 'pres', parl: 'parl', onepart: 'onepart', junta: 'junta', theocracy: 'theocracy', imperial: 'absmon', feudal: 'absmon', tribal: 'absmon', oligarchic: 'pres', provisional: 'pres' };
  law.constitution = map[gov] ?? 'pres';
  law.elections = reg === 'dem' ? 'free' : reg === 'hyb' ? 'managed' : ['onepart', 'absmon', 'theocracy', 'junta'].includes(gov) ? 'none' : 'managed';
  if (['MEX', 'LBR'].includes(code)) law.elections = 'managed';
  law.suffrage = SUFFRAGE[code] ?? 'male';
  law.press = PRESS[code] ?? (reg === 'dem' ? 'free' : reg === 'hyb' ? 'restricted' : 'state');
  law.courts = COURTS[code] ?? (reg === 'dem' ? 'independent' : 'dependent');
  law.police = POLICE[code] ?? (reg === 'aut' ? 'repressive' : 'standard');
  law.unions = UNIONS[code] ?? (reg === 'aut' ? 'banned' : 'free');
  law.labor = LABOR[code] ?? 'flexible';
  law.property = PROPERTY[code] ?? 'market';
  law.capital = CURRENCY[code] ?? 'partial';
  law.cbank = CBANK[code] ?? (reg === 'aut' ? 'government' : 'independent');
  law.trade = TRADE[code] ?? 'moderate';
  law.agrarian = AGRARIAN[code] ?? 'smallhold';
  law.religion = RELIGION[code] ?? 'tolerant';
  law.minorities = MINORITIES[code] ?? 'equal';
  law.conscription = CONSCRIPTION[code] ?? 'selective';
  law.colonial = COLONIAL[code] ?? 'direct';
  law.migration = MIGRATION[code] ?? 'controlled';
  law.emergency = EMERGENCY[code] ?? 'none';
  law.education = EDUCATION[code] ?? 'paid';
  law.corruption = CORRUPTION[code] ?? 'standard';
  law.death_penalty = DEATH[code] ?? 'retained';
  law.amnesty_policy = POLITICAL[code] ?? (reg === 'dem' ? 'none' : reg === 'hyb' ? 'none' : 'selective');
  return law;
}
