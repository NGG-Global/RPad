/**
 * Pinned Python runtime constants. Kept free of other imports so the service
 * worker and the main bundle can use them without loading the engine itself.
 */

/** Pinned Pyodide release (must match node_modules/pyodide and public/pyodide). */
export const PYODIDE_VERSION = '0.29.5';
/** Version-pinned folder of the Pyodide distribution's packages (wheels are checked against pyodide-lock.json). */
export const PYODIDE_PACKAGES_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
export const PY_HOME = '/home/pyodide';
/** seaborn is not part of the Pyodide distribution; RPad self-hosts the pure-Python wheel from PyPI. */
export const SEABORN_VERSION = '0.13.2';
export const SEABORN_WHEEL = `seaborn-${SEABORN_VERSION}-py3-none-any.whl`;
