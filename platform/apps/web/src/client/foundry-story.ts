import { $, $$ } from './dom';
import { watchIntro, type StoryTrigger } from './foundry-intro';
import { initHall } from './foundry-hall';
import { frameStory, releaseVideo, turnCamera } from './foundry-camera';
import { storyWindow } from './foundry-view';

function toCatalog(hero: HTMLElement, focus: boolean) {
  // На .kz между обложкой и каталогом остаётся обращение директора.
  const next = hero.parentElement?.querySelector<HTMLElement>('.greet') ?? $('#catalog');
  if (!next) return;
  const shell = $('.header-shell');
  const offset = shell ? shell.offsetHeight - ($('.header-top', shell)?.offsetHeight ?? 0) : 0;
  const top = window.scrollY + next.getBoundingClientRect().top - offset;
  window.scrollTo({ top, behavior: 'instant' });
  if (!focus) return;
  const target = $('h2', next) ?? next;
  if (!target.hasAttribute('tabindex')) {
    target.tabIndex = -1;
    target.setAttribute('data-story-arrival', '');
    target.addEventListener('blur', () => {
      target.removeAttribute('tabindex');
      target.removeAttribute('data-story-arrival');
    }, { once: true });
  }
  target.focus({ preventScroll: true });
}

/** Первый жест на обложке при каждом открытии главной. После показа или
 * пропуска прокрутка остаётся свободной до следующей загрузки страницы.
 * При переходе по якорю, работе с меню и просмотре схемы никаких перехватов. */
export function initStory(root: HTMLElement, intro: StoryTrigger) {
  const hero = root.closest<HTMLElement>('.hero--home');
  const modal = $<HTMLDialogElement>('#foundry-story');
  const start = $<HTMLButtonElement>('[data-open-story]', root);
  const controls = $('.foundry-film__ui', root);
  const chapters = $$<HTMLButtonElement>('[data-start]', root);
  if (!hero || !modal || !start || !controls || !chapters.length) return intro.stop();
  let movie = $<HTMLVideoElement>('video', modal)!;
  let framing = frameStory(modal, movie);
  const skip = $<HTMLButtonElement>('[data-skip-story]', modal)!;
  const layer = storyWindow(modal, skip);
  const stage = $('[data-story-stage]', modal)!;
  const status = $('.foundry-story__status', modal)!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string; downlink?: number } }).connection;
  // При повороте на медленной сети сохраняем уже загруженный ракурс.
  const slow = () => !!net?.saveData || /[23]g/.test(net?.effectiveType ?? '') ||
    !!net?.downlink && net.downlink < 4;
  let resume = false;
  let isClosing = false;
  let started = false;
  let frame: number | undefined;
  let wait = 0;
  let enter = 0;
  let serial = 0;
  let segment = -1;
  let watched = false;
  let trigger = intro;
  const disarm = () => trigger.stop();
  const hall = initHall(hero, root, reduce);
  const back = $<HTMLButtonElement>('[data-hall-back]', root);
  root.setAttribute('data-story-cover', '');
  controls.hidden = false;
  // Если медиа недоступно, показываем отдельные иллюстрации. Не загружаем
  // другие ролики или скрипты при потере связи и не возвращаем панели плеера.
  const cover = $<HTMLImageElement>('[data-still-image]', root);
  const notice = $('.foundry-film__notice', root);
  const poster = $<HTMLImageElement>('.foundry-film__cover', hero);
  let gallery: AbortController | undefined;
  const selectStages = () => {
    if (!cover || !root.hasAttribute('data-story-cover')) return;
    disarm();
    hall?.disable();
    root.removeAttribute('data-story-cover');
    root.setAttribute('data-stills', '');
    if (back) back.hidden = false;
    gallery = new AbortController();
    const options = { signal: gallery.signal };
    cover.addEventListener('error', () => {
      if (poster && cover.src !== poster.currentSrc && poster.currentSrc) {
        cover.src = poster.currentSrc;
        cover.alt = poster.alt;
      }
    }, options);
    chapters.forEach((button) => {
      button.addEventListener('click', () => {
        for (const item of chapters) {
          if (item === button) item.setAttribute('aria-current', 'step');
          else item.removeAttribute('aria-current');
        }
        cover.alt = button.dataset.detail ?? '';
        cover.src = button.dataset.still!;
        if (notice) notice.textContent = button.dataset.stageTitle ?? '';
      }, options);
    });
  };
  back?.addEventListener('click', () => {
    gallery?.abort();
    if (notice) notice.textContent = '';
    if (cover) {
      cover.removeAttribute('src');
      cover.alt = '';
    }
    root.setAttribute('data-story-cover', '');
    root.removeAttribute('data-stills');
    back.hidden = true;
    hall?.enable();
    start.focus({ preventScroll: true });
  });
  const chapterAt = (t: number) => {
    let i = chapters.length - 1;
    while (i && Number(chapters[i].dataset.start) > t) i--;
    return i;
  };
  const stopPaint = () => {
    if (frame === undefined) return;
    if (movie.cancelVideoFrameCallback) movie.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    frame = undefined;
  };
  const paint = () => {
    frame = undefined;
    if (!modal.open || isClosing) return;
    framing.paint();
    const i = chapterAt(movie.currentTime);
    if (segment !== i) {
      segment = i;
      stage.textContent = chapters[i].dataset.stageTitle ?? chapters[i].textContent;
      modal.toggleAttribute('data-final', i === chapters.length - 1);
    }
    // Одна отрисовка на кадр фильма, в том числе на экранах 90 и 120 Гц.
    if (!movie.paused && !movie.ended) {
      frame = movie.requestVideoFrameCallback?.(paint) ?? requestAnimationFrame(paint);
    }
  };
  const finish = (proceed = true, immediate = false) => {
    if (!modal.open || isClosing) return;
    isClosing = true;
    rotation.cancel();
    serial++;
    resume = false;
    clearTimeout(wait);
    clearTimeout(enter);
    hall?.exit();
    disarm();
    stopPaint();
    const complete = movie.ended;
    movie.pause();
    // Переход открывает сразу каталог. Обложка не мелькает между последним кадром
    // и карточками, а после снятия блокировки уточняется отступ под шапкой.
    if (proceed) toCatalog(hero, false);
    const fade = complete ? 390 : 170;
    modal.style.setProperty('--exit-time', fade + 'ms');
    modal.setAttribute('data-leaving', '');
    const close = () => {
      layer.close();
      framing.reset();
      modal.removeAttribute('data-entering');
      modal.removeAttribute('data-leaving');
      releaseVideo(movie);
      isClosing = false;
      if (proceed) toCatalog(hero, true);
    };
    if (immediate || reduce.matches) close();
    else window.setTimeout(close, fade);
  };
  const attempt = () => {
    const id = serial;
    void movie.play().catch((err: DOMException) => {
      if (!modal.open || id !== serial || err.name === 'AbortError') return;
      clearTimeout(wait);
      modal.removeAttribute('data-entering');
      status.textContent = 'Нажмите на видео для запуска';
    });
  };
  let portraitFailed = false;
  const rotation = turnCamera(() => movie, () => {
    if (!started || !modal.open || isClosing || document.hidden || movie.error ||
        !movie.muted || movie.ended || !movie.paused && movie.currentTime > 29.4 ||
        slow() || !movie.videoHeight) return;
    const view = modal.clientWidth / Math.max(1, modal.clientHeight);
    const tall = movie.videoWidth < movie.videoHeight;
    if (tall && view > .95) return root.dataset.film;
    if (!tall && view < .85 && !portraitFailed) return root.dataset.portrait;
  }, (next) => {
    const old = movie;
    const playing = !old.paused;
    serial++;
    stopPaint();
    framing.reset();
    old.replaceWith(next);
    movie = next;
    framing = frameStory(modal, movie);
    modal.toggleAttribute('data-vertical', movie.videoWidth < movie.videoHeight);
    framing.resize();
    releaseVideo(old);
    paint();
    if (playing) attempt();
  });
  // Даём браузеру накопить небольшой запас уже во время раскрытия цеха.
  // Мобильный браузер может игнорировать preload до play(), поэтому ожидание
  // ограничено и не зависит от появления событий canplaythrough.
  const startBuffered = (deadline: number) => {
    if (!modal.open || isClosing || started) return;
    if (document.hidden) {
      resume = true;
      return;
    }
    const ranges = movie.buffered;
    const ready = ranges.length > 0 && ranges.start(0) < .05 && ranges.end(0) >= .75;
    if (ready || movie.networkState === movie.NETWORK_IDLE || performance.now() >= deadline) attempt();
    else enter = window.setTimeout(() => startBuffered(deadline), 65);
  };
  function launch(fromPointer = false) {
    if (!modal || !start || modal.open || isClosing) return;
    const vertical = window.innerWidth / window.innerHeight < .89 && !!root.dataset.portrait;
    const src = vertical ? root.dataset.portrait : root.dataset.film;
    if (!src) return;
    watched = true;
    // Убираем перехват прокрутки сразу. Стрелка уходит вместе с текстом
    // обложки, надпись повторного показа появится уже после фильма.
    trigger.stop(true);
    serial++;
    started = false;
    portraitFailed = false;
    segment = -1;
    movie.muted = true;
    modal.toggleAttribute('data-vertical', vertical);
    modal.toggleAttribute('data-pointer-scroll', fromPointer);
    modal.removeAttribute('data-final');
    modal.removeAttribute('data-ready');
    const expand = hall?.enter() ?? false;
    modal.toggleAttribute('data-entering', expand);
    status.textContent = '';
    layer.open();
    framing.resize();
    skip.focus({ preventScroll: true });
    movie.poster = src.slice(0, src.lastIndexOf('/')) + (vertical ? '/entry-tall.webp' : '/entry.webp');
    movie.preload = 'auto';
    movie.src = src;
    paint();
    wait = window.setTimeout(() => {
      if (!started && modal.open) status.textContent = 'Загружаем ролик…';
    }, 1350);
    if (!expand) attempt();
    else {
      const deadline = performance.now() + 1100;
      enter = window.setTimeout(() => startBuffered(deadline), 480);
    }
  }
  window.addEventListener('resize', () => {
    if (!modal.open || isClosing) return;
    framing.resize();
    framing.paint();
    rotation.schedule();
  });
  // Смена ракурса заменяет элемент video. Слушаем события на неизменном
  // контейнере в фазе захвата, не дублируя обработчики.
  const listen = (event: keyof HTMLMediaElementEventMap, run: () => void) => {
    modal.addEventListener(event, (e) => { if (e.target === movie) run(); }, true);
  };
  listen('seeked', () => framing.paint());
  listen('waiting', () => {
    stopPaint();
    if (!started || isClosing || !modal.open || movie.seeking) return;
    clearTimeout(wait);
    wait = window.setTimeout(() => {
      if (modal.open && !isClosing && !movie.paused && movie.readyState < 3) {
        status.textContent = 'Загружаем ролик…';
      }
    }, 850);
  });
  listen('playing', () => {
    if (document.hidden || isClosing || !modal.open) return movie.pause();
    const first = !started;
    started = true;
    if (first) rotation.schedule();
    clearTimeout(wait);
    status.textContent = '';
    // Убираем исходную панораму только когда готов первый кадр с площадкой.
    modal.removeAttribute('data-entering');
    modal.setAttribute('data-ready', '');
    if (frame === undefined) paint();
  });
  listen('pause', () => {
    stopPaint();
    if (started) {
      clearTimeout(wait);
      status.textContent = '';
    }
  });
  listen('ended', () => finish());
  const jump = (t: number) => {
    if (!started || !modal.open || isClosing) return;
    // Последний кадр остаётся доступен в паузе.
    movie.currentTime = Math.max(0, Math.min(30 - 1 / 48, t));
    stopPaint();
    paint();
  };
  listen('error', () => {
    if (!modal.open || isClosing || !movie.hasAttribute('src') || !movie.error) return;
    // Только при ошибке вертикального файла используем горизонтальную
    // камеру с кадрированием. Обычная буферизация не меняет источник.
    if (movie.getAttribute('src') === root.dataset.portrait && root.dataset.film && !portraitFailed) {
      portraitFailed = true;
      rotation.cancel();
      clearTimeout(enter);
      const position = movie.currentTime;
      const restart = !started || !movie.paused;
      serial++;
      stopPaint();
      framing.reset();
      modal.removeAttribute('data-vertical');
      movie.src = root.dataset.film;
      if (position > 0) movie.currentTime = position;
      if (restart && !document.hidden) attempt();
      else if (restart) resume = true;
      return;
    }
    // При сетевой ошибке сразу возвращаем исходную страницу со статичными кадрами.
    selectStages();
    finish(false, true);
    chapters[0].click();
    if (notice) notice.textContent = 'Видео недоступно. Выберите этап внизу.';
    if (window.scrollY < hero.offsetHeight) chapters[0].focus({ preventScroll: true });
  });
  const toggle = () => {
    if (!modal.open || isClosing || modal.hasAttribute('data-entering')) return;
    resume = false;
    if (movie.paused) attempt();
    else movie.pause();
  };
  modal.addEventListener('click', (event) => {
    if (event.target === modal || event.target === movie || event.target === status) toggle();
  });
  skip.addEventListener('click', () => finish());
  modal.addEventListener('cancel', (e) => { e.preventDefault(); finish(); });
  modal.addEventListener('pointerdown', () => modal.setAttribute('data-pointer-scroll', ''));
  modal.addEventListener('keydown', (e) => {
    modal.removeAttribute('data-pointer-scroll');
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      jump(movie.currentTime + (e.shiftKey ? 5 : 1) * (e.code === 'ArrowRight' ? 1 : -1));
    } else if (e.code === 'KeyM' && !e.repeat) {
      movie.muted = !movie.muted;
    } else if (e.code === 'KeyK' || e.code === 'Space' && e.target === modal) {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!modal.open || isClosing) return;
    if (document.hidden) {
      rotation.cancel();
      resume = !movie.paused;
      movie.pause();
    } else if (resume) {
      resume = false;
      attempt();
    }
  });
  window.addEventListener('pagehide', () => finish(false, true));
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || watched || !root.hasAttribute('data-story-cover')) return;
    disarm();
    trigger = watchIntro(root);
    trigger.connect(launch);
  });
  if (!root.dataset.film || !movie.canPlayType('video/mp4')) {
    disarm();
    const action = $('[data-story-action]', start);
    if (action) action.textContent = 'Смотреть кадры';
    $('time', start)?.setAttribute('hidden', '');
    start.removeAttribute('aria-haspopup');
    start.removeAttribute('aria-controls');
    start.addEventListener('click', () => {
      selectStages();
      chapters[0].click();
      chapters[0].focus({ preventScroll: true });
    });
    return;
  }
  start.addEventListener('click', (e) => launch(e.detail > 0));
  intro.connect(launch);
}
