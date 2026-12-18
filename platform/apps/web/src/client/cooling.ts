import { calculationNumber } from './calculator-format';
import { localized } from './i18n';
import { arrangeCooling } from './cooling-view';
import { toolNavigation } from './tool-navigation';
import { balance, selector, type Equipment } from '@mtpk/content-kit/cooling';
import { coolingWorkbook } from './cooling-workbook';
type Control = HTMLInputElement & {
  cells: HTMLCollectionOf<HTMLTableCellElement>;
  open: boolean;
  href: string;
  src: string;
  alt: string;
  showModal(): void;
  close(): void;
};
export function initCooling(host: HTMLElement) {
  const navigation = toolNavigation(host);
  const fmt = (n: number, digits?: number) => calculationNumber(balance.fmt(n, digits));
  const show = (n: number, unit: string, digits?: number) => fmt(n, digits) + '\u00a0' + unit;
  const engines: Record<string, ReturnType<typeof selector>> = { tower: selector('tower'), chiller: selector('chiller') };
  let showModel: ((system: Equipment) => void) | undefined;
  const photos = '/img/kalkulyatory/cooling-3/';
  const furnaceExample = { mass: '500', furnacePower: '400', profile: '500 кг · 400 кВт', legacyProfile: '' };
  const defaults: Record<Equipment, Record<string, string>> = {
    tower: { ...balance.defaults, hot: '35', cold: '30' },
    chiller: { ...balance.defaults },
  };
  const projectKind = 'cooling';
  let kind: Equipment = navigation.hash === '#chiller' ? 'chiller' : 'tower',
    tower = kind === 'tower',
    B = engines[kind];
  let last: Record<Equipment, string> = { tower: 'duty', chiller: 'duty' };
  const calc = (v: any) => engines[v.system].calculate(v);
  function restore(v: any, version: any) {
    if ([1, 2].includes(version)) return engines.chiller.restore(v, version);
    if (![3, 4, 5].includes(version) || !v || !Object.hasOwn(engines, v.system)) throw new Error('Проверьте вид оборудования и версию расчёта.');
    return engines[v.system].restore(v, 3);
  }
  function activate(system: Equipment) {
    kind = system;
    tower = kind === 'tower';
    B = engines[kind];
    host.dataset.system = kind;
  }
  function switchType(next: Equipment) {
    if (next === kind) return;
    unbindIfValid();
    last[kind] = mode;
    const special = (m: any) => m === 'tank' || m === 'furnace';
    if (special(mode) || special(last[next])) mode = last[next];
    activate(next);
    render();
  }
  function configure() {
    for (const btn of $$('[data-equipment]')) btn.setAttribute('aria-pressed', String(btn.dataset.equipment === kind));
    for (const el of $$('[data-only]')) el.hidden = el.dataset.only !== kind;
    text(
      '#conditionsInfo',
      tower ? 'Если температура по мокрому термометру неизвестна, оставьте поле пустым.' : 'Подбор только из серийных УИЧ без доработок.',
    );
    text(
      '#filterHelp',
      tower
        ? 'Укажите температуру воздуха в месте установки. Для круглогодичной работы на улице требуется зимнее исполнение.'
        : 'Давление должно точно совпасть с каталогом. Рабочее давление и напор насоса проверяют отдельно.',
    );
    text(
      '#compareHelp',
      tower
        ? 'Для градирни указана подача одного рабочего насоса. Электрическая мощность приведена для штатной работы и для расчёта питающего ввода. Резервный насос в расход не включён.'
        : 'Модели упорядочены по номинальной холодопроизводительности. Буква «В» означает инверторный компрессор. Проверьте допустимый расход и мощность при заданных температурах.',
    );
    const labels = tower
      ? ['Теплоотвод', 'ккал/ч', 'Один насос', 'Работа / ввод', 'Исполнение']
      : ['Мощность охлаждения', 'ккал/ч', 'Питание', 'Потребление', 'Давление', 'Штуцеры'];
    $('#matrix thead tr').replaceChildren(...['Модель', ...labels, 'Отбор'].map((t) => node('th', t)));
    gallery();
    showModel?.(kind);
  }

  const $ = (selector: string) => host.querySelector<Control>(selector)!;
  const $$ = (selector: string) => [...host.querySelectorAll<Control>(selector)];
  const key = 'ui.cooling.5.spec',
    limit = 250;
  let mode = 'duty',
    engineering = false,
    fluid = 'water';
  // В контурах общие вход и выход. У партии свой температурный интервал.
  let data: Record<string, any> = {
    ...defaults[kind],
    ...engines.tower.defaultsPick,
    ...engines.chiller.defaultsPick,
    ...furnaceExample,
    start: '40',
    finish: '20',
    tankRes: '15',
  };
  let current: any,
    editing = -1,
    draft: any,
    list: any[] = [],
    timer: ReturnType<typeof setTimeout>,
    queued = false,
    blocked = '';
  let storageProblem = '';
  const text = (selector: string, value: any) => {
    $(selector).textContent = value;
  };
  function node<T extends keyof HTMLElementTagNameMap>(tag: T, value?: unknown, cls?: string) {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = String(value);
    if (cls) el.className = cls;
    return el;
  }
  function info(msg: string) {
    const out = $('#status');
    out.hidden = false;
    out.textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(() => (out.hidden = true), 4200);
  }
  const tankKeys: Record<string, string> = { hot: 'start', cold: 'finish', res: 'tankRes' };
  const prop = (k: any) => (mode === 'tank' && Object.hasOwn(tankKeys, k) ? tankKeys[k] : k);
  const value = ([, n, u, d]: any[]) => (typeof n === 'number' ? show(n, u, d) : n);
  function field(k: any) {
    const name =
      mode !== 'tank' && (k === 'hot' || k === 'cold')
        ? k === 'hot'
          ? tower
            ? 'Вход в градирню'
            : 'Вход в чиллер'
          : tower
            ? 'Выход из градирни'
            : 'Выход из чиллера'
        : B.title(k, mode);
    const unit = B.fields[k][1];
    const label = node('label', undefined, 'field field-' + k);
    const caption = node('span', name + (k === 'eer' ? ' (необязательно)' : ''), 'caption');
    const control = node('span', undefined, 'control');
    const input = node('input');
    input.id = 'f-' + k;
    input.dataset.field = k;
    input.autocomplete = 'off';
    input.inputMode = engineering && (k === 'hot' || k === 'cold') ? 'text' : 'decimal';
    input.spellcheck = false;
    input.value = data[prop(k)];
    if (mode === 'furnace') input.placeholder = k === 'mass' ? 'Например, 450' : 'Например, 350';
    if (k === 'eer') input.placeholder = 'Нет данных';
    if (k === 'density' || k === 'cp') input.placeholder = 'По паспорту';
    input.setAttribute('aria-describedby', 'error' + (k === 'eer' ? ' eerNote' : ['density', 'cp'].includes(k) ? ' propertyNote' : ''));
    control.append(input, node('span', unit));
    label.append(caption, control);
    return label;
  }
  const source = localized('/products/sistemy-ohlazhdeniya/');
  function criterion(k: any) {
    const holder = node('label', undefined, 'field field-' + k);
    holder.append(node('span', B.titles[k], 'caption'));
    const opt = B.choices[k];
    const el = node(opt ? 'select' : 'input');
    el.id = 'f-' + k;
    el.dataset.criterion = k;
    if (opt) {
      for (const [v, name] of Object.entries(opt)) {
        const item = node('option', name);
        item.value = v;
        el.append(item);
      }
      holder.append(el);
    } else {
      el.inputMode = 'text';
      el.autocomplete = 'off';
      (el as HTMLInputElement).placeholder = 'Если известно';
      const s = node('span', undefined, 'control');
      s.append(el, node('span', '°C'));
      holder.append(s);
    }
    el.value = data[k];
    el.setAttribute('aria-describedby', 'error conditionsInfo');
    return holder;
  }
  function filters() {
    $('#quick').replaceChildren(...B.quick.map(criterion));
    $('#advanced').replaceChildren(...(engineering ? B.adv.map(criterion) : []));
    $('#activeLimits').hidden = engineering;
    const terms = B.adv.filter((k) => data[k] !== B.defaultsPick[k]).map((k) => B.titles[k] + ' — ' + (B.choices[k]?.[data[k]] || data[k] + ' °C'));
    text('#activeLimits', terms.length ? 'Учитываются условия инженерного режима. ' + terms.join('. ') + '.' : '');
  }
  function modelLink(m: any) {
    const a = node('a', m.code);
    a.href = source + m.route;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = 'Открыть карточку ' + m.code + ' на сайте УралИндуктора';
    return a;
  }
  function choiceResult(r: any) {
    const pick = r.selection,
      m = pick.model;
    $('#picked').dataset.state = pick.state;
    text('#pickLabel', m ? pick.label : 'Результат подбора');
    $('#pickModel').replaceChildren(m ? modelLink(m) : node('strong', pick.label));
    $('#fig').hidden = !m;
    $('#cardPrompt').hidden = !m;
    if (m) $('#cardPrompt').href = source + m.route;
    const facts = m
      ? [
          [tower ? 'Теплоотвод УИГ' : 'Мощность охлаждения', show(m.kw, 'кВт', 3)],
          ...(tower
            ? [
                ['Подача насоса', show(m.pump, 'м³/ч')],
                ['Электрическая мощность', show(m.power, 'кВт')],
              ]
            : [
                ['Питание', show(m.volts, 'В')],
                ['Электрическая мощность', show(m.power, 'кВт')],
              ]),
        ]
      : [];
    $('#facts').replaceChildren(
      ...facts.map(([k, val]) => {
        const pair = node('div');
        pair.append(node('dt', k), node('dd', val));
        return pair;
      }),
    );
    $('#facts').hidden = !m;
    text('#pickNote', pick.advice);
    const guidance = $('.guidance');
    const important = pick.state !== 'nominal' || mode === 'furnace';
    const reason = important
      ? 'Условия подбора'
      : !tower
        ? 'Что проверить по паспорту чиллера'
        : pick.approach == null
          ? 'Уточните температуру по мокрому термометру'
          : 'Условия охлаждения и напор насоса';
    if (guidance.dataset.reason !== reason || (important && guidance.dataset.state !== pick.state)) {
      guidance.dataset.reason = reason;
      guidance.dataset.state = pick.state;
      text('.guidance summary', reason);
      guidance.open = important;
    }
    guidance.classList.toggle('important', important);
    guidance.hidden = !pick.advice;
    text('#compareText span', tower ? 'Сравнить 10 градирен' : 'Сравнить 25 чиллеров');
    const tbl = $('#matrix tbody');
    tbl.replaceChildren(
      ...pick.check.map((c: any) => {
        const { model: x } = c,
          tr = node('tr');
        if (x === m) tr.className = 'nearest';
        const first = node('th');
        first.scope = 'row';
        first.append(modelLink(x));
        tr.append(first);
        const fields = [
          show(x.kw, 'кВт', 6),
          fmt(x.kcal),
          ...(tower
            ? [show(x.pump, 'м³/ч'), fmt(x.power) + ' / ' + fmt(x.peak) + ' кВт', x.custom ? 'По заданию' : 'Серийная']
            : [show(x.volts, 'В'), show(x.power, 'кВт'), show(x.pressure, 'МПа'), x.port]),
          (x === m ? 'Выбор · ' : '') + (c.gaps.length ? c.gaps.join(', ') : c.status),
        ];
        fields.forEach((s, i) => {
          const td = node('td', s);
          td.dataset.label = $('#matrix thead tr').cells[i + 1].textContent;
          tr.append(td);
        });
        return tr;
      }),
    );
    $('#comparison').hidden = mode === 'furnace';
  }
  function onCondition(e: any) {
    const k = (e.target as Control).dataset.criterion;
    if (!k) return;
    if (k === 'profile') {
      unbind();
      const example = B.types.find((t) => t.profile === (e.target as Control).value);
      if (!data.profile && !data.legacyProfile) {
        data.savedMass = data.mass;
        data.savedPower = data.furnacePower;
      }
      data.legacyProfile = '';
      data.profile = example?.profile || '';
      data.mass = example ? String(example.kg) : (data.savedMass ?? '');
      data.furnacePower = example ? String(example.kw) : (data.savedPower ?? '');
      render();
      if (!example) $('#f-mass').focus();
      return;
    }
    unbind();
    data[k] = (e.target as Control).value;
    compute();
  }
  $('#workbench').addEventListener('input', (e) => {
    if ((e.target as Control).tagName === 'INPUT') onCondition(e);
  });
  $('#workbench').addEventListener('change', (e) => {
    if ((e.target as Control).tagName === 'SELECT') onCondition(e);
  });
  function selectionReport(r: any) {
    const pick = r.selection,
      box = node('div', undefined, 'pickReport');
    box.append(node('b', pick.model ? pick.label + ' · ' + pick.code : pick.label));
    if (pick.metrics.length && r.v.mode !== 'furnace')
      box.append(node('p', pick.metrics.map((row: any) => row[0] + ' — ' + value(row)).join('  /  ')));
    box.append(node('p', pick.advice));
    return box;
  }

  const images = {
    tower: [
      ['uig-1.png', 'Градирня с насосами и шкафом управления'],
      ['uig-0.png', 'Общий вид закрытой градирни УИГ и насосного блока'],
      ['uig-2.png', 'Блок теплообмена с вентиляторами, вид сверху'],
      ['uig-3.png', 'Насосная группа и шкаф управления в цехе'],
      ['uig-4.avif', 'Градирня и насосный блок на открытой площадке'],
    ],
    chiller: [
      ['uich-0.png', 'Общий вид промышленного чиллера УИЧ'],
      ['uich-1.avif', 'Чиллер с боковым вентилятором'],
      ['uich-2.png', 'Чиллер с панелью управления на двери'],
      ['uich-3.png', 'Чиллер с манометрами и панелью управления'],
      ['uich-4.avif', 'Чиллер с верхними вентиляторами'],
    ],
  };
  const photoIndex = { tower: 0, chiller: 0 },
    photo = $('#photo');
  function setPhoto(index: number) {
    const set = images[kind];
    const i = (photoIndex[kind] = (index + set.length) % set.length);
    const [src, alt] = set[i];
    const full = $('#fullPhoto');
    if (photo.open && full.getAttribute('src') !== photos + src) full.src = photos + src;
    full.alt = alt;
    text('#photoTitle', tower ? 'Закрытые градирни УИГ' : 'Промышленные чиллеры УИЧ');
    text('#photoCaption', i + 1 + ' из ' + set.length + ' · ' + alt);
    text('#fig small', 'Пример исполнения ' + (tower ? 'УИГ' : 'УИЧ'));
    for (const b of $$('[data-photo]')) b.setAttribute('aria-pressed', String(Number(b.dataset.photo) === i));
  }
  function gallery() {
    if ($('#thumbs').dataset.for !== kind) {
      const [cover, alt] = images[kind][0];
      $('#machine').src = photos + cover + '?w=960';
      $('#machine').alt = alt;
      $('#enlarge').setAttribute('aria-label', 'Открыть галерею. ' + alt);
      text('#enlarge span', images[kind].length + ' фото');
      $('#thumbs').dataset.for = kind;
      $('#thumbs').replaceChildren(
        ...images[kind].map(([file, name], i) => {
          const b = node('button'),
            im = node('img');
          b.type = 'button';
          b.title = name;
          b.dataset.photo = String(i);
          b.setAttribute('aria-label', 'Изображение ' + (i + 1) + '. ' + name);
          im.src = photos + file + (file.endsWith('.png') ? '?w=160' : '');
          im.alt = '';
          im.width = 60;
          im.height = 43;
          b.append(im);
          return b;
        }),
      );
    }
    setPhoto(photoIndex[kind]);
  }
  $('#thumbs').addEventListener('click', (e) => {
    const b = (e.target as Control).closest<HTMLElement>('[data-photo]');
    if (b) setPhoto(Number(b.dataset.photo));
  });
  $('#enlarge').addEventListener('click', () => {
    photo.showModal();
    setPhoto(0);
  });
  $('#closePhoto').addEventListener('click', () => photo.close());
  $('#backPhoto').addEventListener('click', () => setPhoto(photoIndex[kind] - 1));
  $('#nextPhoto').addEventListener('click', () => setPhoto(photoIndex[kind] + 1));
  photo.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      setPhoto(photoIndex[kind] + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  let startSwipe: any = null;
  $('#fullPhoto').addEventListener(
    'touchstart',
    (e) => {
      startSwipe = e.touches.length === 1 ? e.touches[0].clientX : null;
    },
    { passive: true },
  );
  $('#fullPhoto').addEventListener(
    'touchend',
    (e) => {
      if (startSwipe === null) return;
      const move = e.changedTouches[0].clientX - startSwipe;
      startSwipe = null;
      if (Math.abs(move) > 44) setPhoto(photoIndex[kind] + (move < 0 ? 1 : -1));
    },
    { passive: true },
  );
  photo.addEventListener('click', (e) => {
    if (e.target !== photo) return;
    const b = photo.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) photo.close();
  });

  function render() {
    configure();
    const byFurnace = mode === 'furnace';
    host.classList.toggle('furnace', byFurnace);
    $('#peers').hidden = true;
    for (const el of ['#engineering', '#quick', '#conditionsInfo']) $(el).hidden = byFurnace;
    if (byFurnace) {
      const select = node('select');
      select.id = 'f-profile';
      select.dataset.criterion = 'profile';
      select.append(new Option('Свои параметры', ''));
      for (const { profile, kg, kw } of B.types) if (kg) select.append(new Option(fmt(kg) + ' кг · ' + fmt(kw!) + ' кВт', profile));
      select.value = data.profile;
      const group = node('label', undefined, 'field profile');
      group.append(node('span', 'Заполнить по примеру', 'caption'), select);
      $('#inputs').replaceChildren(field('mass'), field('furnacePower'), group);
      $('#quick').replaceChildren();
      $('#advanced').replaceChildren();
      $('#activeLimits').hidden = true;
    } else filters();
    const manual = !byFurnace && engineering && fluid === 'other';
    $('#technical').hidden = byFurnace || !engineering;
    $('#simpleHelp').hidden = byFurnace || engineering;
    $('#engineering').setAttribute('aria-pressed', String(engineering));
    for (const b of $$('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    for (const b of $$('[data-fluid]')) b.setAttribute('aria-pressed', String(b.dataset.fluid === fluid));
    const medium = manual ? 'жидкости' : 'воды';
    text(
      '#lead',
      {
        furnace: 'Введите массу одной плавки и паспортную мощность печи. Подбор обновится сразу.',
        duty: 'На входе — ' + (manual ? 'жидкость' : 'вода') + ' от оборудования, на выходе — после охлаждения.',
        water: 'Укажите, сколько тепла нужно отвести и до какой температуры охладить жидкость.',
        delta: 'По расходу, тепловой нагрузке и температуре на входе определите перепад и температуру на выходе.',
        tank: 'Укажите объём ' + medium + ', начальную и конечную температуры и время охлаждения.',
      }[mode],
    );
    if (!byFurnace) $('#inputs').replaceChildren(...B.keys(mode).map(field));
    $('#props').hidden = !manual;
    $('#props').replaceChildren(...(manual ? ['density', 'cp'].map(field) : []));
    $('#powerInput').replaceChildren(...(!tower && engineering ? [field('eer')] : []));
    $('#eerNote').hidden = tower || !engineering;
    text(
      '#propertyNote',
      manual
        ? 'Оба значения нужны для одного состава при средней температуре. Проверьте весь рабочий диапазон и точку кристаллизации.'
        : 'Для воды приняты 1 000 кг/м³ и 4,18 кДж/(кг·К). Для других свойств нажмите «По паспорту».',
    );
    text(
      '#modeHint',
      {
        furnace: data.legacyProfile
          ? 'Открыт прежний пример «' + data.legacyProfile + '». Чтобы подобрать по своим данным, введите оба значения.'
          : 'Укажите номинальную мощность преобразователя. Калькулятор ищет ближайший пример в каталоге УИГ, где масса плавки и мощность печи не меньше ваших.',
        duty: 'Укажите расход и обе температуры для одного режима работы. Для подбора проверьте период максимальной нагрузки. Если запас не нужен, введите 0 %.',
        tank: 'Укажите постоянный приток тепла от оборудования и окружающей среды. Если его нет, введите 0 кВт.',
        water: 'Укажите тепловую нагрузку без запаса. Запас влияет только на выбор оборудования.',
        delta: 'Укажите тепловую нагрузку без запаса. Запас влияет только на выбор оборудования.',
      }[mode],
    );
    $('#editNotice').hidden = $('#cancel').hidden = editing < 0;
    text('#editNotice', editing < 0 ? '' : 'Изменение позиции № ' + (editing + 1));
    text('#add', editing < 0 ? 'В спецификацию' : 'Сохранить позицию');
    $('#fig').classList.toggle('tank', mode === 'tank');
    text('.warm span', mode === 'tank' ? 'В начале' : 'Вход');
    text('.cool span', mode === 'tank' ? 'В конце' : 'Выход');
    compute();
  }
  function read() {
    if (mode === 'furnace') {
      const pair = data.legacyProfile ? { profile: data.legacyProfile } : { mass: $('#f-mass').value, furnacePower: $('#f-furnacePower').value };
      return B.calculate({ system: 'tower', mode, ...pair, fluid: 'unset', engineering: false, pick: {} });
    }
    const pick = Object.fromEntries(Object.keys(B.defaultsPick).map((k) => [k, data[k]]));
    const o: Parameters<typeof B.calculate>[0] = { mode, engineering, pick, fluid: engineering ? fluid : 'water' };
    for (const el of $$('input[data-field]')) o[el.dataset.field!] = el.value.trim();
    return B.calculate(o);
  }
  function summary(r: any) {
    if (r.v.mode === 'furnace') return r.v.profile ? r.note : r.explanation;
    const q = show(r.q, 'кВт'),
      cap = show(r.capacity, 'кВт');
    const margin = r.v.res
      ? 'С запасом ' + show(r.v.res, '%', 6) + ' ориентир для выбора оборудования — ' + cap + '.'
      : 'Без запаса потребуется ' + cap + ' теплоотвода.';
    switch (r.v.mode) {
      case 'duty':
        return (
          'Нужно отвести ' +
          q +
          ' тепла.' +
          (r.v.res ? ' Ещё ' + show(r.extra, 'кВт') + ' — запас ' + show(r.v.res, '%', 6) + '.' : ' Запас в расчёт не включён.')
        );
      case 'water':
        return 'Такой расход отведёт ' + q + ' тепла при перепаде ' + show(r.dt, '°C', 6) + '. ' + margin;
      case 'delta':
        return 'На выходе получится ' + show(r.cold, '°C', 6) + '. ' + margin;
      case 'tank':
        return (
          'За ' +
          show(Number(r.v.time), 'мин', 6) +
          ' нужно отвести от жидкости ' +
          show(r.energy, 'кВт·ч') +
          '. Средняя нагрузка' +
          (r.v.inflow ? ' с учётом притока' : '') +
          ' — ' +
          q +
          '.'
        );
    }
  }
  function expression(r: any) {
    if (r.v.mode === 'furnace')
      return r.v.profile
        ? 'Ориентир по каталогу УИГ для одной индукционной печи. Для нескольких печей нужен общий тепловой баланс.'
        : r.ref
          ? 'Выбран первый типоразмер УИГ, у которого обе характеристики печи в каталоге не меньше введённых. Для нескольких печей нужен общий тепловой баланс.'
          : 'По введённым данным нельзя выбрать конкретную модель из шкалы УИГ. Для нескольких печей нужен общий тепловой баланс.';
    const { mode, lit, time, inflow } = r.v;
    const product = fmt(r.density, 6) + ' × ' + fmt(r.cp, 6);
    const dt = fmt(r.dt, 6),
      flow = r.flow === null ? '' : fmt(r.flow, 6);
    const reserve = ' Мощность для подбора равна ' + fmt(r.q, 6) + ' × (1 + ' + fmt(r.v.res, 6) + ' / 100) ≈ ' + show(r.capacity, 'кВт') + '.';
    let eq;
    if (mode === 'duty') eq = product + ' × ' + flow + ' × ' + dt + ' / 3600 ≈ ' + show(r.q, 'кВт');
    if (mode === 'water') eq = '3600 × ' + fmt(r.q, 6) + ' / (' + product + ' × ' + dt + ') ≈ ' + show(r.flow!, 'м³/ч');
    if (mode === 'delta') eq = '3600 × ' + fmt(r.q, 6) + ' / (' + product + ' × ' + flow + ') ≈ ' + show(r.dt, '°C', 6);
    if (mode === 'tank')
      eq =
        product +
        ' × (' +
        fmt(lit, 6) +
        ' / 1000) × ' +
        dt +
        ' / 3600 ≈ ' +
        show(r.energy, 'кВт·ч') +
        '. Нагрузка равна ' +
        fmt(r.energy, 6) +
        ' × 60 / ' +
        fmt(time, 6) +
        ' + ' +
        fmt(inflow, 6) +
        ' ≈ ' +
        show(r.q, 'кВт');
    return (
      eq +
      '.' +
      reserve +
      (r.electrical !== null
        ? ' Электрическая мощность равна ' + fmt(r.q, 6) + ' / ' + fmt(r.v.eer, 6) + ' ≈ ' + show(r.electrical, 'кВт') + '.'
        : '')
    );
  }
  function compute() {
    current = null;
    $('#peers').hidden = true;
    for (const input of $$('input[data-field],[data-criterion]')) input.removeAttribute('aria-invalid');
    $('#badLink').hidden = !blocked;
    text('#badLink', blocked);
    try {
      if (blocked) throw new Error('Проверьте данные по ссылке. Введите свои значения или нажмите «Сбросить».');
      const r = read();
      choiceResult(r);
      text('#primary h2', r.main[0]);
      text(
        '.load-detail',
        'ref' in r
          ? ''
          : mode === 'water' || mode === 'delta'
            ? 'Для подбора ' + show(r.capacity, 'кВт')
            : 'Нагрузка ' + show(r.q, 'кВт') + (r.v.res ? ' + запас ' + show(r.v.res, '%', 6) : ' · без запаса'),
      );
      if ('ref' in r) {
        text('#primary strong', r.main[1]);
        if (r.ref) {
          text('#peerHeading', r.ref.oven ? 'Сравнение с печью УралИндуктора' : 'Сравнение с каталогом УИГ');
          text('#ownKg', show(Number(r.v.mass), 'кг', 6));
          text('#ownKw', show(Number(r.v.furnacePower), 'кВт', 6));
          text('#peerName', r.ref.oven || 'По каталогу');
          text('#peerKg', show(r.ref.mass, 'кг'));
          text('#peerKw', show(r.ref.power, 'кВт'));
          $('#peers').hidden = false;
        }
        text('.temperature-drop', '');
        $('#average').hidden = true;
        text('#average', '');
      } else {
        $('#primary strong').replaceChildren(document.createTextNode(fmt(Number(r.main[1])) + ' '), node('span', r.main[2]));

        text('.warm b', show(r.hot, '°C', 6));
        text('.cool b', show(r.cold, '°C', 6));
        text('.temperature-drop', mode === 'tank' ? 'За ' + show(Number(r.v.time), 'мин', 6) : 'ΔT ' + show(r.dt, '°C', 6));
        $('.temperatures').classList.toggle(
          'wide',
          $$('.temperatures b,.temperature-drop').some((el) => (el.textContent || '').length > (el.tagName === 'B' ? 6 : 10)),
        );
        $('#average').hidden = !engineering;
        text(
          '#average',
          engineering
            ? 'Средняя температура ' +
                show(r.mean, '°C', 6) +
                '. ' +
                (r.v.fluid === 'other'
                  ? 'Сверьте плотность и теплоёмкость при этой температуре с паспортом жидкости.'
                  : 'В расчёте приняты постоянные свойства воды.')
            : '',
        );
      }
      text('#explanation', summary(r));
      text(
        '#electric p',
        r.electrical === null
          ? engineering
            ? 'Электрическая мощность не рассчитана. Заполните EER для оценки.'
            : 'Мощность охлаждения показывает, сколько тепла отводит чиллер. Электрическую мощность можно оценить в инженерном режиме.'
          : 'По введённому EER ожидается ≈ ' +
              show(r.electrical, 'кВт') +
              ' при тепловой нагрузке ' +
              show(r.q, 'кВт') +
              ' без запаса.' +
              (mode === 'tank' ? ' Оценка по среднему режиму.' : ''),
      );
      $('#electric').hidden = tower || r.electrical === null;
      text('#formula', expression(r));
      $('#metrics').replaceChildren(
        ...[
          ...r.rows,
          ...('ref' in r
            ? []
            : [
                ['Плотность', r.density, 'кг/м³', 6],
                ['Удельная теплоёмкость', r.cp, 'кДж/(кг·К)', 6],
              ]),
        ].map((row) => {
          const div = node('div');
          div.append(node('dt', row[0]), node('dd', value(row)));
          return div;
        }),
      );
      text(
        '#caution',
        mode === 'furnace'
          ? 'При выборе по печи запас и расход не рассчитываются.'
          : r.note + ' Модели сравниваются до округления. В формулах показаны округлённые числа. Для пересчёта принято 1 ккал = 4,1868 кДж.',
      );
      text('#mobileJump', (r.selection.model?.code || (mode === 'furnace' ? 'Нужен расчёт' : value(r.main))) + ' · К результату ↓');
      $('#mobileJump').hidden = false;
      text('#error', '');
      current = r;
    } catch (err: any) {
      if (err.key && B.adv.includes(err.key) && !engineering) {
        engineering = true;
        render();
        return;
      }
      if (err.key) $('#f-' + err.key)?.setAttribute('aria-invalid', 'true');
      $('#pickModel').replaceChildren();
      $('#facts').replaceChildren();
      text('#pickNote', '');
      $('#matrix tbody').replaceChildren();
      $('#comparison').hidden = true;
      text('#error', err.message);
      text('#invalid p', err.message);
      text('#mobileJump', 'Проверить ввод');
      $('#mobileJump').hidden = !engineering;
      $('#primary strong').replaceChildren();
      $('#breakdown').open = false;
      $('#metrics').replaceChildren();
      text('#formula', '');
      text('#caution', '');
      text('#average', '');
      text('#electric p', '');
      text('#explanation', '');
      text('.warm b', '');
      text('.cool b', '');
      text('.temperature-drop', '');
    }
    $('#error').hidden = $('#invalid').hidden = Boolean(current);
    $('#result').hidden = $('#breakdown').hidden = !current;
    for (const b of $$('#single button:not(#cancel)')) b.disabled = !current;
  }

  function fill(v: any) {
    activate(v.system);
    if (v.mode === 'furnace') {
      mode = v.mode;
      const fixed = B.types.find((t) => t.profile === v.profile);
      const known = fixed?.profile === furnaceExample.profile || fixed?.profile === '1 500 кг · 1 200 кВт';
      data.legacyProfile = v.profile && !known ? v.profile : '';
      data.profile = known ? fixed.profile : '';
      data.mass = known ? String(fixed.kg) : String(v.mass ?? '');
      data.furnacePower = known ? String(fixed.kw) : String(v.furnacePower ?? '');
      blocked = '';
      render();
      return;
    }
    Object.assign(data, B.defaultsPick, v.pick);
    mode = v.mode;
    fluid = v.fluid;
    engineering = v.engineering;
    for (const k of B.keys(mode)) data[prop(k)] = String(v[k]);
    if (fluid === 'other') {
      data.density = String(v.density);
      data.cp = String(v.cp);
    }
    if (!tower && engineering) data.eer = String(v.eer ?? '');
    blocked = '';
    render();
  }
  function editEnd(revert: boolean) {
    if (revert && draft) {
      activate(draft.kind);
      ({ data, mode, engineering, fluid, blocked, last } = draft);
    }
    editing = -1;
    draft = null;
  }
  function restoreProject(p: any) {
    if (
      !p ||
      !Array.isArray(p.items) ||
      !(
        (p.kind === projectKind && [4, 5].includes(p.version)) ||
        (p.kind === 'cool' && [1, 2, 3].includes(p.version)) ||
        (p.kind === 'uig' && p.version === 3)
      )
    )
      throw new Error('Нужен проект подбора охлаждения.');
    if (!p.items.length) throw new Error('Проект пуст.');
    if (p.items.length + list.length > limit) throw new Error('Допускается до 250 позиций с учётом уже добавленных.');
    return p.items.map((v: any, i: number) => {
      try {
        if (p.version === 3 && v?.system !== (p.kind === 'cool' ? 'chiller' : 'tower')) throw new Error('Вид оборудования не соответствует проекту.');
        return restore(v, p.version).v;
      } catch (err: any) {
        throw new Error('Позиция № ' + (i + 1) + '. ' + err.message);
      }
    });
  }
  function spec(write = true) {
    if (write && !storageProblem) {
      try {
        localStorage.setItem(key, JSON.stringify(list));
      } catch {
        storageProblem = 'Браузер не сохранил список. Скачайте файл проекта до закрытия страницы.';
      }
    }
    $('#empty').hidden = list.length > 0;
    $('#batch').hidden = !list.length;
    text('#count', list.length || '');
    text(
      '#stored',
      storageProblem || 'Список сохранён в этом браузере. Для переноса скачайте проект. Загрузка файла добавит позиции к текущему списку.',
    );
    $('#positions').replaceChildren(
      ...list.map((v, i) => {
        const r = calc(v),
          li = node('li'),
          desc = node('div'),
          result = node('div'),
          ops = node('div', undefined, 'ops');
        const fluidTitle = v.fluid === 'water' ? 'Вода' : 'По паспорту';
        if ('ref' in r) desc.append(node('b', balance.task(v)), node('small', r.main[1]), node('small', r.ref ? 'Ориентир — ' + r.comparison : ''));
        else
          desc.append(
            node('b', balance.task(v) + ' · ' + fluidTitle),
            node(
              'small',
              show(r.hot, '°C', 6) +
                ' → ' +
                show(r.cold, '°C', 6) +
                ' · ' +
                (v.mode === 'tank' ? show(v.lit, 'л', 6) : show(r.flow!, 'м³/ч')) +
                ' · запас ' +
                show(v.res, '%', 6),
            ),
          );
        result.append(
          node('strong', r.selection.code),
          node('small', r.selection.model ? r.selection.label : 'Проверьте условия'),
          node('small', v.mode === 'furnace' ? 'Без теплового расчёта' : r.main[0] + ' · ' + value(r.main)),
        );
        for (const [k, label] of [
          ['edit', 'Изменить'],
          ['dup', 'Копия'],
          ['del', 'Удалить'],
        ]) {
          const b = node('button', label);
          b.dataset[k] = String(i);
          b.setAttribute('aria-label', label + ' · позиция ' + (i + 1));
          ops.append(b);
        }
        li.append(node('span', i + 1), desc, result, ops);
        return li;
      }),
    );
  }
  function projectError(msg: string) {
    $('#projectError').hidden = !msg;
    text('#projectError', msg);
    if (msg) info(msg);
  }
  $('#upload').addEventListener('change', async (e) => {
    const file = (e.target as Control).files?.[0];
    (e.target as Control).value = '';
    if (!file) return;
    try {
      if (file.size > 3000000) throw new Error('Размер файла превышает 3 МБ.');
      const added = restoreProject(JSON.parse(await file.text()));
      list.push(...added);
      spec();
      projectError('');
      info('Добавлено позиций — ' + added.length);
    } catch (err: any) {
      projectError('Файл не загружен. ' + (err instanceof SyntaxError ? 'Проверьте формат JSON.' : err.message));
    }
  });
  function save(content: any, type: string, name: string) {
    const a = node('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    host.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  function printTable(caption: string, rows: any) {
    const table = node('table');
    table.append(node('caption', caption));
    const body = node('tbody');
    for (const row of rows) {
      const tr = node('tr');
      const printed = String(value(row)).replace(/(\d) (?=кВт|кг)/g, '$1\u00a0');
      tr.append(node('td', row[0]), node('td', printed));
      body.append(tr);
    }
    table.append(body);
    return table;
  }
  function report(which: string) {
    const group = which === 'all',
      entries = group ? list.map(calc) : current ? [current] : [];
    const out = $('#print');
    out.replaceChildren();
    if (!entries.length) {
      out.append(node('p', 'Проверьте исходные данные перед печатью.'));
      return;
    }
    for (const [i, r] of entries.entries()) {
      const article = node('article');
      article.append(
        node(
          'div',
          'УралИндуктор     ·     +7 (775) 853-40-95     ·     stasgross.ru@gmail.com     ·     ' + new Date().toLocaleDateString('ru-RU'),
          'letterhead',
        ),
      );
      article.append(node('h2', (group ? 'Позиция ' + (i + 1) + ' из ' + entries.length + '  /  ' : '') + balance.task(r.v)));
      article.append(node('h3', r.v.mode === 'furnace' ? r.main[1] : r.main[0] + ' ≈ ' + value(r.main)));
      if (!group) {
        const diagram = $('#fig').cloneNode(true) as HTMLElement;
        diagram.querySelectorAll('canvas,.model-hint,.model-expand').forEach((el) => el.remove());
        if (mode !== 'furnace') {
          const row = diagram.querySelector('.diagram')!;
          row.prepend($('.warm').cloneNode(true));
          row.append($('.cool').cloneNode(true));
          row.after(node('figcaption', $('.temperature-drop').textContent));
        }
        const picture = diagram.querySelector('.enlarge');
        picture!.replaceWith(picture!.querySelector('img')!);
        if (r.selection.model) article.append(diagram);
      }
      article.append(selectionReport(r));
      const columns = node('div', undefined, 'columns');
      columns.append(printTable('Исходные данные', r.input), printTable('Результаты', r.rows));
      article.append(
        columns,
        node('p', expression(r)),
        node('p', r.note),
        node(
          'p',
          r.v.mode === 'furnace'
            ? r.selection.model
              ? 'Теплоотвод и параметры насоса относятся к исходной комплектации градирни.'
              : 'Модель градирни не выбрана.'
            : r.v.system === 'tower'
              ? 'Предварительный расчёт для жидкости без фазового перехода. Проверьте теплоотвод при рабочих температурах и влажности воздуха.'
              : 'Предварительный подбор чиллера по номиналу. Мощность охлаждения и электрическое потребление указаны отдельно.',
        ),
      );
      out.append(article);
    }
    out.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  }
  window.addEventListener('beforeprint', () => {
    if (!host.isConnected) return;
    if (!queued) report('one');
  });
  window.addEventListener('afterprint', () => {
    queued = false;
    $('#print').replaceChildren();
  });

  function loadURL() {
    if (navigation.hash === '#furnace') {
      editEnd(false);
      activate('tower');
      mode = 'furnace';
      blocked = '';
      render();
      return;
    }
    if (['#tower', '#chiller'].includes(navigation.hash)) {
      switchType(navigation.hash.slice(1) as Equipment);
      return;
    }
    if (!navigation.hash.startsWith('#v=')) return;
    editEnd(false);
    try {
      if (navigation.hash.length > 4096) throw new Error('Слишком много параметров в ссылке.');
      const obj = JSON.parse(decodeURIComponent(navigation.hash.slice(3)));
      const record = restore(obj, obj?.version === undefined ? 1 : obj.version);
      fill(record.v);
    } catch (err: any) {
      blocked = 'Параметры ссылки не применены. ' + (err instanceof SyntaxError || err instanceof URIError ? 'Ссылка повреждена.' : err.message);
      render();
    }
  }
  function unbindIfValid() {
    if (!blocked) unbind();
  }
  function unbind() {
    blocked = '';
    if (navigation.hash.startsWith('#v=') || ['#tower', '#chiller', '#furnace'].includes(navigation.hash)) {
      try {
        navigation.replace('');
      } catch {}
    }
  }
  $('#workbench').addEventListener('input', (e) => {
    const k = (e.target as Control).dataset.field;
    if (k) {
      unbind();
      data[prop(k)] = (e.target as Control).value;
      if (mode === 'furnace') {
        data.profile = '';
        $('#f-profile').value = '';
        if (data.legacyProfile) {
          data.legacyProfile = '';
          render();
          const el = $('#f-' + k);
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
          return;
        }
      }
      compute();
    }
  });
  async function action(b: any) {
    const d = b.dataset;
    if (d.equipment) {
      switchType(d.equipment);
      return;
    }
    if (d.mode) {
      if (d.mode !== mode) unbindIfValid();
      mode = d.mode;
      render();
      return;
    }
    if (d.fluid) {
      unbindIfValid();
      fluid = d.fluid;
      render();
      return;
    }
    if ('edit' in d) {
      unbindIfValid();
      if (editing < 0) draft = { data: { ...data }, kind, last: { ...last }, mode, engineering, fluid, blocked };
      editing = +d.edit;
      fill(list[editing]);
      $('#workbench').scrollIntoView();
      return;
    }
    if ('dup' in d) {
      if (list.length >= limit) throw new Error('В спецификации уже 250 позиций.');
      list.push({ ...list[d.dup] });
      spec();
      info('Копия добавлена');
      return;
    }
    if ('del' in d) {
      const n = +d.del;
      list.splice(n, 1);
      if (n === editing) editEnd(true);
      else if (n < editing) editing--;
      spec();
      render();
      return;
    }
    if (d.print) {
      report(d.print);
      queued = true;
      window.print();
      return;
    }
    if (d.export) {
      const entries = d.export === 'all' ? list.map(calc) : [current];
      save(
        coolingWorkbook(entries),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        d.export === 'all' ? 'Подбор охлаждения — спецификация.xlsx' : 'Подбор охлаждения — расчёт.xlsx',
      );
      return;
    }
    switch (b.id) {
      case 'engineering':
        unbindIfValid();
        engineering = !engineering;
        render();
        break;
      case 'reset':
        unbind();
        if (mode === 'furnace') {
          Object.assign(data, furnaceExample);
          editEnd(false);
          render();
          break;
        }
        for (const k of B.keys(mode))
          data[prop(k)] = ({ start: '40', finish: '20', tankRes: '15' } as Record<string, string>)[prop(k)] ?? defaults[kind][k];
        Object.assign(data, B.defaultsPick);
        data.density = '';
        data.cp = '';
        if (!tower) data.eer = '';
        engineering = false;
        fluid = 'water';
        editEnd(false);
        render();
        break;
      case 'add': {
        if (!current) return;
        if (editing < 0 && list.length >= limit) throw new Error('В спецификации уже 250 позиций.');
        const changed = editing >= 0;
        if (changed) list[editing] = current.v;
        else list.push(current.v);
        editEnd(false);
        spec();
        render();
        projectError('');
        info(changed ? 'Позиция сохранена' : 'В спецификации позиций — ' + list.length);
        break;
      }
      case 'cancel':
        editEnd(true);
        render();
        break;
      case 'mobileJump': {
        const item = current ? $('#board') : $('[aria-invalid=true]') || $('#error');
        item.focus({ preventScroll: true });
        item.scrollIntoView({ block: 'start' });
        break;
      }
      case 'link': {
        const url = navigation.href('#v=' + encodeURIComponent(JSON.stringify({ version: 5, ...current.v })));
        try {
          await navigator.clipboard.writeText(url);
          info(location.protocol === 'file:' ? 'Скопирована локальная ссылка для этого компьютера' : 'Ссылка с параметрами расчёта скопирована');
        } catch {
          window.prompt('Скопируйте ссылку с параметрами расчёта', url);
        }
        break;
      }
      case 'loadProject':
        $('#upload').click();
        break;
      case 'saveProject':
        save(JSON.stringify({ kind: projectKind, version: 5, items: list }, null, 2), 'application/json', 'Подбор охлаждения — проект.json');
        break;
    }
  }
  document.addEventListener('click', (e) => {
    if (!$('#pages').contains(e.target as Control) || (e.target as Control).closest('a')) $('#pages').open = false;
    const b = (e.target as Control).closest('button');
    if (b && host.contains(b) && !b.disabled) action(b).catch((err) => info(err.message));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#pages').open) {
      $('#pages').open = false;
      $('#pages summary').focus();
    }
  });
  navigation.listen(loadURL);
  try {
    const items = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem('ui.cooling.4.spec') ?? '[]');
    if (!Array.isArray(items) || items.length) list = restoreProject({ kind: projectKind, version: 5, items });
  } catch {
    storageProblem = 'Локальное хранилище недоступно или содержит повреждённый список. Для переноса сохраните проект в файл.';
  }
  arrangeCooling(host);
  $('#equipment').hidden = $('#workbench').hidden = $('#spec').hidden = false;
  render();
  spec(false);
  loadURL();
  // Сначала показываем фото. Расчёт, карточки и печать доступны также без WebGL.
  void import('./cooling-viewer')
    .then(({ coolingViewer }) => {
      showModel = coolingViewer(host);
      showModel?.(kind);
    })
    .catch((error) => console.warn('Недоступен просмотр в 3D', error));
}
