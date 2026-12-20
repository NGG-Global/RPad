// Copies the pinned Pyodide core (CPython compiled to WebAssembly) from
// node_modules into public/pyodide so the Python engine is self-hosted at the
// exact tested version. Scientific packages (numpy, pandas, matplotlib, ...)
// are fetched on demand from the matching, version-pinned Pyodide CDN folder
// and verified against the sha256 sums in pyodide-lock.json.
//
// seaborn is not part of the Pyodide distribution. Its pure-Python wheel is
// downloaded once from PyPI, checked against a pinned sha256 and served from
// public/pyodide/wheels. If the download fails the app falls back to PyPI at
// runtime (micropip), so a missing wheel never breaks the build.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = path.join(root, 'node_modules', 'pyodide');
const dest = path.join(root, 'public', 'pyodide');
const stamp = path.join(dest, 'VERSION');

export const SEABORN_WHEEL = {
  file: 'seaborn-0.13.2-py3-none-any.whl',
  url: 'https://files.pythonhosted.org/packages/83/11/00d3c3dfc25ad54e731d91449895a79e4bf2384dc3ac01809010ba88f6d5/seaborn-0.13.2-py3-none-any.whl',
  sha256: '636f8336facf092165e27924f223d3c62ca560b1f2bb5dff7ab7fad265361987',
};

if (!existsSync(src)) {
  console.error('pyodide is not installed. Run `npm install` first.');
  process.exit(1);
}
const pkg = JSON.parse(readFileSync(path.join(src, 'package.json'), 'utf8'));
const wheelPath = path.join(dest, 'wheels', SEABORN_WHEEL.file);
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const wheelOk = () => existsSync(wheelPath) && sha256(readFileSync(wheelPath)) === SEABORN_WHEEL.sha256;

if (existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === pkg.version && wheelOk()) {
  console.log(`public/pyodide already at pyodide ${pkg.version}`);
  process.exit(0);
}

if (!(existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === pkg.version)) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const entry of ['pyodide.mjs', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
    cpSync(path.join(src, entry), path.join(dest, entry));
  }
  writeFileSync(stamp, pkg.version + '\n');
  console.log(`Copied pyodide ${pkg.version} to public/pyodide`);
}

if (!wheelOk()) {
  try {
    const res = await fetch(SEABORN_WHEEL.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (sha256(buf) !== SEABORN_WHEEL.sha256) throw new Error('sha256 mismatch');
    mkdirSync(path.dirname(wheelPath), { recursive: true });
    writeFileSync(wheelPath, buf);
    console.log(`Downloaded ${SEABORN_WHEEL.file}`);
  } catch (e) {
    console.warn(`Could not fetch ${SEABORN_WHEEL.file} (${e.message}); seaborn will be installed from PyPI at runtime.`);
  }
}
