import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Cable, type CableInput } from './cable.ts';
import { Engine, netBuild, netSolve, type Branch, type Section } from './ducts.ts';
import { selector } from './cooling.ts';

const pipe: Section = { shape: 'o', D: 125, A: 200, B: 100, solve: 'size', q: 300, speed: 4 };
test('Диаметр канала и обратный расчёт расхода', () => {
  const { D } = Engine.flow(pipe);
  assert.equal(D.toFixed(2), '162.87');
  assert.ok(Math.abs(Engine.flow({ ...pipe, D, solve: 'q' }).q - 300) < 1e-8);
  assert.equal(Engine.flow({ ...pipe, shape: 'r', solve: 'speed' }).dh.toFixed(2), '133.33');
});
test('Трение гладкого канала и выход в большой объём учитываются отдельно', () => {
  const input = { ...pipe, len: 6, air: 1.2, nu: 15, rough: 0, localMode: 'none', zeta: 1 };
  const r = Engine.pressure(input);
  assert.equal(r.fr.toFixed(2), '26.99');
  assert.equal(r.sum, r.fr);
  const full = Engine.pressure({ ...input, localMode: 'manual' });
  assert.equal(full.local.toFixed(2), '27.67');
  assert.equal(full.sum.toFixed(2), '54.66');
  assert.throws(() => Engine.pressure({ ...input, q: 15 }), /Переходный/);
});
test('У двух одинаковых ветвей равны расходы и потери. При отсутствии ζ остаётся только геометрия', () => {
  const line = (): Branch => ({ shape: 'o', d: 200, h: 200, dir: 'left', k: 1, outlet: 'free', parts: [{ type: 's', len: 5 }], kids: [] });
  const net = { ...line(), d: 315, kids: [line(), { ...line(), dir: 'right' }] };
  const params = { net, feed: 'flow', air: 1.2, nu: 15, rough: 0, design: 1000, head: 150, vmax: 12, q1: 0, q2: 0, p1: 0, p2: 0 };
  const result = netSolve(params, netBuild(params));
  for (const tip of result.tips) {
    assert.ok(Math.abs(tip.q - 500) < 1e-6);
    assert.ok(Math.abs(tip.total - result.P) < 1e-6);
  }
  assert.throws(() => netSolve(params, { ...netBuild(params), geometryOnly: true }), /коэффициенты/);
  net.kids[0].k = null;
  assert.throws(() => netSolve(params, netBuild(params)), /Введите ζ/);
});

const cable: CableInput = { kind: 'tri', u: 400, i: 63, l: 75, s: 16, mat: 'cu', method: 'rho', t: 20, cos: 1 };
test('Трёхфазная линия, медь 16 мм², один и два кабеля на фазу', () => {
  const r = Cable.solve(cable);
  assert.equal(r.drop.toFixed(3), '8.819');
  assert.equal(r.end.toFixed(2), '391.18');
  assert.equal(r.heat.toFixed(2), '962.31');
  const p = Cable.solve({ ...cable, parallel: 2, h: 1000, rate: 5 });
  assert.equal(p.heat, r.heat / 2);
  assert.equal(p.drop, r.drop / 2);
  assert.equal(p.cores, 6);
  assert.ok(Math.abs(p.cost! - p.heat * 5) < 1e-9);
});
test('В цепи постоянного тока учитывается обратная жила. Недостаточное напряжение и неверные данные', () => {
  const r = Cable.solve({ ...cable, kind: 'dc', method: 'hot', r: 1, l: 100, i: 20 });
  assert.equal(r.drop, 4);
  assert.equal(r.heat, 80);
  assert.throws(() => Cable.solve({ ...cable, u: 4 }), /не хватает/);
  assert.throws(() => Cable.solve({ ...cable, parallel: 1.5 }), /целое/);
  assert.throws(() => Cable.solve({ ...cable, mat: 'custom', rho: 0 }), /сопротивление/);
});

const tower = selector('tower'),
  chiller = selector('chiller');
const duty = { mode: 'duty', fluid: 'water', engineering: false, hot: 35, cold: 30, flow: 12, res: 15 };
test('Подбор градирни по расходу, температуре мокрого термометра и ограничениям насоса', () => {
  assert.equal(tower.rows.length, 10);
  const r = tower.calculate({ ...duty, pick: { wet: 24 } });
  assert.ok('q' in r);
  assert.equal(r.q.toFixed(3), '69.667');
  assert.equal(r.capacity.toFixed(3), '80.117');
  assert.equal(r.selection.model?.code, 'УИГ-20Т');
  assert.equal(tower.calculate({ ...duty, flow: 14, pick: { wet: 24 } }).selection.model?.code, 'УИГ-20Т');
  assert.equal(tower.calculate({ ...duty, flow: 14, engineering: true, pick: { wet: 24, build: 'standard' } }).selection.model?.code, 'УИГ-30Т');
  assert.ok(!tower.calculate({ ...duty, pick: { wet: 30 } }).selection.model);
});
test('Подбор чиллера по серии и питанию', () => {
  assert.equal(chiller.rows.length, 25);
  const water = { ...duty, hot: 30, cold: 25 };
  assert.equal(chiller.calculate({ ...water, pick: {} }).selection.model?.code, 'УИЧ-25В');
  assert.equal(chiller.calculate({ ...water, pick: { series: 'base' } }).selection.model?.code, 'УИЧ-30');
  assert.ok(!chiller.calculate({ ...water, pick: { supply: '220' } }).selection.model);
});
test('Градирня по печи. Старые ссылки и переход к следующему типоразмеру по мощности', () => {
  const furnace = { mode: 'furnace', system: 'tower', fluid: 'unset', engineering: false, pick: {} };
  const byFurnace = (mass: number, furnacePower: number) => tower.calculate({ ...furnace, mass, furnacePower }).selection.model?.code;
  assert.equal(tower.calculate({ ...furnace, profile: '500 кг · 400 кВт' }).selection.model?.code, 'УИГ-40Т');
  assert.equal(byFurnace(450, 350), 'УИГ-40Т');
  assert.equal(byFurnace(500, 380), 'УИГ-40Т');
  assert.equal(byFurnace(450, 450), 'УИГ-60Т');
  assert.equal(byFurnace(2200, 1200), undefined);
});
