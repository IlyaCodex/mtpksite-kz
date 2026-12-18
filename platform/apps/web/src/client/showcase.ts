/**
 * Главная, «Оборудование»: витрина. Подсветка и рамка карточки идут за курсором, карточка слегка
 * наклоняется к нему (стили — styles/home-premium.css: --mx/--my — где курсор, --rx/--ry — наклон).
 * Только для мыши; при настройке «меньше анимации» — подсветка без наклона.
 */
import { $, $$, reducedMotion } from './dom';

/** Наибольший наклон карточки, градусов. */
const TILT = 2.3;
const LAYOUT = 'ui_equipment_layout';

/** В исходной разметке видны все ссылки, без клиентского кода фильтр не показывается. */
function initCatalog(grid: HTMLElement) {
  const tools = grid.parentElement?.querySelector<HTMLElement>('[data-equipment-tools]');
  if (!tools || !tools.hidden) return;
  const cards = $$<HTMLAnchorElement>('.equip-card', grid);
  const groups = $$<HTMLButtonElement>('[data-equipment-filter]', tools);
  const modes = $$<HTMLButtonElement>('[data-equipment-layout]', tools);
  const select = $<HTMLSelectElement>('[data-equipment-select]', tools);
  const status = $('.equip-tools__status', tools);
  if (!cards.length || !select || !status) return;

  let filter = 'all';
  let rows = false;
  let visible = cards;
  let tail: HTMLElement | undefined;
  // Если в последней строке одна карточка, отдаём ей всю строку.
  const alignLast = () => {
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const last = columns > 1 && visible.length % columns === 1 ? visible[visible.length - 1] : undefined;
    if (tail === last) return;
    tail?.removeAttribute('data-single');
    tail = last;
    tail?.setAttribute('data-single', '');
  };
  try { rows = sessionStorage.getItem(LAYOUT) === 'rows'; } catch { /* Выбор действует до ухода со страницы. */ }
  const fades = new WeakMap<HTMLElement, Animation>();
  const render = (announce = true) => {
    visible = cards.filter((item) => filter === 'all' || item.dataset.equipmentGroup === filter);
    grid.dataset.layout = rows ? 'rows' : 'grid';
    grid.dataset.count = String(visible.length);
    grid.toggleAttribute('data-filtered', filter !== 'all');
    for (const button of groups) button.setAttribute('aria-pressed', String(button.dataset.equipmentFilter === filter));
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.equipmentLayout === grid.dataset.layout));
    select.value = filter;
    for (const card of cards) {
      fades.get(card)?.cancel();
      card.hidden = !visible.includes(card);
    }
    alignLast();
    if (!announce) return;
    status.textContent = 'Показано категорий ' + visible.length + ' из ' + cards.length;
    const animate = !reducedMotion() && typeof grid.animate === 'function';
    for (const [i, card] of visible.entries()) {
      card.classList.add('is-in');
      if (animate && i < 8) {
        fades.set(card, card.animate([
          { opacity: .48, translate: '0 8px' }, { opacity: 1, translate: '0 0' },
        ], { duration: 265, delay: 28 * i, easing: 'cubic-bezier(.2,.72,.2,1)', fill: 'backwards' }));
      }
    }
  };
  const activate = (next: string) => {
    if (filter === next) return;
    filter = next;
    render();
  };
  for (const button of groups) button.addEventListener('click', () => activate(button.dataset.equipmentFilter!));
  select.addEventListener('change', () => activate(select.value));
  for (const button of modes) {
    button.addEventListener('click', () => {
      if (button.dataset.equipmentLayout === grid.dataset.layout) return;
      rows = button.dataset.equipmentLayout === 'rows';
      render();
      try { sessionStorage.setItem(LAYOUT, grid.dataset.layout!); } catch { /* Закрытое хранилище. */ }
    });
  }
  render(false);
  tools.hidden = false;
  if ('ResizeObserver' in window) new ResizeObserver(alignLast).observe(grid);
}

/** Диапазон в ленте проектов или склада. Читаем размеры уже существующей ленты,
 * чтобы свайп, стрелки, Tab и смена вкладки склада показывали одно положение. */
function initRange(root: HTMLElement) {
  const arrows = $('.works__arrows, .stock-show__arrows', root);
  const tracks = $$('.works__track, .stock-show__track', root);
  if (!arrows || !tracks.length || $('.showcase-range', arrows)) return;
  const counter = document.createElement('span');
  counter.className = 'showcase-range';
  counter.setAttribute('role', 'status');
  counter.setAttribute('aria-atomic', 'true');
  counter.hidden = true;
  arrows.prepend(counter);
  let frame = 0;
  const update = () => {
    frame = 0;
    const track = tracks.find((item) => item.clientWidth > 0);
    if (!track || track.scrollWidth - track.clientWidth <= 2 || !track.children.length) {
      counter.hidden = true;
      return;
    }
    const count = track.children.length;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = track.children[0].getBoundingClientRect().width + gap;
    if (!step) return;
    const visible = Math.max(1, Math.round((track.clientWidth + gap) / step));
    const first = Math.max(0, Math.min(count - visible, Math.round(track.scrollLeft / step)));
    const end = Math.min(count, first + visible);
    const number = visible === 1 ? String(first + 1) : (first + 1) + '–' + end;
    const next = number + ' из ' + count;
    if (counter.textContent !== next) {
      counter.textContent = next;
      counter.style.setProperty('--range-width', (100 * visible / count).toFixed(3) + '%');
      counter.style.setProperty('--range-offset', (100 * first / visible).toFixed(3) + '%');
    }
    counter.hidden = false;
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(queue) : undefined;
  for (const track of tracks) {
    track.addEventListener('scroll', queue, { passive: true });
    observer?.observe(track);
  }
  if (!observer) {
    root.addEventListener('click', queue);
    root.addEventListener('keydown', queue);
    window.addEventListener('resize', queue, { passive: true });
  }
  update();
}

export function initShowcase(): void {
  for (const grid of $$('main > .equip .equip__grid')) initCatalog(grid);
  for (const row of $$('main > .hero--motion ~ :is(.stock-show,.works)')) initRange(row);
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
  for (const card of $$('main > .equip .equip-card')) {
    let frame = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      const r = card.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (x - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (y - r.top) / r.height));
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      if (reducedMotion()) return;
      card.style.setProperty('--rx', `${((0.5 - py) * 2 * TILT).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${((px - 0.5) * 2 * TILT).toFixed(2)}deg`);
    };
    card.addEventListener('pointermove', (e) => {
      if (card.parentElement?.dataset.layout === 'rows') return;
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    });
    card.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      frame = 0;
      card.style.removeProperty('--rx');
      card.style.removeProperty('--ry');
    });
  }
}
