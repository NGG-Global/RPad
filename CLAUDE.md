# RPad — project conventions

RPad is a tablet-first R and Python workspace for the Tel Aviv University introductory programming
course (psychology). Real R runs in the browser through WebR and real Python through Pyodide (both
WebAssembly). Nothing is simulated. A top-bar switch selects the active language (`codeLang`).

## Commands

```bash
npm install            # also copies the pinned WebR and Pyodide distributions into public/webr, public/pyodide
npm run dev            # Vite dev server with COOP/COEP headers (http://localhost:5173)
npm run build          # typecheck + production build into dist/
npm run preview        # serve dist/ with production headers (http://localhost:4173)
npm run test:unit      # vitest, pure TypeScript units (jsdom)
npm run test:r         # vitest, Node integration tests against the real WebR engine
npm run test:py        # vitest, Node integration tests against the real Pyodide engine
npm run build:pages    # GitHub Pages build (BASE_PATH=/RPad/) into dist-pages/
npm run test:e2e       # Playwright: full browser chain against `vite preview` + Pages build on a header-less server
```

`npm run test:e2e` expects `dist/` and `dist-pages/` to be current: run `npm run build && npm run build:pages` first.

## Architecture (src/)

- `runtime/webr-service.ts` — the only module that talks to WebR. One persistent session;
  `run()` uses `Shelter.captureR()` with `withAutoprint` for console semantics and converts
  R conditions to console-style text. Internal helper calls go through `helper()` → `toJs()`.
- `runtime/r-prelude.ts` — R code evaluated once at start. Helpers live in an environment attached
  as `"rpad"` (never in the global environment): environment summary, data-frame paging/sorting/
  filtering, file listing, `View()` bridge, complete-expression detection via `parse()`.
- `runtime/execution-queue.ts` — strict FIFO. Every R call (user code, env refresh, df paging,
  file sync, snapshots) is enqueued so requests never overlap.
- `runtime/workspace.ts` — orchestration: projects, scripts (debounced autosave), executions,
  package pre-install with progress, plots, working-directory sync, snapshots. Components call this.
- `persistence/db.ts` — IndexedDB (idb) stores: projects, scripts, files, plots, snapshots,
  executions, settings. Limits are in `LIMITS`.
- `store/app-store.ts` — zustand UI/session state. `i18n/` — Hebrew default, English.
- `components/` — React UI. `editor/setup.ts` — CodeMirror 6 with the legacy R stream mode.
- `gemini/format.ts` — clipboard text formats. Output is always copied verbatim.
- `course/reference.ts` — R command reference from the same course site (commands.html, the R book
  units `book.html#rX-Y` with the site's `data-w` weeks, and week pages for commands that appear only
  in the published solutions). Every example must run: `tests/integration/reference.test.ts`, which
  also pins each unit's week to the site. `course/template.ts` — R and Python script templates with
  the assignment header (course name, week, name, ID).
- `course/py-reference.ts` — Python command reference from the course site
  (https://nitzanshahar.github.io/general-code-course-psy-tau/: commands.html and the Python book;
  weeks are the site's own `data-w` values). Every example must run: `tests/integration-py/reference.test.ts`.
- `runtime/python/` — the Python engine:
  - `version.ts` — pinned constants (no imports; used by the service worker).
  - `engine.ts` (`PyEngine`) — environment-neutral; Node tests use it directly.
  - `rpad_helpers.py` — Python side, loaded as module `_rpad`: cell execution, last-expression display,
    traceback cleaning, `%pip`/magic handling, matplotlib capture, environment, `df_page`, files.
  - `py-worker.ts` — module worker. `python-service.ts` — main-thread client.

  The workspace keeps one execution queue per language, a per-engine state mirrored into the store
  fields for the active language, and per-engine file sync maps. Scripts, executions and plots carry
  `lang` (absent = R).

## Critical constraints

- WebR is pinned (`webr@0.6.0`, R 4.6.0) and self-hosted from `public/webr` (copied by
  `scripts/copy-webr.mjs`). Do not switch to the CDN `latest` build. Binary packages come from
  `https://repo.r-wasm.org` (contrib/4.6). Packages built for other R minor versions are incompatible.
- The page must be cross-origin isolated (COOP `same-origin`, COEP `require-corp`) for the
  SharedArrayBuffer channel; that is what makes `interrupt()` work. `public/_headers` (Cloudflare
  Pages) and the Vite server/preview config set these. Without them WebR falls back to PostMessage
  (no interrupt) — the app still works and reports the channel in Settings.
- Plots: `captureGraphics` of `captureR()` fails in webR 0.6.0 on the SharedArrayBuffer channel
  (empty error). RPad therefore sets `options(device = webr::canvas(...))` and composes the
  `canvas` messages from `webR.flush()` after each run. Images are incremental layers (the device
  clears its buffer on every transfer) and must be drawn on top of each other per page — see
  `collectPlots()`. Always pass `captureGraphics: false` to internal `evalR*` calls.
- WebR must run with `interactive: true`: a top-level error or interrupt halts a non-interactive
  R session (the worker then hangs). `captureR()` makes evaluations non-interactive itself.
- `*.data.gz` virtual-filesystem chunks must be served without `Content-Encoding` (WebR inflates
  them). `vite.config.ts` strips the header in dev/preview; `verifyVfsServing()` checks at startup.
- Never replace unavailable R functions with JavaScript. If something is unsupported, say so.
- Never re-execute scripts to rebuild the environment after reload; restore explicit snapshots
  (`save()`/`load()` through the virtual filesystem) instead.
- All displayed data comes from R (`df_page` helper); the viewer never holds a full copy of large
  data frames. Pages of 200 rows are fetched on demand.
- Code and console text are LTR inside the RTL Hebrew UI (`.ltr-code`).
- Pyodide is pinned (`pyodide@0.29.5`, Python 3.13.2) and self-hosted from `public/pyodide`
  (copied by `scripts/copy-pyodide.mjs`). Python packages come from the version-pinned folder
  `https://cdn.jsdelivr.net/pyodide/v0.29.5/full/`. seaborn is not in the distribution: the
  pure-Python wheel is self-hosted in `public/pyodide/wheels` (SHA-256 checked), with PyPI as fallback.
  `PYODIDE_VERSION` must match `node_modules/pyodide` (unit test).
- Python has no snapshots. Do not re-run scripts to restore Python state after reload either.
- Shell commands (`!ls`) are not emulated; the Python helper raises a clear error instead.
- No accounts, analytics, tracking, or external data collection.

## Base path and hosts without custom headers

`BASE_PATH` (default `/`) sets Vite's `base`; the GitHub Pages workflow uses `/<repository>/`.
Runtime code derives paths from `import.meta.env.BASE_URL`; the service worker derives them from
its registration scope. `src/sw.ts` adds COOP/COEP to every response it serves and `PwaUpdate.tsx`
reloads once (session-guarded, only while the engine is idle) so GitHub Pages ends up cross-origin
isolated after the first visit. Never remove that header injection without an alternative.

## Offline / PWA

`vite-plugin-pwa` runs in `injectManifest` mode with a custom worker in `src/sw.ts`: app shell
precached; `/webr/*`, `/pyodide/*`, `repo.r-wasm.org`, the pinned Pyodide CDN folder and
`files.pythonhosted.org` are `CacheFirst`; HEAD probes from WebR's lazy filesystem
are answered from the cache; offline cache misses under `/webr/` and `/pyodide/` become 404s so R treats optional
files as missing instead of hanging. The worker claims clients immediately; `startRuntime()` waits
briefly for it so the first engine download is cached, and `warmRuntimeCache()` then fetches
`public/webr/warm-list.json` (generated by `scripts/copy-webr.mjs`: lazy FS indexes, fonts, Cairo,
individually served files).

## Testing policy

Prefer tests against the real engine (`tests/integration`, `tests/integration-py`, `tests/e2e`) over
mocks. `tests/fixtures/r/week{2..6}.R` and `tests/fixtures/py/week{2..6}.py` are the published
solutions of the current course site (`tests/integration/course-site.test.ts` runs the R ones in
sequence). `tests/fixtures/week{1,2,3}.R` come from the previous course site and drive the e2e flows. `week7_book.py` and `week8_book.py` are assembled from the Python book
(no published solutions for those weeks) and are labelled as such.
