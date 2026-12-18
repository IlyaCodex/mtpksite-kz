import type { CalcId } from '@mtpk/content-kit/calculators';

/** Объёмные схемы процессов. Имена градиентов разные, даже когда соседняя вкладка скрыта. */
export function CalculatorSketch({ id }: { id: CalcId }) {
  const title = {
    melt: 'Индукционная плавильная печь в разрезе',
    shot: 'Дробемётная обработка детали',
    hts: 'Смешивание песка и связующего в смесителе ХТС',
  }[id];
  const metal = `url(#${id}-metal)`,
    copper = `url(#${id}-copper)`,
    steel = `url(#${id}-steel)`,
    glow = `url(#${id}-glow)`;
  return (
    <svg viewBox="0 0 250 166" role="img" aria-label={title}>
      <defs>
        <linearGradient id={id + '-metal'} x2="0" y2="1">
          <stop stopColor="#638695" />
          <stop offset=".23" stopColor="#e9f4f3" />
          <stop offset=".45" stopColor="#9cbac7" />
          <stop offset=".78" stopColor="#466979" />
          <stop offset="1" stopColor="#264657" />
        </linearGradient>
        <linearGradient id={id + '-steel'}>
          <stop stopColor="#314f5c" />
          <stop offset=".24" stopColor="#c3d9dd" />
          <stop offset=".45" stopColor="#91b1bf" />
          <stop offset=".76" stopColor="#486775" />
          <stop offset="1" stopColor="#243f4e" />
        </linearGradient>
        <linearGradient id={id + '-copper'} x2="0" y2="1">
          <stop stopColor="#fff0b0" />
          <stop offset=".22" stopColor="#ffba65" />
          <stop offset=".66" stopColor="#d36a34" />
          <stop offset="1" stopColor="#803622" />
        </linearGradient>
        <radialGradient id={id + '-glow'}>
          <stop stopColor="#fffbd1" />
          <stop offset=".42" stopColor="#ffdc68" />
          <stop offset=".8" stopColor="#ff932b" />
          <stop offset="1" stopColor="#ca4817" />
        </radialGradient>
      </defs>
      <ellipse cx="126" cy="148" rx="93" ry="10" fill="#071d27" opacity=".55" />
      {id === 'melt' && (
        <g>
          <path d="M37 145V78h26v67m124 0V78h26v67" fill={steel} stroke="#264959" strokeWidth="3" />
          <path d="M29 145h42m108 0h42" stroke="#90abb4" strokeWidth="7" strokeLinecap="round" />
          <rect x="36" y="71" width="178" height="21" rx="6" fill={metal} />
          <path d="M59 44v74q0 26 66 26t66-26V44" fill={steel} stroke="#a2bcc7" strokeWidth="2" />
          <path d="M73 40l6 78q46 34 92 0l6-78" fill="#efe0c2" stroke="#95796a" strokeWidth="2" />
          <path d="M83 47l5 65q37 28 74 0l5-65" fill={glow} />
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i} transform={`translate(0 ${i * 11})`}>
              <path d="M61 56Q61 66 93 71M189 56Q189 66 157 71" fill="none" stroke="#64311e" strokeWidth="10" />
              <path d="M61 55Q61 65 93 70M189 55Q189 65 157 70" fill="none" stroke="#e88440" strokeWidth="7" />
              <path d="M61 53Q61 63 93 68M189 53Q189 63 157 68" fill="none" stroke="#ffd28c" strokeWidth="2" />
            </g>
          ))}
          <ellipse cx="125" cy="42" rx="69" ry="25" fill="#aec5cf" stroke="#e3eef1" strokeWidth="2" />
          <ellipse cx="125" cy="42" rx="56" ry="20" fill="#e7d0ac" stroke="#785d4a" strokeWidth="2" />
          <ellipse cx="125" cy="43" rx="43" ry="15" fill={glow} />
          <path d="M96 45q12-10 33-5t28 1m-45 44q13-9 24 0t-3 15" fill="none" stroke="#fff9bd" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M116 29l-4-10m17 6 4-15m9 20 7-6M101 20l-3-4" stroke="#ffac46" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {id === 'shot' && (
        <g>
          <path d="M27 130V42L57 25h165v100l-30 17H27z" fill="#527787" stroke="#9ebac6" strokeWidth="2" />
          <path d="M27 42l30-17h165l-30 17z" fill="#b9d1da" />
          <path d="M192 42l30-17v100l-30 17z" fill="#345765" />
          <rect x="34" y="48" width="151" height="87" rx="6" fill="#102c3b" stroke="#284553" strokeWidth="3" />
          <rect x="42" y="106" width="132" height="13" rx="4" fill={metal} />
          {[53, 81, 109, 137, 165].map((x) => (
            <circle key={x} cx={x} cy="124" r="7" fill={metal} stroke="#86a8b8" />
          ))}
          <path d="M74 89h73v17H74z" fill={copper} />
          <ellipse cx="110.5" cy="89" rx="36.5" ry="8" fill="#f3b772" />
          <ellipse cx="110.5" cy="89" rx="14" ry="4" fill="#854723" />
          {[66, 153].map((x, i) => (
            <g key={x} transform={`translate(${x} 39) scale(${i ? -1 : 1} 1)`}>
              <path d="M-23 4v-19L-9-26H13l13 13v23l-19 9z" fill={steel} stroke="#b1c9d1" strokeWidth="2" />
              <circle r="17" fill="#284c5e" stroke="#bad1d7" strokeWidth="3" />
              {Array.from({ length: 7 }, (_, k) => (
                <path key={k} transform={`rotate(${(k * 360) / 7})`} d="M0 -4l6-9" stroke="#c1d9e0" strokeWidth="3" />
              ))}
              <circle r="5" fill={copper} />
              {Array.from({ length: 31 }, (_, k) => (
                <circle
                  key={k}
                  cx={6 + ((k * 7) % 25) * 0.99 + (k % 5) * 2}
                  cy={20 + ((k * 13) % 25)}
                  r={k % 3 === 0 ? 1.8 : 1.15}
                  fill={k % 4 ? '#d0e7f2' : '#ffb363'}
                />
              ))}
            </g>
          ))}
          <path d="M32 146h33m92 0h33" stroke="#90abb4" strokeWidth="6" />
        </g>
      )}
      {id === 'hts' && (
        <g>
          <path d="M62 145V91h15v54m88 0V91h15v54" fill={steel} />
          <path d="M55 146h30m72 0h30" stroke="#94adb8" strokeWidth="6" />
          <path d="M34 14h80L88 60v16H62V60Z" fill={steel} stroke="#bbd0d9" strokeWidth="1.5" />
          <ellipse cx="74" cy="14" rx="40" ry="9" fill="#e9dec3" stroke="#d4e4e6" strokeWidth="3" />
          <path d="M43 14q25-12 62 0-23 11-62 0" fill="#d2a463" />
          <path d="M132 28h39v14h-39zm18 12v17" fill={copper} stroke="#ffb562" strokeWidth="5" strokeLinecap="round" />
          <path d="M150 60q-10 13 0 13t0-13" fill="#ffc177" />
          <rect x="42" y="75" width="174" height="46" rx="12" fill={metal} stroke="#d5e5e9" />
          <path d="M56 77h142v37H56z" fill="#1e3d4c" />
          <path d="M57 99q35-9 64 1t77-6v20H57z" fill="#d4a668" />
          <rect x="19" y="82" width="42" height="30" rx="6" fill={metal} />
          {[25, 32, 39, 46].map((x) => (
            <path key={x} d={`M${x} 86v22`} stroke="#476f81" strokeWidth="2" />
          ))}
          <path d="M57 95h141" stroke="#c7dce5" strokeWidth="8" />
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} transform={`translate(${63 + i * 19} 0)`} d="M0 78C28 82-2 107 20 112" fill="none" stroke={copper} strokeWidth="7" />
          ))}
          <path d="M194 119h29l-7 12h-17z" fill={steel} />
          {Array.from({ length: 22 }, (_, i) => (
            <circle key={i} cx={199 + ((i * 7) % 19)} cy={133 + (i % 12)} r="1.6" fill="#f2c07c" />
          ))}
          <path d="M184 151q22-20 47 0" fill="#d2a567" />
        </g>
      )}
    </svg>
  );
}
