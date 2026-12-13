import { useStore } from '../store';
import { SEQ, HEAT, DIVERGE, BLOCS, TERRAIN_COLOR } from '../map/colors';
import { TERRAIN_NAME } from '../../content/terrain';

const grad = (stops: string[]) => `linear-gradient(90deg, ${stops.join(',')})`;

export function Legend() {
  const st = useStore();
  const m = st.mapMode;
  if (m === 'political') return null;
  return (
    <div className="legend" aria-label="Легенда карты">
      {m === 'population' && <><div>Плотность населения</div><div className="grad" style={{ background: grad(SEQ) }} /><div className="row between"><span>редко</span><span>плотно</span></div></>}
      {m === 'economy' && <><div>Выпуск на душу</div><div className="grad" style={{ background: grad(SEQ) }} /><div className="row between"><span>300 $</span><span>75 000 $</span></div></>}
      {m === 'infra' && <><div>Инфраструктура</div><div className="grad" style={{ background: grad(SEQ) }} /><div className="row between"><span>слабая</span><span>развитая</span></div></>}
      {m === 'unrest' && <><div>Беспорядки</div><div className="grad" style={{ background: grad(HEAT) }} /><div className="row between"><span>спокойно</span><span>восстание</span></div></>}
      {m === 'relations' && <><div>Мнение о вас</div><div className="grad" style={{ background: grad(DIVERGE) }} /><div className="row between"><span>враги</span><span>друзья</span></div></>}
      {m === 'blocs' && BLOCS.map((b) => <div key={b.id} className="row"><span className="swatch" style={{ background: b.color }} />{b.name}</div>)}
      {m === 'terrain' && Object.entries(TERRAIN_COLOR).map(([k, c]) => <div key={k} className="row"><span className="swatch" style={{ background: c }} />{TERRAIN_NAME[k as keyof typeof TERRAIN_NAME]}</div>)}
    </div>
  );
}
