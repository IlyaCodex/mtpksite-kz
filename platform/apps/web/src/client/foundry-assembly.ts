/**
 * Изометрия из /img/home/turnkey-scheme.svg. У всех узлов одна проекция,
 * высота задаётся в координатах исходного рисунка. При недоступном JS
 * в разметке остаётся готовая схема с теми же габаритами и цветами.
 */
const projection = Math.tan(Math.PI / 6);
const svgNS = 'http://www.w3.org/2000/svg';
const edge = 'var(--is-edge)';
const top = 'var(--is-top)';
const green = 'var(--is-green)';
const grid = 'var(--is-grid)';
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const round = (n: number) => Math.round(n * 100) / 100;

function add<K extends keyof SVGElementTagNameMap>(parent: SVGElement, tag: K, props: Record<string, string | number> = {}) {
  const el = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, String(v));
  parent.appendChild(el);
  return el;
}
function path(parent: SVGElement, d: string, stroke = edge, width = 1.1, fill = 'none') {
  return add(parent, 'path', { d, stroke, fill, 'stroke-width': width });
}
function oval(parent: SVGElement, cx: number, cy: number, rx: number, ry: number, fill: string, stroke = 'none', weight = 1.1) {
  return add(parent, 'ellipse', { cx, cy, rx, ry, fill, stroke, 'stroke-width': weight });
}
// Передний левый нижний угол, проекции двух сторон на ось X и высота.
function block(parent: SVGElement, x: number, y: number, w: number, d: number, h: number, painted = false) {
  const left = w + ',' + round(w * projection);
  const right = d + ',' + round(-d * projection);
  const front = 'M' + x + ',' + y;
  const corner = 'M' + round(x + w) + ',' + round(y + w * projection);
  const line = painted ? green : edge;
  const coat = 'var(--is-steel)';
  path(parent, front + 'l' + left + 'v-' + h + 'l-' + w + ' ' + round(-w * projection) + 'Z',
    line, 1.1, painted ? coat : 'var(--is-face)');
  path(parent, corner + 'l' + right + 'v-' + h + 'l-' + d + ' ' + round(d * projection) + 'Z',
    line, 1.1, painted ? coat : 'var(--is-side)');
  path(parent, 'M' + x + ' ' + round(y - h) + 'l' + left + ' ' + right + ' -' + w + ' ' + round(-w * projection) + 'Z',
    line, 1.1, painted ? coat : top);
}

function workshop() {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 453 375');
  svg.setAttribute('width', '453');
  svg.setAttribute('height', '375');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'foundry__art foundry-assembly');
  const defs = add(svg, 'defs');
  const fire = add(defs, 'radialGradient', { id: 'ui-workshop-heat', cx: '.49', cy: '.42', r: '.62' });
  for (const [offset, color] of [['0', '#ffe984'], ['.62', '#ffb733'], ['1', '#f08914']]) {
    add(fire, 'stop', { offset, 'stop-color': color });
  }
  const heat = 'url(#ui-workshop-heat)';
  const steps: ((progress: number) => void)[] = [];
  // Каждая деталь движется на своём отрезке пути. При обратной прокрутке
  // используется тот же путь, без повторного запуска таймеров.
  const track = (first: number, last: number, change: (local: number) => void) => {
    let previous = -1;
    steps.push((progress) => {
      const t = clamp((progress - first) / (last - first));
      if (t === previous) return;
      previous = t;
      change(t * t * (3 - 2 * t));
    });
  };
  function mount(name: string, begin: number, end: number, dx: number, dy: number, parent: SVGElement = svg) {
    const g = add(parent, 'g', { 'data-part-name': name });
    track(begin, end, (t) => {
      g.setAttribute('opacity', String(round(Math.min(t * 2.8, 1))));
      g.setAttribute('transform', 'translate(' + round(dx * (1 - t)) + ' ' + round(dy * (1 - t)) + ')');
    });
    return g;
  }
  function draw(s: SVGPathElement, from: number, to: number) {
    s.setAttribute('pathLength', '100');
    s.setAttribute('stroke-dasharray', '100 101');
    track(from, to, (t) => {
      s.setAttribute('stroke-dashoffset', String(round(100 * (1 - t))));
      s.setAttribute('visibility', t === 0 ? 'hidden' : 'visible');
    });
  }

  const bounds = add(svg, 'g', { 'stroke-dasharray': '3 5' });
  path(bounds, 'M161.5 115.4 438.6 275.4 291.1 360.5 14 200.6Z', grid, 1);
  const upper = mount('volume', .02, .28, 0, 101.4, bounds);
  path(upper, 'M161.5 14 438.6 173.9 291.1 259.1 14 99.1Z', grid, 1);
  for (const [x, y] of [[161.5, 115.4], [438.6, 275.4], [291.1, 360.5], [14, 200.6]]) {
    const post = add(bounds, 'line', { x1: x, y1: y, x2: x, stroke: grid });
    track(.02, .28, (t) => post.setAttribute('y2', String(round(y - 101.4 * t))));
  }
  const foot = mount('foundation', 0, .17, 0, 22);
  block(foot, 52.8, 207.5, 238.3, 108.7, 6.9);
  for (let i = 1; i <= 7; i++) {
    const x = 52.8 + i * 238.3 / 8;
    draw(path(foot, 'M' + x + ' ' + (200.6 + (x - 52.8) * projection) + 'l108.7 -62.76', grid, .8), .06 + .01 * i, .21 + .01 * i);
  }
  for (let i = 1; i <= 3; i++) {
    const x = 52.8 + i * 108.7 / 4;
    draw(path(foot, 'M' + x + ' ' + (200.6 - (x - 52.8) * projection) + 'l238.3 137.58', grid, .8), .06 + .02 * i, .27);
  }

  // Дальняя опора за печью. Балки опускаются на уже стоящие колонны.
  block(mount('post-back', .46, .63, 0, -46), 151.1, 155.9, 5.9, 6, 96.4, true);
  block(mount('post-front', .505, .685, 0, -55), 82.6, 195.4, 5.9, 6, 96.4, true);
  block(mount('bridge', .61, .75, 0, -38), 79.6, 99.1, 8.9, 77.5, 6.9, true);

  block(mount('base', .09, .245, -32, -18.5), 107.9, 211.8, 50.6, 50.7, 5.2);
  const furnace = mount('furnace', .165, .36, 0, -65);
  path(furnace, 'M129 206.6a29.5 17 0 0 0 59 0v-41.3h-59Z', edge, 1.1, top);
  oval(furnace, 158.5, 165.3, 29.5, 17, top, edge);
  oval(furnace, 158.5, 165.3, 22.1, 12.8, 'var(--is-face)', grid);
  draw(path(furnace, 'M129 194.6a29.5 17 0 0 0 59 0', green, 3), .24, .395);
  draw(path(furnace, 'M129 175.6a29.5 17 0 0 0 59 0', green, 3), .285, .435);
  const bath = mount('bath', .765, .93, 0, 0, furnace);
  oval(bath, 158.5, 165.3, 22.1, 12.8, heat, '#f29a1d', 1);
  const transformer = mount('power', .235, .42, 48, -48);
  block(transformer, 283.6, 235.8, 29.8, 17.9, 55);
  for (let i = 0; i < 7; i++) path(transformer, 'M327.6 ' + (234.6 - 6 * i) + 'l-10.4 6', edge, .8);
  const cabinet = mount('cabinet', .31, .49, 34, -58);
  block(cabinet, 320.9, 259.1, 26.8, 20.8, 82.6);
  path(cabinet, 'M324.6 254.3 344 265.5V196.7L324.6 185.5Z', edge, .9);
  path(cabinet, 'M327.6 206.2 341 213.9V201.9L327.6 194.1Z', grid, 1, 'var(--is-face)');
  path(mount('screen', .72, .815, 0, 0, cabinet), 'M327.6 206.2 341 213.9V201.9L327.6 194.1Z', green, 1, green);
  for (let i = 0; i < 3; i++) {
    const x = 329.1 + 5.2 * i;
    const y = 214.8 + i * 3;
    oval(cabinet, x, y, 1.8, 1.8, grid);
    oval(mount('lamp-' + i, .735 + .025 * i, .79 + .025 * i, 0, 0, cabinet), x, y, 1.8, 1.8, green);
  }

  const cooler = mount('cooler', .39, .56, -52, 30);
  block(cooler, 173.4, 268.5, 107.3, 38.7, 37.8);
  for (let i = 0; i < 15; i++) {
    draw(path(cooler, 'M' + (180.9 + 6.7 * i) + ' ' + (267.7 + 6.7 * i * projection) + 'v-25.8',
      'var(--is-fin)', .8), .46 + .006 * i, .57 + .006 * i);
  }
  for (let i = 0; i < 3; i++) {
    // Круг вращается в плоскости крышки, только затем проецируется в эллипс.
    const rotor = mount('fan-' + i, .48 + .025 * i, .61 + .025 * i, 0, -26, cooler);
    const disk = add(rotor, 'g', { transform: 'translate(' + (215.1 + i * 31.3) + ' ' + (232.4 + i * 18.05) + ') scale(1 .57735)' });
    oval(disk, 0, 0, 19, 19, 'var(--is-side)', edge, 1.35);
    oval(disk, 0, 0, 14.7, 14.7, top, green, 1.9);
    const fan = add(disk, 'g', { class: 'assembly-rotor' });
    for (let a = 0; a < 4; a++) {
      path(fan, 'M1 -1Q6 -3 12 -1L12.5 2 1 1Z', 'none', 0, edge).setAttribute('transform', 'rotate(' + (90 * a + 22) + ')');
    }
    oval(disk, 0, 0, 3.4, 3.4, green);
  }
  const pipes = [
    'M239 225.5V198L191.3 170.5V215.2L168.9 202.3',
    'M163 214.3 191.3 230.7V186L240.4 214.3V233.3',
  ];
  pipes.forEach((d, i) => {
    const pipe = add(svg, 'g', { 'data-part-name': 'pipe-' + i });
    draw(path(pipe, d, 'var(--is-pipe-edge)', 7), .55 + .055 * i, .705 + .055 * i);
    draw(path(pipe, d, 'var(--is-pipe)', 4.4), .55 + .055 * i, .705 + .055 * i);
    const flow = path(pipe, d, '#d1f5ff', 1.45);
    flow.setAttribute('class', 'assembly-water');
    flow.setAttribute('stroke-dasharray', '6 24');
    track(.77, .84, (t) => flow.setAttribute('opacity', String(round(.78 * t))));
  });

  block(mount('rail', .67, .79, 0, -42), 119.8, 91.4, 76, 5.9, 6.9, true);
  const carriage = mount('hoist', .735, .9, -47, -27.14);
  block(carriage, 182.4, 139.5, 8.9, 8.9, 10.3);
  path(carriage, 'M191.3 144.7v5', edge, 1.3);
  const ladle = add(carriage, 'g');
  track(.86, .945, (t) => ladle.setAttribute('transform', 'rotate(' + round(-12 * t) + ' 191.3 153)'));
  path(ladle, 'M181.8 158.4a9.5 5.5 0 0 0 19 0v-10h-19Z', edge, 1.1, top);
  oval(ladle, 191.3, 148.4, 9.5, 5.5, top, edge);
  oval(ladle, 191.3, 148.4, 7.1, 4.1, heat);
  const pour = add(svg, 'g', { 'data-part-name': 'stream' });
  const arc = 'M183.8 151Q171 151 166 167.9';
  draw(path(pour, arc, '#f18c14', 3.35), .9, .985);
  draw(path(pour, arc, '#fff6bb', 1.5), .9, .985);
  const splash = mount('splash', .974, 1, 0, 0);
  oval(splash, 166, 167.9, 3.4, 1.65, '#fff7c8');
  const ripple = add(splash, 'g', { transform: 'translate(166 167.9) scale(1 .55)' });
  oval(ripple, 0, 0, 7, 7, 'none', '#fff4b0', 1.25).setAttribute('class', 'assembly-wave');
  for (const [x, y] of [[291.1, 360.5], [14, 200.6], [438.6, 275.4]]) oval(svg, x, y, 2.6, 2.6, green);
  for (const [x, y] of [[161.5, 14], [14, 99.1], [438.6, 173.9]]) oval(upper, x, y, 2.6, 2.6, green);
  return {
    svg,
    render(progress: number) {
      for (const step of steps) step(progress);
      svg.toggleAttribute('data-powered', progress >= .8);
    },
  };
}

// От появления фундамента до центра экрана, без захвата прокрутки страницы.
function fraction(top: number, height: number, viewport: number) {
  const first = viewport - Math.min(.41 * viewport, .64 * height);
  const last = Math.max(.12 * viewport, (viewport - height) / 2);
  return clamp((first - top) / (first - last));
}
export function initAssembly(original: HTMLImageElement) {
  if (!original.isConnected) return;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const { svg, render } = workshop();
  const measure = () => {
    if (media.matches) return 1;
    const rect = svg.getBoundingClientRect();
    return fraction(rect.top, rect.height, innerHeight);
  };
  let current = 0;
  let target = 0;
  let raf = 0;
  let last = 0;
  let dirty = false;
  let inView = false;
  const tick = (now: number) => {
    raf = 0;
    if (dirty) {
      target = measure();
      dirty = false;
    }
    // Даже при ступенчатой прокрутке мышью узлы не телепортируются.
    const dt = last ? Math.min(now - last, 48) : 16;
    const delta = target - current;
    const step = Math.min(Math.abs(delta) * (1 - Math.exp(-dt / 72)), dt / 670);
    const next = media.matches || Math.abs(delta) < .001 ? target : current + Math.sign(delta) * step;
    if (next !== current) {
      current = next;
      render(current);
    }
    last = now;
    if (current !== target) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const schedule = () => {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    const active = inView && !document.hidden && !media.matches;
    svg.toggleAttribute('data-in-view', active);
    if (active) {
      window.addEventListener('scroll', schedule, { passive: true });
      schedule();
    } else {
      window.removeEventListener('scroll', schedule);
      cancelAnimationFrame(raf);
      raf = last = 0;
      if (media.matches || !inView) {
        current = target = measure();
        render(current);
      }
    }
  };
  original.replaceWith(svg);
  current = target = measure();
  render(current);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(svg);
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(svg);
  window.addEventListener('resize', sync);
  window.addEventListener('pageshow', sync);
  media.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
}
