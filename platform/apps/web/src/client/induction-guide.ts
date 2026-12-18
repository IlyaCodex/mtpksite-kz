import { calculationNumber } from './calculator-format';
import {
  catalogPoints,
  fmt as formatValue,
  frequencyText as formatFrequency,
  needed,
  prop,
  solve,
  trialCriterion,
  trialFrequency,
  type Candidate,
  type HeatingResult,
  type DepthResult,
} from '@mtpk/content-kit/induction';

export const fmt = (n: number, digits?: number) => calculationNumber(formatValue(n, digits));
export const frequencyText = (f: number) => calculationNumber(formatFrequency(f));
export const freqUnit = (f: number) => frequencyText(f) + ' кГц';
export const fmtD = (value: number) => fmt(value, value < 0.01 ? 7 : value < 0.1 ? 4 : value < 1 ? 3 : 2);
export const mmText = (value: number) => fmtD(value) + ' мм';

/** Сравниваем частоты при неизменных свойствах материала. */
export function refFor(r: HeatingResult) {
  const key = r.mat.c ? (r.s.t1 >= 770 ? 'hot' : 'cold') : r.s.mat;
  const info: Record<string, string> = {
    hot: 'В оценке для горячей стали удельное сопротивление принято равным 1 мкОм·м, относительная магнитная проницаемость равна 1. По мере нагрева свойства стали меняются.',
    cold: 'Сравнение выполнено для стали при 20 °C. Величина магнитной проницаемости зависит от поля и температуры. В горячем металле результат будет другим.',
    ss: 'Для сравнения взяты свойства стали AISI 304 при 20 °C. Сопротивление меняется при нагреве.',
    cu: 'Для сравнения взяты свойства меди при 20 °C. При нагреве сопротивление увеличивается, ток проникает глубже.',
    al: 'В примере использованы свойства алюминия при 20 °C. При нагреве сопротивление меняется.',
    own: 'Для пересчёта в миллиметры укажите сопротивление и магнитную проницаемость в режиме «Глубина проникновения тока».',
  };
  return { key, props: prop[key], note: info[key] };
}
function caseWindow(c: { lo: number; hi: number }) {
  return frequencyText(c.lo) + '–' + frequencyText(c.hi) + ' кГц';
}
function processNotes(r: HeatingResult) {
  const t = r.s,
    shape = r.sh;
  const sectionByShape: Record<string, string> = {
    bar: 'У прутка диаметром ' + mmText(t.d) + ' до оси ' + mmText(t.d / 2) + '.',
    ball: 'От поверхности шара до центра ' + mmText(t.d / 2) + '.',
    square: 'От середины грани до центра квадрата ' + mmText(t.width / 2) + '.',
    tube: 'Толщина стенки составляет ' + mmText((t.d - t.inside) / 2) + '.',
    flat: 'Толщина пластины ' + mmText(t.thick) + '. При нагреве с двух сторон до середины ' + mmText(t.thick / 2) + '.',
    mass: 'По массе можно оценить затраты энергии. Для расчёта частоты нужны форма и размеры нагреваемого участка.',
    skin: 'Диаметр вала ' + mmText(t.d) + ', длина зоны ' + mmText(t.len) + '.',
    face: 'Толщина пластины ' + mmText(t.thick) + '. При одностороннем нагреве тепло уходит на обратную сторону.',
  };
  const section = sectionByShape[shape];
  const centers: Record<string, string> = {
    bar: 'сердцевина',
    tube: 'внутренняя стенка',
    flat: 'середина пластины',
    ball: 'центр шара',
    square: 'центр сечения',
  };
  const center = centers[shape] || 'внутренняя часть детали';
  const bulk = [
    'Ток проникает глубже. В массивной заготовке это помогает уменьшить перепад температуры. В тонком сечении эффективность может снизиться.',
    'Тепло выделяется ближе к поверхности. За ' + fmt(t.time, 3) + ' с ' + center + ' может не прогреться до ' + fmt(t.t1, 2) + ' °C.',
    r.op === 'forge'
      ? 'Перед ковкой проверьте прогрев центра и охлаждение поверхности за время переноса к прессу.'
      : r.op === 'anneal'
        ? 'Проверьте равномерность нагрева до выдержки. Время выдержки и охлаждения в расчёт нагрева не входит.'
        : 'Сравните температуру поверхности и внутренних слоёв в конце нагрева. Для выравнивания может потребоваться выдержка.',
  ];
  const instructions: Record<string, string[]> = {
    hard: [
      'Ток проникает глубже. При том же времени может сильнее прогреться металл под заданным слоем.',
      'Тепло выделяется ближе к поверхности. Возможен перегрев поверхности, пока металл на заданной глубине ещё недостаточно горячий.',
      'После охлаждения измерьте твёрдость на поверхности и по глубине сечения. На результат влияют марка стали, зазор до индуктора, мощность, время и охлаждение.',
    ],
    braze: [
      'Может сильнее прогреться массивная часть узла. Проверьте нагрев соседних участков.',
      'Нагрев сосредотачивается у поверхности. Тонкая кромка может перегреться до прогрева всего зазора.',
      'Уточните материалы и толщину обеих стенок, расположение шва и форму индуктора. Проверьте растекание припоя и заполнение зазора.',
    ],
    fit: [
      'При наружном нагреве кольца тепло выделяется глубже в стенке. У тонкой стенки проверьте эффективность нагрева.',
      'Наружная поверхность нагревается быстрее внутренней. Отверстие может расшириться с задержкой.',
      'Измерьте расширение отверстия к моменту сборки. Проверьте максимальную температуру и время переноса.',
    ],
    repair: [
      'Тепло выделяется глубже. Проверьте, какие соседние детали могут нагреться.',
      'Сильнее нагревается наружный слой. Теплу потребуется время, чтобы дойти до посадки.',
      'Для выбора режима нужны размеры посадки, доступ для индуктора и предельная температура соседних узлов.',
    ],
  };
  const [lower, higher, test] = instructions[r.op] || bulk;
  return { section, lower, higher, test: test + (['flat', 'square', 'face'].includes(shape) ? ' Проверьте нагрев углов и кромок.' : '') };
}
export function guideFor(r: HeatingResult, m?: Candidate) {
  const t = r.s,
    manual = !!t.freq,
    automatic = { ...t, freq: 0 },
    criterion = trialCriterion(automatic);
  const valid = m && !m.flaws.length,
    point = valid ? trialFrequency(automatic, m) : null;
  const f = t.freq || point?.f || null,
    ref = refFor(r),
    info = processNotes(r);
  const caseRule = criterion.type === 'case',
    solid = criterion.type === 'solid',
    seat = criterion.type === 'seat';
  const caselimit = caseRule && !!f && (f < criterion.lo - 1e-9 || f > criterion.hi + 1e-9);
  const outside = !!f && (caselimit || (solid && f < criterion.lo - 1e-9));
  const catalog = valid ? m.b.map((x) => x.join('–')).join(' или ') + ' кГц' : '';
  const title = manual ? 'Заданная частота' : f ? 'Частота для пробы' : 'Как уточнить частоту';
  let lead = '',
    why = '',
    limit = '',
    warning = '',
    extra = '';
  if (caseRule) {
    const c = criterion;
    lead =
      'Для закалки на ' +
      mmText(t.layer) +
      ' приняли глубину проникновения тока ' +
      mmText(c.target!) +
      '. Расчёт для горячей стали даёт ' +
      freqUnit(c.ideal!) +
      '.';
    why =
      info.section +
      ' Для первого приближения умножаем требуемую глубину закалки на 1,5. Это допущение для подбора. Часть тепла отводится вглубь детали.';
    limit =
      'Для этой детали рассматриваем глубину проникновения тока от ' +
      mmText(1.2 * t.layer) +
      ' до ' +
      mmText(Math.min(c.room, 2 * t.layer)) +
      '. ' +
      (c.room < 2 * t.layer ? 'Верхнюю границу ограничивают размеры зоны. ' : 'Границы получены умножением глубины закалки на 1,2 и 2. ') +
      'Этому интервалу соответствуют частоты ' +
      caseWindow(c) +
      '.';
    if (point?.f && (point.edge || point.limited)) {
      if (!manual && point.edge)
        lead += ' Для ' + m!.name + ' ближайшая граница диапазона — ' + freqUnit(c.ideal! < point.band[0] ? point.band[0] : point.band[1]) + '.';
      limit +=
        ' ' +
        (point.edge ? 'Расчётная точка выходит за диапазон ' + point.band.join('–') + ' кГц. ' : '') +
        'Для пробы на ' +
        m!.name +
        ' ближайший ориентир в пределах отбора — ' +
        freqUnit(point.f) +
        '.';
    }
    if (!point?.f && valid) limit += ' У выбранной модели нет подходящей точки по этим критериям. Уточните режим с технологом.';
    if (caselimit)
      warning =
        'Заданные ' +
        freqUnit(f!) +
        (f! < criterion.lo ? ' ниже' : ' выше') +
        ' расчётного интервала ' +
        caseWindow(c) +
        ' для закалки на ' +
        mmText(t.layer) +
        '. Совпадение с диапазоном установки не подтверждает глубину закалки.';
    extra =
      'Если ввести ' +
      mmText(t.layer) +
      ' как глубину проникновения тока в горячую сталь, получится ' +
      freqUnit(needed(t.layer, 1, 1)) +
      '. На этой глубине амплитуда плотности тока в расчётной модели снижается примерно до 37 % от поверхностной. Глубину закалки определяют по твёрдости после охлаждения.';
  } else if (solid) {
    lead = info.section + ' Для прогрева сечения ищем самую низкую доступную частоту с учётом размеров детали.';
    const dimension: Record<string, string> = {
      bar: 'четверть диаметра прутка',
      square: 'четверть стороны квадрата',
      flat: 'половина меньшего размера поперечного сечения пластины',
    };
    why =
      'Для охватывающего индуктора ограничиваем расчётную глубину проникновения тока величиной ' +
      mmText(criterion.room) +
      '. Это ' +
      dimension[r.sh] +
      '. Так учитываем возможное ослабление встречных токов.';
    limit =
      'Расчётная нижняя граница составляет ' +
      freqUnit(criterion.lo) +
      '.' +
      (point?.f ? ' С учётом диапазона ' + point.band.join('–') + ' кГц у ' + m!.name + ' для сравнения берём ' + freqUnit(point.f) + '.' : '');
    if (outside)
      warning = 'Заданные ' + freqUnit(f!) + ' ниже расчётной границы ' + freqUnit(criterion.lo) + ' для этого сечения. Нужна проверка на детали.';
  } else if (seat) {
    lead = info.section + ' При наружном нагреве кольца важно прогреть стенку до отверстия.';
    why = point?.f
      ? 'Нижняя граница диапазона ' +
        point.band.join('–') +
        ' кГц даёт наибольшую глубину проникновения тока для этого исполнения. Берём её для сравнения.'
      : 'Для тонкой стенки проверьте размеры и расположение индуктора. Частоту по одной толщине не назначаем.';
  } else {
    lead = info.section;
    const reasons: Record<string, string> = {
      properties: 'Для подбора нужны электрические и магнитные свойства материала при рабочей температуре.',
      tube: 'Для трубы важны толщина стенки, диаметр витков и сторона нагрева.',
      ball: 'Для шара нужны форма индуктора и зазор по поверхности.',
      geometry: 'Для заданной глубины размеры зоны слишком малы для этой оценки. Нужен чертёж с размерами и расположением индуктора.',
      ring: 'Для расчёта кольца выберите «Труба / кольцо» и задайте оба диаметра.',
      temperature: 'Для этой марки и температуры нужно проверить свойства материала в рабочем поле и пригодность режима.',
      mass: r.op === 'hard' ? 'Укажите глубину закалки, выбрав поверхность вала или плоский слой.' : '',
    };
    why = reasons[criterion.type] || '';
  }
  if (manual && !warning)
    warning =
      'Частота ' +
      freqUnit(f!) +
      ' задана вручную.' +
      (caseRule ? ' Она входит в расчётный интервал ' + caseWindow(criterion) + '.' : '') +
      ' Проверьте нагрев под нагрузкой.';
  // Снятие ограничения отменяет замер для прежней частоты.
  const automaticResult = manual
    ? solve({
        ...t,
        freq: '',
        conversion: t.conversion || '',
        meter: '',
        tariff: t.tariff ?? '',
        warm: t.warm || '',
        low: t.calibrated ? t.prevLow : t.low,
        high: t.calibrated ? t.prevHigh : t.high,
        calibrated: false,
      })
    : null;
  const suggested = automaticResult && !('error' in automaticResult) ? automaticResult.choices[0] : undefined;
  const auto =
    manual && suggested?.point.f
      ? 'При автоматическом подборе ориентир для пробы на ' +
        suggested.name +
        ' — ' +
        freqUnit(suggested.point.f) +
        '.' +
        (suggested.robust ? '' : ' Мощности хватит только при достаточной передаче энергии в металл.')
      : '';
  return { manual, f, ref, title, lead, why, limit, extra, auto, warning, catalog, info, outside, valid, point };
}
export function depthNote(f: DepthResult) {
  const cold = f.state === 'cold',
    hot = f.state === 'hot';
  let text =
    'На этой глубине амплитуда плотности тока составляет около 37 % от значения на поверхности плоского массивного проводника. Глубину закалки проверяют после охлаждения.';
  if (cold)
    text += ' Вы выбрали сталь при 20 °C. Для нагрева выше точки Кюри выберите горячую сталь. Для одной и той же глубины частота будет другой.';
  if (hot) text += ' Для закалки задайте требуемую глубину в режиме «Подбор по детали».';
  if (!f.matches.length)
    text =
      'Частота ' +
      freqUnit(f.freq) +
      (f.freq < catalogPoints[0]
        ? ' ниже минимальной частоты ' + freqUnit(catalogPoints[0])
        : f.freq > catalogPoints.at(-1)!
          ? ' выше максимальной частоты ' + freqUnit(catalogPoints.at(-1)!)
          : ' вне рабочих диапазонов') +
      ' в каталоге. ' +
      text;
  else text += ' Список серий учитывает только частоту. При подборе дополнительно проверяются операция, размеры, мощность и питание.';
  return text;
}
export function timerNote(model?: Candidate) {
  if (!model || model.good) return '';
  return model.feasible
    ? 'Часть расчётного времени выходит за пределы таймера 1–99 с. Выпуск указан для доступной части интервала.'
    : 'Расчётное время выходит за пределы таймера 1–99 с. Согласуйте управление нагревом с инженером.';
}
