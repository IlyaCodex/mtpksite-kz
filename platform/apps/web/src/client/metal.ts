import { calculationNumber } from './calculator-format';
import * as E from '@mtpk/content-kit/metal';
import type { Dimensions, MetalData, MetalGrade, ElementRange, Profile, Process, Sortament } from '@mtpk/content-kit/metal';

type LineItem = {
  name: string;
  grade: string;
  standard: string;
  basis: string;
  params: string;
  density: number;
  densityBasis: string;
  count: number;
  mass: number;
  total: number;
  surface: number;
  volume: number;
  cost: number | null;
};
type Viewer = { update: (shape: string, params: Dimensions, group: string, profile: Profile | null) => void };

declare global {
  interface Window {
    MetalData: MetalData;
    MetalSortament: Sortament;
    MetalViewer: Viewer;
  }
}

/** Не загружаем справочники и Three.js при переходе на другую вкладку по прямой ссылке. */
function resource(name: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/kalkulyatory/metalla/' + name + '.js?v=6';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(name));
    document.head.append(script);
  });
}

export async function initMetal(host: HTMLElement) {
  const status = host.querySelector<HTMLElement>('[data-metal-status]')!;
  try {
    await Promise.all([resource('materials'), resource('sortament'), resource('viewer').catch(() => undefined)]);
  } catch {
    status.textContent = 'Не удалось загрузить калькулятор. Обновите страницу.';
    return;
  }
  const D = window.MetalData,
    S = window.MetalSortament;
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => host.querySelector<T>(selector)!;
  const all = <T extends HTMLElement = HTMLButtonElement>(selector: string) => [...host.querySelectorAll<T>(selector)];
  const esc = (s: unknown) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  const fmt = (x: number | null | undefined, n = 3) =>
    x != null && Number.isFinite(x)
      ? calculationNumber(x.toLocaleString(
          'ru-RU',
          x !== 0 && Math.abs(x) < 10 ** -n ? { maximumSignificantDigits: 4, useGrouping: false } : { maximumFractionDigits: n },
        ))
      : '—';
  const values: Record<string, number> = {
    steel: 7850,
    stainless: 7900,
    aluminium: 2700,
    copper: 8900,
    brass: 8500,
    bronze: 8800,
    titanium: 4500,
    nickel: 8300,
    castiron: 7200,
  };
  const state = {
    normid: null as string | null,
    view: '3d',
    tab: 'calc',
    material: 'steel-45',
    shape: 'round',
    params: E.defaults('round'),
    mode: 'mass',
    target: 10,
    count: 1,
    rho: 7850,
    customDensity: false,
    price: '',
    query: '',
    group: 'all',
    limit: 30,
    basket: [] as LineItem[],
    compared: [] as string[],
  };
  let result: ReturnType<typeof E.calculate> | null = null,
    actualParams: Dimensions = {},
    noticeTimer: ReturnType<typeof setTimeout> | undefined,
    missingNorm = false;
  const normRecord = () => S.records.find((r) => r.id === state.normid) || null;
  const calculate = (p: Dimensions, rho: number, count = 1) => {
    const r = normRecord();
    return r ? E.calculateProfile(r, p.L, rho, count) : E.calculate(state.shape, p, rho, count);
  };

  try {
    const saved = JSON.parse(localStorage.getItem('ui-metal-workspace-v2') || 'null') as {
      basket?: Array<LineItem & { source?: unknown }>;
      compared?: string[];
    } | null;
    if (saved) {
      if (Array.isArray(saved.basket))
        state.basket = saved.basket
          .filter((x) => x && typeof x.name === 'string' && Number.isFinite(x.total) && x.total >= 0)
          .slice(0, 200)
          .map(({ source, ...item }) => item);
      if (Array.isArray(saved.compared)) state.compared = saved.compared.filter((id) => D.materials.some((m) => m.id === id)).slice(0, 4);
    }
  } catch {}
  const material = () => D.materials.find((m) => m.id === state.material) || D.materials[0];
  function persist() {
    try {
      localStorage.setItem('ui-metal-workspace-v2', JSON.stringify({ basket: state.basket, compared: state.compared }));
    } catch {
      toast('Браузер не разрешил сохранение. Расчёт можно выгрузить в CSV.');
    }
  }
  function toast(s: string) {
    const destination = picker.open ? picker : host;
    destination.append($('#notice'));
    $('#notice').textContent = s;
    $('#notice').hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => ($('#notice').hidden = true), 4500);
  }
  function num(s: unknown) {
    const x = String(s).replace(/\s/g, '').replace(',', '.');
    return x === '' ? NaN : Number(x);
  }
  const inputValue = (x: number) => (Number.isFinite(x) ? String(x) : '');
  function label(k: string) {
    const id = state.shape;
    if (k === 'D' && ['round', 'sphere', 'rebar'].includes(id)) return id === 'rebar' ? 'Номинальный диаметр' : 'Диаметр';
    if (k === 'd') return id === 'cone' ? 'Диаметр верхнего основания' : 'Внутренний диаметр';
    if (k === 'D' && id === 'cone') return 'Диаметр нижнего основания';
    if (id === 'angle' && ['a', 'b', 't'].includes(k)) return { a: 'Ширина первой полки', b: 'Ширина второй полки', t: 'Толщина полки' }[k]!;
    if (k === 'a')
      return id === 'hex' ? 'Размер под ключ' : id === 'trapezoid' ? 'Верхнее основание' : id === 'square' ? 'Сторона квадрата' : 'Высота полки';
    if (k === 'b') return id === 'trapezoid' ? 'Нижнее основание' : ['channel', 'beam'].includes(id) ? 'Ширина полки' : 'Ширина';
    if (k === 't' && ['sheet', 'strip'].includes(id)) return 'Толщина';
    if (k === 'H' && id === 'flange') return 'Толщина фланца';
    return E.dims[k][0];
  }
  function densityReset() {
    const m = material();
    state.rho = m.density || values[m.group] || 7850;
    state.customDensity = false;
  }
  const picker = $<HTMLDialogElement>('#metal-picker');
  const search = $<HTMLInputElement>('#search');
  let inspected = material();
  function setMaterial(id: string) {
    if (!D.materials.some((m) => m.id === id)) return;
    state.material = id;
    densityReset();
    renderCalculator();
    renderMaterial($('#materialcard'));
    picker.close();
  }
  function field(k: string) {
    const d = E.dims[k],
      readonly = state.mode === k;
    return `<label><span class="fieldlabel">${esc(label(k))}${readonly ? ' · итог' : ''}</span><span class="num"><input inputmode="decimal" autocomplete="off" data-param="${k}" aria-label="${esc(label(k))}" value="${readonly ? '' : inputValue(state.params[k])}" ${readonly ? 'readonly' : ''}><span>${d[1]}</span></span></label>`;
  }
  function makeExample(t: Process) {
    if (!t.case) return '';
    const x = t.case;
    return `<details class="mk-example"><summary>Пример расчёта · ${esc(x.title)}</summary><p>${esc(x.intro)}</p><dl>${x.values.map(([key, val]) => `<div><dt>${esc(key)}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl><p>${esc(x.note)}</p></details>`;
  }
  function makeRoutes(t: Process) {
    return `<div class="mk-options">${(t.options ?? []).map(([h, p]) => `<div><h4>${esc(h)}</h4><p>${esc(p)}</p></div>`).join('')}</div>${makeExample(t)}`;
  }
  function renderProcessStep(m: MetalGrade, heading: string, body: string) {
    const safe = esc(body);
    if (m.id !== 'steel-45' || heading !== 'Выплавка') return safe;
    return safe.replace(
      'индукционной плавильной печи',
      '<a class="mk-furnace" href="/products/induktsionnye-plavilnye-pechi/po-stali/" target="_blank" rel="noopener noreferrer" title="Печи для стали и чугуна · откроется в новой вкладке">индукционной плавильной печи</a>',
    );
  }
  function techMarkup(m: MetalGrade, shape: string | null = null) {
    const base = m.technology;
    const view = shape && base.views?.[shape];
    const t = view ? { ...base, ...D.processVariants[view] } : base;
    const label = esc(t.label);
    const phases = `<ol class="mk-flow">${t.steps.map(([h, b]) => `<li><strong>${esc(h)}</strong><p>${renderProcessStep(m, h, b)}</p></li>`).join('')}</ol>`;
    const controls = t.controls.length
      ? `<div class="mk-chem"><b>Контроль состава</b>${t.controls.map(([e, v]) => `<span>${esc(e)} ${esc(v)}</span>`).join('')}</div>`
      : '';
    const body = `<header class="mk-heading"><h3>${esc(t.title)}</h3><span>Пример технологии</span></header>${phases}${controls}`;
    const buy = `<p class="mk-buy"><strong>Что уточнить при заказе</strong> ${esc(t.tip)}</p>`;
    const note = `<p class="mk-note">Способ производства и состояние поставки зависят от вида изделия и условий заказа. Фактические данные партии смотрите в документе о качестве.</p>`;
    if (!shape)
      return `<details class="mk-short"><summary>${label}</summary><div class="mk-main">${body}${t.options ? makeRoutes(t) : ''}${buy}${note}</div></details>`;
    const [h, p, mode] = D.processForms[t.forms][shape];
    const shapeBox = `<div class="mk-form ${mode === 'check' ? 'mk-check' : ''}"><div class="mk-form-top"><span>${esc(E.shape(shape).name)}</span><h3>${esc(h)}</h3></div>${mode === '45' ? makeRoutes(t) : `<p>${esc(p)}</p>`}</div>`;
    return `<div class="mk-main" data-grade="${esc(m.id)}" data-geometry="${esc(shape)}">${body}${shapeBox}${buy}${note}</div>`;
  }

  function renderCalculator() {
    $('#making').innerHTML = techMarkup(material(), state.shape);
    const s = E.shape(state.shape),
      m = material();
    $('#mc-grade-name').textContent = gradeName(m);
    $('#selected').dataset.groupColor = m.group;
    $('#formulaGrade').textContent = gradeName(m);
    $('#tech-title').textContent = m.technology.label;
    const profiles = all('[data-shape]');
    for (const button of profiles) button.setAttribute('aria-pressed', String(button.dataset.shape === s.id));
    const other = !profiles.some((b) => b.dataset.shape === s.id);
    $('.mc-more').classList.toggle('is-active', other);
    $('#shape-other').textContent = other ? ' · ' + s.name : '';
    $<HTMLSelectElement>('#shape').value = state.shape;
    $<HTMLSelectElement>('#mode').innerHTML =
      '<option value="mass">Масса по размерам</option>' +
      (normRecord() ? ['L'] : s.solve).map((k) => `<option value="${k}">${esc(label(k))} по массе</option>`).join('') +
      '<option value="quantity">Количество из массы</option>';
    if (state.mode !== 'mass' && state.mode !== 'quantity' && (!s.solve.includes(state.mode) || (normRecord() && state.mode !== 'L')))
      state.mode = 'mass';
    $<HTMLSelectElement>('#mode').value = state.mode;
    $('#fields').innerHTML = (normRecord() ? ['L'] : s.fields).map(field).join('');
    $('#targetrow').hidden = state.mode === 'mass';
    $('#targetlabel').textContent = state.mode === 'quantity' ? 'Доступная масса' : 'Известная масса партии';
    $<HTMLInputElement>('#target').value = inputValue(state.target);
    $<HTMLInputElement>('#count').value = inputValue(state.count);
    $('#count-label').textContent = state.mode === 'quantity' ? 'Количество · итог' : 'Количество';
    $<HTMLInputElement>('#count').readOnly = state.mode === 'quantity';
    $<HTMLInputElement>('#density').value = inputValue(state.rho);
    $<HTMLInputElement>('#price').value = state.price;
    $('#shapenote').textContent = normRecord()
      ? s.fields
          .filter((k) => k !== 'L')
          .map((k) => label(k) + ' ' + fmt(state.params[k], 6) + ' мм')
          .join(' · ')
      : s.note || '';
    renderNormPicker();
    renderDensityNote();
    compute();
  }
  function renderDensityNote() {
    const m = material();
    $('#density-value').textContent = fmt(state.rho, 6) + ' кг/м³';
    if (!m.density && !state.customDensity) $('#density-value').prepend('≈ ');
    $('#densitynote').textContent = state.customDensity
      ? 'Плотность задана вами. Используйте значение для нужной марки, температуры и состояния материала.'
      : m.density
        ? m.densityBasis
        : 'Справочное значение для группы «' + m.groupName + '». Если известна плотность конкретной марки, введите её вместо справочной.';
    $('#densitynote').classList.toggle('estimate', !state.customDensity && !m.density);
  }
  function compute() {
    try {
      if (missingNorm && normRecord()) throw Error('Типоразмер не найден. Измените запрос или очистите поле поиска по серии.');
      actualParams = { ...state.params };
      let count = state.count,
        answer = null;
      if (state.mode === 'quantity') {
        if (!(state.target > 0 && Number.isFinite(state.target))) throw Error('Укажите доступную массу больше нуля.');
        const one = calculate(actualParams, state.rho, 1);
        const ratio = state.target / one.mass;
        count = Math.floor(ratio + 4 * Number.EPSILON * Math.max(1, ratio));
        if (count < 1) throw Error('Указанной массы недостаточно даже для одного изделия.');
        state.count = count;
        $<HTMLInputElement>('#count').value = String(count);
        result = calculate(actualParams, state.rho, count);
      } else if (state.mode !== 'mass') {
        const solved = normRecord()
          ? E.solveProfile(normRecord()!, state.rho, count, state.target)
          : E.solve(state.shape, actualParams, state.rho, count, state.mode, state.target);
        answer = solved.answer;
        actualParams = solved.params;
        result = solved.result;
        const input = $<HTMLInputElement>(`[data-param="${state.mode}"]`);
        input.value = fmt(answer, 6);
      } else result = calculate(actualParams, state.rho, count);
      $<HTMLButtonElement>('#share').disabled = false;
      $('#pricewarn').hidden = state.price === '';
      $<HTMLButtonElement>('#calcpanel [data-print]').disabled = false;
      $('#modeltools').hidden = state.view !== '3d';
      const price = state.price === '' ? null : num(state.price);
      if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1e9))
        throw Error('Цена за килограмм должна быть неотрицательным числом.');
      $('#error').hidden = true;
      $('#resultcontent').hidden = false;
      $('#errorresult').hidden = true;
      all('[data-save]').forEach((b) => (b.disabled = false));
      const title =
        state.mode === 'mass' ? (count === 1 ? 'Масса детали' : 'Масса партии') : state.mode === 'quantity' ? 'Полных изделий' : label(state.mode)!;
      const reading = state.mode === 'mass' ? fmt(result.total) : state.mode === 'quantity' ? fmt(count, 0) : fmt(answer, 6);
      const unit = state.mode === 'mass' ? 'кг' : state.mode === 'quantity' ? 'шт.' : 'мм';
      $('#resultlabel').textContent = title;
      $('#shapenote').hidden = !$('#shapenote').textContent;
      const suffix = document.createElement('span');
      suffix.textContent = ' ' + unit;
      $('#mainresult').replaceChildren(reading, suffix);
      $('#mainresult').classList.toggle('mc-long', reading.length > 8);
      $('#mc-compact-label').textContent = title;
      $('#mc-compact-value').textContent = reading + ' ' + unit;
      $('#mc-compact').hidden = false;
      $('#subresult').textContent =
        state.mode === 'quantity'
          ? 'Остаток ' +
            fmt(Math.abs(state.target - result.total) < 8 * Number.EPSILON * state.target ? 0 : state.target - result.total) +
            ' кг без учёта резки'
          : count > 1
            ? fmt(count, 0) + ' шт. × ' + fmt(result.mass) + ' кг'
            : gradeName(material()) + ' · ' + (normRecord()?.designation || E.shape(state.shape).name);
      $('#mc-cost').hidden = price === null;
      $('#mc-cost').textContent = price !== null ? 'Стоимость ' + fmt(result.total * price, 2) + ' ₸' : '';
      const metrics = [];
      if (state.mode !== 'mass') metrics.push(['Масса партии', fmt(result.total) + ' кг']);
      if (result.kgPerM !== null) metrics.push(['Масса 1 м', fmt(result.kgPerM) + ' кг']);
      metrics.push(['Объём', fmt(result.volume, 8) + ' м³'], ['Площадь', fmt(result.surface, 5) + ' м²']);
      $('#metrics').hidden = false;
      $('#metrics').innerHTML = metrics.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
      $('.mc-method').hidden = false;
      $('#method').textContent =
        'Масса = объём × плотность. Площадь включает внутренние поверхности и торцы. Допуски, припуски, окалина и отходы в расчёт не входят.';
      $('#model3d').hidden = state.view !== '3d';
      $('#drawing').hidden = state.view !== 'section';
      if (state.view === 'section') draw(actualParams);
      if (state.view === '3d') $('#boardcaption').textContent = E.shape(state.shape).name + ' · объёмная модель';
      if (state.view === '3d') window.MetalViewer.update(state.shape, actualParams, material().group, normRecord());
      const nr = normRecord();
      if (nr)
        $('#method').textContent =
          'Табличная масса: ' +
          fmt(nr.kgPerM, 4) +
          ' кг/м при 7850 кг/м³. ' +
          (state.rho !== 7850 ? 'Пересчёт по плотности ' + fmt(state.rho, 0) + ' кг/м³ — оценка для выбранного материала. ' : '') +
          'Масса партии равна массе метра профиля, умноженной на длину в метрах и число изделий. Площадь поверхности ориентировочная. Допуски и отходы в расчёт не входят.';
    } catch (e) {
      result = null;
      $<HTMLButtonElement>('#share').disabled = true;
      $<HTMLButtonElement>('#calcpanel [data-print]').disabled = true;
      $('#modeltools').hidden = true;
      $('#error').textContent = e instanceof Error ? e.message : 'Проверьте исходные данные.';
      $('#error').hidden = false;
      $('#mc-issue').textContent = $('#error').textContent;
      $('#resultcontent').hidden = true;
      $('#mc-compact').hidden = $('#metrics').hidden = $('.mc-method').hidden = true;
      $('#pricewarn').hidden = true;
      $('#errorresult').hidden = false;
      all('[data-save]').forEach((b) => (b.disabled = true));
      all<HTMLInputElement>('[data-param]')
        .filter((x) => x.dataset.param === state.mode)
        .forEach((x) => (x.value = ''));
      $('#drawing').hidden = true;
      $('#model3d').hidden = true;
      $('#modelstatus').textContent = 'Модель появится после исправления исходных данных.';
    }
  }
  function chemText(c: ElementRange) {
    if (c.mode === 'wall') return 'Зависит от толщины стенки';
    if (c.mode === 'reference') return c.raw;
    let s = c.raw.replace(/(\d) - (?=\d)/g, '$1–');
    if (/^основ|^осн\./i.test(s)) return 'Основа';
    if (/остал/i.test(s)) return 'Остальное';
    if (/^\d+(?:[.,]\d+)?$/.test(s)) return (c.mode === 'min' ? '≥ ' : '≤ ') + s;
    return s.replace(/^не более/i, '≤').replace(/^не менее/i, '≥');
  }
  function wallTable(m: MetalGrade) {
    if (!m.wall) return '';
    return (
      '<div class="wall-box"><table><caption>Справочный состав по толщине стенки отливки</caption><thead><tr><th>Стенка, мм</th><th>Углерод, %</th><th>Кремний, %</th></tr></thead><tbody>' +
      m.wall.map((r) => '<tr><td>' + esc(r.thickness) + '</td><td>' + esc(r.C) + '</td><td>' + esc(r.Si) + '</td></tr>').join('') +
      '</tbody></table></div>'
    );
  }
  function gradeName(m: MetalGrade) {
    return (m.group === 'steel' || m.group === 'stainless') && !/^Ст\d/.test(m.grade) ? 'Сталь ' + m.grade : m.grade;
  }
  function gradeLinks() {
    return (
      '<div class="variants">' +
      ['кп', 'пс', 'сп'].map((v) => '<button type="button" data-material="steel-ст3' + v + '">Ст3' + v + '</button>').join('') +
      '</div>'
    );
  }
  function elementTiles(m: MetalGrade) {
    if (!m.chem.length) return gradeLinks();
    const rank = (c: ElementRange) => {
      if (/основ|осн\.|остал/i.test(c.raw)) return 10000;
      if (['steel', 'stainless', 'castiron'].includes(m.group) && c.symbol === 'C') return 9999;
      if (c.mode === 'wall') return 9998;
      const range = /\d\s*[-–]\s*\d/.test(c.raw);
      return (range || c.mode === 'min' ? 100 : 0) + Math.max(...(c.raw.match(/\d+(?:[.,]\d+)?/g) || ['0']).map(num));
    };
    const sel = m.chem
      .filter((c) => !['S', 'P', 'Bi', 'As', 'O', 'H', 'Прочие'].includes(c.symbol) && c.mode !== 'reference')
      .sort((a, b) => rank(b) - rank(a))
      .slice(0, 5);
    return sel
      .map(
        (c) =>
          '<div class="element"><strong>' +
          esc(c.symbol) +
          '</strong><small>' +
          esc(c.element) +
          '</small><span>' +
          (c.mode === 'wall' ? 'См. таблицу' : esc(chemText(c)) + (/основ|осн\.|остал/i.test(c.raw) ? '' : ' %')) +
          '</span></div>',
      )
      .join('');
  }
  function renderMaterial(target: HTMLElement, m = material()) {
    target.innerHTML = `<div class="materialhead"><div><h2>${esc(gradeName(m))}</h2><p>${esc(m.subgroup)}</p></div><button data-compare="${esc(m.id)}">${state.compared.includes(m.id) ? 'Убрать из сравнения' : 'Добавить в сравнение'}</button></div>
 ${target.id === 'librarycard' ? techMarkup(m) : ''}
 <div class="materialgrid"><div><h3>Химический состав</h3><div class="tiles">${elementTiles(m)}</div>${wallTable(m)}<p class="help">${m.chem.length ? 'Значения приведены в процентах по массе. Перед заказом сверьте состав с требованиями к изделию.' : 'Для этой записи состав зависит от степени раскисления.'}</p>
 <details ${m.chem.length ? '' : 'hidden'}><summary>Все данные о составе</summary><div class="tablewrap"><table><thead><tr><th>Элемент</th><th>Содержание, %</th></tr></thead><tbody>${m.chem.map((c) => `<tr><td>${esc(c.symbol)} <small>${esc(c.element)}</small></td><td>${esc(chemText(c))}</td></tr>`).join('') || '<tr><td colspan="2">Общее обозначение не задаёт единственный состав. Выберите точную марку и исполнение.</td></tr>'}</tbody></table></div></details>
 <p class="help">${esc(m.notes)}</p></div><div><h3>Применение и обозначения</h3><p>${esc(m.application)}</p><p class="help">${esc(m.applicationBasis)}</p>
 ${m.localAliases?.length ? '<p><strong>Другие обозначения</strong> ' + esc(m.localAliases.join(', ')) + '</p>' : ''}
 <div class="sectiontitle">Зарубежные обозначения и аналоги</div>
 ${m.analogs.map((a) => `<div class="analog${a.unverified ? ' candidate' : ''}"><strong>${esc(a.labels)}</strong><div class="status">${esc(a.status)}</div><p>${esc(a.note)}</p></div>`).join('') || '<p>Для этой марки зарубежное соответствие не подтверждено.</p>'}
 ${m.analogs.length ? '<p class="analog-warning">Сходство по отдельным элементам не гарантирует взаимозаменяемость. Для замены сопоставьте полные нормы состава, свойства изделия, состояние поставки и требования чертежа.</p>' : ''}
 ${m.standardName ? `<p class="help">${esc(m.standardName)}${m.section ? ' · ' + esc(m.section) : ''}</p>` : '<p class="help">Уточните степень раскисления стали.</p>'}</div></div>`;
  }
  function matchNote(m: MetalGrade) {
    const clean = (s: string) =>
      String(s || '')
        .toLowerCase()
        .replace(/^(?:aisi|сае|sae|аиси|uns|din)\s*/, '')
        .replace(/[\s,.;:()\-–—/]/g, '');
    const key = clean(state.query);
    if (key.length < 2 || clean(m.grade) === key) return '';
    const hit = m.analogs.find((a) => clean(a.labels).includes(key));
    if (!hit) return '';
    const title = hit.unverified ? 'Для поиска. Соответствие не подтверждено' : 'Сопоставление с оговорками';
    return '<span class="match-note' + (hit.unverified ? ' pending' : '') + '">' + esc(title) + '</span>';
  }

  function renderSearch() {
    if (state.tab === 'library') return renderLibrary();
    const found = E.search(D.materials, state.query, state.group);
    $('#found').textContent = 'Найдено ' + found.length + ' из ' + D.materials.length;
    $('#resultlist').innerHTML = found
      .slice(0, state.limit)
      .map(
        (m) =>
          `<li><button data-material="${esc(m.id)}" aria-pressed="${m.id === state.material}"><strong>${esc(m.grade)}</strong><span>${esc(m.groupName)} · ${esc(m.subgroup)}</span>${matchNote(m)}</button></li>`,
      )
      .join('');
    $('#nosearch').hidden = found.length !== 0;
    $('#moresearch').hidden = found.length <= state.limit;
    $('#moresearch').textContent = 'Показать ещё ' + Math.min(30, Math.max(0, found.length - state.limit));
  }
  function renderLibrary() {
    const found = E.search(D.materials, state.query, state.group);
    $('#librarycount').textContent = 'Найдено в справочнике — ' + found.length + ' из ' + D.materials.length + '.';
    $('#morelibrary').textContent = 'Показать ещё ' + Math.min(30, Math.max(0, found.length - state.limit));
    $('#listing').innerHTML = found
      .slice(0, state.limit)
      .map(
        (m) =>
          `<button data-material="${esc(m.id)}" aria-pressed="${m.id === inspected.id}"><strong>${esc(m.grade)}</strong><span>${esc(m.groupName)}<br>${esc(m.subgroup)}</span>${matchNote(m)}</button>`,
      )
      .join('');
    $('#morelibrary').hidden = found.length <= state.limit;
  }
  function setTab(tab: string) {
    state.tab = tab;
    all('[role=tab]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
      b.tabIndex = b.dataset.tab === tab ? 0 : -1;
    });
    $('#searchresults').hidden = tab !== 'calc';
    $('#librarypanel').hidden = tab !== 'library';
    $('#comparepanel').hidden = tab !== 'compare';
    $('#searchbox').hidden = tab === 'compare';
    $('.mc-dialog-body').scrollTop = 0;
    if (tab === 'compare') renderCompare();
    else {
      renderSearch();
      if (tab === 'library') renderMaterial($('#librarycard'), inspected);
    }
  }
  function updateCount() {
    const total = state.compared.length ? ' (' + state.compared.length + ')' : '';
    $('#comparecount').textContent = $('#mc-compare-total').textContent = total;
  }
  function toggleCompare(id: string) {
    const i = state.compared.indexOf(id);
    if (i >= 0) state.compared.splice(i, 1);
    else {
      if (state.compared.length === 4) {
        toast('Одновременно можно сравнить до четырёх марок. Уберите одну из выбранных.');
        return;
      }
      state.compared.push(id);
    }
    persist();
    updateCount();
    renderMaterial($('#materialcard'));
    renderMaterial($('#librarycard'), inspected);
    renderCompare();
  }
  function renderCompare() {
    const ms = state.compared.map((id) => D.materials.find((m) => m.id === id)).filter((m) => m !== undefined);
    $('#compareempty').hidden = ms.length > 0;
    $('#comparedata').hidden = ms.length === 0;
    if (!ms.length) return;
    const symbols = [...new Set(ms.flatMap((m) => m.chem.map((c) => c.symbol)))];
    $('#comparetable').innerHTML =
      '<thead><tr><th>Параметр</th>' +
      ms.map((m) => `<th>${esc(m.grade)}<br><button data-compare="${esc(m.id)}">Убрать</button></th>`).join('') +
      '</tr></thead><tbody>' +
      [
        ['Группа', ...ms.map((m) => m.subgroup)],
        ['Плотность, кг/м³', ...ms.map((m) => (m.density ? fmt(m.density, 0) : fmt(values[m.group], 0) + ' (по группе)'))],
        ...symbols.map((s) => [
          s + ', %',
          ...ms.map((m) => {
            const c = m.chem.find((c) => c.symbol === s);
            return c?.mode === 'wall' && m.wall && (s === 'C' || s === 'Si')
              ? m.wall.map((r) => r.thickness + ' мм — ' + r[s]).join(' / ')
              : c
                ? chemText(c)
                : 'Нет данных';
          }),
        ]),
      ]
        .map((r) => '<tr>' + r.map((v, i) => `<${i ? 'td' : 'th'}>${esc(v)}</${i ? 'td' : 'th'}>`).join('') + '</tr>')
        .join('') +
      '</tbody>';
  }
  function lineItem(result: ReturnType<typeof E.calculate>): LineItem {
    const m = material(),
      profile = normRecord(),
      p = state.price === '' ? null : num(state.price);
    return {
      name: profile ? S.standards[profile.standard].name + ' · ' + profile.designation : E.shape(state.shape).name,
      grade: m.grade,
      standard: profile ? S.standards[profile.standard].name : '',
      basis: profile
        ? 'Таблица ' + profile.table + '; ' + fmt(profile.kgPerM, 6) + ' кг/м при 7850 кг/м³, расчёт при ' + fmt(state.rho, 6) + ' кг/м³'
        : 'Геометрический расчёт',
      params: Object.entries(actualParams)
        .map(([k, v]) => k + '=' + fmt(v, 6))
        .join('; '),
      density: state.rho,
      densityBasis: state.customDensity ? 'Задана пользователем' : m.density ? m.densityBasis : 'По группе «' + m.groupName + '»',
      count: result.count,
      mass: result.mass,
      total: result.total,
      surface: result.surface,
      volume: result.volume,
      cost: p === null ? null : result.total * p,
    };
  }
  function addBasket() {
    if (!result) return;
    if (state.basket.length >= 200) {
      toast('В спецификации уже 200 позиций. Выгрузите её перед началом новой.');
      return;
    }
    state.basket.push(lineItem(result));
    persist();
    renderBasket();
    toast('Позиция добавлена в спецификацию.');
  }

  function listTotal(rows: Pick<LineItem, 'total' | 'cost'>[]) {
    const kg = rows.reduce((sum, r) => sum + r.total, 0),
      priced = rows.filter((r) => Number.isFinite(r.cost));
    let s = 'Общая масса ' + fmt(kg, 6) + ' кг';
    if (priced.length) {
      const sum = priced.reduce((s, r) => s + Math.round(num(fmt(r.cost, 2)) * 100), 0) / 100;
      s +=
        priced.length === rows.length
          ? ' · Стоимость ' + fmt(sum, 2) + ' ₸'
          : ' · Стоимость позиций с ценой (' + priced.length + ' из ' + rows.length + ') ' + fmt(sum, 2) + ' ₸';
    }
    return s;
  }
  function renderBasket() {
    const list = state.basket;
    $('#basketbody').innerHTML = list
      .map(
        (r, i) =>
          `<tr><td>${esc(r.name)}<br><small>${esc(r.grade)} · ${esc(r.params)}</small></td><td>${fmt(r.count, 0)}</td><td>${fmt(r.total)}</td><td>${fmt(r.surface, 5)}</td><td>${r.cost === null ? '—' : fmt(r.cost, 2)}</td><td><button class="remove" data-remove="${i}" aria-label="Удалить позицию ${i + 1}">Убрать</button></td></tr>`,
      )
      .join('');
    $('#basket').hidden = $('#mc-basket-link').hidden = list.length === 0;
    $('#mc-basket-link').textContent = 'К спецификации (' + list.length + ') ↓';
    $('#baskettotal').textContent = list.length ? listTotal(list) : '';
    $<HTMLButtonElement>('#exportcsv').disabled = !list.length;
    $<HTMLButtonElement>('#clearbasket').disabled = !list.length;
    $<HTMLButtonElement>('#basket [data-print]').disabled = !list.length;
  }
  function download(name: string, data: string, type: string) {
    const u = URL.createObjectURL(new Blob([data], { type })),
      a = document.createElement('a');
    a.href = u;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  function csv() {
    const cols = [
      'Изделие',
      'Марка',
      'Размеры, мм, угол в градусах, отверстия в шт.',
      'Плотность, кг/м³',
      'Основание плотности',
      'Количество, шт.',
      'Масса одной детали, кг',
      'Масса партии, кг',
      'Поверхность, м²',
      'Объём, м³',
      'Стоимость, руб.',
      'Основание расчёта',
      'Стандарт сортамента',
    ];
    const quote = (s: unknown) => {
      let value =
        typeof s === 'number' && Number.isFinite(s)
          ? calculationNumber(Number(s.toPrecision(12)).toString().replace('.', ','))
          : String(s ?? '').replace(/^[=+@-]/, "'$&");
      return '"' + value.replace(/"/g, '""') + '"';
    };
    const rows = state.basket.map((r) => [
      r.name,
      r.grade,
      r.params,
      r.density,
      r.densityBasis,
      r.count,
      r.mass,
      r.total,
      r.surface,
      r.volume,
      r.cost,
      r.basis,
      r.standard || '',
    ]);
    download('Расчёт массы металла.csv', '\uFEFF' + [cols, ...rows].map((r) => r.map(quote).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  }
  function print(event: MouseEvent) {
    const isList = !!(event.currentTarget as HTMLElement).closest('#basket');
    const rows = isList ? state.basket : result ? [lineItem(result)] : [];
    if (!rows.length) return;
    $('#printarea').innerHTML =
      '<h2>' +
      (isList ? 'Спецификация металла' : 'Расчёт массы металла') +
      '</h2><p>УралИндуктор · ' +
      new Date().toLocaleDateString('ru-RU') +
      '</p><table><thead><tr><th>Изделие и марка</th><th>Размеры, мм, угол в °, отверстия в шт.</th><th>Плотность, кг/м³</th><th>Шт.</th><th>Масса, кг</th><th>Стоимость, ₸</th></tr></thead><tbody>' +
      rows
        .map(
          (r) =>
            `<tr><td>${esc(r.name)}<br>${esc(r.grade)}</td><td>${esc(r.params)}</td><td>${fmt(r.density, 6)}<br><small>${esc(r.densityBasis)}</small></td><td>${fmt(r.count, 0)}</td><td>${fmt(r.total, 6)}</td><td>${Number.isFinite(r.cost) ? fmt(r.cost, 2) : '—'}</td></tr>`,
        )
        .join('') +
      '</tbody></table><p><strong>' +
      esc(listTotal(rows)) +
      '</strong></p><p>Для стандартных профилей использована табличная масса метра с поправкой на выбранную плотность. Масса произвольной детали рассчитана по объёму и плотности. Допуски, припуски и потери не учитываются. Состав и требования к конкретному изделию проверяются по стандарту и документу о качестве.</p><p>+7 (775) 853-40-95</p>';
    window.addEventListener('afterprint', () => $('#printarea').replaceChildren(), { once: true });
    window.print();
  }
  async function share() {
    if (!result) return;
    const x = {
      v: 1,
      normid: state.normid,
      material: state.material,
      shape: state.shape,
      params: state.params,
      mode: state.mode,
      target: state.target,
      count: state.count,
      rho: state.rho,
      customDensity: state.customDensity,
      price: state.price,
    };
    const u = new URL(location.pathname, location.origin);
    u.searchParams.set('mark', state.material);
    u.hash = 'calc=' + encodeURIComponent(JSON.stringify(x));
    try {
      await navigator.clipboard.writeText(u.href);
      toast('Ссылка на расчёт скопирована.');
    } catch {
      $<HTMLInputElement>('#linkvalue').value = u.href;
      $<HTMLDialogElement>('#linkdialog').showModal();
      $<HTMLInputElement>('#linkvalue').select();
    }
  }
  function loadShare() {
    try {
      const mark = new URL(location.href).searchParams.get('mark');
      if (mark && D.materials.some((m) => m.id === mark)) {
        state.material = mark;
        densityReset();
      }
      if (!location.hash.startsWith('#calc=')) return;
      const x = JSON.parse(decodeURIComponent(location.hash.slice(6)));
      if (x.v !== 1 || !E.shapes.some((item) => item.id === x.shape) || !D.materials.some((m) => m.id === x.material)) return;
      state.material = x.material;
      state.shape = x.shape;
      state.normid = S.records.some((r) => r.id === x.normid && r.shape === x.shape) ? x.normid : null;
      state.params = E.defaults(x.shape);
      for (const k of E.shape(x.shape).fields) if (typeof x.params?.[k] === 'number' && Number.isFinite(x.params[k])) state.params[k] = x.params[k];
      for (const k of ['target', 'count', 'rho'] as const) if (typeof x[k] === 'number' && Number.isFinite(x[k])) state[k] = x[k];
      if (x.mode === 'mass' || x.mode === 'quantity' || E.shape(x.shape).solve.includes(x.mode)) state.mode = x.mode;
      state.customDensity = !!x.customDensity;
      state.price = typeof x.price === 'string' && x.price.length < 30 ? x.price : '';
      if (normRecord()) {
        state.params = { ...state.params, ...normRecord()!.params };
        if (!['mass', 'L', 'quantity'].includes(state.mode)) state.mode = 'mass';
      }
      if (!state.customDensity) densityReset();
    } catch {
      toast('Не удалось прочитать сохранённую ссылку. Показан исходный пример.');
    }
  }
  function renderNormPicker() {
    const rows = S.records.filter((r) => r.shape === state.shape);
    $('#basis').hidden = !rows.length;
    const source = normRecord() ? 'standard' : 'custom';
    for (const b of all('[data-basis]')) b.setAttribute('aria-pressed', String(b.dataset.basis === source));
    $('#normpicker').hidden = !normRecord();
    if (!normRecord()) {
      missingNorm = false;
      return;
    }
    const nr = normRecord()!,
      keys = [...new Set(rows.map((r) => r.standard))];
    $<HTMLSelectElement>('#standard').innerHTML = keys.map((k) => '<option value="' + k + '">' + esc(S.standards[k].name) + '</option>').join('');
    $<HTMLSelectElement>('#standard').value = nr.standard;
    const series = [...new Set(rows.filter((r) => r.standard === nr.standard).map((r) => r.series))];
    $<HTMLSelectElement>('#series').innerHTML = series.map((k) => '<option>' + esc(k) + '</option>').join('');
    $<HTMLSelectElement>('#series').value = nr.series;
    filterNormRows();
    $('#normsource').innerHTML =
      esc(S.standards[nr.standard].name) +
      ' · таблица ' +
      esc(nr.table) +
      ' · ' +
      fmt(nr.kgPerM, 4) +
      ' кг/м при 7850 кг/м³.' +
      (nr.byAgreement ? ' Размер по согласованию изготовителя с потребителем.' : '') +
      (nr.illustrativeSlope ? ' Уклон на модели принят 8% для иллюстрации; стандарт допускает диапазон.' : '');
  }
  function filterNormRows() {
    const nr = normRecord();
    if (!nr) return;
    const key = (x: string) => x.toLowerCase().replace(/[хx*]/g, '×').replace(/[⌀ø]/g, '').replace(/\s/g, '').replace(/\./g, ',');
    const q = key($<HTMLInputElement>('#normsearch').value),
      rows = S.records.filter(
        (r) => r.shape === state.shape && r.standard === nr.standard && r.series === nr.series && key(r.designation).includes(q),
      );
    const prev = missingNorm;
    missingNorm = rows.length === 0;
    $<HTMLSelectElement>('#designation').disabled = missingNorm;
    $('#normsource').hidden = missingNorm;
    $<HTMLSelectElement>('#designation').innerHTML = missingNorm
      ? '<option value="">Размер не найден</option>'
      : rows.map((r) => '<option value="' + esc(r.id) + '">' + esc(r.designation) + ' · ' + fmt(r.kgPerM, 4) + ' кг/м</option>').join('');
    const choose = rows.find((r) => q && key(r.designation) === q) || rows.find((r) => r.id === nr.id) || rows[0];
    $<HTMLSelectElement>('#designation').value = choose?.id || '';
    $('#normfound').textContent = missingNorm
      ? 'В выбранной серии совпадений нет.'
      : 'Найдено в серии — ' + rows.length + '. Выбран размер ' + choose.designation + '.';
    if (choose && choose.id !== nr.id) chooseNorm(choose);
    else if (prev !== missingNorm) compute();
  }
  function chooseNorm(r: Profile | undefined) {
    if (!r) return;
    state.normid = r.id;
    state.shape = r.shape;
    state.params = { ...r.params, L: state.params.L > 0 ? state.params.L : 1000 };
    state.mode = ['mass', 'L', 'quantity'].includes(state.mode) ? state.mode : 'mass';
    renderCalculator();
  }
  function draw(v: Dimensions) {
    const sh = E.shape(state.shape),
      { D, d, a, b, h, t, s, H, R, angle, holes, db, B } = v;
    const cx = 240,
      cy = 133;
    let front = '',
      cut = '',
      note = 'Поперечное сечение';
    const rect = (w: number, z: number) => `<rect x="${cx - w / 2}" y="${cy - z / 2}" width="${w}" height="${z}"/>`;
    const poly = (points: number[][], w: number, z: number) => {
      const q = 155 / Math.max(w, z);
      return '<polygon points="' + points.map(([x, y]) => cx + (x - w / 2) * q + ',' + (cy + (y - z / 2) * q)).join(' ') + '"/>';
    };
    if (['round', 'rebar', 'tube', 'ring', 'flange', 'sphere'].includes(state.shape)) {
      const radius = 77;
      front = `<circle cx="${cx}" cy="${cy}" r="${radius}"/>`;
      if (['tube', 'ring', 'flange'].includes(state.shape)) {
        const inside = state.shape === 'tube' ? D - 2 * t : d;
        if (inside > 0) cut += `<circle cx="${cx}" cy="${cy}" r="${(radius * inside) / D}"/>`;
      }
      if (state.shape === 'flange' && holes > 0)
        for (let i = 0; i < holes; i++) {
          const alpha = (2 * Math.PI * i) / holes - Math.PI / 2;
          cut += `<circle cx="${cx + ((radius * B) / D) * Math.cos(alpha)}" cy="${cy + ((radius * B) / D) * Math.sin(alpha)}" r="${(radius * db) / D}"/>`;
        }
      if (state.shape === 'sphere') note = 'Проекция шара';
    } else if (['square', 'rectangle', 'sheet', 'strip', 'profile'].includes(state.shape)) {
      const w = state.shape === 'square' ? a : b,
        z = state.shape === 'square' ? a : ['sheet', 'strip'].includes(state.shape) ? t : h,
        q = 155 / Math.max(w, z);
      front = rect(w * q, z * q);
      if (state.shape === 'profile')
        cut = `<rect x="${cx - ((w - 2 * t) * q) / 2}" y="${cy - ((z - 2 * t) * q) / 2}" width="${(w - 2 * t) * q}" height="${(z - 2 * t) * q}"/>`;
    } else if (state.shape === 'hex') {
      const rr = 88;
      front =
        '<polygon points="' +
        Array.from(
          { length: 6 },
          (_, i) => `${cx + rr * Math.cos(Math.PI / 6 + (i * Math.PI) / 3)},${cy + rr * Math.sin(Math.PI / 6 + (i * Math.PI) / 3)}`,
        ).join(' ') +
        '"/>';
    } else if (state.shape === 'trapezoid') {
      const w = Math.max(a, b);
      front = poly(
        [
          [(w - a) / 2, 0],
          [(w + a) / 2, 0],
          [(w + b) / 2, h],
          [(w - b) / 2, h],
        ],
        w,
        h,
      );
    } else if (state.shape === 'angle') {
      front = poly(
        [
          [0, 0],
          [t, 0],
          [t, a - t],
          [b, a - t],
          [b, a],
          [0, a],
        ],
        b,
        a,
      );
    } else if (state.shape === 'channel') {
      front = poly(
        [
          [0, 0],
          [b, 0],
          [b, s],
          [t, s],
          [t, h - s],
          [b, h - s],
          [b, h],
          [0, h],
        ],
        b,
        h,
      );
    } else if (state.shape === 'beam') {
      front = poly(
        [
          [0, 0],
          [b, 0],
          [b, s],
          [(b + t) / 2, s],
          [(b + t) / 2, h - s],
          [b, h - s],
          [b, h],
          [0, h],
          [0, h - s],
          [(b - t) / 2, h - s],
          [(b - t) / 2, s],
          [0, s],
        ],
        b,
        h,
      );
    } else if (state.shape === 'cone') {
      const w = Math.max(D, d);
      front = poly(
        [
          [(w - d) / 2, 0],
          [(w + d) / 2, 0],
          [(w + D) / 2, H],
          [(w - D) / 2, H],
        ],
        w,
        H,
      );
      note = 'Осевой профиль сплошной детали';
    } else if (state.shape === 'elbow') {
      const alpha = (angle * Math.PI) / 180,
        span = R * (1 - Math.cos(alpha)),
        rise = R * Math.sin(Math.min(alpha, Math.PI / 2)),
        scale = Math.min(240 / (span + D), 185 / (rise + D)),
        rr = R * scale,
        x = cx + (rr * (1 + Math.cos(alpha))) / 2,
        y = cy + (rise * scale) / 2;
      const arc = `M${x - rr} ${y} A${rr} ${rr} 0 0 1 ${x - rr * Math.cos(alpha)} ${y - rr * Math.sin(alpha)}`;
      front = `<path d="${arc}" fill="none" stroke="url(#steelFace)" stroke-width="${D * scale}"/>`;
      cut = `<path d="${arc}" fill="none" stroke="#143848" stroke-width="${(D - 2 * t) * scale}"/>`;
      note = 'Осевое сечение отвода';
    }
    $('#mc-section-sizes').innerHTML = sh.fields
      .filter((k) => holes || !['holes', 'db', 'B'].includes(k))
      .map((k) => `<span>${esc(label(k))} <b>${fmt(v[k], 6)} ${E.dims[k][1]}</b></span>`)
      .join('');
    $('#drawing').innerHTML =
      `<svg viewBox="105 20 270 226" role="img" aria-label="${esc(sh.name)}: ${esc(note.toLowerCase())} по введённым размерам"><defs><linearGradient id="steelFace" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e0edf1"/><stop offset=".45" stop-color="#96b0be"/><stop offset="1" stop-color="#517589"/></linearGradient></defs><path d="M110 133H370M240 32V235" stroke="#456776" stroke-dasharray="5 5"/><g fill="url(#steelFace)" stroke="#d3e7ee" stroke-width="1.2">${front}</g><g fill="#143848" stroke="#aac7d1" stroke-width="1">${cut}</g></svg>`;
    $('#boardcaption').textContent = sh.name + ' · ' + note.toLowerCase();
  }
  function filterGrades(group = 'all') {
    state.group = group;
    state.limit = 30;
    state.query = search.value;
    for (const b of all('[data-group]')) b.setAttribute('aria-pressed', String(b.dataset.group === group));
    renderSearch();
  }
  function openPicker(tab: string) {
    inspected = material();
    search.value = state.query = '';
    state.group = 'all';
    state.limit = 30;
    for (const b of all('[data-group]')) b.setAttribute('aria-pressed', 'false');
    setTab(tab);
    picker.showModal();
    if (tab !== 'compare') search.focus({ preventScroll: true });
  }
  // Не меняем фрагмент URL, в нём может быть сохранён расчёт.
  for (const link of all<HTMLAnchorElement>('#mc-compact, #mc-basket-link')) {
    link.onclick = (event) => {
      event.preventDefault();
      const section = $(link.hash);
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    };
  }
  $('#selected').onclick = () => openPicker('calc');
  $('#use-grade').onclick = () => setMaterial(inspected.id);
  $('#closesearch').onclick = () => picker.close();
  picker.addEventListener('click', (event) => {
    if (event.target !== picker) return;
    const r = picker.getBoundingClientRect();
    if (event.clientX < r.left || event.clientY < r.top || event.clientX > r.right || event.clientY > r.bottom) picker.close();
  });
  $('#mc-total-shapes').textContent = 'Все ' + E.shapes.length;
  $<HTMLSelectElement>('#shape').innerHTML = E.shapes.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  $('#groups').innerHTML = Object.entries(D.groups)
    .map(([k, v]) => `<button data-group="${k}" aria-pressed="false">${esc(v)}</button>`)
    .join('');
  search.addEventListener('input', () => filterGrades());
  search.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      const first = $<HTMLButtonElement>(state.tab === 'calc' ? '#resultlist button' : '#listing button');
      if (e.key === 'Enter') first?.click();
      else first?.focus();
      e.preventDefault();
    }
  });
  $('#resetsearch').onclick = () => {
    search.value = '';
    filterGrades();
    search.focus();
  };
  $('#moresearch').onclick = $('#morelibrary').onclick = () => {
    state.limit += 30;
    renderSearch();
  };
  function selectShape(id: string) {
    if (id === state.shape) return;
    state.normid = null;
    $<HTMLInputElement>('#normsearch').value = '';
    state.shape = id;
    state.params = E.defaults(state.shape);
    state.mode = 'mass';
    renderCalculator();
  }
  $<HTMLSelectElement>('#shape').onchange = (e) => selectShape((e.target as HTMLSelectElement).value);
  for (const b of all('[data-shape]')) b.onclick = () => selectShape(b.dataset.shape!);
  $<HTMLSelectElement>('#mode').onchange = (e) => {
    state.mode = (e.target as HTMLInputElement).value;
    renderCalculator();
  };
  $('#fields').addEventListener('input', (e) => {
    const k = (e.target as HTMLInputElement).dataset.param;
    if (k) {
      state.params[k] = num((e.target as HTMLInputElement).value);
      compute();
    }
  });
  $<HTMLInputElement>('#count').oninput = (e) => {
    state.count = num((e.target as HTMLInputElement).value);
    compute();
  };
  $<HTMLInputElement>('#target').oninput = (e) => {
    state.target = num((e.target as HTMLInputElement).value);
    compute();
  };
  $<HTMLInputElement>('#density').oninput = (e) => {
    state.rho = num((e.target as HTMLInputElement).value);
    state.customDensity = true;
    renderDensityNote();
    compute();
  };
  $('#resetdensity').onclick = () => {
    densityReset();
    $<HTMLInputElement>('#density').value = inputValue(state.rho);
    renderDensityNote();
    compute();
  };
  $<HTMLInputElement>('#price').oninput = (e) => {
    state.price = (e.target as HTMLInputElement).value;
    compute();
  };
  host.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const opener = e.target.closest<HTMLElement>('[data-open]');
    if (opener) {
      openPicker(opener.dataset.open!);
      return;
    }
    const m = e.target.closest<HTMLElement>('[data-material]');
    if (m) {
      if (m.closest('#listing')) {
        inspected = D.materials.find((grade) => grade.id === m.dataset.material)!;
        for (const row of all('#listing [data-material]')) row.setAttribute('aria-pressed', String(row === m));
        renderMaterial($('#librarycard'), inspected);
        $('.mc-grade').scrollIntoView({ block: 'nearest' });
      } else setMaterial(m.dataset.material!);
    }
    const c = e.target.closest<HTMLElement>('[data-compare]');
    if (c) toggleCompare(c.dataset.compare!);
    const g = e.target.closest<HTMLElement>('[data-group]');
    if (g) {
      search.value = '';
      filterGrades(state.group === g.dataset.group ? 'all' : g.dataset.group);
    }
    const t = e.target.closest<HTMLElement>('[data-tab]');
    if (t) setTab(t.dataset.tab!);
    const r = e.target.closest<HTMLElement>('[data-remove]');
    if (r) {
      state.basket.splice(Number(r.dataset.remove), 1);
      persist();
      renderBasket();
    }
  });
  all('[role=tab]').forEach((b, i, buttons) =>
    b.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      let n = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      setTab(buttons[n].dataset.tab!);
      buttons[n].focus();
      e.preventDefault();
    }),
  );
  all('[data-save]').forEach((b) => (b.onclick = addBasket));
  $<HTMLButtonElement>('#exportcsv').onclick = csv;
  $<HTMLButtonElement>('#clearbasket').onclick = () => {
    state.basket = [];
    persist();
    renderBasket();
    toast('Спецификация очищена.');
  };
  all('[data-print]').forEach((b) => (b.onclick = print));
  $<HTMLButtonElement>('#share').onclick = share;
  $('#closelink').onclick = () => $<HTMLDialogElement>('#linkdialog').close();
  $('#resetcalc').onclick = () => {
    $<HTMLInputElement>('#normsearch').value = '';
    state.normid = null;
    state.shape = 'round';
    state.params = E.defaults('round');
    state.mode = 'mass';
    state.count = 1;
    state.target = 10;
    state.price = '';
    state.material = 'steel-45';
    $<HTMLDetailsElement>('.mc-density').open = false;
    renderMaterial($('#materialcard'));
    densityReset();
    renderCalculator();
  };
  for (const b of all('[data-basis]'))
    b.onclick = () => {
      if (b.getAttribute('aria-pressed') === 'true') return;
      $<HTMLInputElement>('#normsearch').value = '';
      if (b.dataset.basis === 'custom') {
        state.normid = null;
        renderCalculator();
      } else chooseNorm(S.records.find((r) => r.shape === state.shape));
    };
  $<HTMLSelectElement>('#standard').onchange = (e) => {
    $<HTMLInputElement>('#normsearch').value = '';
    chooseNorm(S.records.find((r) => r.shape === state.shape && r.standard === (e.target as HTMLInputElement).value));
  };
  $<HTMLSelectElement>('#series').onchange = (e) => {
    $<HTMLInputElement>('#normsearch').value = '';
    chooseNorm(
      S.records.find((r) => r.shape === state.shape && r.standard === normRecord()!.standard && r.series === (e.target as HTMLInputElement).value),
    );
  };
  $<HTMLSelectElement>('#designation').onchange = (e) => chooseNorm(S.records.find((r) => r.id === (e.target as HTMLInputElement).value));
  $<HTMLInputElement>('#normsearch').oninput = filterNormRows;
  all('[data-view]').forEach(
    (b) =>
      (b.onclick = () => {
        state.view = b.dataset.view!;
        all('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('#drawing').hidden = state.view !== 'section';
        $('#model3d').hidden = state.view !== '3d';
        $('#modeltools').hidden = state.view !== '3d';
        $('#modelstatus').hidden = state.view !== '3d';
        if (!result) {
          $('#model3d').hidden = true;
          $('#drawing').hidden = true;
          $('#modeltools').hidden = true;
          return;
        }
        if (state.view === 'section') draw(actualParams);
        else $('#boardcaption').textContent = E.shape(state.shape).name + ' · объёмная модель';
        if (result && state.view === '3d') window.MetalViewer.update(state.shape, actualParams, material().group, normRecord());
      }),
  );
  function restore() {
    loadShare();
    renderCalculator();
    renderMaterial($('#materialcard'));
    renderBasket();
    updateCount();
    if (location.hash === '#making') {
      $<HTMLDetailsElement>('#mc-production').open = true;
      requestAnimationFrame(() => $('#mc-production').scrollIntoView({ block: 'start' }));
    }
  }
  if (!window.MetalViewer) {
    state.view = 'section';
    all('[data-view]').forEach((b) => {
      b.disabled = b.dataset.view === '3d';
      b.setAttribute('aria-pressed', String(b.dataset.view === 'section'));
    });
  }
  restore();
  status.hidden = true;
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#calc=')) restore();
  });
}
