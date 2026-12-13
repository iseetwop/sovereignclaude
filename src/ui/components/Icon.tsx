/** Набор линейных пиктограмм (встроенный SVG, без внешних библиотек). */
const P: Record<string, string> = {
  overview: 'M4 20V10l8-6 8 6v10h-5v-6H9v6z',
  economy: 'M4 19h16M6 16V9m4 7V5m4 11v-5m4 5V8',
  treasury: 'M3 10h18M5 10v8m4-8v8m6-8v8m4-8v8M3 20h18M12 3l9 5H3z',
  population: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 1a2.5 2.5 0 1 0 0-5M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6m2-6c2.3.3 4 2.3 4 5',
  politics: 'M12 3v18M5 8h14M7 8l-3 7h6zm10 0l-3 7h6z',
  laws: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6m-6 4h6',
  military: 'M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z',
  diplomacy: 'M3 12l4-4 5 3 5-3 4 4-9 7zM7 8l5-4 5 4',
  tech: 'M9 3h6m-5 0v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3',
  projects: 'M3 21h18M5 21V11l7-5 7 5v10M9 21v-6h6v6',
  cities: 'M3 21V9l5-3v15m0-10h5v10m0-13h6v13M3 21h18',
  justice: 'M12 3v18M6 21h12M4 9l4-4 4 4-4 6zm8 0l4-4 4 4-4 6z',
  news: 'M4 5h13v14H6a2 2 0 0 1-2-2zm13 3h3v9a2 2 0 0 1-2 2M7 9h7m-7 4h7m-7 4h4',
  journal: 'M6 3h12v18H6zM9 7h6m-6 4h6m-6 4h4',
  console: 'M4 5h16v14H4zM7 10l3 2-3 2m5 1h5',
  saves: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm-2.5-11.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14m0 3h.01',
  world: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4h3v16H7zm7 0h3v16h-3z',
  step: 'M5 4l10 8-10 8zm12 0h2v16h-2z',
  close: 'M5 5l14 14M19 5L5 19',
  menu: 'M4 7h16M4 12h16M4 17h16',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  wars: 'M5 19L19 5m0 0h-6m6 0v6M5 5l5 5m4 4l5 5',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-4h.01',
  back: 'M15 5l-7 7 7 7',
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] ?? P.more} fill={name === 'play' || name === 'pause' || name === 'step' ? 'currentColor' : 'none'} />
    </svg>
  );
}
