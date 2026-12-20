import { beforeAll, describe, expect, it } from 'vitest';
import { Worker } from 'node:worker_threads';
import type { PyEngine } from '@/runtime/python/engine';
import { fixture, startPython, text } from './helpers';

let py: PyEngine;

beforeAll(async () => {
  py = await startPython();
  py.setwd('/home/pyodide/projects/test');
});

describe('console semantics', () => {
  it('prints output and shows the value of the last expression only', async () => {
    const res = await py.run('x = 21\nprint("hello")\nx * 2\nx + 1');
    expect(res.errored).toBe(false);
    expect(text(res.output, 'stdout')).toBe('hello\n22');
  });

  it('suppresses the value after a trailing semicolon and for None', async () => {
    expect((await py.run('1 + 1;')).output).toEqual([]);
    expect((await py.run('print("a")')).output).toEqual([{ kind: 'stdout', text: 'a' }]);
  });

  it('keeps stdout and stderr in order', async () => {
    const res = await py.run('import sys\nprint("one")\nprint("two", file=sys.stderr)\nprint("three")');
    expect(res.output.map((c) => c.kind)).toEqual(['stdout', 'stderr', 'stdout']);
  });

  it('reports errors with a traceback limited to the user code', async () => {
    const res = await py.run('y = 1\nprint(x3)');
    expect(res.errored).toBe(true);
    const err = text(res.output, 'error');
    expect(err).toMatch(/^Traceback \(most recent call last\):/);
    expect(err).toMatch(/File "<cell \d+>", line 2, in <module>/);
    expect(err).toContain('print(x3)');
    expect(err).toContain("NameError: name 'x3' is not defined");
    expect(err).not.toMatch(/pyodide|_rpad|asyncio/);
  });

  it('shows the source line of functions defined in earlier runs', async () => {
    await py.run('def f(v):\n    return v / 0');
    const err = text((await py.run('f(1)')).output, 'error');
    expect(err).toContain('return v / 0');
    expect(err).toContain('ZeroDivisionError: division by zero');
  });

  it('reports syntax errors without engine frames', async () => {
    const res = await py.run('if True print(1)');
    const err = text(res.output, 'error');
    expect(err).toContain('SyntaxError');
    expect(err).not.toContain('Traceback');
  });

  it('captures warnings separately', async () => {
    const res = await py.run('import warnings\nwarnings.warn("careful")\nprint("after")');
    expect(res.output.find((c) => c.kind === 'warning')?.text).toContain('UserWarning: careful');
    expect(text(res.output, 'stdout')).toBe('after');
  });

  it('supports top-level await', async () => {
    const res = await py.run('import asyncio\nawait asyncio.sleep(0)\n"done"');
    expect(text(res.output)).toBe("'done'");
  });

  it('explains notebook shell commands instead of imitating them', async () => {
    const res = await py.run('!ls');
    expect(res.errored).toBe(true);
    expect(text(res.output, 'error')).toContain('shell commands are not available');
    expect((await py.run('%matplotlib inline')).errored).toBe(false);
  });

  it('finds the end of the first complete statement', () => {
    expect(py.completeStatementLength(['x = 1', 'y = 2'])).toBe(1);
    expect(py.completeStatementLength(['df = pd.DataFrame({', '  "a": [1, 2],', '})', 'print(df)'])).toBe(3);
    expect(py.completeStatementLength(['for i in range(3):', '    print(i)', '', 'z = 1'])).toBe(2);
    expect(py.completeStatementLength(['if x > 1:', '    a = 1', 'else:', '    a = 2', 'print(a)'])).toBe(4);
    expect(py.completeStatementLength(['def f(a, b):', '    return a + b', 'f(1, 2)'])).toBe(2);
    expect(py.completeStatementLength(['%pip install seaborn'])).toBe(1);
  });
});

describe('course assignments (published Python solutions)', () => {
  it('week 2: lists, DataFrame and CSV', async () => {
    const res = await py.run(await fixture('week2.py'), { freshFigures: true });
    expect(res.errored, text(res.output)).toBe(false);
    expect(text(res.output)).toMatch(/subj\s+gender\s+age\s+depression/);
    expect(py.fileExists('/home/pyodide/projects/test/data.csv')).toBe(true);
  });

  it('week 3: random samples, describe() and a pandas histogram', async () => {
    const res = await py.run(await fixture('week3.py'), { freshFigures: true });
    expect(res.errored, text(res.output)).toBe(false);
    expect(text(res.output)).toContain('count');
    expect(text(res.output)).toMatch(/Text\(0\.5, 0, 'age'\)/);
    expect(res.figures).toHaveLength(1);
    expect(res.figures[0].png.slice(0, 4)).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
  });

  it('week 4: indexing, categories, groupby and a boxplot', async () => {
    const res = await py.run(await fixture('week4.py'), { freshFigures: true });
    expect(res.errored, text(res.output)).toBe(false);
    expect(text(res.output)).toContain("Index(['female', 'male'], dtype='object')");
    expect(res.figures).toHaveLength(1);
    expect(py.fileExists('/home/pyodide/projects/test/data_updated.csv')).toBe(true);
  });

  it('week 5: missing values, LinearRegression and a scatter plot', async () => {
    const res = await py.run(await fixture('week5.py'), { freshFigures: true });
    expect(res.errored, text(res.output)).toBe(false);
    expect(text(res.output)).toMatch(/intercept: [-\d.]+ slope: [-\d.e]+/);
    expect(text(res.output)).toMatch(/Pearson r: /);
    expect(res.figures).toHaveLength(1);
  });

  it('week 6: matrices, loops, conditions and functions', async () => {
    const res = await py.run(await fixture('week6.py'), { freshFigures: true });
    expect(res.errored, text(res.output)).toBe(false);
    const env = py.getEnvironment();
    expect(env.find((o) => o.name === 'count_above')?.isFunction).toBe(true);
    expect(env.find((o) => o.name === 'm')?.dims).toBe('15 × 2');
  });
});

describe('course book (weeks 7 and 8)', () => {
  it('week 7: seaborn panels, text, suptitle and savefig', async () => {
    const res = await py.run(await fixture('week7_book.py'), { freshFigures: true });
    expect(res.errored, text(res.output)).toBe(false);
    expect(res.output.filter((c) => c.kind === 'warning')).toEqual([]);
    expect(res.figures).toHaveLength(1);
    expect(py.fileExists('/home/pyodide/projects/test/my_figure.png')).toBe(true);
    expect(py.fileExists('/home/pyodide/projects/test/my_figure.pdf')).toBe(true);
    const seaborn = await py.run('import seaborn as sns\nsns.__version__');
    expect(text(seaborn.output)).toBe("'0.13.2'");
  });

  it('week 8: statsmodels OLS with a categorical predictor and regplot', async () => {
    const res = await py.run(await fixture('week8_book.py'), { freshFigures: true });
    expect(res.errored, text(res.output)).toBe(false);
    const out = text(res.output);
    expect(out).toContain('OLS Regression Results');
    expect(out).toContain('R-squared');
    expect(out).toContain('group[T.treatment]');
    expect(res.figures).toHaveLength(1);
  });
});

describe('figures', () => {
  it('updates an open figure line by line and closes it on plt.show()', async () => {
    await py.run('import matplotlib.pyplot as plt', { freshFigures: true });
    const a = await py.run('plt.scatter([1, 2, 3], [3, 1, 2])');
    expect(a.figures).toHaveLength(1);
    expect(a.figures[0].isNew).toBe(true);
    const b = await py.run('plt.title("Updated")');
    expect(b.figures).toHaveLength(1);
    expect(b.figures[0].key).toBe(a.figures[0].key);
    expect(b.figures[0].isNew).toBe(false);
    const c = await py.run('plt.show()');
    expect(c.figures).toHaveLength(0);
    const d = await py.run('plt.plot([1, 2])');
    expect(d.figures[0].key).not.toBe(a.figures[0].key);
    await py.run('plt.close("all")');
  });
});

describe('environment and data viewer', () => {
  it('summarises user objects and hides modules', async () => {
    await py.run('import numpy as np\nimport pandas as pd\nnums = [1, 2, 3]\nname = "Dana"\ndf = pd.DataFrame({"a": [3, 1, None], "g": pd.Categorical(["x", "y", "x"])})');
    const env = py.getEnvironment();
    const names = env.map((o) => o.name);
    expect(names).not.toContain('np');
    expect(names).not.toContain('pd');
    expect(env.find((o) => o.name === 'nums')).toMatchObject({ className: 'list', dims: '[3]', length: 3, preview: '[1, 2, 3]' });
    expect(env.find((o) => o.name === 'df')).toMatchObject({ isDataFrame: true, nrow: 3, ncol: 2, dims: '3 × 2' });
  });

  it('pages, sorts and filters data frames in pandas', () => {
    const meta = py.getDataFrameMeta('df');
    expect(meta.columns).toEqual([
      { name: 'a', className: 'float64', levels: undefined },
      { name: 'g', className: 'category', levels: ['x', 'y'] },
    ]);
    const page = py.getDataFramePage('df', { name: 'df', offset: 0, limit: 200, sortColumn: 'a' });
    expect(page.rowIndex).toEqual([1, 0, 2]);
    expect(page.cells[0]).toEqual(['1.0', '3.0', null]);
    const filtered = py.getDataFramePage('df', { name: 'df', offset: 0, limit: 200, filterText: 'y' });
    expect(filtered.filteredRows).toBe(1);
    expect(py.getColumnSummary('df', 'g')).toContain('count');
  });
});

describe('packages', () => {
  it('installs with %pip and reports packages that are already there', async () => {
    const res = await py.run('%pip install numpy');
    expect(res.errored).toBe(false);
    expect(text(res.output)).toMatch(/^numpy 2\.\d+\.\d+ is already installed\.$/);
  });

  it('reports packages that cannot be installed', async () => {
    const res = await py.run('%pip install rpad-no-such-package-xyz');
    expect(res.errored).toBe(true);
    expect(text(res.output, 'error')).toMatch(/could not install rpad-no-such-package-xyz: Can't fetch metadata/);
    expect(res.output.filter((c) => c.kind === 'stderr')).toEqual([]);
  });
});

describe('interrupt', () => {
  it('stops a running loop with KeyboardInterrupt and keeps the session', async () => {
    const { loadPyodide } = await import('pyodide');
    const path = await import('node:path');
    const sab = new SharedArrayBuffer(4);
    const buf = new Int32Array(sab);
    const { PyEngine } = await import('@/runtime/python/engine');
    const engine = new PyEngine({
      loadPyodide: loadPyodide as never,
      indexURL: path.join(process.cwd(), 'node_modules/pyodide') + '/',
      interruptBuffer: buf,
    });
    await engine.init();
    const timer = new Worker('const { workerData } = require("node:worker_threads"); setTimeout(() => { Atomics.store(new Int32Array(workerData), 0, 2); }, 500);', {
      eval: true,
      workerData: sab,
    });
    const res = await engine.run('n = 0\nwhile True:\n    n += 1');
    await timer.terminate();
    expect(res.interrupted).toBe(true);
    expect(text(res.output, 'error')).toBe('KeyboardInterrupt');
    const after = await engine.run('n > 0');
    expect(text(after.output)).toBe('True');
  });
});
