/** Воздуховоды. Размеры деталей в мм, длина участка сети в метрах, расход в м³/ч. */
export type DuctSize = { shape: 'o' | 'r'; D: number; A: number; B: number };
export type DuctPiece = DuctSize & {
  part: 'straight' | 'elbow' | 'adapter' | 'tee' | 'tap' | 'cap';
  L: number;
  D2: number;
  A2: number;
  B2: number;
  R: number;
  angle: number;
  H: number;
  th: number;
  rho: number;
  n: number;
  allow: number;
  price: number;
  work: number;
};
export type Section = DuctSize & { solve: 'q' | 'size' | 'speed'; speed: number; q: number };
export type Pressure = Section & { nu: number; air: number; rough: number; localMode: string; zeta: number; len: number };
export const Engine = (() => {
  const pi = Math.PI,
    sq = (x: number) => x * x,
    err = (ok: unknown, s: string) => {
      if (!ok) throw new Error(s);
    };
  function piece(v: DuctPiece) {
    const { shape, part, L, D, A, B, D2, A2, B2, R, angle, H, th, rho, n, allow, price, work } = v,
      round = shape === 'o',
      a = round ? D : A,
      b = round ? D : B,
      c = round ? D2 : A2,
      d = round ? D2 : B2,
      per = round ? pi * a : 2 * (a + b),
      section = round ? (pi * a * a) / 4 : a * b,
      dims = round ? 'Ø' + a : a + ' × ' + b,
      sec = round ? 'Ø' + c : c + ' × ' + d;
    let surface = 0,
      desc = dims,
      note = '';
    if (part === 'straight') {
      surface = per * L;
      desc += ' × ' + L;
    }
    if (part === 'elbow') {
      err(R > a / 2, 'Радиус по оси должен превышать половину ' + (round ? 'диаметра.' : 'ширины в плоскости поворота.'));
      surface = (per * R * angle * pi) / 180;
      desc += ' · ' + angle + '° · R ' + R;
      note = 'Гладкий отвод без прямых шеек. Радиус измеряется до оси канала.';
    }
    if (part === 'adapter') {
      err(a !== c || b !== d, 'У перехода размеры входа и выхода должны различаться.');
      surface = round
        ? ((pi * (a + c)) / 2) * Math.hypot(L, (a - c) / 2)
        : (a + c) * Math.hypot(L, (b - d) / 2) + (b + d) * Math.hypot(L, (a - c) / 2);
      desc += ' → ' + sec + ' · L ' + L;
      note = 'Торцы соосны. Монтажные патрубки в длину перехода не входят.';
    }
    if (part === 'tee' || part === 'tap') {
      err(c <= (part === 'tee' ? L : Infinity), 'Размер ответвления вдоль магистрали превышает её длину.');
      err(d <= a, 'Ширина ответвления поперёк магистрали не должна превышать ' + (round ? 'диаметр.' : 'ширину магистрали.'));
      let hole = c * d,
        tube = 2 * (c + d) * H;
      if (round) {
        // Седловидное примыкание к цилиндру. Интегрируем по четверти сечения.
        let r = c / 2,
          M = a / 2,
          N = 512,
          step = pi / 2 / N;
        hole = 0;
        tube = 0;
        for (let i = 0; i < N; i++) {
          let t = (i + 0.5) * step,
            z = Math.sqrt(sq(M) - sq(r * Math.sin(t)));
          hole += ((4 * M * sq(r * Math.cos(t))) / z) * step;
          tube += 4 * r * (H + M - z) * step;
        }
      }
      surface = (part === 'tee' ? per * L - hole : 0) + tube;
      desc += (part === 'tee' ? ' × ' + L : '') + ' / ' + sec + ' · H ' + H;
      note =
        (part === 'tee' ? 'Отверстие вычтено, патрубок учтён. ' : 'Только патрубок без магистрали. ') +
        (round ? 'Высота от верхней точки магистрали. Припуск под сварку не учтён.' : 'Первая сторона патрубка направлена вдоль магистрали.');
    }
    if (part === 'cap') {
      surface = section + per * H;
      desc += ' · H ' + H;
      note = 'Плоское дно и прямой борт. Введите ноль для пластины без борта.';
    }
    err(surface > 0, 'Проверьте размеры детали.');
    const area = (surface / 1e6) * n,
      gross = area * (1 + allow / 100),
      hasDensity = Number.isFinite(rho) && rho > 0;
    err(!price || hasDensity, 'Для расчёта стоимости металла укажите плотность материала в кг/м³.');
    const mass = hasDensity ? ((area * th) / 1000) * rho : null,
      stock = hasDensity ? ((gross * th) / 1000) * rho : null,
      material = price ? stock! * price : 0,
      labor = area * work;
    return { area, gross, mass, stock, material, labor, total: material + labor, section: section / 1e6, one: area / n, desc, note };
  }
  function flow(v: Section) {
    const round = v.shape === 'o',
      size = v.solve === 'size',
      F = size ? v.q / (3600 * v.speed) : (round ? (pi * sq(v.D)) / 4 : v.A * v.B) / 1e6;
    const D = size ? Math.sqrt((4 * F) / pi) * 1000 : v.D,
      B = size ? (F * 1e6) / v.A : v.B;
    let speed = v.solve === 'speed' ? v.q / (3600 * F) : v.speed,
      q = v.solve === 'q' ? F * v.speed * 3600 : v.q;
    err(speed > 0 && speed <= 150, 'Получается скорость выше 150 м/с. Проверьте расход и единицы размеров.');
    if (size) err((round ? D : B) >= 1 && (round ? D : B) <= 20000, 'Расчётный размер вне диапазона 1–20 000 мм. Проверьте расход и скорость.');
    return { F, D, B, q, speed, dh: round ? D : (2 * v.A * B) / (v.A + B) };
  }
  function pressure(v: Pressure) {
    const { dh, F, speed } = flow({ ...v, solve: 'speed' }),
      Re = (speed * (dh / 1000)) / (v.nu * 1e-6),
      pv = (v.air * sq(speed)) / 2;
    err(speed <= 70, 'Для оценки потерь здесь нужна скорость до 70 м/с. Проверьте расход и сечение.');
    err(v.rough / dh <= 0.05, 'Шероховатость превышает 5 % гидравлического диаметра.');
    err(Re >= 4000 || Re < 2300, 'Переходный режим потока. В интервале 2300 ≤ Re < 4000 однозначной оценки трения нет.');
    let lambda = 64 / Re;
    if (Re >= 4000) {
      let u = 7;
      for (let i = 0; i < 18; i++) u = -2 * Math.log10(v.rough / dh / 3.7 + (2.51 * u) / Re);
      lambda = 1 / sq(u);
    } else if (v.shape === 'r') {
      // Развитое ламинарное течение. Ряд решения уравнения Пуассона для прямоугольника.
      const h = Math.min(v.A, v.B),
        x = h / Math.max(v.A, v.B);
      let series = 0;
      for (let n = 1; n <= 511; n += 2) series += Math.tanh((n * pi) / (2 * x)) / n ** 5;
      lambda = (24 * sq(dh / h)) / (Re * (1 - (192 * x * series) / pi ** 5));
    }
    const frictionOnly = v.localMode === 'none';
    err(frictionOnly || (Number.isFinite(v.zeta) && v.zeta >= 0), 'Введите сумму ζ по данным проекта или паспорта.');
    const unit = (lambda * pv * 1000) / dh,
      fr = unit * v.len,
      local = frictionOnly ? 0 : v.zeta * pv;
    return { dh, F, speed, Re, pv, lambda, fr, local, unit, sum: fr + local };
  }
  return { piece, flow, pressure, err };
})();

// Трасса. Размеры в мм, длины в метрах. К каждому выходу тройника относится свой коэффициент.
type Profile = { shape: string; d: number; h: number };
type Fitting = Partial<Profile> & { type: string; len?: number; k?: number | null; ref?: string; dir?: string; angle?: string; rd?: string };
export type Branch = Profile & {
  dir: string;
  parts: Fitting[];
  kids: Branch[];
  k?: number | null;
  outlet?: string;
  exit?: number | null;
  roomTitle?: string;
  roomQ?: number;
  roomGrill?: number;
};
type Draft = Record<string, unknown> & { parts: Record<string, unknown>[]; kids: Draft[] };
type SectionData = ReturnType<typeof netGeom>;
type ElementLoss = {
  type: string;
  inlet: SectionData;
  out: SectionData;
  ref: SectionData;
  t: Fitting & Partial<Branch>;
  i: number;
  re: number;
  vel: number;
  vin: number;
  dp: number;
  r: number;
  lambda: number;
  k: number;
  total: number;
};
type Line = {
  id: string;
  input: SectionData;
  output: SectionData;
  parts: ElementLoss[];
  kids: Line[];
  q: number;
  p: number;
  local: number;
  res: number;
  split: number;
  prev: number;
  entry: number;
  total: number;
  hi: number;
  roomTitle?: string;
  roomQ?: number;
  roomGrill?: number;
};
type Supply = {
  feed: string;
  air: number;
  nu: number;
  rough: number;
  design: number;
  head: number;
  vmax: number;
  q1: number;
  q2: number;
  p1: number;
  p2: number;
};
const check = Engine.err;
const fmt = (x: number, n = 2) => x.toLocaleString('ru-RU', { maximumFractionDigits: n });
export const lineLabel = (id: string) => (id ? 'Ветвь ' + id.split('').join('.') : 'Магистраль');
export const profileName = (g: Profile) => (g.shape === 'o' ? 'Ø' + fmt(g.d, 2) : fmt(g.d, 2) + ' × ' + fmt(g.h, 2));
function netGeom(g: Profile) {
  const v: DuctSize = g.shape === 'o' ? { shape: 'o', D: g.d, A: 0, B: 0 } : { shape: 'r', A: g.d, B: g.h, D: 0 };
  const r = Engine.flow({ ...v, solve: 'q', speed: 1, q: 0 });
  return { ...v, F: r.F, dh: r.dh, unit: r.F * 3600, text: profileName(g) };
}
export const NET_MAX = 60,
  NET_ENDS = 12,
  NET_DEPTH = 9;
function netError(id: string, msg: string, i = -1, name = ''): never {
  const e = new Error(lineLabel(id) + (i < 0 ? '' : ' · элемент ' + (i + 1)) + '. ' + msg);
  throw Object.assign(e, { branch: id, nfield: i + '_' + name });
}
export const directions = { left: 'Влево', right: 'Вправо', up: 'Вверх', down: 'Вниз' };
export function routeValidate(tree: unknown, geometryOnly = false) {
  let elements = 0,
    leaves = 0;
  function lineData(n: Draft, id: string): Branch {
    check(
      n &&
        typeof n === 'object' &&
        !Array.isArray(n) &&
        Array.isArray(n.parts) &&
        Array.isArray(n.kids) &&
        [0, 2].includes(n.kids.length) &&
        id.length <= NET_DEPTH,
      'Проверьте структуру трассы.',
    );
    elements += n.parts.length + (n.kids.length ? 1 : 0);
    if (!n.kids.length) leaves++;
    check(elements <= NET_MAX && leaves <= NET_ENDS, 'Допускается до ' + NET_MAX + ' элементов с тройниками и ' + NET_ENDS + ' выходов.');
    function read(o: Record<string, unknown>, k: string, lo: number, hi: number, title: string, i = -1) {
      if (geometryOnly && (k === 'exit' || k === 'k')) return null;
      if ((k === 'exit' || k === 'k') && !String(o[k] ?? '').trim()) netError(id, title + '. Введите ζ из проекта или паспорта.', i, k);
      const raw = o[k],
        s = String(raw ?? '')
          .trim()
          .replace(',', '.')
          .replace(/[ \u00a0\u202f]/g, ''),
        x = Number(s);
      if (!['number', 'string'].includes(typeof raw) || s.length > 22 || !/^(?:\d+\.?\d*|\.\d+)$/.test(s) || !Number.isFinite(x) || x < lo || x > hi)
        netError(id, title + ' — от ' + fmt(lo, 4) + ' до ' + fmt(hi, 4) + '.', i, k);
      return x;
    }
    const pick = (o: Record<string, unknown>, k: string, a: string[]) => {
      check(typeof o[k] === 'string' && a.includes(String(o[k])), 'Недопустимый параметр элемента трассы.');
      return o[k] as string;
    };
    const size = (o: Record<string, unknown>, i = -1) => ({
      shape: pick(o, 'shape', ['o', 'r']),
      d: read(o, 'd', 1, 20000, 'Внутренний размер, мм', i),
      h: o.shape === 'r' ? read(o, 'h', 1, 20000, 'Высота, мм', i) : 200,
    });
    const orientation = (t: Record<string, unknown>, def: string) => (t.dir == null ? def : pick(t, 'dir', Object.keys(directions)));
    const z = { ...size(n), dir: orientation(n, 'right'), parts: [], kids: [] } as Branch;
    if (id) z.k = read(n, 'k', 0, 100, 'Выход тройника');
    if (!n.kids.length) {
      if (n.roomTitle !== undefined || n.roomQ !== undefined) {
        check(
          typeof n.roomTitle === 'string' &&
            n.roomTitle.trim() &&
            n.roomTitle.length <= 30 &&
            typeof n.roomQ === 'number' &&
            Number.isFinite(n.roomQ) &&
            n.roomQ > 0 &&
            n.roomQ <= 100000,
          'Проверьте имя комнаты и её плановый расход.',
        );
        z.roomTitle = String(n.roomTitle).trim();
        z.roomQ = Number(n.roomQ);
        if (n.outlet === 'given' && n.roomGrill !== undefined) z.roomGrill = read(n, 'roomGrill', 0.01, 1000000, 'Свободное сечение решётки в см²')!;
      }
      z.outlet = pick(n, 'outlet', ['free', 'given']);
      if (z.outlet === 'given') z.exit = read(n, 'exit', 0.01, 1000, 'Сопротивление выпуска');
      else check(n.exit == null || n.exit === '', 'Для выхода с заданным ζ выберите выпуск по проекту.');
    }
    for (let [i, o] of n.parts.entries()) {
      check(o && typeof o === 'object' && o.method === undefined, 'Устаревший способ расчёта. Создайте элемент заново и введите ζ из проекта.');
      let t: Fitting = { type: pick(o, 'type', ['s', 'b', 't', 'k']) };
      if (t.type === 's') t.len = read(o, 'len', 0.001, 10000, 'Длина, м', i)!;
      else if (t.type === 'b') {
        t.dir = orientation(o, i % 2 ? 'left' : 'right');
        t.angle = pick(o, 'angle', ['30', '45', '60', '90']);
        t.rd = pick(o, 'rd', ['0.75', '1', '1.5', '2']);
        t.k = read(o, 'k', 0, 100, 'Отвод', i);
      } else {
        t.k = read(o, 'k', 0, 1000, t.type === 't' ? 'Переход' : 'Местное сопротивление', i);
        if (t.type === 't') {
          Object.assign(t, size(o, i));
          t.ref = pick(o, 'ref', ['in', 'out']);
        }
      }
      z.parts.push(t);
    }
    z.kids = n.kids.map((c, i) => lineData(c, id + (i + 1)));
    return z;
  }
  return lineData(tree as Draft, '');
}
export function netBuild(v: { net: Branch; rough?: number }) {
  const lines: Line[] = [],
    tips: Line[] = [];
  let len = 0,
    pieces = 0,
    bends = 0,
    changes = 0;
  function create(n: Branch, id: string): Line {
    let g = netGeom(n),
      a = { id, input: g, parts: [], kids: [], q: null, p: null } as unknown as Line;
    lines.push(a);
    function elem(type: string, t: Fitting | Branch, out = g, i = -1) {
      if ((v.rough ?? 0) / out.dh > 0.05) netError(id, 'Шероховатость превышает 5 % гидравлического диаметра.', i);
      a.parts.push({ type, inlet: g, out, t, i, ref: type === 't' && 'ref' in t && t.ref === 'in' ? g : out } as ElementLoss);
      g = out;
    }
    elem(id ? 'fork' : 'start', n);
    for (const [i, t] of n.parts.entries()) {
      pieces++;
      if (t.type === 's') len += t.len!;
      if (t.type === 'b') bends++;
      if (t.type === 't') changes++;
      elem(t.type, t, t.type === 't' ? netGeom(t as Profile) : g, i);
    }
    a.output = g;
    if (n.kids.length) {
      pieces++;
      a.kids = n.kids.map((child, i) => create(child, id + (i + 1)));
    } else {
      elem('end', n);
      if (n.roomTitle) {
        a.roomTitle = n.roomTitle;
        a.roomQ = n.roomQ;
        if (n.roomGrill) a.roomGrill = n.roomGrill;
      }
      tips.push(a);
    }
    return a;
  }
  const root = create(v.net, '');
  return { root, lines, tips, len, pieces, bends, changes };
}
// На каждой итерации считаем потери по R·Q², суммируем R последовательных участков
// и 1/√R параллельных ветвей. После пересчёта коэффициентов проверяем баланс давлений и расходов.
export function netSolve(v: Supply, model: ReturnType<typeof netBuild> & { geometryOnly?: boolean }, mode = v.feed) {
  check(!model.geometryOnly, 'Сначала заполните коэффициенты ζ.');
  const { lines, tips, root } = model,
    curve = mode === 'curve',
    cap = mode === 'cap';
  if (curve)
    check(
      [v.q1, v.q2, v.p1, v.p2].every(Number.isFinite) && v.q2 > v.q1 && v.p1 > v.p2,
      'На участке характеристики расход 2 должен быть больше расхода 1, а давление 2 — меньше давления 1.',
    );
  const fan = (q: number) => v.p1 + ((v.p2 - v.p1) * (q - v.q1)) / (v.q2 - v.q1);
  function resistance(a: Line) {
    let R = 0;
    for (const e of a.parts) {
      const { ref: g, t, type } = e;
      const speed = a.q / g.unit,
        re = (speed * g.dh * 1000) / v.nu;
      e.re = re;
      e.vel = a.q / e.out.unit;
      e.vin = a.q / e.inlet.unit;
      if (type === 'start') {
        e.dp = 0;
        e.r = 0;
        continue;
      }
      if (type === 'end' && t.outlet === 'free') {
        // Кинетическая энергия потока на выходе полностью рассеивается в большом объёме.
        e.r = v.air / (2 * g.unit ** 2);
        e.dp = (v.air * speed ** 2) / 2;
        R += e.r;
        continue;
      }
      let k;
      if (type === 's') {
        let u = 7;
        for (let i = 0; i < 18; i++) u = -2 * Math.log10(v.rough / g.dh / 3.7 + (2.51 * u) / Math.max(re, 4000));
        e.lambda = 1 / (u * u);
        k = (e.lambda * t.len! * 1000) / g.dh;
      } else {
        k = type === 'end' ? t.exit : t.k;
        if (k == null || !Number.isFinite(k) || k < 0 || (type === 'end' && k <= 0)) netError(a.id, 'Введите ζ из проекта или паспорта.', e.i);
      }
      e.k = k;
      e.r = (k * v.air) / 2 / (g.unit * g.unit);
      e.dp = e.r * a.q * a.q;
      R += e.r;
    }
    a.local = R;
    a.res = R;
    if (a.kids.length) {
      const [b, c] = a.kids,
        cb = 1 / Math.sqrt(b.res),
        cc = 1 / Math.sqrt(c.res);
      a.split = cb / (cb + cc);
      a.res += 1 / (cb + cc) ** 2;
    }
  }
  function assign(a: Line, q: number): number {
    const old = a.q;
    a.q = q;
    let diff = Math.abs(q - old) / Math.max(q, 1e-10);
    if (a.kids.length) diff = Math.max(diff, assign(a.kids[0], q * a.split), assign(a.kids[1], q * (1 - a.split)));
    return diff;
  }
  for (const a of lines) a.q = a.input.unit * 7;
  let ok = false;
  for (let it = 0; it < 80; it++) {
    for (let i = lines.length - 1; i >= 0; i--) resistance(lines[i]);
    let q = mode === 'flow' ? v.design : Math.sqrt(v.head / root.res);
    if (curve) {
      let b = (v.p1 - v.p2) / (v.q2 - v.q1),
        p = v.p1 + b * v.q1;
      q = (2 * p) / (Math.sqrt(b * b + 4 * root.res * p) + b);
    }
    if (cap) {
      assign(root, 1);
      const peak = Math.max(...lines.flatMap((a) => a.parts.map((e) => a.q / e.out.unit)));
      q = v.vmax / peak;
    }
    const diff = assign(root, q);
    if ((!cap && diff < 1e-10) || (cap && it > 0 && lines.every((a) => Math.abs(a.prev - a.q) < Math.max(1e-9, a.q * 1e-10)))) {
      ok = true;
      break;
    }
    if (cap) for (const a of lines) a.prev = a.q;
  }
  check(ok, 'Не удалось согласовать расходы. Проверьте сечения, длины и сопротивления.');
  if (curve)
    check(
      root.q >= v.q1 - 1e-7 && root.q <= v.q2 + 1e-7,
      'Рабочая точка за пределами двух введённых расходов. Уточните интервал по характеристике вентилятора.',
    );
  let vmax = 0,
    hot: string | undefined,
    peak: { e: ElementLoss; id: string } | undefined,
    loss = 0;
  for (let i = lines.length - 1; i >= 0; i--) resistance(lines[i]);
  function balance(a: Line, dp: number) {
    let p = dp,
      hi = 0;
    for (const e of a.parts) {
      if (e.vel > 70 + 1e-7 || e.vin > 70 + 1e-7) netError(a.id, 'Скорость выше 70 м/с. Увеличьте сечение или уменьшите нагрузку.', e.i);
      if (e.re < 4000 - 0.001) netError(a.id, 'Число Рейнольдса ' + fmt(e.re, 0) + ' ниже границы 4 000 для этого расчёта.', e.i);
      if (e.vel > vmax) {
        vmax = e.vel;
        hot = a.id;
      }
      if (e.dp > loss) {
        loss = e.dp;
        peak = { e, id: a.id };
      }
      hi = Math.max(hi, e.vel);
      p += e.dp;
      e.total = p;
    }
    a.entry = dp;
    a.p = p - dp;
    a.total = p;
    a.hi = hi;
    for (const b of a.kids) balance(b, p);
  }
  balance(root, 0);
  let P = root.q * root.q * root.res;
  check(
    Number.isFinite(P) &&
      Math.abs(tips.reduce((s, t) => s + t.q, 0) - root.q) < 1e-6 * Math.max(1, root.q) &&
      tips.every((t) => Math.abs(t.total - P) < 1e-6 * Math.max(1, P)) &&
      (!curve || Math.abs(P - fan(root.q)) < 1e-5 * Math.max(1, P)),
    'Баланс разветвлённой трассы не сошёлся. Сверьте исходные данные.',
  );
  return { ...model, P, q: root.q, vmax, hot, loss, peak };
}
