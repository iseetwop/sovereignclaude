/**
 * Состояние интерфейса и ход. Мир (GameState) меняет только ядро: распоряжения — через `act()` → `dispatch`,
 * время — через ход (`nextTurn`), который считается по частям, чтобы интерфейс не замирал.
 * Интерфейс подписывается на счётчик версий и перечитывает нужные поля.
 */
import { useSyncExternalStore } from 'react';
import type { GameState } from '../core/types';
import { dispatch, type Action, type ActionResult } from '../core/actions';
import { newGame, type NewGameOptions } from '../core/scenario';
import { beginTurn, runTurn, finishTurn, interruptTurn, canStartTurn, planTurn, type TurnRun, type TurnOptions } from '../core/turn';
import { autosave } from './saves';

export type Screen = 'loading' | 'menu' | 'newgame' | 'game';
export type View = 'cabinet' | 'report' | 'stories' | 'state' | 'world' | 'army' | 'more';
export type StoriesTab = 'active' | 'docs' | 'world' | 'done';
export type StateTab = 'overview' | 'economy' | 'treasury' | 'population' | 'politics' | 'laws' | 'justice' | 'projects' | 'tech' | 'cities';
export type WorldTab = 'countries' | 'orgs';
export type MoreTab = 'chancellery' | 'chronicle' | 'news' | 'journal' | 'settings' | 'saves';
/** Прежние идентификаторы панелей: панели и канцелярия продолжают ими пользоваться. */
export type PanelId =
  | 'overview' | 'economy' | 'treasury' | 'population' | 'politics' | 'laws' | 'military' | 'diplomacy' | 'country' | 'tech'
  | 'projects' | 'cities' | 'justice' | 'news' | 'journal' | 'console' | 'saves' | 'settings' | 'help' | 'wars' | 'world';

export interface Toast { id: number; text: string; kind: 'ok' | 'err' | 'info' }
export interface TurnProgress { run: TurnRun; from: number; target: number }

const FONT_KEY = 'sovereign.fontScale';
export const FONT_SCALES = [0.9, 1, 1.12, 1.25] as const;

class Store {
  s: GameState | null = null;
  screen: Screen = 'loading';
  loadProgress = 0;
  loadError: string | null = null;
  version = 0;
  view: View = 'cabinet';
  stateTab: StateTab = 'overview';
  worldTab: WorldTab = 'countries';
  moreTab: MoreTab = 'chancellery';
  storiesTab: StoriesTab = 'active';
  selCountry: string | null = null;
  /** номер хода в сводке (null — последний) */
  reportN: number | null = null;
  decisionOpen: string | null = null;
  turn: TurnProgress | null = null;
  toasts: Toast[] = [];
  fontScale = 1;
  private listeners = new Set<() => void>();
  private raf = 0;
  private toastSeq = 0;
  private lastBack = 0;

  constructor() {
    try { const v = Number(localStorage.getItem(FONT_KEY)); if (FONT_SCALES.includes(v as any)) this.fontScale = v; } catch { /* нет хранилища */ }
  }

  /** версия для разделов: во время хода не меняется, разделы перерисовываются после хода */
  viewVersion = 0;
  subscribe = (l: () => void) => { this.listeners.add(l); return () => this.listeners.delete(l); };
  getVersion = () => this.version;
  getViewVersion = () => this.viewVersion;
  bump() {
    this.version++;
    if (!this.turn) this.viewVersion = this.version;
    for (const l of this.listeners) l();
  }

  setScreen(sc: Screen) { this.screen = sc; this.bump(); }

  start(opts: NewGameOptions) { this.s = newGame(opts); this.afterLoad(); }
  load(s: GameState) { this.s = s; this.afterLoad(); }
  private afterLoad() {
    this.cancelLoop();
    this.turn = null;
    this.view = 'cabinet';
    this.selCountry = null;
    this.reportN = null;
    this.decisionOpen = null;
    this.screen = 'game';
    this.bump();
  }
  quit() { this.cancelLoop(); this.turn = null; this.s = null; this.screen = 'menu'; this.bump(); }

  // ---------------- Навигация ----------------
  go(view: View) {
    this.view = view;
    if (view !== 'world') this.selCountry = null;
    if (view !== 'report') this.reportN = null;
    this.bump();
  }
  goState(tab: StateTab) { this.stateTab = tab; this.go('state'); }
  goMore(tab: MoreTab) { this.moreTab = tab; this.go('more'); }
  goStories(tab: StoriesTab) { this.storiesTab = tab; this.go('stories'); }
  showReport(n: number | null) { this.view = 'report'; this.reportN = n; this.bump(); }

  /** Совместимость с панелями: прежний идентификатор панели ведёт в соответствующий раздел. */
  openPanel(p: PanelId | null, _force = false) {
    if (!p) return this.go('cabinet');
    switch (p) {
      case 'overview': case 'economy': case 'treasury': case 'population': case 'politics': case 'laws': case 'justice': case 'projects': case 'tech': case 'cities':
        return this.goState(p);
      case 'military': case 'wars': return this.go('army');
      case 'diplomacy': this.worldTab = 'countries'; this.selCountry = null; this.view = 'world'; return this.bump();
      case 'world': this.worldTab = 'orgs'; this.selCountry = null; this.view = 'world'; return this.bump();
      case 'country': this.view = 'world'; return this.bump();
      case 'news': return this.goMore('news');
      case 'journal': return this.goMore('journal');
      case 'console': case 'help': return this.goMore('chancellery');
      case 'saves': return this.goMore('saves');
      case 'settings': return this.goMore('settings');
    }
  }
  selectCountry(id: string | null) {
    if (id && id === this.s?.player.country) return this.goState('overview');
    this.selCountry = id;
    this.view = 'world';
    this.worldTab = 'countries';
    this.bump();
  }

  openDecision(id: string | null) { this.decisionOpen = id; this.bump(); }

  setFontScale(v: number) {
    this.fontScale = v;
    try { localStorage.setItem(FONT_KEY, String(v)); } catch { /* нет хранилища */ }
    this.bump();
  }

  /** Системная кнопка «Назад» (Android): закрывает верхний слой интерфейса. false — свернуть приложение. */
  handleBack(): boolean {
    if (this.screen === 'newgame') { this.s = null; this.setScreen('menu'); return true; }
    if (this.screen !== 'game' || !this.s) return false;
    if (this.decisionOpen) { this.openDecision(null); return true; }
    if (this.turn) { this.stopTurn(); return true; }
    if (this.view === 'world' && this.selCountry) { this.selCountry = null; this.bump(); return true; }
    if (this.view !== 'cabinet') { this.go('cabinet'); return true; }
    const now = Date.now();
    if (now - this.lastBack < 2500) return false;
    this.lastBack = now;
    this.toast('Нажмите «Назад» ещё раз, чтобы свернуть игру');
    return true;
  }

  /** Приложение уходит в фон: ход прерывается на текущем дне, состояние сохраняется. */
  onBackground() {
    if (!this.s || this.screen !== 'game') return;
    if (this.turn) this.stopTurn();
    autosave(this.s).catch(() => { /* хранилище недоступно */ });
  }

  act(a: Action, text?: string): ActionResult {
    if (!this.s) return { ok: false, message: 'Игра не начата' };
    if (this.turn) return { ok: false, message: 'Идёт ход: распоряжения — после его окончания.' };
    const r = dispatch(this.s, a, text);
    if (r.message) this.toast(r.message, r.ok ? 'ok' : 'err');
    this.bump();
    return r;
  }

  toast(text: string, kind: Toast['kind'] = 'info') {
    const id = ++this.toastSeq;
    this.toasts = [...this.toasts.slice(-3), { id, text, kind }];
    this.bump();
    setTimeout(() => { this.toasts = this.toasts.filter((t) => t.id !== id); this.bump(); }, kind === 'err' ? 5200 : 3200);
  }

  // ---------------- Ход ----------------
  plan(opts?: TurnOptions) { return this.s ? planTurn(this.s, opts) : null; }

  nextTurn(opts?: TurnOptions) {
    if (!this.s || this.turn) return;
    const can = canStartTurn(this.s);
    if (!can.ok) { this.toast(can.reason, 'err'); this.openDecision(can.decision); return; }
    const run = beginTurn(this.s, opts);
    this.turn = { run, from: run.plan.from, target: run.plan.target };
    this.bump();
    this.loop();
  }
  stopTurn() {
    if (!this.s || !this.turn) return;
    interruptTurn(this.s, this.turn.run);
    this.finish();
  }

  private loop() {
    this.cancelLoop();
    let lastBump = 0;
    const frame = (now: number) => {
      const s = this.s, t = this.turn;
      if (!s || !t) return;
      const t0 = performance.now();
      // Считаем по дню, пока укладываемся в кадр; перерисовываем только индикатор и не чаще 8 раз в секунду —
      // так ход идёт быстро и на слабых телефонах, а кнопка «Прервать» остаётся отзывчивой.
      while (!t.run.done && performance.now() - t0 < 30) runTurn(s, t.run, 1);
      if (t.run.done) { this.finish(); return; }
      if (now - lastBump > 120) { lastBump = now; this.bump(); }
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }
  private cancelLoop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }

  private finish() {
    const s = this.s, t = this.turn;
    this.cancelLoop();
    if (!s || !t) return;
    const rec = finishTurn(s, t.run);
    this.turn = null;
    this.view = 'report';
    this.reportN = rec.n;
    this.selCountry = null;
    if (rec.stop?.decision) this.decisionOpen = rec.stop.decision;
    autosave(s).catch(() => { /* хранилище недоступно — игра продолжается */ });
    this.bump();
  }
}

export const store = new Store();

/** Подписка разделов и панелей: перерисовка при изменениях, кроме промежуточных дней хода. */
export function useStore(): Store {
  useSyncExternalStore(store.subscribe, store.getViewVersion);
  return store;
}

/** Подписка верхней панели и окон: перерисовка при каждом обновлении, в том числе во время хода. */
export function useLive(): Store {
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}
