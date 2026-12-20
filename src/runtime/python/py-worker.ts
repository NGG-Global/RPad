/**
 * Module worker that hosts the Python engine (Pyodide) off the main thread.
 * Messages: { id, method, args } -> { id, ok, result | error }; package
 * progress is pushed as { event: 'package', progress }.
 */
import type { PyodideInterface } from 'pyodide';
import { PyEngine, PYODIDE_VERSION, type PyRunResult } from './engine';

interface Scope {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent) => void) | null;
}

export interface PyWorkerInit {
  indexURL: string;
  packageBaseUrl: string;
  seabornWheelUrl: string;
  interruptBuffer: SharedArrayBuffer | null;
}

const scope = self as unknown as Scope;
let engine: PyEngine | null = null;

function own(bytes: Uint8Array): Uint8Array {
  return bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes : bytes.slice();
}

async function init(cfg: PyWorkerInit) {
  const mod = (await import(/* @vite-ignore */ `${cfg.indexURL}pyodide.mjs`)) as {
    loadPyodide: (c: Record<string, unknown>) => Promise<PyodideInterface>;
    version: string;
  };
  if (mod.version !== PYODIDE_VERSION) throw new Error(`Unexpected Pyodide version ${mod.version} (expected ${PYODIDE_VERSION}).`);
  engine = new PyEngine({
    loadPyodide: mod.loadPyodide,
    indexURL: cfg.indexURL,
    packageBaseUrl: cfg.packageBaseUrl,
    interruptBuffer: cfg.interruptBuffer ? new Int32Array(cfg.interruptBuffer) : undefined,
    loadSeabornWheel: async () => {
      try {
        const res = await fetch(cfg.seabornWheelUrl);
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      } catch {
        return null;
      }
    },
    onPackage: (progress) => scope.postMessage({ event: 'package', progress }),
  });
  return engine.init();
}

async function dispatch(method: string, args: unknown[]): Promise<{ result: unknown; transfer: Transferable[] }> {
  if (method === 'init') return { result: await init(args[0] as PyWorkerInit), transfer: [] };
  if (!engine) throw new Error('The Python engine is not initialised');
  const e = engine;
  switch (method) {
    case 'run': {
      const res = (await e.run(args[0] as string, (args[1] ?? {}) as { freshFigures?: boolean })) as PyRunResult;
      res.figures = res.figures.map((f) => ({ ...f, png: own(f.png) }));
      return { result: res, transfer: res.figures.map((f) => f.png.buffer as ArrayBuffer) };
    }
    case 'readFile': {
      const bytes = own(e.readFile(args[0] as string));
      return { result: bytes, transfer: [bytes.buffer as ArrayBuffer] };
    }
    case 'writeFile':
      return { result: e.writeFile(args[0] as string, args[1] as Uint8Array), transfer: [] };
    case 'pipInstall':
      return { result: await e.pipInstall(args[0] as string[]), transfer: [] };
    case 'getEnvironment':
      return { result: e.getEnvironment(), transfer: [] };
    case 'getDataFrameMeta':
      return { result: e.getDataFrameMeta(args[0] as string), transfer: [] };
    case 'getDataFramePage':
      return { result: e.getDataFramePage(args[0] as string, args[1] as never), transfer: [] };
    case 'getColumnSummary':
      return { result: e.getColumnSummary(args[0] as string, args[1] as string), transfer: [] };
    case 'exportCsv':
      return { result: e.exportCsv(args[0] as string, args[1] as string), transfer: [] };
    case 'listFiles':
      return { result: e.listFiles(args[0] as string | undefined), transfer: [] };
    case 'getwd':
      return { result: e.getwd(), transfer: [] };
    case 'setwd':
      return { result: e.setwd(args[0] as string), transfer: [] };
    case 'deleteFile':
      return { result: e.deleteFile(args[0] as string), transfer: [] };
    case 'fileExists':
      return { result: e.fileExists(args[0] as string), transfer: [] };
    case 'completeStatementLength':
      return { result: e.completeStatementLength(args[0] as string[]), transfer: [] };
    default:
      throw new Error(`Unknown method ${method}`);
  }
}

scope.onmessage = async (ev: MessageEvent) => {
  const { id, method, args } = ev.data as { id: number; method: string; args: unknown[] };
  try {
    const { result, transfer } = await dispatch(method, args ?? []);
    scope.postMessage({ id, ok: true, result }, transfer);
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
