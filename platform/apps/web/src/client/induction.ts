import { calculationNumber } from './calculator-format';
import { localized } from './i18n';
import {
  mats,
  catalogPoints,
  validDepthPair,
  canInvertDepth,
  tasks,
  shapes,
  init,
  machines,
  number,
  dims,
  prop,
  skin,
  depth,
  allowed,
  solve,
  checkModel,
  trial,
  type HeatingInput,
  type HeatingResult,
  type Candidate,
  type Machine,
  type DepthInput,
  type DepthResult,
  type InputError,
} from '@mtpk/content-kit/induction';
import { $, $$ } from './dom';
import { saveCalculation, showCard, transferCalculation } from './calculator-card';
import { depthNote, fmt, frequencyText, freqUnit, fmtD, mmText, guideFor, refFor, timerNote } from './induction-guide';
import { inductionGoal } from './consent';

/** Четвёртая вкладка T18. Переключение вкладок и адрес страницы обслуживает calculators.ts. */
export function initInduction(host: HTMLElement) {
  type Mode = 'power' | 'depth' | 'reverse';
  type Controls = {
    mode: HTMLSelectElement;
    inverse: HTMLSelectElement;
    shape: HTMLSelectElement;
    form: HTMLFormElement;
    dform: HTMLFormElement;
    dialog: HTMLDialogElement;
    mail: HTMLAnchorElement;
    letter: HTMLTextAreaElement;
    copyfield: HTMLTextAreaElement;
    machine: HTMLSelectElement;
    state: HTMLSelectElement;
    method: HTMLSelectElement;
    measured: HTMLInputElement;
    rateMode: HTMLInputElement;
    hand: HTMLInputElement;
    slide: HTMLInputElement;
    fslide: HTMLInputElement;
    'p-freq': HTMLInputElement;
    frequency: HTMLDetailsElement;
    extra: HTMLDetailsElement;
    test: HTMLDetailsElement;
    economy: HTMLDetailsElement;
  };
  function el<K extends string>(id: K): K extends keyof Controls ? Controls[K] : HTMLElement {
    return $('#uh-' + id, host)! as K extends keyof Controls ? Controls[K] : HTMLElement;
  }
  const form = el('form'),
    df = el('dform');
  const field = (key: string, parent = form) => parent.elements.namedItem(key) as HTMLInputElement;
  let mode: Mode = 'power',
    s = init(),
    z = defDepth(),
    txt = '',
    choice: string | null = null,
    unedited = true;
  let result: HeatingResult | undefined, penetration: DepthResult | undefined, current: Candidate | undefined;
  let noticeTimer: ReturnType<typeof setTimeout>;
  const tpl: Record<string, string[]> = {
    shift: ['Рабочее время', 'ч'],
    tariff: ['Тариф', '₸/кВт·ч'],
    conversion: ['КПД преобразователя', '%'],
    meter: ['Измеренный расход на деталь', 'кВт·ч'],
    avg: ['Средняя мощность', 'кВт'],
    seconds: ['Фактическое время', 'с'],
    d: ['Диаметр', 'мм'],
    inside: ['Внутренний Ø', 'мм'],
    len: ['Длина зоны', 'мм'],
    width: ['Ширина', 'мм'],
    thick: ['Толщина', 'мм'],
    layer: ['Глубина закалки', 'мм'],
    warm: ['Слой для расчёта мощности', 'мм'],
    mass: ['Масса зоны', 'кг'],
    density: ['Плотность материала', 'кг/м³'],
    t0: ['Начальная температура', '°C'],
    t1: ['Конечная температура', '°C'],
    time: ['Время нагрева', 'с'],
    pause: ['Пауза после нагрева', 'с'],
    rate: ['Выпуск', 'шт./ч'],
    low: ['Передача от', '%'],
    high: ['Передача до', '%'],
    margin: ['Запас', '%'],
    freq: ['Частота', 'кГц'],
    enthalpy: ['Прирост энтальпии', 'кДж/кг'],
    rho: ['Удельное сопротивление', 'мкОм·м'],
    mu: ['Относительная проницаемость', ''],
    delta: ['Глубина проникновения тока', 'мм'],
  };
  function fieldText(value: unknown, key: string) {
    return calculationNumber(fieldValue(value, key));
  }
  function fieldValue(value: unknown, key: string) {
    if (typeof value !== 'number')
      return String(value ?? '')
        .replace('.', ',')
        .replace(/[^\d ,\u00a0\u202f]/g, '');
    if (key === 'freq' && catalogPoints.some((n) => Math.abs(value - n) < 1e-4 && value !== n)) return String(value).replace('.', ',');
    return value.toLocaleString('ru-RU', { useGrouping: false, maximumFractionDigits: key === 'freq' || key === 'delta' ? 10 : 8 });
  }
  function inp(k: string, model: HeatingInput | DepthInput = s, lab = '', optional = false) {
    const [label, unit] = tpl[k],
      id = 'uh-' + (model === s ? 'p-' : 'd-') + k;
    return `<label class="calc__field" for="${id}"><span class="calc__label">${lab || label}</span><span class="calc__input"><input class="ym-disable-keys" id="${id}" name="${k}" type="text" autocomplete="off" spellcheck="false" inputmode="decimal" maxlength="24" ${optional ? 'placeholder="Авто"' : ''} value="${fieldText(Reflect.get(model, k), k)}"><span class="calc__unit">${unit}</span></span></label>`;
  }
  function defDepth(): DepthInput {
    return { state: 'hot', freq: 20, delta: 3.56, mu: 1, rho: 1, inverse: false };
  }
  function options(map: Record<string, string | { name: string }>) {
    return Object.entries(map)
      .map(([k, v]) => `<option value="${k}">${typeof v === 'string' ? v : v.name}</option>`)
      .join('');
  }
  function unit(n: number, u: string, p = 2) {
    return fmt(n, p) + ' ' + u;
  }
  function range(x: number, y: number, p = 1) {
    return Math.abs(x - y) < 1e-9 ? fmt(x, p) : fmt(x, p) + '–' + fmt(y, p);
  }
  const name = (m: Machine) => m.name + (m.cool ? ' · ' + m.cool + ' охлаждение' : '');
  const band = (m: Candidate) => m.band.join('–') + ' кГц';
  const voltage = (m: Machine) => m.v + ' В, ' + (m.v === 380 ? '3 фазы' : '1 фаза');
  const massName = (x: number) => (x < 0.1 ? unit(x * 1000, 'г', 3) : unit(x, 'кг', 3));
  const pwr = (a: number, b: number) => range(a, b, b < 1 ? 3 : 1) + ' кВт';
  function size(r: HeatingResult) {
    const { s: t, sh: k } = r;
    switch (k) {
      case 'square':
        return fmt(t.width) + ' × ' + fmt(t.width) + ' × ' + fmt(t.len) + ' мм';
      case 'ball':
        return 'Ø' + fmt(t.d) + ' мм';
      case 'mass':
        return 'Масса зоны ' + massName(r.mass);
      case 'bar':
        return 'Ø' + fmt(t.d) + ' × ' + fmt(t.len) + ' мм';
      case 'tube':
        return 'Ø' + fmt(t.d) + ' / Ø' + fmt(t.inside) + ' × ' + fmt(t.len) + ' мм';
      case 'flat':
        return [t.len, t.width, t.thick].map((n) => fmt(n)).join(' × ') + ' мм';
      case 'skin':
        return 'Ø' + fmt(t.d) + ' × ' + fmt(t.len) + ' мм · глубина закалки ' + fmt(t.layer) + ' мм';
      case 'face':
        return [t.len, t.width, t.thick].map((n) => fmt(n)).join(' × ') + ' мм · глубина закалки ' + fmt(t.layer) + ' мм';
    }
  }
  function modelText(m: Candidate) {
    return name(m) + ' · ' + unit(m.p, 'кВт', 1) + ' · ' + band(m) + ' · ' + voltage(m) + ' · включение ' + m.pv + ' %';
  }
  function shapeSvg(r: HeatingResult) {
    const { s: t, sh: k } = r;
    const flat = ['flat', 'face', 'square'].includes(k),
      ann = k === 'tube',
      shell = k === 'skin',
      generic = k === 'mass';
    const y = 74,
      x = 76,
      len = 236,
      end = x + len,
      ry = k === 'square' ? 31 : flat ? 22 : 34,
      rx = 15;
    const hue = t.t1 >= 800 ? '#ffc867' : t.t1 >= 450 ? '#f19b5a' : '#a2cad7';
    const helix = (front: boolean, i: number) => {
      const a = 133 + i * 28;
      return `M${a} 24 C${a + (front ? -24 : 24)} 24 ${a + (front ? -14 : 32)} 124 ${a + (front ? 13 : -15)} 124`;
    };
    function coil(front: boolean) {
      let paths = '';
      for (let i = front ? 0 : 1; i < 5; i++) paths += helix(front, i);
      paths += front ? 'M133 24L112 24Q103 24 103 16V6M258 124H278Q286 124 286 132V143' : '';
      return `<path d="${paths}" stroke="#673a24" stroke-width="10" fill="none"/><path d="${paths}" stroke="url(#uh-copper)" stroke-width="8" fill="none"/><path d="${paths}" transform="translate(-1 -1)" stroke="#ffce99" opacity=".7" stroke-width="1.4" fill="none"/>`;
    }
    const ix = ann ? (rx * t.inside) / t.d : shell ? rx * (1 - (2 * t.layer) / t.d) : 0,
      iy = (ix * ry) / rx;
    const ball = k === 'ball',
      sq = k === 'square';
    const metal = ball
      ? '<circle cx="189" cy="74" r="39" fill="url(#uh-ball)" stroke="#c4dbe1"/>'
      : sq
        ? '<path d="M68 44l24-12h210l-24 12z" fill="#a4bac1"/><path d="M68 44h210v62H68z" fill="url(#uh-steel)"/><path d="M68 44h210v62H68z" fill="url(#uh-warm)"/><path d="M278 44l24-12v62l-24 12z" fill="#829eac"/>'
        : flat
          ? `<path d="M52 67l25-18h238l-24 18z" fill="#79949e"/><path d="M52 67l25-18h238l-24 18z" fill="url(#uh-warm)"/><path d="M52 67h239v29H52z" fill="url(#uh-steel)"/><path d="M291 67l24-18v30l-24 17z" fill="#859eaa"/>${k === 'face' ? '<path d="M52 67h239v4H52z" fill="#ffae66"/>' : ''}`
          : `<ellipse cx="${x}" cy="74" rx="15" ry="34" fill="#afc2c9"/><path d="M${x} 40H${end}V108H${x}A15 34 0 0 1 ${x} 40" fill="url(#uh-steel)"/><path d="M${x} 40H${end}V108H${x}A15 34 0 0 1 ${x} 40" fill="url(#uh-warm)"/>
  <ellipse cx="${end}" cy="74" rx="15" ry="34" fill="${shell ? hue : '#829eac'}" stroke="#e6f3f9" stroke-width="1.2"/>
  ${ix ? `<ellipse cx="${end}" cy="74" rx="${ix}" ry="${iy}" fill="${ann ? '#0d2531' : '#7494a4'}" stroke="#5a7a87"/>` : ''}`;
    const mark = generic
      ? ''
      : ball
        ? '<g fill="#e0f0f3" font-size="14"><path d="M262 35h28m-28 78h28m-8 0V35m-4 6 4-6 4 6m-8 66 4 6 4-6" stroke="#85a8b8" fill="none"/><text x="295" y="79">Ø' +
          fmt(t.d) +
          ' мм</text></g>'
        : `<g stroke="#85a8b8" stroke-width="1" fill="none"><path d="M${sq ? 68 : flat ? 52 : 76} 107V144 M${sq ? 278 : flat ? 291 : 312} 111V144 M${sq ? 68 : flat ? 52 : 76} 137H${sq ? 278 : flat ? 291 : 312} M${sq ? 73 : flat ? 57 : 81} 134l-5 3 5 3 M${sq ? 273 : flat ? 286 : 307} 134l5 3-5 3"/><path d="M333 ${y - ry}h18m-18 ${2 * ry}h18M345 ${y - ry}v${2 * ry}m-3-5 3 5 3-5m-6 ${10 - 2 * ry} 3-5 3 5"/></g>
 <g font-size="12" fill="#e0f0f3" text-anchor="middle"><rect x="143" y="128" width="75" height="19" rx="2" fill="#143848"/><text x="180" y="141">${fmt(t.len)} мм</text><text transform="translate(364 74) rotate(-90)">${flat ? '' : 'Ø'}${fmt(sq ? t.width : flat ? t.thick : t.d)} мм</text></g>`;
    return `<svg class="uh-part" viewBox="0 0 386 152" role="img" aria-label="${generic ? 'Принцип нагрева в индукторе' : shapes[k] + ', ' + size(r)}. Эскиз без масштаба">
 <defs><radialGradient id="uh-ball" cx=".32" cy=".25" r=".78"><stop stop-color="#f9fcff"/><stop offset=".45" stop-color="${hue}"/><stop offset="1" stop-color="#415969"/></radialGradient><linearGradient id="uh-steel" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#4c707e"/><stop offset=".19" stop-color="#c2d7da"/><stop offset=".39" stop-color="#ebf5f3"/><stop offset=".7" stop-color="#728e98"/><stop offset="1" stop-color="#385563"/></linearGradient>
 <linearGradient id="uh-warm"><stop stop-color="${hue}" stop-opacity="0"/><stop offset=".5" stop-color="${hue}" stop-opacity=".96"/><stop offset="1" stop-color="${hue}" stop-opacity=".16"/></linearGradient>
 <linearGradient id="uh-copper" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#b46138"/><stop offset=".32" stop-color="#f29a58"/><stop offset=".48" stop-color="#ffcc82"/><stop offset=".86" stop-color="#ad5525"/><stop offset="1" stop-color="#7d3f23"/></linearGradient></defs>
 ${coil(false)}${metal}${coil(true)}${mark}</svg>`;
  }

  function plot(z: DepthResult) {
    const x = (i: number) => 52 + i * 118,
      y = (i: number) => 175 - 141 * Math.exp(-i);
    const coords = Array.from({ length: 91 }, (_, k) => x(k / 30).toFixed(2) + ',' + y(k / 30).toFixed(2)).join(' ');
    return `<svg class="uh-curve" viewBox="0 0 440 226" role="img" aria-label="Плотность тока в процентах от поверхностной. На глубине ${fmtD(z.delta)} мм остаётся 37 процентов.">
 <defs><linearGradient id="uh-fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#f3ab60" stop-opacity=".4"/><stop offset="1" stop-color="#f8ca89" stop-opacity=".02"/></linearGradient></defs>
 <g font-size="12" fill="#c6dde6"><text x="12" y="14">Плотность тока, %</text><text x="405" y="218" text-anchor="end">Глубина, мм</text>
 ${[0, 1, 2, 3].map((i) => `<path d="M${x(i)} 30V175" stroke="#487181"/><text x="${x(i)}" text-anchor="middle" y="194">${fmtD(i * z.delta)}</text>`).join('')}
 ${[0, 37, 100].map((i) => `<path d="M52 ${175 - i * 1.41}H406" stroke="#487181"/><text y="${179 - i * 1.41}" x="43" text-anchor="end">${i}</text>`).join('')}</g>
 <polygon fill="url(#uh-fade)" points="52,175 ${coords} 406,175"/><polyline fill="none" points="${coords}" stroke="#ffb66f" stroke-width="3"/><path d="M170 175V${y(1)}H52" fill="none" stroke-dasharray="4 4" stroke="white"/>
 <circle cx="170" cy="${y(1)}" r="4.5" fill="#ffb66f" stroke="white"/><text fill="white" x="184" y="112" font-size="14" font-weight="600">δ = ${fmtD(z.delta)} мм</text></svg>`;
  }
  el('machine').innerHTML = machines
    .map((m) => '<option value="' + m.key + '">' + m.name + (m.cool ? ' · ' + m.cool + ' охлаждение' : '') + ' · ' + fmt(m.p) + ' кВт</option>')
    .join('');
  el('task').innerHTML = options(tasks);
  el('mat').innerHTML = options(mats);
  el('state').innerHTML = options(prop);
  function sync() {
    el('machinebox').hidden = mode !== 'reverse';
    for (const k of ['task', 'mat', 'machine', 'grid', 'cool']) field(k).value = String(s[k]);
    el('method').value = s.method;
    el('shape').innerHTML = options(Object.fromEntries(allowed(s.task).map((k) => [k, shapes[k]])));
    el('shape').value = s.shape;
    el('dims').innerHTML = dims[s.shape]
      .map((k) => inp(k, s, k === 'width' && s.shape === 'square' ? 'Сторона' : k === 'd' && s.shape === 'tube' ? 'Наружный диаметр' : ''))
      .join('');
    el('densitybox').innerHTML = s.mat === 'own' && s.shape !== 'mass' ? inp('density') : '';
    el('weigh').hidden = s.shape === 'mass';
    el('measured').checked = s.measured;
    el('weightfield').hidden = !s.measured;
    el('weightfield').innerHTML = s.measured && s.shape !== 'mass' ? inp('mass', s, 'Масса по весам').replaceAll('uh-p-mass', 'uh-p-scale') : '';
    el('clock').innerHTML = inp('t0') + inp('t1') + inp('time') + inp(s.rateMode ? 'rate' : 'pause');
    el('rateMode').checked = s.rateMode;
    el('opt-cool').hidden = s.task !== 'repair';
    el('conditions').innerHTML =
      inp('freq', s, 'Частота вручную', true) +
      inp('low') +
      inp('high') +
      inp('margin') +
      (s.task === 'hard' && s.shape !== 'mass' ? inp('warm', s, 'Слой для расчёта мощности', true) : '');
    el('hand').checked = s.hand || s.mat === 'own';
    el('hand').disabled = s.mat === 'own';
    el('hbox').innerHTML = el('hand').checked ? inp('enthalpy') : '';
    if (el('hand').checked || s.freq || s.warm) el('extra').open = true;
    el('shiftbox').innerHTML = inp('shift') + inp('tariff');
    el('electric').innerHTML = inp(s.method === 'meter' ? 'meter' : 'conversion');
    el('trialinput').innerHTML = inp('avg') + inp('seconds');
  }
  function syncD() {
    el('state').value = z.state;
    el('inverse').value = z.inverse ? '1' : '0';
    el('dinput').innerHTML = inp(z.inverse ? 'delta' : 'freq', z) + inp('rho', z) + inp('mu', z);
    el('slide').hidden = z.inverse;
  }
  function choose(id: Mode) {
    mode = id;
    el('mode').value = id;
    form.hidden = id === 'depth';
    df.hidden = !form.hidden;
    if (form.hidden) syncD();
    else sync();
    update();
  }
  function metrics(rows: string[][]) {
    el('metrics').replaceChildren(
      ...rows.map(([key, value]) => {
        const item = document.createElement('div');
        item.className = 'calc__metric';
        const dt = document.createElement('dt'),
          dd = document.createElement('dd');
        dt.textContent = key;
        dd.textContent = value;
        item.append(dt, dd);
        return item;
      }),
    );
  }
  function board(label: string, value: string, suffix: string, note: string, svg: string) {
    el('label').textContent = label;
    el('main').textContent = value;
    el('unit').textContent = suffix;
    el('note').textContent = note;
    el('sketch').innerHTML = svg;
  }
  function error(msg: InputError, parent: HTMLFormElement) {
    el('error').hidden = false;
    el('answer').hidden = true;
    el('error').textContent = (tpl[msg.key]?.[0] ?? 'Параметры') + ' · ' + msg.error;
    const input = field(msg.key, parent);
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'uh-error');
      const details = input.closest('details');
      if (details) details.open = true;
    }
  }
  function production(m: Candidate) {
    const shift = m.good ? m.perShift : m.feasible;
    return shift ? range(shift[0], shift[1], 0) + ' шт.' + (m.good ? '' : '*') : 'Вне таймера';
  }
  function frequency(m: Candidate) {
    return m.point.f ? (m.point.kind === 'manual' ? 'Задано ' : '≈ ') + freqUnit(m.point.f) : band(m);
  }
  function threshold(m: Candidate) {
    return 'Передача от ' + fmt(Math.ceil(m.need * 10 - 1e-8) / 10, 1) + ' %';
  }
  function request(r: HeatingResult, m?: Candidate, guide = guideFor(r, m)) {
    const t = r.s;
    return [
      tasks[t.task] + '. ' + r.mat.name + ', ' + size(r) + '.',
      'Масса ' +
        massName(r.mass) +
        ', ' +
        fmt(t.t0) +
        ' → ' +
        unit(t.t1, '°C') +
        '. Нагрев ' +
        unit(t.time, 'с') +
        ', пауза ' +
        unit(r.pause, 'с') +
        '.',
      (t.warm ? 'Нагреваемый слой ' + unit(t.warm, 'мм') + '. ' : '') +
        'Передача ' +
        range(t.low, t.high, 2) +
        ' %, запас ' +
        unit(t.margin, '%') +
        '. Требуется ' +
        pwr(r.lo, r.hi) +
        '.',
      t.grid !== 'any' ? 'Сеть ' + t.grid + ' В.' : '',
      t.freq ? 'Частота вручную ' + freqUnit(t.freq) + '. ' + guide.warning : '',
      m ? (m.flaws.length ? 'Проверяемая установка. ' : '') + modelText(m) + '. ' + new URL(localized(m.url), location.origin).href : '',
      m?.point.f && m.point.kind !== 'manual' && !m.flaws.length ? 'Частота для пробы ' + frequency(m) + '.' : '',
      !t.freq && m?.point.f && !m.flaws.length ? guide.lead : '',
      timerNote(m),
      'План ' + unit(r.plan, 'шт.', 0) + ' за ' + unit(t.shift, 'ч') + '.',
      m && !m.flaws.length
        ? 'При полной мощности ' + range(m.fast, m.slow, 2) + ' с, за смену ' + production(m) + '.' + (!m.robust ? ' ' + threshold(m) : '')
        : '',
      m?.flaws.join(' ') || (!m ? r.blocks.join(' ') : ''),
      r.energy ? 'Из сети ' + range(r.energy[0], r.energy[1], 4) + ' кВт·ч на деталь.' : '',
      r.cost ? 'Стоимость ' + range(r.cost[0], r.cost[1], 2) + ' ₸ на деталь.' : '',
      'Предварительный расчёт. Режим проверяют на образце.',
    ]
      .filter(Boolean)
      .join('\n');
  }
  // Текст и подписи графика не участвуют в выборе модели.
  function node(tag: string, text = '', className = '') {
    const n = document.createElement(tag);
    if (className) n.className = className;
    n.textContent = text;
    return n;
  }
  function note(title: string, text: string) {
    const box = node('div', '', 'uf-pair');
    box.append(node('b', title), node('p', text));
    return box;
  }
  function graph(points: number[], props: { rho: number; mu: number }, base: number) {
    const frequencies = [...new Set(points)].sort((a, b) => a - b);
    el('bars').replaceChildren(
      node('div', 'Частота и глубина проникновения тока', 'uf-lab'),
      ...frequencies.map((f) => {
        const row = node('div', '', f === base ? 'uf-row uf-ref' : 'uf-row');
        const rail = node('span', '', 'uf-rail'),
          bar = node('i');
        bar.style.width = (100 * Math.sqrt(frequencies[0] / f)).toFixed(3) + '%';
        rail.append(bar);
        row.append(node('span', freqUnit(f)), rail, node('strong', mmText(skin(f, props.rho, props.mu))));
        return row;
      }),
    );
  }
  function slide() {
    if (!current?.point.f || !result || el('comparison').hidden) return;
    const input = el('fslide'),
      f = Number(input.value),
      base = current.point.f;
    const matches = current.b.filter(([lo, hi]) => lo <= f && hi >= f);
    const status =
      matches.length > 1
        ? 'Общая граница двух исполнений'
        : f < current.band[0] || f > current.band[1]
          ? 'Другое исполнение'
          : 'В выбранном диапазоне';
    const { props } = refFor(result);
    const value = freqUnit(f) + (props ? ' · ' + mmText(skin(f, props.rho, props.mu)) : '') + ' · ' + status;
    el('fstatus').textContent = value;
    input.setAttribute('aria-valuetext', value);
    const diff = Math.abs(Math.sqrt(base / f) - 1) * 100;
    el('difference').textContent =
      diff < 0.00001
        ? 'Исходная точка сравнения.'
        : 'По сравнению с ' + freqUnit(base) + ' глубина проникновения тока ' + (f < base ? 'больше' : 'меньше') + ' на ' + fmt(diff, 1) + ' %.';
  }
  function sectionSummaries(r?: HeatingResult) {
    const t = r?.s;
    const grid = t && t.grid !== 'any' ? t.grid + ' В' : '220 / 380 В';
    const method = t?.method === 'meter' ? 'По счётчику' : 'По КПД';
    el('extra-meta').textContent = t ? grid + ' · ' + (t.freq ? freqUnit(t.freq) : 'Передача ' + range(t.low, t.high, 2) + '\u00a0%') : '';
    el('economy-meta').textContent = t ? unit(t.shift, 'ч') + ' · ' + (t.tariff === null ? method : unit(t.tariff, '₸/кВт·ч')) : '';
    el('test-meta').textContent = t?.calibrated ? 'Передача по замеру ' + unit(t.low, '%', 4) : 'Уточнить долю передачи';
  }

  type Reading = { label: string; value: string; unit: string };
  function showReadings(primary: Reading, secondary: Reading | undefined, caption: string, material?: string) {
    const render = (key: string, reading: Reading) => {
      el(key + '-label').textContent = reading.label;
      const value = el(key + '-value');
      value.hidden = !reading.value;
      value.replaceChildren(reading.value, node('span', ' ' + reading.unit));
    };
    render('primary', primary);
    el('secondary').hidden = !secondary;
    if (secondary) render('secondary', secondary);
    el('lead').classList.toggle('uf-lead--single', !secondary);
    el('caption').replaceChildren();
    if (material) el('caption').append(node('b', material + '. '));
    el('caption').append(caption);
    el('caption').hidden = !caption && !material;
  }

  function frequencyPanel(guide: ReturnType<typeof guideFor>, m?: Candidate) {
    const { manual, f, ref, info } = guide;
    el('auto').hidden = !manual;
    el('auto').textContent = mode === 'reverse' ? 'Снять ограничение по частоте' : 'Вернуться к автоматическому подбору';
    el('lead').hidden = el('frequency').hidden = false;
    const hero = manual && mode !== 'reverse' ? guide.auto || guide.lead : guide.lead;
    showReadings(
      { label: guide.title, value: f ? (manual ? '' : '≈ ') + frequencyText(f) : '', unit: 'кГц' },
      f && ref.props ? { label: 'Проникновение тока', value: '≈ ' + fmtD(skin(f, ref.props.rho, ref.props.mu)), unit: 'мм' } : undefined,
      hero,
      f ? ref.props?.name : undefined,
    );
    el('heading').textContent = manual ? 'Что даст другая частота' : f ? 'Почему выбрана эта частота' : 'Что влияет на выбор частоты';
    el('reason').replaceChildren(
      ...[manual && hero !== guide.lead ? guide.lead : '', guide.why, guide.limit].filter(Boolean).map((t) => node('p', t)),
    );
    if (f && m && guide.valid) {
      el('comparison').hidden = false;
      const input = el('fslide');
      input.min = String(m.b[0][0]);
      input.max = String(m.b.at(-1)![1]);
      input.value = String(f);
      $('[data-action="return-point"]', host)!.textContent = 'Вернуть ' + freqUnit(f);
      slide();
      if (ref.props) {
        el('bars').hidden = false;
        const [lo, hi] = m.band,
          auto = guide.point?.f;
        graph([lo, f, hi, ...(auto && auto >= lo && auto <= hi ? [auto] : [])], ref.props, f);
      }
    }
    const body = el('meaning');
    body.replaceChildren(
      note('Если снизить частоту', info.lower),
      note('Если повысить частоту', info.higher),
      note('Что проверить на детали', info.test),
    );
    if (guide.extra) body.append(note('Чем глубина закалки отличается от глубины проникновения тока', guide.extra));
    if (guide.catalog && m)
      body.append(
        node(
          'p',
          'Для ' +
            m.name +
            (m.b.length > 1 ? ' предусмотрены отдельные исполнения на ' : ' указан диапазон ') +
            guide.catalog +
            '. Фактическую частоту проверяют под нагрузкой с индуктором и деталью.',
        ),
      );
    body.append(node('p', ref.note));
  }
  function depthPanel(d: DepthResult) {
    const base = freqUnit(d.freq),
      twice = freqUnit(2 * d.freq);
    el('lead').hidden = el('frequency').hidden = el('bars').hidden = false;
    el('heading').textContent = 'Как частота влияет на проникновение тока';
    graph([d.freq / 2, d.freq, d.freq * 2], d, d.freq);
    el('reason').textContent =
      'Оставим свойства металла неизменными. При переходе с ' +
      base +
      ' на ' +
      twice +
      ' глубина проникновения тока уменьшится с ' +
      mmText(d.delta) +
      ' до ' +
      mmText(d.delta / Math.SQRT2) +
      '.';
    el('meaning').replaceChildren(
      note('Если снизить частоту вдвое', 'Глубина возрастёт примерно на 41,4 %. Тепло будет выделяться глубже в металле.'),
      note('Если повысить частоту вдвое', 'Глубина уменьшится примерно на 29,3 %. Нагрев сосредоточится ближе к поверхности.'),
      node(
        'p',
        'Глубина обратно пропорциональна квадратному корню из частоты. Сравнение справочно. Соседние значения могут выходить за диапазон конкретной установки.',
      ),
    );
    showReadings(
      { label: 'При ' + base, value: fmtD(d.delta), unit: 'мм' },
      { label: 'При ' + twice, value: fmtD(d.delta / Math.SQRT2), unit: 'мм' },
      'При переходе с ' + base + ' на ' + twice + ' глубина уменьшится примерно на 29,3 %. Удваивать частоту для работы не требуется.',
    );
  }
  function compare(r: HeatingResult) {
    const models = r.choices;
    el('compare').hidden = models.length < 2;
    if (models.length < 2) return;
    el('count').textContent = String(models.length);
    el('offers').innerHTML =
      models
        .map(
          (m) => `<div class="calc__offer"><div><a class="uh-name" href="${localized(m.url)}" target="_blank" rel="noopener">${name(m)} ↗</a>
      <small>${unit(m.p, 'кВт')} · ${frequency(m)} · ${production(m)}${!m.robust ? ' · ' + threshold(m) : ''}</small></div>
      <button type="button" class="calc__link" data-model="${m.key}" ${m.key === current?.key ? 'disabled' : ''}>${m.key === current?.key ? 'Выбрана' : 'Выбрать'}</button>
      <button type="button" class="calc__link" data-quote="${m.key}">Запросить цену</button></div>`,
        )
        .join('') + (models.some((m) => !m.good && m.feasible) ? '<small>* В пределах таймера 1–99 с.</small>' : '');
  }
  function update() {
    for (const input of $$('[aria-invalid]', host)) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    for (const id of ['error', 'frequency', 'compare', 'apply', 'warning', 'comparison', 'bars', 'lead', 'auto']) el(id).hidden = true;
    el('answer').hidden = false;
    el('notice').textContent = '';
    el('copyfield').hidden = true;
    el('badge').textContent = unedited ? 'Пример' : 'Свои данные';
    el('example').hidden = !unedited;
    current = undefined;
    result = undefined;
    penetration = undefined;
    txt = '';
    showCard(host);
    el('answer').classList.toggle('uf-depth', mode === 'depth');
    if (mode === 'depth') {
      const d = depth(z);
      if ('error' in d) return error(d, df);
      penetration = d;
      el('slide').value = String(Math.round(100 * Math.log10(d.freq)));
      el('slide').hidden = d.inverse || d.freq < 1 || d.freq > 1000;
      board(
        d.inverse ? 'Частота' : 'Глубина проникновения тока',
        d.inverse ? frequencyText(d.freq) : fmtD(d.delta),
        d.inverse ? 'кГц' : 'мм',
        d.inverse ? 'Глубина ' + mmText(d.delta) : 'Частота ' + freqUnit(d.freq),
        plot(d),
      );
      metrics([
        ['Удельное сопротивление', unit(d.rho, 'мкОм·м', 6)],
        ['Магнитная проницаемость', fmt(d.mu, 5)],
        ['Серии по частоте', d.matches.join(', ') || 'Нет совпадений'],
        ['Глубина проникновения тока при ' + freqUnit(2 * d.freq), mmText(d.delta / Math.SQRT2)],
      ]);
      el('apply').hidden = !d.matches.length;
      el('apply').textContent = 'Учесть ' + freqUnit(d.freq) + ' при подборе →';
      el('warning').hidden = false;
      el('warning').textContent = depthNote(d);
      el('warning').classList.toggle('uf-caution', !d.matches.length);
      depthPanel(d);
      txt =
        prop[d.state].name +
        '. ' +
        freqUnit(d.freq) +
        ', глубина проникновения тока ' +
        unit(d.delta, 'мм', 5) +
        '. Сопротивление ' +
        unit(d.rho, 'мкОм·м', 6) +
        ', относительная проницаемость ' +
        fmt(d.mu, 5) +
        '.';
      return;
    }
    const r = solve(s);
    sectionSummaries('error' in r ? undefined : r);
    if ('error' in r) return error(r, form);
    result = r;
    const t = r.s,
      reverse = mode === 'reverse';
    current = reverse
      ? checkModel(r, machines.find((m) => m.key === s.machine) ?? machines[0])
      : (r.choices.find((m) => m.key === choice) ?? r.choices[0]);
    const m = current;
    board(
      reverse ? 'Время нагрева' : 'Требуемая мощность',
      reverse && m ? range(m.fast, m.slow, 2) : range(r.lo, r.hi, r.hi < 1 ? 3 : 1),
      reverse ? 'с' : 'кВт',
      massName(r.mass) + ' · ' + fmt(t.t0) + ' → ' + unit(t.t1, '°C'),
      shapeSvg(r),
    );
    if (m)
      showCard(host, {
        name: name(m),
        url: m.url,
        image: m.img,
        group: m.flaws.length
          ? 'Проверка модели · есть ограничения'
          : !m.robust
            ? 'Требуется подтверждение передачи'
            : t.freq
              ? 'Подходит по заданной частоте и мощности'
              : reverse
                ? 'Выбранная модель'
                : !m.point.f
                  ? 'Подбор по мощности'
                  : m === r.choices[0]
                    ? 'Рекомендуемая установка'
                    : 'Выбранная модель',
        specs: [unit(m.p, 'кВт'), band(m), unit(m.v, 'В')].join(' · '),
      });
    const rows = [
      ['Мощность в металле', unit(r.pMetal, 'кВт', 2)],
      ['Энергия в металле', unit(r.q / 3600, 'кВт·ч', 5)],
      ['Передача в металл', range(t.low, t.high, 2) + ' %'],
      ['Плановый выпуск в час', unit(r.rate, 'шт.', 2)],
      ['План за ' + unit(t.shift, 'ч'), unit(r.plan, 'шт.', 0)],
      ['Заданный цикл', unit(r.full, 'с')],
    ];
    if (m && !m.flaws.length) {
      rows.push(
        [
          m.point.kind === 'manual' ? 'Заданная частота' : m.point.f ? 'Частота для пробы' : 'Диапазон частоты',
          t.freq ? freqUnit(t.freq) : frequency(m),
        ],
        ['При полной мощности за смену', production(m)],
      );
      if (reverse) rows.push(['Масса за ' + unit(t.time, 'с'), range(m.cap[0], m.cap[1], 3) + ' кг']);
    }
    if (r.energy) rows.push(['Расход на деталь', range(r.energy[0], r.energy[1], 4) + ' кВт·ч']);
    if (r.cost)
      rows.push(
        ['Стоимость на деталь', range(r.cost[0], r.cost[1], 2) + ' ₸'],
        ['За смену', range(r.cost[0] * r.plan, r.cost[1] * r.plan, 2) + ' ₸'],
      );
    metrics(rows);
    const guide = guideFor(r, m);
    const timer = timerNote(m);
    const warnings = [
      ...(m ? m.flaws : r.blocks),
      t.freq ? guide.warning : '',
      reverse && m && !m.possible ? 'Плановый выпуск рассчитан по заданному циклу. Эта установка не укладывается в него.' : '',
      m && !m.flaws.length && !m.robust ? threshold(m) + '. Нужен пробный нагрев.' : '',
      timer,
      t.tariff !== null && !r.energy ? 'Для расчёта стоимости укажите КПД или показания счётчика.' : '',
      ...r.warnings.filter((w) => /^(Замер|За заданное|В расчёте использована|Для этого материала)/.test(w)),
    ];
    const warning = [...new Set(warnings.filter(Boolean))].join(' ');
    el('warning').hidden = !warning;
    el('warning').textContent = warning;
    el('warning').classList.toggle('uf-caution', !m || !!m.flaws.length || !!timer || (!!t.freq && guide.outside));
    frequencyPanel(guide, m);
    compare(r);
    txt = request(r, m, guide);
  }
  function got(id: string) {
    el(id).scrollIntoView({ block: 'start' });
  }
  function readMode(id: Mode) {
    const param = new URLSearchParams({ view: id });
    function write(state: HeatingInput | DepthInput, prefix = '') {
      for (const [key, value] of Object.entries(state)) {
        if (['avg', 'seconds', 'pair'].includes(key) || value === '') continue;
        if (typeof value === 'boolean') param.set(prefix + key, value ? '1' : '0');
        else if (Number.isFinite(number(value))) param.set(prefix + key, String(number(value)));
        else if (['task', 'mat', 'shape', 'grid', 'cool', 'state', 'method', 'machine'].includes(key)) param.set(prefix + key, String(value));
      }
    }
    if (id === 'depth') {
      write(z);
      if (penetration) {
        param.set('freq', String(penetration.freq));
        param.set('delta', String(penetration.delta));
      }
      write(s, 'job_');
    } else {
      write(s);
      if (id === 'power' && current) param.set('model', current.key);
    }
    if (el('frequency').open && !el('frequency').hidden) param.set('part', 'frequency');
    const link = new URL(location.href);
    link.search = '';
    link.hash = 'uh?' + param.toString();
    return link.href;
  }
  function restore() {
    if (!location.hash.startsWith('#uh?')) return;
    const q = new URLSearchParams(location.hash.slice(4)),
      view = q.get('view'),
      id: Mode = view === 'depth' || view === 'reverse' ? view : 'power';
    const task = q.get('task') ?? 'forge';
    const valid: Record<string, string[]> = {
      machine: machines.map((m) => m.key),
      method: ['conversion', 'meter'],
      task: Object.keys(tasks),
      mat: Object.keys(mats),
      shape: Object.keys(shapes),
      grid: ['any', '220', '380'],
      cool: ['any', 'встроенное', 'внешнее'],
      state: Object.keys(prop),
    };
    function read<T extends HeatingInput | DepthInput>(v: T, prefix = ''): T {
      for (const key of Object.keys(v)) {
        const u = q.get(prefix + key);
        if (u == null) continue;
        if (Object.hasOwn(valid, key)) {
          if (valid[key].includes(u)) Reflect.set(v, key, u);
        } else if (typeof Reflect.get(v, key) === 'boolean') Reflect.set(v, key, u === '1');
        else {
          // Научная запись возможна у сохранённого результата обратного расчёта.
          const value = /^\d(?:\.\d{1,17})?e-\d{1,2}$/i.test(u) ? Number(u) : number(u);
          if (Number.isFinite(value) && value < 1e9) Reflect.set(v, key, value);
        }
      }
      return v;
    }
    choice = null;
    el('frequency').open = false;
    if (id === 'depth') {
      z = read(defDepth());
      unedited = false;
      const job = q.get('job_task');
      if (job && Object.hasOwn(tasks, job)) {
        s = read(init(job), 'job_');
        if (!allowed(s.task).includes(s.shape)) s.shape = init(s.task).shape;
      }
      if (z.state !== 'custom') {
        z.rho = prop[z.state].rho;
        z.mu = prop[z.state].mu;
      }
      const freq = number(z.freq),
        delta = number(z.delta),
        rho = number(z.rho),
        mu = number(z.mu);
      if (q.has('freq') && q.has('delta') && validDepthPair(freq, delta, rho, mu)) z.pair = { freq, delta, rho, mu };
    } else {
      s = read(init(Object.hasOwn(tasks, task) ? task : 'forge'));
      if (!allowed(s.task).includes(s.shape)) s.shape = init(s.task).shape;
      unedited = [...q.keys()].every((k) => ['view', 'task', 'part'].includes(k));
      choice = q.get('model');
    }
    choose(id);
    if (q.get('part') === 'frequency' && !el('frequency').hidden)
      requestAnimationFrame(() => {
        if (location.hash.startsWith('#uh?') && !el('frequency').hidden) {
          el('frequency').open = true;
          got('lead');
        }
      });
  }
  function invalidate() {
    choice = null;
    unedited = false;
  }
  function touch() {
    if (location.hash.startsWith('#uh?')) history.replaceState(history.state, '', location.pathname + location.search + '#induction');
  }
  function changePower(e: { target: EventTarget | null }) {
    const a = e.target as HTMLInputElement,
      k = a.name === 'inputMethod' ? 'method' : a.name;
    if (!k || ['avg', 'seconds'].includes(k)) return;
    el('trialstatus').textContent = '';
    if (
      s.calibrated &&
      [
        'shape',
        'grid',
        'cool',
        'time',
        'task',
        'mat',
        'd',
        'width',
        'inside',
        'len',
        'layer',
        'warm',
        'thick',
        'mass',
        'measured',
        'density',
        'enthalpy',
        'hand',
        't0',
        't1',
        'machine',
        'freq',
      ].includes(k)
    ) {
      s.low = s.prevLow ?? 45;
      s.high = s.prevHigh ?? 60;
      s.calibrated = false;
      field('low').value = calculationNumber(String(s.low).replace('.', ','));
      field('high').value = calculationNumber(String(s.high).replace('.', ','));
      el('trialstatus').textContent = 'Параметры изменились. Для нового режима долю нужно подтвердить заново.';
    }
    if (['low', 'high'].includes(k)) s.calibrated = false;
    if (s.meter !== '' && !['tariff', 'shift', 'meter', 'method', 'pause'].includes(k)) {
      s.meter = '';
      if (field('meter')) field('meter').value = '';
    }
    touch();
    invalidate();
    if (k === 'task') {
      const keep = mode === 'reverse' ? s.machine : null;
      s = init(a.value);
      if (keep) s.machine = keep;
      unedited = true;
      el('extra').open = false;
      el('test').open = false;
      sync();
    } else if (k === 'shape') {
      if (a.value === 'mass' && result) s.mass = Number(result.mass.toFixed(7));
      s.shape = a.value;
      s.measured = false;
      s.warm = '';
      sync();
    } else if (k === 'measured' || k === 'hand' || k === 'rateMode') {
      if (k === 'rateMode' && result) {
        if (a.checked) s.rate = Math.floor(result.rate * 1e8 + 1e-7) / 1e8;
        else s.pause = Math.ceil(result.pause * 1e7 - 1e-8) / 1e7;
      }
      if (k === 'measured' && a.checked && result?.geo) s.mass = Number(result.geo.toFixed(6));
      if (k === 'hand' && a.checked && result?.dh) s.enthalpy = Number(result.dh.toFixed(5));
      s[k] = a.checked;
      sync();
      if (a.checked && k === 'measured') el('p-scale')?.focus();
    } else {
      s[k] = a.value;
      if (k === 'method') {
        s.conversion = '';
        s.meter = '';
        sync();
      } else if (k === 'mat') {
        s.hand = false;
        s.measured = false;
        if (s.mat === 'own') {
          s.enthalpy = '';
          s.density = '';
        }
        sync();
      } else if (['t0', 't1'].includes(k) && (s.hand || s.mat === 'own')) {
        s.enthalpy = '';
        field('enthalpy').value = '';
      } else if (s.measured && (dims[s.shape].includes(k) || k === 'warm') && k !== 'mass') {
        s.measured = false;
        el('measured').checked = false;
        el('weightfield').hidden = true;
      }
    }
    update();
  }
  function changeD(e: Event) {
    const a = e.target as HTMLInputElement,
      k = a.name;
    touch();
    unedited = false;
    if (k === 'inverse') {
      if (penetration) {
        if (!canInvertDepth(penetration)) {
          el('inverse').value = z.inverse ? '1' : '0';
          el('warning').hidden = false;
          el('warning').textContent = 'Полученное значение вне пределов обратного ввода. Измените исходные данные или верните пример.';
          return;
        }
        const { freq, delta, rho, mu } = penetration;
        z.pair = { freq, delta, rho, mu };
        z.delta = delta;
        z.freq = freq;
      }
      z.inverse = a.value === '1';
      syncD();
    } else {
      delete z.pair;
      if (a === el('slide')) {
        z.freq = Number((10 ** (Number(a.value) / 100)).toFixed(3));
        field('freq', df).value = fieldText(z.freq, 'freq');
      } else if (k === 'state') {
        z.state = a.value;
        if (z.state !== 'custom') {
          z.rho = prop[z.state].rho;
          z.mu = prop[z.state].mu;
        }
        syncD();
      } else if (k === 'delta' || k === 'freq' || k === 'rho' || k === 'mu') {
        z[k] = a.value;
        if (k === 'rho' || k === 'mu') {
          z.state = 'custom';
          el('state').value = 'custom';
        }
      }
    }
    update();
  }
  form.addEventListener('input', changePower);
  df.addEventListener('input', changeD);
  [form, df].forEach((f) =>
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      update();
      if (f === form ? !result : !penetration) {
        f.querySelector<HTMLElement>('[aria-invalid]')?.focus();
        return;
      }
      got('answer');
    }),
  );
  function refreshMail() {
    el('mail').href =
      'mailto:stasgross.ru@gmail.com?subject=' +
      encodeURIComponent('Подбор индукционного нагревателя') +
      '&body=' +
      encodeURIComponent(el('letter').value.replace(/\r?\n/g, '\r\n'));
  }
  const lead = $<HTMLTextAreaElement>('#leadgen textarea[name="task"]');
  lead?.classList.add('ym-disable-keys');
  lead?.addEventListener('input', () => {
    if (!lead.value.trim()) delete lead.dataset.induction;
  });
  function ask(model?: Candidate) {
    el('letter').value =
      (model && !model.flaws.length
        ? 'Прошу проверить и рассчитать стоимость ' + name(model) + ' с индуктором.'
        : 'Прошу проверить расчёт и подобрать оборудование.') +
      '\n\n' +
      (model && result ? request(result, model) : txt);
    $('[data-action="transfer"]', host)!.hidden = !lead;
    refreshMail();
    el('dialog').showModal();
  }
  el('letter').addEventListener('input', refreshMail);
  el('mode').addEventListener('change', () => {
    touch();
    if (el('mode').value === 'reverse' && current) s.machine = current.key;
    choose(el('mode').value as Mode);
  });
  el('fslide').addEventListener('input', slide);
  el('fslide').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.1 : 1;
    el('fslide').value = String(Number(el('fslide').value) + (['ArrowUp', 'ArrowRight'].includes(e.key) ? step : -step));
    slide();
  });
  host.addEventListener('click', async (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('[data-card-link],.uh-name')) inductionGoal('induction_model');
    const b = e.target.closest('button');
    if (!b) return;
    const a = b.dataset.action;
    if (b === el('reset')) {
      touch();
      choice = null;
      unedited = true;
      if (mode === 'depth') z = defDepth();
      else s = init(s.task);
      for (const d of $$<HTMLDetailsElement>('details', host)) d.open = false;
      el('trialstatus').textContent = '';
      choose(mode);
      return;
    }
    if (a === 'link') {
      const link = readMode(mode);
      try {
        await navigator.clipboard.writeText(link);
        el('notice').textContent = 'Ссылка скопирована';
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => {
          el('notice').textContent = '';
        }, 4000);
      } catch {
        const box = el('copyfield');
        box.value = link;
        box.hidden = false;
        box.select();
      }
    } else if (a === 'transfer') {
      if (el('letter').value.trim() && lead) {
        el('dialog').close();
        if (transferCalculation(el('letter').value.trim(), true)) inductionGoal('induction_transfer');
        else el('dialog').showModal();
      }
    } else if (a === 'close') el('dialog').close();
    else if (a === 'ask') ask(current?.flaws.length ? undefined : current);
    else if (b.hasAttribute('data-card-quote') || b.dataset.quote) {
      const model = b.dataset.quote ? result?.choices.find((m) => m.key === b.dataset.quote) : current;
      if (model) {
        inductionGoal('induction_quote');
        ask(model);
      }
    } else if (b.hasAttribute('data-calc-save')) saveCalculation('induction', txt);
    else if (b.hasAttribute('data-calc-print')) window.print();
    else if (a === 'auto-frequency') {
      const input = field('freq');
      input.value = '';
      changePower({ target: input });
      got('answer');
    } else if (a === 'return-point' && current?.point.f) {
      el('fslide').value = String(current.point.f);
      slide();
    } else if (b.dataset.model) {
      touch();
      choice = b.dataset.model;
      choose('power');
      got('answer');
    } else if (b === el('apply') && penetration?.matches.length) {
      touch();
      invalidate();
      s.freq = penetration.freq;
      el('trialstatus').textContent = '';
      s.meter = '';
      if (s.calibrated) {
        s.low = s.prevLow;
        s.high = s.prevHigh;
        s.calibrated = false;
      }
      choose('power');
      got('answer');
    } else if (a === 'trial') {
      const status = el('trialstatus');
      if (!result) {
        status.textContent = 'Проверьте исходные данные.';
        return;
      }
      const t = trial(result, field('avg').value, field('seconds').value);
      if ('error' in t) {
        status.textContent = t.error;
        return;
      }
      if (!s.calibrated) {
        s.prevLow = s.low;
        s.prevHigh = s.high;
      }
      s.calibrated = true;
      s.low = s.high = t.transfer;
      field('low').value = field('high').value = calculationNumber(String(t.transfer).replace('.', ','));
      touch();
      invalidate();
      update();
      status.textContent = 'Передача по замеру ' + unit(t.transfer, '%', 4);
    }
  });
  choose('power');
  return restore;
}
