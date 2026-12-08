import { describe, expect, it } from 'vitest';

import { buildSplit, parseMoney } from './expenseForm';

describe('parseMoney', () => {
  it('reads whole and decimal amounts as cents', () => {
    expect(parseMoney('12')).toBe(1200);
    expect(parseMoney('12.5')).toBe(1250);
    expect(parseMoney('12.05')).toBe(1205);
    expect(parseMoney('1,250.75')).toBe(125075);
    expect(parseMoney('.5')).toBe(50);
  });

  it('rejects anything else', () => {
    for (const bad of ['', 'abc', '1.234', '-5', '1.2.3', '.']) expect(parseMoney(bad)).toBeNull();
  });
});

describe('buildSplit', () => {
  const base = { amount: 1000, included: ['a', 'b'], values: {} };

  it('builds an equal split from the ticked members', () => {
    expect(buildSplit({ ...base, type: 'equal' })).toEqual({ ok: true, split: { type: 'equal', members: ['a', 'b'] } });
    expect(buildSplit({ ...base, type: 'equal', included: [] }).ok).toBe(false);
  });

  it('says how much is left to assign on an exact split', () => {
    const r = buildSplit({ ...base, type: 'exact', values: { a: '4', b: '' } });
    expect(r).toEqual({ ok: false, error: '6.00 still to assign.' });
    const ok = buildSplit({ ...base, type: 'exact', values: { a: '4', b: '6' } });
    expect(ok).toEqual({ ok: true, split: { type: 'exact', amounts: { a: 400, b: 600 } } });
  });

  it('checks percentages add up to 100', () => {
    expect(buildSplit({ ...base, type: 'percent', values: { a: '60', b: '30' } }).ok).toBe(false);
    expect(buildSplit({ ...base, type: 'percent', values: { a: '60', b: '40' } }).ok).toBe(true);
  });

  it('drops zero shares and needs at least one', () => {
    expect(buildSplit({ ...base, type: 'shares', values: { a: '2', b: '0' } })).toEqual({
      ok: true,
      split: { type: 'shares', shares: { a: 2 } },
    });
    expect(buildSplit({ ...base, type: 'shares', values: { a: '', b: '0' } }).ok).toBe(false);
  });
});
