/**
 * UI hints for common Python errors in the course. They only explain the real
 * error Python reported and offer the command that fixes it; nothing is run
 * automatically.
 */

/** Conventional import aliases used throughout the course material. */
export const COURSE_IMPORTS: Record<string, string> = {
  np: 'import numpy as np',
  pd: 'import pandas as pd',
  plt: 'import matplotlib.pyplot as plt',
  sns: 'import seaborn as sns',
  smf: 'import statsmodels.formula.api as smf',
  LinearRegression: 'from sklearn.linear_model import LinearRegression',
};

export type PyHint =
  | { kind: 'import'; name: string; command: string }
  | { kind: 'module'; module: string; command: string }
  | { kind: 'colab' };

export function pythonErrorHint(errorText: string): PyHint | null {
  const mod = /ModuleNotFoundError: No module named '([A-Za-z0-9_.]+)'/.exec(errorText);
  if (mod) {
    const top = mod[1].split('.')[0];
    if (top === 'google') return { kind: 'colab' };
    const pkg = top.replace(/_/g, '-');
    return { kind: 'module', module: top, command: `%pip install ${pkg}` };
  }
  const name = /NameError: name '([A-Za-z_][A-Za-z0-9_]*)' is not defined/.exec(errorText);
  if (name && COURSE_IMPORTS[name[1]]) return { kind: 'import', name: name[1], command: COURSE_IMPORTS[name[1]] };
  return null;
}
