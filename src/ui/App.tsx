import { useEffect } from 'react';
import { store, useStore } from './store';
import { initWorld, type WorldData } from '../core/map/world';
import { MainMenu } from './screens/MainMenu';
import { NewGame } from './screens/NewGame';
import { GameScreen } from './screens/GameScreen';
import { initNative, isNative } from './native';
import { activeEra } from '../core/content';

/** Загрузка данных провинций эпохи с индикатором прогресса. */
async function loadWorld() {
  const url = new URL(activeEra().worldUrl, document.baseURI).toString();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Не удалось загрузить данные мира (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 530_000;
  const reader = res.body?.getReader();
  let text = '';
  if (reader) {
    const dec = new TextDecoder();
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      text += dec.decode(value, { stream: true });
      store.loadProgress = Math.min(0.98, got / total);
      store.bump();
    }
    text += dec.decode();
  } else text = await res.text();
  initWorld(JSON.parse(text) as WorldData);
}

export function App() {
  const st = useStore();
  useEffect(() => {
    if (st.screen !== 'loading') return;
    loadWorld().then(() => { store.loadProgress = 1; store.setScreen('menu'); }).catch((e) => { store.loadError = String(e?.message ?? e); store.bump(); });
  }, []);
  useEffect(() => {
    initNative({ back: () => store.handleBack(), background: () => store.onBackground() }).catch(() => { /* не Android */ });
    const onHide = () => { if (document.visibilityState === 'hidden') store.onBackground(); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);
  useEffect(() => {
    if (isNative()) return;
    const warn = (e: BeforeUnloadEvent) => { if (store.s && store.screen === 'game') { e.preventDefault(); } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  if (st.screen === 'loading') {
    return (
      <div className="screen-center">
        <div className="menu">
          <h1 className="logo">SOVEREIGN</h1>
          <p className="tagline">Загрузка мира…</p>
          {st.loadError ? <p className="neg">{st.loadError}</p> : <div className="loading-bar"><i style={{ width: `${Math.round(st.loadProgress * 100)}%` }} /></div>}
        </div>
      </div>
    );
  }
  if (st.screen === 'menu') return <MainMenu />;
  if (st.screen === 'newgame') return <NewGame />;
  return <GameScreen />;
}
