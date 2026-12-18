/** Калькулятор металла, редакция 6 от 16.12.2026. Размеры в мм, плотность в кг/м³, масса в кг. */
export type Dimensions = Record<string, number>;
type Shape = { id: string; name: string; fields: string[]; solve: string[]; section: string; defaults?: Dimensions; note?: string };
export type Profile = {
  id: string;
  shape: string;
  params: Dimensions;
  kgPerM: number;
  rho: number;
  area: number;
  designation: string;
  standard: string;
  series: string;
  table: number;
  nominal?: boolean;
  byAgreement?: boolean;
  illustrativeSlope?: boolean;
};
export type ElementRange = { raw: string; symbol: string; mode: string; element: string };
type Pairs = [string, string][];
export type Process = {
  label: string;
  title: string;
  steps: Pairs;
  controls: Pairs;
  forms: string;
  views?: Record<string, string>;
  tip: string;
  options?: Pairs;
  case?: { title: string; intro: string; values: Pairs; note: string };
};
export type MetalGrade = {
  id: string;
  grade: string;
  group: string;
  groupName: string;
  subgroup: string;
  order: number;
  section: string;
  aliases: string[];
  localAliases?: string[];
  standardName: string;
  density: number | null;
  densityBasis: string;
  chem: ElementRange[];
  analogs: { labels: string; status: string; note: string; unverified?: string }[];
  notes: string;
  technology: Process;
  application: string;
  applicationBasis: string;
  wall?: { thickness: string; C: string; Si: string }[];
};
export type MetalData = {
  materials: MetalGrade[];
  groups: Record<string, string>;
  processForms: Record<string, Record<string, [string, string, string]>>;
  processVariants: Record<string, Partial<Process>>;
};
export type Sortament = { records: Profile[]; standards: Record<string, { name: string }> };

const pi = Math.PI;
export const dims: Record<string, [string, string, number]> = {
  D: ['Наружный диаметр', 'мм', 50],
  d: ['Внутренний / верхний диаметр', 'мм', 20],
  a: ['Сторона / основание a', 'мм', 50],
  b: ['Ширина / основание b', 'мм', 30],
  h: ['Высота сечения', 'мм', 80],
  t: ['Толщина стенки', 'мм', 4],
  s: ['Толщина полки', 'мм', 6],
  L: ['Длина', 'мм', 1000],
  H: ['Высота детали', 'мм', 50],
  R: ['Радиус по оси отвода', 'мм', 100],
  angle: ['Угол отвода', '°', 90],
  db: ['Диаметр крепёжного отверстия', 'мм', 8],
  B: ['Диаметр окружности отверстий', 'мм', 75],
  holes: ['Крепёжных отверстий', 'шт.', 4],
};
const prism = (A: number, P: number, L: number) => ({ V: A * L, S: P * L + 2 * A, A, developed: L });
export const shapes: Shape[] = [
  { id: 'tube', name: 'Труба круглая', fields: ['D', 't', 'L'], solve: ['L', 'D', 't'], section: 'tube' },
  {
    id: 'rebar',
    name: 'Арматура',
    fields: ['D', 'L'],
    solve: ['L', 'D'],
    section: 'circle',
    note: 'Геометрический расчёт по номинальному диаметру. Для периодического профиля итоговую массу проверяют по сортаменту и документам партии.',
  },
  { id: 'square', name: 'Квадрат', fields: ['a', 'L'], solve: ['L', 'a'], section: 'square' },
  { id: 'round', name: 'Круг / пруток', fields: ['D', 'L'], solve: ['L', 'D'], section: 'circle' },
  { id: 'strip', name: 'Лента / полоса', fields: ['b', 't', 'L'], solve: ['L', 'b', 't'], section: 'rectangle' },
  { id: 'sheet', name: 'Лист / плита', fields: ['b', 't', 'L'], solve: ['L', 'b', 't'], section: 'rectangle' },
  {
    id: 'elbow',
    name: 'Отвод',
    fields: ['D', 't', 'R', 'angle'],
    solve: ['R', 'D', 't'],
    section: 'elbow',
    note: 'Трубный отвод постоянного круглого сечения. Радиус задаётся по оси трубы; утонение и овальность после гибки не учтены.',
  },
  {
    id: 'profile',
    name: 'Труба профильная',
    fields: ['b', 'h', 't', 'L'],
    solve: ['L', 'b', 'h', 't'],
    section: 'profile',
    note: 'Геометрия без радиусов углов. Масса стандартной профильной трубы отличается из-за скруглений и допусков.',
  },
  {
    id: 'angle',
    name: 'Уголок',
    fields: ['a', 'b', 't', 'L'],
    solve: ['L', 'a', 'b', 't'],
    section: 'angle',
    note: 'Геометрия с прямыми углами, без скруглений и уклона полок; это не табличная масса профиля по ГОСТ.',
  },
  {
    id: 'flange',
    name: 'Фланец плоский',
    fields: ['D', 'd', 'H', 'holes', 'db', 'B'],
    solve: ['H', 'D', 'd'],
    section: 'flange',
    defaults: { D: 100, d: 40, H: 12 },
    note: 'Плоский кольцевой фланец с равномерными сквозными отверстиями. Без ступицы, фасок, проточек и уплотнительных выступов.',
  },
  {
    id: 'channel',
    name: 'Швеллер',
    fields: ['b', 'h', 't', 's', 'L'],
    solve: ['L', 'b', 'h', 't', 's'],
    section: 'channel',
    note: 'Геометрия с параллельными полками, без радиусов. Для стандартного горячекатаного швеллера нужна табличная масса выбранной серии.',
  },
  {
    id: 'beam',
    name: 'Балка / двутавр',
    fields: ['b', 'h', 't', 's', 'L'],
    solve: ['L', 'b', 'h', 't', 's'],
    section: 'beam',
    note: 'Геометрия с параллельными полками, без радиусов. Серию и табличную массу стандартного двутавра проверяйте по сортаменту.',
  },
  {
    id: 'hex',
    name: 'Шестигранник',
    fields: ['a', 'L'],
    solve: ['L', 'a'],
    section: 'hex',
    note: 'Размер a — расстояние между параллельными гранями, «под ключ».',
  },
  { id: 'rectangle', name: 'Прямоугольник', fields: ['b', 'h', 'L'], solve: ['L', 'b', 'h'], section: 'rectangle' },
  {
    id: 'trapezoid',
    name: 'Трапеция',
    fields: ['a', 'b', 'h', 'L'],
    solve: ['L', 'a', 'b', 'h'],
    section: 'trapezoid',
    note: 'Призма с равнобедренной трапецией в сечении. При расчёте площади поверхности боковые стороны приняты равными.',
  },
  { id: 'ring', name: 'Кольцо / втулка', fields: ['D', 'd', 'H'], solve: ['H', 'D', 'd'], section: 'ring' },
  { id: 'sphere', name: 'Шар', fields: ['D'], solve: ['D'], section: 'sphere' },
  {
    id: 'cone',
    name: 'Конус усечённый',
    fields: ['D', 'd', 'H'],
    solve: ['H', 'D', 'd'],
    section: 'cone',
    defaults: { d: 0 },
    note: 'При нулевом диаметре верхнего основания получается полный конус.',
  },
];
export function shape(id: string) {
  const sh = shapes.find((s) => s.id === id);
  if (!sh) throw Error('Выберите форму изделия.');
  return sh;
}
export function defaults(id: string): Dimensions {
  const s = shape(id);
  return Object.fromEntries(s.fields.map((k) => [k, s.defaults?.[k] ?? dims[k][2]]));
}
export function geometry(id: string, p: Dimensions) {
  const sh = shape(id);
  for (const k of sh.fields) {
    const x = p[k];
    if (!Number.isFinite(x) || x < 0 || x > 1e8) throw Error('Проверьте поле «' + dims[k][0] + '».');
    if (!['d', 'holes', 'db', 'B'].includes(k) && x === 0) throw Error('Размер «' + dims[k][0] + '» должен быть больше нуля.');
  }
  const { D, d, a, b, h, t, s, L, H, R, angle, db, B, holes } = p;
  let A, P;
  if (['round', 'rebar'].includes(id)) {
    A = (pi * D * D) / 4;
    P = pi * D;
  }
  if (id === 'square') {
    A = a * a;
    P = 4 * a;
  }
  if (['strip', 'sheet'].includes(id)) {
    A = b * t;
    P = 2 * (b + t);
  }
  if (id === 'rectangle') {
    A = b * h;
    P = 2 * (b + h);
  }
  if (['tube', 'elbow'].includes(id)) {
    if (2 * t >= D) throw Error('Толщина стенки должна быть меньше половины наружного диаметра.');
    A = pi * t * (D - t);
    P = 2 * pi * (D - t);
    if (id === 'elbow') {
      if (R <= D / 2) throw Error('Радиус по оси отвода должен быть больше половины наружного диаметра.');
      if (angle > 180) throw Error('Угол отвода должен быть не больше 180°.');
      return prism(A, P, (pi * R * angle) / 180);
    }
  }
  if (id === 'profile') {
    if (2 * t >= Math.min(b, h)) throw Error('Двойная толщина стенки должна быть меньше обеих сторон профиля.');
    A = b * h - (b - 2 * t) * (h - 2 * t);
    P = 4 * (b + h - 2 * t);
  }
  if (id === 'angle') {
    if (t >= Math.min(a, b)) throw Error('Толщина должна быть меньше ширины каждой полки.');
    A = t * (a + b - t);
    P = 2 * (a + b);
  }
  if (['channel', 'beam'].includes(id)) {
    if (2 * s >= h || t >= b) throw Error('Высота должна быть больше двух толщин полки, а стенка — тоньше ширины полки.');
    A = 2 * b * s + (h - 2 * s) * t;
    P = 2 * h + 4 * b - 2 * t;
  }
  if (id === 'hex') {
    A = (Math.sqrt(3) * a * a) / 2;
    P = 2 * Math.sqrt(3) * a;
  }
  if (id === 'trapezoid') {
    A = ((a + b) * h) / 2;
    P = a + b + 2 * Math.hypot(h, (a - b) / 2);
  }
  if (['flange', 'ring'].includes(id)) {
    if (d >= D) throw Error('Внутренний диаметр должен быть меньше наружного.');
    A = (pi * (D * D - d * d)) / 4;
    P = pi * (D + d);
    if (id === 'flange') {
      if (!Number.isInteger(holes) || holes > 200) throw Error('Количество отверстий — целое число от 0 до 200.');
      if (holes) {
        if (db <= 0 || B <= 0 || B - db <= d || B + db >= D)
          throw Error('Отверстия должны полностью располагаться между внутренним и наружным краем фланца.');
        if (holes > 1 && db >= B * Math.sin(pi / holes)) throw Error('Крепёжные отверстия пересекаются друг с другом.');
        A -= (holes * pi * db * db) / 4;
        P += holes * pi * db;
      }
    }
    return prism(A, P, H);
  }
  if (id === 'sphere') return { V: (pi * D ** 3) / 6, S: pi * D * D, A: (pi * D * D) / 4, developed: null };
  if (id === 'cone') {
    return {
      V: (pi * H * (D * D + D * d + d * d)) / 12,
      S: ((pi * (D + d)) / 2) * Math.hypot(H, (D - d) / 2) + (pi * (D * D + d * d)) / 4,
      A: null,
      developed: H,
    };
  }
  if (A === undefined || P === undefined) throw Error('Выберите форму изделия.');
  return prism(A, P, L);
}
export function calculate(id: string, p: Dimensions, rho: number, count = 1) {
  if (!Number.isFinite(rho) || rho <= 0 || rho > 30000) throw Error('Плотность должна быть больше нуля и не больше 30 000 кг/м³.');
  if (!Number.isInteger(count) || count < 1 || count > 1e9) throw Error('Количество изделий — целое число от 1 до 1 000 000 000.');
  const g = geometry(id, p);
  const mass = g.V * 1e-9 * rho;
  if (!Number.isFinite(mass) || mass <= 0) throw Error('Расчёт не определён для этих размеров.');
  return {
    ...g,
    mass,
    total: mass * count,
    volume: g.V * 1e-9 * count,
    surface: g.S * 1e-6 * count,
    kgPerM: shape(id).fields.includes('L') || id === 'elbow' ? (mass / g.developed!) * 1000 : null,
    count,
  };
}
function bounds(id: string, key: string, p: Dimensions) {
  let lo = 1e-7,
    hi = 1e8;
  if (key === 'd') {
    lo = 0;
    hi = ['ring', 'flange'].includes(id) ? p.D * (1 - 1e-9) : 1e8;
    if (id === 'flange' && p.holes) hi = (p.B - p.db) * (1 - 1e-9);
  }
  if (key === 'D') {
    if (['tube', 'elbow'].includes(id)) lo = 2 * p.t * (1 + 1e-9);
    if (['ring', 'flange'].includes(id)) lo = Math.max(1e-7, Math.max(p.d, id === 'flange' && p.holes ? p.B + p.db : 0) * (1 + 1e-9));
    if (id === 'elbow') hi = 2 * p.R * (1 - 1e-9);
  }
  if (key === 't') {
    hi =
      (['tube', 'elbow'].includes(id)
        ? p.D / 2
        : id === 'profile'
          ? Math.min(p.b, p.h) / 2
          : id === 'angle'
            ? Math.min(p.a, p.b)
            : ['beam', 'channel'].includes(id)
              ? p.b
              : 1e8) *
      (1 - 1e-9);
  }
  if (key === 's') hi = (p.h / 2) * (1 - 1e-9);
  if (key === 'h' && id === 'profile') lo = 2 * p.t * (1 + 1e-9);
  if (key === 'b' && id === 'profile') lo = 2 * p.t * (1 + 1e-9);
  if (['a', 'b'].includes(key) && id === 'angle') lo = p.t * (1 + 1e-9);
  if (key === 'h' && ['beam', 'channel'].includes(id)) lo = 2 * p.s * (1 + 1e-9);
  if (key === 'b' && ['beam', 'channel'].includes(id)) lo = p.t * (1 + 1e-9);
  if (key === 'R') lo = (p.D / 2) * (1 + 1e-9);
  return [lo, hi];
}
export function solve(id: string, p: Dimensions, rho: number, count: number, key: string, target: number) {
  if (!shape(id).solve.includes(key)) throw Error('Для этой формы такой обратный расчёт не предусмотрен.');
  if (!(target > 0 && Number.isFinite(target))) throw Error('Укажите положительную массу партии.');
  if (!(rho > 0 && rho <= 30000 && Number.isFinite(rho))) throw Error('Проверьте плотность.');
  if (!Number.isInteger(count) || count < 1 || count > 1e9) throw Error('Проверьте количество изделий.');
  let [lo, hi] = bounds(id, key, p);
  const f = (x: number) => calculate(id, { ...p, [key]: x }, rho, count).total;
  let a = f(lo),
    b = f(hi);
  if (target < Math.min(a, b) * (1 - 1e-10) || target > Math.max(a, b) * (1 + 1e-10))
    throw Error('При остальных заданных размерах такая масса недостижима. Измените исходные данные.');
  const increasing = b > a;
  for (let i = 0; i < 120; i++) {
    let m = (lo + hi) / 2;
    if (f(m) < target === increasing) lo = m;
    else hi = m;
  }
  const answer = (lo + hi) / 2;
  return { answer, params: { ...p, [key]: answer }, result: calculate(id, { ...p, [key]: answer }, rho, count) };
}
function normalize(s: string) {
  return String(s)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[\s\-–—.,()\/]/g, '');
}
function lookalike(s: string) {
  return normalize(s).replace(
    /[a-z]/g,
    (c) => (({ a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у' }) as Record<string, string>)[c] || c,
  );
}
export function search(materials: MetalGrade[], query: string, group = 'all'): MetalGrade[] {
  const needle = String(query).trim().toLowerCase().replace(/ё/g, 'е');
  const allowed = materials.filter((x) => group === 'all' || x.group === group);
  const spec = needle.match(/^(?:гост|gost)\s*(?:р\s*)?(\d+(?:[-–]\d+)?)(?:\s+(.+))?$/i);
  if (spec) {
    const subset = allowed.filter((m) => normalize(m.standardName || '').startsWith('гост' + normalize(spec[1])));
    return spec[2] ? search(subset, spec[2]) : subset;
  }
  const aw = needle.match(/^(?:(?:en\s*[- ]?\s*)?aw\s*[- ]?\s*)?([1-8]\d{3})\s*([a-z]?)$/i);
  if (aw) {
    const num = aw[1] + aw[2],
      key = 'aw' + num,
      full = normalize(needle);
    const rank = (m: MetalGrade) => {
      const g = normalize(m.grade);
      if (g === full) return 6;
      if (
        m.group === 'aluminium' &&
        (g.replace(/^en/, '') === key || m.aliases.some((a) => normalize(a).replace(/^en/, '') === key && /^((?:en)?aw)/.test(g)))
      )
        return 5;
      if (m.aliases.some((a) => normalize(a) === full)) return 4;
      if ([...m.aliases, ...m.analogs.map((a) => a.labels)].some((a) => new RegExp('(^|[^0-9])' + num + '(?![0-9a-z])', 'i').test(a))) return 3;
      if (g.includes(full)) return 2;
      return 0;
    };
    const found = allowed
      .map((m) => [m, rank(m)] as const)
      .filter((t) => t[1])
      .sort((a, b) => b[1] - a[1])
      .map((t) => t[0]);
    if (found.length) return found;
  }
  const code = needle.match(/^(?:aisi|аиси|аisi)\s*[-: ]?\s*([0-9]{3,4}[a-z]*)$/i);
  if (code) return allowed.filter((m) => m.analogs.some((a) => new RegExp('США:\\s*' + code[1] + '(?![a-z0-9])', 'i').test(a.labels)));
  const ext = needle.match(/^(?:en|uns|din|sae)(?:\s+|[-:]|(?=[0-9]))(.+)$/i);
  if (ext) {
    const canonical = normalize(needle),
      tail = normalize(ext[1]);
    const rank = (m: MetalGrade) =>
      normalize(m.grade) === canonical
        ? 4
        : normalize(m.grade).startsWith(canonical)
          ? 3
          : m.aliases.some((a) => normalize(a) === canonical)
            ? 2
            : [...m.aliases, ...m.analogs.map((a) => a.labels)].some((a) => normalize(a).includes(tail))
              ? 1
              : 0;
    return allowed
      .map((m) => ({ m, n: rank(m) }))
      .filter((x) => x.n)
      .sort((a, b) => b.n - a.n)
      .map((x) => x.m);
  }

  const q = normalize(query),
    loose = lookalike(query),
    words = String(query).toLowerCase().trim().split(/\s+/).filter(Boolean);
  let family: string[] | null = null;
  if (/^(?:бр|бро|брон|бронз.*)$/.test(q)) family = ['bronze'];
  else if (/^лат/.test(q)) family = ['brass'];
  else if (/^мед/.test(q)) family = ['copper', 'bronze', 'brass'];
  else if (/^стал/.test(q)) family = ['steel', 'stainless'];
  else if (/^нер/.test(q)) family = ['stainless'];
  else if (/^алюм/.test(q)) family = ['aluminium'];
  else if (/^тит/.test(q)) family = ['titanium'];
  else if (/^чуг/.test(q)) family = ['castiron'];
  else if (/^ник/.test(q)) family = ['nickel'];
  const tail = words
    .filter(
      (w) =>
        !/^(?:сталь|стали|сталей|чугун|чугуны|чугуна|нержавейка|никелевые|никелевый|алюминиевые|алюминиевый|сплава|бронза|бронзы|бронз|медь|меди|медные|медный|сплав|сплавы|сплавов|латунь|латуни|алюминий|алюминия|титан|титана|никель|никеля|нержавеющая|нержавеющие)$/.test(
          w,
        ),
    )
    .join('');
  return materials
    .filter((m) => group === 'all' || m.group === group)
    .map((m) => {
      let score = 0,
        exact = normalize(m.grade) === q;
      if (!q) score = 1;
      else if (exact) score = 100;
      else if (normalize(m.grade).startsWith(q)) score = 80;
      else if (family?.includes(m.group) && (!tail || normalize(tail) === q)) score = 60;
      else if (family?.includes(m.group) && lookalike(m.grade) === lookalike(tail)) score = 95;
      else if (family?.includes(m.group) && tail && lookalike(m.grade).startsWith(lookalike(tail))) score = 78;
      else if (m.aliases.some((a) => normalize(a) === q)) score = 70;
      else if (loose === lookalike(m.grade)) score = 65;
      else {
        const hay = [m.grade, m.groupName, m.subgroup, m.application, m.standardName, ...m.aliases, ...m.analogs.map((a) => a.labels)]
          .join(' ')
          .toLowerCase();
        if (words.every((w) => hay.includes(w))) score = 20;
      }
      return { m, score, exact };
    })
    .filter((x) => x.score > 0 && (!family || family.includes(x.m.group)))
    .sort((a, b) => b.score - a.score || (family ? family.indexOf(a.m.group) - family.indexOf(b.m.group) : 0) || a.m.order - b.m.order)
    .map((x) => x.m);
}
/** Табличная масса погонного метра относится к плотности профиля из справочника. */
export function calculateProfile(r: Profile, L: number, rho: number, count = 1) {
  const p = { ...r.params, L },
    base = calculate(r.shape, p, rho, count),
    kgPerM = (r.kgPerM * rho) / r.rho,
    mass = (kgPerM * L) / 1000;
  return { ...base, mass, total: mass * count, volume: (mass / rho) * count, V: (mass / rho) * 1e9, A: r.area, kgPerM, tabular: true };
}
export function solveProfile(r: Profile, rho: number, count: number, target: number) {
  if (!Number.isFinite(target) || target <= 0) throw Error('Укажите известную массу больше нуля.');
  const one = calculateProfile(r, 1000, rho, count),
    answer = (1000 * target) / one.total;
  if (!(answer > 0 && answer <= 1e8)) throw Error('Длина выходит за расчётный диапазон.');
  return { answer, params: { ...r.params, L: answer }, result: calculateProfile(r, answer, rho, count) };
}
