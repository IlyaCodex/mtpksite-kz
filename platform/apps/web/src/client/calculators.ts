import { localized } from './i18n';
import { calculate, CALCULATORS, formatNumber, type CalcId, type CalcValues } from '@mtpk/content-kit/calculators';
import { toolPanels } from './calculator-tools';
import { $, $$ } from './dom';
import { saveCalculation, showCard, transferCalculation } from './calculator-card';

/**
 * Калькуляторы расчёта (блок calculators, разметка — packages/ui/src/blocks/Calculators.tsx; поля и формулы —
 * content-kit/calculators.ts): вкладки с адресом в хеше, пересчёт при вводе, выбор модели из каталога
 * (подставляет её паспортные значения), ошибки полей, «Вернуть пример», сохранение расчёта в .txt, печать и
 * «Обсудить расчёт с инженером» — итог расчёта в поле задачи формы заявки. Подписи берутся из разметки: на .kz они
 * уже на языке страницы. Оформление — styles/calculators.css.
 */
interface Equipment {
  name: string;
  image?: string;
  group: string;
  url: string;
  values: Record<string, number>;
  specific?: Partial<Record<string, number>>;
  alloy?: string;
  selects?: Record<string, string>;
}
type State = 'example' | 'own' | 'model';

const lang = () => document.documentElement.lang === 'en' ? 'en' : 'ru';
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

function initPanel(panel: HTMLElement, equipment: Equipment[]) {
  const id = panel.dataset.calc as CalcId;
  const def = CALCULATORS[id];
  const form = $<HTMLFormElement>('.calc__form', panel)!;
  const model = $<HTMLSelectElement>('[data-calc-equipment]', panel);
  let displayed: Equipment | undefined;
  let state: State = 'example';

  const read = (): CalcValues => {
    const values: CalcValues = {};
    for (const s of $$<HTMLSelectElement>('select[name]', form)) values[s.name] = s.value;
    for (const i of $$<HTMLInputElement>('input[name]', form)) values[i.name] = i.value.trim() === '' ? Number.NaN : Number(i.value);
    return values;
  };
  const input = (key: string) => $<HTMLInputElement>(`input[name="${key}"]`, form);
  const select = (key: string) => $<HTMLSelectElement>(`select[name="${key}"]`, form);
  const chosen = () => (model && model.value !== '' ? equipment[Number(model.value)] : undefined);
  /** поля и выборы, которые ставит хоть одна модель: у другой модели их нет — значение примера, не прошлой модели */
  const provided = [
    ...new Set(equipment.flatMap((e) => [...Object.keys(e.values), ...Object.keys(e.selects ?? {}), ...(e.specific ? ['specific'] : [])])),
  ];

  function showState() {
    for (const el of $$('[data-state]', panel)) el.hidden = el.dataset.state !== state;
    const name = $('[data-state="model"]', panel);
    if (name) name.textContent = chosen()?.name ?? '';
    for (const el of $$('[data-notice]', panel)) el.hidden = el.dataset.notice !== state;
  }

  function render() {
    const values = read();
    // поля и единицы по выбору: режим энергии плавки, база программы дроби
    for (const f of $$('[data-when]', form)) {
      const [select, is] = (f.dataset.when ?? '').split(':');
      f.hidden = values[select!] !== is;
    }
    for (const u of $$('[data-unit-select]', form)) {
      for (const v of $$('[data-unit-when]', u)) v.hidden = v.dataset.unitWhen !== values[u.dataset.unitSelect!];
    }
    const result = calculate(id, values);
    for (const box of $$('[data-field]', form)) {
      const bad = !result.ok && Boolean(result.errors[box.dataset.field!]);
      box.classList.toggle('is-invalid', bad);
      $('.calc__error', box)!.hidden = !bad;
      $('input', box)?.setAttribute('aria-invalid', String(bad));
    }
    panel.classList.toggle('is-invalid', !result.ok);
    $('[data-calc-invalid]', panel)!.hidden = result.ok;
    for (const out of $$<HTMLOutputElement>('output[data-out]', panel)) {
      out.textContent = result.ok ? formatNumber(result.values[out.dataset.out!] ?? 0, Number(out.dataset.digits ?? 3), lang()) : '—';
    }
    const bars = $$('[data-bar]', panel);
    const peak = result.ok ? Math.max(0, ...bars.map((b) => result.values[b.dataset.bar!] ?? 0)) : 0;
    for (const b of bars) {
      const v = result.ok ? (result.values[b.dataset.bar!] ?? 0) : 0;
      $<HTMLElement>('i', b)!.style.width = `${peak ? Math.round((v / peak) * 100) : 0}%`;
    }
    // При ручном вводе показываем пример только при совпадении паспортных параметров.
    // Для дробемёта одного расхода недостаточно, поэтому по умолчанию предлагаем выбор из каталога.
    displayed =
      chosen() ??
      (result.ok
        ? equipment.find((item) => {
            if (id === 'hts') return item.values.rate === values.rate;
            if (id === 'melt')
              return (
                item.values.mass === values.mass &&
                item.values.power === values.power &&
                (item.alloy === values.alloy || !!item.specific?.[String(values.alloy)])
              );
            return Number(values.initial) > 0 && item.values.initial === values.initial;
          })
        : undefined);
    if (!displayed && state === 'example' && id === 'shot') displayed = equipment[0];
    const e = displayed;
    const specs = e && text($(`[data-calc-facts-src] [data-i="${equipment.indexOf(e)}"]`, panel));
    showCard(panel, e && { ...e, group: chosen() ? e.group : 'Пример из каталога · ' + e.group, specs: specs || '' });
    showState();
  }

  /** Модель из каталога: её паспортные значения в поля; удельный расход печи — для выбранного сплава. */
  function applyModel() {
    const e = chosen();
    if (!e) return;
    for (const key of provided) {
      const el = input(key);
      if (el) el.value = el.defaultValue;
      const s = select(key);
      if (s) s.value = [...s.options].find((o) => o.defaultSelected)?.value ?? s.options[0]!.value;
    }
    const has = (s: HTMLSelectElement | null, v: string | undefined): s is HTMLSelectElement =>
      Boolean(s && v && [...s.options].some((o) => o.value === v));
    for (const [key, v] of Object.entries(e.selects ?? {})) {
      const s = select(key);
      if (has(s, v)) s.value = v;
    }
    const alloy = select('alloy');
    if (has(alloy, e.alloy)) alloy.value = e.alloy!;
    for (const [key, v] of Object.entries(e.values)) {
      const el = input(key);
      if (el) el.value = String(v);
    }
    const specific = alloy && e.specific?.[alloy.value];
    if (specific) input('specific')!.value = String(specific);
    // расход по паспорту — значит, режим фактического удельного расхода
    const mode = select('mode');
    if (mode && (specific || e.values.specific !== undefined)) mode.value = 'measured';
  }

  form.addEventListener('input', (ev) => {
    if (ev.target === model) return;
    // сплав при выбранной модели: удельный расход — из её паспорта для этого сплава
    if ((ev.target as HTMLElement).matches('select[name="alloy"]')) {
      const v = chosen()?.specific?.[(ev.target as HTMLSelectElement).value];
      if (v) input('specific')!.value = String(v);
    }
    state = 'own';
    render();
  });
  model?.addEventListener('change', () => {
    applyModel();
    state = chosen() ? 'model' : 'own';
    render();
  });
  $('[data-calc-reset]', panel)?.addEventListener('click', () => {
    form.reset();
    applyModel();
    state = 'example';
    render();
  });

  /** Расчёт текстом: исходные данные и результат — подписи как на странице. */
  function summary(): string {
    const lines = [text($('.calc__tab.is-active') ?? null) || def.title, new Date().toLocaleDateString(lang())];
    const e = chosen();
    if (e && model) lines.push(`${text(model.labels?.[0] ?? null)}: ${e.name} — ${new URL(localized(e.url), location.origin).href}`);
    lines.push('', text($('.calc__form-head .calc__h2', panel)));
    for (const s of $$<HTMLSelectElement>('select[name]', form))
      lines.push(`${text(s.closest('label')?.querySelector('.calc__label') ?? null)}: ${text(s.selectedOptions[0] ?? null)}`);
    for (const box of $$('[data-field]', form)) {
      if (box.hidden) continue;
      const unit = $$('.calc__unit > span, .calc__unit', box).find((u) => !u.hidden && !u.querySelector('span'));
      lines.push(`${text($('label', box))}: ${$<HTMLInputElement>('input', box)!.value} ${text(unit ?? null)}`.trim());
    }
    lines.push('', text($('.calc__result-head .calc__h2', panel)));
    lines.push(`${text($('.calc__main-label', panel))}: ${text($('.calc__main', panel))}`, text($('.calc__note', panel)));
    for (const m of $$('.calc__metric', panel)) lines.push(`${text($('dt', m))}: ${text($('dd', m))}`);
    return lines.join('\n');
  }

  $('[data-calc-save]', panel)?.addEventListener('click', () => saveCalculation(def.hash, summary()));
  $('[data-calc-print]', panel)?.addEventListener('click', () => window.print());
  $('[data-card-quote]', panel)?.addEventListener('click', () => {
    if (displayed)
      transferCalculation(`Прошу рассчитать стоимость ${displayed.name}. ${new URL(localized(displayed.url), location.origin).href}\n\n${summary()}`);
  });
  $('[data-calc-contact]', panel)?.addEventListener('click', (ev) => {
    if (!document.getElementById('leadgen')) return;
    ev.preventDefault();
    transferCalculation(summary());
  });

  applyModel();
  render();
}

function initSection(section: HTMLElement) {
  const data = JSON.parse($('.calc__data', section)?.textContent || '{}') as { equipment?: Partial<Record<CalcId, Equipment[]>> };
  const tools = toolPanels(section);
  const tabs = $$<HTMLElement>('.calc__tabs > [role="tab"]', section);
  const panels = $$('.calc__panel[data-calc]', section);
  for (const p of panels) initPanel(p, data.equipment?.[p.dataset.calc as CalcId] ?? []);

  // Подбор по детали загружается только при первом открытии. Ссылку с параметрами
  // восстанавливаем после разбора разметки, в том числе при переходе внутри страницы.
  const metal = $('[data-metal]', section);
  let metalLoaded = false;
  function showMetal() {
    if (!metal || metalLoaded) return;
    metalLoaded = true;
    void import('./metal').then(({ initMetal }) => initMetal(metal));
  }
  const picker = $('#uh-picker', section);
  let induction: Promise<() => void> | undefined;
  // Горизонтальная лента на телефоне. Прокручиваем только навигацию, без скачка страницы.
  const revealTab = (tab: HTMLElement) => {
    const row = tab.parentElement!;
    if (row.scrollWidth <= row.clientWidth) return;
    const center = tab.getBoundingClientRect().left - row.getBoundingClientRect().left + tab.offsetWidth / 2;
    row.scrollLeft += center - row.clientWidth / 2;
  };
  if (tabs.length && tabs.some((tab) => tab.dataset.tool)) {
    const row = tabs[0].parentElement!;
    const observer = new ResizeObserver(() => {
      const current = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
      if (current) revealTab(current);
    });
    observer.observe(row);
  }
  const select = (tab: HTMLElement, focus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $(`#${t.getAttribute('aria-controls')}`, section)!.hidden = !on;
    }
    tools.show(tab);
    if (focus) tab.focus();
    revealTab(tab);
    if (tab.dataset.tab === 'metalla') showMetal();
    if (picker && tab.dataset.tab === 'induction') {
      induction ??= import('./induction').then(({ initInduction }) => initInduction(picker));
      void induction.then((restore) => {
        if (tab.getAttribute('aria-selected') === 'true') restore();
      });
    }
  };
  const activate = (tab: HTMLElement, focus = false) => {
    if (tab.getAttribute('aria-selected') === 'true') return;
    const hash = tools.address(tab);
    history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
    select(tab, focus);
  };
  for (const t of tabs) {
    t.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      activate(t);
    });
    // стрелки — соседняя вкладка, Home/End — первая и последняя
    t.addEventListener('keydown', (e) => {
      if (e.key === ' ' && t.matches('a')) {
        e.preventDefault();
        activate(t);
        return;
      }
      const i = tabs.indexOf(t);
      const moves: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      const to = moves[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const next = tabs[(to + tabs.length) % tabs.length]!;
      activate(next, true);
    });
  }
  function followHash() {
    const hash = location.hash.startsWith('#uh?') ? '#induction' : location.hash.startsWith('#calc=') ? '#metalla' : location.hash.split(':', 1)[0];
    const linked = tabs.find((t) => `#${t.dataset.tab}` === hash);
    if (linked) select(linked);
    else if (!location.hash && tabs[0]) select(tabs[0]);
  }
  window.addEventListener('hashchange', followHash);
  followHash();
  if (metal && !metal.hidden) showMetal();
  if (tabs[0]?.dataset.tab === 'induction' && tabs[0].classList.contains('is-active') && !induction) select(tabs[0]);
}

for (const section of $$('[data-calculators]')) initSection(section);
