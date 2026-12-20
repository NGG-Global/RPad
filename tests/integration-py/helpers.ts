import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { PyEngine, SEABORN_WHEEL } from '@/runtime/python/engine';

/**
 * Start a real Pyodide session in Node with the pinned distribution from
 * node_modules. Packages are downloaded once from the pinned Pyodide CDN folder
 * into node_modules/.cache and reused by later runs.
 */
export async function startPython(): Promise<PyEngine> {
  const root = process.cwd();
  const { loadPyodide } = await import('pyodide');
  const engine = new PyEngine({
    loadPyodide: loadPyodide as never,
    indexURL: path.join(root, 'node_modules/pyodide') + '/',
    packageCacheDir: path.join(root, 'node_modules/.cache/pyodide-packages') + '/',
    loadSeabornWheel: async () => {
      try {
        return new Uint8Array(await readFile(path.join(root, 'public/pyodide/wheels', SEABORN_WHEEL)));
      } catch {
        return null;
      }
    },
  });
  await engine.init();
  return engine;
}

export async function fixture(name: string): Promise<string> {
  return readFile(path.join(process.cwd(), 'tests/fixtures/py', name), 'utf8');
}

export function text(chunks: { kind: string; text: string }[], kind?: string): string {
  return chunks
    .filter((c) => !kind || c.kind === kind)
    .map((c) => c.text)
    .join('\n');
}
