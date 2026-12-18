/** Отдельная камера для телефона. При повороте не теряем позицию,
 * пока не готов кадр с другого ракурса. Вне поля камеры продолжаем фактуру
 * краёв текущего кадра. В обычных пропорциях нет ни холста, ни копирования. */
export function frameStory(dialog: HTMLDialogElement, movie: HTMLVideoElement) {
  let canvas: HTMLCanvasElement | undefined;
  let context: CanvasRenderingContext2D | null = null;
  let frame = -1;
  let view = innerWidth / innerHeight;
  let focus = 50;
  let scale = 1;
  const reset = () => {
    canvas?.remove();
    canvas = undefined;
    context = null;
    frame = -1;
    focus = 50;
    scale = 1;
    movie.style.removeProperty('scale');
    dialog.removeAttribute('data-extend');
    for (const name of ['focus', 'width', 'height', 'pan']) dialog.style.removeProperty('--story-' + name);
  };
  const resize = () => {
    view = dialog.clientWidth / Math.max(1, dialog.clientHeight);
    frame = -1;
  };
  const smooth = (f: number) => {
    const v = Math.max(0, Math.min(f, 1));
    return v * v * (3 - 2 * v);
  };
  function paint() {
    const width = movie.videoWidth;
    const height = movie.videoHeight;
    if (!width || !height || movie.readyState < 2 || !dialog.open) return;
    const t = movie.currentTime;
    const current = Math.floor(t * 24);
    if (frame === current) return;
    frame = current;
    const ratio = width / height;
    const vertical = ratio < 1;
    const crop = ratio / view;
    const end = smooth((t - 22.62) / 2.25);
    // Учитываем запас вокруг надписи в двух разных постановках камеры.
    const safe = vertical ? 1.29 : 1.075;
    const top = crop > safe && end > 0;
    const sides = 1 / crop > (vertical ? 1.6 : 1.88);
    if (!top && !sides && canvas) reset();
    // На более широких телефонах оставалось много места по сторонам знака.
    // Синхронизируем приближение с последними 3,4 с движения камеры в цехе.
    const room = vertical && !sides ? Math.max(0, Math.min(.11, 1.15 / Math.max(1, crop) - 1)) : 0;
    const zoom = 1 + room * smooth((t - 26.628) / 3.407);
    if (scale !== zoom) {
      scale = zoom;
      movie.style.scale = zoom === 1 ? '' : zoom.toFixed(5);
    }
    if (!top && !sides) {
      // На узком экране с горизонтальной дорожкой держим в центре
      // смеситель, движущуюся опоку, струю металла и чашу.
      let x = 50;
      if (!vertical && crop > 1.6) {
        if (t >= 5.5 && t < 8.5) x = 55 + 6 * smooth((t - 5.5) / 3);
        if (t >= 8.5 && t < 10) x = 44;
        if (t >= 10 && t < 12.5) x = 68 - 28 * smooth((t - 10) / 2.5);
        if (t >= 12.5 && t < 17.25) x = 54;
        if (t >= 19 && t < 21.75) x = 53;
        if (t >= 21.75) x = 63 + 28 * smooth((t - 21.75) / .87);
      }
      if (x !== focus) {
        focus = x;
        dialog.style.setProperty('--story-focus', x + '%');
      }
      return;
    }
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'foundry-story__spill';
      canvas.setAttribute('aria-hidden', 'true');
      context = canvas.getContext('2d', { alpha: false });
      movie.before(canvas);
    }
    if (!context) return;
    const edge = sides ? 'sides' : 'top';
    if (dialog.dataset.extend !== edge) {
      dialog.dataset.extend = edge;
      canvas.width = sides ? 100 : 280;
      canvas.height = sides ? 200 : 100;
    }
    const w = canvas.width;
    const h = canvas.height;
    if (sides) {
      const strip = Math.round(width * .14);
      context.drawImage(movie, 0, 0, strip, height, 0, 0, w / 2, h);
      context.drawImage(movie, width - strip, 0, strip, height, w / 2, 0, w / 2, h);
      dialog.style.setProperty('--story-height', vertical ? '144%' : '174%');
      dialog.style.removeProperty('--story-pan');
    } else {
      const strip = Math.round(height * .16);
      context.drawImage(movie, 0, 0, width, strip, 0, 0, w, h / 2);
      context.drawImage(movie, 0, height - strip, width, strip, 0, h / 2, w, h / 2);
      const size = crop + (safe - crop) * end;
      dialog.style.setProperty('--story-width', (100 * size).toFixed(3) + '%');
      const pan = !vertical && crop > 1.6 ? -41 * (size - 1) * (1 - end) : 0;
      dialog.style.setProperty('--story-pan', pan.toFixed(3) + '%');
    }
  }
  return { paint, resize, reset };
}

export function releaseVideo(video: HTMLVideoElement) {
  video.pause();
  video.removeAttribute('src');
  video.removeAttribute('poster');
  video.load();
}

/** После поворота держим старый ракурс до декодирования нового на той же
 * секунде. Лишний файл не запрашивается при обычной смене высоты адресной
 * строки. На медленной сети или при ошибке сохраняется исходный поток. */
export function turnCamera(
  current: () => HTMLVideoElement,
  source: () => string | undefined,
  swap: (video: HTMLVideoElement) => void,
) {
  let timer = 0;
  let pending: HTMLVideoElement | undefined;
  let life: AbortController | undefined;
  const cancel = () => {
    clearTimeout(timer);
    life?.abort();
    life = undefined;
    if (pending) {
      pending.remove();
      releaseVideo(pending);
    }
    pending = undefined;
  };
  const schedule = () => {
    cancel();
    const url = source();
    if (!url) return;
    timer = window.setTimeout(() => {
      if (source() !== url) return;
      const previous = current();
      const next = document.createElement('video');
      next.defaultMuted = next.muted = true;
      next.playsInline = true;
      next.tabIndex = -1;
      next.preload = 'auto';
      next.setAttribute('aria-label', previous.getAttribute('aria-label') ?? 'Литейный цех');
      pending = next;
      life = new AbortController();
      const options = { signal: life.signal };
      let seeks = 0;
      let soughtAt = -1;
      let priming = false;
      let primed = false;
      // В WebKit при повороте на паузе readyState уже бывает равен 4,
      // хотя декодер ещё не выводит изображение. Проверка нужна только
      // перед сменой ракурса. На каждом кадре чтения с видеокарты нет.
      const sample = document.createElement('canvas');
      sample.width = sample.height = 1;
      const ctx = sample.getContext('2d');
      const hasPicture = () => {
        if (!ctx) return true;
        try {
          ctx.clearRect(0, 0, 1, 1);
          ctx.drawImage(next, 0, 0, 1, 1);
          return ctx.getImageData(0, 0, 1, 1).data[3] > 0;
        } catch { return false; }
      };
      const align = () => {
        if (pending !== next || priming || next.seeking || next.readyState < 2) return;
        if (source() !== url || previous !== current() || Math.abs(next.duration - 30) > .1) return cancel();
        // На паузе оставляем именно выбранный кадр. При воспроизведении
        // учитываем время поиска по ключевому кадру в локальном буфере.
        // При необходимости запускаем декодер до перемотки. Даже у
        // финального кадра есть время на вывод первой текстуры.
        if (!primed && !hasPicture()) {
          priming = true;
          next.setAttribute('aria-hidden', 'true');
          next.setAttribute('data-priming', '');
          previous.after(next);
          // Подготавливаем изображение за прежним кадром. Ход фильма
          // по-прежнему задаёт видимая камера, в том числе на паузе.
          const waitForPicture = () => {
            if (pending !== next) return;
            if (!hasPicture()) {
              requestAnimationFrame(waitForPicture);
              return;
            }
            next.pause();
            priming = false;
            primed = true;
            align();
          };
          void next.play().then(() => requestAnimationFrame(waitForPicture))
            .catch(() => { if (pending === next) cancel(); });
          return;
        }
        const t = previous.currentTime;
        const drift = next.currentTime - t;
        // Некоторые декодеры при чтении текущей позиции округляют время
        // на 10–30 мс. На паузе принимаем ту же экспозицию при 24 кадрах/с.
        const sameFrame = Math.abs(drift) <= .005 || Math.floor(next.currentTime * 24) === Math.floor(t * 24);
        if (previous.paused ? !sameFrame : drift < -.008 || drift > .105) {
          if (++seeks > 5) return cancel();
          const lead = soughtAt < 0 ? .09 : Math.max(.03, Math.min(.25, t - soughtAt + .035));
          soughtAt = t;
          const seek = previous.paused ? (seeks === 1 ? t : Math.floor(t * 24) / 24 + .003) : t + lead;
          next.currentTime = Math.min(seek, 29.99);
          return;
        }
        if (next.readyState < (previous.paused ? 2 : 3)) return;
        if (!hasPicture()) return cancel();
        next.removeAttribute('aria-hidden');
        next.removeAttribute('data-priming');
        pending = undefined;
        cancel();
        swap(next);
      };
      for (const e of ['loadedmetadata', 'loadeddata', 'seeked', 'canplay']) {
        next.addEventListener(e, align, options);
      }
      next.addEventListener('error', cancel, options);
      timer = window.setTimeout(cancel, 5200);
      next.src = url;
    }, 230);
  };
  return { schedule, cancel };
}
