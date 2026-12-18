/** Жест с обложки. Подключается до загрузки кода самого фильма, только на главной. */
type Start = (pointer: boolean) => void;
export type StoryTrigger = ReturnType<typeof watchIntro>;

const controls = 'input,textarea,select,[contenteditable],[role="slider"],.nav-drawer,.megamenu,.search-panel,#cookie-consent,dialog';

export function watchIntro(root: HTMLElement) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const network = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
  const life = new AbortController();
  const passive = { passive: true, signal: life.signal };
  let bindings: AbortController | undefined;
  let finger: Touch | undefined;
  let drag = false;
  let play: Start | undefined;
  let early: { at: number; pointer: boolean } | undefined;
  const allowed = () => (!location.hash || location.hash === '#top') && !motion.matches && !network?.saveData;
  const free = () => !document.hidden && !document.body.classList.contains('nav-open') &&
    !document.querySelector('dialog[open], [aria-modal="true"]:not([hidden],[aria-hidden="true"])');
  const valid = (e: WheelEvent | TouchEvent | KeyboardEvent | PointerEvent) =>
    !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey &&
    !(e.target instanceof Element && e.target.closest(controls)) && free();
  const off = (keepCue = false) => {
    bindings?.abort();
    bindings = undefined;
    finger = undefined;
    drag = false;
    if (!keepCue) root.removeAttribute('data-scroll-intro');
  };
  const stop = (keepCue = false) => {
    life.abort();
    off(keepCue);
    early = undefined;
    play = undefined;
  };
  const begin = (e: Event, pointer: boolean) => {
    if (!play) {
      // При сбое загрузки модуля страница остаётся доступна для прокрутки.
      early = { at: performance.now(), pointer };
      return;
    }
    if (e.cancelable) e.preventDefault();
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
    play(pointer);
  };
  const wheel = (e: WheelEvent) => {
    if (e.deltaY > Math.abs(e.deltaX) && valid(e)) begin(e, true);
  };
  const touchStart = (e: TouchEvent) => {
    finger = e.touches.length === 1 && valid(e) ? e.touches[0] : undefined;
  };
  const touchMove = (e: TouchEvent) => {
    if (e.touches.length !== 1) finger = undefined;
    if (!finger || !valid(e)) return;
    const dy = finger.clientY - e.touches[0].clientY;
    if (dy >= 6 && dy > Math.abs(finger.clientX - e.touches[0].clientX)) begin(e, true);
  };
  const key = (e: KeyboardEvent) => {
    if (e.repeat || !valid(e)) return;
    if (e.key === 'PageDown' || e.key === 'ArrowDown' || e.key === ' ' && e.target === document.body) begin(e, false);
  };
  const refresh = (e?: Event) => {
    if (e?.type === 'scroll' && drag && window.scrollY > 6 && free()) {
      begin(e, true);
      if (life.signal.aborted) return;
    }
    const enabled = window.scrollY <= 6 && allowed();
    if (!!bindings === enabled || life.signal.aborted) return;
    if (!enabled) return off();
    // Вне первого экрана нет блокирующих обработчиков колёсика и касаний.
    bindings = new AbortController();
    const signal = bindings.signal;
    root.setAttribute('data-scroll-intro', '');
    window.addEventListener('wheel', wheel, { passive: false, signal });
    window.addEventListener('touchstart', touchStart, { passive: true, signal });
    window.addEventListener('touchmove', touchMove, { passive: false, signal });
    window.addEventListener('keydown', key, { signal });
    window.addEventListener('pointerdown', (event) => {
      drag = (event.clientX >= document.documentElement.clientWidth || event.button === 1) && valid(event);
    }, { passive: true, signal });
    window.addEventListener('pointerup', () => { drag = false; }, { passive: true, signal });
  };
  window.addEventListener('scroll', refresh, passive);
  window.addEventListener('hashchange', refresh, passive);
  window.addEventListener('pagehide', () => stop(), passive);
  document.addEventListener('click', () => { early = undefined; }, passive);
  motion.addEventListener('change', refresh, passive);
  network?.addEventListener?.('change', refresh, passive);
  refresh();

  return {
    stop,
    connect(start: Start) {
      if (life.signal.aborted) return;
      play = start;
      if (early && performance.now() - early.at < 1400 && window.scrollY < innerHeight && allowed() && free()) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        start(early.pointer);
      }
      early = undefined;
    },
  };
}
