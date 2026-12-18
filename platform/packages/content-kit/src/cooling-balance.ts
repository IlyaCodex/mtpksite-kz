/* Тепловой баланс одного контура. Все мощности в кВт, время партии в минутах. */
export type CoolingInput = Record<string, unknown> & { mode: string; fluid: string; engineering: boolean };
type LiquidFields = Record<'hot' | 'cold' | 'density' | 'cp' | 'time' | 'inflow' | 'res' | 'duty' | 'lit' | 'flow' | 'eer', number>;
export const balance = (() => {
  'use strict';
  const modes = Object.freeze({
    duty: 'Мощность чиллера',
    water: 'Расход жидкости',
    delta: 'Перепад температур',
    tank: 'Охлаждение ёмкости',
    furnace: 'Подбор по печи',
  });
  const water = Object.freeze({ density: 1000, cp: 4.18 });
  const defaults = Object.freeze({
    hot: '30',
    cold: '25',
    flow: '12',
    res: '15',
    duty: '70',
    lit: '2500',
    time: '45',
    inflow: '0',
    density: '',
    cp: '',
    eer: '',
  });
  const fields: Record<string, [string, string, number, number]> = {
    mass: ['Масса плавки', 'кг', 0.000001, 1e7],
    furnacePower: ['Мощность печи', 'кВт', 0.000001, 1e7],
    hot: ['На входе', '°C', -150, 300],
    cold: ['На выходе', '°C', -150, 300],
    flow: ['Объёмный расход', 'м³/ч', 0.001, 1e6],
    duty: ['Тепловая нагрузка', 'кВт', 0.001, 1e7],
    res: ['Запас по мощности', '%', 0, 300],
    lit: ['Объём жидкости', 'л', 0.1, 1e8],
    time: ['Время охлаждения', 'мин', 0.001, 1e6],
    inflow: ['Приток тепла', 'кВт', 0, 1e6],
    density: ['Плотность', 'кг/м³', 1, 6000],
    cp: ['Удельная теплоёмкость', 'кДж/(кг·К)', 0.01, 20],
    eer: ['Коэффициент EER', 'кВт/кВт', 0.001, 1000],
  };
  function keys(mode: string) {
    switch (mode) {
      case 'duty':
        return ['hot', 'cold', 'flow', 'res'];
      case 'water':
        return ['hot', 'cold', 'duty', 'res'];
      case 'delta':
        return ['hot', 'flow', 'duty', 'res'];
      case 'tank':
        return ['hot', 'cold', 'lit', 'time', 'inflow', 'res'];
      default:
        throw new Error('Неизвестный режим расчёта.');
    }
  }
  function title(k: string, mode: string) {
    if (mode === 'tank' && (k === 'hot' || k === 'cold')) return k === 'hot' ? 'В начале' : 'В конце';
    return fields[k][0];
  }
  function fmt(n: number, digits = 3) {
    if (!Number.isFinite(n)) throw new Error('Не удалось вычислить результат.');
    if (n === 0) return '0';
    const mag = Math.abs(n);
    if (mag >= 1e10 || mag < 1e-6) {
      const [base, power] = n.toExponential(4).split('e');
      return (
        Number(base).toString().replace('.', ',') + ' × 10' + Array.from(String(Number(power)), (c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])).join('')
      );
    }
    const places = mag < 0.1 ? Math.max(digits, 3 - Math.floor(Math.log10(mag))) : digits;
    return n.toLocaleString('ru-RU', { maximumFractionDigits: places });
  }
  const show = (n: number, u: string, d?: number) => fmt(n, d) + '\u00a0' + u;
  function fail(key: string, msg: string): never {
    throw Object.assign(new Error(msg), { key });
  }
  function number(raw: unknown, k: string, mode: string) {
    const [, unit, min, max] = fields[k];
    const label = title(k, mode);
    const s = typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim().replace(/^−/, '-') : '';
    if (!s) fail(k, 'Заполните поле «' + label + '» (' + unit + ').');
    if (s.length > 32 || !/^[+-]?(?:(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[,.]\d{0,6})?|[,.]\d{1,6})$/.test(s)) {
      fail(k, 'В поле «' + label + '» введите число, до шести знаков после запятой.');
    }
    const n = Number(s.replace(/[ \u00a0\u202f]/g, '').replace(',', '.'));
    if (mode === 'furnace' && n <= 0) fail(k, 'Поле «' + label + '» должно содержать число больше нуля.');
    if (!Number.isFinite(n) || n < min || n > max) {
      fail(k, 'Поле «' + label + '» допускает от ' + fmt(min) + ' до ' + show(max, unit) + '.');
    }
    return n === 0 ? 0 : n;
  }

  // Для режима ΔT считаем разность до деления. Иначе, например, при
  // 35 °C и перепаде 34 °C выход мог оказаться чуть выше ровно 1 °C.
  // Входные значения проверены и имеют не более шести десятичных знаков.
  function temperatures(v: LiquidFields, density: number, cp: number) {
    const micro = (x: number) => BigInt(Math.round(x * 1e6));
    const denominator = micro(density) * micro(cp) * micro(v.flow);
    // ΔT в миллионных долях градуса = (3600 Q / (ρ cₚ V)) × 10⁶.
    const drop = 3600n * micro(v.duty) * 1000000n ** 3n;
    const inlet = micro(v.hot) * denominator;
    // Целая часть в микроградусах сохраняет точные совпадения с вводом.
    const degrees = (n: bigint) => (Number(n / denominator) + Number(n % denominator) / Number(denominator)) / 1e6;
    return { dt: degrees(drop), cold: degrees(inlet - drop) };
  }

  function calculate(raw: CoolingInput) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Нет исходных данных.');
    const { mode, fluid } = raw;
    const needed = keys(mode);
    if (fluid !== 'water' && fluid !== 'other') {
      throw new Error('Для табличных жидкостей нужен новый расчёт. Введите свойства по паспорту в инженерном режиме.');
    }
    if (typeof raw.engineering !== 'boolean') throw new Error('Не указан способ расчёта.');
    if (!raw.engineering && (fluid !== 'water' || raw.eer != null)) throw new Error('Для этих данных нужен инженерный режим.');
    if (fluid === 'water' && (raw.cp !== undefined || raw.density !== undefined || raw.conc !== undefined)) {
      throw new Error('Для собственных свойств выберите расчёт по паспорту.');
    }
    if (fluid === 'other') needed.push('density', 'cp');
    if (raw.engineering && raw.eer !== undefined && raw.eer !== '') needed.push('eer');
    const v = { mode, fluid, engineering: raw.engineering } as CoolingInput & LiquidFields;
    for (const k of needed) v[k] = number(raw[k], k, mode);
    const manual = fluid === 'other',
      tank = mode === 'tank';
    const { density, cp } = manual ? v : water;
    const hot = v.hot;
    if (!manual && (hot <= 0 || hot >= 100)) fail('hot', 'Для быстрой оценки воды укажите температуру выше 0 и ниже 100 °C.');
    // ρ · cₚ · V̇ даёт кДж/(ч·К). Перевод часов в секунды даёт кВт/К.
    const factor = (density * cp) / 3600;
    const { dt, cold } =
      mode === 'delta'
        ? temperatures(v, density, cp)
        : {
            dt: (Math.round(hot * 1e6) - Math.round(v.cold * 1e6)) / 1e6,
            cold: v.cold,
          };
    if (dt <= 0)
      fail('cold', tank ? 'Конечная температура должна быть ниже начальной.' : 'Температура на выходе должна быть ниже температуры на входе.');
    if (!manual && (cold <= 0 || cold >= 100)) {
      if (mode === 'delta') fail('flow', 'Вода на выходе достигнет 0 °C или ниже. Увеличьте расход или уменьшите нагрузку.');
      fail('cold', 'Для быстрой оценки воды нужна температура выше 0 и ниже 100 °C.');
    }
    if (cold < -150) fail('flow', 'Температура на выходе ниже −150 °C. Проверьте расход и нагрузку.');
    if (dt < 1e-6 * (1 - 16 * Number.EPSILON) || !(cold < hot)) fail('flow', 'Перепад меньше 0,000001 °C. Проверьте единицы расхода и нагрузки.');
    // Энергия партии в кВт·ч. Приток задан мощностью, прибавляем один раз.
    const energy = tank ? factor * (v.lit / 1000) * dt : null;
    const base = tank ? (energy! * 60) / v.time : null;
    const q = tank ? base! + v.inflow : mode === 'duty' ? factor * v.flow * dt : v.duty;
    const flow = tank ? null : mode === 'water' ? q / (factor * dt) : v.flow;
    const extra = (q * v.res) / 100;
    const capacity = q + extra;
    const midpoint = (hot + cold) / 2;
    const mean = Math.abs(midpoint) <= 16 * Number.EPSILON * Math.max(1, dt) ? 0 : midpoint;
    // EER относится к указанной нагрузке, без проектного запаса.
    const electrical = v.eer === undefined ? null : q / v.eer;
    const main =
      mode === 'water'
        ? ['Требуемый расход', flow, 'м³/ч']
        : mode === 'delta'
          ? ['Перепад температур ΔT', dt, '°C']
          : [v.res ? 'Холодопроизводительность с запасом' : 'Холодопроизводительность без запаса', capacity, 'кВт'];
    const input = [['Теплоноситель', manual ? 'По паспорту' : 'Вода (оценка)', ''], ...needed.map((k) => [title(k, mode), v[k], fields[k][1], 6])];
    if (!manual) input.push(['Плотность воды', density, 'кг/м³'], ['Удельная теплоёмкость воды', cp, 'кДж/(кг·К)']);
    const rows = [
      ...(tank
        ? [
            ['Отведённая теплота', energy, 'кВт·ч'],
            ['Мощность охлаждения жидкости', base, 'кВт'],
          ]
        : []),
      [tank ? 'Средняя нагрузка с притоком' : 'Тепловая нагрузка', q, 'кВт'],
      ['Дополнительная мощность', extra, 'кВт'],
      ['Холодопроизводительность для подбора', capacity, 'кВт'],
      ['Перепад температур ΔT', dt, '°C', 6],
      ...(mode === 'delta' ? [['На выходе', cold, '°C', 6]] : []),
      ['Средняя температура', mean, '°C', 6],
      ...(tank
        ? []
        : [
            ['Объёмный расход', flow, 'м³/ч'],
            ['Расход в минуту', (flow! * 1000) / 60, 'л/мин'],
          ]),
      ['Тепловая нагрузка в ккал/ч', (q * 3600) / 4.1868, 'ккал/ч', 2],
      ['Электрическая мощность', electrical ?? 'Нет EER', electrical === null ? '' : 'кВт'],
    ];
    if (manual && !tank && cold > 0 && hot < 100) {
      // При равных Q и ΔT отношение расходов зависит только от объёмных теплоёмкостей.
      const ratio = (water.density * water.cp) / (density * cp);
      const change = Math.abs(ratio - 1) <= 16 * Number.EPSILON ? 0 : (ratio - 1) * 100;
      rows.push(['Расход воды при тех же нагрузке и ΔT', flow! / ratio, 'м³/ч'], ['Разница с водой по расходу', change, '%']);
    }
    const note =
      (manual ? 'Свойства введены вручную. Проверьте рабочий диапазон и кристаллизацию по паспорту.' : 'Свойства воды приняты постоянными.') +
      (tank ? ' Стенки ёмкости не учтены.' : '') +
      (electrical === null ? ' Электрическая мощность не рассчитана.' : ' Оценка электрической мощности по EER при нагрузке без запаса.');
    return { v, hot, cold, dt, mean, q, flow, energy, base, capacity, extra, electrical, density, cp, main, input, rows, note };
  }

  // Старые проекты с таблицами нельзя пересчитывать как воду.
  function restore(obj: CoolingInput, version: number) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Проверьте формат позиции.');
    if (version === 2) return calculate(obj);
    if (version !== 1) throw new Error('Эта версия проекта не поддерживается.');
    const v: CoolingInput = { ...obj, engineering: obj.fluid === 'other' };
    if (obj.mode === 'water' && obj.res === undefined) v.res = 0;
    if (v.fluid === 'water' && obj.cp !== undefined && obj.density !== undefined) {
      v.fluid = 'other';
      v.engineering = true;
    }
    return calculate(v);
  }
  function task(v: CoolingInput) {
    const role = v.system === 'tower' ? 'Градирня' : 'Чиллер';
    const method =
      v.mode === 'duty'
        ? 'по расходу'
        : v.mode === 'water'
          ? 'по нагрузке'
          : v.mode === 'delta'
            ? 'перепад температур'
            : v.mode === 'tank'
              ? 'охлаждение ёмкости'
              : 'по печи';
    return role + ' · ' + method;
  }
  const api = Object.freeze({ task, calculate, restore, keys, fields, modes, title, fmt, show, water, defaults, number });
  return api;
})();
export type HeatBalance = ReturnType<typeof balance.calculate>;
