import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { calculate, calculateProfile, defaults, shapes, solve, solveProfile, type Profile } from './metal.ts';

test('Круг Ø50 мм, длина 1 м. Округление после расчёта всей партии', () => {
  const p = { D: 50, L: 1000 };
  assert.equal(calculate('round', p, 7850).mass.toFixed(3), '15.413');
  const brass = calculate('round', p, 8400, 2);
  assert.equal(brass.mass.toFixed(3), '16.493');
  assert.equal(brass.total.toFixed(3), '32.987');
});

test('Швеллер 20П, ГОСТ 8240-97. Табличный вес, другая плотность и поиск длины', () => {
  const profile: Profile = {
    id: 'g8240text-24',
    standard: 'g8240text',
    shape: 'channel',
    series: 'П',
    designation: '20П',
    table: 2,
    params: { h: 200, b: 76, t: 5.2, s: 9 },
    kgPerM: 18.4,
    area: 2340,
    rho: 7850,
  };
  const batch = calculateProfile(profile, 3000, 7850, 2);
  assert.ok(Math.abs(batch.total - 110.4) < 1e-10);
  assert.ok(Math.abs(calculateProfile(profile, 3000, 8400, 2).total - (110.4 * 8400) / 7850) < 1e-10);
  assert.ok(Math.abs(solveProfile(profile, 7850, 2, 110.4).answer - 3000) < 1e-8);
  assert.throws(() => solveProfile(profile, 7850, 2, 0));
});

test('Все формы восстанавливают каждый допустимый размер по массе партии', () => {
  assert.equal(shapes.length, 18);
  for (const s of shapes) {
    const p = defaults(s.id);
    const { total } = calculate(s.id, p, 7850, 3);
    for (const key of s.solve) {
      const x = solve(s.id, p, 7850, 3, key, total);
      assert.ok(Math.abs(x.answer - p[key]) < 1e-6, s.id + ' ' + key);
      assert.ok(Math.abs(x.result.total - total) < 1e-7, s.id + ' ' + key);
    }
  }
});

test('Недопустимые размеры, плотность и количество не дают результат', () => {
  assert.throws(() => calculate('tube', { D: 40, t: 20, L: 300 }, 7850));
  assert.throws(() => calculate('round', { D: 50, L: 0 }, 7850));
  assert.throws(() => calculate('sphere', { D: 50 }, 0));
  assert.throws(() => calculate('sphere', { D: 50 }, 7850, 1.5));
  assert.throws(() => solve('ring', { D: 100, d: 30, H: 20 }, 7850, 1, 'd', 1000));
});
