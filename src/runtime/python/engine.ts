/**
 * The Python engine: one persistent CPython session (Pyodide, WebAssembly).
 * This class is environment-neutral: the browser runs it inside a module
 * worker (py-worker.ts) and the integration tests run it directly in Node.
 * Every value shown in RPad is produced by Python (see rpad_helpers.py);
 * nothing is emulated in JavaScript.
 */
import type { PyodideInterface } from 'pyodide';
import HELPERS_SOURCE from './rpad_helpers.py?raw';
import type { DataFrameMeta, DataFramePage, DataFrameQuery, OutputChunk, PackageProgress, REnvObject, VfsFile } from '@/types';

import { PYODIDE_VERSION, PYODIDE_PACKAGES_URL, PY_HOME, SEABORN_VERSION, SEABORN_WHEEL } from './version';

export { PYODIDE_VERSION, PYODIDE_PACKAGES_URL, PY_HOME, SEABORN_VERSION, SEABORN_WHEEL };

/** Code patterns that draw with matplotlib (pandas plotting imports it lazily). */
const PLOT_PATTERN = /\.plot\b|\.hist\s*\(|\.boxplot\s*\(|\bplt\.|\bsns\./;

export interface PyFigure {
  /** Stable key of the matplotlib figure while it stays open. */
  key: number;
  png: Uint8Array;
  width: number;
  height: number;
  /** False when an open figure changed (e.g. a title was added by the next line). */
  isNew: boolean;
}

export interface PyRunResult {
  output: OutputChunk[];
  errored: boolean;
  interrupted: boolean;
  figures: PyFigure[];
}

export interface PyRunOptions {
  /** Close open figures first (used by "Run all"). */
  freshFigures?: boolean;
}

export interface PyVersions {
  pyodide: string;
  python: string;
}

export interface PyEngineOptions {
  loadPyodide: (config: Record<string, unknown>) => Promise<PyodideInterface>;
  /** Folder that holds pyodide.asm.wasm, python_stdlib.zip and pyodide-lock.json. */
  indexURL: string;
  /** Pinned folder the distribution's packages are fetched from. */
  packageBaseUrl?: string;
  /** Node only: where downloaded packages are cached. */
  packageCacheDir?: string;
  /** Bytes of the self-hosted seaborn wheel, or null to install it from PyPI. */
  loadSeabornWheel?: () => Promise<Uint8Array | null>;
  interruptBuffer?: Int32Array;
  onPackage?: (p: PackageProgress) => void;
  /** Output written below the Python level (C extensions). */
  onRawOutput?: (kind: 'stdout' | 'stderr', text: string) => void;
}

type Proxy = { toJs: (o?: Record<string, unknown>) => unknown; destroy: () => void };

function isProxy(v: unknown): v is Proxy {
  return !!v && typeof v === 'object' && typeof (v as Proxy).toJs === 'function';
}

export class PyEngine {
  private py: PyodideInterface | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private h: any = null;
  private seabornReady = false;
  private rawOut: { kind: 'stdout' | 'stderr'; text: string }[] = [];
  versions: PyVersions = { pyodide: '', python: '' };

  constructor(private opts: PyEngineOptions) {}

  get ready(): boolean {
    return this.py !== null;
  }

  async init(): Promise<PyVersions> {
    if (this.py) return this.versions;
    const py = await this.opts.loadPyodide({
      indexURL: this.opts.indexURL,
      packageBaseUrl: this.opts.packageBaseUrl,
      packageCacheDir: this.opts.packageCacheDir,
      env: { HOME: PY_HOME, MPLBACKEND: 'Agg' },
      stdout: (s: string) => this.raw('stdout', s),
      stderr: (s: string) => this.raw('stderr', s),
    });
    if (this.opts.interruptBuffer) py.setInterruptBuffer(this.opts.interruptBuffer);
    py.FS.mkdirTree('/rpad');
    py.FS.writeFile('/rpad/_rpad.py', HELPERS_SOURCE);
    py.runPython('import sys\nsys.path.insert(0, "/rpad")\nimport _rpad\nsys.path.remove("/rpad")');
    this.h = py.pyimport('_rpad');
    this.h.CONFIG.set('installer', (names: unknown) => this.pipInstall(isProxy(names) ? (names.toJs() as string[]) : (names as string[])));
    this.py = py;
    this.versions = { pyodide: py.version, python: String(py.runPython('import sys; sys.version.split()[0]')) };
    return this.versions;
  }

  private raw(kind: 'stdout' | 'stderr', text: string) {
    this.rawOut.push({ kind, text });
    this.opts.onRawOutput?.(kind, text);
  }

  private get api(): PyodideInterface {
    if (!this.py) throw new Error('The Python engine is not initialised');
    return this.py;
  }

  /** Call a helper and convert its result to plain JS. */
  private call<T>(name: string, ...args: unknown[]): T {
    const res = this.h[name](...args);
    return this.convert<T>(res);
  }

  private convert<T>(res: unknown): T {
    if (!isProxy(res)) return res as T;
    try {
      return res.toJs({ dict_converter: Object.fromEntries, create_pyproxies: false }) as T;
    } finally {
      res.destroy();
    }
  }

  // ---------------------------------------------------------------- packages

  private progress(p: PackageProgress) {
    this.opts.onPackage?.(p);
  }

  private messageCallback = (msg: string) => {
    const m = /^(Loading|Loaded)\s+(.+)$/.exec(msg.trim());
    if (m) this.progress({ name: m[2], status: m[1] === 'Loading' ? 'downloading' : 'installed' });
  };

  private errorCallback = (msg: string) => {
    this.progress({ name: 'python', status: 'failed', detail: msg });
  };

  async loadPackages(names: string[]): Promise<void> {
    const missing = names.filter((n) => !(n in this.api.loadedPackages));
    if (!missing.length) return;
    await this.api.loadPackage(missing, { messageCallback: this.messageCallback, errorCallback: this.errorCallback });
  }

  private async ensureSeaborn(): Promise<string> {
    if (this.seabornReady) return '';
    this.progress({ name: 'seaborn', status: 'downloading' });
    await this.loadPackages(['numpy', 'pandas', 'matplotlib', 'micropip']);
    let spec = `seaborn==${SEABORN_VERSION}`;
    try {
      const wheel = await this.opts.loadSeabornWheel?.();
      if (wheel && wheel.length > 0) {
        this.api.FS.mkdirTree('/tmp/wheels');
        this.api.FS.writeFile(`/tmp/wheels/${SEABORN_WHEEL}`, wheel);
        spec = `emfs:/tmp/wheels/${SEABORN_WHEEL}`;
      }
    } catch {
      /* fall back to PyPI */
    }
    try {
      await this.micropipInstall(spec);
      this.seabornReady = true;
      this.progress({ name: 'seaborn', status: 'installed' });
      return '';
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      this.progress({ name: 'seaborn', status: 'failed', detail: msg });
      return msg;
    }
  }

  private async micropipInstall(spec: string): Promise<void> {
    await this.loadPackages(['micropip']);
    const err = String(await this.h.micropip_install(spec));
    if (err) throw new Error(err);
  }

  /**
   * Installer behind `%pip install`. Returns one line per package; lines that
   * start with "ERROR:" are raised as errors in Python.
   */
  async pipInstall(names: string[]): Promise<string[]> {
    const lines: string[] = [];
    for (const spec of names) {
      const base = spec.split(/[<>=!~[;\s]/)[0].toLowerCase().replace(/_/g, '-');
      const before = this.installedVersion(base);
      if (before) {
        lines.push(`${base} ${before} is already installed.`);
        continue;
      }
      this.progress({ name: base, status: 'downloading' });
      try {
        if (base === 'seaborn') {
          const err = await this.ensureSeaborn();
          if (err) throw new Error(err);
        } else {
          await this.micropipInstall(spec);
        }
        this.progress({ name: base, status: 'installed' });
        lines.push(`Installed ${base} ${this.installedVersion(base) ?? ''}`.trim());
      } catch (e) {
        const msg = ((e as Error).message || String(e)).split('\n').filter(Boolean).pop() || 'installation failed';
        this.progress({ name: base, status: 'unavailable', detail: msg });
        lines.push(`ERROR: could not install ${base}: ${msg}`);
      }
    }
    return lines;
  }

  private installedVersion(name: string): string | null {
    const v = this.call<string | undefined>('installed_version', name);
    return typeof v === 'string' ? v : null;
  }

  /** Load the distribution packages a piece of code needs before it runs. */
  async ensurePackagesFor(code: string): Promise<void> {
    const imports = this.call<string[]>('find_imports', code);
    const source = String(this.h.transform_magics(code));
    await this.api.loadPackagesFromImports(source, { messageCallback: this.messageCallback, errorCallback: this.errorCallback });
    if (imports.includes('seaborn')) await this.ensureSeaborn();
    if (PLOT_PATTERN.test(code) && 'pandas' in this.api.loadedPackages) await this.loadPackages(['matplotlib']);
  }

  // ---------------------------------------------------------------- running

  async run(code: string, opts: PyRunOptions = {}): Promise<PyRunResult> {
    await this.ensurePackagesFor(code);
    if (this.opts.interruptBuffer) this.opts.interruptBuffer[0] = 0;
    this.rawOut = [];
    const res = await this.h.run_cell(code, !!opts.freshFigures);
    const js = this.convert<{ output: OutputChunk[]; errored: boolean; interrupted: boolean; figures: PyFigure[] }>(res);
    const output = [...js.output];
    for (const r of this.rawOut) {
      const text = r.text.replace(/\n$/, '');
      if (text) output.push({ kind: r.kind, text });
    }
    this.rawOut = [];
    return { output, errored: !!js.errored, interrupted: !!js.interrupted, figures: js.figures ?? [] };
  }

  completeStatementLength(lines: string[]): number {
    return Number(this.call<number>('complete_statement_length', lines)) || 1;
  }

  // ---------------------------------------------------------------- environment & data

  getEnvironment(): REnvObject[] {
    return this.call<REnvObject[]>('env_summary').map((o) => ({
      ...o,
      nrow: o.nrow ?? undefined,
      ncol: o.ncol ?? undefined,
      length: o.length ?? undefined,
    }));
  }

  getDataFrameMeta(name: string): DataFrameMeta {
    const meta = this.call<DataFrameMeta>('df_meta', name);
    return { ...meta, columns: meta.columns.map((c) => ({ name: c.name, className: c.className, levels: c.levels ?? undefined })) };
  }

  getDataFramePage(name: string, q: DataFrameQuery): DataFramePage {
    const page = this.call<DataFramePage>('df_page', name, q.offset, q.limit, q.sortColumn ?? '', !!q.sortDesc, q.filterText ?? '');
    return { ...page, cells: page.cells.map((col) => col.map((v) => (v === undefined ? null : v))) };
  }

  getColumnSummary(name: string, column: string): string {
    return String(this.call<string>('column_summary', name, column));
  }

  exportCsv(name: string, path: string): void {
    this.h.export_csv(name, path);
  }

  // ---------------------------------------------------------------- files

  listFiles(dir?: string): VfsFile[] {
    return this.call<VfsFile[]>('list_files', dir ?? null);
  }

  getwd(): string {
    return String(this.call<string>('getwd'));
  }

  setwd(dir: string): void {
    this.h.setwd(dir);
  }

  readFile(path: string): Uint8Array {
    return this.api.FS.readFile(path) as Uint8Array;
  }

  writeFile(path: string, data: Uint8Array): void {
    this.api.FS.writeFile(path, data);
  }

  deleteFile(path: string): void {
    this.api.FS.unlink(path);
  }

  fileExists(path: string): boolean {
    try {
      return !!this.api.FS.analyzePath(path).exists;
    } catch {
      return false;
    }
  }

  isLoaded(pkg: string): boolean {
    return !!this.py && pkg in this.py.loadedPackages;
  }
}
