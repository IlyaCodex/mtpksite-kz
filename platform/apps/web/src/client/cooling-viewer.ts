import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Equipment } from '@mtpk/content-kit/cooling';
import { buildCoolingModel, disposeCoolingModel } from './cooling-geometry';
import { coolingIcon } from './cooling-view';

// Один холст для карточки и полноэкранного просмотра. Между действиями кадры не запрашиваем.
export function coolingViewer(host: HTMLElement) {
  const fig = host.querySelector<HTMLElement>('#fig')!;
  const canvas = document.createElement('canvas');
  canvas.className = 'cooling-canvas';
  canvas.tabIndex = 0;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (!gl) return;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(24, 1, 0.05, 60);
  const studio = new RoomEnvironment();
  const filter = new T.PMREMGenerator(renderer);
  const reflection = filter.fromScene(studio, 0.02, 0.1, 100, { size: 96 });
  studio.dispose();
  filter.dispose();
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.46;
  const sun = new T.DirectionalLight(0xfff8ea, 1.77);
  sun.position.set(-2.6, 6, 4.2);
  sun.target.position.y = 1;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3.3, right: 3.3, top: 3.3, bottom: -3.3, near: 0.25, far: 16 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.009;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 2;
  const rim = new T.DirectionalLight(0xbdeeff, 2.4);
  rim.position.set(1.7, 3, -4);
  const bounce = new T.PointLight(0xe4f6ff, 10.5, 8, 2);
  bounce.position.set(1, 3.8, 3.4);
  scene.add(bounce, sun, sun.target, rim, new T.HemisphereLight(0xf4faff, 0x9ca8b6, 0.37));
  const floor = new T.Mesh(new T.PlaneGeometry(10, 9), new T.ShadowMaterial({ opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.018;
  floor.receiveShadow = true;
  scene.add(floor);

  const dialog = document.createElement('dialog');
  dialog.className = 'cooling-zoom';
  dialog.setAttribute('aria-label', 'Просмотр модели оборудования');
  const top = document.createElement('div'),
    label = document.createElement('strong');
  const stage = document.createElement('div');
  stage.className = 'model-stage';
  const tools = document.createElement('div');
  const caption = document.createElement('p');
  caption.textContent = 'Модель серии. Комплектация и размеры зависят от исполнения.';
  dialog.append(top, stage, tools, caption);
  host.append(dialog);
  const button = (title: string, fn: () => void, icon?: Parameters<typeof coolingIcon>[0]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.append(icon ? coolingIcon(icon) : title);
    b.addEventListener('click', fn);
    return b;
  };
  const zoomIn = () => scale(1.18),
    zoomOut = () => scale(1 / 1.18);
  const open = () => {
    if (dialog.open) return;
    stage.append(canvas);
    dialog.showModal();
    canvas.focus({ preventScroll: true });
    requestDraw();
  };
  const expand = button('Развернуть 3D-модель', open, 'expand');
  expand.className = 'model-expand';
  const hint = document.createElement('span');
  hint.className = 'model-hint';
  hint.append(coolingIcon('rotate'), '3D · Вращайте');
  top.append(
    label,
    button('Закрыть', () => dialog.close(), 'close'),
  );
  const minus = button('Уменьшить', zoomOut);
  const plus = button('Увеличить', zoomIn);
  minus.textContent = '−';
  plus.textContent = '+';
  tools.append(minus, button('Исходный вид', reset), plus);
  dialog.addEventListener('close', () => {
    if (failed) return;
    fig.append(canvas);
    zoom = 1;
    expand.focus({ preventScroll: true });
    requestDraw();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  fig.append(canvas, expand, hint);
  let kind: Equipment, model: T.Group | undefined;
  let frame = 0,
    zoom = 1,
    yaw = 0,
    elevation = 0,
    failed = false;
  const logo = new T.TextureLoader().load('/brand/logo-white.png', requestDraw);
  logo.colorSpace = T.SRGBColorSpace;
  function requestDraw() {
    if (!frame && !failed) frame = requestAnimationFrame(draw);
  }
  function stop() {
    if (failed) return;
    failed = true;
    if (dialog.open) dialog.close();
    observer.disconnect();
    cancelAnimationFrame(frame);
    fig.classList.remove('has-model');
    canvas.remove();
    expand.remove();
    hint.remove();
    dialog.remove();
    if (model) disposeCoolingModel(model);
    floor.material.dispose();
    floor.geometry.dispose();
    logo.dispose();
    reflection.dispose();
    renderer.dispose();
  }
  // Вращение меняет силуэт. Вписываем проекцию самой установки, без плоскости тени.
  const projected = new T.Box3(),
    vertex = new T.Vector3(),
    transform = new T.Matrix4();
  function frameModel(group: T.Group, w: number, h: number) {
    camera.aspect = w / h;
    camera.zoom = 1;
    camera.clearViewOffset();
    camera.updateMatrixWorld();
    transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    projected.makeEmpty();
    for (const part of group.children) {
      if (!(part instanceof T.Mesh) || !part.castShadow) continue;
      const coords = part.geometry.getAttribute('position');
      for (let index = 0; index < coords.count; index++) projected.expandByPoint(vertex.fromBufferAttribute(coords, index).applyMatrix4(transform));
    }
    const size = projected.getSize(new T.Vector3());
    const center = projected.getCenter(new T.Vector3());
    camera.zoom = (zoom * 1.79) / Math.max(size.x, size.y);
    camera.setViewOffset(w, h, (center.x * camera.zoom * w) / 2, (-center.y * camera.zoom * h) / 2, w, h);
  }
  function draw() {
    frame = 0;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !model || failed) return;
    const dpi = Math.min(2, Math.max(1.45, devicePixelRatio), 1920 / Math.max(w, h));
    const width = Math.round(w * dpi),
      height = Math.round(h * dpi);
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    const tower = kind === 'tower';
    const target = new T.Vector3(0, 1.23, tower ? 0.1 : 0);
    const radius = tower ? 10.1 : 7;
    camera.position.setFromSphericalCoords(radius, Math.PI / 2 - elevation, yaw).add(target);
    camera.lookAt(target);
    frameModel(model, w, h);
    try {
      renderer.render(scene, camera);
      fig.classList.add('has-model');
    } catch {
      stop();
    }
  }
  function reset() {
    yaw = kind === 'tower' ? 0.68 : -0.48;
    elevation = kind === 'tower' ? 0.31 : 0.22;
    zoom = 1;
    requestDraw();
  }
  function scale(factor: number) {
    zoom = T.MathUtils.clamp(zoom * factor, 0.65, dialog.open ? 2.75 : 1.55);
    requestDraw();
  }
  function turn(dx: number, dy: number) {
    yaw -= dx;
    elevation = T.MathUtils.clamp(elevation + dy, -0.09, 1.34);
    requestDraw();
  }
  const fingers = new Map<number, [number, number]>();
  const span = () => {
    const [a, b] = Array.from(fingers.values());
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
  });
  canvas.addEventListener('pointermove', (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) return;
    const before = span();
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (before > 0) scale(span() / before);
    else turn((4 * (e.clientX - prev[0])) / canvas.clientWidth, (2 * (e.clientY - prev[1])) / canvas.clientHeight);
  });
  canvas.addEventListener('lostpointercapture', (e) => fingers.delete(e.pointerId));
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!dialog.open) return;
      e.preventDefault();
      scale(Math.exp(-e.deltaY * 0.001));
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowRight':
        turn(0.18, 0);
        break;
      case 'ArrowLeft':
        turn(-0.18, 0);
        break;
      case 'ArrowUp':
        turn(0, 0.13);
        break;
      case 'ArrowDown':
        turn(0, -0.13);
        break;
      case '+':
      case '=':
        zoomIn();
        break;
      case '-':
        zoomOut();
        break;
      case 'Home':
        reset();
        break;
      case 'Enter':
        open();
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  });
  canvas.addEventListener('dblclick', () => (dialog.open ? reset() : open()));
  canvas.addEventListener('webglcontextlost', stop);
  const observer = new ResizeObserver(requestDraw);
  observer.observe(canvas);
  return (next: Equipment) => {
    if (failed || next === kind) return;
    kind = next;
    label.textContent = kind === 'tower' ? 'Закрытая градирня УИГ' : 'Промышленный чиллер УИЧ';
    canvas.setAttribute('aria-label', label.textContent + '. Вращение мышью или стрелками, Enter — развернуть, Home — исходный вид.');
    try {
      if (model) {
        scene.remove(model);
        disposeCoolingModel(model);
      }
      model = buildCoolingModel(kind, logo);
      scene.add(model);
      renderer.shadowMap.needsUpdate = true;
      reset();
    } catch (error) {
      stop();
      console.warn('Не удалось показать модель оборудования', error);
    }
  };
}
