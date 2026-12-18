/* Сопоставление с опубликованным рядом УралИндуктора. Все сравнения до округления. */
import { balance as B, type HeatBalance, type CoolingInput } from './cooling-balance.ts';
import { coolingModels } from './cooling-models.ts';
export { B as balance, coolingModels };
export type Equipment = keyof typeof coolingModels;
type Tower = (typeof coolingModels.tower)[number];
type Chiller = (typeof coolingModels.chiller)[number];
export type CoolingModel = (Tower | Chiller) & Partial<Tower & Chiller> & { kw: number };
type Filter = Record<string, string | number>;
type Request = CoolingInput & { pick?: Filter; system?: string; profile?: string };

export function selector(kind: Equipment) {
  const models = coolingModels[kind];
  const tower = kind === 'tower',
    { show, fmt } = B;
  // 1 ккал/ч = 4,1868 / 3600 кВт = 1163 / 1 000 000 кВт.
  const rows: CoolingModel[] = models.map((m) => ({ ...m, kw: (m.kcal * 1163) / 1e6 })).sort((a, b) => a.kw - b.kw);
  const defaults: Filter = tower ? { wet: '', dry: '', low: '', place: 'unknown', build: 'flex' } : { supply: 'any', series: 'any', pressure: 'any' };
  const choices: Record<string, Record<string, string>> = tower
    ? {
        place: { unknown: 'Не указано', inside: 'В помещении', summer: 'На улице летом', outside: 'На улице круглый год' },
        build: { flex: 'Допускается доработка', standard: 'Только серийная УИГ' },
      }
    : {
        supply: { any: 'Любое', 220: '220 В', 380: '380 В' },
        series: { any: 'Любая', base: 'Стандартная', inv: 'Инверторная «В»' },
        pressure: {
          any: 'Любое',
          ...Object.fromEntries([...new Set(rows.map((m) => m.pressure!))].sort((a, b) => a - b).map((x) => [String(x), show(x, 'МПа')])),
        },
      };
  const titles: Record<string, string> = tower
    ? { wet: 'Мокрый термометр летом', dry: 'Максимум воздуха', low: 'Минимум воздуха', place: 'Размещение', build: 'Исполнение' }
    : { supply: 'Питание', series: 'Серия', pressure: 'Давление по каталогу' };
  const adv = tower ? ['low', 'dry', 'place', 'build'] : ['pressure'];
  const quick = tower ? ['wet'] : ['supply', 'series'];
  function problem(key: string, msg: string): never {
    throw Object.assign(new Error(msg), { key });
  }
  function options(raw?: Filter): Filter {
    if (raw === undefined) return { ...defaults };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Object.keys(raw).some((k) => !Object.hasOwn(defaults, k)))
      throw new Error('Параметры относятся к другому типу оборудования.');
    const p: Filter = { ...defaults };
    for (const k of Object.keys(p)) {
      if (!Object.hasOwn(raw, k)) continue;
      const s = raw[k];
      if (choices[k]) {
        if (typeof s !== 'string' || !Object.hasOwn(choices[k], s)) problem(k, 'Уточните выбор в поле «' + titles[k] + '».');
        p[k] = s;
      } else {
        if (s === '') continue;
        const v = String(s).trim().replace('−', '-').replace(',', '.');
        if (!['number', 'string'].includes(typeof s) || !/^[-+]?(?:\d{1,3}(?:\.\d{0,3})?|\.\d{1,3})$/.test(v) || +v < -100 || +v > 100)
          problem(k, 'Поле «' + titles[k] + '» допускает от −100 до 100 °C и до трёх знаков после запятой.');
        p[k] = +v;
      }
    }
    if (tower && p.dry !== '') {
      if (p.low !== '' && p.low > p.dry) problem('low', 'Минимальная температура воздуха выше максимальной.');
      if (p.wet !== '' && p.wet > p.dry) problem('wet', 'Температура по мокрому термометру не может превышать максимальную температуру воздуха.');
    }
    return p;
  }
  // Погрешность только в пределах представления чисел с плавающей точкой.
  const insufficient = (s: number, x: number) => s < x - 16 * Number.EPSILON * Math.max(Math.abs(s), Math.abs(x));
  function match(r: HeatBalance, selection?: Filter) {
    const p = options(selection);
    const gap = tower && p.wet !== '' ? r.cold - Number(p.wet) : null;
    const approach = gap !== null && Math.abs(gap) <= 16 * Number.EPSILON * Math.max(Math.abs(r.cold), Math.abs(Number(p.wet))) ? 0 : gap;
    const limit = approach !== null && approach <= 0;
    const climate =
      tower && (p.place === 'outside' || [p.low, p.dry, p.wet].some((x, i) => x !== '' && (Number(x) > 30 || (i !== 2 && Number(x) < 5))));
    const check = rows.map((m) => {
      const gaps = [];
      if (insufficient(m.kw, r.capacity)) gaps.push('Недостаточно мощности');
      if (tower) {
        if (limit) gaps.push('Недостижима температура');
        if (p.build === 'standard') {
          if (m.custom) gaps.push('Проектная модель');
          if (insufficient(m.pump!, r.flow!)) gaps.push('Мала подача насоса');
          if (climate) gaps.push('Особые условия');
        }
      } else {
        if (p.supply !== 'any' && +p.supply !== m.volts) gaps.push('Питание');
        if (p.pressure !== 'any' && +p.pressure !== m.pressure) gaps.push('Давление');
        if (p.series !== 'any' && m.code.endsWith('В') !== (p.series === 'inv')) gaps.push('Серия');
      }
      const modify = tower && insufficient(m.pump!, r.flow!);
      return { model: m, gaps, modify, status: gaps[0] || (modify ? 'Проверить насос' : m.custom || climate ? 'По заданию' : 'По номиналу') };
    });
    const candidates = check.filter((row) => !row.gaps.length);
    const m = candidates[0]?.model;
    const beyond = insufficient(rows.at(-1)!.kw, r.capacity);
    const notes = [];
    let label,
      state,
      reason = '';
    if (limit) {
      state = 'limit';
      label = 'Одной градирни недостаточно';
      reason =
        'На выходе требуется ' +
        show(r.cold, '°C', 6) +
        ', по мокрому термометру ' +
        show(Number(p.wet), '°C') +
        '. Нужна холодильная ступень или пересмотр температуры подачи.';
    } else if (!m) {
      state = 'none';
      if (tower) {
        label = p.build === 'standard' ? 'Серийная УИГ не выбрана' : 'Индивидуальный расчёт УИГ';
        if (beyond) reason = 'Требуется больше ' + show(rows.at(-1)!.kw, 'кВт', 6) + '. Рассмотрите секционную систему по техническому заданию.';
        else if (climate) reason = 'Условия выходят за рамки стандартного исполнения. Нужен проект для заданного климата.';
        else reason = 'Среди серийных УИГ нет сочетания требуемой мощности и подачи одного насоса. Проверьте возможность доработки.';
      } else {
        label = 'Серийный чиллер не найден';
        reason = beyond
          ? 'Требуется больше ' + show(rows.at(-1)!.kw, 'кВт', 6) + '. В ряду УИЧ нет одной машины такой мощности.'
          : 'Нет модели с нужной мощностью и выбранными характеристиками. Проверьте питание, серию и давление.';
        notes.push('Состав системы из нескольких машин требует отдельного расчёта.');
      }
    } else if (tower) {
      const change = candidates[0].modify;
      state = change || climate || m.custom ? 'custom' : 'nominal';
      label = change ? 'База для доработки' : m.custom || climate ? 'По техническому заданию' : 'Предварительно по мощности';
      if (change) {
        notes.push(
          'Расчётный расход ' +
            show(r.flow!, 'м³/ч', 6) +
            ' превышает подачу одного насоса ' +
            show(m.pump!, 'м³/ч') +
            '. Пересчитайте насосную группу и сопротивление контура.',
        );
        const stock = candidates.find((c) => !c.modify && !c.model.custom);
        if (stock && !climate) notes.push('По мощности и подаче без замены насоса проверьте ' + stock.model.code + '.');
      }
      if (change) notes.push('Показаны характеристики до доработки.');
      if (climate) {
        if (p.place === 'outside' || [p.low, p.dry].some((a) => a !== '' && Number(a) < 5))
          notes.push('Нужно зимнее исполнение и защита от замерзания.');
        if ([p.low, p.dry, p.wet].some((a) => a !== '' && Number(a) > 30)) notes.push('Проверьте исполнение для воздуха выше +30 °C.');
      }
      if (m.custom) notes.push('Этот типоразмер проектируется по техническому заданию.');
      if (approach === null)
        notes.push('Уточните летнюю температуру по мокрому термометру. Пока неизвестно, удастся ли охладить жидкость до заданной температуры.');
      else
        notes.push(
          'На выходе жидкость должна быть теплее воздуха по мокрому термометру на ' +
            show(approach, '°C', 6) +
            '. Подтвердите теплоотвод в этих условиях.',
        );
      if (!change) notes.push('Проверьте напор насоса в рабочей точке и условия размещения.');
    } else {
      state = 'nominal';
      label = 'Предварительно по мощности';
      notes.push('Проверьте холодопроизводительность при заданных температурах, допустимый расход и напор по паспорту.');
      if (r.v.mode === 'tank') notes.push('Подбор по средней нагрузке. Уточните пиковую нагрузку.');
    }
    if (m && r.v.fluid === 'other') notes.push('Для указанной жидкости подтвердите совместимость, температурный диапазон и мощность.');
    const code = m ? m.code : label;
    const advice = [reason, ...notes].filter(Boolean).join(' ');
    const metrics = m
      ? [
          ['Номинал по каталогу', m.kcal, 'ккал/ч'],
          [tower ? 'Теплоотвод градирни' : 'Номинальная холодопроизводительность', m.kw, 'кВт', 6],
          ['Сверх потребности с запасом', insufficient(r.capacity, m.kw) ? m.kw - r.capacity : 0, 'кВт'],
          ...(tower
            ? [
                ['Подача одного насоса', m.pump, 'м³/ч'],
                ['Электрическая мощность в работе', m.power, 'кВт'],
                ['Максимум для ввода', m.peak, 'кВт'],
              ]
            : [
                ['Электрическая мощность по каталогу', m.power, 'кВт'],
                ['Питание модели', m.volts, 'В'],
                ['Рабочее давление контура', m.pressure, 'МПа'],
                ['Штуцеры', m.port, ''],
              ]),
        ]
      : [];
    if (approach !== null) metrics.push(['Выход минус мокрый термометр', approach, '°C', 6]);
    return { check, code, label, state, model: m, advice, metrics, p, approach };
  }
  function apply(r: HeatBalance, raw?: Filter) {
    const picked = match(r, raw);
    r.v.pick = picked.p;

    for (const [k, val] of Object.entries(picked.p)) {
      if (choices[k]) r.input.push([titles[k], choices[k][val], '']);
      else if (val !== '') r.input.push([titles[k], val, '°C']);
      else if (k === 'wet') r.input.push([titles[k], 'Не указан', '']);
    }
    if (tower) {
      r.main[0] = ['duty'].includes(r.v.mode) ? (r.v.res ? 'Требуемый теплоотвод с запасом' : 'Требуемый теплоотвод') : r.main[0];
      r.rows = r.rows.filter((row) => row[0] !== 'Электрическая мощность');
      for (const row of r.rows) if (row[0] === 'Холодопроизводительность для подбора') row[0] = 'Теплоотвод для подбора';
    } else {
      const electric = r.rows.find((row) => row[0] === 'Электрическая мощность');
      if (electric) electric[0] = 'Электрическая мощность по EER';
    }
    r.note =
      (r.v.fluid === 'other' ? 'Свойства жидкости заданы вручную.' : 'Свойства воды приняты постоянными.') +
      (r.v.mode === 'tank' ? ' Теплоёмкость стенок не учтена.' : '') +
      (r.electrical !== null ? ' Расчёт по EER относится к рабочей нагрузке без запаса.' : '');
    return Object.assign(r, { selection: picked });
  }
  // Границы строк каталога УИГ в кг и кВт. Порядок соответствует росту
  // теплоотвода. Пара строк у 160Т относится к одной градирне.
  // Названия печей указаны только для опубликованных сочетаний параметров.
  const bounds: Record<string, [number, number, string, number?, boolean?][]> = {
    'УИГ-10Т': [[100, 100, 'УИ-0.1Т-100', 50]],
    'УИГ-20Т': [[150, 160, 'УИ-0.15Т-160']],
    'УИГ-30Т': [[350, 300, 'УИ-0.35Т-300', 250]],
    'УИГ-40Т': [[500, 400, 'УИ-0.5Т-400', 500, true]],
    'УИГ-60Т': [[750, 500, 'УИ-0.75Т-500']],
    'УИГ-80Т': [[1000, 800, 'УИ-1Т-800']],
    'УИГ-100Т': [[1500, 900, '', 0]],
    'УИГ-120Т': [[2000, 1000, '', 0]],
    'УИГ-160Т': [
      [1500, 1200, 'УИ-1.5Т-1200', 1500, true],
      [2000, 1500, '', 0, true],
    ],
    'УИГ-200Т': [[2000, 1600, '']],
  };
  const pair = (kg: number, kw: number) => fmt(kg, 6) + ' кг · ' + fmt(kw, 6) + ' кВт';
  const presets = tower
    ? rows.flatMap((model) =>
        model.furnace!.map((profile, i) => {
          const [kg, kw, oven, from = kg, fixed = false] = bounds[model.code][i];
          return { profile, model, kg, kw, oven, from, fixed };
        }),
      )
    : [];
  type Preset = (typeof presets)[number];
  type Example = Partial<Preset> & { profile: string; section?: boolean };
  const types: Example[] = [...presets];
  if (tower) types.push({ profile: '3 000 кг · от 2 000 кВт', section: true, kg: 3000, kw: 2000 }, { profile: 'Другие параметры' });
  // Внутри одной строки УИГ более близкий пример печи не меняет типоразмер.
  const smaller: Record<string, [number, number, string][]> = {
    'УИГ-30Т': [
      [250, 160, 'УИ-0.25Т-160'],
      [250, 250, 'УИ-0.25Т-250'],
    ],
    'УИГ-160Т': [[2000, 1200, 'УИ-2Т-1200']],
  };
  function furnace(raw: Request) {
    const legacy = Object.hasOwn(raw, 'profile');
    const allowed = ['version', 'system', 'mode', 'fluid', 'engineering', 'pick', ...(legacy ? ['profile'] : ['mass', 'furnacePower'])];
    if (
      !tower ||
      raw.engineering !== false ||
      raw.fluid !== 'unset' ||
      !raw.pick ||
      typeof raw.pick !== 'object' ||
      Array.isArray(raw.pick) ||
      Object.keys(raw.pick).length ||
      Object.keys(raw).some((k) => !allowed.includes(k))
    )
      throw new Error('Для одной печи укажите массу плавки и мощность печи.');
    const v: Request = { system: 'tower', mode: 'furnace', fluid: 'unset', engineering: false, pick: {} };
    const input: (string | number)[][] = [['Теплоноситель', 'Не задан', '']];
    let choice: Example | undefined,
      caption,
      section = false,
      manualNote = '',
      ref = null,
      method = '';
    if (legacy) {
      // Не приписываем старым записям с диапазонами конкретные значения.
      choice = types.find((t) => t.profile === raw.profile);
      if (!choice) throw new Error('Такого примера нет в каталоге УИГ.');
      v.profile = caption = choice.profile;
      section = Boolean(choice.section);
      input.push(['Садка и мощность печи', caption, '']);
    } else {
      const kg = (v.mass = B.number(raw.mass, 'mass', 'furnace'));
      const kw = (v.furnacePower = B.number(raw.furnacePower, 'furnacePower', 'furnace'));
      caption = pair(kg, kw);
      input.push(['Масса плавки', kg, 'кг', 6], ['Мощность печи', kw, 'кВт', 6]);
      // Не экстраполируем ниже первой массы или выше последней пары.
      const matched = kg >= presets[0].from ? presets.find((t) => kg <= t.kg && kw <= t.kw) : undefined;
      choice = matched;
      section = kg >= 3000 && kw >= 2000;
      if (!matched) {
        manualNote =
          kg < presets[0].from
            ? 'Масса плавки меньше 50 кг. Для таких печей в шкале УИГ нет примера.'
            : section
              ? 'Для таких печей рассматривают секционную систему или индивидуальную градирню.'
              : 'Данные выходят за пределы шкалы для одной градирни. Самый крупный пример в каталоге — 2 000 кг и 1 600 кВт.';
      } else {
        // Пример должен оставаться в пределах выбранной строки даже при двух строках одной УИГ.
        const [mass, power, oven] = (smaller[matched.model.code] || []).find(
          ([a, b]) => kg <= a && kw <= b && a <= matched.kg && b <= matched.kw,
        ) || [matched.kg, matched.kw, matched.oven];
        const inRange = kg >= matched.from && (!matched.fixed || kw === matched.kw);
        const exact = inRange && Boolean(oven) && kg === mass && kw === power;
        method = exact ? 'Совпадение по обоим параметрам' : inRange ? 'По диапазону каталога' : 'По аналогии';
        ref = { mass, power, oven, method, profile: matched.profile };
        const before = presets
          .slice(0, presets.indexOf(matched))
          .filter((t) => t.model !== matched.model)
          .at(-1);
        const by =
          before && kg > before.kg && kw > before.kw ? 'Масса и мощность выше' : before && kg > before.kg ? 'Масса плавки больше' : 'Мощность выше';
        manualNote = before
          ? by + ', чем в примере для ' + before.model.code + ' (' + pair(before.kg, before.kw) + ').'
          : 'Это первый типоразмер в шкале УИГ.';
        if (matched.model.code === 'УИГ-160Т') {
          manualNote = 'Для УИГ-120Т в каталоге указаны печи до 1 000 кВт. Ваша печь мощнее.';
          if (oven === 'УИ-2Т-1200') manualNote += ' Для УИГ-160Т в каталоге приведён пример до 2 000 кг при 1 500 кВт.';
        }
      }
    }
    const m = choice?.model;
    const label = m
      ? (legacy ? 'Ориентир для одной печи' : method) + (m.custom ? ' · по заданию' : '')
      : section
        ? 'Секционная или индивидуальная УИГ'
        : 'Нужен тепловой расчёт';
    const note = 'Мощность печи не определяет тепловую нагрузку контура.';
    const comparison = ref ? (ref.oven ? ref.oven + ' · ' + pair(ref.mass, ref.power) : ref.profile) : '';
    const explanation = ref ? 'Для сравнения — ' + comparison + '. ' + manualNote : manualNote || 'Выбран пример из каталога УИГ.';
    const advice =
      (m
        ? (m.custom ? 'Исполнение по техническому заданию. ' : '') +
          'Подбор предварительный. Теплоотвод указан по каталогу градирни. Проверьте пиковую нагрузку на воду, расход, напор и летние условия. '
        : 'Состав системы определяют индивидуально. ') +
      'Если известна тепловая нагрузка, выберите «По нагрузке», для проверки по замерам — «По расходу».';
    const metrics = m
      ? [
          ['Номинал по каталогу', m.kcal, 'ккал/ч'],
          ['Теплоотвод градирни', m.kw, 'кВт'],
          ['Подача одного насоса', m.pump, 'м³/ч'],
          ['Электрическая мощность в работе', m.power, 'кВт'],
          ['Максимум для ввода', m.peak, 'кВт'],
        ]
      : [];
    const selection = { state: m ? (m.custom ? 'custom' : 'nominal') : 'none', model: m, code: m?.code || label, label, advice, metrics, check: [] };
    const detail = ref
      ? [
          [ref.oven ? 'Печь для сравнения' : 'Ориентир по каталогу', comparison, ''],
          ['Условие выбора', manualNote, ''],
        ]
      : !legacy
        ? [['Причина', manualNote, '']]
        : [];
    return {
      v,
      selection,
      main: ['Одна индукционная печь', caption, ''],
      electrical: null,
      input,
      ref,
      explanation,
      comparison,
      rows: [...detail, ['Тепловая нагрузка', 'Требует расчёта', ''], ...metrics],
      note,
    };
  }

  function calculate(raw: Request) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Нет исходных данных.');
    if (kind !== raw.system && raw.system !== undefined) throw new Error('Выберите калькулятор для этого оборудования.');
    if (tower && (raw.mode === 'tank' || raw.eer != null)) throw new Error('Указаны параметры другого оборудования.');
    if (raw.mode === 'furnace') return furnace(raw);
    const r = B.calculate(raw);
    r.v.system = kind;
    return apply(r, raw.pick);
  }
  function restore(v: Request, version: number) {
    if (version === 3) {
      if (!v || v.system !== kind || !v.pick) throw new Error('Нужен проект или ссылка для этого калькулятора.');
      return calculate(v);
    }
    if (tower || v?.system !== undefined) throw new Error('Параметры относятся к другому калькулятору.');
    return calculate(B.restore(v, version).v);
  }
  return { ...B, calculate, restore, defaultsPick: defaults, choices, titles, adv, quick, rows, match, types };
}
