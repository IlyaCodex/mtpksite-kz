import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Equipment } from '@mtpk/content-kit/cooling';

// Пропорции по фотографиям серий УИГ и УИЧ, в условных единицах. Это иллюстрации для подбора.
type Point = [number, number, number];
const quarter = Math.PI / 2;
const around = Math.PI * 2;
const finish = {
  green: [0x56aa39, 0.31, 0.34],
  edge: [0x64b945, 0.29, 0.32],
  silver: [0xaeb9c4, 0.49, 0.35],
  steel: [0xd1dde7, 0.82, 0.24],
  zinc: [0x84919d, 0.55, 0.42],
  red: [0xd82c29, 0.32, 0.32],
  blue: [0x1658bc, 0.36, 0.33],
  navy: [0x0d3578, 0.28, 0.4],
  rubber: [0x0b1621, 0.08, 0.72],
  frame: [0x253342, 0.5, 0.38],
  panel: [0xdde1e6, 0.29, 0.43],
  enamel: [0xc3cdd5, 0.29, 0.45],
  brass: [0xffbd24, 0.28, 0.32],
  aqua: [0x15c9b9, 0.2, 0.26],
  black: [0x040a10, 0, 0.85],
} as const;
type Paint = keyof typeof finish;
const xAxis: Point = [0, 0, -quarter],
  zAxis: Point = [quarter, 0, 0];

// У неподвижных деталей с одним материалом общий буфер и один вызов отрисовки.
class Parts {
  readonly root = new T.Group();
  private groups = new Map<Paint, T.BufferGeometry[]>();
  private add(paint: Paint, shape: T.BufferGeometry, center: Point, rotation?: Point) {
    if (rotation) shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation, 'YXZ')));
    shape.translate(...center);
    if (!this.groups.has(paint)) this.groups.set(paint, []);
    this.groups.get(paint)!.push(shape.index ? shape.toNonIndexed() : shape);
  }
  box(p: Paint, center: Point, size: Point, radius = 0, rotation?: Point) {
    this.add(p, radius ? new RoundedBoxGeometry(...size, 1, radius) : new T.BoxGeometry(...size), center, rotation);
  }
  cylinder(p: Paint, center: Point, radius: number, height: number, rotation?: Point, sides = 24) {
    this.add(p, new T.CylinderGeometry(radius, radius, height, sides), center, rotation);
  }
  ring(p: Paint, center: Point, radius: number, wire: number, rotation: Point = zAxis) {
    this.add(p, new T.TorusGeometry(radius, wire, 6, 48), center, rotation);
  }
  rod(p: Paint, from: Point, to: Point, radius: number, sides = 10) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to),
      axis = b.clone().sub(a);
    const geometry = new T.CylinderGeometry(radius, radius, axis.length(), sides);
    geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()));
    this.add(p, geometry, a.lerp(b, 0.5).toArray());
  }
  pipe(points: Point[], radius: number, p: Paint = 'steel') {
    const curve = new T.CatmullRomCurve3(points.map((x) => new T.Vector3(...x)));
    this.add(p, new T.TubeGeometry(curve, points.length * 5, radius, 14, false), [0, 0, 0]);
  }
  plate(texture: T.Texture, center: Point, w: number, h: number) {
    const label = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
    );
    label.position.set(...center);
    this.root.add(label);
  }
  build() {
    for (const [paint, items] of this.groups) {
      const [color, metalness, roughness] = finish[paint];
      const geometry = mergeGeometries(items);
      const mat = new T.MeshStandardMaterial({ color, metalness, roughness });
      const mesh = new T.Mesh(geometry, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(mesh);
    }
    this.groups.clear();
    return this.root;
  }
}

function fan(parts: Parts, x: number) {
  const center = 2.355;
  parts.cylinder('steel', [x, 2.25, 0], 0.672, 0.23, undefined, 64);
  parts.cylinder('frame', [x, 2.37, 0], 0.644, 0.015, undefined, 64);
  parts.ring('zinc', [x, 2.188, 0], 0.675, 0.019);
  parts.ring('steel', [x, 2.366, 0], 0.674, 0.021);
  parts.ring('steel', [x, 2.315, 0], 0.67, 0.008);
  for (let i = 0; i < 7; i++) {
    const a = (i * around) / 7;
    parts.box('silver', [x + 0.37 * Math.cos(a), center + 0.042, 0.37 * Math.sin(a)], [0.487, 0.02, 0.132], 0.009, [0.177, -a, 0]);
  }
  parts.cylinder('blue', [x, 2.448, 0], 0.134, 0.163);
  parts.cylinder('steel', [x, 2.539, 0], 0.09, 0.025);
  for (let i = 0; i < 5; i++) {
    parts.ring('red', [x, 2.41 + i * 0.034, 0], 0.62 - i * 0.109, 0.01);
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * around) / 12,
      cos = Math.cos(a),
      sin = Math.sin(a);
    parts.rod('red', [x + 0.645 * cos, 2.386, 0.645 * sin], [x + 0.151 * cos, 2.554, 0.151 * sin], 0.008, 6);
    parts.cylinder('zinc', [x + 0.681 * cos, 2.376, 0.681 * sin], 0.016, 0.03, undefined, 6);
  }
}

function pump(parts: Parts, x: number) {
  parts.box('frame', [x, 0.16, 0.91], [0.44, 0.095, 1.04]);
  parts.box('blue', [x, 0.23, 1.065], [0.378, 0.12, 0.43], 0.015);
  parts.cylinder('blue', [x, 0.415, 1.064], 0.199, 0.656, zAxis, 36);
  for (let i = 0; i < 22; i++) {
    const t = (i * around) / 22;
    parts.box('blue', [x + 0.197 * Math.sin(t), 0.415 + 0.197 * Math.cos(t), 1.08], [0.018, 0.064, 0.48], 0, [0, 0, -t]);
  }
  parts.cylinder('navy', [x, 0.415, 1.405], 0.187, 0.024, zAxis);
  for (let i = -5; i <= 5; i++) parts.box('blue', [x, 0.415 + i * 0.029, 1.421], [2 * Math.sqrt(0.027 - i * i * 0.00084), 0.011, 0.012]);
  parts.box('blue', [x, 0.644, 1.02], [0.225, 0.083, 0.22], 0.018);
  parts.cylinder('navy', [x, 0.415, 0.696], 0.115, 0.17, zAxis);
  parts.cylinder('blue', [x, 0.415, 0.51], 0.23, 0.281, zAxis, 32);
  parts.ring('blue', [x, 0.415, 0.64], 0.223, 0.022, [0, 0, 0]);
  parts.cylinder('zinc', [x, 0.415, 0.24], 0.092, 0.32, zAxis);
  parts.cylinder('steel', [x, 0.415, 0.32], 0.143, 0.047, zAxis);
  parts.cylinder('steel', [x, 0.72, 0.52], 0.075, 0.285);
  for (const y of [0.688, 0.752]) {
    parts.cylinder('steel', [x, y, 0.52], 0.118, 0.032);
    for (let i = 0; i < 6; i++)
      parts.cylinder(
        'frame',
        [x + 0.096 * Math.cos((i * around) / 6), y + 0.02, 0.52 + 0.096 * Math.sin((i * around) / 6)],
        0.012,
        0.025,
        undefined,
        6,
      );
  }
  parts.pipe(
    [
      [x, 0.824, 0.52],
      [x, 0.998, 0.52],
      [x, 1.082, 0.49],
      [x, 1.13, 0.418],
      [x, 1.13, 0.24],
      [x, 1.13, -0.033],
      [x, 1.18, -0.116],
      [x, 1.32, -0.116],
    ],
    0.071,
  );
  parts.box('brass', [x + 0.086, 0.85, 0.53], [0.196, 0.03, 0.034]);
  for (let n = 0; n < 10; n++)
    parts.cylinder('steel', [x + 0.201 * Math.cos((n * around) / 10), 0.415 + 0.201 * Math.sin((n * around) / 10), 0.655], 0.016, 0.02, zAxis, 6);
}

function tower(parts: Parts, logo: T.Texture) {
  // Теплообменник и бак.
  const x = -0.86;
  parts.box('frame', [x, 0.073, 0], [3.23, 0.142, 1.77], 0.018);
  parts.box('zinc', [x, 0.545, 0], [3.2, 0.816, 1.736], 0.02);
  parts.box('green', [x, 1.54, 0], [3.2, 1.186, 1.736], 0.025);
  parts.box('edge', [x, 2.134, 0], [3.28, 0.071, 1.803], 0.014);
  parts.box('silver', [x, 0.947, 0], [3.23, 0.045, 1.775], 0.008);
  for (const z of [-0.875, 0.875]) {
    for (const post of [-2.448, 0.73]) {
      parts.box('edge', [post, 1.52, z], [0.045, 1.16, 0.045], 0.007);
      parts.box('silver', [post, 0.55, z], [0.043, 0.806, 0.036], 0.007);
    }
    for (const px of [-2.36, -1.44, -0.43, 0.636]) {
      for (const y of [0.227, 0.813, 1.053, 1.344, 1.625, 1.925]) {
        parts.cylinder('steel', [px, y, z], 0.014, 0.028, zAxis, 6);
      }
    }
  }
  parts.plate(logo, [-1.88, 1.84, 0.878], 0.77, 0.25);
  for (const axis of [-1.635, -0.084]) fan(parts, axis);

  // Рама с парой насосов, трубопроводом и пультом.
  parts.box('frame', [1.69, 0.062, 0.36], [1.407, 0.119, 2.39], 0.016);
  for (const px of [1.046, 2.334]) {
    for (const z of [-0.77, 0.07]) parts.box('frame', [px, 0.703, z], [0.069, 1.21, 0.069], 0.009);
    parts.box('frame', [px, 1.287, -0.345], [0.07, 0.08, 0.948]);
    parts.box('frame', [px, 1.129, -0.08], [0.055, 0.065, 0.395], 0, [0.78, 0, 0]);
  }
  parts.box('frame', [1.69, 1.287, -0.342], [1.388, 0.09, 0.946], 0.01);
  parts.box('green', [1.69, 1.793, -0.34], [1.346, 0.984, 0.914], 0.023);
  parts.box('edge', [1.69, 2.297, -0.34], [1.384, 0.058, 0.948], 0.009);
  parts.box('zinc', [1.69, 0.65, -0.337], [1.173, 1.131, 0.83], 0.03);
  parts.cylinder('green', [2.493, 2.035, -0.34], 0.142, 0.32, xAxis);
  parts.cylinder('edge', [2.643, 2.035, -0.34], 0.231, 0.058, xAxis);
  parts.cylinder('rubber', [2.676, 2.035, -0.34], 0.126, 0.013, xAxis);
  for (let i = 0; i < 8; i++)
    parts.cylinder('steel', [2.682, 2.035 + 0.185 * Math.sin((i * around) / 8), -0.34 + 0.185 * Math.cos((i * around) / 8)], 0.021, 0.025, xAxis, 6);
  parts.cylinder('steel', [0.88, 0.5, -0.294], 0.106, 0.386, xAxis);
  parts.cylinder('steel', [0.88, 1.94, -0.364], 0.069, 0.386, xAxis);
  for (const px of [1.389, 1.982]) pump(parts, px);
  parts.box('panel', [1.599, 1.802, 0.211], [0.943, 0.95, 0.228], 0.024);
  parts.box('enamel', [1.599, 1.802, 0.338], [0.92, 0.93, 0.031], 0.012);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < (j < 2 ? 5 : 4); i++) {
      const px = 1.289 + i * 0.15,
        y = 2.076 - j * 0.146;
      parts.cylinder('frame', [px, y, 0.365], 0.047, 0.034, zAxis);
      parts.cylinder(j < 2 ? (i < 4 ? 'red' : 'rubber') : j === 2 ? 'aqua' : 'frame', [px, y, 0.388], 0.032, 0.026, zAxis);
      parts.box('panel', [px, y + 0.058, 0.361], [0.078, 0.027, 0.014]);
    }
  parts.box('frame', [1.853, 2.188, 0.369], [0.188, 0.097, 0.038], 0.006);
  parts.box('brass', [1.37, 2.189, 0.369], [0.064, 0.064, 0.035], 0, [0, 0, 0.78]);
  parts.box('frame', [1.59, 1.445, 0.367], [0.445, 0.136, 0.026], 0.008);
  parts.plate(logo, [1.59, 1.445, 0.383], 0.345, 0.113);
}

function gauge(parts: Parts, x: number) {
  const y = 2.06;
  parts.cylinder('steel', [x, y, 0.678], 0.082, 0.051, zAxis);
  parts.cylinder('rubber', [x, y, 0.705], 0.069, 0.01, zAxis);
  parts.cylinder('panel', [x, y, 0.711], 0.062, 0.007, zAxis);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.435;
    parts.box('frame', [x + 0.05 * Math.sin(a), y + 0.05 * Math.cos(a), 0.716], [0.003, 0.009, 0.002], 0, [0, 0, -a]);
  }
  parts.rod('red', [x - 0.014, y - 0.014, 0.719], [x + 0.032, y + 0.032, 0.719], 0.004, 6);
  parts.cylinder('frame', [x, y, 0.722], 0.008, 0.005, zAxis, 8);
}

function vents(parts: Parts, x: number, y: number) {
  for (let row = 0; row < 19; row++) {
    for (let i = 0; i < 3; i++) {
      const offset = row % 2 === 0 ? 0.016 : -0.016;
      parts.box('frame', [x + offset + (i - 1) * 0.067, y + row * 0.023, 0.658], [0.054, 0.01, 0.004]);
    }
  }
}

function chiller(parts: Parts) {
  parts.box('frame', [0, 1.278, 0], [1.966, 2.067, 1.23], 0.021);
  for (const sign of [-1, 1]) {
    for (const z of [-0.6, 0.6]) {
      parts.box('enamel', [sign * 0.982, 1.275, z], [0.079, 2.184, 0.114], 0.009);
      const x = sign * 0.878,
        w = z * 0.866;
      parts.box('zinc', [x, 0.177, w], [0.16, 0.045, 0.15], 0.006);
      parts.cylinder('rubber', [x, 0.09, w], 0.09, 0.083, xAxis);
      for (const side of [-0.048, 0.048]) {
        parts.box('zinc', [x + side, 0.137, w], [0.012, 0.115, 0.063], 0.005);
        parts.cylinder('steel', [x + side, 0.09, w], 0.045, 0.014, xAxis);
        parts.cylinder('frame', [x + side * 1.22, 0.09, w], 0.016, 0.016, xAxis, 6);
      }
    }
    parts.box('enamel', [sign * 0.998, 1.274, 0], [0.041, 2.066, 1.081], 0.007);
    for (const z of [-0.48, 0.48]) for (const y of [0.329, 2.196]) parts.cylinder('zinc', [sign * 1.02, y, z], 0.011, 0.012, xAxis, 6);
  }
  parts.box('enamel', [0, 2.328, 0], [2.015, 0.08, 1.292], 0.009);
  parts.box('enamel', [0, 0.218, 0], [2.015, 0.078, 1.292], 0.009);
  // Две дверцы, отдельная нижняя панель, замок и приборы.
  parts.box('panel', [-0.494, 1.661, 0.63], [0.892, 1.241, 0.052], 0.008);
  parts.box('panel', [-0.494, 0.647, 0.63], [0.892, 0.769, 0.052], 0.008);
  parts.box('panel', [0.494, 1.272, 0.63], [0.892, 2.019, 0.052], 0.008);
  parts.box('enamel', [0, 1.272, 0.624], [0.08, 2.029, 0.065], 0.006);
  for (let i = 0; i < 4; i++) gauge(parts, -0.758 + i * 0.183);
  for (const x of [-0.75, -0.267, 0.255, 0.739]) {
    vents(parts, x, 0.414);
    if (x > 0) vents(parts, x, 1.654);
  }
  parts.box('frame', [-0.496, 1.665, 0.673], [0.382, 0.304, 0.041], 0.013);
  parts.box('navy', [-0.498, 1.677, 0.695], [0.294, 0.188, 0.014], 0.006);
  parts.box('rubber', [-0.506, 1.699, 0.707], [0.251, 0.126, 0.012]);
  for (let i = 0; i < 5; i++) {
    parts.box(i < 3 ? 'aqua' : 'brass', [-0.599 + 0.044 * i, 1.61, 0.71], [0.027, 0.023, 0.011]);
    parts.box('aqua', [-0.601 + 0.038 * i, 1.692, 0.715], [0.019, 0.016 + 0.013 * i, 0.008]);
  }
  parts.box('frame', [-0.159, 1.529, 0.676], [0.045, 0.185, 0.049], 0.008);
  parts.cylinder('steel', [-0.159, 1.46, 0.706], 0.011, 0.013, zAxis);
  parts.box('zinc', [0, 1.269, -0.621], [1.87, 2.018, 0.034], 0.008);
  parts.box('frame', [0, 1.422, -0.652], [1.727, 1.52, 0.053], 0.015);
  for (let j = 0; j < 52; j++) parts.box('zinc', [0, 0.71 + j * 0.028, -0.687], [1.671, 0.011, 0.029], 0, [0.28, 0, 0]);
  for (const x of [-0.822, 0, 0.822]) parts.box('enamel', [x, 1.42, -0.713], [0.041, 1.511, 0.04]);
  for (const x of [-0.43, 0.43]) {
    parts.cylinder('steel', [x, 0.432, -0.712], 0.079, 0.226, zAxis);
    parts.cylinder('rubber', [x, 0.432, -0.829], 0.056, 0.014, zAxis);
  }
}

export function buildCoolingModel(kind: Equipment, logo: T.Texture) {
  const parts = new Parts();
  if (kind === 'tower') tower(parts, logo);
  else chiller(parts);
  return parts.build();
}

export function disposeCoolingModel(model: T.Group) {
  for (const item of model.children) {
    if (item instanceof T.Mesh) {
      item.geometry.dispose();
      item.material.dispose();
    }
  }
}
