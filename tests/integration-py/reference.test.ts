import { beforeAll, describe, expect, it } from 'vitest';
import type { PyEngine } from '@/runtime/python/engine';
import { PY_REFERENCE, searchPyReference } from '@/course/py-reference';
import { startPython, text } from './helpers';

/**
 * Every example in the Python command reference must run without errors in
 * the real engine, from a clean namespace except for earlier examples' names.
 * Plot examples must produce at least one figure.
 */
let py: PyEngine;

beforeAll(async () => {
  py = await startPython();
  py.setwd('/home/pyodide/projects/reference');
}, 300_000);

const entries = PY_REFERENCE.flatMap((t) => t.entries.map((e) => ({ topic: t.id, e })));

describe('python reference examples', () => {
  it.each(entries.map(({ topic, e }) => [`${topic} · ${e.fn}`, e] as const))(
    '%s runs without errors',
    async (_name, e) => {
      const res = await py.run(e.example, { freshFigures: true });
      const err = text(res.output, 'error');
      expect(err, err).toBe('');
      expect(res.errored).toBe(false);
      if (/plt\.(show|plot|scatter|bar|subplots)\(|\.plot\.|\.boxplot\(|sns\.\w+plot\(/.test(e.example)) {
        expect(res.figures.length, 'expected a figure').toBeGreaterThan(0);
      }
    },
    120_000,
  );
});

describe('python reference structure', () => {
  it('links every entry to the course site (book unit or week page)', () => {
    for (const { e } of entries) {
      expect(e.link).toMatch(/^(book\.html#(py|code)\d+-\d+|week-\d\.html)$/);
      expect(e.week).toBeGreaterThanOrEqual(2);
      expect(e.week).toBeLessThanOrEqual(8);
      expect(e.he.length).toBeGreaterThan(0);
      expect(e.en.length).toBeGreaterThan(0);
    }
  });

  it('searches by function name and description', () => {
    expect(searchPyReference('groupby').map((e) => e.fn)).toContain('.groupby() / .agg()');
    expect(searchPyReference('regplot').length).toBe(1);
    expect(searchPyReference('').length).toBe(entries.length);
  });
});
