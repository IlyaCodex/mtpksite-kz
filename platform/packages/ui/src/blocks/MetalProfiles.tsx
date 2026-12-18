import type { ReactNode } from 'react';

/** Быстрый выбор. Геометрия эскизов условная, размеры детали показывает 3D-модель. */
function Rod({ hollow = false }: { hollow?: boolean }) {
  return (
    <g transform="rotate(-27 32 23)">
      <path d="M12 12H52C62 12 62 34 52 34H12Z" fill="url(#mp-round)" stroke="#486678" strokeWidth=".7" />
      <path d="M15 15H54" stroke="#fff" opacity=".72" />
      <ellipse cx="12" cy="23" rx="7.5" ry="11" fill="url(#mp-face)" stroke="#435e70" strokeWidth=".9" />
      {hollow && <ellipse cx="12" cy="23" rx="5.1" ry="8.1" fill="url(#mp-bore)" stroke="#f1fbff" strokeWidth=".9" />}
    </g>
  );
}

export function MetalProfiles() {
  const profiles: [string, string, ReactNode][] = [
    ['round', 'Круг', <Rod key="round" />],
    [
      'sheet',
      'Лист',
      <g key="sheet" stroke="#526f80" strokeWidth=".75" strokeLinejoin="round">
        <path d="M3 25 36 7 61 19 28 38Z" fill="url(#mp-top)" />
        <path d="M3 25 28 38V42L3 29Z" fill="url(#mp-face)" />
        <path d="M28 38 61 19V23L28 42Z" fill="url(#mp-wall)" />
        <path d="M5 25 28 36.7 59 19" fill="none" stroke="white" opacity=".8" />
      </g>,
    ],
    ['tube', 'Труба', <Rod hollow key="tube" />],
    [
      'angle',
      'Уголок',
      <g key="angle" stroke="#435f71" strokeWidth=".75" strokeLinejoin="round">
        <path d="M6 17 37 2 41 4 10 19Z" fill="url(#mp-top)" />
        <path d="M10 19 41 4V20L10 35Z" fill="url(#mp-wall)" />
        <path d="M10 32 41 17 58 25 27 41Z" fill="url(#mp-top)" />
        <path d="M27 41 58 25V29L27 45Z" fill="url(#mp-wall)" />
        <path d="M6 17 10 19V32L27 41V45L6 34Z" fill="url(#mp-face)" />
      </g>,
    ],
    [
      'channel',
      'Швеллер',
      <g key="channel" stroke="#435f71" strokeWidth=".75" strokeLinejoin="round">
        <path d="M5 19 36 3V16L5 32Z" fill="url(#mp-wall)" />
        <path d="M5 32 36 16 59 27 28 43Z" fill="url(#mp-top)" />
        <path d="M9 29 36 15 55 24 28 39Z" fill="url(#mp-top)" />
        <path d="M24 28 55 12V24L24 40Z" fill="url(#mp-wall)" />
        <path d="M24 28 55 12 59 14 28 30Z" fill="url(#mp-top)" />
        <path d="M28 30 59 14V27L28 43Z" fill="url(#mp-wall)" />
        <path d="M5 19 36 3 40 5 9 21Z" fill="url(#mp-top)" />
        <path d="M9 21 40 5V15L9 31Z" fill="url(#mp-wall)" />
        <path d="M5 19 9 21V29L24 37V28L28 30V43L5 32Z" fill="url(#mp-face)" />
      </g>,
    ],
  ];

  return (
    <div className="mc-profiles" role="group" aria-label="Форма изделия">
      <svg width="0" height="0" aria-hidden="true" className="mc-paints">
        <defs>
          <linearGradient id="mp-round" x2="0" y2="1">
            <stop stopColor="#648395" />
            <stop offset=".18" stopColor="#dae9f1" />
            <stop offset=".33" stopColor="#c6dce7" />
            <stop offset=".64" stopColor="#6b8c9f" />
            <stop offset=".9" stopColor="#345569" />
            <stop offset="1" stopColor="#7893a3" />
          </linearGradient>
          <linearGradient id="mp-face" x2="1" y2="1">
            <stop stopColor="#edf8ff" />
            <stop offset="1" stopColor="#86a4b7" />
          </linearGradient>
          <linearGradient id="mp-bore" x2="1" y2="1">
            <stop stopColor="#172e3b" />
            <stop offset="1" stopColor="#597b91" />
          </linearGradient>
          <linearGradient id="mp-top" x2="1" y2=".6">
            <stop stopColor="#7291a5" />
            <stop offset=".46" stopColor="#e9f4fa" />
            <stop offset=".95" stopColor="#92aec0" />
          </linearGradient>
          <linearGradient id="mp-wall" x2=".3" y2="1">
            <stop stopColor="#3a5767" />
            <stop offset=".48" stopColor="#92b1c2" />
            <stop offset="1" stopColor="#416375" />
          </linearGradient>
        </defs>
      </svg>
      {profiles.map(([id, label, art]) => (
        <button type="button" className="mc-profile" data-shape={id} key={id} aria-pressed={id === 'round'}>
          <svg width="56" height="40" viewBox="0 0 64 48" aria-hidden="true">
            {art}
          </svg>
          {label}
        </button>
      ))}
      <label className="mc-profile mc-more">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" aria-hidden="true">
          {[3, 13].flatMap((y) => [3, 13].map((x) => <rect key={10 * y + x} x={x} y={y} width="7.4" height="7.4" rx="2.1" />))}
        </svg>
        <span id="mc-total-shapes">Все формы</span>
        <select id="shape" aria-label="Все формы изделий" />
      </label>
    </div>
  );
}
