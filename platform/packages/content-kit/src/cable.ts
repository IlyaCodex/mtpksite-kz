/** Действующие значения для одной цепи. Сопротивления в Ом/км, длина в м. */
export interface CableInput {
  kind: 'dc' | 'one' | 'tri';
  mat: string;
  method: 'rho' | 'ref' | 'hot';
  parallel?: number;
  xBasis?: 'group' | 'branch';
  u: number;
  i: number;
  l: number;
  s: number;
  t: number;
  cos: number;
  h?: number | null;
  rate?: number | null;
  x?: number | null;
  r?: number | null;
  rho?: number | null;
  alpha?: number | null;
}
interface Conductor {
  name: string;
  grade?: string;
  symbol?: string;
  rho?: number;
  alpha?: number | null;
  range?: number[];
}

/* R относится к одной жиле. X задаётся на группу одной фазы/стороны либо на независимую ветвь. */
export const Cable = (() => {
  'use strict';
  const metal: Readonly<Record<string, Conductor>> = Object.freeze({
    cu: { name: 'Медь', rho: 1 / 58, alpha: 0.00393 },
    al: { name: 'Алюминий', rho: 0.028264, alpha: 0.00403 },
    ag: { name: 'Серебро', rho: 0.0159, alpha: 0.0038 },
    au: { name: 'Золото', rho: 0.0244, alpha: 0.0034 },
    w: { name: 'Вольфрам', rho: 0.056, alpha: 0.0045 },
    zn: { name: 'Цинк', rho: 0.059, alpha: 0.0037 },
    fe: { name: 'Железо', rho: 0.1, alpha: 0.005 },
    pt: { name: 'Платина', rho: 0.106, alpha: 0.00392 },
    sn: { name: 'Олово', rho: 0.109, alpha: 0.0045 },
    brass: { name: 'Латунь', grade: 'CuZn30', symbol: 'CuZn', rho: 0.062, alpha: 0.0015, range: [0, 100] },
    bronze: { name: 'Бронза', grade: 'CuSn6', symbol: 'CuSn', rho: 0.111, alpha: 0.00065, range: [0, 100] },
    inox: { name: 'Нержавеющая сталь', grade: 'AISI 304', symbol: '304', rho: 0.72, alpha: (0.78 - 0.72) / (70 * 0.72), range: [20, 120] },
    custom: { name: 'Свой материал', symbol: 'ρ' },
  });
  const circuits = {
    dc: { name: 'Постоянный ток', n: 2, k: 2 },
    one: { name: 'Одна фаза', n: 2, k: 2 },
    tri: { name: 'Три фазы, симметричная нагрузка', n: 3, k: Math.sqrt(3) },
  };
  const rules: Record<string, [number, number, string, boolean?]> = {
    u: [0, 1e6, 'Напряжение', true],
    i: [0, 1e6, 'Ток'],
    l: [0, 1e6, 'Длина', true],
    s: [0, 1e5, 'Сечение', true],
    parallel: [1, 99, 'Число кабелей'],
    t: [-50, 120, 'Температура жилы'],
    r: [0, 1e6, 'Сопротивление R', true],
    rho: [0, 1e6, 'Удельное сопротивление ρ при 20 °C', true],
    alpha: [-1, 1, 'Температурный коэффициент α'],
    x: [0, 1e6, 'Сопротивление X'],
    cos: [0, 1, 'Коэффициент cos φ', true],
    h: [0, 1e7, 'Время работы'],
    rate: [0, 1e7, 'Тариф'],
  };
  function parse(field: string, raw: unknown, optional = false) {
    const [min, max, name, strict] = rules[field];
    const value = String(raw ?? '')
      .trim()
      .replace('−', '-')
      .replace(',', '.');
    if (!value && optional) return null;
    if (!value) throw new Error(name + ' — заполните поле.');
    if (value.length > 24 || (value.split('.')[1]?.length ?? 0) > 9) throw new Error(name + ' — допустимо до 9 знаков после запятой.');
    if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) throw new Error(name + ' — введите число без единиц, например 1 или 0,8.');
    const n = Number(value);
    if (field === 'parallel' && (!Number.isInteger(n) || n < 1 || n > 99)) throw new Error('Число кабелей — целое значение от 1 до 99.');
    if (!Number.isFinite(n) || n > max || (strict ? n <= min : n < min))
      throw new Error(name + ' — ' + (strict ? 'больше нуля и до ' : 'от ' + min + ' до ') + max.toLocaleString('ru-RU') + '.');
    if (n !== 0 && Math.abs(n) < 1e-9) throw new Error(name + ' — слишком малое значение.');
    return n;
  }
  // Для AISI 304 интерполируем ρ между точками (20, 0.72), (90, 0.78), (200, 0.86).
  // Возвращаем средний коэффициент от 20 °C для общей формулы и выгрузки.
  function properties(p: Pick<CableInput, 'mat' | 'rho' | 'alpha' | 't'>): Conductor {
    const m = metal[p.mat];
    if (p.mat === 'custom') return { ...m, rho: p.rho ?? undefined, alpha: p.alpha ?? null };
    if (p.mat === 'inox' && p.t > 90) {
      const hot = 0.78 + ((0.86 - 0.78) * (p.t - 90)) / (200 - 90);
      return { ...m, alpha: (hot / m.rho! - 1) / (p.t - 20) };
    }
    return m;
  }
  function rangeError(m: Conductor, t: number) {
    if (!m.range || (t >= m.range[0] && t <= m.range[1])) return '';
    return (
      'Для ' +
      m.grade +
      ' расчёт по свойствам материала доступен от ' +
      m.range[0] +
      ' до ' +
      m.range[1] +
      ' °C. Вне диапазона укажите паспортное R при рабочей температуре.'
    );
  }
  // Общие условия объединяются с данными одной строки. Подмена паспорта другого сечения исключена.
  function solve(p: CableInput) {
    const { u, i, l, s, h, rate, t } = p;
    const parallel = p.parallel === undefined ? 1 : p.parallel;
    if (!Number.isInteger(parallel) || parallel < 1 || parallel > 99) throw new Error('Укажите целое число кабелей от 1 до 99.');
    const xBasis = p.xBasis ?? 'group';
    if (xBasis !== 'group' && xBasis !== 'branch') throw new Error('Выберите способ учёта X.');
    const m = properties(p),
      line = circuits[p.kind],
      ac = p.kind !== 'dc',
      tri = p.kind === 'tri';
    if (p.mat === 'custom') {
      if (p.method !== 'rho' || !Number.isFinite(m.rho) || m.rho! <= 0) throw new Error('Задайте положительное удельное сопротивление ρ при 20 °C.');
      if ((m.alpha != null || t !== 20) && !Number.isFinite(m.alpha))
        throw new Error('При температуре, отличной от 20 °C, укажите коэффициент α своего материала.');
    }
    const limit = rangeError(m, t);
    if (p.method !== 'hot' && limit) throw new Error(limit);
    const c = ac ? p.cos : 1,
      sn = Math.sqrt((1 - c) * (1 + c));
    const factor = p.method === 'hot' ? 1 : 1 + (m.alpha ?? 0) * (t - 20);
    if (!(factor > 0)) throw new Error('Проверьте коэффициент α и температуру. Сопротивление должно оставаться положительным.');
    const r20 = p.method === 'hot' ? null : p.method === 'ref' ? p.r! : (1000 * m.rho!) / s;
    const r = r20 === null ? p.r! : r20 * factor;
    // I — полный линейный ток. Равенство комплексных токов ветвей задано как условие.
    const leg = (r * l) / 1000,
      equivalent = leg / parallel,
      branchI = i / parallel;
    const xEqKm = ac && p.x != null ? p.x / (xBasis === 'branch' ? parallel : 1) : null;
    const xl = ((xEqKm ?? 0) * l) / 1000;
    const series = line.k * i;
    // U² = (Uн + a)² + b². При малом b используем рационализованную разность.
    const a = series * (equivalent * c + xl * sn),
      b = series * (xl * c - equivalent * sn);
    if (Math.hypot(a, b) >= u)
      throw new Error(
        'При таком токе и сопротивлении заданного напряжения не хватает. Проверьте ток, длину, сечение и единицы. Положительного напряжения у нагрузки в этой модели нет.',
      );
    const root = Math.sqrt((u - Math.abs(b)) * (u + Math.abs(b)));
    const extra = (b * b) / (u + root);
    const drop = a + extra,
      end = u - drop;
    if (!(end > 0)) throw new Error('Напряжение у нагрузки слишком близко к нулю. Проверьте исходные данные.');
    const heat = line.n * i * i * equivalent,
      per = heat / l;
    const energy = h == null ? null : (heat * h) / 1000;
    return {
      ...p,
      rho: p.method === 'rho' ? m.rho : null,
      alpha: p.method === 'hot' ? null : m.alpha,
      ac,
      tri,
      c,
      sn,
      factor,
      r20,
      rKm: r,
      leg,
      xl,
      n: line.n,
      a,
      b,
      extra,
      parallel,
      equivalent,
      branchI,
      xBasis,
      xEqKm,
      cores: line.n * parallel,
      crossSection: s * parallel,
      coreLoss: branchI * branchI * leg,
      branchHeat: heat / parallel,
      drop,
      pct: (100 * drop) / u,
      end,
      heat,
      per,
      energy,
      cost: rate == null || energy == null ? null : energy * rate,
      phase: tri ? u / Math.sqrt(3) : null,
      phaseEnd: tri ? end / Math.sqrt(3) : null,
      phaseDrop: tri ? drop / Math.sqrt(3) : null,
      inputKW: ((tri ? Math.sqrt(3) : 1) * end * i * c) / 1000,
    };
  }
  return { parse, solve, metal, circuits, properties, rangeError };
})();
