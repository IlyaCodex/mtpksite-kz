/**
 * Индукционный нагрев. Расчёт по методике пакета от 15.12.2026 (редакция 5).
 * Паспортные диапазоны относятся к разным исполнениям. Частота для пробы
 * не является уставкой, расчётная толщина нагрева может отличаться от глубины закалки.
 */
type Band = [number, number];
export interface Machine {
  key: string;
  name: string;
  fam: 'АВН' | 'АВЗ' | 'АВВ' | 'ЛН';
  p: number;
  v: number;
  b: Band[];
  d: number[];
  seat: Band | null;
  zone: Band | null;
  cool: string;
  img: string;
  url: string;
  pv: number;
  tmin: number;
  tmax: number;
}
interface Material {
  name: string;
  density?: number;
  max: number;
  c?: number;
}
export interface InputError {
  key: string;
  error: string;
}
type Criterion =
  | { type: 'manual'; f: number }
  | { type: 'seat'; wall: number }
  | { type: 'case' | 'solid'; room: number; lo: number; hi: number; ideal?: number; target?: number }
  | { type: 'mass' | 'braze' | 'repair' | 'properties' | 'temperature' | 'geometry' | 'ring' | 'tube' | 'ball' };
interface Frequency {
  band: Band;
  kind: 'case' | 'solid' | 'manual' | 'seat' | 'none';
  reason?: string;
  f: number | null;
  rank: number;
  ideal?: number;
  room?: number;
  target?: number;
  edge?: boolean;
  limited?: boolean;
}

// Каталог на дату сверки. Фото — из медиатеки соответствующих серий.
export const machines: Machine[] = [
  {
    seat: null,
    zone: null,
    key: 'ui-60avn',
    name: 'УИ-60АВН',
    fam: 'АВН',
    p: 60,
    v: 380,
    b: [[15, 20]],
    d: [40, 180],
    cool: '',
    img: '/img/induktsionnye-nagrevateli/avn-foto.jpg',
    url: '/products/induktsionnye-nagrevateli/avn/ui-60avn/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-80avn',
    name: 'УИ-80АВН',
    fam: 'АВН',
    p: 80,
    v: 380,
    b: [
      [15, 20],
      [20, 50],
    ],
    d: [50, 220],
    cool: '',
    img: '/img/induktsionnye-nagrevateli/avn-foto.jpg',
    url: '/products/induktsionnye-nagrevateli/avn/ui-80avn/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-100avn',
    name: 'УИ-100АВН',
    fam: 'АВН',
    p: 100,
    v: 380,
    b: [
      [15, 20],
      [20, 50],
    ],
    d: [60, 260],
    cool: '',
    img: '/img/induktsionnye-nagrevateli/avn-foto.jpg',
    url: '/products/induktsionnye-nagrevateli/avn/ui-100avn/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-120avn',
    name: 'УИ-120АВН',
    fam: 'АВН',
    p: 120,
    v: 380,
    b: [
      [15, 20],
      [20, 50],
    ],
    d: [70, 320],
    cool: '',
    img: '/img/induktsionnye-nagrevateli/avn-foto.jpg',
    url: '/products/induktsionnye-nagrevateli/avn/ui-120avn/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-160avn',
    name: 'УИ-160АВН',
    fam: 'АВН',
    p: 160,
    v: 380,
    b: [
      [15, 20],
      [20, 50],
    ],
    d: [80, 400],
    cool: '',
    img: '/img/induktsionnye-nagrevateli/avn-foto.jpg',
    url: '/products/induktsionnye-nagrevateli/avn/ui-160avn/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-15avz',
    name: 'УИ-15АВЗ',
    fam: 'АВЗ',
    p: 7.5,
    v: 220,
    b: [[30, 80]],
    d: [10, 50],
    cool: '',
    img: '/img/nagrevatel-avz-split-s.png',
    url: '/products/induktsionnye-nagrevateli/vysokochastotnye/ui-15avz/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: [20, 60],
    key: 'ui-25avz',
    name: 'УИ-25АВЗ',
    fam: 'АВЗ',
    p: 15,
    v: 380,
    b: [[30, 80]],
    d: [15, 80],
    cool: '',
    img: '/img/nagrevatel-avz-split-s.png',
    url: '/products/induktsionnye-nagrevateli/vysokochastotnye/ui-25avz/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-30avz',
    name: 'УИ-30АВЗ',
    fam: 'АВЗ',
    p: 20,
    v: 380,
    b: [[30, 80]],
    d: [20, 100],
    cool: '',
    img: '/img/nagrevatel-avz-split-m.png',
    url: '/products/induktsionnye-nagrevateli/vysokochastotnye/ui-30avz/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-40avz',
    name: 'УИ-40АВЗ',
    fam: 'АВЗ',
    p: 28.5,
    v: 380,
    b: [[30, 80]],
    d: [25, 120],
    cool: '',
    img: '/img/nagrevatel-avz-split-m.png',
    url: '/products/induktsionnye-nagrevateli/vysokochastotnye/ui-40avz/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-60avz',
    name: 'УИ-60АВЗ',
    fam: 'АВЗ',
    p: 30,
    v: 380,
    b: [[30, 80]],
    d: [30, 160],
    cool: '',
    img: '/img/nagrevatel-avz-split-m.png',
    url: '/products/induktsionnye-nagrevateli/vysokochastotnye/ui-60avz/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-80avz',
    name: 'УИ-80АВЗ',
    fam: 'АВЗ',
    p: 40,
    v: 380,
    b: [[30, 80]],
    d: [40, 200],
    cool: '',
    img: '/img/card-vysokochastotnye-30-80.png',
    url: '/products/induktsionnye-nagrevateli/vysokochastotnye/ui-80avz/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: [0, 25],
    key: 'ui-10avv',
    name: 'УИ-10АВВ',
    fam: 'АВВ',
    p: 10,
    v: 380,
    b: [[50, 400]],
    d: [3, 30],
    cool: '',
    img: '/img/card-sverhvysokochastotnye-50-1100.png',
    url: '/products/induktsionnye-nagrevateli/sverhvysokochastotnye/ui-10avv/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: [10, 40],
    key: 'ui-20avv',
    name: 'УИ-20АВВ',
    fam: 'АВВ',
    p: 20,
    v: 380,
    b: [[50, 400]],
    d: [5, 50],
    cool: '',
    img: '/img/card-sverhvysokochastotnye-50-1100.png',
    url: '/products/induktsionnye-nagrevateli/sverhvysokochastotnye/ui-20avv/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-30avv',
    name: 'УИ-30АВВ',
    fam: 'АВВ',
    p: 30,
    v: 380,
    b: [[50, 400]],
    d: [10, 80],
    cool: '',
    img: '/img/card-sverhvysokochastotnye-50-1100.png',
    url: '/products/induktsionnye-nagrevateli/sverhvysokochastotnye/ui-30avv/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-40avv',
    name: 'УИ-40АВВ',
    fam: 'АВВ',
    p: 40,
    v: 380,
    b: [[50, 400]],
    d: [15, 100],
    cool: '',
    img: '/img/card-sverhvysokochastotnye-50-1100.png',
    url: '/products/induktsionnye-nagrevateli/sverhvysokochastotnye/ui-40avv/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: null,
    key: 'ui-60avv',
    name: 'УИ-60АВВ',
    fam: 'АВВ',
    p: 60,
    v: 380,
    b: [[50, 400]],
    d: [20, 140],
    cool: '',
    img: '/img/card-sverhvysokochastotnye-50-1100.png',
    url: '/products/induktsionnye-nagrevateli/sverhvysokochastotnye/ui-60avv/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: [5, 30],
    key: 'ui-15ln',
    name: 'УИ-15ЛН',
    fam: 'ЛН',
    p: 7.5,
    v: 220,
    b: [[30, 80]],
    d: [],
    cool: 'внешнее',
    img: '/img/card-ruchnye.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-15ln/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: null,
    zone: [5, 30],
    key: 'ui-15ln-vo',
    name: 'УИ-15ЛН',
    fam: 'ЛН',
    p: 7.5,
    v: 220,
    b: [[30, 80]],
    d: [],
    cool: 'встроенное',
    img: '/img/card-ruchnye-vo.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-15ln-vo/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: [30, 100],
    zone: null,
    key: 'ui-25ln',
    name: 'УИ-25ЛН',
    fam: 'ЛН',
    p: 15,
    v: 380,
    b: [[30, 80]],
    d: [],
    cool: 'внешнее',
    img: '/img/card-ruchnye.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-25ln/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: [30, 100],
    zone: null,
    key: 'ui-25ln-vo',
    name: 'УИ-25ЛН',
    fam: 'ЛН',
    p: 15,
    v: 380,
    b: [[30, 80]],
    d: [],
    cool: 'встроенное',
    img: '/img/card-ruchnye-vo.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-25ln-vo/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: [40, 140],
    zone: [0, 80],
    key: 'ui-35ln',
    name: 'УИ-35ЛН',
    fam: 'ЛН',
    p: 20,
    v: 380,
    b: [[30, 80]],
    d: [],
    cool: 'внешнее',
    img: '/img/card-ruchnye.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-35ln/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: [40, 140],
    zone: [0, 80],
    key: 'ui-35ln-vo',
    name: 'УИ-35ЛН',
    fam: 'ЛН',
    p: 23,
    v: 380,
    b: [[30, 80]],
    d: [],
    cool: 'встроенное',
    img: '/img/card-ruchnye-vo.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-35ln-vo/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: [50, 170],
    zone: null,
    key: 'ui-40ln',
    name: 'УИ-40ЛН',
    fam: 'ЛН',
    p: 26,
    v: 380,
    b: [[30, 80]],
    d: [],
    cool: 'встроенное',
    img: '/img/card-ruchnye-vo.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-40ln/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: [60, 220],
    zone: null,
    key: 'ui-60ln',
    name: 'УИ-60ЛН',
    fam: 'ЛН',
    p: 30,
    v: 380,
    b: [[30, 80]],
    d: [],
    cool: 'встроенное',
    img: '/img/card-ruchnye-vo.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-60ln/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
  {
    seat: [80, 300],
    zone: null,
    key: 'ui-80ln',
    name: 'УИ-80ЛН',
    fam: 'ЛН',
    p: 40,
    v: 380,
    b: [[30, 80]],
    d: [],
    cool: 'встроенное',
    img: '/img/card-ruchnye-vo.png',
    url: '/products/induktsionnye-nagrevateli/ruchnye/ui-80ln/',
    pv: 80,
    tmin: 1,
    tmax: 99,
  },
];
export const mats: Record<string, Material> = {};
for (const n of [20, 30, 35, 40, 45, 50, 55, 60]) mats['s' + n] = { name: 'Сталь ' + n, density: 7850, max: 1200, c: n / 100 };
Object.assign(mats, {
  ss: { name: 'Нержавеющая сталь AISI 304', density: 7900, max: 1100 },
  cu: { name: 'Нелегированная медь', density: 8920, max: 1000 },
  al: { name: 'Нелегированный алюминий', density: 2700, max: 600 },
  own: { name: 'Свой материал', max: 2000 },
});
export const tasks: Record<string, string> = {
  forge: 'Нагрев перед ковкой',
  through: 'Сквозной нагрев',
  hard: 'Поверхностная закалка',
  braze: 'Пайка твёрдым припоем',
  fit: 'Нагрев под посадку',
  anneal: 'Нагрев под отжиг',
  repair: 'Ручной нагрев и демонтаж',
};
export const shapes: Record<string, string> = {
  bar: 'Пруток',
  tube: 'Труба / кольцо',
  flat: 'Пластина',
  square: 'Квадрат',
  ball: 'Шар',
  mass: 'По массе',
  skin: 'Поверхность вала',
  face: 'Плоский слой',
};
const presets: Record<string, Partial<HeatingInput>> = {
  forge: { task: 'forge', mat: 's45', shape: 'bar', d: 50, len: 260, mass: 4, measured: true, t1: 1000, time: 80, pause: 20 },
  through: { task: 'through', mat: 's35', shape: 'bar', d: 70, len: 120, t1: 900, time: 62, pause: 18 },
  hard: { task: 'hard', mat: 's45', shape: 'skin', d: 55, len: 40, layer: 1.8, t1: 850, time: 8, pause: 4 },
  braze: { task: 'braze', mat: 'cu', shape: 'mass', mass: 0.18, t1: 720, time: 12, pause: 8 },
  fit: { task: 'fit', mat: 's45', shape: 'tube', d: 90, inside: 65, len: 42, t1: 210, time: 25, pause: 10 },
  anneal: { task: 'anneal', mat: 's35', shape: 'flat', len: 140, width: 70, thick: 22, t1: 840, time: 55, pause: 20 },
  repair: { task: 'repair', mat: 's45', shape: 'mass', mass: 0.8, t1: 500, time: 24, pause: 10 },
};
const defaults = {
  warm: '',
  calibrated: false,
  prevLow: 45,
  prevHigh: 60,
  machine: 'ui-80avn',
  method: 'conversion',
  shift: 8,
  tariff: '',
  conversion: '',
  meter: '',
  task: 'forge',
  mat: 's45',
  shape: 'bar',
  d: 50,
  len: 260,
  inside: 25,
  width: 35,
  thick: 15,
  layer: 1.8,
  mass: 4,
  measured: false,
  t0: 20,
  t1: 1000,
  time: 80,
  pause: 20,
  rate: 36,
  rateMode: false,
  low: 45,
  high: 60,
  margin: 0,
  grid: 'any',
  cool: 'any',
  freq: '',
  density: 7850,
  enthalpy: 680,
  hand: false,
};
type Defaults = typeof defaults;
export type HeatingInput = {
  [K in keyof Defaults]: Defaults[K] extends boolean
    ? boolean
    : Defaults[K] extends number
      ? number | string
      : K extends 'tariff' | 'meter' | 'conversion' | 'warm' | 'freq'
        ? number | string
        : Defaults[K];
} & Record<string, string | boolean | number>;
type Values = Omit<Defaults, 'warm' | 'tariff' | 'conversion' | 'meter' | 'freq'> & {
  warm: number;
  tariff: number | null;
  conversion: number;
  meter: number;
  freq: number;
};
export const init = (id = 'forge'): HeatingInput => ({ ...defaults, ...presets[id] });
export interface DepthInput {
  state: string;
  freq: number | string;
  delta: number | string;
  mu: number | string;
  rho: number | string;
  inverse: boolean;
  /** Неокруглённая пара из предыдущего направления расчёта или из проверенной ссылки. */
  pair?: Pick<DepthResult, 'freq' | 'delta' | 'rho' | 'mu'>;
}
export type DepthResult = { state: string; freq: number; delta: number; mu: number; rho: number; inverse: boolean; matches: Machine['fam'][] };
export type HeatingResult = Exclude<ReturnType<typeof solve>, InputError>;
export type Candidate = HeatingResult['choices'][number];
export type OfferKind = 'min' | 'best' | 'both' | 'grow';

const rows = [
  [0.09, 0, 46.5, 95.46, 148.2, 205.2, 265.4, 339.1, 419.1, 531.74, 629.3, 704.2, 780.9, 850.4],
  [0.3, 0, 46.9, 95.9, 150.7, 206.4, 267.5, 340.8, 420.8, 550.6, 628.1, 698.8, 768.3, 841.6],
  [0.54, 0, 47.3, 95.9, 151.6, 208.9, 268.4, 343.3, 422.9, 547.7, 620.1, 689.2, 760.8, 831.5],
  [0.61, 0, 47.7, 96.3, 152.8, 209.8, 269.2, 343.7, 423.7, 542.2, 616.7, 686.7, 757.4, 820.6],
];
function h(key: string, t: number) {
  const m = mats[key];
  const carbon = m.c;
  if (carbon) {
    const j = rows.findIndex((r) => r[0] >= carbon),
      b = rows[j],
      a = rows[j - 1],
      k = Math.min(11, Math.floor(t / 100)) + 1;
    const H = (r: number[]) => r[k] + (r[k + 1] - r[k]) * (t / 100 - k + 1);
    return H(a) + ((H(b) - H(a)) * (carbon - a[0])) / (b[0] - a[0]);
  }
  if (key === 'ss') return (450 * t + 0.14 * t * t - (2.91e-4 * t ** 3) / 3 + (1.34e-7 * t ** 4) / 4) / 1000;
  const [A, B, C, D, E, M] =
    key === 'cu' ? [17.72891, 28.0987, -31.25289, 13.97243, 0.068611, 0.063546] : [28.0892, -5.414849, 8.560423, 3.42737, -0.277375, 0.0269815386];
  const z = Math.max(0.298, (t + 273.15) / 1000);
  return (
    (A * z +
      (B * z * z) / 2 +
      (C * z ** 3) / 3 +
      (D * z ** 4) / 4 -
      E / z +
      Math.min(0, (t + 273.15) / 1000 - 0.298) * (A + B * z + C * z * z + D * z ** 3 + E / z ** 2)) /
    M
  );
}
export function number(s: unknown) {
  if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
  const str = String(s ?? '')
    .trim()
    .replace(/[\u00a0\u202f]/g, ' ');
  if (!/^(?:(?:\d+|\d{1,3}(?: \d{3})+)(?:[.,]\d{1,20})?|[.,]\d{1,20})$/.test(str)) return NaN;
  return Number(str.replace(/ /g, '').replace(',', '.'));
}
export function fmt(n: number, q = 2) {
  if (!Number.isFinite(n)) return '—';
  if (n > 0 && n < 0.5 * 10 ** -q) return '< ' + (10 ** -q).toFixed(q).replace('.', ',');
  return n.toLocaleString('ru-RU', { maximumFractionDigits: q });
}
const limits: Record<string, Band> = {
  shift: [0.1, 24],
  tariff: [0, 100000],
  conversion: [1, 100],
  meter: [0.000001, 100000],
  avg: [0.001, 100000],
  seconds: [0.01, 86400],
  d: [0.1, 5000],
  len: [0.1, 20000],
  inside: [0.01, 4999.99],
  width: [0.1, 5000],
  thick: [0.01, 2000],
  layer: [0.01, 2000],
  mass: [0.00001, 100000],
  t0: [20, 1999],
  t1: [20, 2000],
  time: [0.01, 86400],
  pause: [0, 86400],
  rate: [0.01, 360000],
  low: [1, 100],
  high: [1, 100],
  margin: [0, 100],
  freq: [0.01, 5000],
  density: [100, 30000],
  enthalpy: [0.01, 10000],
  rho: [0.001, 1000],
  mu: [1, 100000],
  delta: [0.001, 1000],
};
limits.warm = limits.layer;
export const dims: Record<string, string[]> = {
  square: ['width', 'len'],
  ball: ['d'],
  bar: ['d', 'len'],
  tube: ['d', 'inside', 'len'],
  flat: ['width', 'thick', 'len'],
  mass: ['mass'],
  skin: ['d', 'len', 'layer'],
  face: ['width', 'thick', 'len', 'layer'],
};
// Один ориентир для согласования индуктора, не уставка и не расчёт резонанса.
// Частоты в кГц, размеры в мм. Рабочий диапазон каждой версии проверяется отдельно.
export function trialCriterion(s: Values): Criterion {
  const sh = s.shape,
    steel = mats[s.mat].c,
    op = s.task;
  if (s.freq) return { type: 'manual', f: s.freq };
  if (sh === 'mass') return { type: 'mass' };
  if (op === 'braze' || op === 'repair') return { type: op };
  if (!steel) return { type: 'properties' };
  const { rho, mu } = prop.hot;
  if (op === 'hard') {
    if (steel < 0.35 || s.t1 < 770 || s.t1 > 1050) return { type: 'temperature' };
    const h = s.layer;
    // Запас по размерам для поверхностной закалки массивной детали.
    const room = sh === 'skin' ? Math.min(s.d / 4, s.len / 2) : Math.min(s.thick, s.width, s.len) / 2;
    if (room < 1.2 * h) return { type: 'geometry' };
    const target = 1.5 * h;
    return { type: 'case', target, ideal: needed(target, rho, mu), lo: needed(Math.min(room, 2 * h), rho, mu), hi: needed(1.2 * h, rho, mu), room };
  }
  // Для холодной стали проницаемость неизвестна, нижняя граница — только ориентир.
  if (op === 'fit') {
    if (sh !== 'tube') return { type: 'ring' };
    const wall = (s.d - s.inside) / 2;
    if (s.t1 >= 770) return { type: 'temperature' };
    return { type: 'seat', wall };
  }
  if (s.t1 < 770) return { type: 'temperature' };
  if (sh === 'tube' || sh === 'ball') return { type: sh };
  // Для сплошного сечения ищем нижнюю частоту без взаимной компенсации токов.
  const room = sh === 'bar' ? s.d / 4 : sh === 'square' ? s.width / 4 : Math.min(s.thick, s.width) / 2;
  return { type: 'solid', room, lo: needed(room, rho, mu), hi: Infinity };
}
export function trialFrequency(s: Values, m: Machine): Frequency {
  const c = trialCriterion(s),
    first = m.b[0];
  const unavailable = (reason: string): Frequency => ({ band: first, kind: 'none', reason, f: null, rank: 0 });
  if (c.type === 'manual') {
    const band = m.b.find((b) => within(c.f, b));
    return band ? { band, kind: 'manual', f: c.f, rank: 0 } : unavailable('outside');
  }
  if (c.type === 'seat') {
    const f = first[0],
      delta = skin(f, prop.cold.rho, prop.cold.mu);
    if (c.wall < 2 * delta) return unavailable('tube');
    return { band: first, kind: 'seat', f, rank: 0 };
  }
  if (c.type !== 'case' && c.type !== 'solid') return unavailable(c.type);
  const options: Frequency[] = [];
  for (const band of m.b) {
    const lo = Math.max(band[0], c.lo),
      hi = Math.min(band[1], c.hi);
    if (lo > hi + 1e-9) continue;
    // Округление до кГц, в узком пересечении — до десятой.
    let f = null;
    for (const unit of [1, 10]) {
      const low = Math.ceil(lo * unit - 1e-8),
        high = Math.floor(hi * unit + 1e-8);
      if (low <= high) {
        f = Math.max(low, Math.min(high, Math.round((c.ideal || lo) * unit))) / unit;
        break;
      }
    }
    if (f == null) continue;
    const rank = c.ideal ? Math.abs(Math.log(f / c.ideal)) : f;
    options.push({
      kind: c.type,
      band,
      f,
      rank,
      ideal: c.ideal,
      room: c.room,
      target: c.target,
      edge: c.ideal != null && !within(c.ideal, band),
      limited: c.ideal != null && c.room < (c.target ?? 0),
    });
  }
  return options.sort((a, b) => a.rank - b.rank)[0] || unavailable('outside');
}
/* end:trial-frequency */

export const prop: Record<string, { name: string; rho: number; mu: number }> = {
  hot: { name: 'Сталь выше точки Кюри', rho: 1, mu: 1 },
  cold: { name: 'Сталь при 20 °C · пример', rho: 0.16, mu: 40 },
  ss: { name: 'Сталь AISI 304 при 20 °C', rho: 0.73, mu: 1 },
  cu: { name: 'Медь при 20 °C', rho: 0.01724, mu: 1 },
  al: { name: 'Алюминий при 20 °C', rho: 0.0265, mu: 1 },
  custom: { name: 'Свои значения', rho: 1, mu: 1 },
};
export function skin(f: number, rho: number, mu: number) {
  return 1000 * Math.sqrt((rho * 1e-6) / (Math.PI * 4e-7 * Math.PI * mu * f * 1000));
}
export function needed(delta: number, rho: number, mu: number) {
  return (rho * 1e-6) / (Math.PI * 4e-7 * Math.PI * mu * (delta / 1000) ** 2 * 1000);
}
function test(obj: Record<string, unknown>, ks: string[]): InputError | undefined {
  for (const key of ks) {
    const [lo, hi] = limits[key],
      x = number(obj[key]);
    if (!Number.isFinite(x) || x < lo || x > hi) return { key, error: 'Введите число от ' + fmt(lo, 6) + ' до ' + fmt(hi) + '.' };
    obj[key] = x;
  }
}
const within = (x: number, ab: number[]) => x >= ab[0] && x <= ab[1];
export const catalogPoints = [...new Set(machines.flatMap((m) => m.b.flat()))].sort((a, b) => a - b);

/** Показываем, с какой стороны от паспортной границы находится значение. */
export function frequencyText(f: number) {
  if (!Number.isFinite(f) || f <= 0) return '—';
  const precision = Math.max(2, Math.min(14, Math.ceil(-Math.log10(f)) + 2));
  const near = catalogPoints.find((n) => Math.abs(f - n) < 0.005 && f !== n);
  if (near !== undefined && (+f.toFixed(precision) === near || Math.abs(f - near) < 0.001)) {
    for (let i = 3; i <= 14; i++) {
      const rounded = +f.toFixed(i);
      if (rounded !== near && Math.abs(rounded - f) < Math.abs(f - near) * 0.01) return fmt(f, i);
    }
    return (f < near ? 'чуть ниже ' : 'чуть выше ') + fmt(near);
  }
  return fmt(f, precision);
}

export function canInvertDepth(result: DepthResult) {
  return result.inverse ? within(result.freq, limits.freq) : within(result.delta, limits.delta);
}

export function validDepthPair(freq: number, delta: number, rho: number, mu: number) {
  return freq > 0 && delta > 0 && Math.abs(skin(freq, rho, mu) / delta - 1) < 8 * Number.EPSILON;
}

export function depth(s: DepthInput): DepthResult | InputError {
  const { pair, ...input } = s;
  const p = { ...input, freq: number(s.freq), delta: number(s.delta), mu: number(s.mu), rho: number(s.rho) },
    err = test(p, ['rho', 'mu', p.inverse ? 'delta' : 'freq']);
  if (err) return err;
  if (
    pair &&
    pair.rho === p.rho &&
    pair.mu === p.mu &&
    (p.inverse ? p.delta === pair.delta : p.freq === pair.freq) &&
    validDepthPair(pair.freq, pair.delta, p.rho, p.mu)
  ) {
    p.freq = pair.freq;
    p.delta = pair.delta;
  } else if (p.inverse) {
    // Только при обращении формулы убираем погрешность вычислений у границ серии.
    const f = needed(p.delta, p.rho, p.mu);
    p.freq = catalogPoints.find((n) => Math.abs(f - n) <= 8 * Number.EPSILON * n) ?? f;
  } else p.delta = skin(p.freq, p.rho, p.mu);
  const matches = [...new Set(machines.filter((m) => m.b.some((b) => within(p.freq, b))).map((m) => m.fam))];
  return { ...p, matches };
}
function area(s: Values) {
  const { d, inside, width, thick, shape } = s,
    layer = s.warm || s.layer;
  switch (shape) {
    case 'bar':
      return (Math.PI * d * d) / 4;
    case 'tube':
      return (Math.PI * (d * d - inside * inside)) / 4;
    case 'flat':
      return width * thick;
    case 'square':
      return width * width;
    case 'ball':
      return (Math.PI * d ** 3) / 6;
    case 'face':
      return width * layer;
    case 'skin':
      return Math.PI * layer * (d - layer);
    default:
      return 0;
  }
}
export function allowed(task: string) {
  return task === 'hard' ? ['skin', 'face', 'mass'] : ['bar', 'tube', 'flat', 'square', 'ball', 'mass'];
}
export function solve(input: HeatingInput) {
  const raw = { ...input },
    mat = mats[input.mat],
    sh = input.shape,
    op = input.task;
  if (!Object.hasOwn(mats, input.mat) || !Object.hasOwn(tasks, op) || !allowed(op).includes(sh))
    return { key: 'shape', error: 'Проверьте материал и форму заготовки.' };
  const hasD = dims[sh].includes('d'),
    isVol = sh !== 'mass',
    own = raw.mat === 'own',
    byHand = own || raw.hand;
  if (!isVol) raw.measured = false;
  const specified = String(raw.freq ?? '').trim() !== '';
  if (raw.method === 'meter') raw.conversion = '';
  else raw.meter = '';
  for (const k of ['conversion', 'meter', 'tariff']) if (String(raw[k] ?? '').trim() === '') raw[k] = '';
  const has = (k: string) => String(raw[k] ?? '').trim() !== '';
  const keys = [
    'shift',
    ...['tariff', 'conversion', 'meter'].filter(has),
    ...dims[sh],
    ...(raw.measured ? ['mass'] : []),
    ...(own && isVol ? ['density'] : []),
    't0',
    't1',
    'time',
    raw.rateMode ? 'rate' : 'pause',
    'low',
    'high',
    'margin',
    ...(specified ? ['freq'] : []),
    ...(byHand ? ['enthalpy'] : []),
  ];
  if (op === 'hard' && isVol && has('warm')) keys.push('warm');
  else raw.warm = '';
  const err = test(raw, keys);
  if (err) return err;
  // После проверки активные числовые поля разобраны. Неактивные могут содержать старый ввод.
  const s: Values = {
    ...defaults,
    ...Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, k in limits ? number(v) : v])),
    task: op,
    shape: sh,
    mat: input.mat,
    grid: input.grid,
    cool: input.cool,
    method: input.method,
    machine: input.machine,
    measured: raw.measured,
    hand: raw.hand,
    rateMode: raw.rateMode,
    calibrated: raw.calibrated,
    tariff: has('tariff') ? number(raw.tariff) : null,
    conversion: number(raw.conversion),
    meter: number(raw.meter),
    freq: specified ? number(raw.freq) : 0,
    warm: has('warm') ? number(raw.warm) : 0,
  };
  if (!['any', '220', '380'].includes(s.grid) || !['any', 'встроенное', 'внешнее'].includes(s.cool))
    return { key: 'grid', error: 'Выберите питание и охлаждение из списка.' };
  const fail = (key: string, error: string) => ({ key, error });
  if (sh === 'tube' && s.inside >= s.d) return fail('inside', 'Внутренний диаметр должен быть меньше наружного.');
  if (sh === 'skin' && 2 * s.layer >= s.d) return fail('layer', 'Глубина закалки должна быть меньше радиуса вала.');
  if (sh === 'face' && s.layer >= s.thick) return fail('layer', 'Глубина закалки должна быть меньше толщины пластины.');
  if (s.warm && (s.warm < s.layer || s.warm >= (sh === 'skin' ? s.d / 2 : s.thick)))
    return fail(
      'warm',
      'Для расчёта энергии укажите слой не меньше глубины закалки и меньше ' + (sh === 'skin' ? 'радиуса вала.' : 'толщины пластины.'),
    );
  if (s.t1 <= s.t0) return fail('t1', 'Конечная температура должна быть выше начальной.');
  if (s.t1 > mat.max) return fail('t1', 'Для этого материала расчёт ограничен температурой ' + mat.max + ' °C.');
  if (s.low > s.high) return fail('low', 'Нижняя граница передачи не может превышать верхнюю.');
  const pause = s.rateMode ? 3600 / s.rate - s.time : s.pause;
  if (pause < -1e-8) return fail('rate', 'При одном посте заданный нагрев дольше такта. Уменьшите выпуск или время нагрева.');
  const full = s.time + Math.max(0, pause),
    pv = (s.time / full) * 100;
  const density = mat.density || s.density,
    geo = isVol ? (area(s) * (sh === 'ball' ? 1 : s.len) * density) / 1e9 : null;
  const mass = s.measured || geo === null ? s.mass : geo;
  if (mass < 0.00001 || mass > 100000) return fail(dims[sh][0], 'Проверьте размеры в мм. Расчётная масса выходит за пределы 0,01 г – 100 т.');
  if (s.measured && geo !== null && Math.abs(mass / geo - 1) > 0.1)
    return fail('mass', 'По размерам получается ' + fmt(geo, 5) + ' кг. Расхождение больше 10 %. Проверьте размеры или выберите «По массе».');
  const dh = byHand ? s.enthalpy : h(s.mat, s.t1) - h(s.mat, s.t0);
  const q = mass * dh,
    pMetal = q / s.time,
    pMin = (pMetal * 100) / s.high,
    pMax = (pMetal * 100) / s.low;
  const factor = 1 + s.margin / 100,
    lo = pMin * factor,
    hi = pMax * factor;
  const bulk = ['forge', 'through', 'anneal'].includes(op),
    manual = op === 'repair';
  let families = bulk ? ['АВН'] : manual ? ['ЛН'] : op === 'braze' ? ['АВВ', 'АВЗ'] : op === 'fit' ? ['АВЗ', 'АВН', 'АВВ'] : ['АВЗ', 'АВВ', 'АВН'];
  if (op === 'hard' && sh !== 'mass' && !s.freq) {
    families = s.layer < 1.5 ? ['АВВ', 'АВЗ', 'АВН'] : s.layer > 3 ? ['АВН', 'АВЗ', 'АВВ'] : ['АВЗ', 'АВВ', 'АВН'];
  }
  const warnings = [],
    blocks = [];
  if (s.calibrated)
    warnings.push('В расчёте использована доля передачи по одному пробному нагреву. Для других индукторов и режимов результат требует проверки.');
  if (full > 3600 * s.shift) warnings.push('За заданное рабочее время полный цикл с паузой не поместится.');
  if (pv > 80 + 1e-6)
    blocks.push(
      'Включение занимает ' +
        fmt(pv, 1) +
        ' % цикла. В каталоге указано 80 %. Заложите паузу минимум ' +
        fmt(Math.ceil(s.time * 25 - 1e-8) / 100, 2) +
        ' с или согласуйте другой режим.',
    );
  if (s.time < 1 || s.time > 99)
    blocks.push('У рассматриваемых установок штатный таймер рассчитан на 1–99 с. Уточните управление циклом у инженера.');
  if (op === 'hard' && (!mat.c || mat.c < 0.35))
    blocks.push('Для этой марки сначала подтвердите закаливаемость, исходное состояние и требуемую твёрдость. Расчёт энергии остаётся доступен.');
  if (op === 'hard' && mat.c && (s.t1 < 750 || s.t1 > 1050))
    blocks.push('Температура вне принятого для предварительного подбора интервала 750–1050 °C. Режим закалки нужно согласовать с технологом.');
  if (own) warnings.push('Расчёт по вашим свойствам. Проверьте пригодность материала для индукционного нагрева и температуру солидуса.');
  if (!mat.c && s.low === 45 && s.high === 60)
    warnings.push('Для этого материала 45–60 % — только сценарий. Введите коэффициенты по испытаниям вашей детали.');
  if (s.task === 'hard') warnings.push('Считаем энергию нагреваемого слоя. Твёрдость и глубину закалки проверяют после охлаждения на образце.');
  if (s.task === 'braze') warnings.push('Учтите массу обеих нагреваемых частей. Для разных металлов и припоя нужен раздельный тепловой баланс.');
  if (s.task === 'anneal') warnings.push('В расчёте только подъём температуры. Выдержку, потери и медленное охлаждение рассчитывают отдельно.');
  if (op === 'fit' || manual) warnings.push('Уточните допустимую температуру узла, доступ для индуктора и отвод тепла в соседние детали.');
  if (bulk) warnings.push('Время прогрева сердцевины проверьте на образце. Для выравнивания температуры может потребоваться выдержка.');
  if (sh === 'ball') warnings.push('Для шара проверьте форму индуктора и прогрев центра на образце.');
  if (sh === 'mass') warnings.push('Известна только масса зоны. Для проверки габаритов индуктора нужен чертёж.');
  if (sh === 'flat' || sh === 'face') warnings.push('Для плоской зоны проверяют расстояние до индуктора и нагрев кромок.');
  const common = [...blocks];
  const plan = Math.floor((3600 * s.shift) / full + 1e-9);
  const atOutput = [q / 36 / s.high, q / 36 / s.low];
  let energy: number[] | null = null,
    cost: number[] | null = null;
  if (has('meter')) {
    if (s.meter + 1e-10 < q / 3600) return fail('meter', 'Расход из сети меньше энергии в металле. Проверьте единицы или показания счётчика.');
    if (s.meter + 1e-10 < atOutput[0])
      return fail(
        'meter',
        'Даже при лучшей передаче расчётная энергия на выходе превышает расход из сети. Проверьте замер и долю передачи в металл.',
      );
    if (s.meter + 1e-10 < atOutput[1])
      warnings.push('Замер расхода совместим только с частью диапазона передачи. Проверьте нижнюю границу по пробному нагреву.');
    energy = [s.meter, s.meter];
  } else if (has('conversion')) energy = atOutput.map((x) => (100 * x) / s.conversion);
  const tariff = s.tariff;
  if (energy && tariff !== null) cost = energy.map((x) => x * tariff);
  const list = machines.filter((m) => families.includes(m.fam));
  const byGrid = list.filter((m) => s.grid === 'any' || +s.grid === m.v);
  const byCool = byGrid.filter((m) => !manual || s.cool === 'any' || s.cool === m.cool);
  const byFreq = byCool.filter((m) => !s.freq || m.b.some((b) => within(s.freq, b)));
  const byDia = byFreq.filter((m) => !hasD || !m.d.length || within(s.d, m.d));
  const validZone = byDia.filter((m) => lengthOK(s, m) && (!m.seat || sh !== 'tube' || within(s.d, m.seat)));
  const byPower = validZone.filter((m) => m.p + 1e-8 >= lo);
  const pool = byPower
    .map((m) => {
      const point = trialFrequency(s, m),
        band = point.band;
      const need = (100 * pMetal * factor) / m.p;
      return { ...m, band, point, flaws: [] as string[], ...production({ s, q, dh, hi, lo, pause: Math.max(0, pause) }, m), need };
    })
    .filter((m) => m.point.reason !== 'outside');
  pool.sort(
    (a, b) =>
      +b.robust - +a.robust ||
      families.indexOf(a.fam) - families.indexOf(b.fam) ||
      a.p - b.p ||
      a.point.rank - b.point.rank ||
      a.key.localeCompare(b.key),
  );
  if (!byGrid.length) blocks.push('Для этой задачи в отобранных сериях нет исполнения на ' + s.grid + ' В. Проверьте питание.');
  else if (!byCool.length) blocks.push('В каталоге нет сочетания выбранной сети и охлаждения. Снимите ограничение по охлаждению, если это возможно.');
  else if (!byFreq.length)
    blocks.push(
      'Частота ' + frequencyText(s.freq) + ' кГц вне доступных диапазонов для этой задачи и сети. Уточните частоту или оставьте поле пустым.',
    );
  else if (!byDia.length)
    blocks.push(
      'Диаметр ' + fmt(s.d) + ' мм выходит за типовые размеры выбранных установок. Проверьте возможность изготовления специального индуктора.',
    );
  else if (!validZone.length) blocks.push('Зона нагрева выходит за типовые размеры. Подбор индуктора требует чертежа.');
  else if (byPower.length && !pool.length) {
    blocks.push(
      op === 'hard'
        ? 'Для заданной глубины закалки у подходящих по мощности и размерам моделей нет частоты в расчётном интервале. Передайте чертёж и требования к твёрдости инженеру.'
        : 'Для этого сечения в доступных исполнениях не удалось выбрать пробную частоту. Нужна проверка индуктора и источника питания.',
    );
  } else if (!pool.length) {
    const cap = Math.max(...validZone.map((x) => x.p));
    blocks.push(
      'Даже при передаче ' +
        fmt(s.high) +
        ' % нужно ' +
        fmt(lo, 2) +
        ' кВт с учётом запаса. Максимум после отбора — ' +
        fmt(cap) +
        ' кВт. При этой мощности только на передачу энергии с тем же запасом потребуется от ' +
        fmt(Math.ceil(((q * 100 * factor) / s.high / cap) * 10) / 10, 1) +
        ' с.',
    );
  }
  if (s.freq && op === 'hard') warnings.push('Задана частота для подбора. Проверьте её соответствие требуемому слою на образце.');
  return {
    s,
    mat,
    op,
    sh,
    geo,
    mass,
    common,
    energy,
    cost,
    atOutput,
    plan,
    density,
    dh,
    q,
    full,
    pause: Math.max(pause, 0),
    rate: 3600 / full,
    pv,
    pMetal,
    pMin,
    pMax,
    lo,
    hi,
    byHand,
    hasD,
    bulk,
    manual,
    families,
    blocks,
    warnings,
    choices: blocks.length ? [] : pool,
  };
}
// Оценки по номинальной выходной мощности. Входная энергия учитывается отдельно.
function production(r: { s: Values; q: number; dh: number; hi: number; lo: number; pause: number }, m: Machine) {
  const f = (100 * r.q) / (m.p * r.s.high),
    l = (100 * r.q) / (m.p * r.s.low);
  const cycle = (t: number) => t + Math.max(r.pause, t * (100 / m.pv - 1));
  const good = f >= m.tmin - 1e-8 && l <= m.tmax + 1e-8;
  const hour = (t: number) => 3600 / cycle(t);
  const count = (t: number) => Math.floor(hour(t) * r.s.shift + 1e-9);
  const mass = (t: number) => (m.p * r.s.time * t) / 100 / (r.dh * (1 + r.s.margin / 100));
  const feasible = l < m.tmin - 1e-8 || f > m.tmax + 1e-8 ? null : [count(Math.min(l, m.tmax)), count(Math.max(f, m.tmin))];
  return {
    fast: f,
    slow: l,
    good,
    feasible,
    short: f < m.tmin - 1e-8,
    long: l > m.tmax + 1e-8,
    perHour: [hour(l), hour(f)],
    perShift: [count(l), count(f)],
    cycle: [cycle(f), cycle(l)],
    cap: [mass(r.s.low), mass(r.s.high)],
    need: (r.hi * r.s.low) / m.p,
    robust: m.p + 1e-8 >= r.hi,
    possible: m.p + 1e-8 >= r.lo,
  };
}
export function checkModel(r: HeatingResult, m: Machine): Candidate {
  const t = r.s,
    flaws = [...r.common];
  if (!r.families.includes(m.fam)) flaws.push('Для выбранной операции в первую очередь рассматриваем серию ' + r.families.join(' или ') + '.');
  if (t.grid !== 'any' && Number(t.grid) !== m.v) flaws.push('Требуется питание ' + m.v + ' В. Указана сеть ' + t.grid + ' В.');
  if (r.manual && t.cool !== 'any' && m.cool !== t.cool) flaws.push('Требуется другое исполнение по охлаждению.');
  if (t.freq && !m.b.some((b) => within(t.freq, b))) flaws.push('Заданная частота не входит в диапазон этой установки.');
  if (r.hasD && m.d.length && !within(t.d, m.d)) flaws.push('Диаметр вне типового диапазона ' + m.d.join('–') + ' мм. Нужна проверка индуктора.');
  if (!lengthOK(t, m)) flaws.push('Длина зоны выходит за типовой диапазон этой модели.');
  if (m.seat && t.shape === 'tube' && !within(t.d, m.seat)) flaws.push('Диаметр посадки вне типового диапазона ' + m.seat.join('–') + ' мм.');
  const p = production(r, m);
  if (!p.possible)
    flaws.push(
      'При передаче ' + fmt(t.high) + ' % для заданного времени и запаса требуется ' + fmt(r.lo, 2) + ' кВт. У этой модели ' + fmt(m.p) + ' кВт.',
    );
  const point = trialFrequency(t, m);
  if (!t.freq && point.reason === 'outside' && r.families.includes(m.fam))
    flaws.push('Диапазон установки не пересекается с расчётным интервалом для этой детали. Нужна проверка технолога.');
  return { ...m, band: point.band, point, ...p, flaws };
}
function lengthOK(t: Values, m: Machine) {
  return ['mass', 'ball'].includes(t.shape) || !m.zone || within(t.len, m.zone);
}
export function roles(r: HeatingResult) {
  const best = r.choices.find((m) => m.robust);
  const sorted = [...r.choices].sort((a, b) => a.p - b.p);
  const minimum = sorted[0];
  if (!minimum) return [];
  const offers: { kind: OfferKind; m: Candidate }[] = [];
  if (!best || minimum.p < best.p) offers.push({ kind: 'min', m: minimum });
  if (best) {
    offers.push({ kind: offers.length ? 'best' : 'both', m: best });
    const next = sorted.find(
      (m) =>
        m.robust &&
        m.p > best.p &&
        m.fam === best.fam &&
        m.v === best.v &&
        (!m.cool || m.cool === best.cool) &&
        m.band[0] === best.band[0] &&
        m.band[1] === best.band[1] &&
        m.good &&
        best.good &&
        m.perShift[0] > best.perShift[0] &&
        m.perShift[0] > r.plan,
    );
    if (next) offers.push({ kind: 'grow', m: next });
  }
  return offers;
}
export function trial(r: HeatingResult, avg: unknown, seconds: unknown) {
  const s = { avg: number(avg), seconds: number(seconds) },
    err = test(s, ['avg', 'seconds']);
  if (err) return err;
  const transfer = (100 * r.q) / (s.avg * s.seconds);
  if (transfer < 1 - 1e-10 || transfer > 100 + 1e-10)
    return {
      key: 'transfer',
      error: 'Получилось ' + fmt(transfer, 4) + ' %. Проверьте массу, температуру и среднюю выходную мощность за время нагрева.',
    };
  return { transfer: Math.max(1, Math.min(100, Math.round(transfer * 1e7) / 1e7)) };
}
