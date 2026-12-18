import { $ } from './dom';

/** Бесшумный общий план за заголовком и выход из него в историю цеха. */
export function initHall(hero: HTMLElement, root: HTMLElement, motion: MediaQueryList) {
  const scene = $('.hero-hall__scene', hero);
  const loop = $<HTMLVideoElement>('[data-hall-loop]', hero);
  const hall = $('.hero-hall', hero);
  if (!scene || !loop || !hall) return;
  const net = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean; effectiveType?: string } }).connection;
  const inView = () => {
    const r = scene.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  };
  let visible = inView() && (!location.hash || location.hash === '#top');
  let disabled = false;
  let stopped = false;
  let transition = false;
  let still: HTMLCanvasElement | undefined;
  let resumeAt = 0;
  let resizeTimer = 0;
  let flight: Animation | undefined;
  let fallback = false;
  const source = () => {
    const { hallLoop, hallSmall } = loop.dataset;
    if (!fallback && hallSmall && innerWidth <= 900 && innerHeight >= 501) {
      const { width, height } = scene.getBoundingClientRect();
      if (width < height) return hallSmall;
    }
    return hallLoop;
  };
  const limited = () => net?.saveData || net?.effectiveType?.includes('2g');
  const complete = () => {
    const ranges = loop.buffered;
    return ranges.length === 1 && ranges.start(0) < .05 && ranges.end(0) >= loop.duration - .05;
  };
  const sync = () => {
    if (disabled || motion.matches || limited() ||
        !root.hasAttribute('data-story-cover') || !visible || document.hidden || transition || stopped) {
      loop.pause();
      return;
    }
    const src = source();
    if (!src) return;
    if (loop.getAttribute('src') !== src) {
      const position = loop.currentTime || resumeAt;
      resumeAt = 0;
      scene.removeAttribute('data-live');
      loop.muted = true;
      loop.src = src;
      // У обоих размеров одинаковый монтаж. При смене ширины сохраняем
      // положение карусели и смесителя, даже если ориентация не поменялась.
      if (position > 0) loop.currentTime = position;
    }
    void loop.play().catch((err: DOMException) => {
      if (err.name !== 'NotAllowedError' || disabled) return;
      stopped = true;
    });
  };
  const stopLoop = () => {
    loop.pause();
    loop.removeAttribute('src');
    loop.load();
    scene.removeAttribute('data-live');
  };
  // На паузе браузер может продолжать загрузку скрытой панорамы.
  // Не отнимаем полосу у фильма. Полностью загруженную петлю сохраняем.
  const releasePending = () => {
    if (!loop.hasAttribute('src')) return;
    loop.pause();
    if (complete()) return;
    resumeAt = loop.currentTime;
    stopLoop();
  };
  const disable = () => {
    disabled = true;
    stopLoop();
    observer?.disconnect();
  };
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!transition) sync();
  }) : undefined;
  observer?.observe(scene);
  // Пауза без панели на панораме. Ссылки, текст, форма и ручной просмотр
  // работают независимо, выбор посетителя сохраняется при возврате из запасного режима просмотра.
  const toggle = () => {
    if (disabled || transition || !visible || !root.hasAttribute('data-story-cover')) return;
    stopped = !loop.paused;
    sync();
  };
  hall.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || event.target.closest('button,a,form,.motion-hero__copy,dialog') ||
        document.getSelection()?.type === 'Range') return;
    toggle();
  });
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyK' || event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        document.querySelector('dialog[open]') || !(event.target instanceof Element) ||
        event.target.closest('input,textarea,select,[contenteditable]')) return;
    if (event.target === document.body || hall.contains(event.target)) toggle();
  });
  loop.addEventListener('playing', () => {
    if (disabled || stopped || document.hidden || motion.matches || net?.saveData || !visible) return loop.pause();
    scene.setAttribute('data-live', '');
  });
  loop.addEventListener('error', () => {
    if (!loop.error || !loop.hasAttribute('src')) return;
    if (loop.getAttribute('src') !== loop.dataset.hallLoop && !fallback) {
      fallback = true;
      stopLoop();
      sync();
    } else disable();
  });
  motion.addEventListener('change', () => {
    if (motion.matches) stopLoop();
    else sync();
  });
  window.addEventListener('pagehide', () => {
    clearTimeout(resizeTimer);
    loop.pause();
  });
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  net?.addEventListener?.('change', () => {
    if (limited()) stopLoop();
    else sync();
  });
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    if (disabled || transition || !visible) return;
    resizeTimer = window.setTimeout(() => {
      if (!transition && loop.getAttribute('src') !== source()) sync();
    }, 180);
  });
  sync();
  return {
    disable,
    enable() {
      disabled = false;
      visible = inView();
      observer?.observe(scene);
      sync();
    },
    enter() {
      if (disabled) return false;
      transition = true;
      // Прекращаем загрузку панорамы до запроса фильма. Для плавного
      // перехода сохраняем только один кадр ещё не загруженного до конца видео.
      if (scene.hasAttribute('data-live') && !complete() && loop.readyState >= 2 && loop.videoWidth) {
        still = document.createElement('canvas');
        still.width = loop.videoWidth;
        still.height = loop.videoHeight;
        const ctx = still.getContext('2d', { alpha: false });
        if (ctx) {
          try {
            ctx.drawImage(loop, 0, 0);
            loop.after(still);
          } catch { /* При потере кадра во время поворота остаётся обложка. */ }
        }
      }
      releasePending();
      if (motion.matches || !scene.animate) return false;
      const r = scene.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight) return false;
      // Плавный наезд до краёв окна. Слой цеха остаётся на прежнем месте в DOM,
      // меняется только его отображение. У механизмов сохраняются пропорции.
      const scale = Math.max(innerHeight / r.height, innerWidth / r.width, 1) * 1.022;
      const dx = (innerWidth - r.width) / 2 - r.left;
      const dy = (innerHeight - r.height) / 2 - r.top;
      hero.setAttribute('data-on-air', '');
      flight = scene.animate([
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + scale + ')' },
      ], { duration: 620, easing: 'cubic-bezier(.42,0,.12,1)', fill: 'forwards' });
      return true;
    },
    exit() {
      still?.remove();
      still = undefined;
      flight?.cancel();
      hero.removeAttribute('data-on-air');
      transition = false;
      requestAnimationFrame(() => {
        visible = inView();
        sync();
      });
    },
  };
}
