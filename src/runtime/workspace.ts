/**
 * Workspace controller: the single place that coordinates the engines (R via
 * WebR, Python via Pyodide), their execution queues, persistence and the UI
 * store. React components call methods here; they never talk to an engine
 * directly. Each engine has its own strict FIFO queue; project files are kept
 * in IndexedDB and copied into whichever engine needs them.
 */
import { WebRService, type DfRef, type InitProgress } from './webr-service';
import { PythonService, type PyInitProgress } from './python/python-service';
import { ExecutionQueue } from './execution-queue';
import { detectPackages } from './packages';
import { coalesce, truncateOutput } from './output';
import { imageBitmapToPng, IMAGE_EXTENSIONS, mimeForFile } from './plots';
import { repo, newId, LIMITS } from '@/persistence/db';
import { useAppStore, langOf, type AppState } from '@/store/app-store';
import { translate } from '@/i18n';
import { courseTemplate, pythonTemplate } from '@/course/template';
import type {
  CodeLang,
  DataFrameMeta,
  DataFramePage,
  DataFrameQuery,
  ExecutionRecord,
  ExecutionSource,
  PackageProgress,
  PlotRecord,
  Project,
  REnvObject,
  RuntimeStatus,
  Script,
  VfsFile,
  StoredFile,
  WorkspaceSnapshot,
  ProjectExport,
} from '@/types';
import { blobToBase64, base64ToBytes } from '@/utils/download';

const PROJECTS_ROOT = '/home/web_user/projects';
const SNAPSHOT_FILE = '.rpad_snapshot.RData';

function slugify(name: string, id: string): string {
  const s = name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase();
  return s.length >= 2 ? s.slice(0, 40) : `project_${id.slice(-8)}`;
}

function t(key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) {
  return translate(useAppStore.getState().lang, key, vars);
}

/** Working directory of a project inside an engine's own virtual filesystem. */
export function engineWorkdir(project: Pick<Project, 'workdir'>, lang: CodeLang): string {
  return lang === 'python' ? project.workdir.replace(/^\/home\/web_user\//, '/home/pyodide/') : project.workdir;
}

export interface RunOptions {
  /** "Run all": Python closes open figures first so the run starts from a clean state. */
  runAll?: boolean;
}

/** Per-engine state; the store's runtime fields mirror the engine of the active language. */
interface EngineState {
  status: RuntimeStatus;
  progress: InitProgress | PyInitProgress | null;
  error: string | null;
  packageProgress: PackageProgress | null;
  runningExecutionId: string | null;
  queueLength: number;
  env: REnvObject[];
  files: VfsFile[];
  history: string[];
}

const MIRROR: Record<keyof EngineState, keyof AppState> = {
  status: 'runtimeStatus',
  progress: 'runtimeProgress',
  error: 'runtimeError',
  packageProgress: 'packageProgress',
  runningExecutionId: 'runningExecutionId',
  queueLength: 'queueLength',
  env: 'env',
  files: 'files',
  history: 'consoleHistory',
};

/** File and data operations both engines provide. */
interface EngineFiles {
  readonly isReady: boolean;
  setwd(dir: string): Promise<void>;
  listFiles(): Promise<VfsFile[]>;
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, data: Uint8Array): Promise<void>;
  deleteFile(path: string): Promise<void>;
  fileExists(path: string): Promise<boolean>;
  getEnvironment(): Promise<REnvObject[]>;
  getDataFrameMeta(ref: DfRef): Promise<DataFrameMeta>;
  getDataFramePage(ref: DfRef, q: DataFrameQuery): Promise<DataFramePage>;
  getColumnSummary(ref: DfRef, col: string): Promise<string>;
  completeExpressionLength(lines: string[]): Promise<number>;
}

function newEngineState(): EngineState {
  return { status: 'idle', progress: null, error: null, packageProgress: null, runningExecutionId: null, queueLength: 0, env: [], files: [], history: [] };
}

export class Workspace {
  readonly r: WebRService;
  readonly py: PythonService;
  readonly queues: Record<CodeLang, ExecutionQueue> = { r: new ExecutionQueue(), python: new ExecutionQueue() };
  private initPromises: Record<CodeLang, Promise<void> | null> = { r: null, python: null };
  private saveTimers = new Map<string, number>();
  /** Last known listing of each engine's working directory (detects files written by code). */
  private fileSnapshot: Record<CodeLang, Map<string, { size: number; mtime: number }>> = { r: new Map(), python: new Map() };
  /** Stored-file mtime each engine last received or produced, keyed `${projectId}:${name}`. */
  private synced: Record<CodeLang, Map<string, number>> = { r: new Map(), python: new Map() };
  private engines: Record<CodeLang, EngineState> = { r: newEngineState(), python: newEngineState() };
  /** Open matplotlib figure key -> plot id, so later lines update the same plot. */
  private figurePlots = new Map<number, string>();
  private readonly files: Record<CodeLang, EngineFiles>;

  constructor(baseUrl?: string) {
    this.r = new WebRService(baseUrl);
    this.py = new PythonService();
    this.py.onPackage = (p) => this.setEngine('python', { packageProgress: p });
    for (const lang of ['r', 'python'] as const) {
      const q = this.queues[lang];
      q.subscribe(() => this.setEngine(lang, { queueLength: q.pending + (q.current ? 1 : 0) }));
    }
    const py = this.py;
    this.files = {
      r: this.r,
      python: {
        get isReady() {
          return py.isReady;
        },
        setwd: (d) => py.setwd(d),
        listFiles: () => py.listFiles(),
        readFile: (p) => py.readFile(p),
        writeFile: (p, d) => py.writeFile(p, d),
        deleteFile: (p) => py.deleteFile(p),
        fileExists: (p) => py.fileExists(p),
        getEnvironment: () => py.getEnvironment(),
        getDataFrameMeta: (ref) => py.getDataFrameMeta(ref.name),
        getDataFramePage: (ref, q) => py.getDataFramePage(ref.name, q),
        getColumnSummary: (ref, col) => py.getColumnSummary(ref.name, col),
        completeExpressionLength: (lines) => py.completeExpressionLength(lines),
      },
    };
  }

  /** Language of the editor, console and panels. */
  get lang(): CodeLang {
    return useAppStore.getState().codeLang;
  }

  /** Queue of the active language's engine. */
  get queue(): ExecutionQueue {
    return this.queues[this.lang];
  }

  engineReady(lang: CodeLang = this.lang): boolean {
    return this.files[lang].isReady;
  }

  private setEngine(lang: CodeLang, patch: Partial<EngineState>) {
    Object.assign(this.engines[lang], patch);
    const s = useAppStore.getState();
    const next: Partial<AppState> = {};
    if (patch.status !== undefined) next.engineStatus = { ...s.engineStatus, [lang]: patch.status };
    if (s.codeLang === lang) {
      for (const key of Object.keys(patch) as (keyof EngineState)[]) (next as Record<string, unknown>)[MIRROR[key]] = patch[key];
    }
    if (Object.keys(next).length) useAppStore.setState(next);
  }

  private mirrorOf(lang: CodeLang): Partial<AppState> {
    const e = this.engines[lang];
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(MIRROR) as (keyof EngineState)[]) out[MIRROR[key]] = e[key];
    return out as Partial<AppState>;
  }

  // ---------- boot ----------

  async boot(): Promise<void> {
    const s = useAppStore.getState();
    const [lang, theme, fontSize, symbolBar, showReference, firstRunDone, lastProjectId, layout, codeLang, pyFirstRunDone] = await Promise.all([
      repo.getSetting('lang', s.lang),
      repo.getSetting('theme', s.theme),
      repo.getSetting('fontSize', s.fontSize),
      repo.getSetting('symbolBar', s.symbolBar),
      repo.getSetting('showReference', s.showReference),
      repo.getSetting('firstRunDone', false),
      repo.getSetting<string | null>('lastProjectId', null),
      repo.getSetting('layout', s.layout),
      repo.getSetting<CodeLang>('codeLang', 'r'),
      repo.getSetting('pyFirstRunDone', false),
    ]);
    useAppStore.setState({ lang, theme, fontSize, symbolBar, showReference, firstRunDone, layout, codeLang, pyFirstRunDone, ...this.mirrorOf(codeLang) });
    let projects = await repo.listProjects();
    if (projects.length === 0) {
      const p = await this.createProject(t('defaultProjectName'), { template: true, select: false });
      projects = [p];
    }
    useAppStore.setState({ projects });
    const target = projects.find((p) => p.id === lastProjectId) ?? projects[0];
    await this.openProject(target.id);
    // Only the active language's engine starts at launch; the other one starts
    // when the user switches to it.
    if (codeLang === 'python' ? pyFirstRunDone : firstRunDone) void this.startRuntime(codeLang);
  }

  /** Switch the workspace between R and Python. */
  async setCodeLang(lang: CodeLang): Promise<void> {
    const s = useAppStore.getState();
    if (s.codeLang === lang) return;
    await this.flushScriptSaves();
    const lastPlot = s.plots.filter((p) => langOf(p) === lang).at(-1);
    useAppStore.setState({ codeLang: lang, dataViewer: null, selectedExecutionIds: [], activePlotId: lastPlot?.id ?? null, ...this.mirrorOf(lang) });
    await repo.setSetting('codeLang', lang);
    await this.ensureActiveScript(lang);
    const project = useAppStore.getState().project;
    if (this.engineReady(lang)) {
      if (project) await this.attachProjectToRuntime(project, lang, false);
    } else if (lang === 'python' ? s.pyFirstRunDone : s.firstRunDone) {
      void this.startRuntime(lang);
    }
  }

  async setSetting<K extends 'lang' | 'theme' | 'fontSize' | 'symbolBar' | 'showReference' | 'layout'>(key: K, value: ReturnType<typeof useAppStore.getState>[K]) {
    useAppStore.setState({ [key]: value } as never);
    await repo.setSetting(key, value);
  }

  async startRuntime(lang: CodeLang = this.lang): Promise<void> {
    if (this.initPromises[lang]) return this.initPromises[lang]!;
    const promise = (async () => {
      this.setEngine(lang, { status: 'loading', error: null, progress: null });
      try {
        await waitForServiceWorker(4000);
        if (lang === 'r') {
          const info = await this.r.init((p: InitProgress) => this.setEngine('r', { progress: p }));
          void warmRuntimeCache(this.r.baseUrl);
          useAppStore.setState({ runtimeInfo: info, firstRunDone: true });
          await repo.setSetting('firstRunDone', true);
        } else {
          const info = await this.py.init((p: PyInitProgress) => this.setEngine('python', { progress: p }));
          useAppStore.setState({ pyRuntimeInfo: info, pyFirstRunDone: true });
          await repo.setSetting('pyFirstRunDone', true);
        }
        this.setEngine(lang, { status: 'ready' });
        const project = useAppStore.getState().project;
        if (project) await this.attachProjectToRuntime(project, lang, true);
      } catch (e) {
        this.setEngine(lang, { status: 'error', error: (e as Error).message ?? String(e) });
        this.initPromises[lang] = null;
      }
    })();
    this.initPromises[lang] = promise;
    return promise;
  }

  async restartRuntime(lang: CodeLang = this.lang): Promise<void> {
    this.queues[lang].cancelAllPending();
    if (lang === 'r') {
      this.r.close();
      useAppStore.setState({ runtimeInfo: null });
    } else {
      this.py.close();
      this.figurePlots.clear();
      useAppStore.setState({ pyRuntimeInfo: null });
    }
    this.initPromises[lang] = null;
    this.fileSnapshot[lang].clear();
    this.synced[lang].clear();
    this.setEngine(lang, { env: [], files: [], status: 'idle', runningExecutionId: null, packageProgress: null });
    await this.startRuntime(lang);
  }

  /**
   * Stop the running code of the active language. R and Python both interrupt
   * through a SharedArrayBuffer; without cross-origin isolation Python can only
   * be stopped by restarting its engine, which the user confirms first.
   */
  async interrupt(lang: CodeLang = this.lang): Promise<void> {
    if (lang === 'r') {
      this.r.interrupt();
      return;
    }
    if (this.py.interrupt()) return;
    if (!this.engines.python.runningExecutionId) return;
    const ok = await useAppStore.getState().askConfirm({ title: t('pyStopTitle'), body: t('pyStopBody'), confirmLabel: t('restartPython'), danger: true });
    if (ok) await this.restartRuntime('python');
  }

  get ready(): boolean {
    return this.engineReady() && useAppStore.getState().runtimeStatus !== 'loading';
  }

  // ---------- projects ----------

  async createProject(name: string, opts: { template?: boolean; select?: boolean } = {}): Promise<Project> {
    const id = newId('p');
    const now = Date.now();
    const project: Project = { id, name: name.trim() || t('untitledProject'), workdir: `${PROJECTS_ROOT}/${slugify(name, id)}`, createdAt: now, updatedAt: now };
    await repo.putProject(project);
    const lang = this.lang;
    const script: Script = {
      id: newId('s'),
      projectId: id,
      name: t(lang === 'python' ? 'defaultPyScriptName' : 'defaultScriptName'),
      content: opts.template ? (lang === 'python' ? pythonTemplate() : courseTemplate({ week: 1 })) : '',
      createdAt: now,
      updatedAt: now,
      order: 0,
      lang,
    };
    await repo.putScript(script);
    if (lang === 'python') project.activePyScriptId = script.id;
    else project.activeScriptId = script.id;
    await repo.putProject(project);
    useAppStore.setState((s) => ({ projects: [project, ...s.projects] }));
    if (opts.select !== false) await this.openProject(id);
    return project;
  }

  async openProject(id: string): Promise<void> {
    const project = await repo.getProject(id);
    if (!project) return;
    await this.flushScriptSaves();
    const [scripts, executions, storedPlots, snapshots] = await Promise.all([
      repo.listScripts(id),
      repo.listExecutions(id),
      repo.listPlots(id),
      repo.listSnapshots(id),
    ]);
    for (const p of useAppStore.getState().plots) if (p.url) URL.revokeObjectURL(p.url);
    const plots: PlotRecord[] = storedPlots.map((p) => ({ ...p, url: URL.createObjectURL(p.blob) }));
    const lang = this.lang;
    this.figurePlots.clear();
    for (const l of ['r', 'python'] as const) this.setEngine(l, { env: [], files: [] });
    useAppStore.setState({
      project,
      scripts,
      activeScriptId: null,
      executions,
      plots,
      snapshots,
      activePlotId: plots.filter((p) => langOf(p) === lang).at(-1)?.id ?? null,
      workdir: engineWorkdir(project, lang),
      dataViewer: null,
      selectedExecutionIds: [],
      pendingSnapshotRestore: null,
      scriptDirty: {},
    });
    await this.ensureActiveScript(lang);
    await repo.setSetting('lastProjectId', id);
    for (const l of ['r', 'python'] as const) if (this.engineReady(l)) await this.attachProjectToRuntime(project, l, true);
  }

  /** Make sure the active language has an open script (a new project or a first switch to Python has none). */
  private async ensureActiveScript(lang: CodeLang): Promise<void> {
    const s = useAppStore.getState();
    if (!s.project) return;
    const own = s.scripts.filter((sc) => langOf(sc) === lang);
    const wanted = lang === 'python' ? s.project.activePyScriptId : s.project.activeScriptId;
    const target = own.find((sc) => sc.id === wanted) ?? own[0];
    if (target) {
      useAppStore.setState({ activeScriptId: target.id, workdir: engineWorkdir(s.project, lang) });
      if (target.id !== wanted) await this.setActiveScript(target.id);
      return;
    }
    useAppStore.setState({ workdir: engineWorkdir(s.project, lang) });
    await this.createScript(t(lang === 'python' ? 'defaultPyScriptName' : 'defaultScriptName'), lang === 'python' ? pythonTemplate() : courseTemplate({ week: 1 }), lang);
  }

  /**
   * Point an engine's working directory at the project and copy the project's
   * stored files into it (files are shared by R and Python through IndexedDB).
   */
  private attachProjectToRuntime(project: Project, lang: CodeLang, announce: boolean): Promise<void> {
    return this.queues[lang].enqueue('attach-project', async () => {
      const eng = this.files[lang];
      await eng.setwd(engineWorkdir(project, lang));
      const restored = await this.pushStoredFiles(project, lang);
      const files = await this.refreshFiles(lang);
      this.fileSnapshot[lang] = new Map(files.map((f) => [f.name, { size: f.size, mtime: f.mtime }]));
      await this.refreshEnvironment(lang);
      if (lang === 'r') {
        const snapshots = useAppStore.getState().snapshots;
        if (this.engines.r.env.length === 0 && snapshots.length > 0) useAppStore.setState({ pendingSnapshotRestore: snapshots[0] });
      }
      if (announce && restored > 0) useAppStore.getState().toast('info', t('sessionRestoredFiles', { n: restored }));
    });
  }

  /** Write stored files the engine does not have yet (or has in an older version); remove files deleted elsewhere. */
  private async pushStoredFiles(project: Project, lang: CodeLang): Promise<number> {
    const eng = this.files[lang];
    const dir = engineWorkdir(project, lang);
    const synced = this.synced[lang];
    const stored = await repo.listFiles(project.id);
    const names = new Set(stored.map((f) => f.name));
    let written = 0;
    for (const f of stored) {
      const key = `${project.id}:${f.name}`;
      const path = `${dir}/${f.name}`;
      if (synced.get(key) === f.mtime && (await eng.fileExists(path))) continue;
      await eng.writeFile(path, new Uint8Array(await f.blob.arrayBuffer()));
      synced.set(key, f.mtime);
      written++;
    }
    for (const key of [...synced.keys()]) {
      if (!key.startsWith(`${project.id}:`)) continue;
      const name = key.slice(project.id.length + 1);
      if (names.has(name)) continue;
      synced.delete(key);
      const path = `${dir}/${name}`;
      if (await eng.fileExists(path)) await eng.deleteFile(path);
    }
    return written;
  }

  async renameProject(id: string, name: string): Promise<void> {
    const p = await repo.getProject(id);
    if (!p) return;
    p.name = name.trim() || p.name;
    p.updatedAt = Date.now();
    await repo.putProject(p);
    useAppStore.setState((s) => ({ projects: s.projects.map((x) => (x.id === id ? p : x)), project: s.project?.id === id ? p : s.project }));
  }

  async deleteProject(id: string): Promise<void> {
    await repo.deleteProject(id);
    const remaining = (await repo.listProjects()).filter((p) => p.id !== id);
    useAppStore.setState({ projects: remaining });
    if (useAppStore.getState().project?.id === id) {
      if (remaining.length === 0) await this.createProject(t('defaultProjectName'), { template: true });
      else await this.openProject(remaining[0].id);
    }
  }

  async exportProject(): Promise<Blob> {
    await this.flushScriptSaves();
    const s = useAppStore.getState();
    if (!s.project) throw new Error('no project');
    const files = await repo.listFiles(s.project.id);
    const snap = s.snapshots[0];
    const data: ProjectExport = {
      version: 1,
      exportedAt: Date.now(),
      project: s.project,
      scripts: await repo.listScripts(s.project.id),
      files: await Promise.all(files.map(async (f) => ({ name: f.name, mtime: f.mtime, base64: await blobToBase64(f.blob) }))),
      snapshot: snap ? { createdAt: snap.createdAt, objectNames: snap.objectNames, base64: await blobToBase64(snap.blob) } : undefined,
    };
    return new Blob([JSON.stringify(data)], { type: 'application/json' });
  }

  async importProject(file: File): Promise<void> {
    const data = JSON.parse(await file.text()) as ProjectExport;
    if (data.version !== 1 || !data.project) throw new Error('invalid project file');
    const id = newId('p');
    const now = Date.now();
    const project: Project = { ...data.project, id, workdir: `${PROJECTS_ROOT}/${slugify(data.project.name, id)}`, createdAt: now, updatedAt: now };
    const scripts = data.scripts.map((sc, i) => ({ ...sc, id: newId('s'), projectId: id, order: i }));
    project.activeScriptId = scripts[0]?.id;
    await repo.putProject(project);
    for (const sc of scripts) await repo.putScript(sc);
    for (const f of data.files) {
      const bytes = base64ToBytes(f.base64);
      await repo.putFile({ key: `${id}:${f.name}`, projectId: id, name: f.name, blob: new Blob([bytes]), size: bytes.length, mtime: f.mtime });
    }
    if (data.snapshot) {
      const bytes = base64ToBytes(data.snapshot.base64);
      await repo.putSnapshot({ id: newId('snap'), projectId: id, createdAt: data.snapshot.createdAt, blob: new Blob([bytes]), size: bytes.length, objectNames: data.snapshot.objectNames });
    }
    useAppStore.setState((s) => ({ projects: [project, ...s.projects] }));
    await this.openProject(id);
  }

  // ---------- scripts ----------

  async createScript(name?: string, content = '', lang: CodeLang = this.lang): Promise<Script> {
    const s = useAppStore.getState();
    if (!s.project) throw new Error('no project');
    const now = Date.now();
    const n = s.scripts.filter((sc) => langOf(sc) === lang).length + 1;
    const script: Script = { id: newId('s'), projectId: s.project.id, name: name?.trim() || `script${n}`, content, createdAt: now, updatedAt: now, order: s.scripts.length + 1, lang };
    await repo.putScript(script);
    useAppStore.setState({ scripts: [...s.scripts, script], activeScriptId: script.id });
    await this.setActiveScript(script.id);
    return script;
  }

  async setActiveScript(id: string): Promise<void> {
    const s = useAppStore.getState();
    if (!s.project) return;
    useAppStore.setState({ activeScriptId: id });
    const script = s.scripts.find((sc) => sc.id === id);
    const p = script && langOf(script) === 'python' ? { ...s.project, activePyScriptId: id } : { ...s.project, activeScriptId: id };
    await repo.putProject(p);
    useAppStore.setState({ project: p });
  }

  /** Debounced autosave of script text. */
  updateScriptContent(id: string, content: string): void {
    useAppStore.setState((s) => ({
      scripts: s.scripts.map((sc) => (sc.id === id ? { ...sc, content } : sc)),
      scriptDirty: { ...s.scriptDirty, [id]: true },
    }));
    const existing = this.saveTimers.get(id);
    if (existing) clearTimeout(existing);
    this.saveTimers.set(id, window.setTimeout(() => void this.saveScript(id), 600));
  }

  async saveScript(id: string): Promise<void> {
    const timer = this.saveTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.saveTimers.delete(id);
    }
    const sc = useAppStore.getState().scripts.find((x) => x.id === id);
    if (!sc) return;
    await repo.putScript({ ...sc, updatedAt: Date.now() });
    useAppStore.setState((s) => ({ scriptDirty: { ...s.scriptDirty, [id]: false } }));
  }

  async flushScriptSaves(): Promise<void> {
    for (const id of [...this.saveTimers.keys()]) await this.saveScript(id);
  }

  async renameScript(id: string, name: string): Promise<void> {
    const sc = useAppStore.getState().scripts.find((x) => x.id === id);
    if (!sc) return;
    const renamed = { ...sc, name: name.trim() || sc.name, updatedAt: Date.now() };
    await repo.putScript(renamed);
    useAppStore.setState((s) => ({ scripts: s.scripts.map((x) => (x.id === id ? renamed : x)) }));
  }

  async deleteScript(id: string): Promise<void> {
    await repo.deleteScript(id);
    const s = useAppStore.getState();
    const deleted = s.scripts.find((x) => x.id === id);
    const lang = deleted ? langOf(deleted) : this.lang;
    const scripts = s.scripts.filter((x) => x.id !== id);
    useAppStore.setState({ scripts });
    const own = scripts.filter((x) => langOf(x) === lang);
    if (own.length === 0) await this.createScript(undefined, '', lang);
    else if (s.activeScriptId === id) await this.setActiveScript(own[0].id);
  }

  // ---------- execution ----------

  /** Queue user code for the active language's engine. Returns the execution id immediately. */
  runCode(code: string, source: ExecutionSource = 'script', opts: RunOptions = {}): string {
    const s = useAppStore.getState();
    const lang = this.lang;
    const projectId = s.project?.id ?? '';
    const exec: ExecutionRecord = { id: newId('e'), projectId, source, code, startedAt: Date.now(), status: 'queued', output: [], plotIds: [], changedFiles: [], lang };
    useAppStore.setState({ executions: [...s.executions, exec] });
    if (source === 'console' && code.trim()) {
      const history = this.engines[lang].history;
      this.setEngine(lang, { history: [...history.filter((h) => h !== code).slice(-199), code] });
    }
    const task = this.queues[lang].enqueue(`run:${exec.id}`, () => (lang === 'python' ? this.executePython(exec, opts) : this.executeNow(exec)));
    task.catch((e: Error) => {
      if (e.message === 'cancelled') {
        useAppStore.getState().updateExecution(exec.id, { status: 'cancelled', finishedAt: Date.now() });
      }
    });
    return exec.id;
  }

  private async executeNow(exec: ExecutionRecord): Promise<void> {
    const store = useAppStore.getState();
    if (!this.r.isReady) {
      await this.startRuntime('r');
      if (!this.r.isReady) {
        store.updateExecution(exec.id, { status: 'error', finishedAt: Date.now(), output: [{ kind: 'error', text: 'R runtime is not available.' }] });
        return;
      }
    }
    this.setEngine('r', { runningExecutionId: exec.id, status: 'busy' });
    store.updateExecution(exec.id, { status: 'running', startedAt: Date.now() });
    try {
      // 1. Make sure referenced packages are installed, with visible progress.
      const pkgs = detectPackages(exec.code);
      for (const pkg of pkgs) {
        const ok = await this.ensurePackage(pkg);
        if (!ok.ok) {
          store.updateExecution(exec.id, (e) => ({ output: [...e.output, { kind: 'error', text: ok.message }] }));
        }
      }
      this.setEngine('r', { status: 'busy' });

      // 2. Run the code in the persistent session.
      const result = await this.r.run(exec.code);
      const { chunks, truncated } = truncateOutput(coalesce(result.output));

      // 3. Collect plots captured by the canvas device.
      const plotIds: string[] = [];
      for (const page of result.images) {
        const img = page.bitmap;
        try {
          const blob = await imageBitmapToPng(img);
          const last = useAppStore.getState().plots.filter((p) => langOf(p) === 'r').at(-1);
          if (!page.isNew && last && last.source === 'canvas') {
            await this.updatePlot(last.id, blob, exec.code);
            if (!plotIds.includes(last.id)) plotIds.push(last.id);
          } else {
            const plot = await this.addPlot({ executionId: exec.id, blob, width: img.width, height: img.height, code: exec.code, source: 'canvas', lang: 'r' });
            plotIds.push(plot.id);
          }
        } catch (e) {
          console.warn('plot conversion failed', e);
        } finally {
          img.close?.();
        }
      }

      // 4. Detect files written to the working directory (write.csv, ggsave, save...).
      const changedFiles = await this.syncChangedFiles('r');
      plotIds.push(...(await this.plotsFromImageFiles(exec, changedFiles)));

      store.updateExecution(exec.id, {
        status: result.errored ? 'error' : 'done',
        finishedAt: Date.now(),
        output: chunks,
        plotIds,
        changedFiles,
        truncated,
      });

      // 5. Refresh the environment panel and handle View() requests.
      await this.refreshEnvironment('r');
      if (this.lang === 'r') {
        for (const v of result.views) {
          const [kind, ...rest] = v.split(':');
          const name = rest.join(':');
          useAppStore.setState({ dataViewer: { kind: kind === 'view' ? 'view' : 'global', name } });
        }
        if (plotIds.length > 0) useAppStore.setState({ activePlotId: plotIds[plotIds.length - 1] });
      }
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      store.updateExecution(exec.id, (ex) => ({ status: 'error', finishedAt: Date.now(), output: [...ex.output, { kind: 'error', text: `Error: ${msg}` }] }));
      if (/memory|out of bounds|unreachable/i.test(msg)) useAppStore.getState().toast('error', t('memoryWarning'), 8000);
    } finally {
      this.setEngine('r', { runningExecutionId: null, status: this.r.isReady ? 'ready' : 'error', packageProgress: null });
      await this.persistExecution(exec.id);
    }
  }

  /** Run Python code (Pyodide worker): output, figures, written files, environment. */
  private async executePython(exec: ExecutionRecord, opts: RunOptions): Promise<void> {
    const store = useAppStore.getState();
    if (!this.py.isReady) {
      await this.startRuntime('python');
      if (!this.py.isReady) {
        store.updateExecution(exec.id, { status: 'error', finishedAt: Date.now(), output: [{ kind: 'error', text: 'The Python engine is not available.' }] });
        return;
      }
    }
    this.setEngine('python', { runningExecutionId: exec.id, status: 'busy' });
    store.updateExecution(exec.id, { status: 'running', startedAt: Date.now() });
    try {
      if (opts.runAll) this.figurePlots.clear();
      const result = await this.py.run(exec.code, { freshFigures: !!opts.runAll });
      const { chunks, truncated } = truncateOutput(coalesce(result.output));

      // Figures drawn with matplotlib / pandas / seaborn. A figure that stays
      // open (no plt.show()) updates its plot when later lines change it.
      const plotIds: string[] = [];
      for (const fig of result.figures) {
        const blob = new Blob([fig.png as BlobPart], { type: 'image/png' });
        const existing = this.figurePlots.get(fig.key);
        if (!fig.isNew && existing && useAppStore.getState().plots.some((p) => p.id === existing)) {
          await this.updatePlot(existing, blob, exec.code, { width: fig.width, height: fig.height });
          if (!plotIds.includes(existing)) plotIds.push(existing);
        } else {
          const plot = await this.addPlot({ executionId: exec.id, blob, width: fig.width, height: fig.height, code: exec.code, source: 'canvas', lang: 'python' });
          this.figurePlots.set(fig.key, plot.id);
          plotIds.push(plot.id);
        }
      }

      const changedFiles = await this.syncChangedFiles('python');
      plotIds.push(...(await this.plotsFromImageFiles(exec, changedFiles)));

      store.updateExecution(exec.id, { status: result.errored ? 'error' : 'done', finishedAt: Date.now(), output: chunks, plotIds, changedFiles, truncated });
      await this.refreshEnvironment('python');
      if (plotIds.length > 0 && this.lang === 'python') useAppStore.setState({ activePlotId: plotIds[plotIds.length - 1] });
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      store.updateExecution(exec.id, (ex) => ({ status: 'error', finishedAt: Date.now(), output: [...ex.output, { kind: 'error', text: msg }] }));
      if (/fatal error|memory|out of bounds|unreachable/i.test(msg)) useAppStore.getState().toast('error', t('pyFatal'), 10000);
    } finally {
      this.setEngine('python', { runningExecutionId: null, status: this.py.isReady ? 'ready' : 'error', packageProgress: null });
      await this.persistExecution(exec.id);
    }
  }

  /** Image files written by code (ggsave, png(), savefig) are added to the plot gallery. */
  private async plotsFromImageFiles(exec: ExecutionRecord, changedFiles: string[]): Promise<string[]> {
    const ids: string[] = [];
    for (const name of changedFiles) {
      if (!IMAGE_EXTENSIONS.test(name)) continue;
      const f = await repo.getFile(exec.projectId, name);
      if (!f) continue;
      const dims = await imageDimensions(f.blob).catch(() => ({ width: 0, height: 0 }));
      const plot = await this.addPlot({ executionId: exec.id, blob: f.blob, width: dims.width, height: dims.height, code: exec.code, source: 'file', fileName: name, lang: langOf(exec) });
      ids.push(plot.id);
    }
    return ids;
  }

  private async persistExecution(id: string): Promise<void> {
    const final = useAppStore.getState().executions.find((x) => x.id === id);
    if (final) {
      await repo.putExecution(final);
      await repo.trimExecutions(final.projectId);
    }
  }

  private async ensurePackage(pkg: string): Promise<{ ok: boolean; message: string }> {
    this.setEngine('r', { packageProgress: { name: pkg, status: 'checking' } });
    if (await this.r.isPackageInstalled(pkg)) {
      this.setEngine('r', { packageProgress: { name: pkg, status: 'installed' } });
      return { ok: true, message: '' };
    }
    this.setEngine('r', { status: 'installing', packageProgress: { name: pkg, status: 'downloading', detail: '' } });
    const res = await this.r.installPackage(pkg, (line) => {
      const detail = line.replace(/\s+/g, ' ').trim();
      if (detail) this.setEngine('r', { packageProgress: { name: pkg, status: 'downloading', detail } });
    });
    if (res.ok) {
      this.setEngine('r', { packageProgress: { name: pkg, status: 'installed' } });
      useAppStore.getState().toast('success', t('packageInstalled', { name: pkg }));
      return res;
    }
    const unavailable = /not available|Package .* not found|unknown package|cannot open URL|404/i.test(res.message) || !res.message;
    const message = unavailable ? t('packageUnavailable', { name: pkg }) : t('packageFailed', { name: pkg, detail: res.message });
    this.setEngine('r', { packageProgress: { name: pkg, status: unavailable ? 'unavailable' : 'failed', detail: message } });
    useAppStore.getState().toast('error', message, 8000);
    return { ok: false, message };
  }

  /** Install an R package (Settings). Python packages are installed with %pip install in the console. */
  installPackage(pkg: string): Promise<{ ok: boolean; message: string }> {
    return this.queues.r.enqueue(`install:${pkg}`, () => this.ensurePackage(pkg));
  }

  /** How many lines from the cursor form one complete statement (uses the engine's own parser). */
  completeExpressionLength(lines: string[], lang: CodeLang = this.lang): Promise<number> {
    if (!this.engineReady(lang)) return Promise.resolve(1);
    return this.queues[lang].enqueue('parse', () => this.files[lang].completeExpressionLength(lines), { front: true }).catch(() => 1);
  }

  async refreshEnvironment(lang: CodeLang = this.lang): Promise<void> {
    if (!this.engineReady(lang)) return;
    try {
      const env = await this.files[lang].getEnvironment();
      this.setEngine(lang, { env });
    } catch (e) {
      console.warn('environment refresh failed', e);
    }
  }

  refreshEnvironmentQueued(): Promise<void> {
    const lang = this.lang;
    return this.queues[lang].enqueue('env', () => this.refreshEnvironment(lang));
  }

  // ---------- plots ----------

  private async addPlot(p: { executionId: string; blob: Blob; width: number; height: number; code: string; source: 'canvas' | 'file'; fileName?: string; lang: CodeLang }): Promise<PlotRecord> {
    const s = useAppStore.getState();
    const plot: PlotRecord = { id: newId('plot'), projectId: s.project?.id ?? '', createdAt: Date.now(), ...p };
    await repo.putPlot({ ...plot });
    plot.url = URL.createObjectURL(plot.blob);
    useAppStore.setState((st) => {
      const plots = [...st.plots, plot];
      while (plots.length > LIMITS.maxPlotsPerProject) {
        const old = plots.shift();
        if (old?.url) URL.revokeObjectURL(old.url);
      }
      return { plots };
    });
    return plot;
  }

  /** Replace the image of an existing plot (drawing added to an open page). */
  private async updatePlot(id: string, blob: Blob, code: string, size?: { width: number; height: number }): Promise<void> {
    const s = useAppStore.getState();
    const existing = s.plots.find((p) => p.id === id);
    if (!existing) return;
    if (existing.url) URL.revokeObjectURL(existing.url);
    const updated: PlotRecord = { ...existing, ...size, blob, code: `${existing.code}\n${code}`, url: URL.createObjectURL(blob) };
    const { url: _url, ...stored } = updated;
    await repo.putPlot(stored);
    useAppStore.setState((st) => ({ plots: st.plots.map((p) => (p.id === id ? updated : p)) }));
  }

  async deletePlot(id: string): Promise<void> {
    await repo.deletePlot(id);
    useAppStore.setState((s) => {
      const p = s.plots.find((x) => x.id === id);
      if (p?.url) URL.revokeObjectURL(p.url);
      const plots = s.plots.filter((x) => x.id !== id);
      const own = plots.filter((x) => langOf(x) === s.codeLang);
      return { plots, activePlotId: s.activePlotId === id ? own[own.length - 1]?.id ?? null : s.activePlotId };
    });
  }

  /** Remove the active language's plots. */
  async clearPlots(): Promise<void> {
    const s = useAppStore.getState();
    const lang = this.lang;
    if (s.project) await repo.clearPlots(s.project.id, lang);
    for (const p of s.plots) if (langOf(p) === lang && p.url) URL.revokeObjectURL(p.url);
    if (lang === 'python') this.figurePlots.clear();
    useAppStore.setState({ plots: s.plots.filter((p) => langOf(p) !== lang), activePlotId: null });
  }

  // ---------- files ----------

  async refreshFiles(lang: CodeLang = this.lang): Promise<VfsFile[]> {
    if (!this.engineReady(lang)) return [];
    const files = (await this.files[lang].listFiles()).filter((f) => !f.name.startsWith('.'));
    this.setEngine(lang, { files });
    return files;
  }

  /** Compare an engine's working directory with its last listing and persist new or modified files. */
  private async syncChangedFiles(lang: CodeLang): Promise<string[]> {
    const project = useAppStore.getState().project;
    if (!project) return [];
    const eng = this.files[lang];
    const files = await this.refreshFiles(lang);
    const changed: string[] = [];
    const next = new Map<string, { size: number; mtime: number }>();
    const before = this.fileSnapshot[lang];
    for (const f of files) {
      if (f.isDir) continue;
      next.set(f.name, { size: f.size, mtime: f.mtime });
      const prev = before.get(f.name);
      if (!prev || prev.size !== f.size || prev.mtime !== f.mtime) {
        changed.push(f.name);
        if (f.size <= LIMITS.maxFileBytes) {
          const bytes = await eng.readFile(f.path);
          await repo.putFile({ key: `${project.id}:${f.name}`, projectId: project.id, name: f.name, blob: new Blob([bytes as BlobPart], { type: mimeForFile(f.name) }), size: f.size, mtime: f.mtime });
          this.synced[lang].set(`${project.id}:${f.name}`, f.mtime);
        }
      }
    }
    for (const name of before.keys()) {
      if (!next.has(name)) {
        await repo.deleteFile(project.id, name);
        this.synced[lang].delete(`${project.id}:${name}`);
      }
    }
    this.fileSnapshot[lang] = next;
    return changed;
  }

  uploadFile(name: string, bytes: Uint8Array): Promise<void> {
    const lang = this.lang;
    return this.queues[lang].enqueue(`upload:${name}`, async () => {
      const project = useAppStore.getState().project;
      if (!project) return;
      await this.files[lang].writeFile(`${engineWorkdir(project, lang)}/${name}`, bytes);
      await this.syncChangedFiles(lang);
    });
  }

  readFileBlob(name: string): Promise<Blob> {
    const lang = this.lang;
    return this.queues[lang].enqueue(`read:${name}`, async () => {
      const project = useAppStore.getState().project;
      if (!project) throw new Error('no project');
      const bytes = await this.files[lang].readFile(`${engineWorkdir(project, lang)}/${name}`);
      return new Blob([bytes as BlobPart], { type: mimeForFile(name) });
    });
  }

  deleteFile(name: string): Promise<void> {
    const lang = this.lang;
    return this.queues[lang].enqueue(`delete:${name}`, async () => {
      const project = useAppStore.getState().project;
      if (!project) return;
      await this.files[lang].deleteFile(`${engineWorkdir(project, lang)}/${name}`);
      await repo.deleteFile(project.id, name);
      this.fileSnapshot[lang].delete(name);
      this.synced[lang].delete(`${project.id}:${name}`);
      await this.refreshFiles(lang);
    });
  }

  /** Export a data frame as CSV, written by the engine itself (write.csv / DataFrame.to_csv). */
  exportDataFrameCsv(ref: DfRef): Promise<Blob> {
    const lang = this.lang;
    return this.queues[lang].enqueue(`csv:${ref.name}`, async () => {
      const tmp = `/tmp/rpad_export_${Date.now()}.csv`;
      if (lang === 'python') {
        await this.py.exportCsv(ref.name, tmp);
      } else {
        const target = ref.kind === 'view' ? `as.environment("rpad")$views[[${JSON.stringify(ref.name)}]]` : ref.name;
        await this.r.evalVoid(`write.csv(${target}, ${JSON.stringify(tmp)}, row.names = FALSE, fileEncoding = "UTF-8")`);
      }
      const eng = this.files[lang];
      const bytes = await eng.readFile(tmp);
      await eng.deleteFile(tmp);
      return new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), bytes as BlobPart], { type: 'text/csv;charset=utf-8' });
    });
  }

  // ---------- data frame paging ----------

  getDataFrameMeta(ref: DfRef) {
    const lang = this.lang;
    return this.queues[lang].enqueue(`meta:${ref.name}`, () => this.files[lang].getDataFrameMeta(ref));
  }

  getDataFramePage(ref: DfRef, q: DataFrameQuery) {
    const lang = this.lang;
    return this.queues[lang].enqueue(`page:${ref.name}`, () => this.files[lang].getDataFramePage(ref, q));
  }

  getColumnSummary(ref: DfRef, col: string) {
    const lang = this.lang;
    return this.queues[lang].enqueue(`summary:${ref.name}`, () => this.files[lang].getColumnSummary(ref, col));
  }

  // ---------- snapshots ----------

  /** Snapshots hold the R global environment (save()/load()); Python has no equivalent yet. */
  saveSnapshot(label?: string): Promise<WorkspaceSnapshot> {
    return this.queues.r.enqueue('snapshot-save', async () => {
      const project = useAppStore.getState().project;
      if (!project) throw new Error('no project');
      const path = `${project.workdir}/${SNAPSHOT_FILE}`;
      const names = await this.r.saveWorkspace(path);
      const bytes = await this.r.readFile(path);
      await this.r.deleteFile(path);
      const snap: WorkspaceSnapshot = { id: newId('snap'), projectId: project.id, createdAt: Date.now(), blob: new Blob([bytes]), size: bytes.length, objectNames: names, label };
      await repo.putSnapshot(snap);
      const snapshots = await repo.listSnapshots(project.id);
      useAppStore.setState({ snapshots });
      useAppStore.getState().toast('success', t('snapshotSaved', { n: names.length }));
      return snap;
    });
  }

  restoreSnapshot(snap: WorkspaceSnapshot): Promise<void> {
    return this.queues.r.enqueue('snapshot-restore', async () => {
      const project = useAppStore.getState().project;
      if (!project) return;
      const path = `${project.workdir}/${SNAPSHOT_FILE}`;
      await this.r.writeFile(path, new Uint8Array(await snap.blob.arrayBuffer()));
      const names = await this.r.loadWorkspace(path);
      await this.r.deleteFile(path);
      await this.refreshEnvironment('r');
      useAppStore.setState({ pendingSnapshotRestore: null });
      useAppStore.getState().toast('success', t('snapshotRestored', { n: names.length }));
    });
  }

  async deleteSnapshot(id: string): Promise<void> {
    await repo.deleteSnapshot(id);
    const project = useAppStore.getState().project;
    if (project) useAppStore.setState({ snapshots: await repo.listSnapshots(project.id) });
  }

  // ---------- console ----------

  /** Clear the active language's console history. */
  async clearConsole(): Promise<void> {
    const lang = this.lang;
    const project = useAppStore.getState().project;
    if (project) await repo.clearExecutions(project.id, lang);
    useAppStore.setState((s) => ({ executions: s.executions.filter((e) => langOf(e) !== lang), selectedExecutionIds: [] }));
  }

  /** Persist the file snapshot of a stored file to the VFS (used after uploads from the import dialog). */
  async importStoredFile(file: StoredFile): Promise<void> {
    await this.uploadFile(file.name, new Uint8Array(await file.blob.arrayBuffer()));
  }
}

/** Give the service worker a moment to take control so the engine download is cached on first run. */
async function waitForServiceWorker(timeoutMs: number): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || navigator.serviceWorker.controller) return;
  await Promise.race([
    navigator.serviceWorker.ready.then(() => new Promise<void>((resolve) => {
      if (navigator.serviceWorker.controller) return resolve();
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
      setTimeout(resolve, 1500);
    })),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Fetch the lazily loaded runtime files (indexes, fonts, graphics support) in
 * the background so a later offline start does not stall on the first plot.
 * Requests go through the service worker's CacheFirst route for /webr/.
 */
async function warmRuntimeCache(baseUrl: string): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.onLine || !navigator.serviceWorker?.controller) return;
  try {
    const res = await fetch(`${baseUrl}warm-list.json`);
    if (!res.ok) return;
    const files = (await res.json()) as string[];
    for (const rel of files) {
      try {
        await fetch(`${baseUrl}${rel}`, { priority: 'low' } as RequestInit);
      } catch {
        return; // went offline; stop quietly
      }
    }
  } catch {
    /* ignore */
  }
}

async function imageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(blob);
    const d = { width: bmp.width, height: bmp.height };
    bmp.close();
    return d;
  }
  return { width: 0, height: 0 };
}

export const workspace = new Workspace();
(globalThis as { __rpad?: Workspace }).__rpad = workspace;
