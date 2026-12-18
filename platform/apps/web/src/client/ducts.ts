import { calculationNumber } from './calculator-format';
/** Конструктор, трёхмерная схема и формы пакета «Воздуховоды». */
import { Engine, lineLabel, profileName, directions, NET_MAX, NET_ENDS, NET_DEPTH, routeValidate, netBuild, netSolve } from '@mtpk/content-kit/ducts';
import { toolNavigation } from './tool-navigation';
/* Ортографическая проекция с буфером глубины. Работает также без WebGL. */
function DuctViewer(canvas: HTMLCanvasElement, compact = false) {
  const pi = Math.PI,
    cos = Math.cos,
    sin = Math.sin,
    max = Math.max,
    min = Math.min;
  let yaw = -0.72,
    pitch = 0.46,
    zoom = 1,
    tri: any[] = [],
    lines: any[] = [],
    marks: any[] = [],
    data,
    scene: any,
    drag: any = null,
    raf = 0;
  const add = (p: any, q: any) => p.map((x: any, i: number) => x + q[i]),
    sub = (p: any, q: any) => p.map((x: any, i: number) => x - q[i]),
    mul = (p: any, k: any) => p.map((x: any) => x * k),
    unit = (p: any) => mul(p, 1 / (Math.hypot(...p) || 1)),
    cross = ([a, b, c]: any[], [x, y, z]: any[]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  const line = (a: any, b: any, shade = 0.5) => lines.push([a, b, shade]);
  function quad(a: any, b: any, c: any, d: any, mat = 0, norm?: any) {
    const one = (p: any, q: any, r: any, i: number, j: number, k: any) => {
      const n = unit(cross(sub(q, p), sub(r, p)));
      tri.push([[p, q, r], norm ? [norm[i], norm[j], norm[k]] : [n, n, n], mat]);
    };
    one(a, b, c, 0, 1, 2);
    one(a, c, d, 0, 2, 3);
  }
  function build(v: any) {
    tri = [];
    lines = [];
    marks = [];
    const round = v.shape === 'o',
      a = round ? v.D : v.A,
      b = round ? v.D : v.B,
      c = round ? v.D2 : v.A2,
      d = round ? v.D2 : v.B2,
      L = v.L,
      H = v.H,
      R = v.R,
      p = v.part,
      T = (v.angle * pi) / 180,
      caption = round ? 'Ø' + a : a + ' × ' + b,
      caption2 = round ? 'Ø' + c : c + ' × ' + d,
      corners = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
        [1, 1],
      ],
      C = round ? 88 : 4;
    function ring(i: number) {
      return round ? [cos((i * 2 * pi) / C), sin((i * 2 * pi) / C)] : corners[i];
    }
    function surf(fn: any, slices: number, mat = 0, crease = false, smoothY = true) {
      for (let j = 0; j < slices; j++) {
        let l = j / slices,
          h = (j + 1) / slices;
        for (let i = 0; i < C; i++) {
          const at = (t: any, u: any) => fn(t, ...ring(u)),
            v0 = at(l, i),
            v1 = at(l, i + 1),
            v2 = at(h, i + 1),
            v3 = at(h, i);
          let normals = null;
          if (round || (smoothY && slices > 1)) {
            const nm = (t: any, u: any) =>
              unit(
                cross(
                  round ? sub(at(t, u + 0.015), at(t, u - 0.015)) : sub(at(t, i + 1), at(t, i)),
                  sub(at(min(1, t + 0.0001), u), at(max(0, t - 0.0001), u)),
                ),
              );
            normals = [nm(l, i), nm(l, i + 1), nm(h, i + 1), nm(h, i)];
          }
          quad(v0, v1, v2, v3, mat, normals);
          if (!round) line(v0, v3, 0.73);
          if (!j || crease) line(v0, v1, 0.66);
          if (j === slices - 1) line(v3, v2, 0.78);
        }
      }
    }
    function bead(fn: any, t: any, reach = 0.014, width = 0.018) {
      let end = t === 1 ? -1 : 1;
      for (const [k, z, u, w, m] of [
        [0, 0, 0.08, 1, 2],
        [0.08, 1, 0.86, 1, 1],
        [0.86, 1, 1, 0, 2],
      ]) {
        surf(
          (s: any, x: any, y: any) => {
            let f = 1 + width * (z + (w - z) * s);
            return fn(t + end * reach * (k + (u - k) * s), x * f, y * f);
          },
          1,
          m,
        );
      }
    }
    function open(fn: any, reach: any, ends = [0, 1]) {
      for (const t of ends) bead(fn, t, min(0.15, reach), round ? 0.022 : 0.055);
    }
    function dim(label: string, point: any, target: any) {
      marks.push([label, point, target]);
    }
    if (p === 'elbow') {
      const fn = (t: any, x: any, y: any) => {
        let g = T * t,
          r = R - (a / 2) * x;
        return [r * sin(g), R - r * cos(g), (b / 2) * y];
      };
      surf(fn, max(20, Math.ceil(v.angle / 2)));
      open(fn, (a * 0.04) / (R * T));
      for (let k = 1, n = max(2, Math.ceil(v.angle / 22.5)); k < n; k++) bead(fn, k / n - 0.003, 0.006, 0.009);
      dim(caption, fn(0, 0.55, 0.83), 0);
      dim('R ' + R, fn(0.48, -0.85, 0.52), 1);
      dim(v.angle + '°', fn(1, 0, 1), 2);
    } else if (p === 'tee' || p === 'tap') {
      let top = (t: any, x: any, y: any) => {
        let low = round ? Math.sqrt(max(0, a * a - d * d * y * y)) / 2 : b / 2;
        return [(-x * c) / 2, low + (b / 2 + H - low) * t, (y * d) / 2];
      };
      surf(top, 1);
      open(top, (0.045 * d) / H, [1]);
      if (p === 'tee') {
        const fn = (t: any, x: any, y: any) => [(t - 0.5) * L, (b / 2) * x, (a / 2) * y];
        if (round) {
          const gap = (x: any, y: any) => (x < -0.0001 ? 0 : Math.sqrt(max(0, c * c - a * a * y * y)) / 2);
          for (let sign of [1, -1])
            surf(
              (t: any, x: any, y: any) => [
                sign > 0 ? t * (L / 2 - gap(x, y)) + gap(x, y) : t * (L / 2 - gap(x, y)) - L / 2,
                (x * b) / 2,
                (y * a) / 2,
              ],
              1,
              0,
            );
        } else {
          for (let i = 0; i < C; i++) {
            const side = (s: any, t: any) => fn(t, ...(corners[i].map((x, k) => x + (corners[i + 1][k] - x) * s) as [number, number])),
              face = (s1: any, s2: any, t1: any, t2: any) => quad(side(s1, t1), side(s2, t1), side(s2, t2), side(s1, t2));
            if (i !== 3) face(0, 1, 0, 1);
            else {
              let u = (1 - c / L) / 2,
                w = (1 - d / a) / 2;
              face(0, 1, 0, u);
              face(0, 1, 1 - u, 1);
              face(0, w, u, 1 - u);
              face(1 - w, 1, u, 1 - u);
            }
            line(side(0, 0), side(0, 1));
          }
        }
        open(fn, (0.045 * a) / L);
        dim(caption, fn(0, 0.4, 0.9), 0);
        dim('L ' + L, fn(0.93, 0, 1), 1);
      } else {
        dim('H ' + H, top(0.54, -1, 0), 0);
        dim('Осн. ' + caption, top(0, 0, 1), 1);
      }
      dim(caption2, top(1, 0.7, 0.7), 2);
    } else {
      const trans = p === 'adapter',
        cap = p === 'cap',
        l = cap ? H : L;
      const fn = (t: any, x: any, y: any) => [l * t, ((b + (trans ? d - b : 0) * t) * x) / 2, ((a + (trans ? c - a : 0) * t) * y) / 2];
      if (l > 0) {
        surf(fn, 1);
        open(fn, (0.045 * min(a, b)) / l, cap ? [0] : [0, 1]);
      }
      if (cap) {
        for (let i = 0; i < C; i++) {
          let m = fn(1, 0, 0);
          quad(m, fn(1, ...(ring(i) as [number, number])), fn(1, ...(ring(i + 1) as [number, number])), m);
          line(fn(1, ...(ring(i) as [number, number])), fn(1, ...(ring(i + 1) as [number, number])));
        }
      }
      if (p === 'straight' && l > 1.8 * a) {
        let n = min(5, Math.floor((l / a) * 0.9));
        for (let i = 1; i <= n; i++) bead(fn, i / (n + 1), 0.003, 0.006);
      }
      dim(caption, fn(0, 0.55, 0.835), 0);
      if (trans) dim(caption2, fn(1, 0, 1), 2);
      if (v.airText) dim(v.airText, fn(0.68, 0, 1), 1);
      else dim((cap ? 'H ' : 'L ') + l, fn(0.74, -0.6, 0.8), 1);
    }
  }
  function draw() {
    raf = 0;
    if (!tri.length || !canvas.clientWidth) return;
    const K = min(drag ? 1 : 2, window.devicePixelRatio || 1.25, 1500 / canvas.clientWidth),
      W = (canvas.width = Math.round(canvas.clientWidth * K)),
      H = (canvas.height = Math.round(canvas.clientHeight * K)),
      ctx = canvas.getContext('2d')!,
      img = ctx.createImageData(W, H),
      pix = img.data,
      depth = new Float32Array(W * H).fill(-1e8);
    const A = cos(yaw),
      B = sin(yaw),
      C = cos(pitch),
      D = sin(pitch);
    const rot = ([x, y, z]: any[]) => [x * A - z * B, -y * C + (x * B + z * A) * D, y * D + (x * B + z * A) * C];
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = x0,
      y1 = x1;
    for (let t of tri)
      for (let p of t[0]) {
        let [x, y] = rot(p);
        x0 = min(x0, x);
        x1 = max(x1, x);
        y0 = min(y0, y);
        y1 = max(y1, y);
      }
    const scale =
        zoom * min((W * (compact ? 0.92 : W / K < 440 ? 0.67 : 0.69)) / max(0.001, x1 - x0), (H * (compact ? 0.88 : 0.78)) / max(0.001, y1 - y0)),
      proj = (p: any) => {
        let [u, v, z] = rot(p);
        return [(u - (x1 + x0) / 2) * scale + W / 2, (v - (y1 + y0) / 2) * scale + H / 2, z * scale];
      };
    for (let [pts, nm, m] of tri) {
      let [[x, y, z], [i, j, k], [l, h, g]] = pts.map(proj);
      i -= x;
      j -= y;
      k -= z;
      l -= x;
      h -= y;
      g -= z;
      const det = i * h - j * l;
      if (Math.abs(det) < 0.00001) continue;
      const [n, u, v] = nm.map(rot),
        sgn = n[2] + u[2] + v[2] < 0 ? -1 : 1;
      const minx = max(0, Math.floor(x + min(0, i, l))),
        maxx = min(W - 1, Math.ceil(x + max(0, i, l))),
        miny = max(0, Math.floor(y + min(0, j, h))),
        maxy = min(H - 1, Math.ceil(y + max(0, j, h)));
      for (let yy = miny; yy <= maxy; yy++)
        for (let xx = minx; xx <= maxx; xx++) {
          const b = ((xx - x) * h - (yy - y) * l) / det,
            c = ((yy - y) * i - (xx - x) * j) / det;
          if (b < -0.00001 || c < -0.00001 || b + c > 1.00001) continue;
          const d = z + b * k + c * g,
            ix = yy * W + xx;
          if (d < depth[ix]) continue;
          depth[ix] = d;
          const nx = sgn * (n[0] * (1 - b - c) + b * u[0] + c * v[0]),
            ny = sgn * (n[1] * (1 - b - c) + b * u[1] + c * v[1]),
            nz = sgn * (n[2] * (1 - b - c) + b * u[2] + c * v[2]);
          const t = ny * 0.84 + nx * 0.48 - nz * 0.16;
          let light =
            151 - 57 * t + 24 * cos(8 * t + 0.15) + 48 * Math.exp(-((t + 0.48) ** 2) * 57) + 46 * Math.exp(-((t - 0.53) ** 2) * 93) + 13 * nz;
          if (m === 1) light += 21;
          if (m === 2) light -= 37;
          if (sgn < 0 && m === 0) light = light * 0.49 + 3;
          let noise = ((Math.imul(ix ^ (ix >>> 5), 2654435761) >>> 24) / 256 - 0.5) * 9;
          light += noise;
          pix[ix * 4] = light - 17;
          pix[ix * 4 + 1] = light + 1;
          pix[ix * 4 + 2] = light + 12;
          pix[ix * 4 + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    for (const [p, q, o] of lines) {
      let [x, y, z] = proj(p),
        [i, j, k] = proj(q),
        n = max(1, Math.ceil(Math.hypot(i - x, j - y) / 2));
      ctx.beginPath();
      let on = false;
      for (let s = 0; s <= n; s++) {
        let t = s / n,
          a = x + t * (i - x),
          b = y + t * (j - y);
        if (a < 0 || b < 0 || a >= W || b >= H || z + t * (k - z) < depth[Math.round(b) * W + Math.round(a)] - 3 * K) {
          on = false;
          continue;
        }
        if (on) ctx.lineTo(a, b);
        else ctx.moveTo(a, b);
        on = true;
      }
      ctx.strokeStyle = 'rgba(36,59,72,' + o + ')';
      ctx.lineWidth = K * 0.85;
      ctx.stroke();
    }
    if (compact) return;
    const w = W / K,
      l = H / K;
    ctx.scale(K, K);
    ctx.font = '600 ' + (w < 430 ? 11.5 : 13) + 'px InterUI, Arial';
    ctx.textBaseline = 'middle';
    for (const [str, point, t] of marks) {
      let [x, y] = proj(point);
      x /= K;
      y /= K;
      const tw = ctx.measureText(str).width + 14,
        ax = t === 0 ? 10 : w - tw - 10,
        ay = t === 0 ? l * 0.25 : t === 1 ? l * 0.82 : l * 0.135,
        bx = ax + tw / 2;
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#156583';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(bx, ay);
      ctx.stroke();
      ctx.fillStyle = '#14607b';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * pi);
      ctx.fill();
      ctx.strokeStyle = 'white';
      ctx.stroke();
      ctx.fillStyle = '#fcfeff';
      ctx.beginPath();
      ctx.roundRect(ax, ay - 12, tw, 24, 5);
      ctx.fill();
      ctx.strokeStyle = '#a7c4d0';
      ctx.stroke();
      ctx.fillStyle = '#0d516b';
      ctx.fillText(str, ax + 7, ay + 0.3);
    }
  }
  function refresh() {
    if (!raf) raf = requestAnimationFrame(draw);
  }
  const reset = () => {
    yaw = -0.72;
    pitch = 0.46;
    zoom = 1;
    refresh();
  };
  function act(op: any) {
    if (op === 'reset') return reset();
    if (op === 'left') yaw -= 0.28;
    if (op === 'right') yaw += 0.28;
    if (op === 'plus') zoom = min(2.2, zoom * 1.16);
    if (op === 'minus') zoom = max(0.4, zoom / 1.16);
    refresh();
  }
  canvas.addEventListener('pointerdown', (e: any) => {
    drag = [e.clientX, e.clientY, yaw, pitch];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e: any) => {
    if (!drag) return;
    yaw = drag[2] + (e.clientX - drag[0]) * 0.012;
    pitch = max(-1.53, min(1.53, drag[3] + (e.clientY - drag[1]) * 0.012));
    refresh();
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    refresh();
  });
  canvas.addEventListener('dblclick', reset);
  canvas.addEventListener('keydown', (e: any) => {
    let k = ({ ArrowLeft: 'left', ArrowRight: 'right', '+': 'plus', '-': 'minus', Home: 'reset' } as Record<string, string>)[e.key];
    if (k) {
      act(k);
      e.preventDefault();
    }
  });
  new ResizeObserver(refresh).observe(canvas);
  return {
    act,
    update(v: any) {
      if (scene !== v.part) reset();
      scene = v.part;
      data = v;
      build(v);
      refresh();
    },
  };
}
type Control = HTMLInputElement & {
  options: HTMLOptionsCollection;
  selectedOptions: HTMLCollectionOf<HTMLOptionElement>;
  open: boolean;
  onfocusin: ((e: FocusEvent) => void) | null;
  href: string;
  content: DocumentFragment;
  toDataURL(type: string): string;
};
type Fields = Record<string, any>;
export function initDucts(host: HTMLElement) {
  const navigation = toolNavigation(host);
  const pageRoot = host;
  const $ = (s: string) => host.querySelector<Control>(s)!,
    $$ = (s: string) => Array.from(host.querySelectorAll<Control>(s)),
    put = (s: any, t: any) => {
      $(s).innerHTML = t;
    },
    fmt = (x: any, n = 2) => (typeof x === 'number' ? calculationNumber(x.toLocaleString('ru-RU', { maximumFractionDigits: n })) : x),
    esc = (x: any) => String(x ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!),
    key = host.dataset.key!;
  let val: Fields = {},
    items: Fields[] = [],
    idx = -1,
    fields: Fields[] = [],
    calc: Fields | null = null,
    active: Fields = {},
    defaults: Record<string, Fields> = {},
    viewer: any,
    modules: Fields = {},
    extra: Fields = {},
    paramErr = '',
    menuOpen = false;
  const num = (k: any, t: any, u: any, d: any, lo = 0.001, hi = 1e6, step = false, hint = '') => ({ k, t, u, d, lo, hi, step, hint }),
    sel = (k: any, t: any, opts: any, d = Object.keys(opts)[0], style = 'select') => ({ k, t, opts, d, style }),
    seg = (k: any, t: any, o: any, d: any) => sel(k, t, o, d, 'seg'),
    group = (t: any, fold = false) => ({ title: t, fold }),
    note = (info: any) => ({ info }),
    check = Engine.err,
    pi = Math.PI,
    show = (x: any, u: any, n = 2) => fmt(x, n) + ' ' + u,
    metric = (title: string, number: any, unit = '', digits = 2) => ({ title, number, unit, digits }),
    card = (name: string, main: any, rows: any, note = '', graphic: any = null, more = '') => ({ name, main, rows, note, graphic, more }),
    density = () => num('rho', 'Плотность материала', 'кг/м³', '', 10, 30000, false, 'Для массы введите плотность из паспорта материала.'),
    qty = (n = 1) => num('n', 'Количество', 'шт.', n, 1, 1e6, true),
    mat: Record<string, string> = {
      steel: 'Оцинкованная сталь',
      black: 'Сталь без покрытия',
      ss: 'Нержавеющая сталь',
      al: 'Алюминий',
      custom: 'Свой материал',
    },
    materials = () => [sel('metal', 'Материал', mat), density()],
    money = (k: any, t: any, u: any, d = 0) => num(k, t, u, d, 0, 1e8),
    label = (k: any, o: any) => o[val[k]] || Object.values(o)[0],
    names: Record<string, string> = {
      straight: 'Прямой участок',
      elbow: 'Отвод',
      adapter: 'Переход',
      tee: 'Тройник',
      tap: 'Врезка',
      cap: 'Заглушка',
    },
    icons: Record<string, string> = {
      straight: 'M4 9v14c0 6 24 6 24 0V9M4 9a12 4 0 1 0 24 0a12 4 0 1 0-24 0M4 20c0 6 24 6 24 0',
      elbow:
        'M3 20a4 8 0 1 0 8 0a4 8 0 1 0-8 0M7 12c5 0 6-2 6-6m15 0c0 13-8 22-21 22M13 6a7.5 2.8 0 1 0 15 0a7.5 2.8 0 1 0-15 0M12 11l11 11M7 12l2 2',
      adapter: 'M10 6a6 2 0 1 0 12 0a6 2 0 1 0-12 0M10 6L3 23c0 6 26 6 26 0L22 6M4 20c0 5 24 5 24 0',
      tee: 'M2 20a4 8 0 1 0 8 0a4 8 0 1 0-8 0M6 12h4V6a6 2 0 1 0 12 0v6h4c5 0 5 16 0 16H6M10 6a6 2 0 1 1 12 0M10 12v4q5 4 12 0v-4',
      tap: 'M7 9a9 3 0 1 0 18 0a9 3 0 1 0-18 0M7 9v15q10-6 18 0V9M7 24q9 7 18 0M3 27l4-3m18 0 4 3',
      cap: 'M3 14a13 5 0 1 0 26 0a13 5 0 1 0-26 0M3 14v6c0 7 26 7 26 0v-6',
    };
  const icon = (k: any) => '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="' + icons[k] + '"/></svg>';
  const shapes = () => seg('shape', 'Сечение', { o: 'Круглое', r: 'Прямоугольное' }, 'o');
  function dims(v: any, branch = false) {
    let r = v.shape === 'r',
      y = branch ? '2' : '',
      required = !branch && v.mode === 'flow' && v.solve === 'size';
    return r
      ? [
          num('A' + y, branch ? (v.part === 'adapter' ? 'Ширина выхода' : 'Вдоль канала') : 'Ширина', 'мм', branch ? 250 : 500, 1, 20000),
          ...(required
            ? []
            : [num('B' + y, branch ? (v.part === 'adapter' ? 'Высота выхода' : 'Поперёк канала') : 'Высота', 'мм', branch ? 180 : 300, 1, 20000)]),
        ]
      : required
        ? []
        : [num('D' + y, branch ? 'Диаметр 2' : 'Диаметр', 'мм', branch ? 200 : 400, 1, 20000)];
  }
  modules.air = {
    action(b: any) {
      if (routeAction(b)) return;
      if (b.id === 'seeBends') {
        defaults.capacity = { ...fresh(), mode: 'capacity', basis: 'flow' };
        changeMode('capacity');
        $('#workbench').scrollIntoView();
      }
    },
    modes: {
      parts: 'Изделия и стоимость',
      flow: 'Расход и сечение',
      loss: 'Потери давления',
      capacity: 'Повороты и воздухообмен',
      route: 'Конструктор трассы',
    },
    base: { part: 'elbow', shape: 'o', solve: 'speed' },
    bar: names,
    barKey: 'part',
    paint: routePaint,
    fields(v: any) {
      if (v.mode === 'route') return routeFields(v);
      if (v.mode === 'capacity') return ductFields(v);
      let a: Fields[] = [shapes()],
        p = v.part;
      if (v.mode === 'parts') {
        a.push(group('Размеры'), ...dims(v));
        if (['straight', 'adapter', 'tee'].includes(p)) a.push(num('L', 'Длина', 'мм', p === 'adapter' ? 500 : 1250, 1, 100000));
        if (p === 'elbow') a.push(num('R', 'Радиус по оси', 'мм', 600, 1, 50000), num('angle', 'Угол поворота', '°', 90, 1, 180));
        if (['adapter', 'tee', 'tap'].includes(p)) a.push(group(p === 'adapter' ? 'Выход' : 'Ответвление'), ...dims(v, true));
        if (['tee', 'tap', 'cap'].includes(p))
          a.push(num('H', p === 'cap' ? 'Борт' : 'Высота патрубка', 'мм', p === 'cap' ? 30 : 250, p === 'cap' ? 0 : 1, 20000));
        a.push(
          num('th', 'Толщина листа', 'мм', 0.7, 0.05, 50),
          qty(),
          group('Материал и цена'),
          ...materials(),
          num('allow', 'Запас на раскрой', '%', 0, 0, 500),
          money('price', 'Цена металла', '₸/кг'),
          money('work', 'Изготовление', '₸/м²'),
          note('Введите свои расценки. Нулевое значение исключает статью из сметы.'),
        );
        return a;
      }
      if (v.mode === 'flow')
        a.push(sel('solve', 'Что найти', { speed: 'Скорость по расходу', q: 'Расход по скорости', size: 'Размер по расходу и скорости' }));
      a.push(...dims(v));
      if (v.mode !== 'flow' || v.solve !== 'q') a.push(num('q', 'Расход воздуха', 'м³/ч', 3600, 0.001, 1e8));
      if (v.mode === 'flow' && v.solve !== 'speed') a.push(num('speed', 'Скорость', 'м/с', 8, 0.001, 150));
      if (v.mode === 'loss')
        a.push(num('len', 'Длина участка', 'м', 12, 0.001, 10000), ...otherLosses(v, false), group('Воздух и стенки', true), ...airFields());
      return a;
    },
    run(v: any, quiet = false) {
      if (v.mode === 'parts') {
        const r = Engine.piece(v),
          price = v.price || v.work;
        let rows = [
          metric('Площадь одной детали', r.one, 'м²', 4),
          metric('Масса изделий', r.mass ?? 'Нужна плотность', r.mass == null ? '' : 'кг', 3),
          metric('Лист с запасом', r.gross, 'м²', 3),
          metric('Масса к закупке', r.stock ?? 'Нужна плотность', r.stock == null ? '' : 'кг', 3),
        ];
        if (price) rows.push(metric('Материал', r.material, '₸'), metric('Изготовление', r.labor, '₸'), metric('Сумма по ставкам', r.total, '₸'));
        return {
          ...card(
            names[v.part] + ' ' + r.desc + ' мм',
            metric('Площадь поверхности · ' + v.n + ' шт.', r.area, 'м²', 4),
            rows,
            r.note +
              (r.mass == null ? ' Для расчёта массы укажите плотность материала.' : '') +
              (price ? '' : ' Для сметы задайте цену материала или работ.'),
            v,
          ),
          sum: { area: r.area, mass: r.mass, total: r.total, priced: !!price },
        };
      }
      if (v.mode === 'route') return routeCalc(v, quiet);
      if (v.mode === 'capacity') return ductCompare(v);
      const loss = v.mode === 'loss',
        r: Fields = loss ? Engine.pressure(v) : Engine.flow(v),
        D = v.shape === 'o' ? r.D || v.D : v.A,
        B = v.shape === 'o' ? D : r.B || v.B;
      const g = { ...v, D: +D.toFixed(2), B: +B.toFixed(2), L: 1.8 * Math.max(D, B), part: 'straight', airText: show(r.speed, 'м/с') },
        sec = metric('Живое сечение', r.F, 'м²', 5),
        sp = metric('Скорость', r.speed, 'м/с', 3);
      if (loss)
        return card(
          'Участок ' + v.len + ' м',
          metric('Потери полного давления', r.sum, 'Па', 3),
          [
            metric('Трение', r.fr, 'Па', 3),
            metric('Местные потери', r.local, 'Па', 3),
            metric('На метр прямого участка', r.unit, 'Па/м', 4),
            sp,
            metric('Динамическое давление', r.pv, 'Па', 3),
            metric('Гидравлический диаметр', r.dh, 'мм'),
            metric('Число Рейнольдса', r.Re, '', 0),
            metric('Коэффициент Дарси', r.lambda, '', 6),
          ],
          'Один участок постоянного сечения. ' +
            (v.localMode === 'none' ? 'Учтено только трение.' : 'Сумма ζ введена вручную и относится к скорости в этом сечении.'),
          g,
          '<button id="seeBends" class="action">Сравнить с поворотами</button>',
        );
      const out =
        v.solve === 'size'
          ? metric(v.shape === 'o' ? 'Внутренний диаметр' : 'Внутренняя высота', v.shape === 'o' ? D : B, 'мм')
          : v.solve === 'q'
            ? metric('Объёмный расход', r.q, 'м³/ч')
            : sp;
      return card(
        'Воздушный поток',
        out,
        [sec, metric('Гидравлический диаметр', r.dh, 'мм'), v.solve === 'speed' ? metric('Расход', r.q, 'м³/ч') : sp],
        'Для потока используйте внутренние размеры. ' + (v.solve === 'size' ? 'Показан расчётный размер без округления до типоразмера.' : ''),
        g,
      );
    },
  };

  const svg = (s: any, cap = '') =>
      '<svg viewBox="0 0 560 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
      esc(cap || 'Схема расчёта') +
      '"><defs><linearGradient id="alloy" x2="0" y2="1"><stop stop-color="#79909e"/><stop offset=".26" stop-color="#f8fdff"/><stop offset=".63" stop-color="#adbfcd"/><stop offset="1" stop-color="#788d9c"/></linearGradient><pattern id="waste" width="8" height="8" patternUnits="userSpaceOnUse"><path stroke="#bed1db" d="M0 8L8 0"/></pattern></defs>' +
      s +
      '</svg>' +
      (cap ? '<div class="caption">' + esc(cap) + '</div>' : ''),
    rect = (x: any, y: any, w: any, h: any, fill = '#d1e8f0', stroke = '#1d627e', r = 3) =>
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      r +
      '" fill="' +
      fill +
      '" stroke="' +
      stroke +
      '" stroke-width="1.5"/>',
    ln = (x: any, y: any, a: any, b: any, c = '#437489', wide = 1.6, dash = '') =>
      '<line x1="' +
      x +
      '" y1="' +
      y +
      '" x2="' +
      a +
      '" y2="' +
      b +
      '" stroke="' +
      c +
      '" stroke-width="' +
      wide +
      '" stroke-dasharray="' +
      dash +
      '"/>',
    tx = (x: any, y: any, t: any, size = 16, at = 'middle', color = '') =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" font-size="' +
      size +
      '" text-anchor="' +
      at +
      '" style="' +
      (color ? 'fill:' + color : '') +
      '">' +
      esc(t) +
      '</text>',
    circle = (x: any, y: any, r: any, fill = 'none', s = '#2a6884', w = 2) =>
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" stroke="' + s + '" stroke-width="' + w + '" fill="' + fill + '"/>',
    listOpts = (a: any) => Object.fromEntries(a.map((i: number) => [i, i])),
    linked = (url: string, title: string) => '<a href="/' + url + '">' + title + '</a>',
    slide = (head: any, data: any, idx = -1) =>
      '<div class="charts"><table><thead><tr>' +
      head.map((x: any) => '<th>' + esc(x) + '</th>').join('') +
      '</tr></thead><tbody>' +
      data
        .map(
          (r: any, i: number) =>
            '<tr ' +
            (idx === i ? 'class="on"' : '') +
            '>' +
            r.map((x: any) => '<td>' + esc(typeof x === 'number' ? fmt(x, 4) : x) + '</td>').join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table></div>',
    scaleLine = (labels: any, ratio: any, cap: any) => {
      let body = '';
      labels.forEach(([t, v, u]: any[], i: number) => {
        let y = 44 + i * 78;
        body +=
          tx(30, y, t, 17, 'start') +
          tx(530, y, show(v, u, 3), 18, 'end') +
          rect(30, y + 10, 500, 14, '#e5edf1', 'none', 4) +
          rect(30, y + 10, Math.max(2, Math.min(500, 500 * ratio[i])), 14, i === 0 ? '#226983' : '#4d9260', 'none', 4);
      });
      return svg(body, cap);
    };

  const bendAngles = { '30': '30°', '45': '45°', '60': '60°', '90': '90°' };
  const airFields = () => [
    num('rough', 'Шероховатость', 'мм', 0, 0, 10),
    num('air', 'Плотность воздуха', 'кг/м³', 1.2, 0.05, 5),
    num('nu', 'Кинематическая вязкость', 'мм²/с', 15, 1, 250),
    note('Стартовые значения условные. Нулевая шероховатость означает гидравлически гладкую стенку. Уточните свойства воздуха и стенок по проекту.'),
  ];
  const fanFields = () => [
    note('Две пары «расход / полное давление» при одной частоте вращения вентилятора.'),
    num('q1', 'Расход 1', 'м³/ч', '', 0, 1e8),
    num('p1', 'Давление 1', 'Па', '', 0, 1e5),
    num('q2', 'Расход 2', 'м³/ч', '', 1, 1e8),
    num('p2', 'Давление 2', 'Па', '', 0, 1e5),
    note('Возьмите точки убывающего участка паспортной кривой при одной плотности воздуха. Вне интервала расчёт остановится.'),
  ];
  function otherLosses(v: any, extra: any) {
    const a: Fields[] = [
      sel('localMode', extra ? 'Другие местные сопротивления' : 'Участок', {
        none: extra ? 'Нет других сопротивлений' : 'Только трение',
        given: 'Ввести сумму ζ по проекту',
      }),
    ];
    if (v.localMode === 'given')
      a.push(
        num('zeta', extra ? 'Сумма ζ без поворотов' : 'Сумма коэффициентов ζ', '', '', 0, 1e4),
        note('Введите сумму коэффициентов из проекта или паспортов. Все они должны относиться к скорости в этом сечении.'),
      );
    return a;
  }
  function ductFields(v: any) {
    const basis = v.basis ?? 'pressure',
      direct = basis === 'flow',
      curve = basis === 'curve';
    let a: Fields[] = [
      sel('basis', 'Условие сравнения', {
        pressure: 'Задан напор на участке',
        flow: 'Задан расход воздуха',
        curve: 'Две точки характеристики вентилятора',
      }),
      shapes(),
      ...dims(v),
      num('len', 'Прямые участки', 'м', 12, 0.001, 10000),
    ];
    if (curve) a.push(group('Характеристика вентилятора'), ...fanFields());
    else if (direct) a.push(num('q', 'Расход воздуха', 'м³/ч', 3600, 0.001, 1e8));
    else a.push(num('head', 'Доступный перепад полного давления', 'Па', 80, 0.001, 1e5));
    a.push(group('Одинаковые повороты'), num('bends', 'Количество отводов', 'шт.', 0, 0, 200, true));
    if (Number(v.bends) > 0) {
      a.push(sel('turn', 'Угол одного поворота', bendAngles, '90'));
      if (v.shape !== 'r') a.push(sel('rd', 'Радиус по оси / диаметр', { '0.75': '0,75', '1': '1', '1.5': '1,5', '2': '2' }, '1.5'));
      a.push(
        num('localK', 'Коэффициент ζ одного отвода', '', '', 0, 100),
        note('Возьмите ζ из проекта или паспорта для выбранной геометрии. Угол и радиус задают вид детали в 3D.'),
      );
    }
    a.push(
      ...otherLosses(v, true),
      group('Воздухообмен помещения'),
      num('volume', 'Объём помещения', 'м³', 1000, 0.001, 1e9),
      num('ach', 'Нужная кратность', '1/ч', 4, 0.001, 1e4),
      num('limit', 'Предел скорости по проекту', 'м/с', 15, 0.01, 70),
      note('Кратность и предел скорости приведены для примера. Укажите требования своего проекта.'),
      group('Воздух и стенки', true),
      ...airFields(),
    );
    return a;
  }
  function ductCompare(v: any) {
    check(Number.isInteger(v.bends) && v.bends >= 0 && v.bends <= 200, 'Проверьте количество отводов.');
    const flow = v.basis === 'flow',
      fan = v.basis === 'curve',
      geom = Engine.flow({ ...v, speed: 1, solve: 'q' }),
      rate = geom.F * 3600;
    const minQ = ((4000.000001 * v.nu * 0.001) / geom.dh) * rate,
      maxQ = 69.99999999 * rate;
    const delta = (q: any) => (fan ? v.p1 + ((q - v.q1) * (v.p2 - v.p1)) / (v.q2 - v.q1) : v.head);
    const calcP = (q: any, n: any) => {
      check(q >= minQ && q <= maxQ, 'Для сравнения нужны число Рейнольдса от 4 000 и скорость до 70 м/с. Измените условия расчёта.');
      check(!n || (Number.isFinite(v.localK) && v.localK >= 0), 'Укажите ζ одного отвода по проекту или паспорту.');
      const r = Engine.pressure({ ...v, q }),
        z = n ? v.localK : null,
        b = n ? z * n * r.pv : 0;
      return { ...r, q, z, b, p: r.sum + b };
    };
    const point = (n: any) => {
      if (flow) return calcP(v.q, n);
      if (fan) check(v.q2 > v.q1 && v.p1 > v.p2, 'От точки 1 к точке 2 расход должен расти, а давление уменьшаться.');
      let lo = fan ? Math.max(minQ, v.q1) : minQ,
        hi = fan ? Math.min(maxQ, v.q2) : maxQ;
      check(hi > lo, 'Диапазон расходов вне границ метода. Проверьте исходные данные.');
      const msg = fan
        ? 'Хотя бы одна рабочая точка вне заданного отрезка. Задайте более широкий интервал по характеристике вентилятора.'
        : 'Один из расчётных расходов выходит за границы метода. Сверьте напор и сечение.';
      check(calcP(lo, n).p <= delta(lo) && calcP(hi, n).p >= delta(hi), msg);
      for (let i = 0; i < 58; i++) {
        let m = (hi + lo) / 2;
        if (calcP(m, n).p > delta(m)) hi = m;
        else lo = m;
      }
      return calcP((hi + lo) / 2, n);
    };
    const a = point(0),
      b = point(v.bends),
      available = rate * v.limit,
      needed = v.volume * v.ach,
      ach = b.q / v.volume,
      can = Math.min(available, b.q),
      drop = Math.max(0, a.q - b.q),
      pct = (100 * drop) / a.q;
    const u = flow ? 'Па' : 'м³/ч',
      x = flow ? a.p : a.q,
      y = flow ? b.p : b.q,
      max = Math.max(x, y),
      change = flow ? 'Дополнительные потери ' + show(b.b, 'Па') : 'Снижение расхода на ' + show(pct, '%');
    const compareBar = (name: string, q: any, y0: any, color: string) =>
      tx(24, y0, name, 17, 'start') +
      tx(536, y0, show(q, u, 2), 18, 'end') +
      rect(24, y0 + 12, 512, 19, '#dfeaf0', 'none', 4) +
      rect(24, y0 + 12, (512 * q) / max, 19, color, 'none', 4);
    const art = !v.bends
      ? svg(
          compareBar('Без поворотов', x, 70, '#236781') + tx(280, 175, 'Добавьте отвод для сравнения', 18),
          'Расчёт прямого участка без выпускного устройства',
        )
      : svg(
          compareBar('Без поворотов', x, 35, '#236781') +
            compareBar('С поворотами · ' + v.bends + ' шт.', y, 112, flow ? '#b0652f' : '#287b52') +
            tx(280, 205, change, 22, 'middle', flow ? '#955122' : '#1c6a46'),
          flow
            ? 'Расход и скорость на обоих участках одинаковы'
            : fan
              ? 'Пересечение сопротивления сети с заданным отрезком характеристики'
              : 'Доступный перепад полного давления одинаковый',
        );
    const rows = [
      metric(flow ? 'Без поворотов' : 'Без поворотов', x, u, 2),
      metric(flow ? 'Дополнительно на отводы' : 'Разница расходов', flow ? b.b : drop, u, 2),
      metric('Скорость без поворотов', a.speed, 'м/с', 3),
      metric('Скорость с поворотами', b.speed, 'м/с', 3),
      metric('Снижение скорости', Math.max(0, a.speed - b.speed), 'м/с', 3),
      metric('Снижение расхода и скорости', pct, '%', 2),
      metric('Кратность без поворотов', a.q / v.volume, '1/ч', 2),
      metric('Кратность с поворотами', ach, '1/ч', 2),
      metric('Требуемый расход', needed, 'м³/ч'),
      metric('Максимум по скорости', available, 'м³/ч'),
    ];
    if (!flow)
      rows.push(
        metric('Расход с учётом ограничения скорости', can, 'м³/ч', 2),
        metric(can >= needed ? 'Запас по расходу' : 'Не хватает до цели', Math.abs(can - needed), 'м³/ч'),
      );
    if (flow)
      rows.push(
        metric('Заданный расход', b.q, 'м³/ч'),
        metric(b.q >= needed ? 'Запас по расходу' : 'Не хватает до цели', Math.abs(b.q - needed), 'м³/ч'),
      );
    if (v.bends) rows.push(metric('Введённый ζ одного отвода', b.z, '', 4), metric('Потери на одном отводе', b.pv * b.z, 'Па', 3));
    rows.push(
      metric('На прямых участках', b.fr, 'Па', 3),
      metric('Все повороты', b.b, 'Па', 3),
      metric('Другие сопротивления', b.local, 'Па', 3),
      metric('Всего с поворотами', b.p, 'Па', 3),
    );
    if (v.bends && v.shape === 'o') rows.push(metric('Радиус по оси', v.D * +v.rd, 'мм'));
    const note =
      (!v.bends ? 'Для сравнения задайте число отводов и коэффициент ζ. ' : '') +
      (b.speed > v.limit
        ? 'Предел скорости с поворотами превышен. Для ограничения расхода потребуется регулировка или другое сечение. '
        : a.speed > v.limit
          ? 'Без поворотов скорость превышает заданный предел. '
          : '') +
      (flow
        ? 'При заданном расходе преодоление поворотов требует дополнительного давления. '
        : fan
          ? 'Характеристика линейна только между заданными точками. '
          : 'Это оценка при постоянном перепаде. Для реального вентилятора задайте две точки его характеристики. ') +
      'Прямые участки и прочие сопротивления одинаковы. Коэффициенты ζ задаются вручную. Свободный выпуск отдельно не прибавляется. Влияние близко расположенных поворотов и утечки не учтены.';
    return {
      ...card(
        (v.shape === 'o' ? 'Ø' + fmt(v.D) : fmt(v.A) + ' × ' + fmt(v.B)) +
          ' мм · ' +
          fmt(v.len) +
          ' м · ' +
          v.bends +
          ' отв.' +
          (v.bends ? ' по ' + v.turn + '°' : ''),
        metric(v.bends ? (flow ? 'Требуется с поворотами' : 'Расход с поворотами') : flow ? 'Требуемый напор' : 'Расход без отводов', y, u, 2),
        rows,
        note,
        art,
        '<p class="transferHint">В конструкторе к этому участку добавится свободный выпуск. При том же напоре расход уменьшится. Если выпуск уже учтён в прочих сопротивлениях, исключите его перед переносом.</p><button class="action" id="toRoute">Перенести в конструктор трассы</button>',
      ),
      chart: true,
      straight: a,
      turned: b,
    };
  }

  const pipe = (len: number | string = 4) => ({ type: 's', len }),
    bend = () => ({ type: 'b', dir: 'left', angle: '90', rd: '1.5', k: '' }),
    fitting = () => ({ type: 'k', k: '' }),
    roundSize = (d: any) => ({ shape: 'o', d, h: 200 }),
    line = (d: any, len: string | number): Fields & { parts: Fields[]; kids: Fields[] } => ({
      ...roundSize(d),
      k: '',
      outlet: 'free',
      parts: [pipe(len)],
      kids: [],
    }),
    transition = (d = 315) => ({ type: 't', ...roundSize(d), k: '', ref: 'out' }),
    sampleNetwork = () => {
      const a = line(400, 6),
        b = line(250, 5),
        c = line(200, 3);
      a.parts.push(bend(), transition(), pipe(2));
      b.parts.push(pipe(2));
      c.parts.push({ ...bend(), dir: 'right', angle: '45' }, pipe(2));
      a.kids = [b, c];
      return a;
    };
  const pathName = (id: string) => (id ? id.split('').join('.') : 'М'),
    smallCode = (id: string) => (id ? 'В' + pathName(id) : 'М'),
    netFind = (n: any, id: string) => [...id].reduce((a, k) => a?.kids?.[Number(k) - 1], n),
    netWalk = (n: any, fn: any, id = '') => {
      fn(n, id);
      n.kids.forEach((x: any, i: number) => netWalk(x, fn, id + (i + 1)));
    },
    netEndSize = (n: any, to = n.parts.length) => n.parts.slice(0, to).reduce((s: any, t: any) => (t.type === 't' ? t : s), n),
    netVars = (g: any) => (g.shape === 'o' ? { shape: 'o', D: g.d } : { shape: 'r', A: g.d, B: g.h }),
    netSize = (o: any) => ({ shape: o.shape, d: o.d, h: o.h });
  function routeFields(v: any) {
    const x = v.feed || 'head',
      a: Fields[] = [sel('feed', 'Что известно', { head: 'Доступный напор', flow: 'Требуемый расход', curve: 'Характеристика вентилятора' })];
    if (x === 'curve') a.push(...fanFields());
    else a.push(x === 'flow' ? num('design', 'Общий расход', 'м³/ч', 3600, 0.001, 1e8) : num('head', 'Полный напор', 'Па', 150, 0.01, 1e5));
    a.push(
      num('vmax', 'Предел в каналах', 'м/с', 12, 0.1, 70),
      { network: true, k: 'net', d: sampleNetwork() },
      group('Воздух и стенки', true),
      ...airFields(),
      note('Для всей сети приняты одинаковые свойства воздуха и стенок. Указывайте внутренние размеры в миллиметрах.'),
    );
    return a;
  }
  const netPartName = (e: any) =>
    (
      ({
        start: 'Вход',
        fork: 'Выход тройника',
        s: 'Прямой участок',
        b: 'Отвод ' + e.t.angle + '°',
        t: 'Переход',
        k: 'Местное сопротивление',
        end: 'Выпуск',
      }) as Record<string, string>
    )[e.type];
  function partDetails(e: any) {
    if (e.type === 's') return show(e.t.len, 'м', 3);
    if (e.type === 'start') return 'Начало трассы';
    if (e.type === 'end' && e.t.outlet === 'free') return 'Свободный выпуск · ρv²/2';
    let s = 'ζ = ' + String(e.k).replace('.', ',') + ' · ручной ввод';
    if (e.type === 'b') s += ' · ' + directions[e.t.dir as keyof typeof directions].toLowerCase();
    if (e.type === 'b' && e.out.shape === 'o') s += ' · R/D ' + fmt(+e.t.rd);
    if (e.type === 't') s += e.t.ref === 'in' ? ' · по входу' : ' · по выходу';
    return s;
  }

  let activeLine = '',
    openPart = -1,
    insertAfter = 'end',
    historyNet: any[] = [],
    benchmark: any = null,
    mapWide = false;
  const cloneNet = (n: any) => JSON.parse(JSON.stringify(n));
  function resetRoute() {
    activeLine = '';
    openPart = -1;
    insertAfter = 'end';
    historyNet = [];
    benchmark = null;
    mapWide = false;
    sizeOpen = false;
    compareZone = '';
    proposal = null;
    validPlan = null;
    spaceMode = true;
    atlasMain?.home();
  }
  const itemType: Record<string, string> = { s: 'Прямой участок', t: 'Переход', k: 'Местное сопротивление', b: 'Отвод' },
    symbol: Record<string, string> = { s: 'straight', b: 'elbow', t: 'adapter', fork: 'tee', k: 'louvre' };
  icons.louvre = 'M4 5H28V27H4ZM5 11H27M5 16H27M5 21H27';
  function editorInput(o: any, i: number, k: any, label: string, u = '', type: Record<string, string> | null = null) {
    const attr = ' data-nf="' + i + '_' + k + '" id="n-' + i + '_' + k + '"',
      x = o[k];
    const control = type
      ? '<select' +
        attr +
        '>' +
        Object.entries(type)
          .sort(([a], [b]) => (k === 'rd' ? +a - +b : 0))
          .map(([a, b]) => '<option value="' + esc(a) + '" ' + (a === x ? 'selected' : '') + '>' + esc(b) + '</option>')
          .join('') +
        '</select>'
      : '<div class="control"><input inputmode="decimal" maxlength="17" autocomplete="off" ' +
        attr +
        ' value="' +
        esc(x) +
        '"><span>' +
        esc(u) +
        '</span></div>';
    return (
      '<label class="' +
      (type && Object.values(type).some((t) => t.length > 18) ? 'full' : '') +
      '"><span class="label">' +
      esc(label) +
      '</span>' +
      control +
      '</label>'
    );
  }
  function editorDims(g: any, i: number) {
    return (
      editorInput(g, i, 'shape', i < 0 ? 'Сечение на входе' : 'Сечение на выходе', '', { o: 'Круглое', r: 'Прямоугольное' }) +
      editorInput(g, i, 'd', g.shape === 'o' ? 'Диаметр' : 'Ширина', 'мм') +
      (g.shape === 'r' ? editorInput(g, i, 'h', 'Высота', 'мм') : '')
    );
  }
  function partFields(t: any, i: number, g: any) {
    const f = (key: string, name: string, unit = '', options: Record<string, string> | null = null) => editorInput(t, i, key, name, unit, options);
    if (t.type === 's') return f('len', 'Длина прямой', 'м');
    if (t.type === 'k')
      return (
        f('k', 'Коэффициент ζ') + '<p class="explain">Введите ζ из паспорта решётки, заслонки или другого элемента при скорости в этом сечении.</p>'
      );
    if (t.type === 't')
      return (
        editorDims(t, i) +
        f('k', 'Коэффициент ζ') +
        f('ref', 'Скорость для ζ', '', { out: 'На выходе', in: 'На входе' }) +
        '<p class="explain">Введите коэффициент перехода по проекту. Укажите сечение, к скорости в котором он относится.</p>'
      );
    return (
      f('angle', 'Угол', '', bendAngles) +
      editorInput({ ...t, dir: t.dir || (i % 2 ? 'left' : 'right') }, i, 'dir', 'Направление в 3D', '', directions) +
      (g.shape === 'o' ? f('rd', 'Радиус / диаметр', '', { '0.75': '0,75', '1': '1', '1.5': '1,5', '2': '2' }) : '') +
      f('k', 'Коэффициент ζ') +
      '<p class="explain">Введите ζ по проекту или паспорту отвода. Угол и радиус определяют геометрию. Сопротивление задаётся отдельно.</p>'
    );
  }
  function brief(t: any) {
    if (t.type === 's') return fmt(t.len, 3) + ' м';
    const coeff = String(t.k ?? '').trim() ? 'ζ ' + String(t.k).replace('.', ',') : 'нужен ζ';
    if (t.type === 'b') return t.angle + '° · ' + coeff;
    if (t.type === 't') return profileName(t) + ' мм · ' + coeff;
    return coeff;
  }
  function routeEditor(tree: any) {
    if (!netFind(tree, activeLine)) activeLine = '';
    const n = netFind(tree, activeLine),
      fork = n.kids.length > 0;
    let options = '';
    netWalk(tree, (a: any, id: string) => {
      options +=
        '<option value="' +
        id +
        '" ' +
        (id === activeLine ? 'selected' : '') +
        '>' +
        (a.roomTitle ? esc(a.roomTitle) + ' · ' : '') +
        lineLabel(id) +
        (a.kids.length ? ' · тройник' : ' · выход') +
        '</option>';
    });
    const select =
      '<div class="editLine"><div class="split"><b>Редактировать участок</b><button class="quiet" id="undoLine" ' +
      (!historyNet.length ? 'disabled' : '') +
      '>↶ Отменить шаг</button></div><select aria-label="Редактировать участок" id="whichLine">' +
      options +
      '</select></div>';
    let parts = n.parts
      .map(
        (t: any, i: number) =>
          '<div class="routeItem ' +
          (openPart === i ? 'expanded' : '') +
          '"><div class="itemTop"><button type="button" class="partToggle" data-part-toggle="' +
          i +
          '" aria-expanded="' +
          (openPart === i) +
          '"><i>' +
          icon(symbol[t.type]) +
          '</i><span><b>' +
          (i + 1) +
          '. ' +
          itemType[t.type] +
          '</b><small id="pdesc' +
          i +
          '">' +
          esc(brief(t)) +
          '</small></span><span class="partLive" id="plive' +
          i +
          '"></span><span class="chev">⌄</span></button></div>' +
          (openPart === i
            ? '<div class="subfields fields">' +
              partFields(t, i, netEndSize(n, i)) +
              '</div><div class="miniOps"><button data-step="up" ' +
              (!i ? 'disabled' : '') +
              '>↑ Выше</button><button data-step="down" ' +
              (i === n.parts.length - 1 ? 'disabled' : '') +
              '>↓ Ниже</button><button data-step="copy">Копия</button><button data-step="remove">Удалить</button></div>'
            : '') +
          '</div>',
      )
      .join('');
    const insert =
      '<div class="insert"><label><span>Добавить</span><select id="insertWhere" aria-label="Место вставки элемента">' +
      [
        ['end', fork ? 'Перед тройником' : 'В конец участка'],
        ['0', 'В начало участка'],
        ...n.parts.map((t: any, i: number) => [String(i + 1), 'После № ' + (i + 1) + ' · ' + itemType[t.type]]),
      ]
        .map(([code, q]) => '<option value="' + code + '" ' + (insertAfter === code ? 'selected' : '') + '>' + q + '</option>')
        .join('') +
      '</select></label><div class="newParts">' +
      Object.entries({ s: 'Прямая', b: 'Отвод', t: 'Переход', fork: 'Тройник', k: 'Прочее' })
        .map(
          ([k, title]) =>
            '<button type="button" data-append="' +
            k +
            '" title="Добавить · ' +
            title +
            '">' +
            icon(symbol[k]) +
            '<span>' +
            title +
            '</span></button>',
        )
        .join('') +
      '</div></div>';
    const tail = fork
      ? '<div class="forkEnd"><div class="split"><b>Тройник</b><button class="quiet danger" id="eraseFork">Убрать разветвление</button></div>' +
        editorInput({ ...n, dir: n.dir || 'right' }, -1, 'dir', 'Боковой отвод в 3D', '', directions) +
        '<div class="forkCards">' +
        n.kids
          .map(
            (a: any, i: number) =>
              '<button data-branch="' +
              activeLine +
              (i + 1) +
              '">' +
              lineLabel(activeLine + (i + 1)) +
              ' →<small id="kid' +
              i +
              '"></small></button>',
          )
          .join('') +
        '</div><p class="explain">Выберите ветвь для настройки её сечения и сопротивления тройника.</p></div>'
      : '<div class="endFields fields">' +
        editorInput(n, -1, 'outlet', 'Условие на выходе', '', { free: 'Свободно в большой объём', given: 'Задать ζ выпуска по проекту' }) +
        (n.outlet === 'given'
          ? editorInput(n, -1, 'exit', 'Суммарный ζ выпуска') +
            '<p class="explain">Введите полный коэффициент для конечного сечения из проекта или паспорта. Отдельно скоростной напор не прибавляется.'
          : '<p class="explain">При свободном выпуске в неподвижный воздух теряется весь скоростной напор ρv²/2. Для решётки или другого окончания выберите ввод ζ.') +
        '</p></div>';
    return (
      '<div id="netEditor" class="full"><div class="liveBand" id="liveBand"></div><div class="beginRoute"><button id="blankRoute" class="quiet">Начать с одной прямой</button><button class="quiet" id="pickSize">Изменить сечение</button></div>' +
      select +
      '<div class="fields branchDims">' +
      editorDims(n, -1) +
      (activeLine
        ? editorInput(n, -1, 'k', 'Тройник, ζ этой ветви') +
          '<p class="explain">Коэффициент от общего входа до этой ветви задайте по скорости сразу после тройника.</p>'
        : '') +
      '</div>' +
      insert +
      '<div class="partsList">' +
      parts +
      '</div>' +
      tail +
      '<div class="netInfo"><b>Геометрия примера условная.</b> Введите коэффициент местного сопротивления ζ каждого элемента из проекта или паспорта. Для тройника укажите ζ каждого выхода. Сверьте их при изменении размеров и расхода.</div></div>'
    );
  }
  function rememberNet() {
    historyNet.push({ n: cloneNet(val.net), id: activeLine, o: openPart });
    if (historyNet.length > 40) historyNet.shift();
    if ($('#undoLine')) $('#undoLine').disabled = false;
  }
  function routeBind() {
    const el = $('#netEditor');
    $('#whichLine').onchange = (e) => selectLine((e.target as Control).value, false);
    $('#insertWhere').onchange = (e) => {
      insertAfter = (e.target as Control).value;
    };
    el.onfocusin = (e: any) => {
      if ((e.target as Control).dataset.nf) (e.target as Control).dataset.edited = '';
    };
    el.oninput = (e) => {
      const input = e.target as Control,
        tag = input.dataset.nf;
      if (!tag || input.tagName !== 'INPUT') return;
      if (!input.dataset.edited) {
        rememberNet();
        input.dataset.edited = '1';
      }
      const [a, k] = tag.split('_'),
        n = netFind(val.net, activeLine),
        o = +a < 0 ? n : n.parts[+a];
      o[k] = input.value;
      if (+a >= 0) $('#pdesc' + a).textContent = brief(o);
      compute();
    };
    el.onchange = (e) => {
      const input = e.target as Control,
        tag = input.dataset.nf;
      if (!tag || input.tagName !== 'SELECT') return;
      const [a, k] = tag.split('_'),
        n = netFind(val.net, activeLine),
        o = +a < 0 ? n : n.parts[+a];
      rememberNet();
      o[k] = input.value;
      if (k === 'outlet') delete o.exit;
      if (['angle', 'rd', 'ref', 'shape'].includes(k) && 'k' in o) o.k = '';
      if (k === 'shape') {
        for (let j = Number(a) + 1; j < n.parts.length; j++) {
          const affected = n.parts[j];
          if (affected.type !== 's') affected.k = '';
          if (affected.type === 't') break;
        }
      }
      markup();
    };
  }
  function selectLine(id: string, focus = true) {
    if (!netFind(val.net, id)) return;
    activeLine = id;
    openPart = -1;
    insertAfter = 'end';
    markup();
    if (focus && window.innerWidth <= 820) $('#whichLine').scrollIntoView({ block: 'center' });
  }
  function branchSize(g: any, f: any) {
    const scaled = (x: any) => Math.max(1, Math.round(((Number(String(x).replace(',', '.')) || 300) * f) / 5) * 5);
    return { shape: g.shape, d: scaled(g.d), h: scaled(g.h) };
  }
  function routeAction(b: any) {
    const d = b.dataset;
    if ('need' in d) {
      const [id, tag] = d.need.split(':');
      activeLine = id;
      openPart = Number(tag.split('_')[0]);
      insertAfter = 'end';
      markup();
      const input = $('#n-' + tag);
      if (input) {
        input.scrollIntoView({ block: 'center' });
        input.focus({ preventScroll: true });
      }
      return true;
    }
    if (b.id === 'toRoute' && calc?.turned) {
      const g = active.shape === 'o' ? roundSize(active.D) : { shape: 'r', d: active.A, h: active.B };
      check(active.bends <= NET_MAX - 2, 'Для переноса оставьте не более 58 поворотов.');
      const obj = { ...line(400, active.len), ...g };
      for (let i = 0; i < active.bends; i++)
        obj.parts.push({ ...bend(), dir: i % 2 ? 'right' : 'left', angle: active.turn, rd: active.rd || '1.5', k: active.localK });
      if (active.localMode === 'given') {
        check(active.zeta <= 1000, 'Для переноса разбейте сумму ζ на элементы до 1 000.');
        obj.parts.push({ type: 'k', k: active.zeta });
      }
      if (defaults.route && !b.dataset.accept) {
        b.dataset.accept = 'yes';
        b.textContent = 'Заменить текущую трассу этим участком';
        info('В конструкторе уже есть трасса. Сохраните её или нажмите ещё раз для замены.');
        return true;
      }
      newDraft();
      defaults.route = {
        ...fresh(),
        mode: 'route',
        net: obj,
        feed: active.basis === 'pressure' ? 'head' : active.basis,
        head: active.head ?? 150,
        design: active.q ?? 3600,
        vmax: active.limit,
        rough: active.rough,
        air: active.air,
        nu: active.nu,
      };
      if (active.basis === 'curve') for (let k of ['q1', 'q2', 'p1', 'p2']) defaults.route[k] = active[k];
      resetRoute();
      changeMode('route');
      openSpatial();
      $('#workbench').scrollIntoView();
      info('Участок перенесён. В трассе дополнительно учтён свободный выпуск.');
      return true;
    }
    if (val.mode !== 'route') return false;
    if ('branch' in d) {
      selectLine(d.branch);
      return true;
    }
    if ('partToggle' in d) {
      openPart = openPart === +d.partToggle ? -1 : +d.partToggle;
      markup();
      return true;
    }
    if ('jumpPart' in d) {
      openPart = +d.jumpPart;
      markup();
      $('.routeItem.expanded')?.scrollIntoView({ block: 'center' });
      return true;
    }
    if (b.id === 'mapZoom') {
      mapWide = !mapWide;
      compute();
      return true;
    }
    if (b.id === 'compareRoute') {
      benchmark = benchmark ? null : calc ? { q: calc.net.q, p: calc.net.P, v: calc.net.vmax } : null;
      compute();
      return true;
    }
    if (b.id === 'undoLine') {
      const saved = historyNet.pop();
      if (saved) {
        if (saved.whole) {
          val = saved.whole;
          idx = -1;
        } else val.net = saved.n;
        activeLine = saved.id;
        openPart = saved.o;
        insertAfter = 'end';
        markup();
      }
      return true;
    }
    if (b.id === 'blankRoute') {
      rememberNet();
      newDraft();
      val.net = line(400, 6);
      selectLine('', false);
      $('#whichLine').scrollIntoView({ block: 'center' });
      return true;
    }
    const n = netFind(val.net, activeLine),
      list = n.parts;
    let count = 0,
      tips = 0;
    netWalk(val.net, (s: any) => {
      count += s.parts.length + (s.kids.length ? 1 : 0);
      if (!s.kids.length) tips++;
    });
    if (d.append) {
      const j = insertAfter === 'end' ? list.length : Math.min(list.length, +insertAfter),
        g = netEndSize(n, j);
      const fork = d.append === 'fork';
      check(count + (fork ? 3 : 1) <= NET_MAX, 'В трассе может быть до ' + NET_MAX + ' элементов.');
      if (fork) {
        let depth = 0;
        netWalk(n, (_: any, id: string) => {
          depth = Math.max(depth, id.length);
        });
        check(tips < NET_ENDS && activeLine.length + depth < NET_DEPTH, 'Достигнут предел разветвления. Доступно 12 выходов и 9 уровней.');
        rememberNet();
        const main = {
          ...line(300, 3),
          ...netSize(g),
          dir: n.dir || 'right',
          parts: list.splice(j),
          kids: n.kids,
          ...(n.outlet === 'given' ? { outlet: n.outlet, exit: n.exit } : {}),
        };
        if (!main.parts.length && !main.kids.length) main.parts = [pipe(3)];
        const side = { ...line(200, 4), ...branchSize(g, 0.7) };
        n.kids = [main, side];
        delete n.roomTitle;
        delete n.roomQ;
        delete n.roomGrill;
        n.dir = activeLine.length % 2 ? 'left' : 'right';
        delete n.exit;
        delete n.outlet;
        openPart = -1;
        insertAfter = 'end';
        markup();
        info(lineLabel(activeLine + '1') + ' продолжает трассу. ' + lineLabel(activeLine + '2') + ' отходит в сторону. Уточните коэффициенты.');
        return true;
      }
      rememberNet();
      const o =
        d.append === 's'
          ? pipe()
          : d.append === 'b'
            ? { ...bend(), dir: list.slice(0, j).filter((t: any) => t.type === 'b').length % 2 ? 'right' : 'left' }
            : d.append === 'k'
              ? fitting()
              : { ...transition(), ...branchSize(g, 0.8) };
      list.splice(j, 0, o);
      openPart = j;
      insertAfter = 'end';
      markup();
      $('.routeItem.expanded')?.scrollIntoView({ block: 'nearest' });
      return true;
    }
    if (b.id === 'eraseFork' && n.kids.length) {
      rememberNet();
      const a = n.kids[0],
        g = netEndSize(n);
      if (a.shape !== g.shape || a.d != g.d || (a.shape === 'r' && a.h != g.h)) list.push({ ...transition(), ...netSize(a) });
      list.push(...a.parts);
      n.dir = a.dir || 'right';
      n.kids = a.kids;
      delete n.roomTitle;
      delete n.roomQ;
      delete n.roomGrill;
      if (!a.kids.length) {
        if (a.roomTitle) {
          n.roomTitle = a.roomTitle;
          n.roomQ = a.roomQ;
          if (a.roomGrill) n.roomGrill = a.roomGrill;
        }
        n.outlet = a.outlet;
        if (a.outlet === 'given') n.exit = a.exit;
        else delete n.exit;
      }
      openPart = -1;
      insertAfter = 'end';
      markup();
      info('Сохранено первое направление. При смене сечения уточните ζ перехода. Действие можно отменить.');
      return true;
    }
    if (d.step && list[openPart]) {
      check(d.step !== 'copy' || count < NET_MAX, 'В трассе может быть до ' + NET_MAX + ' элементов.');
      rememberNet();
      const j = openPart;
      if (d.step === 'remove') {
        list.splice(j, 1);
        openPart = -1;
      } else if (d.step === 'copy') {
        list.splice(j + 1, 0, { ...list[j] });
        openPart++;
      } else {
        const pos = j + (d.step === 'up' ? -1 : 1);
        if (pos >= 0 && pos < list.length) {
          [list[j], list[pos]] = [list[pos], list[j]];
          openPart = pos;
        }
      }
      insertAfter = 'end';
      markup();
      return true;
    }
    return false;
  }

  // Interactive schematic. Geometry is symbolic, line widths reflect the flow.
  function networkMap(m: any, limit: number) {
    const W = 194,
      H = 108,
      stepX = 249,
      stepY = 132,
      offset = 24;
    let leaves = 0,
      depth = 0,
      bars = '',
      nodes = '';
    function layout(a: any) {
      const d = a.id.length;
      depth = Math.max(depth, d);
      if (a.kids.length) {
        a.kids.forEach(layout);
        a.y = (a.kids[0].y + a.kids[1].y) / 2;
      } else a.y = H / 2 + leaves++ * stepY + 9;
      a.x = d * stepX + offset;
    }
    layout(m.root);
    const w = 2 * offset + depth * stepX + W,
      h = (leaves - 1) * stepY + H + 18;
    function link(d: any, ratio: any, color: string) {
      let size = 5 + 9 * Math.sqrt(ratio);
      return (
        '<path d="' +
        d +
        '" stroke="#c4d6dd" stroke-width="' +
        (size + 4) +
        '" stroke-linejoin="round" fill="none"/><path d="' +
        d +
        '" stroke="' +
        color +
        '" stroke-width="' +
        size +
        '" stroke-linejoin="round" fill="none"/>'
      );
    }
    for (const a of m.lines) {
      const l = a.x,
        y = a.y,
        r = l + W,
        act = a.id === activeLine,
        high = a.hi > limit + 1e-6,
        color = high ? '#b45925' : act ? '#136382' : '#31816a',
        sz = a.input.text === a.output.text ? a.output.text : a.input.text + ' → ' + a.output.text;
      if (!a.id) bars += link('M1 ' + y + 'H' + l, 1, '#297594');
      if (a.kids.length) {
        const joint = r + stepX / 2 - W / 2;
        for (let k of a.kids) bars += link('M' + joint + ' ' + y + 'V' + k.y + 'H' + k.x, k.q / m.q, k.hi > limit + 1e-6 ? '#d88650' : '#69aab5');
        bars += link('M' + r + ' ' + y + 'H' + joint, a.q / m.q, '#34839c') + circle(joint, y, 6, 'white', '#2c7086', 3);
      } else
        bars += link('M' + r + ' ' + y + 'h16', a.q / m.q, color) + '<path d="M' + (r + 12) + ' ' + (y - 9) + 'l11 9-11 9Z" fill="' + color + '"/>';
      const label = lineLabel(a.id),
        flow = show(a.q, 'м³/ч', 1),
        vel = show(a.hi, 'м/с', 2),
        stats = show(a.p, 'Па', 1);
      const at = (txt: string, top: any, size: any, cls: string) =>
        '<span class="' +
        cls +
        '" style="font-size:' +
        Math.min(size, Math.max(10, 160 / (String(txt).length * 0.6))) +
        'px">' +
        esc(txt) +
        '</span>';
      nodes +=
        '<button class="netNode ' +
        (high ? 'high' : '') +
        '" data-branch="' +
        a.id +
        '" aria-pressed="' +
        act +
        '" style="left:' +
        l +
        'px;top:' +
        (y - H / 2) +
        'px;width:' +
        W +
        'px;height:' +
        H +
        'px" aria-label="Открыть ' +
        esc(label) +
        ', ' +
        esc(flow) +
        '"><span class="nodeTitle"><b>' +
        label +
        '</b><span>' +
        (a.kids.length ? 'Тройник' : 'Выход') +
        '</span></span>' +
        at(sz + ' мм', 0, 12, 'nodeSize') +
        at(flow, 0, 19, 'nodeFlow') +
        '<span class="nodeFoot"><b>' +
        vel +
        '</b><span>' +
        stats +
        '</span></span></button>';
    }
    return (
      '<div class="mapWindow" tabindex="0" aria-label="Схема сети. Выберите ветвь для изменения"><div class="mapPaper" style="width:' +
      w +
      'px;height:' +
      h +
      'px"><svg viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" width="' +
      w +
      '" height="' +
      h +
      '" aria-hidden="true">' +
      bars +
      '</svg>' +
      nodes +
      '</div></div>'
    );
  }
  const switchBranch = (a: any, txt: string) =>
    '<button data-branch="' + a.id + '" aria-pressed="' + (activeLine === a.id) + '">' + esc(txt) + '</button>';
  function routeGraphic(m: any, v: any) {
    const a = m.lines.find((a: any) => a.id === activeLine) || m.root;
    const more = m.tips.length > 1,
      hot = m.vmax > v.vmax + 1e-6;
    const t =
      '<div class="netOverview"><span>' +
      (more ? 'От входа к выходам' : 'От входа до выпуска') +
      '</span><button class="quiet" id="mapZoom" hidden>Вся схема</button><span class="' +
      (hot ? 'hot' : 'ok') +
      '">' +
      ('В каналах до ' + show(m.vmax, 'м/с') + ' · ' + (hot ? 'выше порога ' : 'порог ') + show(v.vmax, 'м/с')) +
      '</span></div>';
    const bands = '<div class="netTabs">' + m.lines.map((l: any) => switchBranch(l, lineLabel(l.id))).join('') + '</div>';
    return (
      t +
      networkMap(m, v.vmax) +
      (more ? bands : '') +
      '<p class="mapNote">На каждом участке показаны расход, максимальная скорость и потери полного давления. ' +
      (more ? 'Выберите ветвь на схеме.' : 'Добавьте тройник, чтобы разделить поток.') +
      '</p>'
    );
  }
  function selectedDetails(m: any, limit: number) {
    const a = m.lines.find((l: any) => l.id === activeLine) || m.root;
    function row(e: any, j: number) {
      const name = e.i >= 0 ? e.i + 1 + '. ' + netPartName(e) : netPartName(e);
      let desc = e.type === 't' ? e.inlet.text + ' → ' + e.out.text : e.out.text;
      const values = [show(e.vel, 'м/с', 2), show(e.dp, 'Па', 2)];
      return (
        '<div class="pieceRow ' +
        (e.vel > limit + 1e-6 ? 'over ' : '') +
        (e.i >= 0 && e.i === openPart ? 'picked' : '') +
        '"><div>' +
        (e.i >= 0 ? '<button data-jump-part="' + e.i + '">' + esc(name) + '</button>' : '<b>' + esc(name) + '</b>') +
        '<small>' +
        esc(desc) +
        ' мм' +
        (e.type === 'start' ? '' : ' · ' + esc(partDetails(e))) +
        '</small></div><div>' +
        esc(values[0]) +
        '</div><div>' +
        esc(values[1]) +
        '</div></div>'
      );
    }
    return (
      '<div class="lineTable"><div class="split"><b>' +
      lineLabel(a.id) +
      '</b><b>' +
      show(a.q, 'м³/ч', 1) +
      '</b></div><div class="pieceRow titles"><span>Элемент</span><span>Скорость</span><span>Потери</span></div>' +
      a.parts.map(row).join('') +
      '<div class="lineTotal"><span>Потери на участке</span><b>' +
      show(a.p, 'Па') +
      '</b></div></div>'
    );
  }
  function benchmarkBox(m: any) {
    const diff = (x: any, y: any, u: any) => {
      let d = x - y;
      return (d >= 0.005 ? '+' : '') + show(Math.abs(d) < 0.005 ? 0 : d, u);
    };
    return (
      '<div class="netDelta"><button class="quiet" id="compareRoute">' +
      (benchmark ? 'Снять сравнение' : 'Зафиксировать для сравнения') +
      '</button>' +
      (benchmark
        ? '<div>Было ' +
          show(benchmark.q, 'м³/ч', 1) +
          ' при ' +
          show(benchmark.p, 'Па', 1) +
          '</div><b>Изменение расхода ' +
          diff(m.q, benchmark.q, 'м³/ч') +
          ' (' +
          diff((m.q / benchmark.q) * 100, 100, '%') +
          ')</b><div>Напор ' +
          diff(m.P, benchmark.p, 'Па') +
          ' · макс. скорость ' +
          diff(m.vmax, benchmark.v, 'м/с') +
          '</div>'
        : '<span>Покажет разницу после изменения трассы.</span>') +
      '</div>'
    );
  }
  function routeCalc(v: any, quiet = false) {
    const m: ReturnType<typeof netSolve> & { limitError?: string } = netSolve(v, netBuild(v));
    let cap = null;
    try {
      cap = netSolve(v, netBuild(v), 'cap');
    } catch (err: any) {
      m.limitError = err.message;
    }
    const flow = v.feed === 'flow',
      curve = v.feed === 'curve',
      hot = m.vmax > v.vmax + 1e-6;
    let rows = [
      flow ? metric('Заданный расход', m.q, 'м³/ч') : metric(curve ? 'Напор в рабочей точке' : 'Доступный напор', m.P, 'Па'),
      metric('Максимальная скорость', m.vmax, 'м/с', 3),
      metric('Предел расхода по скорости', cap ? cap.q : 'Вне диапазона', cap ? 'м³/ч' : ''),
      metric('Участок на пределе скорости', cap ? lineLabel(cap.hot!) : '—'),
    ];
    if (!flow && cap)
      rows.push(
        metric('С учётом ограничения скорости', Math.min(m.q, cap.q), 'м³/ч'),
        metric('Доля расхода при заданном пределе в каналах', 100 * Math.min(1, cap.q / m.q), '%'),
      );
    if (cap && flow)
      rows.push(
        metric('Напор на пределе скорости', cap.P, 'Па'),
        metric(hot ? 'Превышение расхода' : 'Запас расхода', Math.abs(cap.q - m.q), 'м³/ч'),
      );
    rows.push(
      metric('Скорость на входе', m.root.q / m.root.input.unit, 'м/с', 3),
      metric('Длина прямых участков', m.len, 'м', 3),
      metric('Тройники', m.tips.length - 1, 'шт.'),
      metric('Число выходов', m.tips.length, 'шт.'),
    );
    const note =
      (hot ? 'Скорость превышена. Чтобы удержать заданный предел, уменьшите расход или увеличьте сечение. ' : '') +
      (cap
        ? 'Предел по скорости рассчитан для этой конфигурации с регулированием подачи. '
        : 'Предел по скорости не рассчитан. ' + m.limitError + ' ') +
      'Все выпуски ведут в зоны с одинаковым давлением. Коэффициенты ζ вводятся вручную и считаются постоянными. При свободном выпуске рассеивается скоростной напор ρv²/2. Для другого окончания берётся только введённый ζ выпуска.';
    const outlets = m.tips
      .map(
        (a) =>
          '<div>' +
          switchBranch(a, lineLabel(a.id)) +
          '<span>' +
          show(a.q, 'м³/ч', 1) +
          '</span><span>' +
          show((a.q / m.q) * 100, '%', 1) +
          '</span></div>',
      )
      .join('');
    const outletInfo =
      m.tips.length < 2
        ? ''
        : '<div class="outlets"><b>Распределение по выходам</b>' +
          outlets +
          '<div><b>Сумма</b><b>' +
          show(m.q, 'м³/ч', 1) +
          '</b><b>100 %</b></div></div>';
    const largest = m.peak
      ? '<p class="largest">Наибольшие потери на одном элементе составляют <b>' +
        show(m.loss, 'Па') +
        '</b>. ' +
        lineLabel(m.peak.id) +
        ' · ' +
        netPartName(m.peak.e).toLowerCase() +
        '.</p>'
      : '';
    return {
      ...card(
        'Трасса ' + m.root.input.text + ' мм · ' + fmt(m.len, 3) + ' м · выходов ' + m.tips.length,
        flow ? metric('Требуемый полный напор', m.P, 'Па') : metric(curve ? 'Расход в рабочей точке' : 'Пропускная способность', m.q, 'м³/ч'),
        rows,
        note,
        quiet ? '' : routeGraphic(m, v),
        quiet ? '' : largest + outletInfo,
      ),
      net: m,
      cap,
      chart: true,
    };
  }
  function routePaint(r: any) {
    if (val.mode !== 'route') return;
    const band = $('#liveBand');
    for (const s of $$('.partLive,.forkCards small')) s.textContent = '';
    if (!r) {
      if (band) band.textContent = 'Расчёт приостановлен. Проверьте значения.';
      return;
    }
    const m = r.net,
      a = m.lines.find((t: any) => t.id === activeLine) || m.root;
    const displayedSpeed = a.id ? a.hi : m.vmax;
    if (band)
      band.innerHTML =
        '<div><small>Общий расход</small><b>' +
        show(m.q, 'м³/ч', 1) +
        '</b></div><div><small>' +
        (a.id ? lineLabel(a.id) : 'Полный напор') +
        '</small><b>' +
        (a.id ? show(a.q, 'м³/ч', 1) : show(m.P, 'Па', 1)) +
        '</b></div><div class="' +
        (displayedSpeed > active.vmax + 1e-6 ? 'hot' : '') +
        '"><small>' +
        (a.id ? 'Макс. в ветви' : 'Макс. в сети') +
        '</small><b>' +
        show(displayedSpeed, 'м/с') +
        '</b></div>';
    a.kids.forEach((b: any, i: number) => {
      let el = $('#kid' + i);
      if (el) el.textContent = show(b.q, 'м³/ч', 1) + ' · ' + show(b.hi, 'м/с');
    });
    for (const e of a.parts)
      if (e.i >= 0) {
        const el = $('#plive' + e.i);
        if (el)
          el.innerHTML =
            '<b class="' + (e.vel > active.vmax + 1e-6 ? 'hot' : '') + '">' + show(e.vel, 'м/с') + '</b><small>' + show(e.dp, 'Па') + '</small>';
      }
    $('#primary').insertAdjacentHTML('afterend', benchmarkBox(m) + selectedDetails(m, active.vmax));
    const win = $('.mapWindow');
    positionNetwork(win, m);
    if (typeof setUpRoute === 'function') setUpRoute(r);
    const tab = $('.netTabs button[aria-pressed=true]');
    if (tab) {
      tab.parentElement!.scrollLeft = tab.offsetLeft - tab.parentElement!.offsetLeft - 5;
    }
  }
  function routeReport(m: any) {
    const rows = [];
    for (let a of m.lines)
      for (const e of a.parts)
        rows.push([
          lineLabel(a.id),
          (e.i >= 0 ? e.i + 1 + '. ' : '') + netPartName(e),
          e.type === 't' ? e.inlet.text + ' → ' + e.out.text : e.out.text,
          partDetails(e),
          e.type === 's' ? e.t.len : '',
          a.q,
          e.vin,
          e.vel,
          e.dp,
          e.total,
          Math.round(e.re),
          e.lambda ?? '',
          e.type === 's' || e.type === 'start' || e.k == null ? '' : e.k,
        ]);
    for (const a of m.lines)
      if (a.kids.length) {
        let i = rows.findLastIndex((r) => r[0] === lineLabel(a.id));
        if (i >= 0) rows[i][3] += ' · тройник ' + directions[a.parts[0].t.dir as keyof typeof directions].toLowerCase();
      }
    return rows;
  }
  function routePrint(t: any, i: number, row: any, solo: boolean) {
    const m = t.r.net;
    const table = routeReport(m)
      .map(
        (a) =>
          '<tr>' +
          [a[0], a[1] + ' · ' + a[3], a[2], fmt(a[5], 2), fmt(a[7], 3), fmt(a[8], 3), fmt(a[9], 3)].map((s) => '<td>' + esc(s) + '</td>').join('') +
          '</tr>',
      )
      .join('');
    return (
      '<article class="netPrint long"><h3>' +
      (i + 1) +
      '. ' +
      esc(t.r.name) +
      '</h3>' +
      (solo ? svgTree(m, t.v.vmax) : '') +
      '<div class="columns"><table>' +
      detail(t).map(row).join('') +
      '</table><table>' +
      results(t).map(row).join('') +
      '</table></div>' +
      roomCheckTable(m) +
      '<table class="netRows"><thead><tr><th>Участок</th><th>Элемент</th><th>Сечение, мм</th><th>Расход, м³/ч</th><th>Скорость, <br>м/с</th><th>Потери, Па</th><th>От входа, Па</th></tr></thead><tbody>' +
      table +
      '</tbody></table><p>Скорость приведена после элемента. В последнем столбце указаны суммарные потери от входа по пути к этой точке.</p><p>' +
      esc(t.r.note) +
      '</p></article>'
    );
  }
  function routeExcel(list: any, sheets: any) {
    const data = [
      [
        '№',
        'Участок',
        'Элемент',
        'Сечение, мм',
        'Параметры',
        'Длина, м',
        'Расход, м³/ч',
        'До, м/с',
        'После, м/с',
        'Потери, Па',
        'От входа, Па',
        'Число Рейнольдса',
        'Коэффициент Дарси',
        'Введённый ζ',
      ],
    ];
    const tips = [['№', 'Путь до выпуска', 'Конечное сечение, мм', 'Расход, м³/ч', 'Доля, %', 'Скорость, м/с', 'Потери по пути, Па']];
    list.forEach((t: any, i: number) => {
      if (!t.r.net) return;
      const m = t.r.net;
      for (let a of routeReport(m)) data.push([i + 1, ...a]);
      for (let a of m.tips) tips.push([i + 1, lineLabel(a.id), a.output.text, a.q, (100 * a.q) / m.q, a.q / a.output.unit, a.total]);
    });
    const rooms = [
      [
        '№',
        'Комната',
        'Ветвь',
        'Цель, м³/ч',
        'Расчёт, м³/ч',
        'Разница, м³/ч',
        'Скорость в ветви, максимум, м/с',
        'Свободное сечение решётки, см²',
        'На решётке по расчёту сети, м/с',
      ],
    ];
    list.forEach((t: any, i: number) =>
      t.r.net?.tips.forEach((a: any) => {
        if (a.roomTitle)
          rooms.push([
            i + 1,
            a.roomTitle,
            lineLabel(a.id),
            a.roomQ,
            a.q,
            a.q - a.roomQ,
            a.hi,
            a.roomGrill || '',
            a.roomGrill ? (a.q * 10000) / (3600 * a.roomGrill) : '',
          ]);
      }),
    );
    if (rooms.length > 1) sheets.push(['Комнаты', rooms, [6, 32, 23, 18, 20, 20, 38, 36, 36]]);
    if (data.length > 1) {
      sheets.push(['Трасса', data, [6, 20, 25, 25, 48, 13, 18, 15, 16, 16, 17, 19, 20, 17]]);
      sheets.push(['Выходы', tips, [6, 27, 25, 19, 14, 17, 22]]);
    }
  }

  // Vertical projection for the narrow layout. Two terminals fit even at 320 px.
  function compactMap(m: any, limit: number, width: number) {
    const W = Math.max(116, Math.min(174, Math.floor((width - 22) / Math.min(3, Math.max(2, m.tips.length))))),
      H = 113,
      X = W + 12,
      Y = 150;
    let leaves = 0,
      depth = 0,
      lines = '',
      items = '';
    function place(a: any) {
      depth = Math.max(depth, a.id.length);
      if (a.kids.length) {
        a.kids.forEach(place);
        a.sx = (a.kids[0].sx + a.kids[1].sx) / 2;
      } else a.sx = W / 2 + 5 + leaves++ * X;
      a.sy = 18 + a.id.length * Y;
    }
    place(m.root);
    const w = 10 + (leaves - 1) * X + W,
      h = H + depth * Y + 38;
    const pipeD = (d: any, size: any) => '<path d="' + d + '" fill="none" stroke="#6ca6b4" stroke-width="' + size + '" stroke-linejoin="round"/>';
    for (let a of m.lines) {
      const x = a.sx,
        y = a.sy,
        b = y + H,
        act = a.id === activeLine,
        high = a.hi > limit + 1e-6;
      if (!a.id) lines += pipeD('M' + x + ' 0V' + y, 10);
      if (a.kids.length) {
        for (const k of a.kids) lines += pipeD('M' + x + ' ' + b + 'v18H' + k.sx + 'V' + k.sy, 4 + 5 * Math.sqrt(k.q / m.q));
        lines += circle(x, b + 18, 4, 'white', '#1c6a86', 2);
      } else lines += pipeD('M' + x + ' ' + b + 'v11', 7) + '<path d="M' + (x - 8) + ' ' + (b + 9) + 'h16l-8 9Z" fill="#428b93"/>';
      const t = lineLabel(a.id),
        txt = a.input.text === a.output.text ? a.output.text : a.input.text + ' → ' + a.output.text;
      items +=
        '<button class="netNode ' +
        (high ? 'high' : '') +
        '" data-branch="' +
        a.id +
        '" aria-pressed="' +
        act +
        '" style="width:' +
        W +
        'px;height:' +
        H +
        'px;left:' +
        (x - W / 2) +
        'px;top:' +
        y +
        'px" aria-label="' +
        esc(t + ' · ' + txt + ' мм, ' + show(a.q, 'м³/ч', 1)) +
        '"><span class="nodeTitle">' +
        t +
        '</span><span class="nodeSize">' +
        txt +
        ' мм</span><span class="nodeFlow">' +
        show(a.q, 'м³/ч', 1) +
        '</span><span class="nodeFoot"><b>' +
        show(a.hi, 'м/с') +
        '</b><span>' +
        show(a.p, 'Па', 1) +
        '</span></span></button>';
    }
    return (
      '<div class="mapPaper stackNet" style="height:' +
      h +
      'px;width:' +
      w +
      'px"><svg width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" aria-hidden="true">' +
      lines +
      '</svg>' +
      items +
      '</div>'
    );
  }
  function positionNetwork(win: HTMLElement, m: any) {
    if (!win?.isConnected || !win.clientWidth) return;
    if (win.clientWidth < 500) win.innerHTML = compactMap(m, active.vmax, win.clientWidth);
    else if (win.querySelector<Control>('.stackNet')) {
      const holder = document.createElement('div');
      holder.innerHTML = networkMap(m, active.vmax);
      win.replaceChildren(holder.querySelector<Control>('.mapPaper')!);
    }
    const paper = win.querySelector<Control>('.mapPaper');
    paper!.style.zoom = '1';
    const factor = Math.min(1, (win.clientWidth - 2) / paper!.offsetWidth);
    const zoom = mapWide ? Math.min(factor, 492 / paper!.offsetHeight) : Math.max(win.clientWidth < 500 && m.tips.length <= 3 ? 0.66 : 0.74, factor);
    paper!.style.zoom = String(zoom);
    win.style.maxHeight = (mapWide ? 512 : win.clientWidth < 500 ? 450 : 432) + 'px';
    const switchButton = $('#mapZoom');
    if (switchButton) {
      switchButton.hidden =
        !mapWide && paper!.offsetWidth * zoom <= win.clientWidth && paper!.offsetHeight * zoom <= (win.clientWidth < 500 ? 435 : 410);
      switchButton.textContent = mapWide ? 'Крупнее' : 'Вся схема';
    }
    const node = win.querySelector<HTMLElement>('.netNode[aria-pressed=true]');
    if (node) {
      win.scrollLeft = Math.max(0, (node.offsetLeft + node.offsetWidth / 2) * zoom - win.clientWidth / 2);
      win.scrollTop = Math.max(0, (node.offsetTop + node.offsetHeight / 2) * zoom - win.clientHeight / 2);
    }
    const isWide = win.scrollWidth > win.clientWidth + 1,
      isTall = win.scrollHeight > win.clientHeight + 1;
    const el = $('.mapNote');
    if (el)
      el.textContent =
        'На схеме указаны расход, максимальная скорость и потери давления каждого участка. ' +
        (isWide || isTall
          ? 'Прокрутите схему или выберите ветвь кнопкой.'
          : m.tips.length > 1
            ? 'Нажмите на ветвь, чтобы изменить её.'
            : 'Добавьте тройник для разделения потока.');
  }
  if (typeof window !== 'undefined')
    window.addEventListener('resize', () => {
      if (val.mode === 'route' && calc?.net) positionNetwork($('.mapWindow'), calc.net);
    });

  function svgTree(m: any, limit: number) {
    const W = 168,
      H = 59,
      X = 200,
      Y = 72;
    let leaves = 0,
      depth = 0,
      links = '',
      boxes = '';
    function place(a: any) {
      depth = Math.max(depth, a.id.length);
      if (a.kids.length) {
        a.kids.forEach(place);
        a.py = (a.kids[0].py + a.kids[1].py) / 2;
      } else a.py = H / 2 + 2 + leaves++ * Y;
      a.px = 5 + a.id.length * X;
    }
    place(m.root);
    const w = W + depth * X + 10,
      h = H + (leaves - 1) * Y + 4;
    const textLine = (x: any, y: any, s: any, size: any, color: string) =>
      '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + color + '" font-family="Arial, sans-serif">' + esc(s) + '</text>';
    for (let a of m.lines) {
      for (let t of a.kids) links += '<path d="M' + (a.px + W) + ' ' + a.py + 'h16V' + t.py + 'h16" fill="none" stroke="#6597ac" stroke-width="3"/>';
      const c = a.hi > limit + 1e-6 ? '#9f4b16' : '#185e77',
        x = a.px,
        y = a.py;
      let t0 = lineLabel(a.id) + ' · ' + a.input.text,
        t1 = show(a.q, 'м³/ч', 1),
        t2 = show(a.hi, 'м/с', 2) + '  ·  ' + show(a.p, 'Па', 1);
      boxes +=
        rect(x, y - H / 2, W, H, '#edf6fa', c, 6) +
        textLine(x + 9, y - 12, t0, Math.min(12, 240 / t0.length), c) +
        textLine(x + 9, y + 4, t1, 14, '#152f40') +
        textLine(x + 9, y + 20, t2, Math.min(12, 250 / t2.length), c);
    }
    return (
      '<div class="printedMap"><svg viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Схема распределения расходов">' +
      links +
      boxes +
      '</svg><small>На схеме указаны входное сечение в мм, расход, максимальная скорость и потери каждого участка. Потери по параллельным ветвям не суммируются.</small></div>'
    );
  }

  // Solid geometry in local frames (tangent, width axis, height axis).
  // Each surface has an object index for depth-correct selection.
  function routeMesh(m: any, actual: any) {
    const A = (a: any, b: any) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
      S = (a: any, b: any) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      M = (a: any, k: any) => [a[0] * k, a[1] * k, a[2] * k],
      dot = (a: any, b: any) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      N = (a: any) => M(a, 1 / (Math.hypot(...a) || 1)),
      cross = (a: any, b: any) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      V = (p: any, t: any, d: any) => A(p, M(t, d)),
      mix = (a: any, b: any, t: any) => V(a, S(b, a), t),
      { PI, sin, cos, max, min } = Math;
    const rings: any[] = [],
      faces: any[] = [],
      owners: any[] = [],
      tags: any[] = [],
      arrows: any[] = [],
      joints = [],
      edges: any[] = [];
    const side = m.pieces > 35 ? 16 : 32;
    let index = 0;
    function size(g: any) {
      const a = (g.shape === 'o' ? g.D : g.A) / 1000,
        b = (g.shape === 'o' ? g.D : g.B) / 1000;
      const w = (x: any) => (actual ? x : 0.73 * Math.pow(x / 0.4, 0.58));
      return { a: w(a), b: w(b), o: g.shape === 'o', g };
    }
    function frame(f: any, d: any) {
      let u = d === 'up' ? f.b : d === 'down' ? M(f.b, -1) : d === 'right' ? M(f.u, -1) : f.u;
      return { t: f.t, u, b: cross(f.t, u) };
    }
    function turn(f: any, deg: any) {
      let co = cos(deg),
        si = sin(deg);
      return { t: A(M(f.t, co), M(f.u, si)), u: S(M(f.u, co), M(f.t, si)), b: f.b };
    }
    function after(f: any, k: any) {
      return k === 'right'
        ? { t: f.t, u: M(f.u, -1), b: f.b.map((x: any) => -x) }
        : k === 'up'
          ? { t: f.t, u: M(f.b, -1), b: f.u }
          : k === 'down'
            ? { t: f.t, u: f.b, b: M(f.u, -1) }
            : f;
    }
    function ring(p: any, f: any, s: any, width = 1, skew = 0) {
      const unit = [],
        verts = [],
        normals = [];
      for (let j = 0; j < side; j++) {
        const th = (j / side + 0.125) * 2 * PI;
        let x = cos(th),
          y = sin(th),
          k = s.o ? 1 : 1 / max(Math.abs(x), Math.abs(y));
        const u = x * k * s.a * 0.5 * width,
          v = y * k * s.b * 0.5 * width;
        const q = V(V(V(p, f.u, u), f.b, v), f.t, skew * u);
        unit.push([u, v]);
        verts.push(q);
        normals.push(N(A(M(f.u, x / s.a), M(f.b, y / s.b))));
      }
      const r = { verts, normals, s, f, p };
      rings.push(r);
      return r;
    }
    function between(l: any, r: any, mat = 0) {
      for (let j = 0; j < side; j++) {
        const k = (j + 1) % side;
        const a = l.verts[j],
          b = l.verts[k],
          c = r.verts[k],
          d = r.verts[j];
        let n = N(cross(S(b, a), S(d, a)));
        if (!l.s.o && !r.s.o) {
          faces.push([a, b, c, n, n, n, mat, index], [a, c, d, n, n, n, mat, index]);
          if (j % (side / 4) === 0) edges.push([a, d]);
        } else {
          const corrected = (r: any, i: number, other: any) => {
            let h = r.s.o ? r.normals[i] : n;
            if (l.s !== r.s) {
              const tg = N(S(other.verts[i], r.verts[i]));
              h = N(S(h, M(tg, dot(h, tg))));
            }
            return h;
          };
          const na = corrected(l, j, r),
            nb = corrected(l, k, r),
            nc = corrected(r, k, l),
            nd = corrected(r, j, l);
          faces.push([a, b, c, na, nb, nc, mat, index], [a, c, d, na, nc, nd, mat, index]);
        }
      }
    }
    function pipeSurface(p: any, q: any, f: any, a: any, b = a, m = 0) {
      between(ring(p, f, a), ring(q, f, b), m);
    }
    function collar(p: any, f: any, s: any, mat = 1, r = 0.045) {
      const w = min(s.a, s.b) * r,
        k = s.o ? 1.065 : 1.075;
      const rs = [
        [-1, 1.001],
        [-0.72, k],
        [0.72, k],
        [1, 1.001],
      ].map(([d, a]) => ring(V(p, f.t, w * d), f, s, a));
      between(rs[0], rs[1], 2);
      between(rs[1], rs[2], mat);
      between(rs[2], rs[3], 2);
    }
    function own(a: any, e: any) {
      index = owners.length;
      owners.push({ id: a.id, i: e.i, name: netPartName(e), speed: e.vel, q: a.q, p: e.dp, dim: e.out.text, part: e.type });
    }
    function endPoint(p: any, f: any, s: any, inlet: any) {
      const e = inlet ? 1 : -1;
      const r = ring(p, f, s, 0.96),
        back = ring(V(p, f.t, e * 0.18 * min(s.a, s.b)), f, s, 0.975);
      between(r, back, 4);
      const n = M(f.t, -e);
      for (let j = 0; j < side; j++) {
        const k = (j + 1) % side;
        faces.push([back.p, back.verts[j], back.verts[k], n, n, n, 4, index]);
      }
      collar(p, f, s, 1, 0.055);
    }
    function build(a: any, p: any, f: any) {
      const start = a.parts[0],
        dir = start.t.dir || 'right';
      let s = size(a.input);
      own(a, start);
      if (!a.id) {
        tags.push({ p, title: m.exhaust ? 'К вентилятору' : 'Вход', desc: a.input.text + ' мм', i: index, id: a.id, vel: start.vel });
        endPoint(p, f, s, true);
      }
      let prev = p;
      for (const e of a.parts) {
        if (e.type === 'start' || e.type === 'fork' || e.type === 'end') continue;
        own(a, e);
        const t = e.t,
          w = max(s.a, s.b),
          scale = min(s.a, s.b);
        if (t.type === 's') {
          const l = actual ? t.len : max(1.16, min(8, 1.05 + Math.pow(t.len, 0.74)));
          const q = V(p, f.t, l);
          pipeSurface(p, q, f, s);
          if (l > 3.9 * scale && m.pieces < 34) collar(mix(p, q, 0.47), f, s, 1, 0.019);
          if (l > 1.9 * w && (m.exhaust || m.pieces <= 25)) arrows.push({ p: mix(p, q, m.exhaust ? 0.4 : 0.7), f, s, i: index });
          p = q;
        } else if (t.type === 'b') {
          const dir = t.dir || 'left',
            basis = frame(f, dir),
            th = (+t.angle * PI) / 180;
          const vertical = ['up', 'down'].includes(dir);
          const bs = vertical ? { ...s, a: s.b, b: s.a } : s;
          const radius = bs.a * Number(t.rd);
          const newF = turn(basis, th);
          if (s.o) {
            const steps = max(5, Math.ceil(t.angle / (m.pieces > 25 ? 12 : 6)));
            let row = ring(p, basis, bs);
            for (let j = 1; j <= steps; j++) {
              let phi = (th * j) / steps,
                g = turn(basis, phi);
              let q = V(V(p, basis.t, radius * sin(phi)), basis.u, radius * (1 - cos(phi)));
              const right = ring(q, g, bs);
              between(row, right);
              row = right;
              if (j === steps) p = q;
            }
          } else {
            const slant = Math.tan(th * 0.5),
              d = bs.a * (0.56 * slant + 0.38);
            const mid = V(p, basis.t, d),
              q = V(mid, newF.t, d);
            const joint = ring(mid, basis, bs, 1, -slant);
            between(ring(p, basis, bs), joint);
            between(joint, ring(q, newF, bs));
            p = q;
          }
          f = after(newF, dir);
        } else if (t.type === 't') {
          const ns = size(e.out),
            q = V(p, f.t, max(w, ns.a, ns.b) * 1.56);
          pipeSurface(p, q, f, s, ns, 3);
          s = ns;
          p = q;
        } else {
          const q = V(p, f.t, 0.57 * w);
          pipeSurface(p, q, f, s, s, 5);
          collar(mix(p, q, 0.52), f, s, 2, 0.093);
          p = q;
        }
        collar(p, f, s);
        prev = p;
      }
      if (a.kids.length) {
        const [one, two] = a.kids,
          g1 = size(one.input),
          g2 = size(two.input);
        const o0 = max(s.a, s.b, g1.a, g1.b, g2.a, g2.b),
          o = o0 * 0.9;
        const ctr = V(p, f.t, o),
          b = after(turn(frame(f, dir), PI / 2), dir),
          end = V(ctr, f.t, o);
        own(a, start);
        owners[index].name = 'Тройник';
        owners[index].part = 'tee';
        owners[index].speed = a.q / a.output.unit;
        owners[index].dim = a.output.text;
        owners[index].p = null;
        pipeSurface(p, end, f, s);
        collar(end, f, s);
        function leg(child: any, base: any, basis: any, sec: any, through: any) {
          own(child, child.parts[0]);
          const q = V(base, basis.t, through ? 0.7 * o0 : 1.34 * o0);
          pipeSurface(base, q, basis, through ? s : sec, sec);
          collar(q, basis, sec);
          build(child, q, basis);
        }
        leg(one, end, f, g1, true);
        leg(two, ctr, b, g2, false);
      } else {
        own(a, a.parts.at(-1));
        let q = p;
        if (a.parts.length === 2) {
          q = V(p, f.t, max(s.a, s.b) * 0.6);
          pipeSurface(p, q, f, s);
        }
        endPoint(q, f, s, false);
        tags.push({
          p: q,
          title: a.id ? lineLabel(a.id) : 'Выход',
          desc: m.geometryOnly ? a.output.text + ' мм' : show(a.q, 'м³/ч', 1),
          id: a.id,
          i: index,
          vel: a.parts.at(-1).vel,
        });
      }
    }
    build(m.root, [0, 0, 0], { t: [1, 0, 0], u: [0, 0, -1], b: [0, 1, 0] });
    return { faces, owners, tags, arrows, edges, rings };
  }
  function spatialView(host: HTMLElement, onPick: ((obj: any) => void) | null = null) {
    const buttons = [
      ['left', '↶', 'Повернуть влево'],
      ['right', '↷', 'Повернуть вправо'],
      ['top', 'Сверху', 'Вид сверху'],
      ['minus', '−', 'Уменьшить'],
      ['plus', '+', 'Увеличить'],
      ['home', '⌖', 'Вписать всю трассу'],
      ['wide', '⛶', 'Развернуть модель'],
    ];
    host.innerHTML =
      '<div class="stage"><canvas tabindex="0" aria-label="Трёхмерная трасса. Вращайте стрелками, плюс и минус меняют масштаб."></canvas><div class="toolstrip">' +
      buttons
        .map(([op, tx, title]) => '<button type="button" data-cam="' + op + '" title="' + title + '" aria-label="' + title + '">' + tx + '</button>')
        .join('') +
      '</div></div><div class="objectInfo"></div><div class="spaceNote"><span>' +
      (onPick ? 'Вращайте и нажимайте на детали.' : 'Потяните, чтобы повернуть.') +
      ' Длины фасонных деталей условны.</span><button data-cam="scale" aria-pressed="false" title="Показать прямые участки и сечения пропорционально">Пропорции</button></div>';
    const canvas = host.querySelector('canvas'),
      display = host.querySelector<Control>('.objectInfo'),
      tool = (k: any) => host.querySelector<Control>('[data-cam="' + k + '"]');
    const pi = Math.PI,
      { sin, cos, min, max, abs } = Math;
    let yaw = 0.72,
      pitch = 0.56,
      zoom = 1,
      dx = 0,
      dy = 0,
      last: any = null,
      activeId = '',
      focus = -1,
      limit = 12,
      real = false,
      scene: any,
      raf = 0,
      drag: any = null,
      idMap: any,
      callouts: any[] = [],
      click = null,
      hovered = -1,
      busy = false,
      stamp = '',
      cache;
    function home() {
      yaw = 0.72;
      pitch = 0.56;
      zoom = 1;
      dx = dy = 0;
    }
    function status(index: number) {
      const a = scene?.owners[index];
      if (!a) {
        display!.textContent = '';
        return;
      }
      if (last.planning) {
        const line = last.lines.find((z: any) => z.id === a.id);
        display!.textContent = line.planTitle + ' · ' + a.dim + ' мм · цель ' + show(line.q, 'м³/ч', 2) + ' · ' + show(line.hi, 'м/с', 2);
        return;
      }
      if (last.geometryOnly) {
        display!.textContent = lineLabel(a.id) + ' · ' + a.name + ' · ' + a.dim + ' мм';
        return;
      }
      const hot = a.speed > limit + 1e-6;
      display!.innerHTML =
        '<b>' +
        esc(lineLabel(a.id)) +
        ' · ' +
        esc(a.name) +
        '</b><span>' +
        esc(a.dim) +
        ' мм</span><span class="' +
        (hot ? 'speedHot' : '') +
        '">' +
        show(a.speed, 'м/с') +
        '</span><span>' +
        show(a.q, 'м³/ч', 1) +
        '</span>' +
        (a.p === null ? '' : '<span>' + show(a.p, 'Па') + '</span>');
    }
    function indexForSelection() {
      const list = scene.owners;
      let i = list.findIndex((o: any) => o.id === activeId && o.i === focus && (focus !== -1 || o.part === 'start' || o.part === 'fork'));
      return i < 0 ? 0 : i;
    }
    function draw() {
      raf = 0;
      if (!last || canvas!.clientWidth < 2 || !canvas!.clientHeight) return;
      if (!scene) {
        scene = routeMesh(last, real);
        status(indexForSelection());
      }
      const K = min(drag ? 1 : 2.1, max(1.45, window.devicePixelRatio || 1), 2000 / canvas!.clientWidth, 1350 / canvas!.clientHeight);
      const w = canvas!.clientWidth,
        h = canvas!.clientHeight,
        W = Math.round(w * K),
        H = Math.round(h * K);
      if (canvas!.width !== W) canvas!.width = W;
      if (canvas!.height !== H) canvas!.height = H;
      const ctx = canvas!.getContext('2d')!,
        img = ctx.createImageData(W, H),
        pix = img.data,
        depth = new Float32Array(W * H).fill(-1e9);
      idMap = new Int16Array(W * H).fill(-1);
      const A = cos(yaw),
        B = sin(yaw),
        C = cos(pitch),
        D = sin(pitch);
      const rot = ([x, y, z]: any[]) => [x * A - z * B, -y * C + (x * B + z * A) * D, y * D + (x * B + z * A) * C];
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = x0,
        y1 = x1;
      const pos = new Map();
      for (const ring of scene.rings)
        for (const q of ring.verts) {
          const a = rot(q);
          pos.set(q, a);
          x0 = min(x0, a[0]);
          y0 = min(y0, a[1]);
          x1 = max(x1, a[0]);
          y1 = max(y1, a[1]);
        }
      const pad = w < 400 ? 26 : 42;
      const scale = zoom * min((W - 2 * pad * K) / max(0.001, x1 - x0), (H - K * 118) / max(0.001, y1 - y0));
      const mul = ([x, y, z]: any[]) => [
        (x - (x1 + x0) / 2) * scale + W / 2 + dx * K,
        (y - (y1 + y0) / 2) * scale + H / 2 + (dy + 17) * K,
        z * scale,
      ];
      const proj = (p: any) => mul(rot(p));
      for (let v of pos.values()) {
        const q = mul(v);
        v[0] = q[0];
        v[1] = q[1];
        v[2] = q[2];
      }
      const target = indexForSelection();
      const palette = scene.owners.map((o: any, i: number) => {
        if (o.speed > limit + 1e-6) return [1.17, 0.66, 0.34];
        if (focus >= 0 && target === i) return [0.29, 0.93, 0.83];
        if (onPick && o.id === activeId) return [0.5, 0.86, 1.06];
        return [0.87, 0.985, 1.046];
      });
      for (const [p0, p1, p2, n0, n1, n2, mat, id] of scene.faces) {
        const [x, y, z] = pos.get(p0) || proj(p0);
        let [i, j, k] = pos.get(p1) || proj(p1),
          [l, t, g] = pos.get(p2) || proj(p2);
        i -= x;
        j -= y;
        k -= z;
        l -= x;
        t -= y;
        g -= z;
        const det = i * t - j * l;
        if (abs(det) < 0.00001) continue;
        const n = rot(n0),
          u = rot(n1),
          v = rot(n2);
        const loX = max(0, Math.floor(x + min(0, i, l))),
          hiX = min(W - 1, Math.ceil(x + max(0, i, l))),
          loY = max(0, Math.floor(y + min(0, j, t))),
          hiY = min(H - 1, Math.ceil(y + max(0, j, t)));
        const [cr, cg, cb] = palette[id];
        for (let yy = loY; yy <= hiY; yy++)
          for (let xx = loX; xx <= hiX; xx++) {
            const b = ((xx - x) * t - (yy - y) * l) / det,
              c = ((yy - y) * i - (xx - x) * j) / det;
            if (b < -0.00002 || c < -0.00002 || b + c > 1.00002) continue;
            const d = z + b * k + c * g,
              ix = yy * W + xx;
            if (d < depth[ix]) continue;
            depth[ix] = d;
            idMap[ix] = id;
            const nx = n[0] * (1 - b - c) + b * u[0] + c * v[0],
              ny = n[1] * (1 - b - c) + b * u[1] + c * v[1],
              nz = n[2] * (1 - b - c) + b * u[2] + c * v[2];
            const light = ny * 0.83 + nx * 0.4 - nz * 0.12;
            let L =
              152 -
              63 * light +
              17 * cos(8 * light + 0.12) +
              39 * Math.exp(-((light + 0.48) ** 2) * 58) +
              38 * Math.exp(-((light - 0.53) ** 2) * 98) +
              10 * nz;
            if (mat === 1) L += 26;
            if (mat === 2) L *= 0.53;
            if (mat === 5) L *= 0.68;
            if (mat === 4) L = 58 + 12 * light;
            L += ((Math.imul(ix ^ (ix >>> 6), 2654435761) >>> 24) / 256 - 0.5) * 6;
            pix[ix * 4] = L * cr - 12;
            pix[ix * 4 + 1] = L * cg;
            pix[ix * 4 + 2] = L * cb + 8;
            pix[ix * 4 + 3] = 255;
          }
      }
      for (let j = 1; j < H - 1; j++)
        for (let i = 1; i < W - 1; i++) {
          const q = j * W + i,
            id = idMap[q];
          if (id < 0) continue;
          if (idMap[q - 1] === id && idMap[q + 1] === id && idMap[q + W] === id && idMap[q - W] === id) continue;
          pix[4 * q] *= 0.68;
          pix[4 * q + 1] *= 0.7;
          pix[4 * q + 2] *= 0.75;
        }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.putImageData(img, 0, 0);
      ctx.setTransform(K, 0, 0, K, 0, 0);
      for (let [a, b] of scene.edges) {
        let [x, y, z] = proj(a),
          [u, v, r] = proj(b),
          f = max(1, Math.ceil(Math.hypot(u - x, v - y) / 2));
        ctx.beginPath();
        let on = false;
        for (let j = 0; j <= f; j++) {
          let k = j / f,
            px = x + (u - x) * k,
            py = y + (v - y) * k;
          if (px < 0 || py < 0 || px >= W || py >= H || z + (r - z) * k < depth[Math.round(py) * W + Math.round(px)] - 2 * K) {
            on = false;
            continue;
          }
          if (on) ctx.lineTo(px / K, py / K);
          else ctx.moveTo(px / K, py / K);
          on = true;
        }
        ctx.strokeStyle = '#224556a8';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      for (let a of scene.arrows) {
        const [x, y] = proj(a.p),
          [vx, vy] = rot(a.f.t);
        if (idMap[Math.round(y) * W + Math.round(x)] !== a.i || Math.hypot(vx, vy) < 0.4) continue;
        const r = last.exhaust ? 5 : min((scale * min(a.s.a, a.s.b) * 0.24) / K, 7);
        if (r < 2.5) continue;
        ctx.save();
        ctx.translate(x / K, y / K);
        ctx.rotate(Math.atan2(vy, vx) + (last.exhaust ? Math.PI : 0));
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.72);
        ctx.lineTo(r * 0.5, 0);
        ctx.lineTo(-r * 0.55, r * 0.72);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.7;
        ctx.strokeStyle = '#0c4f6288';
        ctx.stroke();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
        ctx.restore();
      }
      callouts = [];
      if (!drag) {
        const labels = [...scene.tags].sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId));
        ctx.textBaseline = 'middle';
        ctx.font = '600 ' + (w < 430 ? 11 : 12) + 'px InterUI,Arial';
        for (const a of labels) {
          const [x1, y1] = proj(a.p),
            x = x1 / K,
            y = y1 / K;
          if (x < 0 || x > w || y < 0 || y > h) continue;
          let title = labels.length <= 4 && w >= 440 ? a.title + ' · ' + a.desc : labels.length > 5 && a.id ? 'В' + pathName(a.id) : a.title;
          const caption = last.lines.find((z: any) => z.id === a.id);
          if (a.id && caption?.roomTitle) {
            const name = caption.roomTitle,
              maxLen = w < 430 ? 12 : 20;
            title =
              (name.length > maxLen ? name.slice(0, maxLen - 1) + '…' : name) +
              (last.planning && w > 520 && labels.length <= 7 ? ' · ' + show(caption.q, 'м³/ч', 1) : '');
          }
          if (!a.id && last.exhaust && a.title !== 'Выход') title = 'К вентилятору';
          if (!a.id && labels.length === 2 && caption?.roomTitle && a.title === 'Выход') title = caption.roomTitle.slice(0, w < 430 ? 12 : 20);
          const dw = ctx.measureText(title).width + 16,
            dh = 23;
          const loc = [];
          for (const yoff of [-35, 35, -65, 65, -96, 96, 0])
            for (const xoff of [0, -dw * 0.62, dw * 0.62]) {
              let left = max(6, min(w - dw - 6, x - dw / 2 + xoff)),
                top = max(44, min(h - dh - 5, y - dh / 2 + yoff));
              let score = Math.hypot(left + dw / 2 - x, top + dh / 2 - y);
              if (score < 22) continue;
              if (callouts.some((r) => r.x < left + dw + 3 && r.x + r.w + 3 > left && r.y < top + dh + 3 && r.y + r.h + 3 > top)) continue;
              for (let tx = left; tx < left + dw; tx += 6)
                for (let ty = top; ty < top + dh; ty += 5) if (idMap[Math.round(ty * K) * W + Math.round(tx * K)] >= 0) score += 7;
              loc.push({ x: left, y: top, w: dw, h: dh, index: a.i, score });
            }
          if (!loc.length) continue;
          const r = loc.sort((a, b) => a.score - b.score)[0],
            color = a.vel > limit + 1e-6 ? '#ad541c' : a.id === activeId ? '#0c6286' : '#336456';
          callouts.push(r);
          ctx.lineWidth = 1;
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(r.x + r.w / 2, r.y + r.h / 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x, y, 2.8, 0, 2 * pi);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#fff';
          ctx.stroke();
          ctx.fillStyle = '#fffffffa';
          ctx.beginPath();
          ctx.roundRect(r.x, r.y, dw, dh, 6);
          ctx.fill();
          ctx.strokeStyle = color + '90';
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.fillText(title, r.x + 8, r.y + dh * 0.5 + 0.5);
        }
      }
      canvas!.dataset.elements = String(scene.owners.length);
      canvas!.dataset.outlets = String(scene.tags.length - 1);
    }

    function refresh() {
      if (!raf) raf = requestAnimationFrame(draw);
    }
    function pick(e: any) {
      if (!idMap) return -1;
      const r = canvas!.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top;
      const label = callouts.find((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h);
      if (label) return label.index;
      return idMap[Math.floor((y / r.height) * canvas!.height) * canvas!.width + Math.floor((x / r.width) * canvas!.width)] ?? -1;
    }
    function update(m: any, v: any, id: string, part: any) {
      last = m;
      activeId = id;
      focus = part;
      limit = v;
      scene = null;
      hovered = -1;
      refresh();
    }
    function wide(want: boolean) {
      host.classList.toggle('wide3', want);
      tool('wide')!.textContent = want ? '×' : '⛶';
      tool('wide')!.setAttribute('aria-label', want ? 'Свернуть' : 'Развернуть модель');
      tool('wide')!.title = want ? 'Свернуть' : 'Развернуть модель';
      host.closest('.visual')?.classList.toggle('fullScene', want);
      pageRoot.classList.toggle('full3', want);
      refresh();
    }
    function act(k: any) {
      if (k === 'home') home();
      if (k === 'left') yaw -= 0.32;
      if (k === 'right') yaw += 0.32;
      if (k === 'up') pitch = min(pi / 2, pitch + 0.24);
      if (k === 'down') pitch = max(-pi / 2, pitch - 0.24);
      if (k === 'top') {
        home();
        pitch = pi / 2;
        yaw = 0;
      }
      if (k === 'plus') zoom = min(6, zoom * 1.25);
      if (k === 'minus') zoom = max(0.28, zoom / 1.25);
      if (k === 'wide') wide(!host.classList.contains('wide3'));
      if (k === 'scale') {
        real = !real;
        scene = null;
        home();
        tool(k)!.setAttribute('aria-pressed', String(real));
        tool(k)!.textContent = real ? 'Сжать длины' : 'Пропорции';
      }
      refresh();
    }
    for (let b of host.querySelectorAll<Control>('[data-cam]'))
      b.onclick = (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        act(b.dataset.cam);
      };
    canvas!.onpointerdown = (e: any) => {
      if (drag || !scene) return;
      drag = {
        i: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        yaw,
        pitch,
        dx,
        dy,
        pan: e.shiftKey || e.button === 2 || (zoom > 1.1 && pick(e) < 0),
        item: pick(e),
        moved: false,
      };
      canvas!.setPointerCapture(e.pointerId);
    };
    canvas!.oncontextmenu = (e: any) => e.preventDefault();
    canvas!.onpointermove = (e: any) => {
      if (!scene) return;
      if (!drag) {
        let hit = pick(e);
        if (hit !== hovered) {
          hovered = hit;
          status(hit < 0 ? indexForSelection() : hit);
          canvas!.style.cursor = hit < 0 ? 'grab' : 'pointer';
        }
        return;
      }
      if (drag.i !== e.pointerId) return;
      let x = e.clientX - drag.x,
        y = e.clientY - drag.y;
      if (Math.hypot(x, y) < 4 && !drag.moved) return;
      drag.moved = true;
      canvas!.style.cursor = 'grabbing';
      if (drag.pan) {
        dx = drag.dx + x;
        dy = drag.dy + y;
      } else {
        yaw = drag.yaw + x * 0.012;
        pitch = max(-pi / 2, min(pi / 2, drag.pitch + y * 0.012));
      }
      refresh();
    };
    canvas!.onpointerup = (e: any) => {
      if (!drag || drag.i !== e.pointerId) return;
      const was = drag;
      drag = null;
      if (!was.moved && was.item >= 0 && scene?.owners[was.item]) {
        const obj = scene.owners[was.item];
        status(was.item);
        if (onPick) {
          if (host.classList.contains('wide3')) wide(false);
          onPick(obj);
        }
      }
      canvas!.style.cursor = 'grab';
      refresh();
    };
    canvas!.onlostpointercapture = canvas!.onpointercancel = () => {
      drag = null;
      refresh();
    };
    canvas!.onpointerleave = () => {
      if (!drag && scene) {
        hovered = -1;
        status(indexForSelection());
      }
    };
    canvas!.onkeydown = (e: any) => {
      const k = (
        { ArrowRight: 'right', ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', '+': 'plus', '-': 'minus' } as Record<
          string,
          string
        >
      )[e.key];
      if (k) {
        e.preventDefault();
        act(k);
      }
    };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && host.classList.contains('wide3')) wide(false);
    });
    new ResizeObserver(refresh).observe(host);
    return {
      update,
      refresh,
      home,
      wide,
      ensure() {
        if (last && host.clientWidth) draw();
      },
    };
  }
  let spaceMode = true,
    atlasMain: any = null,
    previewNet: any = null;
  function showIncomplete() {
    const band = $('#liveBand');
    const msg = $('#error').textContent;
    band.classList.add('incomplete');
    band.textContent = msg;
    $('#pickSize').disabled = true;
    $('#viewPlan').disabled = true;
    $('#toSize').hidden = true;
    try {
      const tree = routeValidate(val.net, true);
      previewNet = { ...netBuild({ net: tree }), geometryOnly: true };
      $('#pieceName').textContent = 'Геометрия трассы · без расчёта';
      $('#rTools').hidden = false;
      $('#invalid').hidden = true;
      openSpatial(true);
      let buttons = '';
      function need(id: string, i: number, k: any, title: string, x: any) {
        if (String(x ?? '').trim() !== '') return;
        const room = netFind(val.net, id)?.roomTitle;
        const s = (room ? room + ' · ' : '') + lineLabel(id) + ' · ' + title;
        buttons += '<button class="needK" data-need="' + id + ':' + i + '_' + k + '">' + esc(s) + ' →</button>';
      }
      netWalk(val.net, (a: any, id: string) => {
        if (id) need(id, -1, 'k', 'выход тройника', a.k);
        a.parts.forEach((p: any, i: number) => {
          if (p.type !== 's') need(id, i, 'k', itemType[p.type].toLowerCase() + ' № ' + (i + 1), p.k);
        });
        if (!a.kids.length && a.outlet === 'given') need(id, -1, 'exit', 'выпуск', a.exit);
      });
      if (buttons)
        $('#rTools').insertAdjacentHTML(
          'beforeend',
          '<div id="pending"><b>Нужны коэффициенты ζ</b><p>Выберите элемент и введите значение из проекта или паспорта.</p>' +
            buttons +
            comfortShort() +
            '</div>',
        );
      band.insertAdjacentHTML('beforeend', '<button id="jump3" class="quiet">3D ↓</button>');
    } catch {
      previewNet = null;
    }
  }
  function openSpatial(enable = true) {
    spaceMode = enable;
    if ($('#jump3')) $('#jump3').textContent = enable ? '3D ↓' : 'Вид ↓';
    host.classList.toggle('draw3', spaceMode);
    $('#routeSpace').hidden = !enable;
    $('#view3').setAttribute('aria-pressed', String(enable));
    $('#viewPlan').setAttribute('aria-pressed', String(!enable));
    const visible = calc?.net || previewNet;
    if (!visible) return;
    if (enable) {
      if (!atlasMain)
        atlasMain = spatialView($('#routeSpace'), (o: any) => {
          activeLine = o.id;
          openPart = o.i;
          insertAfter = 'end';
          markup();
          const target =
            o.i >= 0 ? $('.routeItem.expanded') : o.part === 'tee' ? $('.forkEnd') : o.part === 'end' ? $('.endFields') : $('.branchDims');
          if (
            target &&
            (window.innerWidth <= 820 || target.getBoundingClientRect().bottom > window.innerHeight || target.getBoundingClientRect().top < 0)
          )
            target.scrollIntoView({ block: 'center' });
        });
      atlasMain.update(visible, calc ? active.vmax : Infinity, activeLine, openPart);
    } else positionNetwork($('.mapWindow'), calc!.net);
  }
  function viewAction(b: any) {
    if (b.id === 'view3' || b.id === 'viewPlan') {
      openSpatial(b.id === 'view3');
      return true;
    }
    if (b.id === 'jump3') {
      $('#board').scrollIntoView({ block: 'start' });
      return true;
    }
    return false;
  }
  function setUpRoute(r: any) {
    $('#liveBand').classList.remove('incomplete');
    $('#pickSize').disabled = false;
    $('#viewPlan').disabled = false;
    $('#toSize').hidden = false;
    $('#rTools').hidden = false;
    openSpatial(spaceMode);
    $('#liveBand').insertAdjacentHTML('beforeend', '<button id="jump3" class="quiet">' + (spaceMode ? '3D' : 'Вид') + ' ↓</button>');
    showSizes(r);
  }

  let compareZone = '',
    sizeOpen = false,
    proposal: any = null,
    proposalStamp = '',
    validPlan: any = null;
  function zonesFor(m: any) {
    const zones = [];
    for (const a of m.lines) {
      for (const p of a.parts) {
        if (!['start', 'fork', 't'].includes(p.type)) continue;
        let section = p.type === 't' ? p.t : a.parts[0].t;
        const title = lineLabel(a.id) + (p.type === 't' ? ' · после перехода № ' + (p.i + 1) : ' · вход');
        zones.push({ title, id: a.id, part: p.i, g: section, key: a.id + ':' + p.i, speed: p.vel });
      }
    }
    return zones.sort((a, b) => b.speed - a.speed);
  }
  function resizeTrial(v: any, z: any, d: any, h: any) {
    const data = { ...v, net: cloneNet(v.net) },
      n = netFind(data.net, z.id);
    const geom = z.part < 0 ? n : n.parts[z.part];
    geom.d = d;
    if (geom.shape === 'r') geom.h = h;
    data.net = routeValidate(data.net);
    return { data, m: netSolve(data, netBuild(data)) };
  }
  function candidate(v: any, m: any, z: any) {
    const d = z.g.d,
      rect = z.g.shape === 'r',
      h = rect ? z.g.h : d;
    const alt = (f: any) => ({ d: Math.min(20000, Math.ceil((d * f) / 5) * 5), h: Math.min(20000, Math.ceil((h * f) / 5) * 5) });
    let fallback,
      top = Infinity;
    const hot = m.vmax > v.vmax + 1e-6;
    const required = z.speed > v.vmax ? Math.sqrt(z.speed / v.vmax) : 1;
    // Сетка пробных размеров строится математически, без ряда типоразмеров.
    const steps = Array.from({ length: 20 }, (_, i) => 1 + (i + 1) / 20);
    const probes = hot
      ? [...new Set([...steps, required, required * 1.2, required * 1.4].filter((f) => f > 1))].sort((a, b) => a - b)
      : steps.slice(0, 5).reverse();
    for (const inc of probes) {
      const p = alt(inc);
      if (p.d === d && (!rect || p.h === h)) continue;
      try {
        const trial = resizeTrial(v, z, p.d, p.h),
          peak = trial.m.vmax;
        if (peak <= v.vmax + 1e-6) return { ...p, ok: true };
        if (peak < top - 1e-7) {
          fallback = p;
          top = peak;
        }
      } catch {}
    }
    return fallback || alt(1.1);
  }
  function showSizes(r: any) {
    const m = r.net,
      zones = zonesFor(m),
      hot = zones[0],
      limit = active.vmax,
      too = hot.speed > limit + 1e-6;
    let z = zones.find((x) => x.key === compareZone) || hot;
    const stamp = JSON.stringify(active) + '|' + z.key;
    if (proposalStamp !== stamp) {
      proposal = null;
      proposalStamp = stamp;
    }
    if (!proposal) proposal = candidate(active, m, z);
    const p = proposal,
      rect = z.g.shape === 'r',
      proposed = profileName({ ...z.g, d: p.d, h: p.h });
    const msg = 'Скорость в каналах · ' + (too ? 'выше порога ' : 'не выше заданного порога ') + show(limit, 'м/с');
    const header =
      '<div class="sizeLead"><b class="' +
      (too ? 'urge' : '') +
      '">' +
      msg +
      '</b><span>Максимум · ' +
      esc(hot.title) +
      ' · ' +
      profileName(hot.g) +
      ' мм · ' +
      show(hot.speed, 'м/с') +
      '</span><span>' +
      limitMeaning() +
      '</span></div>' +
      comfortShort() +
      '<details class="fineAir"><summary>Скорость, сквозняк и шум</summary>' +
      indoorNote() +
      '<p>' +
      speedScope() +
      ' В жилой комнате ' +
      rangeLine('room') +
      ', в коридоре вне жилых комнат ' +
      rangeLine('hall') +
      '.</p></details>' +
      roomCheckTable(m);
    const name = too && z === hot ? 'Проверить увеличение' : 'Сравнить размеры';
    const intro = too && z === hot ? 'Проверьте увеличение сечения в точке максимальной скорости. ' : '';
    const input = (key: any, title: string, n: any) =>
      '<label><span class="label">' +
      title +
      ', мм</span><span class="control"><input id="trial' +
      key +
      '" value="' +
      esc(n) +
      '" maxlength="12" inputmode="decimal" autocomplete="off"></span></label>';
    let box =
      '<section id="sizeBox">' +
      header +
      '<button class="sizeToggle" id="toggleSize" aria-expanded="' +
      sizeOpen +
      '"><span id="sizeName">' +
      name +
      ' · ' +
      profileName(z.g) +
      ' → ' +
      esc(proposed) +
      ' мм</span><b>' +
      (sizeOpen ? '−' : '+') +
      '</b></button><div id="trialContent" ' +
      (sizeOpen ? '' : 'hidden') +
      '><p class="sNote">' +
      intro +
      'Пересчитывается вся сеть. Введённые ζ остаются постоянными. Сверьте их для новой геометрии.</p><label class="sLabel"><span class="label">Изменить сечение</span><select id="trialZone">' +
      zones
        .map(
          (l) =>
            '<option value="' + l.key + '" ' + (l.key === z.key ? 'selected' : '') + '>' + esc(l.title) + ' · ' + profileName(l.g) + ' мм</option>',
        )
        .join('') +
      '</select></label><div class="trialInputs">' +
      input('D', rect ? 'Новая ширина' : 'Новый диаметр', p.d) +
      (rect ? input('H', 'Новая высота', p.h) : '') +
      '<button id="suggest" class="quiet">Подобрать для участка</button></div><div id="trialOut" aria-live="polite"></div></div></section>';
    $('#primary').nextElementSibling!.insertAdjacentHTML('afterend', box);
    $('#trialZone').onchange = (e) => {
      compareZone = (e.target as Control).value;
      proposal = null;
      compute();
    };
    for (const el of $$('.trialInputs input'))
      el.oninput = () => {
        proposal = { d: $('#trialD').value, h: $('#trialH')?.value || 200 };
        previewTrial(r, z);
      };
    if (sizeOpen) previewTrial(r, z);
  }
  function previewTrial(r: any, z: any) {
    const orig = r.net,
      flow = active.feed === 'flow',
      limit = active.vmax;
    const out = $('#trialOut');
    validPlan = null;
    $('#sizeName').textContent = 'Сравнить размеры · ' + profileName(z.g) + ' мм';
    try {
      const num = (s: any) => {
        s = String(s).trim().replace(',', '.').replace(/\s/g, '');
        check(/^(?:\d+\.?\d*|\.\d+)$/.test(s) && +s >= 1 && +s <= 20000, 'Введите внутренний размер от 1 до 20 000 мм.');
        return +s;
      };
      const d = num(proposal.d),
        h = z.g.shape === 'r' ? num(proposal.h) : 200;
      check(z.g.d !== d || (z.g.shape === 'r' && z.g.h !== h), 'Укажите другой размер для сравнения.');
      $('#sizeName').textContent = 'Сравнить размеры · ' + profileName(z.g) + ' → ' + profileName({ ...z.g, d, h }) + ' мм';
      const test = resizeTrial(active, z, d, h),
        m = test.m;
      let cap;
      try {
        cap = netSolve(test.data, netBuild(test.data), 'cap');
      } catch {}
      const next = zonesFor(m),
        focus = next.find((t) => t.key === z.key),
        top = next[0];
      const row = (label: string, x: any, y: any, u: any, n = 2) => {
        let diff = y - x;
        const delta =
          Math.abs(diff) < 0.0000001
            ? 'без изменения'
            : (diff > 0 ? '+' : '−') + (Math.abs(diff) < 0.005 ? '< 0,01' : fmt(Math.abs(diff), 2)) + ' ' + u;
        return (
          '<div class="diffRow"><div>' + esc(label) + '<small>' + delta + '</small></div><span>' + fmt(x, n) + '</span><b>' + fmt(y, n) + '</b></div>'
        );
      };
      const diff = (flow ? m.P / orig.P : m.q / orig.q) * 100 - 100;
      const how = flow ? 'Требуемый напор' : 'Общий расход';
      let benefit =
        how + (Math.abs(diff) < 0.005 ? ' почти не изменится' : (diff < 0 ? ' снизится на ' : ' вырастет на ') + fmt(Math.abs(diff), 2) + ' %');
      const hot = m.vmax > limit + 1e-6,
        baseHot = orig.vmax > limit + 1e-6;
      let judgement = baseHot
        ? hot
          ? m.vmax < orig.vmax - 1e-5
            ? 'Максимальная скорость снизится, но останется выше предела.'
            : 'Изменение этого сечения не устраняет превышение.'
          : 'Для проверенного варианта все скорости в пределах лимита.'
        : hot
          ? 'После изменения будет превышен предел скорости.'
          : 'Оба варианта в пределах заданной скорости. Увеличение по этому условию не требуется.';
      let rec = hot ? 'Превышение скорости. ' : baseHot ? 'Подходит по скорости. ' : '';
      const safe =
        hot && cap ? ' При регулировании предел для этого варианта — ' + show(cap.q, 'м³/ч', 1) + ' при ' + show(cap.P, 'Па', 1) + '.' : '';
      out.innerHTML =
        '<p class="decision ' +
        (hot ? 'urge' : '') +
        '">' +
        rec +
        benefit +
        '.</p><div class="diffRow diffTitle"><span>Показатель</span><span>Сейчас</span><span>Вариант</span></div>' +
        row('Расход, м³/ч', orig.q, m.q, 'м³/ч', 1) +
        row('Напор, Па', orig.P, m.P, 'Па') +
        row('Скорость здесь, м/с', z.speed, focus!.speed, 'м/с') +
        row('Макс. скорость, м/с', orig.vmax, m.vmax, 'м/с') +
        (r.cap && cap ? row('Предел по скорости, м³/ч', r.cap.q, cap.q, 'м³/ч', 1) : '') +
        (orig.tips.length > 1
          ? '<h4>Расход по выходам, м³/ч</h4>' + orig.tips.map((a: any, i: number) => row(lineLabel(a.id), a.q, m.tips[i].q, 'м³/ч', 1)).join('')
          : '') +
        '<p class="sNote">' +
        judgement +
        ' Максимум варианта — ' +
        esc(top.title) +
        ' (' +
        show(top.speed, 'м/с') +
        ').' +
        safe +
        '</p><p class="sNote">Размер действует до следующего перехода или тройника. Это расчётный вариант. Уточните доступный типоразмер и сопротивления для новой геометрии.</p><button class="action" id="applyTrial">Применить ' +
        esc(profileName(focus!.g)) +
        ' мм</button>';
      validPlan = { z, data: test.data };
    } catch (e: any) {
      out.textContent = e.message;
    }
  }
  function sizingAction(b: any) {
    if (val.mode !== 'route' || !calc?.net) return false;
    switch (b.id) {
      case 'pickSize':
      case 'toSize':
      case 'toggleSize':
        if (b.id === 'pickSize') {
          compareZone = activeLine + ':' + (openPart >= 0 && netFind(val.net, activeLine).parts[openPart]?.type === 't' ? openPart : -1);
          proposal = null;
        } else if (b.id === 'toSize') {
          compareZone = '';
          proposal = null;
        }
        sizeOpen = b.id !== 'toggleSize' || !sizeOpen;
        compute();
        if (sizeOpen) $('#sizeBox').scrollIntoView({ block: 'center' });
        return true;
      case 'suggest':
        proposal = null;
        compute();
        return true;
      case 'applyTrial': {
        if (!validPlan) return true;
        const { z, data } = validPlan;
        rememberNet();
        if (!benchmark) benchmark = { q: calc.net.q, p: calc.net.P, v: calc.net.vmax };
        val.net = data.net;
        activeLine = z.id;
        openPart = z.part;
        compareZone = '';
        proposal = null;
        sizeOpen = false;
        markup();
        $('#board').scrollIntoView({ block: 'start' });
        info('Размер изменён. Вернуть исходный можно кнопкой «Отменить шаг».');
        return true;
      }
    }
    return false;
  }

  const archiveKey = 'ui.air.ducts.v5',
    SCHEMA = 'duct-inputs-2';
  const oldNotice =
    'Данные старой версии не использованы. Для нового расчёта введите коэффициенты ζ из проекта или паспорта, точки вентилятора и плотность материала, если они нужны.';
  function cautionImport(message: string) {
    const box = $('#versionNotice');
    box.hidden = false;
    box.querySelector<Control>('span')!.textContent = message;
    box.querySelector('button')!.onclick = () => {
      box.hidden = true;
    };
  }
  function verifySource(v: any) {
    check(v && v.schema === SCHEMA && !Object.hasOwn(v, 'bendType'), oldNotice);
    if (v.mode === 'route') {
      check(v.net, oldNotice);
      netWalk(v.net, (a: any, id: string) => {
        check(a.kids.length || ['free', 'given'].includes(a.outlet), oldNotice);
        check(
          a.parts.every((p: any) => !Object.hasOwn(p, 'method')),
          oldNotice,
        );
      });
    }
  }
  let draftKey = '',
    draftSignature = '',
    draftViews = false,
    restoreId = '',
    quickApp: any = null,
    storeFail = false;
  const freshId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  const localTime = (t: any) => new Date(t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  function recentDrafts() {
    try {
      const list = JSON.parse(localStorage.getItem(archiveKey) || '[]');
      return Array.isArray(list)
        ? list
            .filter(
              (x) =>
                x &&
                typeof x.id === 'string' &&
                /^[a-z0-9-]{1,36}$/.test(x.id) &&
                Number.isFinite(x.time) &&
                x.v?.mode === 'route' &&
                x.v.schema === SCHEMA,
            )
            .slice(0, 6)
        : [];
    } catch {
      return [];
    }
  }
  function address(str: any) {
    try {
      navigation.replace(str);
    } catch {}
  }
  function newDraft() {
    draftKey = '';
    draftSignature = '';
    restoreId = '';
    storeFail = false;
  }
  function saveDraft() {
    if (val.mode !== 'route' || host.classList.contains('fast')) return;
    const raw = JSON.stringify(val) + (benchmark ? JSON.stringify(benchmark) : '');
    if (raw !== draftSignature) {
      const id = draftKey || freshId(),
        list = recentDrafts(),
        snapshot = { id, time: Date.now(), v: val, activeLine, openPart, baseline: benchmark, invalid: !calc };
      try {
        localStorage.setItem(archiveKey, JSON.stringify([snapshot, ...list.filter((t) => t.id !== id)].slice(0, 6)));
        draftSignature = raw;
        draftKey = id;
        storeFail = false;
        address('#draft=' + id);
      } catch {
        storeFail = true;
      }
    }
    const list = recentDrafts(),
      last = list.find((x) => x.id === draftKey);
    if (last) address('#draft=' + last.id);
    const status = storeFail
      ? 'Хранение недоступно. Сохраните проект в файл.'
      : last
        ? 'Сохранено в браузере · ' + localTime(last.time)
        : 'Изменения сохраняются в этом браузере';
    const options = list
      .map(
        (t) =>
          '<option value="' +
          t.id +
          '" ' +
          (t.id === draftKey ? 'selected' : '') +
          '>' +
          localTime(t.time) +
          ' · ' +
          esc(t.v?.net?.shape === 'o' ? 'Ø' + String(t.v.net.d).slice(0, 16) : 'Прямоугольный') +
          (t.invalid ? ' · уточнить' : '') +
          '</option>',
      )
      .join('');
    put(
      '#autosave',
      '<div class="lineSave"><span>' +
        status +
        '</span>' +
        (list.length ? '<button id="showDrafts" class="quiet" aria-expanded="' + draftViews + '">Черновики (' + list.length + ')</button>' : '') +
        '</div>' +
        (list.length && draftViews
          ? '<div class="draftSelect"><select aria-label="Сохранённые трассы" id="chooseDraft">' +
            options +
            '</select><button class="quiet" id="openDraft">Открыть</button><button class="quiet" id="deleteDraft">Удалить</button></div><p class="small">До шести последних трасс на этом устройстве. Для постоянного хранения добавьте расчёт в спецификацию и сохраните проект.</p>'
          : ''),
    );
  }
  function safeDraft(v: any) {
    check(v && v.mode === 'route' && v.net, 'Не удалось открыть черновик.');
    const verify = (s: any, n: any, depth = 0) => {
      check(s && typeof s === 'object' && !Array.isArray(s) && depth < 12, 'Проверьте структуру записи.');
      for (const [k, x] of Object.entries(s)) {
        check(!['__proto__', 'prototype', 'constructor'].includes(k), 'Неверная запись.');
        if (k === 'net' && !n) {
          verify(x, true);
          continue;
        }
        if (k === 'parts' || k === 'kids') {
          check(Array.isArray(x) && x.length < 62, 'Проверьте элементы.');
          for (let c of x as unknown[]) verify(c, true, depth + 1);
          continue;
        }
        check(typeof x === 'number' || (typeof x === 'string' && x.length < 60), 'Неверное значение.');
      }
    };
    verify(v, false);
    verifySource(v);
    init(v);
    let count = 0;
    netWalk(v.net, (t: any) => {
      check(
        ++count <= 23 &&
          Array.isArray(t.parts) &&
          Array.isArray(t.kids) &&
          [0, 2].includes(t.kids.length) &&
          t.parts.every((o: any) => ['b', 'k', 's', 't'].includes(o.type)),
        'Структура не поддерживается.',
      );
    });
    return v;
  }
  function enterFull() {
    host.classList.remove('simple', 'fast');
    $('#quick').hidden = true;
    switcher.open = false;
  }
  function showQuick() {
    if (val?.mode) defaults[val.mode] = val;
    host.classList.remove('simple', 'isRoute', 'draw3');
    host.classList.add('fast');
    $('#quick').hidden = false;
    switcher.open = false;
    quickApp.refresh();
    address('#engineering');
    window.scrollTo(0, 0);
  }
  function showRoute(x: any, id = '', editId = '', opened = -1, unchanged = false) {
    if (val?.mode && val.mode !== 'route') defaults[val.mode] = val;
    enterFull();
    resetRoute();
    newDraft();
    draftViews = false;
    idx = -1;
    val = x;
    defaults.route = val;
    init(val);
    activeLine = typeof editId === 'string' && /^[12]{0,9}$/.test(editId) && netFind(val.net, editId) ? editId : '';
    openPart = Number.isInteger(opened) ? opened : -1;
    if (id || unchanged) {
      draftKey = id;
      draftSignature = JSON.stringify(val);
    }
    markup();
    openSpatial();
    window.scrollTo(0, 0);
  }
  function loadDraft(id: string) {
    const t = recentDrafts().find((t) => t.id === id);
    if (!t) return false;
    showRoute(safeDraft(t.v), id, t.activeLine, t.openPart);
    if (t.baseline && [t.baseline.q, t.baseline.p, t.baseline.v].every((a) => Number.isFinite(a) && a > 0)) {
      benchmark = t.baseline;
      compute();
    }
    return true;
  }
  function resumeLatest() {
    try {
      const list = recentDrafts();
      return list.length ? loadDraft(list[0].id) : false;
    } catch {
      info('Черновик не читается. Выберите другой расчёт.');
      return false;
    }
  }
  function viewExample() {
    address('#v=' + encodeURIComponent(JSON.stringify({ mode: 'route' })));
    showRoute({ ...fresh(), mode: 'route' }, '', '', -1, true);
  }
  function startFromQuick(data: any) {
    showRoute({ ...fresh(), ...cloneNet(data) });
  }
  function openMode(k: any) {
    const wasFast = host.classList.contains('fast');
    if (wasFast && ['capacity', 'flow', 'loss'].includes(k)) defaults[k] = quickApp.transfer(k);
    enterFull();
    if (k === 'route' && val.mode !== 'route' && !defaults.route && resumeLatest()) return;
    if (wasFast && defaults[k]) {
      const prev = val;
      val = defaults[k];
      if (prev.mode !== k) defaults[prev.mode] = prev;
      idx = -1;
      markup();
    } else if (positiveMode(k)) changeMode(k);
    if (k !== 'route') address('#v=' + encodeURIComponent(JSON.stringify({ mode: k })));
    else if (draftKey) address('#draft=' + draftKey);
    else address('#v=' + encodeURIComponent(JSON.stringify({ mode: 'route' })));
    if (wasFast) window.scrollTo(0, 0);
  }
  function positiveMode(k: any) {
    return Object.hasOwn(cfg.modes, k);
  }
  function draftAction(b: any) {
    if (b.hasAttribute('data-fast')) {
      showQuick();
      return true;
    }
    if (b.id === 'showDrafts') {
      draftViews = !draftViews;
      saveDraft();
      return true;
    }
    if (b.id === 'openDraft') {
      if (!loadDraft($('#chooseDraft').value)) info('Черновик не найден.');
      return true;
    }
    if (b.id === 'deleteDraft') {
      const id = $('#chooseDraft').value;
      if (b.dataset.confirm !== id) {
        b.textContent = 'Подтвердить';
        b.dataset.confirm = id;
        return true;
      }
      localStorage.setItem(archiveKey, JSON.stringify(recentDrafts().filter((t) => t.id !== id)));
      if (id === draftKey) {
        newDraft();
        draftSignature = JSON.stringify(val) + (benchmark ? JSON.stringify(benchmark) : '');
        address('#start');
      }
      saveDraft();
      return true;
    }
    return false;
  }

  function createQuick(root: ShadowRoot) {
    const $ = (id: string) => root.getElementById(id) as Control,
      put = (id: string, s: any) => ($(id).textContent = s),
      hide = (id: string, b: any) => ($(id).hidden = b);
    const target = (o: unknown) => navigation.href('#v=' + encodeURIComponent(JSON.stringify(o)));
    for (const a of root.querySelectorAll<Control>('[data-mode]'))
      a.href = target(a.dataset.mode === 'flow' ? { mode: 'flow', solve: 'size' } : { mode: a.dataset.mode });
    const word = (n: any, a: any, b: any, c: any) => (n === 1 ? a : n >= 2 && n <= 4 ? b : c);
    let rect = false,
      n = 0;
    function read(id: string, lo: number, hi: number) {
      const raw = $(id).value.trim().replace(',', '.').replace(/\s/g, '');
      const x = Number(raw);
      if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw) || x < lo || x > hi) {
        $(id).parentElement!.classList.add('bad');
        $(id).setAttribute('aria-invalid', 'true');
        if (id === 'qK') throw Error('Укажите коэффициент ζ одного отвода из проекта или паспорта. Допустимы значения от 0 до 100.');
        throw Error(
          $(id).closest('label')!.querySelector<Control>('.fieldName')!.innerText +
            ' — введите число от ' +
            fmt(lo, 3) +
            ' до ' +
            fmt(hi, 2) +
            ' ' +
            $(id).nextElementSibling!.textContent +
            '.',
        );
      }
      return x;
    }
    function onState(ok: any) {
      for (const e of ['summary', 'diff', 'graph', 'call']) hide(e, !ok);
      hide('err', ok);
      hide('limitmsg', true);
      hide('qCompare', true);
    }
    function render() {
      storeInputs();
      const flow = $('mode').value === 'flow',
        angle = $('angle').value.slice(0, -1);
      $('round').setAttribute('aria-pressed', String(!rect));
      $('rect').setAttribute('aria-pressed', String(rect));
      hide('hLabel', !rect);
      hide('headField', flow);
      hide('flowField', !flow);
      hide('radius', rect || !n);
      $('size').classList.toggle('three', rect);
      put('dLabel', rect ? 'Ширина' : 'Диаметр');
      put('qCount', n);
      $('less').disabled = n === 0;
      $('qAddTurn').disabled = n >= 58;
      $('angle').disabled = !n;
      hide('qKBox', !n);
      put('explanation', !n ? 'Добавьте поворот кнопкой «+».' : 'Для одинаковых отводов укажите ζ одного. Для разных откройте конструктор.');
      for (const i of root.querySelectorAll('input')) {
        i.removeAttribute('aria-invalid');
        i.parentElement!.classList.remove('bad');
      }
      try {
        const d = read('diam', 1, 20000),
          h = rect ? read('ht', 1, 20000) : 200,
          len = read('len', 0.001, 10000);
        const type = flow ? 'flow' : 'head',
          v = {
            mode: 'route',
            schema: SCHEMA,
            feed: type,
            air: read('qAir', 0.05, 5),
            nu: read('qNu', 1, 250),
            rough: read('qRough', 0, 10),
            ...(flow ? { design: read('flow', 0.001, 1e8) } : { head: read('head', 0.01, 1e5) }),
            vmax: read('maxv', 0.1, 70),
          };
        const create = (cnt: any) => {
          const a = { ...line(d, len), shape: rect ? 'r' : 'o', h };
          const key = cnt ? read('qK', 0, 100) : null;
          for (let i = 0; i < cnt; i++) a.parts.push({ ...bend(), dir: i % 2 ? 'right' : 'left', rd: $('rd').value, angle, k: key });
          return { ...v, net: routeValidate(a) };
        };
        const state = create(n) as Parameters<typeof netSolve>[0] & ReturnType<typeof create>,
          m = netSolve(state, netBuild(state));
        let ref = null;
        if (n) {
          try {
            const baseline = create(0) as Parameters<typeof netSolve>[0] & ReturnType<typeof create>;
            ref = netSolve(baseline, netBuild(baseline));
          } catch {}
        }
        const cur = flow ? m.P : m.q,
          orig = ref ? (flow ? ref.P : ref.q) : cur,
          unit = flow ? 'Па' : 'м³/ч',
          digits = cur < 1 ? 3 : 2;
        onState(true);
        put('valMain', fmt(cur, digits));
        put('labelMain', flow ? 'Требуемый напор' : 'Расход воздуха');
        put('unitMain', unit);
        put('speed', fmt(m.vmax, m.vmax < 1 ? 3 : 2));
        const what = n + ' ' + word(n, 'поворот', 'поворота', 'поворотов'),
          percent = (Math.abs(cur - orig) / orig) * 100;
        let delta = percent < 0.01 ? 'менее 0,01' : fmt(percent, 2);
        put(
          'diff',
          n && ref
            ? flow
              ? n === 1
                ? 'Поворот увеличил требуемый напор на '
                : 'Повороты увеличили требуемый напор на '
              : n === 1
                ? 'Поворот снизил расход на '
                : 'Повороты снизили расход на '
            : '',
        );
        if (n && ref && Number($('qK').value.replace(',', '.')) === 0) {
          put('diff', 'Вы указали ζ = 0. Потери на поворотах исключены.');
        } else if (n && ref) {
          const x = document.createElement('b');
          x.textContent = delta + ' % (' + fmt(Math.abs(cur - orig), 2) + '\u00a0' + unit + ')';
          $('diff').append(x);
        } else put('diff', n ? 'Сравнение с прямым участком вне диапазона модели.' : 'Участок без поворотов.');
        if (m.vmax > v.vmax + 1e-6) {
          hide('limitmsg', false);
          hide('qCompare', false);
          put('limitmsg', 'Скорость выше заданного предела ' + fmt(v.vmax) + ' м/с. Увеличьте сечение или уменьшите подачу.');
        }
        $('qGuide').innerHTML =
          '<b>Порог в канале — ' +
          fmt(v.vmax, 2) +
          ' м/с.</b> ' +
          limitMeaning() +
          comfortShort() +
          '<details><summary>Скорость в комнате и у решётки</summary><p>' +
          speedScope() +
          ' Для канала в жилой комнате ' +
          rangeLine('room') +
          ', в коридоре вне жилых комнат ' +
          rangeLine('hall') +
          '.</p>' +
          indoorNote() +
          '</details>';
        put(
          'graphTitle',
          n && ref ? (flow ? 'Требуемый напор при ' + fmt(m.q) + ' м³/ч' : 'Расход при напоре ' + fmt(m.P, 2) + ' Па') : 'Расчёт участка',
        );
        $('refFill').style.width = (100 * orig) / Math.max(cur, orig) + '%';
        $('nowFill').style.width = (100 * cur) / Math.max(cur, orig) + '%';
        put('refValue', fmt(orig, digits) + ' ' + unit);
        put('nowValue', fmt(cur, digits) + ' ' + unit);
        $('refFill').closest<HTMLElement>('.barline')!.hidden = Boolean(n && !ref);
        hide('curLine', !n);
        put('curText', what + (n === 1 ? ' на ' : ' по ') + angle + '°');
        put(
          'caption',
          ref
            ? (flow
                ? 'Расход задан, поэтому скорость в обоих вариантах одинакова.'
                : 'Скорость без поворотов — ' + fmt(ref.vmax) + ' м/с. Снижение на ' + fmt(Math.abs(ref.vmax - m.vmax)) + ' м/с.') +
                ' В обоих случаях учтён свободный выпуск.'
            : 'Учтены потери на участке и свободном выпуске.',
        );
        const el = m.root.parts,
          rows = [
            ['Прямой участок', el[1].dp],
            ...(n ? [['Повороты', el.filter((e) => e.type === 'b').reduce((a, e) => a + e.dp, 0)]] : []),
            ['Свободный выпуск', el.at(-1)!.dp],
            ['Всего', m.P],
          ];
        $('losses').innerHTML = rows.map(([name, z]) => '<div class="between"><span>' + name + '</span><b>' + fmt(z, 2) + ' Па</b></div>').join('');
        $('go').href = target(state);
        current = state;
        live = m;
        if (!$('qSpace').hidden) rotate();
      } catch (e: any) {
        current = null;
        live = null;
        onState(false);
        put('qGuide', '');
        for (const p of ['valMain', 'speed', 'losses', 'diff', 'refValue', 'nowValue', 'caption', 'limitmsg']) put(p, '');
        $('go').removeAttribute('href');
        put('err', e.message);
        if ($('advanced').querySelector<Control>('[aria-invalid]')) $('advanced').open = true;
      }
    }
    $('less').onclick = () => {
      n = Math.max(0, n - 1);
      if (!n) $('qK').value = '';
      render();
    };
    $('qAddTurn').onclick = () => {
      n = Math.min(58, n + 1);
      render();
    };
    $('rect').onclick = () => {
      if (!rect) $('qK').value = '';
      rect = true;
      render();
    };
    $('round').onclick = () => {
      if (rect) $('qK').value = '';
      rect = false;
      render();
    };
    for (const t of root.querySelectorAll<Control>('input,select'))
      t.addEventListener(t.tagName === 'SELECT' ? 'change' : 'input', () => {
        if (['angle', 'rd', 'diam', 'ht'].includes(t.id)) $('qK').value = '';
        render();
      });

    let current: any = null,
      live: any = null,
      atlas: any = null;
    const quickKey = 'ui.air.quick.5';
    const savedIds = ['diam', 'ht', 'len', 'head', 'flow', 'maxv', 'mode', 'angle', 'rd', 'qK', 'qRough', 'qAir', 'qNu'];
    try {
      const obj = JSON.parse(localStorage.getItem(quickKey) || '{}');
      if (obj.schema !== SCHEMA) throw Error('Сохранение другой редакции');
      for (const id of savedIds)
        if (typeof obj[id] === 'string' && obj[id].length <= 24) {
          const el = $(id);
          if (!el.options || [...el.options].some((o) => o.value === obj[id])) el.value = obj[id];
        }
      if (Number.isInteger(obj.n) && obj.n >= 0 && obj.n <= 58) n = obj.n;
      rect = obj.rect === true;
    } catch {}
    function storeInputs() {
      try {
        localStorage.setItem(quickKey, JSON.stringify({ schema: SCHEMA, ...Object.fromEntries(savedIds.map((id) => [id, $(id).value])), rect, n }));
      } catch {}
    }
    function rotate() {
      if (!atlas) atlas = spatialView($('qSpace'));
      if (live) atlas.update(live, current.vmax, '', -1);
    }
    function quickMap(flag: boolean) {
      hide('qChart', flag);
      hide('qSpace', !flag);
      $('qBars').setAttribute('aria-pressed', String(!flag));
      $('q3d').setAttribute('aria-pressed', String(flag));
      if (flag) rotate();
    }
    $('qCompare').onclick = () => {
      if (current) {
        startFromQuick(current);
        $('#toSize').click();
      }
    };
    $('qBars').onclick = () => quickMap(false);
    $('q3d').onclick = () => quickMap(true);
    $('go').onclick = (e: any) => {
      if (!e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (current) startFromQuick(current);
      }
    };
    $('qSaved').onclick = () => resumeLatest();
    $('qStart').onclick = () => {
      {
        if (current) startFromQuick(current);
        else if (n && $('qK').hasAttribute('aria-invalid')) {
          const num = (id: string) => $(id).value,
            net = { ...line(num('diam'), num('len')), shape: rect ? 'r' : 'o', h: num('ht') };
          for (let i = 0; i < n; i++) net.parts.push({ ...bend(), dir: i % 2 ? 'right' : 'left', angle: num('angle').slice(0, -1), rd: num('rd') });
          startFromQuick({
            mode: 'route',
            net,
            feed: num('mode'),
            head: num('head'),
            design: num('flow'),
            vmax: num('maxv'),
            air: num('qAir'),
            nu: num('qNu'),
            rough: num('qRough'),
          });
        } else info('Проверьте размеры или откройте пример с тройником.');
      }
    };
    for (const a of root.querySelectorAll<Control>('[data-mode]'))
      a.onclick = (e: any) => {
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        if (a.dataset.mode === 'route') {
          viewExample();
          return;
        }
        if (a.dataset.mode === 'flow') {
          defaults.flow = quickApp.transfer('flow');
        }
        openMode(a.dataset.mode);
      };
    function showResume() {
      const last = recentDrafts()[0];
      hide('qSaved', !last);
      put('qSaved', last ? 'Черновик · ' + localTime(last.time) : '');
    }
    render();
    showResume();
    return {
      transfer(k: any) {
        const num = (id: string) => $(id).value;
        const geo = rect ? { shape: 'r', A: num('diam'), B: num('ht') } : { shape: 'o', D: num('diam') };
        const flow = num('mode') === 'flow',
          common = { ...fresh(), mode: k, ...geo, len: num('len'), air: num('qAir'), nu: num('qNu'), rough: num('qRough') };
        const q = flow ? num('flow') : live ? +live.q.toFixed(7) : '';
        if (k === 'flow') return { ...fresh(), mode: k, ...geo, solve: 'size', q, speed: live ? +live.vmax.toFixed(7) : '' };
        if (k === 'loss') return { ...common, q, localMode: n ? 'given' : 'none', zeta: n && current ? n * current.net.parts[1].k : '' };
        if (k === 'capacity')
          return {
            ...common,
            basis: flow ? 'flow' : 'pressure',
            q,
            head: num('head'),
            limit: num('maxv'),
            bends: n,
            turn: num('angle').slice(0, -1),
            rd: num('rd'),
            localK: n ? num('qK') : '',
            localMode: 'none',
          };
      },
      receive(p: any) {
        const changed =
          rect !== p.rect ||
          Number($('diam').value.replace(',', '.')) !== Number(p.d) ||
          (p.rect && Number($('ht').value.replace(',', '.')) !== Number(p.h));
        if (changed) $('qK').value = '';
        rect = p.rect;
        $('mode').value = 'flow';
        $('diam').value = p.d;
        if (rect) $('ht').value = p.h;
        $('flow').value = p.q;
        render();
      },
      refresh() {
        showResume();
        if (!$('qSpace').hidden) rotate();
      },
      get() {
        return current;
      },
    };
  }

  // ZIP Store для файлов книги. Все имена — UTF-8, без сжатия и сторонних библиотек.
  function workbookContainer() {
    const enc = new TextEncoder(),
      chunks: any[] = [],
      records: any[] = [];
    let length = 0,
      dirLength = 0;
    const header = (signature: number, n: number) => {
      const buf = new Uint8Array(n),
        view = new DataView(buf.buffer);
      const w = (i: number, v: any) => view.setUint16(i, v, true),
        d = (i: number, v: any) => view.setUint32(i, v, true);
      d(0, signature);
      return { buf, w, d };
    };
    function crc32(bytes: Uint8Array) {
      let v = 0xffffffff;
      for (const x of bytes) {
        v ^= x;
        for (let bit = 0; bit < 8; bit++) v = (v >>> 1) ^ (v & 1 ? 0xedb88320 : 0);
      }
      return ~v >>> 0;
    }
    return {
      file(name: string, text: any) {
        const path = enc.encode(name),
          body = enc.encode(text),
          size = body.length,
          crc = crc32(body);
        const entry = header(0x04034b50, 30),
          rec = header(0x02014b50, 46);
        check(length + 30 + path.length + size < 0xffffffff, 'Разделите книгу на несколько файлов.');
        rec.w(4, 20);
        rec.d(42, length);
        for (const [h, p] of [
          [entry, 4],
          [rec, 6],
        ] as const) {
          h.w(p, 20);
          h.w(p + 2, 0x0800);
          h.w(p + 8, 33);
          h.d(p + 10, crc);
          h.d(p + 14, size);
          h.d(p + 18, size);
          h.w(p + 22, path.length);
        }
        chunks.push(entry.buf, path, body);
        records.push(rec.buf, path);
        length += 30 + path.length + size;
        dirLength += 46 + path.length;
      },
      finish() {
        const end = header(0x06054b50, 22);
        end.w(8, records.length / 2);
        end.w(10, records.length / 2);
        end.d(12, dirLength);
        end.d(16, length);
        return new Blob([...chunks, ...records, end.buf]);
      },
    };
  }

  // Пояснения к скорости. Источники и границы применимости видны в интерфейсе.
  const airStandard = 'https://meganorm.ru/mega_doc/norm_update_01082026/metodika/0/sp_60_13330_2020_svod_pravil_otoplenie_ventilyatsiya_i.html',
    indoorStandard =
      'https://meganorm.ru/mega_doc/dop_fire/apellyatsionnoe_opredelenie_samarskogo_oblastnogo_suda_ot_21_793/0/gost_30494-2011_mezhgosudarstvennyy_standart_zdaniya_zhilye.html';
  const airLink = (href: string, text: any) => '<a target="_blank" rel="noopener" href="' + href + '">' + text + '</a>';
  function indoorNote() {
    return (
      '<div class="peopleNote"><b>Что чувствует человек в жилой комнате?</b>' +
      '<p>Средняя скорость воздуха в зоне, где находятся люди, по ' +
      airLink(indoorStandard, 'ГОСТ 30494-2011, табл. 1') +
      '.</p>' +
      '<div class="normRow"><span>Период</span><span>Оптимально</span><span>Допустимо</span></div>' +
      '<div class="normRow"><span>Холодный</span><b>до 0,15 м/с</b><span>до 0,20 м/с</span></div>' +
      '<div class="normRow"><span>Тёплый</span><b>до 0,20 м/с</b><span>до 0,30 м/с</span></div>' +
      '<p>Это средние значения в обслуживаемой зоне комнаты. По скорости в трубе или на решётке нельзя определить скорость у кровати. Даже при низкой средней скорости прямая струя может мешать.</p>' +
      '<p><b>Как уменьшить риск сквозняка.</b> Направьте струю в сторону от кровати, дивана и рабочего места. Проверьте по паспорту распределителя, как далеко идёт струя при вашем расходе и температуре. После монтажа проверьте движение воздуха там, где сидят или спят.</p>' +
      '<p>При одинаковом расходе большая свободная площадь решётки снижает скорость на выходе. Резкие повороты, узкие решётки и прикрытые заслонки могут шуметь. Уровень шума в децибелах требует акустического расчёта.</p></div>'
    );
  }
  function comfortShort() {
    return '<p class="whereComfort"><b>В жилой комнате, где находятся люди,</b> оптимальная средняя скорость воздуха — до 0,15 м/с в холодный период и до 0,20 м/с в тёплый. Направьте струю в сторону от кровати и кресла.</p>';
  }
  function ductRange(place: any) {
    return place === 'hall' ? [2.5, 3.5] : [1.5, 2.5];
  }
  function rangeLine(place: any) {
    const r = ductRange(place);
    return fmt(r[0], 1) + '–' + fmt(r[1], 1) + ' м/с';
  }
  function compareDuct(speed: number, place: any) {
    const [low, high] = ductRange(place);
    return speed > high + 1e-8
      ? ['over', 'Выше ориентира', 'Возможен шум. Увеличьте сечение и проверьте решётку и повороты.']
      : speed < low - 1e-8
        ? ['under', 'Ниже ориентира', 'При том же расходе сужать канал только ради скорости не нужно.']
        : ['inside', 'Скорость в канале соответствует ориентиру', 'Проверьте шум решётки по паспорту и направление струи.'];
  }
  function guideFor(place: any, speed: number, q: any) {
    if (!place) return 'Для жилого здания выберите расположение канала. Покажем ориентир по скорости и поясним, где возможен шум.';
    const [style, title, reason] = compareDuct(speed, place);
    let msg = reason;
    if (style === 'over') {
      const D = Math.ceil(Math.sqrt((q * 1e6) / (900 * Math.PI * ductRange(place)[1])) / 10) * 10;
      msg += ' Для сравнения в круглом канале Ø' + fmt(D) + ' мм при этом расходе будет ' + fmt((q * 1e6) / (900 * Math.PI * D * D), 2) + ' м/с.';
    }
    return '<b class="' + style + '">' + title + '</b> · ' + rangeLine(place) + '. ' + msg;
  }
  function speedScope() {
    return 'Ориентиры для механической приточно-вытяжной вентиляции жилых зданий по ' + airLink(airStandard, 'СП 60.13330.2020, прил. Л') + '.';
  }
  function grillAnswer(q: any, txt: string) {
    if (!txt.trim()) return 'Нужна суммарная площадь открытых проходов без рамки и ламелей. Её можно взять из паспорта.';
    const s = txt.trim().replace(',', '.'),
      a = Number(s);
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(s) || a < 0.01 || a > 1000000) return 'Укажите свободную площадь от 0,01 до 1 000 000 см².';
    const v = (q * 10000) / (3600 * a);
    return (
      '<b>' +
      (v < 0.01 ? 'менее 0,01' : fmt(v, 2)) +
      ' м/с</b> в проходах решётки. ' +
      (v >= 0.02 && a <= 500000
        ? 'Если увеличить свободное сечение до ' + fmt(a * 2, 3) + ' см², средняя скорость на выходе снизится до <b>' + fmt(v / 2, 3) + ' м/с</b>. '
        : '') +
      'Направление и дальность струи зависят от распределителя.'
    );
  }
  function attachGuide() {
    const host = $('#sGuide');
    host.innerHTML =
      '<div class="gLine"><label>Где проходит воздуховод?<select id="sPlace"><option value="">Выберите расположение</option><option value="room">В жилой комнате</option><option value="hall">В коридоре вне жилых комнат</option></select></label></div><div id="gInfo" role="status"></div>' +
      comfortShort() +
      '<details class="fineAir"><summary>Решётка, шум и комфорт в комнате</summary><p>' +
      speedScope() +
      '</p><label>Свободное сечение решётки, см²<input id="sGrill" maxlength="12" inputmode="decimal" placeholder="Если весь поток идёт через неё"></label><p id="sJet" role="status"></p>' +
      indoorNote() +
      '</details>';
    const sl = $('#sPlace'),
      gr = $('#sGrill');
    try {
      const cfg = JSON.parse(localStorage.getItem('ui.air.speed.1') || '{}');
      if (['room', 'hall'].includes(cfg.place)) sl.value = cfg.place;
      if (typeof cfg.area === 'string') gr.value = cfg.area.slice(0, 12);
    } catch {}
    let state: any;
    function apply() {
      host.hidden = !state;
      if (!state) return;
      $('#gInfo').innerHTML = guideFor(sl.value, state.speed, state.q);
      $('#sJet').innerHTML = grillAnswer(state.q, gr.value);
    }
    const change = () => {
      apply();
      try {
        localStorage.setItem('ui.air.speed.1', JSON.stringify({ place: sl.value, area: gr.value }));
      } catch {}
    };
    sl.onchange = change;
    gr.oninput = change;
    return (value: any) => {
      state = value;
      apply();
    };
  }
  function limitMeaning() {
    return 'Порог нужен для подбора сечения канала. Для оценки сквозняка проверьте, куда направлена струя и с какой скоростью она достигает кровати или кресла.';
  }
  function roomCheckTable(m: any) {
    const a = m.tips.filter((t: any) => t.roomTitle);
    if (!a.length) return '';
    return (
      '<div class="planCheck"><h3>Хватает ли воздуха по комнатам?</h3><p>Сравнение с целями из расчёта по комнатам. Расходы в м³/ч.</p><table><thead><tr><th>Комната</th><th>Цель</th><th>Расчёт</th><th>Разница</th><th>Ветвь, м/с</th></tr></thead><tbody>' +
      a
        .map((t: any) => {
          const delta = t.q - t.roomQ;
          return (
            '<tr><td>' +
            esc(t.roomTitle) +
            '<small>' +
            lineLabel(t.id) +
            '</small>' +
            (t.roomGrill ? '<small>Решётка ' + fmt(t.roomGrill, 3) + ' см² · ' + fmt((t.q * 10000) / (3600 * t.roomGrill), 3) + ' м/с</small>' : '') +
            '</td><td>' +
            fmt(t.roomQ, 2) +
            '</td><td>' +
            fmt(t.q, 2) +
            '</td><td class="' +
            (delta < -0.005 ? 'over' : '') +
            '">' +
            (delta > 0.005 ? '+' : '') +
            fmt(Math.abs(delta) < 0.005 ? 0 : delta, 2) +
            '</td><td class="' +
            (t.hi > 2.5 + 1e-8 ? 'over' : '') +
            '">' +
            fmt(t.hi, 2) +
            (t.hi > 2.5 + 1e-8 ? ' ↑' : '') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table><p>' +
      (a.some((t: any) => t.roomGrill) ? 'Скорость на решётке пересчитана по расходу сети и её свободному сечению. ' : '') +
      'Для каждой ветви указана максимальная скорость внутри канала. Ориентир для канала в жилой комнате — ' +
      rangeLine('room') +
      '. ' +
      (a.some((t: any) => t.hi > 2.5 + 1e-8)
        ? '<b class="over">Стрелкой отмечены ветви со скоростью выше ориентира. Проверьте шум и сравните больший диаметр.</b>'
        : '') +
      '</p><p>' +
      (a.some((t: any) => t.roomQ - t.q > 0.005)
        ? 'У части комнат приток ниже цели. Проверьте сопротивления ветвей и балансировку.'
        : 'По подписанным выходам дефицита воздуха нет с точностью до 0,01 м³/ч. Проверьте избыток, скорость и шум.') +
      (a.length < m.tips.length ? ' Есть выходы без цели.' : '') +
      '</p></div>'
    );
  }

  // Подбор по целевым расходам, без подстановки коэффициентов сопротивления.
  function makePlanner() {
    const host = $('#roomTool'),
      key = 'ui.air.rooms.1',
      intro = $('#intro'),
      task = $('#roomTask');
    const room = (i: number, n: any) => ({
      name: 'Комната ' + (i + 1),
      people: String(n),
      area: '',
      pipe: '4',
      grill: '',
      d: '',
      more: '',
      side: i % 2 ? 'left' : 'right',
    });
    const freshPlan = (): Fields & { rows: Fields[] } => ({
      type: 'flat',
      vent: '',
      people: '',
      count: '',
      area: '',
      volume: '',
      h: '',
      project: '',
      place: 'hall',
      start: 'first',
      first: '3',
      gap: '3',
      v: '',
      vr: '',
      end: 'given',
      rows: [],
    });
    let data: Fields & { rows: Fields[] } = freshPlan(),
      step = 0,
      active = false,
      plan: any = null,
      model: any,
      atlas: any,
      demo = false;
    const label = ['Жильё', 'Комнаты', 'Трасса', 'Результат'],
      fields = Object.keys(data);
    const clean = (x: any) => Number(x.toPrecision(13)),
      num = (x: any) => Number(String(x).trim().replace(',', '.')),
      f = (x: any, d = 2) => fmt(x, d);
    const index = (): Fields[] => data.rows.map((r, i) => ({ ...r, i })),
      value = (k: any) => (k.includes('.') ? data.rows[+k.split('.')[0]][k.split('.')[1]] : data[k]);
    function fromHome() {
      const flat = $('#roomKind').value === 'flat',
        d = freshPlan();
      d.type = $('#roomKind').value === 'house' ? 'house' : 'flat';
      if (d.type === 'house' || (flat && $('#roomVent').value)) d.people = $('#person').value;
      if (flat && $('#roomVent').value) {
        d.vent = $('#roomVent').value;
        d.area = $('#flatArea').value;
        d.volume = $('#flatVol').value;
        d.project = $('#flatProjectQ').value;
      }
      return d;
    }
    function save() {
      try {
        localStorage.setItem(key, JSON.stringify({ data, step, demo }));
      } catch {}
    }
    const allowed: Fields = {
      type: ['flat', 'house'],
      vent: ['', 'natural', 'closed', 'brief'],
      place: ['room', 'hall'],
      start: ['first', 'last'],
      end: ['given', 'free'],
      side: ['left', 'right'],
    };
    function restore() {
      try {
        const s = JSON.parse(localStorage.getItem(key) || 'null'),
          d = s?.data;
        if (!d || !Array.isArray(d.rows) || d.rows.length > 10) return false;
        const valid = (obj: any, base: any) =>
          Object.keys(base).every(
            (k) => k === 'rows' || (typeof obj[k] === 'string' && obj[k].length <= 40 && (!allowed[k] || allowed[k].includes(obj[k]))),
          );
        if (!valid(d, freshPlan()) || !d.rows.every((r: any) => valid(r, room(0, 1)))) return false;
        data = d;
        demo = s.demo === true;
        step = [0, 1, 2, 3].includes(s.step) ? s.step : 0;
        return true;
      } catch {
        return false;
      }
    }
    const makeRows = (n: any, p: any) => Array.from({ length: n }, (_, i) => room(i, Math.floor(p / n) + (i < p % n ? 1 : 0)));
    function preset() {
      data = {
        ...freshPlan(),
        people: '5',
        count: '5',
        area: '150',
        volume: '450',
        vent: 'closed',
        rows: makeRows(5, 5).map((r) => ({ ...r, grill: '100' })),
      };
      demo = true;
      step = 0;
    }
    function fail(field: any, message: string) {
      throw Object.assign(Error(message), { field });
    }
    function take(k: any, min: any, max: any, title: string, int = false) {
      const x = value(k),
        v = num(x);
      if (!/^(?:\d+\.?\d*|\.\d+)$/.test(x.trim().replace(',', '.')) || v < min || v > max || (int && !Number.isInteger(v)))
        fail(k, title + ' — ' + (int ? 'целое число ' : '') + 'от ' + f(min, 4) + ' до ' + f(max, 4) + '.');
      return v;
    }
    function homeInfo() {
      const n = take('people', 1, 999, 'Количество жильцов', true),
        count = take('count', 1, 10, 'Число жилых комнат', true);
      if (data.type === 'house')
        return {
          n,
          count,
          h: take('h', 0.5, 30, 'Высота комнат в метрах'),
          by: 'house',
          why: 'В режиме обслуживания проверяем один обмен объёма каждой жилой комнаты за час. Долю наружного воздуха и вытяжку уточните отдельно.',
        };
      if (!data.vent) fail('vent', 'Выберите условия пребывания и проветривания.');
      const area = data.vent === 'brief' ? null : take('area', 0.01, 100000, 'Общая площадь квартиры в м²'),
        x = { n, count, area };
      if (data.vent === 'brief' || area === 20 * n || (area! < 20 * n && data.vent === 'closed'))
        return {
          ...x,
          by: 'project',
          total: take('project', 0.1, 100000, 'Приток по проекту в м³/ч'),
          why: 'Взяли приток из вашего проекта. Распределение по людям предварительное.',
        };
      if (area! < 20 * n)
        return { ...x, by: 'area', why: 'Меньше 20 м² общей площади на человека. При проветривании считаем по 3 м³/ч на м² жилой площади.' };
      if (data.vent === 'closed')
        return {
          ...x,
          by: 'people',
          total: n * 45,
          why: 'Больше 20 м² на человека и более двух часов без естественного проветривания. По 45 м³/ч на жильца.',
        };
      const volume = take('volume', 0.1, 1000000, 'Объём квартиры в м³'),
        q = clean(volume * 0.35);
      return {
        ...x,
        by: 'people',
        total: Math.max(n * 30, q),
        why: 'Берём большее из двух значений. По людям — ' + f(n * 30) + ' м³/ч, по объёму — ' + f(q, 5) + ' м³/ч.',
      };
    }
    function getRooms() {
      const meta: Fields = homeInfo(),
        byArea = ['area', 'house'].includes(meta.by);
      if (data.rows.length !== meta.count) fail('count', 'Проверьте список комнат на втором шаге.');
      let people = 0,
        areas = 0,
        total = 0,
        used = new Set();
      const list = index().map((r) => {
        const k = r.i + '.',
          name = r.name.trim(),
          tag = name.toLocaleLowerCase('ru');
        if (!name || name.length > 30 || used.has(tag)) fail(k + 'name', 'Заполните разные названия комнат длиной до 30 знаков.');
        used.add(tag);
        const n = take(k + 'people', 0, 999, 'Число людей в комнате', true);
        people += n;
        const area = byArea ? take(k + 'area', 0.1, 100000, 'Площадь комнаты в м²') : 0;
        areas += area;
        const base = meta.by === 'house' ? area * meta.h : byArea ? area * 3 : (meta.total * n) / meta.n;
        const extra = r.more.trim() ? take(k + 'more', 0, 100000, 'Минимальный расход для комнаты в м³/ч') : 0;
        const q = clean(Math.max(base, extra));
        total += q;
        return { ...r, n, name, q, base, area } as Fields;
      });
      if (people !== meta.n) fail('', 'По комнатам распределено ' + people + ' из ' + meta.n + ' чел. Проверьте, где одновременно находятся жильцы.');
      if (meta.by === 'area' && clean(areas) > meta.area) fail('', 'Сумма площадей жилых комнат превышает общую площадь квартиры.');
      if (total > 100000) fail('', 'Общий расход выше диапазона подбора. Используйте инженерный режим.');
      return { meta, list, total: clean(total), live: list.filter((r) => r.q > 0) };
    }
    function calculate() {
      const base = getRooms(),
        rooms = base.live.slice();
      if (data.start === 'last') rooms.reverse();
      const multi = rooms.length > 1;
      const legLimit = data.vr.trim() ? take('vr', 0.1, 20, 'Скорость в ответвлениях, м/с') : 2.5;
      const mainLimit = multi && data.v.trim() ? take('v', 0.1, 20, 'Скорость в общей трубе, м/с') : ductRange(data.place)[1];
      const first = multi ? take('first', 0.01, 10000, 'Длина до первого тройника, м') : 0;
      const gap = rooms.length > 2 ? take('gap', 0.01, 10000, 'Расстояние между тройниками, м') : 0;
      const sections: any[] = [],
        outputs: any[] = [],
        byId = new Map();
      function section(id: string, q: any, title: string, len: number, limit: number, where: any, diam?: any, r?: any): Fields {
        const auto = Math.ceil(Math.sqrt((q * 1e6) / (900 * Math.PI * limit)) / 10) * 10,
          d = diam || auto;
        if (d > 20000) fail('', 'Проверьте расход и скорость. Диаметр превышает 20 м.');
        const speed = (q * 1e6) / (900 * Math.PI * d * d);
        if (speed > 70) fail(r ? r.i + '.d' : '', 'Скорость выше 70 м/с. Увеличьте диаметр.');
        const rec = { id, q, title, len, d, speed, where, limit, auto, r };
        sections.push(rec);
        byId.set(id, rec);
        const tree = line(d, len);
        if (r) {
          tree.roomTitle = title;
          tree.roomQ = q;
          outputs.push(rec);
          tree.outlet = data.end;
          if (data.end === 'given') {
            tree.exit = '';
            if (r.grill.trim()) tree.roomGrill = num(r.grill);
          }
        }
        return tree;
      }
      function leaf(id: string, r: any) {
        const k = r.i + '.',
          len = take(k + 'pipe', 0.01, 10000, 'Длина ветви в метрах'),
          diam = r.d.trim() ? take(k + 'd', 1, 20000, 'Внутренний диаметр в мм') : null;
        if (r.grill.trim()) take(k + 'grill', 0.01, 1000000, 'Свободное сечение в см²');
        return section(id, r.q, r.name, len, legLimit, 'room', diam, r);
      }
      function build(i: number, id: string) {
        const r = rooms[i];
        if (i === rooms.length - 1) return leaf(id, r);
        const q = clean(rooms.slice(i).reduce((v, r) => v + r.q, 0));
        const tee = section(id, q, i === 0 ? 'Вход' : 'Магистраль ' + (i + 1), i ? gap : first, mainLimit, data.place);
        tee.dir = r.side;
        const side = leaf(id + '2', r);
        tee.kids = [build(i + 1, id + '1'), side];
        delete tee.outlet;
        return tee;
      }
      const tree = build(0, '');
      const model: Fields = netBuild({ net: routeValidate(tree, true), rough: 0 });
      model.geometryOnly = true;
      model.planning = true;
      for (const a of model.lines) {
        const rec = byId.get(a.id);
        a.q = rec.q;
        a.planTitle = rec.title;
        a.hi = rec.speed;
        for (const part of a.parts) {
          part.vel = part.vin = rec.speed;
          (part as { dp: number | null }).dp = null;
        }
      }
      return { ...base, tree, sections, model, byId, outputs, mainLimit, legLimit };
    }

    function source() {
      const house = 'https://nav.tn.ru/cloud/iblock/aa9/aa9f469fbb5bec67426dff50f7250b0d/SP-55.13330.2016-Doma-zhilye-odnokvartirnye.pdf#page=18';
      return (
        '<p class="rpHint">Основания расчёта воздухообмена для квартиры — ' +
        airLink(airStandard, 'СП 60.13330.2020, приложение В') +
        ', для одноквартирного дома — ' +
        airLink(house, 'СП 55.13330.2016, п. 9.7') +
        '. Для проекта уточните применимые требования.</p>'
      );
    }
    const fieldId = (k: any) => 'rp-' + k.replace('.', '-');
    const input = (k: any, title: string, ph = '', type = 'decimal') =>
      '<label class="rpField">' +
      title +
      '<input id="' +
      fieldId(k) +
      '" data-rp="' +
      k +
      '" inputmode="' +
      type +
      '" maxlength="' +
      (type === 'text' ? 30 : 13) +
      '" placeholder="' +
      esc(ph) +
      '" value="' +
      esc(value(k)) +
      '"></label>';
    const selectBox = (k: any, title: string, options: any) =>
      '<label class="rpField">' +
      title +
      '<select id="' +
      fieldId(k) +
      '" data-rp="' +
      k +
      '">' +
      Object.entries(options)
        .map(([x, t]) => '<option value="' + x + '"' + (value(k) === x ? ' selected' : '') + '>' + esc(t) + '</option>')
        .join('') +
      '</select></label>';
    const btn = (key: any, txt: string, main = false) =>
      '<button type="button" data-job="' + key + '" class="rpBtn' + (main ? ' rpMain' : '') + '">' + txt + '</button>';
    function firstPage() {
      const house = data.type === 'house';
      return (
        '<div class="rpHeading"><div><h3>Сколько воздуха подать в комнаты?</h3><p>Укажите число жильцов и жилых комнат на одном этаже. Кухню, ванную и туалет в это число не включайте.</p></div>' +
        btn('example', 'Показать пример в 3D') +
        '</div>' +
        '<div class="rpGroup">' +
        selectBox('type', 'Где нужна вентиляция?', { flat: 'Квартира', house: 'Одноквартирный дом' }) +
        input('people', 'Сколько человек?', 'Например, 5', 'numeric') +
        input('count', 'Жилых комнат', 'От 1 до 10', 'numeric') +
        '</div>' +
        '<div class="rpGroup">' +
        (house
          ? input('h', 'Высота комнат, м', 'Например, 2,8') +
            '<p class="rpHint">Понадобится площадь каждой комнаты с постоянным пребыванием людей. Считаем обмен за час при одинаковой высоте комнат.</p>'
          : selectBox('vent', 'Условия пребывания', {
              '': 'Выберите условия',
              closed: 'Более 2 ч без проветривания',
              natural: 'Более 2 ч с проветриванием',
              brief: 'До 2 ч или нет данных',
            }) +
            '<div id="rpArea">' +
            input('area', 'Общая площадь квартиры, м²', 'Включая нежилые помещения') +
            '</div><div id="rpVol">' +
            input('volume', 'Объём всей квартиры, м³', 'Общая площадь × высота') +
            '</div><div id="rpProject">' +
            input('project', 'Приток по проекту, м³/ч', 'Потребуется проект') +
            '</div>') +
        '</div>'
      );
    }
    function secondPage() {
      const m: Fields = homeInfo(),
        area = ['area', 'house'].includes(m.by);
      return (
        '<h3>Куда подать воздух?</h3><p>Предлагаем распределение жильцов. Исправьте его для одного момента времени, например для ночи. Укажите каждого человека один раз.</p>' +
        '<p class="rpHint">' +
        m.why +
        (area ? ' Укажите площадь каждой комнаты.' : ' Для пустой комнаты задайте минимум вручную, если нужен приток.') +
        '</p>' +
        index()
          .map((r) => {
            const k = r.i + '.';
            return (
              '<div class="rpLine"><div class="rpRow">' +
              input(k + 'name', 'Помещение', '', 'text') +
              input(k + 'people', 'Человек', '0', 'numeric') +
              (area ? input(k + 'area', 'Площадь, м²') : '') +
              '<div class="rpSub">Приток<b id="rpQ' +
              r.i +
              '">—</b></div></div>' +
              '<details ' +
              (r.more.trim() ? 'open' : '') +
              '><summary>Задать минимальный расход для комнаты</summary>' +
              input(k + 'more', 'Минимум, м³/ч', 'Необязательно') +
              '<p class="rpHint">Возьмём большее из двух значений для комнаты. Общая подача может вырасти.</p></details></div>'
            );
          })
          .join('')
      );
    }
    function thirdPage() {
      const x = getRooms(),
        live = x.live.slice(),
        multi = live.length > 1;
      if (data.start === 'last') live.reverse();
      return (
        '<h3>Как проложить воздуховоды?</h3><p>' +
        (multi
          ? 'От входа вдоль комнат идёт общая труба. У каждого тройника воздух уходит в комнату, остаток идёт дальше. Последняя ветвь идёт прямо.'
          : 'Для одной комнаты нужна одна линия от входа до выпуска.') +
        ' Стартовые длины условны. Введите свои значения по плану.</p>' +
        (multi
          ? '<div class="rpGroup">' +
            selectBox('start', 'Начать со стороны', { first: x.live[0].name, last: x.live[x.live.length - 1].name }) +
            selectBox('place', 'Где проходит общая труба?', { hall: 'По коридору', room: 'По жилым комнатам' }) +
            input('first', 'До первого тройника, м') +
            (live.length > 2 ? input('gap', 'Между тройниками, м') : '') +
            '</div>'
          : '') +
        '<p class="rpHint">Подберём внутренний диаметр по верхней границе ориентира, если вы не укажете свой предел. ' +
        (multi ? 'В общей трубе — ' + rangeLine(data.place) + ', в' : 'В') +
        ' ветвях жилых комнат — ' +
        rangeLine('room') +
        '. ' +
        speedScope() +
        '</p>' +
        '<details class="rpLine"><summary>Задать свои пределы скорости в каналах</summary><div class="rpGroup">' +
        (multi ? input('v', 'Общая труба, м/с', f(ductRange(data.place)[1])) : '') +
        input('vr', 'Ветви, м/с', '2,5') +
        '</div></details>' +
        live
          .map((r, i) => {
            const k = r.i + '.';
            return (
              '<div class="rpLine"><div class="rpRow"><div class="rpSub">' +
              (i + 1) +
              '. ' +
              esc(r.name) +
              '<b>' +
              f(r.q, 5) +
              ' м³/ч</b></div>' +
              input(k + 'pipe', 'Длина ветви, м') +
              (i < live.length - 1 ? selectBox(k + 'side', 'По ходу воздуха', { left: 'Налево', right: 'Направо' }) : '<span>Прямо</span>') +
              '</div>' +
              '<details ' +
              (r.grill.trim() || r.d.trim() ? 'open' : '') +
              '><summary>Уже есть труба или решётка?</summary><div class="rpGroup">' +
              input(k + 'd', 'Внутренний диаметр, мм', 'Автоподбор') +
              input(k + 'grill', 'Свободное сечение решётки, см²', 'Из паспорта') +
              '</div></details></div>'
            );
          })
          .join('')
      );
    }
    function unused(x: any) {
      const skip = x.list.filter((r: any) => r.q === 0);
      return skip.length
        ? ' Без притока и без ветви — ' + skip.map((r: any) => esc(r.name)).join(', ') + '. Для подачи воздуха задайте минимум на шаге «Комнаты».'
        : '';
    }
    function liveUpdate() {
      const out = $('#rpLive');
      if (!out) return;
      let blocked = '';
      if (step === 0 && data.type === 'flat') {
        const a = num(data.area),
          people = num(data.people),
          enough = a > 0 && people > 0 && Number.isInteger(people);
        const brief = data.vent === 'brief',
          natural = data.vent === 'natural',
          equal = enough && a === 20 * people;
        const special = brief || (data.vent !== '' && (equal || (enough && a < 20 * people && !natural)));
        $('#rpArea').hidden = brief;
        $('#rpVol').hidden = !(natural && enough && a > 20 * people);
        $('#rpProject').hidden = !special;
        if (special)
          blocked =
            (brief
              ? 'Для краткого пребывания или неизвестных условий'
              : equal
                ? 'При ровно 20 м² на человека'
                : 'При площади менее 20 м² на человека без проветривания') + ' этот метод не даёт однозначного расхода. Укажите приток из проекта.';
      }
      out.classList.remove('rpWarn');
      try {
        if (step === 0) {
          const m: Fields = homeInfo();
          out.innerHTML = '<b>' + (m.total ? f(m.total, 5) + ' м³/ч на квартиру' : 'Продолжите расчёт по площадям комнат') + '</b>' + m.why;
        } else if (step === 1) {
          const x = getRooms();
          x.list.forEach((r) => ($('#rpQ' + r.i).textContent = f(r.q, 5) + ' м³/ч'));
          out.innerHTML = '<b>Всего ' + f(x.total, 5) + ' м³/ч</b>Распределили всех жильцов.' + unused(x);
        } else {
          const x = calculate(),
            a = x.sections[0];
          out.innerHTML =
            '<b>На входе Ø' + f(a.d) + ' мм · ' + f(a.speed) + ' м/с</b>Суммарная длина прямых участков ' + f(x.model.len, 3) + ' м.' + unused(x);
        }
      } catch (err: any) {
        if (step === 1) index().forEach((r) => ($('#rpQ' + r.i).textContent = '—'));
        if (blocked || step === 1 || step === 2) out.classList.add('rpWarn');
        out.textContent = blocked || (step === 0 && !value(err.field || '') ? 'Заполните поля, чтобы рассчитать подачу воздуха.' : err.message);
      }
    }

    function partBtn(a: any) {
      const [style, title] = compareDuct(a.speed, a.where);
      return (
        '<button type="button" class="rpPart" data-planid="' +
        a.id +
        '" aria-pressed="false"><span>' +
        esc(a.title) +
        '<small>' +
        f(a.q, 5) +
        ' м³/ч · ' +
        f(a.len, 3) +
        ' м</small></span><span>Ø' +
        f(a.d, 3) +
        ' мм<small class="' +
        style +
        '">' +
        f(a.speed) +
        ' м/с' +
        (style === 'over' ? ' ↑' : '') +
        '</small></span></button>'
      );
    }
    function finalPage() {
      const x = plan,
        a = x.sections[0],
        mains = x.sections.filter((z: any) => !z.r),
        main = mains.length > 0;
      return (
        '<div class="rpHeading"><h3>' +
        (data.type === 'house' ? 'Дом' : 'Квартира') +
        ' · ' +
        x.meta.n +
        ' чел. · ' +
        x.meta.count +
        ' комн.</h3><div class="exLinks">' +
        btn('compareEx', 'Сравнить с вытяжкой', true) +
        btn('print', 'Печать или PDF') +
        '</div>' +
        '</div>' +
        '<div class="rpStats"><div>' +
        (data.type === 'house' ? 'Воздухообмен' : 'Общий приток') +
        '<b>' +
        f(x.total, 5) +
        ' м³/ч</b></div><div>На входе в канал<b>Ø' +
        f(a.d, 3) +
        ' мм · <span>' +
        f(a.speed) +
        ' м/с</span></b></div><div>Прямые участки<b>' +
        f(x.model.len, 3) +
        ' м</b></div></div>' +
        '<p class="rpHint">' +
        (data.type === 'flat' && x.meta.area ? 'Площадь квартиры ' + f(x.meta.area, 4) + ' м². ' : '') +
        x.meta.why +
        (x.list.some((r: any) => r.base < r.q - 1e-8) ? ' Учтены заданные минимумы по комнатам.' : '') +
        unused(x) +
        '</p>' +
        '<div class="rpNudge"><span><b>Скорость рядом с людьми</b> оценивают отдельно. В жилой комнате оптимальная средняя скорость — до 0,15 м/с в холодный период и до 0,20 м/с в тёплый.</span><button type="button" data-job="comfort">Скорость у решётки ↓</button></div>' +
        '<div class="rpOutput"><div><div id="rpMount"></div><div id="rpFocus" role="status"></div></div>' +
        '<div class="rpList"><h4>Целевые расходы по комнатам</h4>' +
        x.outputs.map(partBtn).join('') +
        (main ? '<details id="rpMains"><summary>Общая труба по участкам</summary>' + mains.map(partBtn).join('') + '</details>' : '') +
        '</div></div>' +
        '<p class="rpHint">Нажмите на комнату или участок схемы. Расходы на схеме — цели до проверки сопротивления. Диаметры рассчитаны по внутреннему сечению с округлением вверх до 10 мм, если вы не задали свои. Сверьте доступные размеры с производителем.</p>' +
        '<h3 id="rpComfortTitle" tabindex="-1">Будет ли дуть на человека?</h3><div class="rpComfort"><div><h4>От трубы до решётки</h4><label class="rpField">Комната<select id="rpJetRoom">' +
        x.outputs.map((r: any) => '<option value="' + r.id + '">' + esc(r.title) + '</option>').join('') +
        '</select></label><p id="rpDuct"></p><label class="rpField">Свободное сечение решётки, см²<input id="rpGrille" inputmode="decimal" maxlength="13" placeholder="По паспорту решётки"></label><p id="rpJet" role="status"></p>' +
        '<p class="rpHint">Если решёток несколько, сложите их свободные площади. Получится средняя скорость по всем выходам комнаты.</p></div>' +
        indoorNote() +
        '</div>' +
        '<details class="rpLine"><summary>Как выбраны диаметры и скорости?</summary><p>' +
        speedScope() +
        ' В жилых комнатах ' +
        rangeLine('room') +
        ', в коридоре вне комнат ' +
        rangeLine('hall') +
        '. Для подбора приняли ' +
        (main ? f(x.mainLimit) + ' м/с в общей трубе и ' : '') +
        f(x.legLimit) +
        ' м/с в ветвях. Это пределы для подбора сечения. ' +
        limitMeaning() +
        '</p><p>Площадь канала в м² равна часовому расходу, делённому на 3 600 и скорость в м/с. Для круглого сечения диаметр в метрах равен квадратному корню из четырёх площадей, делённых на π. После округления диаметра скорость пересчитана.</p>' +
        source() +
        '</details>' +
        '<div class="rpTransfer"><div><h3>Хватит ли воздуха каждой комнате?</h3><p>Передайте трассу в инженерный режим. Для проверки распределения понадобятся коэффициенты сопротивления (ζ) тройников и выпусков из проекта или паспорта. Уточните повороты, переходы и характеристики вентилятора.</p></div><div>' +
        selectBox('end', 'Выпуск для расчёта сети', { given: 'Решётки или диффузоры', free: 'Свободный выпуск из трубы' }) +
        btn('engine', 'В инженерный режим', true) +
        '</div></div>'
      );
    }
    function jet() {
      const a = plan.byId.get($('#rpJetRoom').value);
      $('#rpDuct').innerHTML = 'В трубе Ø' + f(a.d, 3) + ' мм при ' + f(a.q, 5) + ' м³/ч — <b>' + f(a.speed) + ' м/с</b>.';
      $('#rpGrille').removeAttribute('aria-invalid');
      $('#rpGrille').value = data.rows[a.r.i].grill;
      $('#rpJet').innerHTML = grillAnswer(a.q, $('#rpGrille').value);
    }
    function focusPart(id: string) {
      const a = plan.byId.get(id);
      if (!a) return;
      host.querySelectorAll<Control>('[data-planid]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.planid === id)));
      if (a.r) {
        $('#rpJetRoom').value = id;
        jet();
      } else if ($('#rpMains')) $('#rpMains').open = true;
      const [style] = compareDuct(a.speed, a.where);
      $('#rpFocus').innerHTML =
        '<b>' +
        esc(a.title) +
        ' · Ø' +
        f(a.d, 3) +
        ' мм · ' +
        f(a.speed) +
        ' м/с</b><p>' +
        guideFor(a.where, a.speed, a.q) +
        '</p>' +
        (a.speed > a.limit + 1e-8 && (style !== 'over' || a.limit !== ductRange(a.where)[1])
          ? '<p class="over">Выше вашего предела ' + f(a.limit) + ' м/с. Подойдёт расчётный диаметр от ' + f(a.auto) + ' мм с шагом 10 мм.</p>'
          : '');
      atlas.update(plan.model, Infinity, id, -1);
    }
    function wireModel() {
      $('#rpMount').appendChild(model);
      if (!atlas) atlas = spatialView(model, (o: any) => focusPart(o.id));
      atlas.home();
      focusPart(plan.outputs[0].id);
      $('#rpJetRoom').onchange = (e) => focusPart((e.target as Control).value);
      $('#rpGrille').oninput = (e) => {
        const a = plan.byId.get($('#rpJetRoom').value);
        data.rows[a.r.i].grill = (e.target as Control).value;
        save();
        $('#rpJet').innerHTML = grillAnswer(a.q, (e.target as Control).value);
        (e.target as Control).removeAttribute('aria-invalid');
        $('#rpError').hidden = true;
      };
    }
    function fieldError(err: any) {
      const el =
        [...host.querySelectorAll<Control>('[data-rp]')].find((v) => v.dataset.rp === err.field) ||
        (step === 3 && err.field?.endsWith('.grill') ? $('#rpGrille') : null);
      const msg = $('#rpError');
      msg.textContent = err.message;
      msg.hidden = false;
      if (el) {
        if (el.id === 'rpGrille') focusPart(plan.outputs.find((a: any) => a.r.i === Number(err.field.split('.')[0])).id);
        const details = el.closest('details');
        if (details) details.open = true;
        el.setAttribute('aria-invalid', 'true');
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: 'center' });
      } else msg.scrollIntoView({ block: 'center' });
    }
    function draw(scroll = false) {
      if (step === 3) plan = calculate();
      host.innerHTML =
        '<nav aria-label="Этапы расчёта" class="rpSteps">' +
        label
          .map(
            (t, i) =>
              '<button type="button" data-stepno="' +
              i +
              '" ' +
              (i === step ? 'aria-current="step"' : i > step ? 'disabled' : '') +
              '><span>' +
              (i + 1) +
              '</span>' +
              t +
              '</button>',
          )
          .join('') +
        '</nav>' +
        (demo ? '<div class="rpDemo"><span>Учебный пример · менять можно все поля</span>' + btn('restore', 'Вернуть свои данные') + '</div>' : '') +
        [firstPage, secondPage, thirdPage, finalPage][step]() +
        (step < 3 ? '<div id="rpLive" role="status"></div>' : '') +
        '<div id="rpError" role="alert" hidden></div><div class="rpActions">' +
        (step ? btn('prev', 'Назад') : '') +
        (step < 3 ? btn('next', ['К комнатам', 'К трассе', 'Показать расчёт и 3D'][step], true) : btn('edit', 'Изменить исходные данные')) +
        '</div>' +
        '<p class="rpHint">Это предварительный подбор приточных каналов на одном этаже. Отдельно проверьте вытяжку кухни и санузлов, переток между комнатами и баланс с притоком. Газовые приборы и дымоходы здесь не рассчитываются.</p>' +
        (step === 0 ? source() : '');
      if (step === 3) wireModel();
      else liveUpdate();
      save();
      if (scroll) host.scrollIntoView({ block: 'start' });
    }

    function checkStage() {
      try {
        homeInfo();
      } catch {
        step = 0;
        return;
      }
      if (step > 1)
        try {
          getRooms();
        } catch {
          step = 1;
          return;
        }
      if (step > 2)
        try {
          calculate();
        } catch {
          step = 2;
        }
    }
    function go(s: any) {
      step = s;
      checkStage();
      draw(true);
    }
    let saved: any = null;
    function select() {
      if (exUI?.active) exUI.leave();
      active = true;
      intro.classList.add('isPlanner');
      host.hidden = false;
      for (const k of ['checkSize', 'needSize']) $('#' + k).setAttribute('aria-pressed', 'false');
      task.setAttribute('aria-pressed', 'true');
      if (!restore() && !host.hasChildNodes()) {
        data = fromHome();
        step = 0;
        demo = false;
      }
      checkStage();
      draw();
      address('#rooms');
      $('#ask').scrollIntoView({ block: 'start' });
    }
    function leave() {
      active = false;
      intro.classList.remove('isPlanner');
      host.hidden = true;
      task.setAttribute('aria-pressed', 'false');
      if (navigation.hash === '#rooms') address('#home');
    }
    function change(e: any) {
      const el = e.target as Control,
        k = el.dataset.rp;
      if (!k || e.type !== (el.tagName === 'SELECT' ? 'change' : 'input')) return;
      el.removeAttribute('aria-invalid');
      $('#rpError').hidden = true;
      if (k.includes('.')) {
        const [i, name] = k.split('.');
        data.rows[+i][name] = el.value;
      } else if (fields.includes(k)) data[k] = el.value;
      if (['vent', 'people', 'area', 'type'].includes(k)) {
        data.project = '';
        const x = $('#rp-project');
        if (x) {
          x.value = '';
          x.removeAttribute('aria-invalid');
        }
      }
      if (k === 'type' || k === 'start' || k === 'place') {
        draw();
        return;
      }
      save();
      liveUpdate();
    }
    host.addEventListener('input', change);
    host.addEventListener('change', change);
    host.addEventListener('click', (e) => {
      const b = (e.target as Control).closest('button');
      if (!b) return;
      const { job, planid, stepno } = b.dataset;
      if (planid !== undefined) {
        focusPart(planid);
        return;
      }
      if (stepno !== undefined) {
        if (+stepno < step) go(+stepno);
        return;
      }
      try {
        if (job === 'compareEx') {
          exUI.select(true);
          return;
        }
        if (job === 'comfort') {
          $('#rpComfortTitle').focus({ preventScroll: true });
          $('#rpComfortTitle').scrollIntoView({ block: 'start' });
          return;
        }
        if (job === 'next') {
          if (step === 0) {
            const m: Fields = homeInfo(),
              n = m.count,
              old = data.rows;
            if (n !== old.length || old.reduce((x, r) => x + num(r.people), 0) !== m.n) {
              data.rows = makeRows(n, m.n).map((r, i) => (old[i] ? { ...old[i], people: r.people } : r));
            }
          } else if (step === 1) getRooms();
          else calculate();
          go(step + 1);
        } else if (job === 'prev') go(step - 1);
        else if (job === 'edit') go(0);
        else if (job === 'example') {
          if (!demo) {
            saved = cloneNet(data);
            try {
              localStorage.setItem(key + '.own', JSON.stringify(saved));
            } catch {}
          }
          preset();
          go(3);
        } else if (job === 'restore') {
          let own = saved;
          if (!own)
            try {
              own = JSON.parse(localStorage.getItem(key + '.own') || 'null');
            } catch {}
          if (own) {
            try {
              localStorage.setItem(key, JSON.stringify({ data: own, step: 0, demo: false }));
              if (!restore()) data = fromHome();
            } catch {
              data = saved || fromHome();
            }
          } else data = fromHome();
          demo = false;
          go(0);
        } else if (job === 'engine') {
          const x = calculate();
          startFromQuick({
            mode: 'route',
            feed: 'flow',
            design: x.total,
            vmax: x.live.length > 1 ? Math.max(x.mainLimit, x.legLimit) : x.legLimit,
            net: x.tree,
          });
        } else if (job === 'print') {
          calculate();
          window.print();
        }
      } catch (err) {
        fieldError(err);
      }
    });
    task.onclick = select;
    model = document.createElement('div');
    model.className = 'atlas';
    model.id = 'rpSpace';
    function printable() {
      if (step !== 3) return '<p>Для печати пройдите все четыре шага расчёта по комнатам.</p>';
      try {
        const x = calculate();
        const rows = x.sections
          .map(
            (r) =>
              '<tr>' +
              [
                r.title,
                f(r.len, 3),
                f(r.q, 5),
                f(r.d, 3),
                f(r.speed, 3),
                r.r && r.r.grill.trim() ? f((r.q * 10000) / (3600 * num(r.r.grill)), 3) : '—',
              ]
                .map((a) => '<td>' + esc(a) + '</td>')
                .join('') +
              '</tr>',
          )
          .join('');
        return (
          '<h2>Приток воздуха по комнатам · предварительный подбор</h2><p>' +
          (demo ? 'Условный пример. ' : '') +
          (data.type === 'house' ? 'Одноквартирный дом' : 'Квартира') +
          ' · ' +
          data.people +
          ' чел. · ' +
          data.count +
          ' комн. · ' +
          f(x.total, 5) +
          ' м³/ч. ' +
          x.meta.why +
          '</p>' +
          '<p>' +
          (x.meta.area ? 'Площадь квартиры ' + f(x.meta.area, 4) + ' м². ' : '') +
          (x.meta.h ? 'Высота комнат ' + f(x.meta.h, 3) + ' м. ' : '') +
          'Показаны цели по расходу. Распределение по сопротивлению, напор и шум не рассчитаны.</p>' +
          '<table class="netRows"><thead><tr><th>Участок</th><th>Длина, м</th><th>Цель, м³/ч</th><th>Внутренний Ø, мм</th><th>В канале, м/с</th><th>В решётке, м/с</th></tr></thead><tbody>' +
          rows +
          '</tbody></table>' +
          '<p>Общая длина прямых участков — ' +
          f(x.model.len, 3) +
          ' м. Ветви являются частями суммарного расхода. Проверьте вытяжку и пути перетока.</p><p>' +
          speedScope() +
          ' При подборе заложили ' +
          (x.live.length > 1 ? f(x.mainLimit) + ' м/с в общей трубе, ' : '') +
          f(x.legLimit) +
          ' м/с в ветвях. Указанные вручную диаметры сохранены.</p>' +
          indoorNote() +
          source()
        );
      } catch (e: any) {
        return '<p>' + esc(e.message) + '</p>';
      }
    }
    function goals() {
      if ((!host.hasChildNodes() && !restore()) || step !== 3) return null;
      try {
        const p = calculate();
        return { type: data.type, total: p.total, demo, rooms: p.live.map((r) => ({ name: r.name, q: r.q })) };
      } catch {
        return null;
      }
    }
    return {
      select,
      leave,
      printable,
      goals,
      get active() {
        return active;
      },
    };
  }

  // Баланс и подбор для вытяжных линий при указанных расходах.
  // Каждый участок ориентирован от воздухоприёмников к своему вентилятору.
  function makeExhaust() {
    const host = $('#exTool'),
      intro = $('#intro'),
      task = $('#exTask'),
      key = 'ui.air.exhaust.1';
    const f = (n: any, k = 2) => fmt(n, k),
      flow = (n: any) => f(n, 4) + ' м³/ч',
      prec = (n: any) => +n.toPrecision(13);
    const spFlat =
        'https://meganorm.ru/mega_doc/norm_update_01052025/nomenklatura/0/sp_54_13330_2022_svod_pravil_zdaniya_zhilye_mnogokvartirnye.html',
      spHouse = 'https://meganorm.ru/mega_doc/norm/normy/0/sp_55_13330_2016_svod_pravil_doma_zhilye_odnokvartirnye_snip.html',
      safety = 'https://16.mchs.gov.ru/deyatelnost/press-centr/novosti/4308598';
    // Отдельные требования для выбранных помещений. Показаны в форме со ссылками на СП.
    const places: Fields = {
      kitchen: ['Кухня с электроплитой', 60, 'Кухня'],
      bath: ['Ванная или душевая', 50, 'Ванная'],
      wc: ['Туалет', 25, 'Туалет'],
      both: ['Совмещённый санузел', 50, 'Санузел'],
      other: ['Другое помещение по проекту', null, 'Другая линия'],
    };
    const entry = () => ({ title: '', q: '', len: '', d: '', area: '', side: 'right', k: '', after: '' });
    const blank = () => ({
      home: 'flat',
      use: 'regular',
      counts: { kitchen: 0, bath: 0, wc: 0, both: 0, other: 0 },
      source: 'unknown',
      supply: '',
      valves: '',
      valveQ: '',
      path: 'unknown',
      hood: 'off',
      boost: '',
      mode: 'split',
      limit: '2,5',
      common: '3,5',
      rho: '1,2',
      nu: '15',
      rough: '',
      parts: {},
    });
    let data: Fields = blank(),
      stage = 0,
      active = false,
      selected = '',
      part = '',
      demo = false,
      view: any,
      backup: any = null,
      notice = '',
      model: any;
    const stepNames = ['Вытяжка и приток', 'Трассы в 3D', 'Давление'];
    const store = () => {
      try {
        localStorage.setItem(key, JSON.stringify({ data, stage, demo, selected, part }));
      } catch {}
    };
    const allowed: Fields = {
      home: ['flat', 'house'],
      use: ['regular', 'danger'],
      source: ['unknown', 'project', 'measured', 'valves', 'rooms'],
      path: ['unknown', 'yes', 'no'],
      hood: ['off', 'on'],
      mode: ['split', 'wet'],
      side: ['left', 'right'],
    };
    const valid = (v: any, k: any) => typeof v === 'string' && v.length < 41 && (!Object.hasOwn(allowed, k) || allowed[k].includes(v));
    function good(d: any) {
      return (
        d &&
        Object.keys(blank()).every((k) => k === 'counts' || k === 'parts' || valid(d[k], k)) &&
        d.counts &&
        Object.keys(places).every((k) => Number.isInteger(d.counts[k]) && d.counts[k] >= 0 && d.counts[k] <= 10) &&
        Object.keys(d.counts).length === 5 &&
        size(d) <= 10 &&
        d.parts &&
        Object.entries<Fields>(d.parts).every(
          ([id, r]) => /^(kitchen|wc|both|bath|other|trunk)[0-9]$/.test(id) && Object.keys(entry()).every((k) => valid(r[k], k)),
        )
      );
    }
    function restore() {
      try {
        const o = JSON.parse(localStorage.getItem(key) || 'null');
        if (!good(o?.data)) return;
        data = o.data;
        stage = [0, 1, 2].includes(o.stage) ? o.stage : 0;
        demo = o.demo === true;
        if (typeof o.selected === 'string') selected = o.selected;
        if (typeof o.part === 'string') part = o.part;
      } catch {}
    }
    const size = (d: Fields) => Object.values<number>(d.counts).reduce((a, b) => a + b, 0);
    function rec(id: string) {
      if (!Object.hasOwn(data.parts, id)) data.parts[id] = entry();
      return data.parts[id];
    }
    function clearPressures() {
      for (const r of Object.values<Fields>(data.parts)) {
        r.k = '';
        r.after = '';
      }
    }
    function setExample() {
      if (!demo) {
        backup = cloneNet(data);
        try {
          localStorage.setItem(key + '.own', JSON.stringify(backup));
        } catch {}
      }
      demo = true;
      data = blank();
      Object.assign(data.counts, { kitchen: 1, bath: 1, wc: 1 });
      Object.assign(data, { mode: 'wet', path: 'yes', source: 'project', supply: '100' });
      for (const [i, l] of Object.entries({ kitchen0: '4', bath0: '3', wc0: '2', trunk0: '5' }))
        Object.assign(rec(i), { len: l, area: i === 'trunk0' ? '' : '100' });
      selected = 'wet';
      part = 'trunk0';
      stage = 0;
    }
    function bad(msg: string, k?: any) {
      throw Object.assign(new Error(msg), { field: k });
    }
    function num(t: any, lo: number, hi: number, label: string, k: any, integer = false) {
      const s = String(t).trim().replace(',', '.'),
        x = Number(s);
      if (!/^(?:\d+\.?\d*|\.\d+)$/.test(s) || x < lo || x > hi || (integer && !Number.isInteger(x)))
        bad(label + ' — ' + (integer ? 'целое число ' : '') + 'от ' + f(lo, 4) + ' до ' + f(hi, 4) + '.', k);
      return x;
    }
    const get = (k: any, lo: number, hi: number, l: any) => num(data[k], lo, hi, l, k);
    function rooms(): Fields[] {
      const rows = [];
      for (const [kind, [txt, min, short]] of Object.entries(places)) {
        for (let i = 0; i < data.counts[kind]; i++) {
          const key = kind + i,
            r = rec(key);
          rows.push({
            key,
            kind,
            title: r.title.trim() || short + (data.counts[kind] > 1 ? ' ' + (i + 1) : ''),
            min,
            wet: !['other', 'kitchen'].includes(kind),
            r,
          });
        }
      }
      return rows;
    }
    function plan() {
      if (data.use !== 'regular') bad('Для оборудования с горением требуется отдельная проверка подачи воздуха и дымоудаления.', 'use');
      const rows = rooms();
      if (!rows.length) bad('Добавьте хотя бы одно помещение.');
      const names = new Set();
      for (const o of rows) {
        const id = o.key;
        const tag = o.title.toLocaleLowerCase('ru');
        if (names.has(tag)) bad('Укажите разные названия помещений.', id + '.title');
        names.add(tag);
        o.q = o.r.q.trim() || !o.min ? num(o.r.q, o.min || 0.1, 100000, 'Расход для помещения «' + o.title + '», м³/ч', id + '.q') : o.min;
      }
      const q = prec(rows.reduce((s, a) => s + a.q, 0)),
        hood = data.hood === 'on' ? get('boost', 0.1, 100000, 'Расход отдельного зонта, м³/ч') : 0;
      return { rows, q, hood, peak: prec(q + hood) };
    }
    function supply() {
      const p = roomUI.goals();
      if (data.source === 'rooms') {
        if (!p || p.type !== data.home)
          bad('Завершите шаг «Результат» в расчёте притока для этого типа жилья или выберите другой источник.', 'source');
        return {
          q: p.total,
          desc:
            (p.demo ? 'Учебный пример. ' : '') +
            (p.type === 'house'
              ? 'Для сравнения весь обмен принят как наружный приток. Проверьте долю свежего воздуха.'
              : 'Цель по комнатам. Проверьте подачу при сопротивлении сети.'),
          rows: p.rooms,
        };
      }
      if (data.source === 'unknown') return { q: null, desc: 'Измерьте подачу наружного воздуха или укажите данные проекта.' };
      if (data.source === 'valves') {
        const n = num(data.valves, 1, 1000, 'Количество клапанов', 'valves', true),
          v = get('valveQ', 0, 100000, 'Приток через один клапан, м³/ч');
        return { q: prec(n * v), desc: n + ' × ' + flow(v) + '. Значение верно только при указанном в паспорте перепаде давления на клапане.' };
      }
      return {
        q: get('supply', 0, 1000000, 'Наружный приток, м³/ч'),
        desc:
          data.source === 'measured'
            ? 'Приток по замеру. При смене режима вытяжки замер нужно повторить.'
            : 'Приток по проекту. Фактический расход требует проверки.',
      };
    }
    function relation(a: any, q: any) {
      if (a === null)
        return {
          title: 'Нужно подать ' + flow(q),
          text: 'Для равного обмена обеспечьте такой же приток наружного воздуха. Фактический баланс неизвестен.',
          tone: 'help',
        };
      const d = prec(a - q);
      return Math.abs(d) < 1e-7
        ? { title: 'Расходы совпадают', text: 'По сумме баланс есть. Проверьте, доходит ли воздух до всех комнат.', tone: 'even' }
        : d < 0
          ? {
              title: 'Не хватает притока · ' + flow(-d),
              text: 'Для равного обмена нужен дополнительный наружный воздух. Проверьте клапаны и приточную установку.',
              tone: 'warn',
            }
          : {
              title: 'Приток больше на ' + flow(d),
              text: 'Проверьте, как удалить излишек и настроить вытяжку. Сохраните необходимый приток для жильцов.',
              tone: 'warn',
            };
    }
    function networks(p: any) {
      const items: Fields[] = [],
        wet = p.rows.filter((o: any) => o.wet),
        merge = wet.length > 1 && data.mode === 'wet';
      if (merge) items.push({ key: 'wet', title: 'Санузлы', rows: wet });
      for (const o of p.rows) if (!merge || !o.wet) items.push({ key: o.key, title: o.title, rows: [o] });
      for (const g of items) g.q = prec(g.rows.reduce((s: any, o: any) => s + o.q, 0));
      return items;
    }
    function makeSystem(g: any) {
      const sections: any[] = [],
        leaves: any[] = [],
        seq = g.rows;
      function tube(a: any, id: string, q: any, name: string, leaf: any, i: number) {
        const key = a.key,
          r = rec(key),
          lim = leaf ? get('limit', 0.1, 20, 'Предел в ветвях, м/с') : get('common', 0.1, 20, 'Предел в общей трубе, м/с');
        const auto = Math.ceil(Math.sqrt((q * 1e6) / (900 * Math.PI * lim)) / 10) * 10;
        const d = r.d.trim() ? num(r.d, 1, 20000, 'Диаметр в мм', key + '.d') : auto;
        const v = (q * 1e6) / (900 * Math.PI * d * d);
        if (v > 70 || d > 20000) bad('Уточните расход и сечение «' + name + '». Скорость должна быть не выше 70 м/с, диаметр до 20 м.', key + '.d');
        const len = r.len.trim() ? num(r.len, 0.001, 10000, 'Длина в метрах', key + '.len') : null;
        const area = leaf && r.area.trim() ? num(r.area, 0.01, 1000000, 'Свободное сечение в см²', key + '.area') : null;
        const section = {
          key,
          id,
          name,
          r,
          q,
          d,
          v,
          lim,
          auto,
          len,
          leaf,
          area,
          face: area ? ((q / 3600) * 10000) / area : null,
          side: leaf && i < seq.length - 1,
        };
        sections.push(section);
        if (leaf) leaves.push(section);
        const t = line(d, len ?? 3);
        if (leaf) {
          t.roomTitle = name;
          t.roomQ = q;
          t.outlet = 'given';
          t.exit = '';
        }
        return t;
      }
      function build(i: number, id: string) {
        const a = seq[i];
        if (i === seq.length - 1) return tube(a, id, a.q, a.title, true, i);
        const q = prec(seq.slice(i).reduce((s: any, x: any) => s + x.q, 0)),
          t = tube({ key: 'trunk' + i }, id, q, i ? 'Сборный участок ' + (i + 1) : 'К вентилятору', false, i);
        t.dir = a.r.side;
        const b = tube(a, id + '2', a.q, a.title, true, i);
        t.kids = [build(i + 1, id + '1'), b];
        delete t.outlet;
        return t;
      }
      const tree = build(0, '');
      const byId = new Map(sections.map((a) => [a.id, a]));
      const m: Fields = netBuild({ net: routeValidate(tree, true) });
      m.geometryOnly = true;
      m.planning = true;
      m.exhaust = true;
      for (const a of m.lines) {
        const d = byId.get(a.id);
        a.q = d.q;
        a.planTitle = d.name;
        a.hi = d.v;
        for (const e of a.parts) {
          e.vel = e.vin = d.v;
          e.dp = null;
        }
      }
      return { ...g, sections, leaves, byId, m };
    }
    function pressure(g: any) {
      try {
        const air = get('rho', 0.05, 5, 'Плотность, кг/м³'),
          nu = get('nu', 1, 250, 'Кинематическая вязкость, мм²/с'),
          rough = get('rough', 0, 10, 'Шероховатость, мм');
        const values = new Map();
        for (const a of g.sections) {
          if (a.len === null) bad('Введите длину участка «' + a.name + '».', a.key + '.len');
          const zeta = num(a.r.k, 0, 1000, 'Сумма ζ участка «' + a.name + '»', a.key + '.k');
          const v = Engine.pressure({
            shape: 'o',
            A: 0,
            B: 0,
            solve: 'speed',
            speed: 0,
            D: a.d,
            q: a.q,
            air,
            nu,
            rough,
            len: a.len,
            zeta,
            localMode: 'given',
          });
          values.set(a.key, { ...v, zeta });
        }
        const after = num(g.sections[0].r.after, 0, 100000, 'Потери после вентилятора, Па', g.sections[0].key + '.after');
        const paths = g.leaves.map((a: any) => {
          const chain = g.sections.filter((t: any) => a.id.startsWith(t.id)).reverse();
          const p = chain.reduce((s: any, t: any) => s + values.get(t.key).sum, 0);
          return { name: a.name, p, chain };
        });
        const worst = paths.reduce((a: any, b: any) => (a.p >= b.p ? a : b));
        return { values, paths, worst, after, total: worst.p + after };
      } catch (e: any) {
        return { error: e.message };
      }
    }

    const btn = (job: any, label: string, primary = false) =>
      '<button type="button" data-exjob="' + job + '" class="exButton' + (primary ? ' isGreen' : '') + '">' + label + '</button>';
    const pick = (k: any, t: any, vals: any, v = data[k]) =>
      '<label>' +
      t +
      '<select data-ex="' +
      k +
      '">' +
      Object.entries(vals)
        .map(([a, name]) => '<option value="' + a + '"' + (v === a ? ' selected' : '') + '>' + esc(name) + '</option>')
        .join('') +
      '</select></label>';
    const inp = (k: any, t: any, placeholder = '', v = data[k], type = 'decimal') =>
      '<label>' +
      t +
      '<input data-ex="' +
      k +
      '" inputmode="' +
      type +
      '" maxlength="' +
      (type === 'text' ? 30 : 14) +
      '" value="' +
      esc(v) +
      '" placeholder="' +
      esc(placeholder) +
      '"></label>';
    const attr = (a: any, k: any, t: any, h = '', type = 'decimal') => inp(a.key + '.' + k, t, h, a.r[k], type);
    const risk =
      'При газовых приборах, печи, камине или дымоходе вентилятор может вызвать обратную тягу с попаданием продуктов сгорания в помещение. Нужна проверка специалистом. Эта форма для такого случая не подходит.';
    const ways = 'Путь воздуха при закрытых дверях';
    const source = () =>
      '<p class="exSmall">Ориентиры для режима обслуживания по ' +
      (data.home === 'house' ? airLink(spHouse, 'СП 55.13330.2016, п. 9.7') : airLink(spFlat, 'СП 54.13330.2022, табл. 7.1 и п. 9.10–9.12')) +
      '. Уточните требования проекта и доступность каналов. ' +
      airLink(safety, 'МЧС о риске обратной тяги') +
      '.</p>';
    const atDoor = () =>
      data.path === 'no'
        ? 'Двери перекрывают путь. Даже при равных суммах воздух может не дойти до вытяжки. Предусмотрите переток по проекту.'
        : data.path === 'yes'
          ? 'Проверьте, достаточно ли проходного сечения при закрытых дверях.'
          : 'Проверьте переток через зазоры или решётки в дверях. Равенство общих расходов не гарантирует приток в каждую комнату.';
    function startPage() {
      let h =
        '<div class="exHead"><h3>Сколько воздуха нужно удалить?</h3>' +
        (!demo ? btn('demo', 'Пример с тремя помещениями') : '') +
        '</div>' +
        '<div class="exGrid">' +
        pick('home', 'Жильё', { flat: 'Квартира', house: 'Одноквартирный дом' }) +
        pick('use', 'Есть газовые приборы, печь или камин?', { regular: 'Нет, дымохода тоже нет', danger: 'Да или не знаю' }) +
        '</div>';
      if (data.use === 'danger') return h + '<div class="exBox warn">' + risk + '</div>' + source();
      h +=
        '<p>Укажите число помещений. Ванную и туалет за одной дверью считайте как один совмещённый санузел. Кухонный зонт над плитой учитывается отдельно.</p>' +
        '<section id="exBalance"><div id="exHeadline" aria-live="polite"></div><div class="exColumns"><div><div class="exCounters">' +
        Object.entries(places)
          .map(
            ([k, [txt, min]]) =>
              '<div><div>' +
              txt +
              '<small>' +
              (min ? 'от ' + flow(min) + ' на помещение' : 'Задайте свой расход') +
              '</small></div><div class="exCounter"><button type="button" data-minus="' +
              k +
              '" aria-label="Убрать · ' +
              txt +
              '" ' +
              (!data.counts[k] ? 'disabled' : '') +
              '>−</button><b id="exCount-' +
              k +
              '">' +
              data.counts[k] +
              '</b><button type="button" data-plus="' +
              k +
              '" aria-label="Добавить · ' +
              txt +
              '" ' +
              (size(data) >= 10 ? 'disabled' : '') +
              '>+</button></div></div>',
          )
          .join('') +
        '</div>' +
        (size(data)
          ? '<details class="exDetails" ' +
            (data.counts.other || rooms().some((o) => o.r.q || o.r.title) ? 'open' : '') +
            '><summary>Названия и свои расходы по помещениям</summary><p class="exSmall">Пустое поле расхода означает указанный минимум. Для другого помещения введите значение по проекту.</p>' +
            rooms()
              .map(
                (a) =>
                  '<div class="exGrid">' +
                  attr(a, 'title', places[a.kind][2] + ' · название', a.title, 'text') +
                  attr(a, 'q', 'Удаление, м³/ч', a.min ? 'От ' + a.min : 'По проекту') +
                  '</div>',
              )
              .join('') +
            '</details>'
          : '') +
        '<p class="exSmall">До 10 помещений на одном этаже. Не подключайте вентилятор к общедомовой шахте без проверки проекта.</p></div>' +
        '<div class="exSupply"><h4>Откуда придёт свежий воздух?</h4>' +
        pick('source', 'Приток с улицы', {
          unknown: 'Пока не знаю',
          rooms: 'Из расчёта по комнатам',
          measured: 'Знаю по замеру',
          project: 'Знаю по проекту',
          valves: 'Через одинаковые клапаны',
        }) +
        (['project', 'measured'].includes(data.source)
          ? inp('supply', 'Всего поступает, м³/ч', 'Укажите расход наружного воздуха')
          : data.source === 'valves'
            ? '<div class="exGrid">' +
              inp('valves', 'Клапанов, шт.', '', '' + data.valves, 'numeric') +
              inp('valveQ', 'Через один, м³/ч', 'По паспорту') +
              '</div><p class="exSmall">Укажите производительность при рабочем перепаде давления. Если он неизвестен, выберите «Пока не знаю».</p>'
            : data.source === 'rooms'
              ? '<div class="exFrom">' + describeRooms() + '</div>'
              : '<p class="exSmall">Без данных о притоке покажем, сколько нужно подать для компенсации. Щели в окнах не считаем гарантированным притоком.</p>') +
        pick('path', ways, { unknown: 'Нужно проверить', yes: 'Есть зазоры или решётки', no: 'Двери закрываются плотно' }) +
        pick('hood', 'Зонт над плитой', { off: 'Выключен или рециркуляция', on: 'Работает на отдельный выброс' }) +
        (data.hood === 'on'
          ? inp('boost', 'Удаление через зонт, м³/ч', 'Расход в рабочем режиме') +
            '<p class="exSmall">Для отдельного канала учитываем зонт только в балансе при совместной работе.</p>'
          : '') +
        '</div></div><div id="exAdvice"></div></section>' +
        '<div class="exPath"><span>Улица</span> → <span>Клапан или приточная установка</span> → <span>Жилые комнаты</span> → <span>Переток под дверьми</span> → <span>Вытяжка</span></div>' +
        '<p class="exSmall">При нехватке притока тяга может ослабнуть или измениться на обратную. Воздух может поступать через щели и шахты вместе с запахами. Проверьте режим с закрытыми окнами и дверями.</p>';
      return h;
    }
    function describeRooms() {
      const p = roomUI.goals();
      return (
        (p && p.type === data.home
          ? '<b>' +
            flow(p.total) +
            '</b> · ' +
            (p.demo ? 'учебный пример' : 'цель по комнатам') +
            '<details><summary>Распределение по комнатам</summary>' +
            p.rooms.map((t: any) => '<p>' + esc(t.name) + ' · ' + flow(t.q) + '</p>').join('') +
            '</details>'
          : '<p>Сначала завершите расчёт притока для выбранного жилья.</p>') + btn('rooms', 'Открыть расчёт притока')
      );
    }
    function balance(p: any, s: any) {
      const mode = relation(s.q, p.q),
        peak = relation(s.q, p.peak);
      return (
        '<div class="exTotals"><div>Вытяжка без зонта<strong>' +
        flow(p.q) +
        '</strong></div><div>Приток с улицы<strong>' +
        (s.q === null ? 'Неизвестен' : flow(s.q)) +
        '</strong></div><div class="' +
        mode.tone +
        '">Обычный режим<strong>' +
        mode.title +
        '</strong></div></div>' +
        '<p>' +
        mode.text +
        ' ' +
        s.desc +
        '</p>' +
        (p.hood
          ? '<div class="exBox ' +
            peak.tone +
            '"><b>При включённом зонте · ' +
            flow(p.peak) +
            '</b><br>При неизменном притоке · ' +
            peak.title +
            '. ' +
            peak.text +
            '</div>'
          : '') +
        '<p class="' +
        (data.path === 'no' ? 'exAlert' : 'exSmall') +
        '">' +
        atDoor() +
        '</p>'
      );
    }
    function refreshBalance() {
      const box = $('#exHeadline');
      if (!box) return;
      const under = $('#exAdvice');
      under.replaceChildren();
      let p;
      try {
        p = plan();
        box.innerHTML = balance(p, supply());
        while (box.children.length > 1) under.appendChild(box.children[1]);
      } catch (e: any) {
        box.innerHTML =
          '<div class="exBox ' + (size(data) ? 'warn' : 'help') + '">' + (p ? '<b>Вытяжка ' + flow(p.q) + '</b> · ' : '') + esc(e.message) + '</div>';
      }
    }
    function groupList() {
      const list = networks(plan());
      if (!list.some((g) => g.key === selected)) {
        selected = list[0].key;
        part = '';
      }
      return list;
    }
    function group() {
      return groupList().find((g) => g.key === selected);
    }
    function tabs() {
      const list = groupList();
      return (
        '<div class="exTabs" role="group" aria-label="Раздельные вытяжные линии">' +
        list
          .map(
            (g) =>
              '<button type="button" data-exgroup="' +
              g.key +
              '" aria-pressed="' +
              (g.key === selected) +
              '">' +
              esc(g.title) +
              '<b>' +
              flow(g.q) +
              '</b></button>',
          )
          .join('') +
        '</div>'
      );
    }
    function sections(g: any) {
      const all: any[] = [];
      function walk(i: number) {
        if (i === g.rows.length - 1) {
          all.push({ ...g.rows[i], leaf: true, side: false });
          return;
        }
        const key = 'trunk' + i;
        all.push({ key, r: rec(key), name: i ? 'Сборный участок ' + (i + 1) : 'К вентилятору', leaf: false });
        all.push({ ...g.rows[i], leaf: true, side: true });
        walk(i + 1);
      }
      walk(0);
      return all.map((a) => ({ ...a, name: a.name || a.title }));
    }
    function layout() {
      const p = plan(),
        s = supply(),
        wet = p.rows.filter((a) => a.wet).length;
      return (
        '<div class="exHead"><h3>От решёток к вентилятору</h3>' +
        btn('prev', 'Изменить помещения') +
        '</div>' +
        '<div class="exSummary">' +
        (p.hood ? 'Без зонта · ' : '') +
        'Вытяжка ' +
        flow(p.q) +
        ' · ' +
        relation(s.q, p.q).title +
        '</div>' +
        (wet > 1 ? pick('mode', 'Как подключены санузлы?', { split: 'Отдельные линии', wet: 'Общая линия по проекту' }) : '') +
        '<p class="exSmall">Кухня всегда показана отдельно. Общую трассу санузлов выбирайте только при наличии такого решения в проекте. Исключите обратный переток из одной вытяжной ветви в другую.</p>' +
        tabs() +
        '<div class="exPlot"><div><div id="exMount"></div><div id="exFocus" aria-live="polite"></div></div>' +
        '<div><h4>Участки выбранной трассы</h4><div id="exParts"></div><div id="exEditor"></div></div></div>' +
        '<details class="exDetails"><summary>Подбор диаметров и пределы скорости</summary><p>Выбираем внутренний диаметр с округлением вверх до 10 мм. Сверьте доступные размеры с изготовителем. Исходные пределы 2,5 и 3,5 м/с — настраиваемые ориентиры для ветви и общей трубы в коридоре. В жилых помещениях используйте ориентир для комнат. ' +
        speedScope() +
        ' Для одной вытяжной системы уточните пределы по проекту.</p><div class="exGrid">' +
        inp('limit', 'Ветви, м/с') +
        inp('common', 'Общая труба, м/с') +
        '</div></details>' +
        '<p class="exSmall">Стрелки идут от помещений к вентилятору. При пустой длине отрезок на схеме условно показан как 3 м. В потери давления эта длина не подставляется. После смены расхода, сечения или схемы заново укажите сопротивления.</p>'
      );
    }
    function editor(g: any) {
      const list = sections(g);
      let a = list.find((v) => v.key === part) || list[0];
      part = a.key;
      $('#exEditor').innerHTML =
        '<div class="exEditor"><h4>' +
        esc(a.name) +
        '</h4><div class="exGrid">' +
        attr(a, 'len', 'Длина, м', 'По плану') +
        attr(a, 'd', 'Диаметр внутри, мм', 'Автоподбор') +
        (a.leaf ? attr(a, 'area', 'Проходы решётки, см²', 'Из паспорта') : '') +
        (a.side ? pick(a.key + '.side', 'Сторона на схеме', { right: 'Справа', left: 'Слева' }, a.r.side) : '') +
        '</div></div>';
    }
    function updateLayout(reset = false) {
      const g = group(),
        parts = $('#exParts'),
        box = $('#exFocus'),
        mount = $('#exMount');
      const lst = sections(g);
      let sys: any;
      try {
        sys = makeSystem(g);
      } catch (e: any) {
        box.innerHTML = '<div class="exBox warn">' + esc(e.message) + '</div>';
        mount.hidden = true;
        model = null;
      }
      parts.innerHTML = lst
        .map((a) => {
          const v = sys?.sections.find((t: any) => t.key === a.key);
          return (
            '<button type="button" data-expick="' +
            a.key +
            '" aria-pressed="' +
            (a.key === part) +
            '"><span>' +
            esc(a.name) +
            (v ? '<small>' + flow(v.q) + '</small>' : '') +
            '</span>' +
            (v
              ? '<span>Ø' +
                f(v.d, 3) +
                ' мм<small class="' +
                (v.v > v.lim ? 'exAlert' : '') +
                '">' +
                f(v.v) +
                ' м/с' +
                (v.v > v.lim ? ' ↑' : '') +
                '</small></span>'
              : '') +
            '</button>'
          );
        })
        .join('');
      if (!sys) return;
      model = sys;
      mount.hidden = false;
      const a = sys.sections.find((t: any) => t.key === part) || sys.sections[0];
      if (!view)
        view = spatialView(space, (obj: any) => {
          if (model) focus(model.byId.get(obj.id)?.key);
        });
      if (reset) view.home();
      view.update(sys.m, Infinity, a.id, -1);
      const advice =
        a.v > a.lim + 1e-8
          ? 'Скорость выше указанного предела. Возможен шум. При этом расходе попробуйте Ø' + f(a.auto) + ' мм или больше.'
          : 'Для подбора принят предел ' + f(a.lim) + ' м/с внутри канала. Проверьте шум решётки и вентилятора по паспорту.';
      box.innerHTML =
        '<div class="exBox ' +
        (a.v > a.lim ? 'warn' : 'help') +
        '"><b>' +
        esc(a.name) +
        ' · ' +
        flow(a.q) +
        ' · Ø' +
        f(a.d, 3) +
        ' мм · ' +
        f(a.v) +
        ' м/с</b><p>' +
        advice +
        '</p>' +
        (a.leaf
          ? a.face !== null
            ? '<p>На входе в решётку <b>' +
              f(a.face, 3) +
              ' м/с</b>. Если удвоить свободное сечение, скорость снизится до ' +
              f(a.face / 2, 3) +
              ' м/с.</p>'
            : '<p>Введите суммарную площадь открытых проходов решётки без рамки и ламелей, чтобы увидеть скорость на входе.</p>'
          : '<p>Здесь складываются расходы подключённых ветвей.</p>') +
        '</div>';
    }
    function focus(id: string) {
      if (!id) return;
      part = id;
      editor(group());
      updateLayout();
      store();
    }

    function engineering() {
      const g = makeSystem(group());
      return (
        '<h3>Какое давление нужно вентилятору?</h3><p>Проверка по целевым расходам для каждой независимой линии. Считаем потери вдоль каждого пути от комнаты до вентилятора и выбираем путь с наибольшими потерями.</p>' +
        '<div class="exAir">' +
        inp('rho', 'Плотность воздуха, кг/м³') +
        inp('nu', 'Вязкость, мм²/с') +
        inp('rough', 'Шероховатость, мм', 'По материалу канала') +
        '</div>' +
        '<p class="exSmall">Плотность и кинематическая вязкость заданы для примера. Уточните свойства воздуха. Для гладкой стенки явно укажите 0 мм.</p>' +
        tabs() +
        '<p>Введите сумму коэффициентов местного сопротивления (ζ) из проекта или паспорта для каждого участка. Используйте значения для слияния потоков при заданном соотношении расходов. У каждого пути через тройник свой коэффициент.</p>' +
        '<details class="exDetails"><summary>Какие сопротивления учитывать?</summary><p>Двигайтесь от решётки до вентилятора. Включайте вход через решётку, повороты и переходы на участке. Потери слияния относят к подходящей ветви, отдельно для каждого пути. Приведите все ζ к скорости именно в этом участке. Каждый элемент включайте один раз. Если местных сопротивлений на участке действительно нет, укажите 0. Отрицательные коэффициенты этот режим не поддерживает.</p><p>В поле после вентилятора внесите полные потери до наружного воздуха с учётом выброса. Если их не знаете, оставьте поле пустым. Баланс учитывает одну рабочую точку. Необходимы проверка характеристики вентилятора, балансировка ветвей и проверка приточных устройств.</p></details>' +
        g.sections
          .map(
            (a: any) =>
              '<div class="exPress"><div><b>' +
              esc(a.name) +
              '</b><small>Ø' +
              f(a.d) +
              ' мм · ' +
              flow(a.q) +
              ' · ' +
              f(a.v) +
              ' м/с</small></div>' +
              attr(a, 'len', 'Длина, м', 'По плану') +
              attr(a, 'k', 'Сумма ζ', 'По проекту') +
              '</div>',
          )
          .join('') +
        '<div class="exAfter">' +
        attr(g.sections[0], 'after', 'Потери после вентилятора, Па', 'Включая выброс наружу') +
        '</div>' +
        '<div id="exPressure" aria-live="polite"></div><p class="exSmall">Для механической вытяжки с одинаковым полным давлением в помещениях и снаружи. Не учтены ветер, естественная тяга, разрежение из-за недостаточного притока и сопротивление перетоку. По результату нельзя подтвердить работу общедомовой шахты.</p>'
      );
    }
    function updatePressure() {
      const el = $('#exPressure');
      try {
        const g = makeSystem(group()),
          x = pressure(g);
        if (x.error) throw Error(x.error);
        el.innerHTML =
          '<div class="exBox even"><b>Расчётное полное давление · ' +
          f(x.total) +
          ' Па при ' +
          flow(g.q) +
          '</b><p>Определяющий путь от помещения «' +
          esc(x.worst.name) +
          '» до вентилятора · ' +
          f(x.worst.p) +
          ' Па. После вентилятора ещё ' +
          f(x.after) +
          ' Па.</p></div>' +
          '<h4>Проверка по ветвям</h4>' +
          x.paths
            .map(
              (t: any) =>
                '<div class="exResult"><b>' +
                esc(t.name) +
                '</b><span>До вентилятора ' +
                f(t.p) +
                ' Па</span><span>Для балансировки ' +
                f(x.worst.p - t.p) +
                ' Па</span></div>',
            )
            .join('') +
          '<p class="exSmall">' +
          (x.paths.length > 1
            ? 'Разницу давлений между параллельными путями нужно компенсировать при наладке. Потери параллельных путей не складываются. '
            : '') +
          'Для окончательного выбора проверьте расход при этом полном давлении по кривой вентилятора.</p>' +
          '<details class="exDetails"><summary>Трение и местные потери по участкам</summary>' +
          g.sections
            .map((a: any) => {
              const z = x.values!.get(a.key);
              return (
                '<p><b>' +
                esc(a.name) +
                '</b> · трение ' +
                f(z.fr, 3) +
                ' Па, местные потери ' +
                f(z.local, 3) +
                ' Па. Итого ' +
                f(z.sum, 3) +
                ' Па.</p>'
              );
            })
            .join('') +
          '</details>';
      } catch (e: any) {
        el.innerHTML = '<div class="exBox warn"><b>Давление пока не рассчитано</b><p>' + esc(e.message) + '</p></div>';
      }
    }
    function report() {
      const p = plan(),
        s = supply(),
        nets = networks(p).map(makeSystem);
      const title = ['Вытяжная вентиляция', 'Значение', 'Пояснение'],
        main = [
          title,
          ['Жильё', data.home === 'flat' ? 'Квартира' : 'Одноквартирный дом', demo ? 'Учебный пример' : 'Предварительный расчёт'],
          ['Наружный приток, м³/ч', s.q ?? 'Неизвестен', s.desc],
          ['Вытяжка, м³/ч', p.q, relation(s.q, p.q).title],
          ['Переток', data.path === 'yes' ? 'Предусмотрен' : data.path === 'no' ? 'Ограничен' : 'Не проверен', atDoor()],
        ];
      if (p.hood)
        main.push(['Отдельный зонт, м³/ч', p.hood, 'При самостоятельном выбросе'], ['Совместно, м³/ч', p.peak, relation(s.q, p.peak).title]);
      if (s.rows) for (const row of s.rows) main.push(['Цель притока, м³/ч', row.q, row.name]);
      const parts = [
        [
          'Линия',
          'Участок',
          'Расход, м³/ч',
          'Диаметр внутри, мм',
          'Скорость, м/с',
          'Длина, м',
          'Проходы, см²',
          'На решётке, м/с',
          'Сумма ζ',
          'Трение, Па',
          'Местные потери, Па',
        ],
      ];
      const paths = [
        [
          'Линия',
          'Начало пути',
          'Расход линии, м³/ч',
          'До вентилятора, Па',
          'Добавить для балансировки, Па',
          'После вентилятора, Па',
          'Необходимое полное давление, Па',
          'Примечание',
        ],
      ];
      let h =
        '<h2>Вытяжка и баланс воздуха</h2><p>' +
        (demo ? 'Учебный пример. ' : '') +
        main[1][1] +
        '. Одновременная работа по заданным расходам.</p>' +
        balance(p, s);
      for (const g of nets) {
        const x = pressure(g);
        h +=
          '<h3>' +
          esc(g.title) +
          ' · ' +
          flow(g.q) +
          '</h3><table class="netRows"><thead><tr><th>Участок</th><th>м³/ч</th><th>Ø, мм</th><th>м/с</th><th>Длина, м</th><th>Решётка, м/с</th><th>Сумма ζ</th></tr></thead><tbody>';
        for (const a of g.sections) {
          const v = x.values?.get(a.key);
          parts.push([g.title, a.name, a.q, a.d, a.v, a.len ?? '', a.area ?? '', a.face ?? '', v?.zeta ?? '', v?.fr ?? '', v?.local ?? '']);
          h +=
            '<tr>' +
            [
              a.name,
              f(a.q, 4),
              f(a.d, 3),
              f(a.v, 3),
              a.len === null ? '—' : f(a.len, 3),
              a.face === null ? '—' : f(a.face, 3),
              v ? f(v.zeta, 4) : '—',
            ]
              .map((t) => '<td>' + esc(t) + '</td>')
              .join('') +
            '</tr>';
        }
        h += '</tbody></table>';
        if (x.error) {
          h += '<p>Давление не рассчитано. ' + esc(x.error) + '</p>';
          paths.push([g.title, '—', g.q, '', '', '', '', 'Давление не рассчитано. ' + x.error]);
        } else {
          h += '<p>Полное давление ' + f(x.total, 3) + ' Па. Потери после вентилятора ' + f(x.after, 3) + ' Па.</p>';
          for (const a of x.paths) {
            paths.push([g.title, a.name, g.q, a.p, x.worst.p - a.p, x.after, x.total, 'При целевых расходах']);
            h += '<p>' + esc(a.name) + ' · путь до вентилятора ' + f(a.p, 3) + ' Па, разница для балансировки ' + f(x.worst.p - a.p, 3) + ' Па.</p>';
          }
        }
      }
      const scope =
        'Предварительная оценка по целевым расходам. Нужны проверка реальной подачи наружного воздуха, балансировка и проверка характеристики вентилятора. Естественная тяга, ветер, сопротивление притоку и перетоку не учтены.';
      const props =
        'Плотность ' +
        data.rho +
        ' кг/м³, кинематическая вязкость ' +
        data.nu +
        ' мм²/с, шероховатость ' +
        (data.rough.trim() ? data.rough + ' мм' : 'не указана') +
        '.';
      main.push(
        ['Воздух и каналы', 'Ввод', props],
        ['Ограничения', 'Проверить', scope],
        ['Основание', 'Режим обслуживания', data.home === 'flat' ? 'СП 54.13330.2022, таблица 7.1' : 'СП 55.13330.2016, п. 9.7'],
      );
      h += '<p>' + esc(props) + '</p><p>' + scope + '</p>' + source();
      return {
        html: h,
        sheets: [
          ['Баланс', main, [34, 29, 74]],
          ['Вытяжные линии', parts, [28, 29, 17, 21, 18, 13, 17, 19, 13, 16, 25]],
          ['Давление', paths, [28, 28, 22, 22, 27, 23, 28, 53]],
        ],
      };
    }
    function printable() {
      if (stage === 0) {
        if (data.use === 'danger') return '<p>' + risk + '</p>';
        try {
          const p = plan();
          return (
            '<h2>Баланс воздуха</h2>' +
            (demo ? '<p>Учебный пример.</p>' : '') +
            balance(p, supply()) +
            p.rows.map((r) => '<p>' + esc(r.title) + ' · ' + flow(r.q) + '</p>').join('') +
            source()
          );
        } catch (e: any) {
          return '<p>' + esc(e.message) + '</p>';
        }
      }
      try {
        return report().html;
      } catch (e: any) {
        return '<p>' + esc(e.message) + '</p>';
      }
    }

    const space = document.createElement('div');
    space.className = 'atlas';
    space.id = 'exSpace';
    function validStage() {
      if (stage < 1) return;
      try {
        plan();
        supply();
      } catch {
        stage = 0;
        return;
      }
      if (stage === 2)
        try {
          networks(plan()).forEach(makeSystem);
        } catch {
          stage = 1;
        }
    }
    function draw(scroll = false) {
      validStage();
      const ok = data.use === 'regular';
      host.innerHTML =
        '<nav class="exStages" aria-label="Этапы расчёта вытяжки">' +
        stepNames
          .map(
            (name, i) =>
              '<button type="button" data-exstep="' +
              i +
              '" ' +
              (stage === i ? 'aria-current="step"' : i > stage ? 'disabled' : '') +
              '><b>' +
              (i + 1) +
              '</b>' +
              name +
              '</button>',
          )
          .join('') +
        '</nav>' +
        (demo ? '<div class="exDemo">Учебный пример · плановые данные и длины условны ' + btn('restore', 'Вернуть свои данные') + '</div>' : '') +
        (notice ? '<p class="exBox help" id="exNotice">' + esc(notice) + '</p>' : '') +
        [startPage, layout, engineering][stage]() +
        '<div role="alert" id="exError" class="exBox warn" hidden></div>' +
        (ok
          ? '<div class="exActions">' +
            (stage ? btn('prev', stage === 2 ? 'К трассам' : 'К балансу') + btn('excel', 'Excel') + btn('print', 'Печать или PDF') : '') +
            (stage < 2
              ? btn('next', stage ? 'Рассчитать давление' : 'Подобрать каналы и открыть 3D', true)
              : btn('first', 'Вернуться к балансу', true)) +
            '</div>' +
            source()
          : '');
      if (stage === 0) refreshBalance();
      if (stage === 1) {
        $('#exMount').appendChild(space);
        editor(group());
        updateLayout(true);
      }
      if (stage === 2) updatePressure();
      store();
      if (scroll) host.scrollIntoView({ block: 'start' });
    }
    function error(e: any) {
      const b = $('#exError');
      b.textContent = e.message;
      b.hidden = false;
      const el = [...host.querySelectorAll<Control>('[data-ex]')].find((t) => t.dataset.ex === e.field);
      if (el) {
        el.setAttribute('aria-invalid', 'true');
        const box = el.closest('details');
        if (box) box.open = true;
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: 'center' });
      } else b.scrollIntoView({ block: 'center' });
    }
    function clearError() {
      $('#exError').hidden = true;
      host.querySelectorAll<Control>('[aria-invalid]').forEach((t) => t.removeAttribute('aria-invalid'));
      if ($('#exNotice')) $('#exNotice').hidden = true;
      notice = '';
    }
    function select(compare = false) {
      if (roomUI.active) roomUI.leave();
      if (!host.hasChildNodes()) restore();
      if (compare) {
        const p = roomUI.goals();
        if (p) {
          if (demo) {
            const current = backup || readBackup();
            data = current && good(current) ? cloneNet(current) : blank();
            demo = false;
          }
          if (data.home !== p.type) {
            data.home = p.type;
            clearPressures();
          }
          data.source = 'rooms';
          stage = 0;
          notice =
            (p.demo ? 'Использован учебный пример. ' : '') +
            'Для сравнения взят приток ' +
            flow(p.total) +
            '. Выберите помещения, из которых удаляется воздух.';
        }
      }
      active = true;
      intro.classList.add('isEx');
      host.hidden = false;
      for (const k of ['checkSize', 'needSize', 'roomTask']) $('#' + k).setAttribute('aria-pressed', 'false');
      task.setAttribute('aria-pressed', 'true');
      draw();
      address('#exhaust');
      $('#ask').scrollIntoView({ block: 'start' });
    }
    function leave() {
      active = false;
      intro.classList.remove('isEx');
      host.hidden = true;
      task.setAttribute('aria-pressed', 'false');
      notice = '';
      if (navigation.hash === '#exhaust') address('#home');
    }
    function readBackup() {
      try {
        return JSON.parse(localStorage.getItem(key + '.own') || 'null');
      } catch {
        return null;
      }
    }
    function onChange(e: any) {
      const t = e.target as Control,
        k = t.dataset.ex;
      if (!k || e.type !== (t.tagName === 'SELECT' ? 'change' : 'input')) return;
      clearError();
      const [id, sub] = k.split('.');
      if (sub) rec(id)[sub] = t.value;
      else data[id] = t.value;
      if (k === 'source') {
        data.supply = '';
        data.valves = '';
        data.valveQ = '';
      }
      if (k === 'home' && data.source === 'rooms' && roomUI.goals()?.type !== data.home) data.source = 'unknown';
      if (k === 'hood') data.boost = '';
      if (['home', 'mode', 'limit', 'common'].includes(k) || ['q', 'd', 'side', 'area'].includes(sub)) {
        const used = Object.values<Fields>(data.parts).some((v) => v.k || v.after);
        clearPressures();
        if (used) {
          notice = 'Расход или трасса изменились. Введите сопротивления для новых условий.';
          $('#exError').hidden = false;
          $('#exError').textContent = notice;
        }
      }
      if (k === 'mode') {
        selected = data.mode === 'wet' ? 'wet' : '';
        part = '';
      }
      if (t.tagName === 'SELECT' && sub !== 'side') {
        draw();
        return;
      }
      if (stage === 0) refreshBalance();
      if (stage === 1) updateLayout();
      if (stage === 2) updatePressure();
      store();
    }
    host.addEventListener('input', onChange);
    host.addEventListener('change', onChange);
    host.addEventListener('click', (e) => {
      const b = (e.target as Control).closest('button');
      if (!b || b.dataset.cam) return;
      const { exjob: job, exstep, exgroup, expick, plus, minus } = b.dataset;
      clearError();
      try {
        if (plus || minus) {
          if (Object.values<Fields>(data.parts).some((v) => v.k || v.after))
            notice = 'Состав помещений меняется. Укажите сопротивления для новой схемы.';
          const k = (plus || minus)!;
          if ((plus && size(data) >= 10) || (minus && !data.counts[k])) return;
          if (minus) delete data.parts[k + (data.counts[k] - 1)];
          data.counts[k] += plus ? 1 : -1;
          clearPressures();
          selected = '';
          part = '';
          draw();
          return;
        }
        if (exstep !== undefined) {
          if (+exstep < stage) {
            stage = +exstep;
            draw(true);
          }
          return;
        }
        if (exgroup) {
          selected = exgroup;
          part = '';
          draw();
          return;
        }
        if (expick) {
          focus(expick);
          return;
        }
        if (job === 'rooms') {
          roomUI.select();
          return;
        }
        if (job === 'demo') {
          setExample();
          draw(true);
          return;
        }
        if (job === 'restore') {
          const d = backup || readBackup();
          data = good(d) ? cloneNet(d) : blank();
          demo = false;
          selected = '';
          part = '';
          stage = 0;
          draw(true);
          return;
        }
        if (job === 'next') {
          const p = plan();
          supply();
          if (stage === 1)
            for (const g of networks(p)) {
              try {
                makeSystem(g);
              } catch (e: any) {
                selected = g.key;
                part = e.field?.split('.')[0] || '';
                draw();
                throw e;
              }
            }
          stage++;
          draw(true);
        } else if (job === 'first' || job === 'prev') {
          stage = job === 'first' ? 0 : Math.max(0, stage - 1);
          draw(true);
        } else if (job === 'excel') airWorkbook(report().sheets, 'Вытяжка и баланс воздуха');
        else if (job === 'print') {
          report();
          window.print();
        }
      } catch (e) {
        error(e);
      }
    });
    task.onclick = () => select();
    return {
      get active() {
        return active;
      },
      select,
      leave,
      printable,
    };
  }

  let roomUI: any, exUI: any;
  function simplePanel() {
    const id = (k: string) => $('#' + k),
      show = (k: any, b: any) => (id(k).hidden = !b),
      set = (k: any, t: any) => (id(k).textContent = t),
      press = (k: any, b: any) => id(k).setAttribute('aria-pressed', String(b));
    const saveKey = 'ui.air.home.2',
      controls = [...id('intro').querySelectorAll<Control>('input,select')];
    let size = false,
      rect = false,
      params: any = null,
      selected = 0,
      lastPrint = '';
    const speedHelp = attachGuide();
    const inputs = $('#intro .simpleData');
    inputs.append($('#intro .engLaunch'));
    const jump = document.createElement('button');
    jump.id = 'airJump';
    jump.type = 'button';
    jump.hidden = true;
    const jumpTitle = document.createElement('span');
    const jumpValue = document.createElement('b');
    jump.append(jumpTitle, jumpValue);
    const result = $('#intro .simpleResult');
    jump.onclick = () => result.scrollIntoView({ block: 'center' });
    inputs.insertAdjacentHTML(
      'afterbegin',
      '<div class="air-params"><h2>Параметры воздуховода</h2><button type="button" id="airReset">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 3 8M3 4v7h7"/></svg>Сбросить</button></div>',
    );
    inputs.prepend(jump);
    id('sValue').insertAdjacentHTML('afterend', '<span id="airProfile"></span>');
    id('simpleNumber').insertAdjacentHTML(
      'beforeend',
      '<div class="air-view"><div role="group" aria-label="Вид воздуховода">' +
        '<button type="button" id="airSolid" aria-pressed="true">3D</button>' +
        '<button type="button" id="airSection" aria-pressed="false">Сечение</button></div>' +
        '<canvas tabindex="0" id="airCanvas" aria-label="Модель воздуховода. Вращайте мышью или стрелками, клавиша Home возвращает исходный вид."></canvas></div>',
    );
    $('.air-view').append(id('sectionArt'));
    const canvas = host.querySelector<HTMLCanvasElement>('#airCanvas')!;
    const sample = DuctViewer(canvas, true);
    function projection(solid: boolean) {
      press('airSolid', solid);
      press('airSection', !solid);
      show('airCanvas', solid);
      show('sectionArt', !solid);
    }
    id('airSolid').onclick = () => projection(true);
    id('airSection').onclick = () => projection(false);
    projection(true);
    const conditions = document.createElement('details');
    conditions.className = 'air-conditions';
    conditions.innerHTML = '<summary>Расположение канала и скорость у решётки</summary>';
    id('sGuide').before(conditions);
    conditions.append(id('sGuide'));
    try {
      const state = JSON.parse(localStorage.getItem(saveKey) || 'null');
      if (state?.schema === SCHEMA) {
        size = state.size === true;
        rect = state.rect === true;
        for (const f of controls) {
          const str = state[f.id];
          if (typeof str === 'string' && str.length <= 24 && (!f.options || [...f.options].some((x) => x.value === str))) f.value = str;
        }
        if (Number.isFinite(state.selected)) selected = state.selected;
      }
    } catch {}
    function remember() {
      try {
        localStorage.setItem(
          saveKey,
          JSON.stringify({ schema: SCHEMA, size, rect, selected, ...Object.fromEntries(controls.map((f) => [f.id, f.value])) }),
        );
      } catch {}
    }
    function number(key: any, lo: number, hi: number, what: any, integer = false) {
      const el = id(key),
        v = el.value.trim().replace(/\s/g, '').replace(',', '.').replace('−', '-'),
        x = Number(v);
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) || !Number.isFinite(x) || x < lo || x > hi || (integer && !Number.isInteger(x))) {
        el.setAttribute('aria-invalid', 'true');
        throw Error('Укажите ' + what + ' от ' + fmt(lo, 4) + ' до ' + fmt(hi, 4) + '.');
      }
      return x;
    }
    const shortValue = (x: number, n = 2) => (x !== 0 && Math.abs(x) < 10 ** -n ? calculationNumber(x.toExponential(2).replace('.', ',')) : fmt(x, n));
    function section(r: any, a: any, b: any) {
      const s = 72 / Math.max(a, b),
        w = a * s,
        h = b * s;
      const shape = r
        ? '<rect x="' + (53 - w / 2) + '" y="' + (42 - h / 2) + '" width="' + w + '" height="' + h + '" rx="1.6"/>'
        : '<circle cx="53" cy="42" r="36"/>';
      return (
        '<svg viewBox="0 0 106 84"><g fill="#e0f0f4" stroke="#356878" stroke-width="2.5">' +
        shape +
        '</g><path d="M7 42H99M53 0V84" stroke="#82aeb8" stroke-dasharray="4 3"/><path d="M' +
        (53 - w / 2) +
        ' 42h' +
        w +
        '" stroke="#17536f" stroke-width="1.4"/><g fill="#17536f"><circle cx="' +
        (53 - w / 2) +
        '" cy="42" r="3"/><circle cx="' +
        (53 + w / 2) +
        '" cy="42" r="3"/></g></svg>'
      );
    }
    function render() {
      const r = !size && rect,
        want = size && id('simpleV').value.trim() !== '';
      for (const i of id('intro').querySelectorAll<Control>('.simpleData input')) i.removeAttribute('aria-invalid');
      press('needSize', size);
      press('checkSize', !size);
      press('sRect', r);
      press('sRound', !r);
      show('simpleShape', !size);
      show('simpleWant', size);
      show('simpleDims', !want);
      show('simpleDiam', !r);
      show('simpleWidth', r);
      show('simpleHeight', r);
      set('sDName', size ? 'Первый диаметр для сравнения' : 'Внутренний диаметр');
      show('sHint', !want);
      set('sHint', size ? 'Можно начать с диаметра выхода вентилятора.' : 'Для начала можно взять размер выхода вентилятора.');
      let comparison = '';
      params = null;
      lastPrint = '';
      try {
        const q = number('simpleQ', 0.001, 1e8, 'расход воздуха в м³/ч'),
          speed = want ? number('simpleV', 0.001, 150, 'желаемую скорость в м/с') : null,
          d = want
            ? Engine.flow({ shape: 'o', solve: 'size', q, speed: speed!, D: 0, A: 0, B: 0 }).D
            : number(r ? 'simpleA' : 'simpleD', 1, 20000, r ? 'ширину в мм' : 'диаметр в мм'),
          h = r ? number('simpleB', 1, 20000, 'высоту в мм') : d;
        const velocity = (D: any) => Engine.flow({ shape: r ? 'r' : 'o', solve: 'speed', q, D, A: D, B: h, speed: 0 }).speed;
        const v = velocity(d);
        let trial = d;
        if (!r) {
          const step = d < 40 ? 1 : 5,
            nearest = Math.floor(d / step) * step;
          const options = want
            ? [nearest, nearest + step, nearest + 2 * step]
            : [d, ...[1, 2].map((i) => Math.max(Math.floor(d / step) * step + i * step, Math.round((d * Math.sqrt(1 + i / 3)) / step) * step))];
          const variants = [...new Set(options)].filter((x) => x >= 1 && x <= 20000 && (q * 1e6) / (900 * Math.PI * x * x) <= 150);
          if (!variants.includes(selected)) selected = 0;
          if (selected) trial = selected;
          const vmax = variants.length ? velocity(variants[0]) : v;
          comparison =
            '<span>Выберите диаметр для сравнения. Размеры приведены для примера.</span>' +
            variants
              .map(
                (x) =>
                  '<button class="sRow" data-diameter="' +
                  x +
                  '" aria-pressed="' +
                  (trial === x) +
                  '"><span>Ø ' +
                  fmt(x, 3) +
                  ' мм</span><i><span style="width:' +
                  (100 * velocity(x)) / vmax +
                  '%"></span></i><b>' +
                  shortValue(velocity(x), 2) +
                  ' м/с</b></button>',
              )
              .join('');
          if (variants.length < 2) comparison = '<span>Сравнение у границы диапазона недоступно.</span>';
        }
        const label = want
            ? 'Диаметр при скорости ' + shortValue(speed!, 3) + ' м/с'
            : size
              ? 'Скорость при Ø ' + fmt(trial, 3) + ' мм'
              : 'Скорость в канале',
          main = want ? fmt(d, 2) : shortValue(velocity(trial), 2),
          unit = want ? 'мм' : 'м/с';
        set('sTitle', label);
        id('sValue').innerHTML = (want ? 'Ø ' : '') + main + ' <small>' + unit + '</small>';
        id('sectionArt').innerHTML = section(r, trial, h);
        // Показан фрагмент прямого участка. Его длина условна и в расчёте расхода не участвует.
        sample.update({ part: 'straight', shape: r ? 'r' : 'o', D: trial, A: trial, B: h, L: Math.max(trial, r ? h : 0) * 2.45 });
        set('airProfile', want ? 'При расходе ' + fmt(q, 3) + ' м³/ч' : (r ? fmt(trial, 3) + ' × ' + fmt(h, 3) : 'Ø ' + fmt(trial, 3)) + ' мм');
        id('sCompare').innerHTML = comparison;
        show('sCompare', Boolean(comparison));
        show('sError', false);
        show('sFacts', true);
        show('simpleNumber', true);
        params = {
          q: id('simpleQ').value.trim().replace(',', '.').replace(/\s/g, '').replace(/^\+/, ''),
          d: String(+trial.toFixed(8)),
          h: String(h),
          rect: r,
        };
        speedHelp({ speed: velocity(trial), q });
        const sizeText = r ? fmt(d, 3) + ' × ' + fmt(h, 3) : 'Ø ' + fmt(trial, 3);
        set('sTransfer', 'В расчёт трассы перейдут ' + shortValue(q, 6) + ' м³/ч и ' + sizeText + ' мм.');
        lastPrint =
          '<h2>Калькулятор воздуховодов</h2><p>' +
          shortValue(q, 6) +
          ' м³/ч · ' +
          sizeText +
          ' мм · ' +
          shortValue(velocity(trial), 3) +
          ' м/с</p><p>' +
          label +
          ' — ' +
          main +
          ' ' +
          unit +
          '</p><p>' +
          esc(id('sFacts').innerText).replaceAll('\n', '<br>') +
          '</p>';
      } catch (err: any) {
        for (const t of ['simpleNumber', 'sFacts', 'sCompare']) show(t, false);
        for (const t of ['sTitle', 'sValue', 'sCompare']) set(t, '');
        speedHelp(null);
        set('sError', err.message);
        show('sError', true);
        set('sTransfer', 'Проверьте введённые значения для переноса.');
      }
      id('engineer').disabled = !params;
      jumpTitle.textContent = want ? 'Диаметр' : 'Скорость в канале';
      jumpValue.textContent = id('sValue').textContent;
      jump.hidden = !params;
      remember();
    }
    let freshChoice: any = null,
      previousFlow: any = null;
    const airFmt = (x: any) => fmt(x, 14),
      cleanFlow = (x: any) => Number(x.toPrecision(15));
    function rooms() {
      const t = id('roomKind').value,
        f = t === 'flat',
        house = t === 'house',
        office = t === 'office',
        mode = id('roomVent').value;
      show('flatParams', f);
      show('houseParams', house);
      show('otherParams', office);
      show('peopleField', f || house || office);
      show('livingField', false);
      show('flatVolField', false);
      show('flatAreaField', mode === 'natural' || mode === 'closed');
      show('flatProjectField', false);
      show('airPick', false);
      show('airActionNote', false);
      freshChoice = null;
      const out = id('airOut');
      out.textContent = '';
      set('airActionNote', '');
      for (const i of id('freshAir').querySelectorAll('input')) i.removeAttribute('aria-invalid');
      const freshTitle = 'Необходимый приток свежего воздуха';
      const answer = (title: string, rate: any, details: any, kind = 'fresh') => {
        const x = cleanFlow(rate),
          rounded = x >= 10 && x !== Math.round(x),
          summary = rounded ? 'около ' + airFmt(Math.round(x)) : airFmt(x);
        const exact = airFmt(x) + ' м³/ч';
        out.innerHTML =
          '<p class="airTitle">' +
          title +
          '</p><strong class="airValue">' +
          summary +
          ' м³/ч</strong>' +
          (rounded ? '<div class="airExact">По расчёту — ' + exact + '</div>' : '') +
          details;
        if (x < 0.001 || x > 1e8) {
          out.insertAdjacentHTML('beforeend', '<p>Этот расход за пределами диапазона подбора воздуховода.</p>');
          return;
        }
        freshChoice = { q: x, kind };
        if (rounded) {
          set('airActionNote', 'Для подбора возьмём точное значение.');
          show('airActionNote', true);
        }
        show('airPick', true);
      };
      const byProject = (reason: any) => {
        show('flatProjectField', true);
        const msg = reason + ' Если расход указан в проекте, введите его для подбора воздуховода.';
        if (!id('flatProjectQ').value.trim()) {
          out.textContent = msg;
          return;
        }
        const q = number('flatProjectQ', 0.001, 1e8, 'заданный проектом расход в м³/ч');
        answer('Приток свежего воздуха по вашему проекту', q, '<p>' + reason + ' Для подбора взято введённое вами значение.</p>', 'project');
      };
      try {
        if (t === 'wet') {
          out.textContent =
            'Для кухни или санузла вытяжку рассчитывают по назначению помещения и оборудованию. По числу жильцов определить её нельзя.';
          return;
        }
        if (t === 'gas') {
          out.textContent = 'Воздух для горения, газовые приборы и дымоходы рассчитывает проектировщик газоснабжения и вентиляции.';
          return;
        }
        const n = number('person', 1, 99999, 'целое число людей', true);
        if (office) {
          const own = number('specific', 0.001, 1e6, 'расход по проекту на человека в м³/ч');
          answer(
            'Приток свежего воздуха по вашему проекту',
            n * own,
            '<p>По числу людей — ' + fmt(n) + ' × ' + airFmt(own) + ' = ' + airFmt(cleanFlow(n * own)) + ' м³/ч.</p>',
            'project',
          );
          return;
        }
        if (house) {
          const vol = number('houseVol', 0.001, 1e8, 'объём комнат в м³');
          answer(
            'Ориентир по воздухообмену для комнат дома',
            vol,
            '<p>В режиме обслуживания проверяют один полный обмен воздуха за час в каждой комнате с постоянным пребыванием людей. В среднем получается ' +
              shortValue(vol / n) +
              ' м³/ч на человека. Необходимую долю наружного воздуха и вытяжку проверьте отдельно.</p>',
            'house',
          );
          return;
        }
        if (!mode) {
          out.textContent = 'Выберите условия пребывания. От них зависит, сколько свежего воздуха нужно подавать в квартиру.';
          return;
        }
        if (mode === 'brief') {
          byProject('Для оценки по числу жильцов нужно знать, что они находятся в помещении дольше двух часов подряд.');
          return;
        }
        const A = number('flatArea', 0.01, 1e6, 'общую площадь квартиры в м²');
        if (A === 20 * n) {
          byProject('Ровно 20 м² на человека. Для этой границы приложение В не даёт отдельного значения.');
          return;
        }
        if (A < 20 * n) {
          if (mode === 'closed') {
            byProject('На человека приходится меньше 20 м². Для такой квартиры без естественного проветривания в приложении В расход не задан.');
            return;
          }
          show('livingField', true);
          const living = number('living', 0.01, A, 'жилую площадь в м²');
          answer(
            freshTitle,
            3 * living,
            '<p>Общая площадь на человека меньше 20 м². При естественном проветривании считаем по жилой площади.</p><p>По площади комнат — ' +
              airFmt(living) +
              ' × 3 = ' +
              airFmt(cleanFlow(3 * living)) +
              ' м³/ч.</p>',
          );
          return;
        }
        if (mode === 'closed') {
          const area = fmt(A / n, 3),
            areaInfo = area === '20' ? 'больше 20 м²' : area + ' м², то есть больше 20 м²';
          answer(
            freshTitle,
            45 * n,
            '<p class="airReason">' +
              fmt(n) +
              ' × 45 = ' +
              fmt(45 * n) +
              ' м³/ч.</p>' +
              '<p>На человека приходится ' +
              areaInfo +
              '. Без естественного проветривания для такой квартиры нужно подавать с улицы по 45 м³ воздуха в час на человека.</p>' +
              '<p>Объём квартиры для этого расчёта не нужен.</p>',
          );
          return;
        }
        show('flatVolField', true);
        const vol = number('flatVol', 0.01, 1e8, 'общий объём квартиры в м³'),
          per = n * 30,
          volume = cleanFlow(vol * 0.35);
        const line = (heading: string, formula: any, q: any) =>
          '<div class="airLine' +
          (q === Math.max(per, volume) ? ' decisive' : '') +
          '"><span>' +
          heading +
          '<small>' +
          formula +
          '</small></span><b>' +
          airFmt(q) +
          ' м³/ч</b></div>';
        let why =
          volume === per
            ? 'Оба расчёта дают одинаковый расход.'
            : volume > per
              ? 'Берём большее значение — по объёму квартиры.'
              : 'Берём большее значение — по числу людей.';
        answer(
          freshTitle,
          Math.max(per, volume),
          '<p class="airReason">' +
            why +
            '</p><div class="airLines">' +
            line('По числу людей', fmt(n) + ' × 30', per) +
            line('По объёму квартиры', airFmt(vol) + ' × 0,35', volume) +
            '</div>',
        );
      } catch (err: any) {
        out.textContent = err.message;
      }
    }
    const defaultFlowHint = id('simpleQHint').textContent;
    function updateSource() {
      show('airTransfer', Boolean(previousFlow));
      if (!previousFlow) {
        set('simpleQHint', defaultFlowHint);
        set('airSource', '');
        return;
      }
      const { applied, source } = previousFlow;
      const changed = !freshChoice || freshChoice.kind !== source || freshChoice.q !== Number(applied.replace(',', '.'));
      const origin = (
        { house: 'Из оценки воздухообмена', project: 'Из вашего проекта', fresh: 'Из расчёта свежего воздуха' } as Record<string, string>
      )[source];
      set(
        'airSource',
        changed ? 'В подборе осталось ' + applied + ' м³/ч. Данные в разделе притока изменились.' : origin + ' — ' + applied + ' м³/ч.',
      );
      set('simpleQHint', 'Весь расход проходит через один воздуховод.');
      if (freshChoice && changed) {
        set('airActionNote', 'В подборе сейчас ' + applied + ' м³/ч. Нажмите кнопку, чтобы обновить расход.');
        show('airActionNote', true);
      }
    }
    function goToSizing() {
      const target = id('needSize');
      target.focus({ preventScroll: true });
      id('ask').scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    id('airPick').onclick = () => {
      rooms();
      if (!freshChoice) return;
      const decimal = calculationNumber(freshChoice.q.toLocaleString('ru-RU', { useGrouping: false, maximumFractionDigits: 15 }));
      if (!previousFlow || id('simpleQ').value !== previousFlow.applied) {
        previousFlow = { q: id('simpleQ').value, size, rect, selected, speed: id('simpleV').value, diam: id('simpleD').value };
      }
      previousFlow.applied = decimal;
      previousFlow.source = freshChoice.kind;
      id('simpleQ').value = decimal;
      size = true;
      selected = 0;
      if (id('simpleV').getAttribute('aria-invalid') === 'true') id('simpleV').value = '';
      render();
      updateSource();
      goToSizing();
    };
    id('airUndo').onclick = () => {
      if (!previousFlow) return;
      const prev = previousFlow;
      previousFlow = null;
      size = prev.size;
      rect = prev.rect;
      selected = prev.selected;
      id('simpleQ').value = prev.q;
      id('simpleD').value = prev.diam;
      id('simpleV').value = prev.speed;
      rooms();
      updateSource();
      render();
      id(size ? 'needSize' : 'checkSize').focus({ preventScroll: true });
    };
    function heat() {
      const out = id('heatOut');
      for (const i of id('heat').querySelectorAll('input')) i.removeAttribute('aria-invalid');
      try {
        const q = number('heatQ', 0, 1e8, 'расход в м³/ч'),
          a = number('tempIn', -100, 100, 'температуру внутри в °C'),
          b = number('tempOut', -100, 100, 'температуру снаружи в °C'),
          h = id('hours').value.trim() === '' ? null : number('hours', 0, 1e6, 'время в часах'),
          w = 0.335 * q * Math.max(0, a - b);
        out.innerHTML =
          '<p>Мощность подогрева</p><strong>≈ ' +
          shortValue(w / 1000, 3) +
          ' кВт</strong>' +
          (h === null ? '' : '<b>За ' + fmt(h, 4) + ' ч ≈ ' + shortValue((w * h) / 1000, 3) + ' кВт·ч тепла</b>') +
          (a <= b ? '<p>На улице так же тепло или теплее. Подогрев не нужен.</p>' : '');
      } catch (err: any) {
        out.textContent = err.message;
      }
    }
    function switchView(change: any) {
      if (exUI?.active) exUI.leave();
      if (roomUI?.active) roomUI.leave();
      change();
      selected = 0;
      render();
    }
    id('airReset').onclick = () => {
      for (const field of inputs.querySelectorAll('input')) field.value = field.defaultValue;
      rect = false;
      selected = 0;
      previousFlow = null;
      updateSource();
      projection(true);
      sample.act('reset');
      render();
    };
    id('checkSize').onclick = () => switchView(() => (size = false));
    id('needSize').onclick = () => switchView(() => (size = true));
    id('sRound').onclick = () => switchView(() => (rect = false));
    id('sRect').onclick = () => switchView(() => (rect = true));
    id('sCompare').onclick = (e) => {
      const btn = (e.target as Control).closest('button[data-diameter]');
      if (!btn) return;
      const value = Number((btn as HTMLElement).dataset.diameter);
      if (!size) {
        id('simpleD').value = String(value);
        selected = 0;
      } else selected = value;
      render();
    };
    for (const f of controls)
      f.addEventListener(f.tagName === 'SELECT' ? 'change' : 'input', () => {
        if (f.closest('#freshAir')) {
          if (['roomKind', 'roomVent', 'flatArea', 'person'].includes(f.id)) id('flatProjectQ').value = '';
          rooms();
          updateSource();
        } else if (f.closest('#heat')) heat();
        else {
          if (f.id === 'simpleQ') {
            previousFlow = null;
            updateSource();
          }
          selected = 0;
          render();
        }
        remember();
      });
    id('engineer').onclick = () => {
      if (params) {
        quickApp.receive(params);
        showQuick();
      }
    };
    id('backSimple').onclick = () => {
      showHome();
      if (roomUI.active) roomUI.select();
    };
    id('openList').onclick = () => {
      enterFull();
      if (!val.mode) val = fresh();
      markup();
      address('#spec');
      $('#spec').scrollIntoView();
    };
    render();
    rooms();
    heat();
    return {
      print() {
        if (exUI.active) return exUI.printable();
        if (roomUI.active) return roomUI.printable();
        let html = lastPrint || '<p>Проверьте исходные данные.</p>';
        for (const [key, res] of [
          ['freshAir', 'airOut'],
          ['heat', 'heatOut'],
        ])
          if (id(key).open) {
            const section = id(key);
            html +=
              '<h3>' +
              esc(section.querySelector('summary')!.innerText) +
              '</h3><p>' +
              [...section.querySelectorAll<Control>('input,select')]
                .filter((f) => !f.closest('[hidden]'))
                .map(
                  (f) =>
                    esc(f.closest('label')!.firstChild!.textContent) +
                    ' — ' +
                    esc(
                      f.options
                        ? f.selectedOptions[0].textContent
                        : f.value
                          ? f.value + ' ' + (f.closest('.entry')?.querySelector<Control>('span')?.textContent || '')
                          : 'не указано',
                    ),
                )
                .join(' · ') +
              '</p><p>' +
              esc(
                key === 'freshAir'
                  ? id(res).innerText + '\n' + section.querySelector<Control>('.airScope')!.innerText
                  : id(res).parentElement!.innerText,
              ).replaceAll('\n', '<br>') +
              '</p><p>' +
              esc(section.querySelector<Control>('.auxSources')!.textContent) +
              '</p>';
          }
        return html + '<p>Предварительная оценка. Для проектирования проверьте исходные данные и требования к объекту.</p>';
      },
    };
  }
  function showHome(update = true) {
    if (val?.mode) defaults[val.mode] = val;
    host.classList.remove('isRoute', 'draw3');
    host.classList.add('fast', 'simple');
    $('#quick').hidden = true;
    switcher.open = false;
    if (update) address('#home');
    if (update) window.scrollTo(0, 0);
  }

  const cfg = modules[key],
    mode0 = Object.keys(cfg.modes)[0],
    cacheKey = 'ui.calc.2.' + key;
  const title = $('h1, .calc__tool-title').textContent;
  if (location.protocol === 'file:')
    $$('.pages a,.also a').forEach((a: any) => {
      if (a.href.endsWith('/')) a.href += 'index.html';
    });
  const switcher = $('.pages');
  document.addEventListener('click', (e) => {
    if (!switcher.contains(e.target as Control)) switcher.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && switcher.open) {
      switcher.open = false;
      switcher.querySelector('summary')!.focus();
    }
  });
  const fresh = () => ({ mode: mode0, schema: SCHEMA, ...cfg.base });
  function fieldHTML(f: any) {
    const { k, t, u, opts, style, hint } = f,
      id = 'f-' + k,
      x = val[k];
    if (f.network) return routeEditor(x);
    if (f.hidden) return '';
    if (f.info) return '<p class="explain">' + f.info + '</p>';
    if (style === 'seg')
      return (
        '<div class="full"><div class="label">' +
        t +
        '</div><div class="seg">' +
        Object.entries(opts)
          .map(([i, y]) => '<button data-k="' + k + '" data-choice="' + i + '" aria-pressed="' + (x === i) + '">' + y + '</button>')
          .join('') +
        '</div></div>'
      );
    let content = opts
      ? '<select id="' +
        id +
        '" data-field="' +
        k +
        '">' +
        Object.entries(opts)
          .map(([i, y]) => '<option value="' + esc(i) + '" ' + (i === x ? 'selected' : '') + '>' + esc(y) + '</option>')
          .join('') +
        '</select>'
      : '<div class="control"><input id="' +
        id +
        '" data-field="' +
        k +
        '" inputmode="' +
        (f.step ? 'numeric' : 'decimal') +
        '" autocomplete="off" maxlength="24" value="' +
        esc(x) +
        '">' +
        (u ? '<span>' + u + '</span>' : '') +
        '</div>';
    return (
      '<label class="' +
      (opts || t.length > 21 ? 'full' : '') +
      '"><span class="label">' +
      t +
      '</span>' +
      content +
      (hint ? '<small>' + hint + '</small>' : '') +
      '</label>'
    );
  }
  function init(v: any) {
    check(
      Object.entries(v).every(([k, x]) => (v.mode === 'route' && k === 'net') || typeof x === 'number' || (typeof x === 'string' && x.length < 60)),
      'Проверьте формат значений.',
    );
    check(v && Object.hasOwn(cfg.modes, v.mode), 'Неизвестный режим.');
    let fs = cfg.fields(v);
    for (let i = 0; i < 3; i++) {
      for (const f of fs)
        if (f.k) {
          if (v[f.k] === undefined) v[f.k] = f.d;
          if (f.opts) check(Object.hasOwn(f.opts, v[f.k]), 'Недоступный вариант.');
        }
      fs = cfg.fields(v);
    }
    return fs;
  }
  function cleaned(v: any, list: any) {
    const result: Fields = { mode: v.mode, schema: SCHEMA };
    if (cfg.bar && (cfg.barEvery || v.mode === mode0)) {
      check(Object.hasOwn(cfg.bar, v[cfg.barKey]), 'Неизвестное изделие.');
      result[cfg.barKey] = v[cfg.barKey];
    }
    for (const f of list) {
      if (!f.k) continue;
      const a = v[f.k],
        id = f.k;
      if (f.network) {
        result[id] = routeValidate(a);
        continue;
      }
      if (f.opts) {
        check(Object.hasOwn(f.opts, a), 'Выберите значение «' + f.t + '».');
        result[id] = a;
        continue;
      }
      const s = String(a ?? '')
          .trim()
          .replace(',', '.')
          .replace(/[ \u00a0\u202f]/g, ''),
        n = Number(s);
      if (!s && id === 'rho' && v.mode === 'parts' && !Number(String(v.price).replace(',', '.'))) {
        result.rho = '';
        continue;
      }
      if (!s && ['localK', 'zeta', 'rho', 'q1', 'q2', 'p1', 'p2'].includes(id)) {
        const e: Error & { key?: string } = new Error(
          id === 'rho'
            ? 'Для цены металла заполните плотность по паспорту материала.'
            : id === 'zeta' || id === 'localK'
              ? 'Укажите «' + f.t + '» по проекту или паспорту.'
              : 'Для расчёта рабочей точки введите оба расхода и оба давления по паспорту вентилятора.',
        );
        e.key = id;
        throw e;
      }
      if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s) || !Number.isFinite(n) || n < f.lo || n > f.hi || (f.step && !Number.isInteger(n))) {
        let e: Error & { key?: string } = new Error(
          'Поле «' +
            f.t +
            '». Укажите ' +
            (f.step ? 'целое число' : 'значение') +
            ' от ' +
            fmt(f.lo, 7) +
            ' до ' +
            fmt(f.hi, 7) +
            (f.u ? ' ' + f.u : '') +
            '.',
        );
        e.key = id;
        throw e;
      }
      result[id] = n;
    }
    return result;
  }
  function markup() {
    host.classList.toggle('isRoute', val.mode === 'route');
    fields = init(val);
    $('#autosave').hidden = val.mode !== 'route';
    $('#rTools').hidden = true;
    put(
      '#modes',
      '<button data-fast>Быстрый расчёт</button>' +
        Object.entries(cfg.modes)
          .map(([k, t]) => '<button data-mode="' + k + '" aria-pressed="' + (val.mode === k) + '">' + t + '</button>')
          .join(''),
    );
    $('#types').hidden = !(cfg.bar && (cfg.barEvery || val.mode === mode0));
    if (cfg.bar)
      put(
        '#types',
        Object.entries(cfg.bar)
          .map(
            ([i, t]) =>
              '<button data-choice="' +
              i +
              '" data-k="' +
              cfg.barKey +
              '" aria-pressed="' +
              (i === val[cfg.barKey]) +
              '">' +
              icon(i) +
              t +
              '</button>',
          )
          .join(''),
      );
    let s = '<div class="fields">',
      close = '</div>';
    for (let f of fields) {
      if (!f.title) {
        s += fieldHTML(f);
        continue;
      }
      s +=
        close +
        (f.fold ? '<details class="params" ' + (extra[f.title] ? 'open' : '') + '><summary>' + f.title + '</summary>' : '<h3>' + f.title + '</h3>') +
        '<div class="fields">';
      close = f.fold ? '</div></details>' : '</div>';
    }
    put('#inputs', s + close);
    if (val.mode === 'route') routeBind();
    $$('details.params').forEach(
      (d: any) =>
        (d.ontoggle = () => {
          extra[d.querySelector('summary').textContent] = d.open;
        }),
    );
    $('.settings h2').textContent = val.mode === 'route' ? 'Параметры трассы' : 'Исходные данные';
    $('#cancel').hidden = idx < 0;
    $('#add').textContent = idx < 0 ? '+  В спецификацию' : 'Сохранить позицию ' + (idx + 1);
    compute();
  }
  function valueHTML(m: any) {
    const x = m.number,
      u = m.unit;
    let s = fmt(x, m.digits);
    if (typeof x === 'number' && x && Number(s.replace(',', '.')) === 0) s = calculationNumber(x.toExponential(2).replace('.', ','));
    return esc(s) + (u ? ' <span>' + esc(u) + '</span>' : '');
  }
  function compute() {
    previewNet = null;
    $$('.netDelta,.lineTable,#sizeBox,#pending').forEach((d: any) => d.remove());
    $$('#inputs [aria-invalid]').forEach((x: any) => x.removeAttribute('aria-invalid'));
    calc = null;
    try {
      active = cleaned(val, fields);
      calc = cfg.run(active);
      check(
        [calc!.main, ...calc!.rows].every((m) => typeof m.number === 'string' || Number.isFinite(m.number)),
        'Проверьте размеры и исходные данные.',
      );
      $('#error').hidden = true;
      $('#result').hidden = false;
      put('#primary', '<span>' + esc(calc!.main.title) + '</span><strong>' + valueHTML(calc!.main) + '</strong>');
      put('#metrics', calc!.rows.map((m: any) => '<div><dt>' + esc(m.title) + '</dt><dd>' + valueHTML(m) + '</dd></div>').join(''));
      $('#caution').textContent = calc!.note || '';
      $('#caution').hidden = !calc!.note;
      put('#more', calc!.more || '');
      if (viewer) {
        $('#fig').hidden = !calc!.chart;
        $('#scene').hidden = !!calc!.chart;
      }
      if (viewer && !calc!.chart) {
        viewer.update(calc!.graphic);
        $('#model').setAttribute('aria-label', 'Вращаемая модель. ' + calc!.name);
      } else put('#fig', calc!.graphic || '');
      $('#pieceName').textContent = calc!.name;
      cfg.paint?.(calc);
    } catch (e: any) {
      calc = null;
      $('#result').hidden = true;
      $('#error').hidden = false;
      $('#error').textContent = e.message;
      if (e.branch === activeLine && e.nfield) {
        const el = $('#n-' + e.nfield);
        if (el) el.setAttribute('aria-invalid', 'true');
      }
      if (e.key) {
        let el = $('#f-' + e.key);
        if (el) {
          el.setAttribute('aria-invalid', 'true');
          if (el.closest('details')) el.closest('details')!.open = true;
        }
      }
    }
    $$('#add, #link, [data-export="one"], [data-print="one"]').forEach((b: any) => (b.disabled = !calc));
    $('#invalid').hidden = !!calc;
    $('#mobileJump').textContent = calc
      ? calc.main.title + ' · ' + fmt(calc.main.number, calc.main.digits) + ' ' + calc.main.unit + ' ↓'
      : 'Проверьте значения ↑';
    if (!calc) {
      $('#rTools').hidden = true;
      $('#pieceName').textContent = 'Расчёт приостановлен';
      $('#fig').hidden = true;
      $('#scene').hidden = true;
      for (const s of ['#primary', '#metrics', '#caution', '#more', '#fig']) put(s, '');
      $('#invalid').textContent = $('#error').textContent;
      cfg.paint?.(null);
      if (val.mode === 'route' && $('#liveBand')) showIncomplete();
    }
    saveDraft();
  }
  function choose(k: any, x: any) {
    if (x === val[k]) return;
    val[k] = x;
    if (k === 'metal') val.rho = '';
    if (k === 'localMode') val.zeta = '';
    if (['turn', 'shape', 'rd'].includes(k) && val.mode === 'capacity') val.localK = '';
    if (k === 'shape' && val.mode === 'loss' && val.localMode === 'given') val.zeta = '';
    if (k === 'part') {
      delete val.H;
      delete val.L;
    }
    if (cfg.change) cfg.change(val, k);
    markup();
  }
  function changeMode(x: any) {
    switcher.open = false;
    if (val.mode === x) return;
    const prev = val;
    defaults[val.mode] = val;
    val = defaults[x] || { ...fresh(), mode: x };
    if (cfg.barEvery) {
      if (val[cfg.barKey] !== prev[cfg.barKey]) {
        val = { ...fresh(), mode: x };
      }
      val[cfg.barKey] = prev[cfg.barKey];
    }

    if (key === 'air' && ['loss', 'flow', 'capacity'].includes(x) && prev.mode !== 'route') {
      if (calc && active.shape !== val.shape && x === 'capacity') val.localK = '';
      const src = active;
      if (calc) {
        for (let k of ['shape', 'D', 'A', 'B', 'q', 'speed', 'rough', 'air', 'nu', 'len', 'zeta', 'localMode'])
          if (src[k] !== undefined) val[k] = src[k];
        if (src.mode === 'capacity' && calc.turned) val.q = +calc.turned.q.toFixed(5);
        if (src.mode === 'flow') {
          let f = Engine.flow(src as Parameters<typeof Engine.flow>[0]);
          if (src.shape === 'o') val.D = +f.D.toFixed(5);
          else val.B = +f.B.toFixed(5);
          val.q = +f.q.toFixed(5);
        }
      }
    }
    idx = -1;
    markup();
  }
  function evaluate(v: any) {
    verifySource(v);
    let w = { ...fresh(), ...v },
      fs = init(w),
      data = cleaned(w, fs),
      r = cfg.run(data, true);
    return { v: data, r, fs };
  }
  function detail(t: any) {
    return [
      ...(cfg.barEvery ? [['Сечение', cfg.bar[t.v[cfg.barKey]], '']] : []),
      ...t.fs
        .filter((f: any) => f.k && !f.hidden && !f.network)
        .map((f: any) => [
          (key === 'power' && t.v.mode === 'load' && /^[pnuc]\d$/.test(f.k) ? 'Группа ' + (Number(f.k.slice(-1)) + 1) + ' · ' : '') +
            (f.report || f.t),
          f.opts ? f.opts[t.v[f.k]] : t.v[f.k],
          f.u || '',
        ]),
    ];
  }
  const results = (t: any) => [t.r.main, ...t.r.rows].map((m) => [m.title, m.number, m.unit, m.digits]);
  function totalBox(list: any) {
    if (key !== 'air') return [];
    let all = list.filter((x: any) => x.r.sum);
    if (!all.length) return [];
    const sum = (k: any) => all.reduce((a: any, t: any) => a + t.r.sum[k], 0);
    return [
      ['Площадь изделий', sum('area'), 'м²'],
      ...(all.every((t: any) => t.r.sum.mass != null) ? [['Масса изделий', sum('mass'), 'кг']] : [['Масса изделий', 'Нужна плотность', '']]),
      ...(all.some((t: any) => t.r.sum.priced) ? [['По введённым расценкам', sum('total'), '₸']] : []),
    ];
  }
  function table() {
    const list = items.map(evaluate),
      tot = totalBox(list);
    $('#count').textContent = String(items.length);
    $('#batch').hidden = !items.length;
    $('#empty').hidden = !!items.length;
    put(
      '#positions',
      list
        .map(
          ({ r, v }, i) =>
            '<li><b>' +
            (i + 1) +
            '</b><div><strong>' +
            esc(r.name) +
            '</strong><small>' +
            esc(
              cfg.modes[v.mode] + (v.metal ? ' · ' + mat[v.metal] : '') + (v.th ? ' · ' + fmt(v.th) + ' мм' : '') + (v.n ? ' · ' + v.n + ' шт.' : ''),
            ) +
            '</small></div><div>' +
            valueHTML(r.main) +
            '<small>' +
            esc(r.main.title) +
            '</small></div><div class="ops"><button data-edit="' +
            i +
            '">Изменить</button><button data-dup="' +
            i +
            '">Копия</button><button title="Удалить позицию" aria-label="Удалить позицию ' +
            (i + 1) +
            '" data-del="' +
            i +
            '">×</button></div></li>',
        )
        .join(''),
    );
    put('#totals', tot.map(([t, x, u]) => '<span>' + esc(t) + ' <b>' + show(x, u, u === '₸' ? 2 : 4) + '</b></span>').join(''));
    try {
      localStorage.setItem(cacheKey, JSON.stringify(items));
    } catch {}
  }
  let timer: ReturnType<typeof setTimeout>;
  function info(msg: string) {
    $('#status').hidden = false;
    $('#status').textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(() => ($('#status').hidden = true), 4200);
  }
  function save(data: any, type: string, name: string) {
    const url = URL.createObjectURL(new Blob([data], { type })),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    host.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  function projectIn(x: any) {
    check(Array.isArray(x) && x.length <= 250, 'В проекте должно быть не более 250 позиций.');
    return x.map((t: any) => evaluate(t).v);
  }
  function take(which: string) {
    return (which === 'all' ? items : [active]).map(evaluate);
  }
  let queued = false;
  window.addEventListener('beforeprint', () => {
    if (!host.isConnected) return;
    if (!queued) {
      if (host.classList.contains('simple')) {
        put('#print', homeApp.print());
        return;
      }
      if (host.classList.contains('fast')) {
        const f = quickApp.get();
        if (f) {
          const current = evaluate(f);
          put(
            '#print',
            '<h2>УралИндуктор · Калькулятор воздуховодов</h2>' +
              routePrint(current, 0, ([k, x, u]: any[]) => '<tr><td>' + esc(k) + '</td><td>' + esc(fmt(x, 4)) + ' ' + esc(u) + '</td></tr>', true) +
              '<p>Предварительный расчёт со свободным выпуском.</p>',
          );
        } else put('#print', '<p>Проверьте параметры участка.</p>');
        return;
      }
      if (calc) printDoc('one', true);
      else put('#print', '<p>Уточните исходные данные перед печатью.</p>');
    }
  });
  window.addEventListener('afterprint', () => {
    queued = false;
  });
  function printDoc(which: string, auto = false) {
    const list = take(which),
      total = totalBox(list);
    const row = ([t, x, u, dp]: any[]) =>
      '<tr><td>' + esc(t) + '</td><td>' + esc(fmt(x, u === '₸' ? 2 : dp != null ? dp : 6)) + ' ' + esc(u) + '</td></tr>';
    let out =
      '<header>УралИндуктор · ' +
      new Date().toLocaleDateString('ru-RU') +
      ' · +7 (775) 853-40-95 · stasgross.ru@gmail.com</header><h2>' +
      esc(title) +
      '</h2>';
    if (which === 'one' && val.mode !== 'route') {
      const art =
        viewer && !calc?.chart
          ? '<img alt="Вид детали" src="' + $('#model').toDataURL('image/png') + '">'
          : $('#fig svg')
              ?.outerHTML.replace(/id="([^"]+)"/g, 'id="pdf-$1"')
              .replace(/url\(#([^)]+)\)/g, 'url(#pdf-$1)');
      if (art) out += '<div class="print-view">' + art + '</div>';
    }
    if (total.length && which === 'all') out += '<table>' + total.map(row).join('') + '</table>';
    for (let [i, t] of list.entries()) {
      if (t.v.mode === 'route') {
        out += routePrint(t, i, row, which === 'one');
        continue;
      }
      out +=
        '<article class="' +
        (detail(t).length > 14 || t.r.rows.length > 14 ? 'long' : '') +
        '"><h3>' +
        (i + 1) +
        '. ' +
        esc(t.r.name) +
        '</h3><small>' +
        esc(cfg.modes[t.v.mode]) +
        '</small><div class="columns"><table>' +
        detail(t).map(row).join('') +
        '</table><table>' +
        results(t).map(row).join('') +
        '</table></div><p>' +
        esc(t.r.note) +
        '</p></article>';
    }
    out +=
      '<p>Предварительный расчёт по указанным данным. ' +
      esc(
        which === 'one' && val.mode === 'route'
          ? 'Расходы рассчитаны для приточной сети без колец, слияний и утечек. Проверьте сопротивления фасонных элементов по проекту.'
          : $('#limit').textContent,
      ) +
      '</p>';
    put('#print', out);
    if (!auto) {
      queued = true;
      window.print();
    }
  }
  async function excel(which: string) {
    let list = take(which),
      tot = totalBox(list),
      matrix = [['№', 'Режим', 'Позиция', 'Показатель', 'Значение', 'Единица', 'Примечание']],
      details = [['№', 'Группа', 'Величина', 'Значение', 'Единица']];
    list.forEach((t, i) => {
      let m = t.r.main;
      matrix.push([i + 1, cfg.modes[t.v.mode], t.r.name, m.title, m.number, m.unit, 'Предварительный расчёт. ' + t.r.note]);
      for (const [g, arr] of [
        ['Исходные данные', detail(t)],
        ['Результат', results(t)],
      ])
        for (const r of arr) details.push([i + 1, g, ...r.slice(0, 3)]);
    });
    if (tot.length) for (const row of tot) matrix.push(['', 'Итого', '', ...row, '']);
    const sheets: [string, unknown[][], number[]][] = [
      ['Спецификация', matrix, [7, 28, 43, 36, 20, 14, 60]],
      ['Расчёты', details, [7, 22, 43, 32, 14]],
    ];
    if (key === 'air' && list.some((t) => t.r.sum)) {
      const rows: (number | string)[][] = [
        [
          '№',
          'Изделие, мм',
          'Материал',
          'Лист, мм',
          'Штук',
          'Площадь, м²',
          'С запасом, м²',
          'Масса, кг',
          'К закупке, кг',
          'Материал, ₸',
          'Работа, ₸',
          'Всего, ₸',
        ],
      ];
      list.forEach((t, i) => {
        let v = t.v;
        if (t.r.sum) {
          let a = Engine.piece(v as Parameters<typeof Engine.piece>[0]);
          rows.push([
            i + 1,
            t.r.name,
            mat[v.metal],
            v.th,
            v.n,
            a.area,
            a.gross,
            a.mass ?? 'Нет плотности',
            a.stock ?? 'Нет плотности',
            v.price ? a.material : '',
            v.work ? a.labor : '',
            v.price || v.work ? a.total : '',
          ]);
        }
      });
      rows.push([
        '',
        'Итого',
        '',
        '',
        ...Array.from({ length: 8 }, (_, k) => {
          const values = rows.slice(1).map((r) => r[k + 4]);
          if ([3, 4].includes(k) && values.some((x) => !Number.isFinite(x))) return 'Нет плотности';
          return values.some(Number.isFinite) ? values.reduce<number>((s, n) => s + (Number.isFinite(n) ? Number(n) : 0), 0) : '';
        }),
      ]);
      sheets.push(['Изделия', rows, [7, 46, 29, 13, 12, 18, 19, 17, 19, 20, 19, 19]]);
    }
    routeExcel(list, sheets);
    return airWorkbook(sheets, title);
  }
  function airWorkbook(sheets: any, title: string) {
    const z = workbookContainer(),
      root = 'http://schemas.openxmlformats.org/',
      doc = root + 'officeDocument/2006/relationships',
      main = root + 'spreadsheetml/2006/main',
      pkg = root + 'package/2006/relationships',
      mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const wrap = (s: any, b: any, ns: any) => '<?xml version="1.0" encoding="UTF-8"?><' + s + ' xmlns="' + ns + '">' + b + '</' + s + '>';
    const rel = (n: any, type: string, path: any) => '<Relationship Id="rId' + n + '" Type="' + doc + '/' + type + '" Target="' + path + '"/>';
    z.file('_rels/.rels', wrap('Relationships', rel(1, 'officeDocument', 'xl/workbook.xml'), pkg));
    z.file(
      'xl/_rels/workbook.xml.rels',
      wrap(
        'Relationships',
        sheets.map((s: any, i: number) => rel(i + 1, 'worksheet', 'worksheets/sheet' + (i + 1) + '.xml')).join('') + rel(10, 'styles', 'styles.xml'),
        pkg,
      ),
    );
    const ov = (s: any, type: string) => '<Override PartName="/xl/' + s + '.xml" ContentType="' + mime + type + '+xml"/>';
    z.file(
      '[Content_Types].xml',
      wrap(
        'Types',
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
          ov('workbook', 'sheet.main') +
          ov('styles', 'styles') +
          sheets.map((s: any, i: number) => ov('worksheets/sheet' + (i + 1), 'worksheet')).join(''),
        root + 'package/2006/content-types',
      ),
    );
    z.file(
      'xl/workbook.xml',
      wrap(
        'workbook',
        '<sheets xmlns:r="' +
          doc +
          '">' +
          sheets.map(([s]: any[], i: number) => '<sheet name="' + s + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') +
          '</sheets>',
        main,
      ),
    );
    z.file(
      'xl/styles.xml',
      wrap(
        'styleSheet',
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F5E78"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3">' +
          [0, 1, 2]
            .map(
              (i) =>
                '<xf numFmtId="' +
                (i === 2 ? 4 : 0) +
                '" applyNumberFormat="1" fontId="' +
                (i === 1 ? 1 : 0) +
                '" fillId="' +
                (i === 1 ? 2 : 0) +
                '" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>',
            )
            .join('') +
          '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>',
        main,
      ),
    );
    for (let [i, [name, rs, widths]] of sheets.entries()) {
      let content =
        '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
        widths.map((w: any, k: any) => '<col min="' + (k + 1) + '" max="' + (k + 1) + '" width="' + w + '" customWidth="1"/>').join('') +
        '</cols><sheetData>';
      content +=
        rs
          .map(
            (row: any, j: number) =>
              '<row r="' +
              (j + 1) +
              '" ht="' +
              (j === 0
                ? 28
                : i === 0
                  ? Math.max(86, Math.ceil((row[6]?.length || 10) / 49) * 17)
                  : i === 1 && typeof row[3] === 'string' && row[3].length > 43
                    ? 70
                    : 40) +
              '" customHeight="1">' +
              row
                .map(
                  (x: any, k: any) =>
                    '<c r="' +
                    String.fromCharCode(k + 65) +
                    (j + 1) +
                    '" s="' +
                    (j === 0 ? 1 : typeof x === 'number' && ((name === 'Изделия' && k >= 9) || row[k + 1] === '₸') ? 2 : 0) +
                    '" ' +
                    (typeof x === 'number' ? 't="n"><v>' + x + '</v>' : 't="inlineStr"><is><t>' + esc(x) + '</t></is>') +
                    '</c>',
                )
                .join('') +
              '</row>',
          )
          .join('') + '</sheetData>';
      z.file('xl/worksheets/sheet' + (i + 1) + '.xml', wrap('worksheet', content, main));
    }
    save(z.finish(), mime + 'sheet', title + '.xlsx');
  }

  async function execute(b: any) {
    const d = b.dataset;
    if (draftAction(b) || viewAction(b) || sizingAction(b)) return;
    if ('mode' in d) return openMode(d.mode);
    if ('choice' in d) return choose(d.k, d.choice);
    if ('view' in d) return viewer.act(d.view);
    if ('print' in d) return printDoc(d.print);
    if ('export' in d) return excel(d.export);
    if ('edit' in d) {
      enterFull();
      resetRoute();
      newDraft();
      idx = +d.edit;
      val = { ...fresh(), ...cloneNet(items[idx]) };
      defaults = {};
      markup();
      $('#workbench').scrollIntoView();
      return;
    }
    if ('dup' in d) {
      check(items.length < 250, 'До 250 позиций в одной спецификации.');
      items.push({ ...items[d.dup] });
      table();
      info('Копия добавлена в конец списка');
      return;
    }
    if ('del' in d) {
      let i = +d.del;
      items.splice(i, 1);
      if (idx === i) idx = -1;
      else if (idx > i) idx--;
      markup();
      table();
      return;
    }
    if ('go' in d) {
      openMode(d.go);
      $('#workbench').scrollIntoView();
      return;
    }
    switch (b.id) {
      case 'add':
        if (!calc) return;
        check(idx >= 0 || items.length < 250, 'До 250 позиций в одной спецификации.');
        let edit = idx >= 0;
        if (edit) items[idx] = { ...active };
        else items.push({ ...active });
        idx = -1;
        table();
        markup();
        info(edit ? 'Позиция изменена' : 'Добавлено в спецификацию. Позиций — ' + items.length);
        break;
      case 'cancel':
        idx = -1;
        markup();
        break;
      case 'reset':
        if (val.mode === 'route') {
          const keep = { whole: cloneNet(val), id: activeLine, o: openPart };
          viewExample();
          historyNet.push(keep);
          $('#undoLine').disabled = false;
          return;
        }
        val = { ...fresh(), mode: val.mode };
        idx = -1;
        extra = {};
        delete defaults[val.mode];
        markup();
        if (viewer) viewer.act('reset');
        break;
      case 'mobileJump':
        $(calc ? '#board' : '#error').scrollIntoView({ block: 'start' });
        break;
      case 'link': {
        if (!calc) return;
        const url = navigation.href('#v=' + encodeURIComponent(JSON.stringify(active)));
        try {
          await navigator.clipboard.writeText(url);
          info(location.protocol === 'file:' ? 'Локальная ссылка для этого компьютера скопирована' : 'Ссылка на текущий расчёт скопирована');
        } catch {
          window.prompt('Ссылка на расчёт', url);
        }
        break;
      }
      case 'saveProject':
        save(JSON.stringify({ kind: key, version: 2, items }, null, 2), 'application/json', title + ' — проект.json');
        break;
      case 'loadProject':
        $('#upload').click();
        break;
      default:
        if (cfg.action) cfg.action(b);
    }
  }
  host.addEventListener('click', (e) => {
    const b = (e.target as Control).closest('button');
    if (!b) return;
    execute(b).catch((e) => info(e.message));
  });
  $('#inputs').addEventListener('input', (e) => {
    if ((e.target as Control).dataset.nf) return;
    let k = (e.target as Control).dataset.field;
    if (k && (e.target as Control).tagName === 'INPUT') {
      val[k] = (e.target as Control).value;
      if (val.mode === 'capacity' && k === 'bends') {
        const on = Number(val.bends) > 0;
        if (on !== !!$('#f-localK')) {
          const pos = (e.target as Control).selectionStart;
          val.localK = '';
          markup();
          const el = $('#f-bends');
          el.focus({ preventScroll: true });
          el.setSelectionRange(pos, pos);
          return;
        }
      }
      if (val.mode === 'capacity' && ['A', 'B', 'D'].includes(k) && $('#f-localK')) {
        val.localK = '';
        $('#f-localK').value = '';
      }
      compute();
    }
  });
  $('#inputs').addEventListener('change', (e) => {
    if ((e.target as Control).dataset.nf) return;
    let k = (e.target as Control).dataset.field;
    if (k && (e.target as Control).tagName === 'SELECT') choose(k, (e.target as Control).value);
  });
  $('#upload').onchange = async (e) => {
    let file = (e.target as Control).files![0];
    if (!file) return;
    (e.target as Control).value = '';
    try {
      check(file.size <= 12000000, 'Файл проекта превышает 12 МБ.');
      let o = JSON.parse(await file.text());
      check(o.kind === key && o.version === 2, oldNotice);
      items = projectIn([...items, ...projectIn(o.items)]);
      table();
      info('Из файла добавлено позиций — ' + o.items.length);
    } catch (e: any) {
      cautionImport('Файл не загружен. ' + e.message);
      info('Файл не загружен. ' + e.message);
    }
  };
  if (cfg.barEvery) $('#types').setAttribute('aria-label', 'Форма сечения');
  if (key === 'air') {
    viewer = DuctViewer(host.querySelector<HTMLCanvasElement>('#model')!);
    $('#fig').hidden = true;
  } else $('#scene').hidden = true;
  try {
    const store = localStorage.getItem(cacheKey);
    if (!store && ['ui.calc.1.air', 'ui.air.ducts.v4', 'ui.air.quick.4'].some((k) => localStorage.getItem(k) && localStorage.getItem(k) !== '[]'))
      cautionImport(oldNotice + ' Открыт отдельный расчёт.');
    items = projectIn(JSON.parse(store || '[]'));
  } catch (e: any) {
    if (e.name !== 'SecurityError') cautionImport('Список не загружен. ' + e.message);
  }
  function loadURL() {
    if (navigation.hash.startsWith('#draft=')) {
      try {
        if (loadDraft(navigation.hash.slice(7))) return;
      } catch {}
      showHome();
      cautionImport('Черновик недоступен или создан в другой редакции. ' + oldNotice + ' Открыта стартовая форма. Сохранённый результат не показан.');
      return;
    }
    if (navigation.hash === '#exhaust') {
      showHome(false);
      exUI.select();
      return;
    }
    if (exUI.active) {
      exUI.leave();
      $('#checkSize').click();
    }
    if (navigation.hash === '#rooms') {
      showHome(false);
      roomUI.select();
      return;
    }
    if (roomUI.active && ['', '#home', '#freshAir'].includes(navigation.hash)) {
      roomUI.leave();
      $('#checkSize').click();
    }
    if (navigation.hash === '#freshAir') {
      showHome(false);
      const air = $('#freshAir');
      air.open = true;
      requestAnimationFrame(() => {
        if (navigation.hash === '#freshAir') air.scrollIntoView({ block: 'start' });
      });
      return;
    }
    if (!navigation.hash || navigation.hash === '#home') {
      showHome(false);
      return;
    }
    if (!navigation.hash.startsWith('#v=')) {
      if (navigation.hash === '#spec') {
        enterFull();
        markup();
        return;
      }
      showQuick();
      return;
    }
    enterFull();
    newDraft();
    try {
      resetRoute();
      let request = JSON.parse(decodeURIComponent(navigation.hash.slice(3)));
      const shortcut =
        request &&
        positiveMode(request.mode) &&
        (Object.keys(request).length === 1 || (request.mode === 'flow' && request.solve === 'size' && Object.keys(request).length === 2));
      if (!shortcut) verifySource(request);
      if (request.mode === 'route') {
        if (shortcut) viewExample();
        else showRoute(safeDraft({ ...fresh(), ...request }), '', '', -1, true);
        return;
      }
      val = { ...fresh(), ...request };
      idx = -1;
      defaults = {};
      markup();
    } catch (e: any) {
      val = fresh();
      markup();
      showHome();
      cautionImport('Ссылка не загружена. ' + e.message + ' Открыта стартовая форма. Сохранённый результат не показан.');
    }
  }
  navigation.listen(loadURL);
  const quickRoot = $('#quick').attachShadow({ mode: 'open' });
  quickRoot.append($('#fastTpl').content.cloneNode(true));
  quickApp = createQuick(quickRoot);
  const homeApp = simplePanel();
  roomUI = makePlanner();
  exUI = makeExhaust();
  val = fresh();
  markup();
  table();
  loadURL();
  if (typeof location !== 'undefined' && navigation.hash === '#spec') $('#spec').scrollIntoView();
}
