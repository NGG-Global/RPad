/**
 * Main-thread client of the Python worker. Its API mirrors WebRService so the
 * workspace can treat both engines the same way. Calls are serialised by the
 * workspace's execution queue, not here.
 */
import type { DataFrameMeta, DataFramePage, DataFrameQuery, PackageProgress, PyRuntimeInfo, REnvObject, VfsFile } from '@/types';
import { PYODIDE_PACKAGES_URL, SEABORN_WHEEL } from './version';
import type { PyRunOptions, PyRunResult, PyVersions } from './engine';
import type { PyWorkerInit } from './py-worker';

export interface PyInitProgress {
  phase: 'download' | 'start' | 'ready';
  loaded?: number;
  total?: number;
}

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

export class PythonService {
  private worker: Worker | null = null;
  private ready = false;
  private seq = 0;
  private pending = new Map<number, Pending>();
  private interruptView: Int32Array | null = null;
  info: PyRuntimeInfo = { pyodideVersion: '', pythonVersion: '', crossOriginIsolated: false, canInterrupt: false };
  onPackage?: (p: PackageProgress) => void;
  baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl ?? (typeof location !== 'undefined' ? `${location.origin}${import.meta.env.BASE_URL}pyodide/` : '');
  }

  get isReady(): boolean {
    return this.ready;
  }

  async init(onProgress?: (p: PyInitProgress) => void): Promise<PyRuntimeInfo> {
    if (this.ready) return this.info;
    const isolated = typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined';
    await this.prefetchWasm(onProgress);
    onProgress?.({ phase: 'start' });
    const worker = new Worker(new URL('./py-worker.ts', import.meta.url), { type: 'module', name: 'rpad-python' });
    worker.onmessage = (e: MessageEvent) => this.onMessage(e.data);
    worker.onerror = (e: ErrorEvent) => this.failAll(new Error(e.message || 'The Python engine stopped unexpectedly'));
    this.worker = worker;
    const sab = isolated ? new SharedArrayBuffer(4) : null;
    this.interruptView = sab ? new Int32Array(sab) : null;
    const cfg: PyWorkerInit = {
      indexURL: this.baseUrl,
      packageBaseUrl: PYODIDE_PACKAGES_URL,
      seabornWheelUrl: `${this.baseUrl}wheels/${SEABORN_WHEEL}`,
      interruptBuffer: sab,
    };
    try {
      const versions = (await this.call('init', cfg)) as PyVersions;
      this.info = { pyodideVersion: versions.pyodide, pythonVersion: versions.python, crossOriginIsolated: isolated, canInterrupt: !!sab };
      this.ready = true;
    } catch (e) {
      this.close();
      throw e;
    }
    onProgress?.({ phase: 'ready' });
    return this.info;
  }

  /** Download the WebAssembly binary with progress; the worker then reads it from the cache. */
  private async prefetchWasm(onProgress?: (p: PyInitProgress) => void) {
    if (typeof fetch === 'undefined' || !this.baseUrl.startsWith('http')) return;
    try {
      const res = await fetch(`${this.baseUrl}pyodide.asm.wasm`);
      if (!res.ok || !res.body) return;
      const total = Number(res.headers.get('content-length') ?? 0);
      const reader = res.body.getReader();
      let loaded = 0;
      onProgress?.({ phase: 'download', loaded, total });
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        loaded += value?.byteLength ?? 0;
        onProgress?.({ phase: 'download', loaded, total });
      }
    } catch {
      // Non-fatal: the worker fetches the binary itself.
    }
  }

  private onMessage(data: { id?: number; ok?: boolean; result?: unknown; error?: string; event?: string; progress?: PackageProgress }) {
    if (data.event === 'package' && data.progress) {
      this.onPackage?.(data.progress);
      return;
    }
    if (data.id === undefined) return;
    const p = this.pending.get(data.id);
    if (!p) return;
    this.pending.delete(data.id);
    if (data.ok) p.resolve(data.result);
    else p.reject(new Error(data.error ?? 'Python engine error'));
  }

  private failAll(err: Error) {
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
  }

  private call(method: string, ...args: unknown[]): Promise<unknown> {
    const worker = this.worker;
    if (!worker) return Promise.reject(new Error('The Python engine is not running'));
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, method, args });
    });
  }

  /** Raise KeyboardInterrupt in running code. False when the page is not cross-origin isolated. */
  interrupt(): boolean {
    if (!this.interruptView) return false;
    this.interruptView[0] = 2;
    return true;
  }

  /** Terminate the worker; init() starts a fresh session. */
  close(): void {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.failAll(new Error('The Python engine was restarted'));
  }

  run(code: string, opts: PyRunOptions = {}): Promise<PyRunResult> {
    return this.call('run', code, opts) as Promise<PyRunResult>;
  }

  pipInstall(names: string[]): Promise<string[]> {
    return this.call('pipInstall', names) as Promise<string[]>;
  }

  getEnvironment(): Promise<REnvObject[]> {
    return this.call('getEnvironment') as Promise<REnvObject[]>;
  }

  getDataFrameMeta(name: string): Promise<DataFrameMeta> {
    return this.call('getDataFrameMeta', name) as Promise<DataFrameMeta>;
  }

  getDataFramePage(name: string, q: DataFrameQuery): Promise<DataFramePage> {
    return this.call('getDataFramePage', name, q) as Promise<DataFramePage>;
  }

  getColumnSummary(name: string, column: string): Promise<string> {
    return this.call('getColumnSummary', name, column) as Promise<string>;
  }

  exportCsv(name: string, path: string): Promise<void> {
    return this.call('exportCsv', name, path) as Promise<void>;
  }

  listFiles(dir?: string): Promise<VfsFile[]> {
    return this.call('listFiles', dir) as Promise<VfsFile[]>;
  }

  getwd(): Promise<string> {
    return this.call('getwd') as Promise<string>;
  }

  setwd(dir: string): Promise<void> {
    return this.call('setwd', dir) as Promise<void>;
  }

  readFile(path: string): Promise<Uint8Array> {
    return this.call('readFile', path) as Promise<Uint8Array>;
  }

  writeFile(path: string, data: Uint8Array): Promise<void> {
    return this.call('writeFile', path, data) as Promise<void>;
  }

  deleteFile(path: string): Promise<void> {
    return this.call('deleteFile', path) as Promise<void>;
  }

  fileExists(path: string): Promise<boolean> {
    return this.call('fileExists', path) as Promise<boolean>;
  }

  completeExpressionLength(lines: string[]): Promise<number> {
    return this.call('completeStatementLength', lines) as Promise<number>;
  }
}
