/**
 * Состояние интерфейса и игровой цикл. Состояние игры (GameState) изменяется только ядром;
 * интерфейс подписывается на счётчик версий и перечитывает нужные поля.
 */
import { useSyncExternalStore } from 'react';
import type { GameState, ProvinceId } from '../core/types';
import { tickDay, step as stepCore, type StopReason } from '../core/engine';
import { dispatch, type Action, type ActionResult } from '../core/actions';
import { newGame, type NewGameOptions } from '../core/scenario';
import { autosave } from './saves';

export type Screen = 'loading' | 'menu' | 'newgame' | 'game';
export type PanelId =
  | 'overview' | 'economy' | 'treasury' | 'population' | 'politics' | 'laws' | 'military' | 'diplomacy' | 'country' | 'tech'
  | 'projects' | 'cities' | 'justice' | 'news' | 'journal' | 'console' | 'saves' | 'settings' | 'help' | 'wars' | 'world';
export type MapMode = 'political' | 'terrain' | 'population' | 'economy' | 'unrest' | 'relations' | 'blocs' | 'infra';

export interface Toast { id: number; text: string; kind: 'ok' | 'err' | 'info' }

const SPEED_DPS = [0, 1, 3, 8, 24, 90];

class Store {
  s: GameState | null = null;
  screen: Screen = 'loading';
  loadProgress = 0;
  loadError: string | null = null;
  version = 0;
  speed = 0;
  lastSpeed = 2;
  panel: PanelId | null = 'overview';
  selProv: ProvinceId | null = null;
  selCountry: string | null = null;
  selArmy: string | null = null;
  targeting = false;
  mapMode: MapMode = 'political';
  toasts: Toast[] = [];
  focus: { prov: ProvinceId; t: number } | null = null;
  stopNote: string | null = null;
  seenNewsDay = 0;
  private listeners = new Set<() => void>();
  private raf = 0;
  private acc = 0;
  private lastT = 0;
  private lastBump = 0;
  private toastSeq = 0;
  private lastAutosaveDay = 0;

  subscribe = (l: () => void) => { this.listeners.add(l); return () => this.listeners.delete(l); };
  getVersion = () => this.version;
  bump() { this.version++; for (const l of this.listeners) l(); }

  setScreen(sc: Screen) { this.screen = sc; this.bump(); }

  start(opts: NewGameOptions) {
    this.s = newGame(opts);
    this.afterLoad();
  }
  load(s: GameState) {
    this.s = s;
    this.afterLoad();
  }
  private afterLoad() {
    this.speed = 0;
    this.panel = window.innerWidth > 860 ? 'overview' : null;
    this.selProv = null; this.selArmy = null; this.selCountry = null; this.targeting = false;
    this.lastAutosaveDay = this.s!.clock.day;
    const cap = this.s!.countries[this.s!.player.country]?.capital;
    if (cap !== undefined) this.focus = { prov: cap, t: Date.now() };
    this.screen = 'game';
    this.bump();
  }
  quit() { this.pause(); this.s = null; this.screen = 'menu'; this.bump(); }

  private lastBack = 0;
  /** Системная кнопка «Назад» (Android): закрывает верхний слой интерфейса. false — свернуть приложение. */
  handleBack(): boolean {
    if (this.screen === 'newgame') { this.s = null; this.setScreen('menu'); return true; }
    if (this.screen !== 'game' || !this.s) return false;
    if (this.targeting) { this.targeting = false; this.bump(); return true; }
    if (this.selArmy) { this.selArmy = null; this.bump(); return true; }
    if (this.selProv !== null) { this.selectProvince(null); return true; }
    if (this.panel) { this.panel = null; this.bump(); return true; }
    if (this.speed > 0) { this.pause(); this.toast('Пауза'); return true; }
    const now = Date.now();
    if (now - this.lastBack < 2500) return false;
    this.lastBack = now;
    this.toast('Нажмите «Назад» ещё раз, чтобы свернуть игру');
    return true;
  }

  /** Приложение уходит в фон: пауза и автосохранение. */
  onBackground() {
    if (!this.s || this.screen !== 'game') return;
    this.speed = 0;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.lastAutosaveDay = this.s.clock.day;
    autosave(this.s).catch(() => { /* хранилище недоступно */ });
    this.bump();
  }

  act(a: Action, text?: string): ActionResult {
    if (!this.s) return { ok: false, message: 'Игра не начата' };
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

  openPanel(p: PanelId | null, force = false) {
    this.panel = this.panel === p && !force ? null : p;
    if (p === 'news' && this.s) this.seenNewsDay = this.s.clock.day;
    this.bump();
  }
  selectProvince(p: ProvinceId | null) {
    this.selProv = p;
    if (p !== null && this.s) this.selCountry = this.s.provinces[p].o;
    this.bump();
  }
  selectCountry(id: string | null, openPanel = true) {
    this.selCountry = id;
    if (openPanel && id) this.panel = id === this.s?.player.country ? 'overview' : 'country';
    this.bump();
  }
  setMapMode(m: MapMode) { this.mapMode = m; this.bump(); }

  // ---------------- Время ----------------
  setSpeed(v: number) {
    if (!this.s) return;
    if (v > 0 && this.blockingDecision()) { this.toast('Сначала примите решение, ожидающее ответа.', 'err'); return; }
    this.speed = v;
    if (v > 0) { this.lastSpeed = v; this.stopNote = null; this.loop(); }
    else this.pause();
    this.bump();
  }
  toggle() { this.setSpeed(this.speed > 0 ? 0 : this.lastSpeed); }
  pause() { this.speed = 0; cancelAnimationFrame(this.raf); this.raf = 0; this.bump(); this.maybeAutosave(true); }
  blockingDecision() { return !!this.s && this.s.settings.pauseOnDecisions && this.s.pending.some((d) => d.country === this.s!.player.country); }

  stepOnce() {
    if (!this.s) return;
    if (this.blockingDecision()) { this.toast('Сначала примите решение, ожидающее ответа.', 'err'); return; }
    const r = stepCore(this.s);
    this.onStop(r.stop);
    this.bump();
  }

  private onStop(r: StopReason) {
    if (!r || r === 'limit' || r === 'step') return;
    const notes: Record<string, string> = { decision: 'Требуется ваше решение', important: 'Важное событие', target: 'Достигнута дата' };
    this.stopNote = notes[r] ?? null;
    this.speed = 0;
  }

  private loop() {
    cancelAnimationFrame(this.raf);
    this.lastT = performance.now();
    this.acc = 0;
    const frame = (t: number) => {
      if (!this.s || this.speed <= 0) return;
      const dt = Math.min(250, t - this.lastT);
      this.lastT = t;
      this.acc += (dt / 1000) * SPEED_DPS[this.speed];
      const t0 = performance.now();
      let stop: StopReason = null;
      while (this.acc >= 1 && performance.now() - t0 < 14) {
        this.acc -= 1;
        stop = tickDay(this.s);
        if (stop) break;
      }
      if (this.acc > 3) this.acc = 3; // не копить отставание
      if (stop) {
        this.onStop(stop);
        this.maybeAutosave(true);
        this.bump();
        return;
      }
      if (t - this.lastBump > 110) { this.lastBump = t; this.bump(); this.maybeAutosave(false); }
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  private maybeAutosave(force: boolean) {
    if (!this.s) return;
    if (force ? this.s.clock.day - this.lastAutosaveDay >= 7 : this.s.clock.day - this.lastAutosaveDay >= 90) {
      this.lastAutosaveDay = this.s.clock.day;
      autosave(this.s).catch(() => { /* хранилище недоступно — игра продолжается */ });
    }
  }
}

export const store = new Store();

/** Подписка компонента на изменения (перерисовка при каждом обновлении версии). */
export function useStore(): Store {
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}
export const SPEEDS = SPEED_DPS;
