import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canInvertDepth,
  catalogPoints,
  checkModel,
  depth,
  frequencyText,
  prop,
  trialCriterion,
  number,
  init,
  machines,
  roles,
  solve,
  tasks,
  trial,
  type HeatingInput,
} from './induction.ts';

function calculate(task: string, fields: Partial<HeatingInput> = {}) {
  const r = solve({ ...init(task), ...fields } as HeatingInput);
  assert.ok(!('error' in r), JSON.stringify(r));
  return r;
}
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);

test('ковка Ø50 × 260 мм: баланс мощности, таймер и выпуск на двух моделях', () => {
  const r = calculate('forge');
  close(r.dh, 683.37);
  close(r.q, 2733.48);
  close(r.pMetal, 34.1685);
  close(r.lo, 56.9475);
  close(r.hi, 75.93);
  assert.equal(r.plan, 288);
  const [best, min] = r.choices;
  assert.equal(best!.key, 'ui-80avn');
  assert.deepEqual(best!.perShift, [300, 374]);
  assert.equal(min!.key, 'ui-60avn');
  assert.deepEqual(min!.feasible, [232, 300]);
  assert.equal(min!.long, true);
});

test('закалка вала Ø55: запятая и точка, слой для расчёта мощности и ручная частота', () => {
  const hard = calculate('hard', { layer: '1,8' });
  assert.equal(hard.choices[0]!.point.f, 35);
  assert.equal(calculate('hard', { layer: '1.0' }).choices[0]!.point.f, 113);
  const warm = calculate('hard', { warm: '2,5' });
  assert.ok(warm.q > hard.q);
  assert.equal(warm.choices[0]!.point.f, 35);
  const manual = calculate('hard', { freq: '51' });
  assert.equal(manual.choices[0]!.point.kind, 'manual');
  assert.equal(manual.choices[0]!.point.f, 51);
  assert.ok('error' in solve({ ...init('hard'), warm: '1,5' }));
});

test('сквозной нагрев: три предложения по возрастанию мощности', () => {
  assert.deepEqual(
    roles(calculate('through')).map(({ m }) => m.key),
    ['ui-80avn', 'ui-100avn', 'ui-120avn'],
  );
});

test('все семь операций: проверка подбора по установке, сети и диапазону частот', () => {
  assert.equal(machines.length, 25);
  for (const task of Object.keys(tasks)) {
    const r = calculate(task);
    assert.ok(r.choices.length, task);
    for (const m of machines) {
      const match = r.choices.find((v) => v.key === m.key);
      const reverse = checkModel(r, m);
      assert.equal(!reverse.flaws.length, !!match, task + ' ' + m.key);
      if (match) assert.deepEqual(match.point, reverse.point);
    }
  }
});

test('расход по счётчику, пробный нагрев и обратный расчёт частоты', () => {
  const r = calculate('forge', { method: 'meter', meter: '1,5', tariff: '7.50' });
  assert.deepEqual(r.cost, [11.25, 11.25]);
  const t = trial(r, '80', '68,337');
  assert.ok('transfer' in t);
  close(t.transfer, 50);
  const d = depth({ state: 'hot', freq: 20, delta: 0, mu: 1, rho: 1, inverse: false });
  assert.ok(!('error' in d));
  close(d.delta, 3.5588127);
  const inverse = depth({ ...d, inverse: true });
  assert.ok(!('error' in inverse));
  close(inverse.freq, 20);
  assert.ok('error' in solve({ ...init('forge'), time: '0' }));
  assert.ok('error' in solve({ ...init('forge'), mat: 'constructor' }));
});

test('редакция 5 — пробная частота, расчётный интервал и граница диапазона установки', () => {
  const r = calculate('hard');
  const c = trialCriterion(r.s);
  assert.ok(c.type === 'case');
  assert.equal(c.target, 2.7);
  assert.equal(frequencyText(c.ideal!), '34,75');
  assert.equal(frequencyText(c.lo), '19,54');
  assert.equal(frequencyText(c.hi), '54,29');
  const selected = calculate('hard', { layer: 3 }).choices[0]!;
  assert.equal(frequencyText(selected.point.ideal!), '12,51');
  assert.equal(selected.point.f, 15);
  assert.ok(selected.point.edge);
  assert.equal(calculate('hard', { freq: 30 }).choices[0]!.key, 'ui-30avz');
  assert.ok(!calculate('hard', { freq: '29,99999999999' }).choices.some((m) => m.key === 'ui-30avz'));
  assert.notEqual(frequencyText(30 + 1e-11), '30');
  assert.equal(number('0,12345678901234567890'), 0.1234567890123456789);
  assert.ok(Number.isNaN(number('1e-3')));
});

test('прямой и обратный расчёт сохраняют точную сторону границы для пяти материалов', () => {
  assert.deepEqual(catalogPoints, [15, 20, 30, 50, 80, 400]);
  for (const [state, { rho, mu }] of Object.entries(prop)) {
    if (state === 'custom') continue;
    for (const n of catalogPoints)
      for (const freq of [n - 1e-10, n, n + 1e-10]) {
        const d = depth({ state, rho, mu, freq, delta: 0, inverse: false });
        assert.ok(!('error' in d));
        const expected = [...new Set(machines.filter((m) => m.b.some(([lo, hi]) => freq >= lo && freq <= hi)).map((m) => m.fam))];
        assert.deepEqual(d.matches, expected);
        const inv = depth({ ...d, pair: d, inverse: true });
        assert.ok(!('error' in inv));
        assert.equal(inv.freq, freq);
        assert.deepEqual(inv.matches, expected);
        const recalculated = depth({ ...d, inverse: true });
        assert.ok(!('error' in recalculated));
        assert.deepEqual(recalculated.matches, expected);
      }
  }
});

test('редактирование глубины отменяет старую пару, диапазон обратного ввода ограничен', () => {
  const base = { state: 'hot', rho: 1, mu: 1, freq: 30, delta: 0, inverse: false };
  const d = depth(base);
  assert.ok(!('error' in d));
  assert.deepEqual(d.matches, ['АВН', 'АВЗ', 'ЛН']);
  const edited = depth({ ...base, inverse: true, pair: d, delta: '1,8' });
  assert.ok(!('error' in edited));
  assert.equal(frequencyText(edited.freq), '78,18');
  const large = depth({ ...base, delta: 0.001, inverse: true });
  assert.ok(!('error' in large));
  assert.ok(!canInvertDepth(large));
});

test('три примера каталога с ограничением таймера 1–99 с', () => {
  const examples = [
    ['ui-120avn', calculate('through', { mat: 's45', d: 100, len: 160, time: 99, pause: 25 }), 84.08, 112.1, true],
    ['ui-160avn', calculate('through', { mat: 's45', d: 120, len: 190, time: 99, pause: 25 }), 107.83, 143.77, false],
    ['ui-10avv', calculate('hard', { d: 24, len: 18, time: 2, pause: 1, warm: 0.8, layer: 0.8 }), 0.79, 1.06, true],
  ] as const;
  for (const [key, r, fast, slow, partial] of examples) {
    const model = checkModel(r, machines.find((m) => m.key === key)!);
    assert.equal(Number(model.fast.toFixed(2)), fast);
    assert.equal(Number(model.slow.toFixed(2)), slow);
    assert.equal(model.good, false);
    assert.equal(!!model.feasible, partial);
  }
});
