import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { pythonErrorHint } from '@/course/py-hints';
import { buildPyReadCsvCode, isPyName, toPyName } from '@/runtime/csv';
import { formatGeminiContext, formatTranscript, relevantObjects } from '@/gemini/format';
import { PYODIDE_VERSION, PYODIDE_PACKAGES_URL } from '@/runtime/python/version';
import { engineWorkdir } from '@/runtime/workspace';
import type { ExecutionRecord, Project, REnvObject } from '@/types';

const pyExec = (over: Partial<ExecutionRecord> = {}): ExecutionRecord => ({
  id: 'e1', projectId: 'p', source: 'script', code: 'df["age"].mean()', startedAt: 0, status: 'done',
  output: [{ kind: 'stdout', text: '27.4' }], plotIds: [], changedFiles: [], lang: 'python', ...over,
});

describe('pinned Python runtime', () => {
  it('matches the installed pyodide package', () => {
    const pkg = JSON.parse(readFileSync('node_modules/pyodide/package.json', 'utf8')) as { version: string };
    expect(pkg.version).toBe(PYODIDE_VERSION);
    expect(PYODIDE_PACKAGES_URL).toBe(`https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`);
  });
});

describe('Python error hints', () => {
  it('offers %pip install for a missing module', () => {
    expect(pythonErrorHint("ModuleNotFoundError: No module named 'pingouin'")).toEqual({ kind: 'module', module: 'pingouin', command: '%pip install pingouin' });
    expect(pythonErrorHint("ModuleNotFoundError: No module named 'some_pkg.sub'")).toEqual({ kind: 'module', module: 'some_pkg', command: '%pip install some-pkg' });
  });

  it('explains Colab-only modules', () => {
    expect(pythonErrorHint("ModuleNotFoundError: No module named 'google.colab'")).toEqual({ kind: 'colab' });
  });

  it('offers the course import for a known alias only', () => {
    expect(pythonErrorHint("NameError: name 'pd' is not defined")).toEqual({ kind: 'import', name: 'pd', command: 'import pandas as pd' });
    expect(pythonErrorHint("NameError: name 'smf' is not defined")?.command).toBe('import statsmodels.formula.api as smf');
    expect(pythonErrorHint("NameError: name 'x3' is not defined")).toBeNull();
    expect(pythonErrorHint('ValueError: bad value')).toBeNull();
  });
});

describe('pandas CSV import code', () => {
  it('builds valid variable names', () => {
    expect(toPyName('My Data-2024.csv')).toBe('my_data_2024');
    expect(toPyName('2024.csv')).toBe('df_2024');
    expect(toPyName('class.csv')).toBe('class_df');
    expect(isPyName('df')).toBe(true);
    expect(isPyName('2df')).toBe(false);
    expect(isPyName('import')).toBe(false);
  });

  it('only passes non-default arguments', () => {
    expect(buildPyReadCsvCode('df', 'data.csv', ',', true, 'utf-8')).toBe('import pandas as pd\ndf = pd.read_csv("data.csv")');
    expect(buildPyReadCsvCode('df', 'data.csv', '\t', false, 'windows-1255')).toBe('import pandas as pd\ndf = pd.read_csv("data.csv", sep="\\t", header=None, encoding="windows-1255")');
    expect(buildPyReadCsvCode('df', 'data.csv', ';', true, 'utf-8')).toBe('import pandas as pd\ndf = pd.read_csv("data.csv", sep=";")');
  });
});

describe('Gemini context for Python', () => {
  it('labels code and output as Python', () => {
    expect(formatGeminiContext(pyExec())).toBe('Python code executed:\n\ndf["age"].mean()\n\nActual Python output:\n\n27.4\n\nRequest:\nPlease evaluate my code based on these actual Python results.');
  });

  it('uses the Python prompt in transcripts', () => {
    expect(formatTranscript([pyExec({ code: 'x = 1\nx' , output: [{ kind: 'stdout', text: '1' }] })]).text).toBe('>>> x = 1\n>>> x\n1\n');
  });

  it('matches Python names before attribute access', () => {
    const env: REnvObject[] = [
      { name: 'df', className: 'pandas.DataFrame', typeName: 'DataFrame', dims: '6 × 3', preview: 'age, gender, iq', isDataFrame: true, isFunction: false },
      { name: 'other', className: 'builtins.int', typeName: 'int', dims: '', preview: '3', isDataFrame: false, isFunction: false },
    ];
    expect(relevantObjects('df.describe()', env, 'python').map((o) => o.name)).toEqual(['df']);
    expect(relevantObjects('df.describe()', env).map((o) => o.name)).toEqual([]);
  });
});

describe('working directories', () => {
  it('maps the R project directory to the Python home', () => {
    const project = { workdir: '/home/web_user/projects/p1' } as Project;
    expect(engineWorkdir(project, 'r')).toBe('/home/web_user/projects/p1');
    expect(engineWorkdir(project, 'python')).toBe('/home/pyodide/projects/p1');
  });
});
