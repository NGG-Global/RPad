"""RPad helpers for the Python engine (Pyodide).

Loaded once as the module ``_rpad``. User code runs in the namespace of
``__main__`` (like a Colab notebook); nothing is added to it. All data shown
by RPad (environment, data frame pages, column summaries, file listings) is
produced here by Python itself.
"""

import ast
import builtins
import hashlib
import importlib.util
import io
import linecache
import os
import re
import sys
import traceback
import types
import warnings

import __main__

NS = __main__.__dict__
_BASELINE = set(NS.keys())
_state = {"cell": 0, "fig": 0}
_fig_digest = {}
_pending_figures = []
_cell_files = []
CONFIG = {"plot_dpi": 100, "installer": None}

PAGE_MAX = 1000


# --------------------------------------------------------------------------
# Output capture
# --------------------------------------------------------------------------


class _Capture:
    def __init__(self):
        self.chunks = []

    def add(self, kind, text):
        if not text:
            return
        if self.chunks and self.chunks[-1][0] == kind:
            self.chunks[-1][1] += text
        else:
            self.chunks.append([kind, text])

    def result(self):
        out = []
        for kind, text in self.chunks:
            if text.endswith("\n"):
                text = text[:-1]
            out.append({"kind": kind, "text": text})
        return out


class _Stream(io.TextIOBase):
    def __init__(self, cap, kind):
        super().__init__()
        self._cap = cap
        self._kind = kind

    @property
    def encoding(self):
        return "utf-8"

    def writable(self):
        return True

    def isatty(self):
        return False

    def write(self, s):
        if not isinstance(s, str):
            raise TypeError(f"write() argument must be str, not {type(s).__name__}")
        self._cap.add(self._kind, s)
        return len(s)

    def flush(self):
        pass


class CommandError(Exception):
    """A notebook command (``!`` or ``%``) that has no equivalent here."""


def magic_unavailable(text):
    if text.startswith("!"):
        raise CommandError(
            f"{text}: shell commands are not available in RPad (there is no shell in the browser). "
            "Use Python instead, for example os.getcwd() instead of !pwd and os.listdir() instead of !ls "
            "(after import os)."
        )
    raise CommandError(f"{text}: this notebook command is not available in RPad.")


async def pip_install(names):
    """``%pip install`` / ``!pip install``: real installation through the engine."""
    if not names:
        raise CommandError("%pip install: no package name given.")
    installer = CONFIG["installer"]
    if installer is None:
        raise CommandError("%pip install is not available in this session.")
    lines = await installer(list(names))
    errors = []
    for line in lines:
        line = str(line)
        if line.startswith("ERROR: "):
            errors.append(line[len("ERROR: "):])
        else:
            print(line)
    if errors:
        raise CommandError("%pip install: " + "; ".join(errors))


async def micropip_install(spec):
    """Install a wheel with micropip; returns an error message or ''."""
    import micropip

    try:
        await micropip.install(spec)
    except Exception as e:  # noqa: BLE001 - reported to the user as text
        return str(e) or type(e).__name__
    return ""


def installed_version(name):
    import importlib.metadata as md

    try:
        return md.version(name)
    except md.PackageNotFoundError:
        return None


_MAGIC = re.compile(r"^(?P<indent>[ \t]*)(?P<sigil>[%!])(?P<body>.*)$")


def _magic_line(indent, sigil, body):
    tokens = body.split()
    if len(tokens) >= 2 and tokens[0] in ("pip", "pip3") and tokens[1] == "install":
        pkgs = [t for t in tokens[2:] if not t.startswith("-")]
        return f"{indent}await __import__('_rpad').pip_install({pkgs!r})"
    if sigil == "%" and tokens and tokens[0] == "matplotlib":
        # Figures are always shown below the run, as with Colab's inline backend.
        return f"{indent}pass"
    return f"{indent}__import__('_rpad').magic_unavailable({(sigil + body).strip()!r})"


def transform_magics(code):
    """Rewrite notebook command lines. Code that parses as Python is untouched."""
    try:
        ast.parse(code)
        return code
    except SyntaxError:
        pass
    lines = code.split("\n")
    changed = False
    for i, line in enumerate(lines):
        m = _MAGIC.match(line)
        if m and not m.group("body").startswith("="):
            lines[i] = _magic_line(m.group("indent"), m.group("sigil"), m.group("body"))
            changed = True
    return "\n".join(lines) if changed else code


def find_imports(code):
    """Top-level module names imported by the code (empty on syntax errors)."""
    try:
        tree = ast.parse(transform_magics(code))
    except SyntaxError:
        return []
    names = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            names.extend(a.name.split(".")[0] for a in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            names.append(node.module.split(".")[0])
    return sorted(set(names))


# --------------------------------------------------------------------------
# Tracebacks
# --------------------------------------------------------------------------


_INTERNAL = re.compile(r"^/lib/python[^/]*/(site-packages/)?(_pyodide|pyodide)/|/asyncio/(futures|tasks)\.py$|^/rpad/")


def _is_internal(filename):
    return bool(_INTERNAL.search(filename))


def _clean(te, seen=None):
    if seen is None:
        seen = set()
    if id(te) in seen:
        return
    seen.add(id(te))
    frames = list(te.stack)
    first_user = next((i for i, f in enumerate(frames) if f.filename.startswith("<cell ")), None)
    # Frames before the user's code belong to the engine; an exception with no
    # user frame at all (syntax errors, library internals of a chained
    # exception) is shown without a stack, only with its message.
    frames = [] if first_user is None else [f for f in frames[first_user:] if not _is_internal(f.filename)]
    te.stack = traceback.StackSummary.from_list(frames)
    for nxt in (te.__cause__, te.__context__):
        if nxt is not None:
            _clean(nxt, seen)


def format_exception(exc):
    te = traceback.TracebackException(type(exc), exc, exc.__traceback__, compact=True)
    _clean(te)
    return "".join(te.format()).rstrip("\n")


# --------------------------------------------------------------------------
# Display (last expression of a run, like a notebook cell)
# --------------------------------------------------------------------------


def display(*objs):
    """Show objects the way a notebook shows the value of a cell (text form)."""
    for obj in objs:
        if obj is not None:
            print(repr(obj))


# --------------------------------------------------------------------------
# Figures (matplotlib, Agg backend)
# --------------------------------------------------------------------------


def setup_matplotlib():
    if getattr(sys.modules.get("matplotlib.pyplot"), "_rpad_ready", False):
        return
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    def show(*args, **kwargs):
        """Render every open figure below the run and close it (inline display)."""
        _pending_figures.extend(_collect())
        plt.close("all")

    show.__doc__ = plt.show.__doc__
    plt.show = show
    plt._rpad_ready = True


def _figures():
    if "matplotlib.pyplot" not in sys.modules:
        return []
    from matplotlib._pylab_helpers import Gcf

    return [m.canvas.figure for m in Gcf.get_all_fig_managers()]


def _png_size(png):
    return int.from_bytes(png[16:20], "big"), int.from_bytes(png[20:24], "big")


def _collect():
    out = []
    for fig in _figures():
        if not (fig.axes or fig.texts or fig.images or fig.patches or fig.lines):
            continue
        key = getattr(fig, "_rpad_key", None)
        if key is None:
            _state["fig"] += 1
            key = _state["fig"]
            fig._rpad_key = key
        buf = io.BytesIO()
        fig.savefig(buf, format="png", dpi=CONFIG["plot_dpi"], bbox_inches="tight", facecolor="white")
        png = buf.getvalue()
        digest = hashlib.sha1(png).hexdigest()
        if _fig_digest.get(key) == digest:
            continue
        is_new = key not in _fig_digest
        _fig_digest[key] = digest
        width, height = _png_size(png)
        out.append({"key": key, "png": png, "width": width, "height": height, "isNew": is_new})
    return out


def close_figures():
    if "matplotlib.pyplot" in sys.modules:
        sys.modules["matplotlib.pyplot"].close("all")
    _fig_digest.clear()


# --------------------------------------------------------------------------
# Running code
# --------------------------------------------------------------------------


def _remember_source(filename, code):
    linecache.cache[filename] = (len(code), None, code.splitlines(True), filename)
    _cell_files.append(filename)
    while len(_cell_files) > 500:
        linecache.cache.pop(_cell_files.pop(0), None)


async def run_cell(code, fresh_figures=False):
    from pyodide.code import eval_code_async

    _state["cell"] += 1
    filename = f"<cell {_state['cell']}>"
    _remember_source(filename, code)
    source = transform_magics(code)
    if fresh_figures:
        close_figures()
    if "matplotlib" in sys.modules or importlib.util.find_spec("matplotlib") is not None:
        setup_matplotlib()
    cap = _Capture()
    errored = False
    interrupted = False
    figures = []
    old_out, old_err = sys.stdout, sys.stderr
    sys.stdout = _Stream(cap, "stdout")
    sys.stderr = _Stream(cap, "stderr")
    try:
        with warnings.catch_warnings():

            def showwarning(message, category, fname, lineno, file=None, line=None):
                cap.add("warning", warnings.formatwarning(message, category, fname, lineno, line))

            warnings.showwarning = showwarning
            try:
                value = await eval_code_async(
                    source, NS, return_mode="last_expr", quiet_trailing_semicolon=True, filename=filename
                )
                if value is not None:
                    print(repr(value))
            except KeyboardInterrupt:
                interrupted = True
                errored = True
                cap.add("error", "KeyboardInterrupt")
            except CommandError as e:
                errored = True
                cap.add("error", str(e))
            except BaseException as e:  # noqa: BLE001 - report every failure like a notebook
                errored = True
                cap.add("error", format_exception(e))
            try:
                figures = list(_pending_figures) + _collect()
            except Exception as e:  # noqa: BLE001
                cap.add("warning", f"Could not render the figure: {e}")
    finally:
        sys.stdout, sys.stderr = old_out, old_err
        _pending_figures.clear()
    return {"output": cap.result(), "errored": errored, "interrupted": interrupted, "figures": figures}


def complete_statement_length(lines):
    """Number of lines (from the start) that form the first complete statement."""
    lines = [str(ln) for ln in lines]
    n = len(lines)
    for k in range(1, n + 1):
        text = "\n".join(lines[:k])
        try:
            ast.parse(transform_magics(text))
        except SyntaxError:
            continue
        rest = [ln for ln in lines[k:] if ln.strip() and not ln.lstrip().startswith("#")]
        if rest:
            nxt = rest[0]
            if nxt[:1] in (" ", "\t") or re.match(r"(else|elif|except|finally)\b", nxt.lstrip()) or nxt.lstrip()[:1] in (")", "]", "}"):
                continue
        return k
    return 1


# --------------------------------------------------------------------------
# Environment
# --------------------------------------------------------------------------


def _user_names():
    out = []
    for name, value in NS.items():
        if name.startswith("_") or name in _BASELINE:
            continue
        if isinstance(value, types.ModuleType):
            continue
        out.append(name)
    return sorted(out, key=str.lower)


def _short(text, limit=160):
    text = " ".join(str(text).split())
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _type_name(x):
    t = type(x)
    mod = t.__module__
    if mod in ("builtins", "__main__"):
        return t.__name__
    return f"{mod.split('.')[0]}.{t.__name__}"


def _summary(name, x):
    pd = sys.modules.get("pandas")
    np = sys.modules.get("numpy")
    item = {
        "name": name,
        "className": _type_name(x),
        "typeName": type(x).__name__,
        "dims": "",
        "nrow": None,
        "ncol": None,
        "length": None,
        "preview": "",
        "isDataFrame": False,
        "isFunction": False,
    }
    try:
        if pd is not None and isinstance(x, pd.DataFrame):
            r, c = x.shape
            item.update(nrow=int(r), ncol=int(c), dims=f"{r} × {c}", isDataFrame=True, preview=", ".join(map(str, x.columns)))
        elif pd is not None and isinstance(x, pd.Series):
            item.update(length=len(x), dims=f"[{len(x)}]", isDataFrame=True, preview=f"{x.dtype}: " + " ".join(map(str, x.head(8).tolist())))
        elif np is not None and isinstance(x, np.ndarray):
            shape = " × ".join(map(str, x.shape)) or "scalar"
            item["dims"] = shape if x.ndim != 1 else f"[{x.shape[0]}]"
            if x.ndim == 2:
                item.update(nrow=int(x.shape[0]), ncol=int(x.shape[1]), isDataFrame=True)
            else:
                item["length"] = int(x.size)
            item["preview"] = f"{x.dtype}: " + " ".join(map(str, x.ravel()[:8].tolist()))
        elif callable(x) and not isinstance(x, type):
            item["isFunction"] = True
            item["dims"] = "function"
            try:
                import inspect

                item["preview"] = f"{name}{inspect.signature(x)}"
            except (TypeError, ValueError):
                item["preview"] = name + "(…)"
        elif isinstance(x, (list, tuple, dict, set, str, range)):
            item["length"] = len(x)
            item["dims"] = f"[{len(x)}]"
            item["preview"] = repr(x)
        else:
            item["preview"] = repr(x)
    except Exception:  # noqa: BLE001 - a broken __repr__ must not break the panel
        item["preview"] = ""
    item["preview"] = _short(item["preview"])
    return item


def env_summary():
    return [_summary(n, NS[n]) for n in _user_names()]


# --------------------------------------------------------------------------
# Data frames (viewer pages are produced by pandas, 200 rows at a time)
# --------------------------------------------------------------------------


def _frame(name):
    import pandas as pd

    if name not in NS:
        raise NameError(f"name '{name}' is not defined")
    x = NS[name]
    if isinstance(x, pd.DataFrame):
        return x
    if isinstance(x, pd.Series):
        return x.to_frame(name=x.name if x.name is not None else name)
    np = sys.modules.get("numpy")
    if np is not None and isinstance(x, np.ndarray) and x.ndim in (1, 2):
        return pd.DataFrame(x)
    raise TypeError(f"'{name}' is not a DataFrame")


def df_meta(name):
    df = _frame(name)
    cols = []
    for col in df.columns:
        s = df[col]
        if isinstance(s, type(df)):  # duplicated column names
            s = s.iloc[:, 0]
        levels = None
        if str(s.dtype) == "category":
            levels = [str(v) for v in s.cat.categories]
        cols.append({"name": str(col), "className": str(s.dtype), "levels": levels})
    return {"name": name, "nrow": int(df.shape[0]), "ncol": int(df.shape[1]), "columns": cols}


def _cell_texts(s):
    out = []
    na = s.isna().tolist()
    for v, missing in zip(s.tolist(), na):
        if missing is True:
            out.append(None)
        elif isinstance(v, float):
            out.append(repr(round(v, 6)))
        else:
            out.append(str(v))
    return out


def df_page(name, offset, limit, sort_col="", sort_desc=False, filter_text=""):
    df = _frame(name)
    limit = max(0, min(int(limit), PAGE_MAX))
    offset = max(0, int(offset))
    view = df
    if filter_text:
        needle = filter_text.lower()
        mask = None
        for i in range(df.shape[1]):
            col = df.iloc[:, i]
            hit = col.astype(str).str.lower().str.contains(needle, regex=False) & col.notna()
            mask = hit if mask is None else (mask | hit)
        if mask is not None:
            view = df[mask.to_numpy()]
    if sort_col and sort_col in [str(c) for c in view.columns]:
        col = next(c for c in view.columns if str(c) == sort_col)
        key = view[col]
        if str(key.dtype) == "category":
            key = key.astype(str).where(key.notna())
        order = key.reset_index(drop=True).sort_values(ascending=not sort_desc, na_position="last", kind="mergesort").index
        view = view.iloc[order.to_numpy()]
    total = int(view.shape[0])
    page = view.iloc[offset : offset + limit]
    labels = page.index.tolist()
    try:
        row_index = [int(v) for v in labels]
    except (TypeError, ValueError):
        row_index = [offset + i for i in range(len(labels))]
    cells = [_cell_texts(page.iloc[:, i]) for i in range(page.shape[1])]
    return {"rowIndex": row_index, "rowNames": [str(v) for v in labels], "cells": cells, "filteredRows": total}


def column_summary(name, col):
    df = _frame(name)
    match = [c for c in df.columns if str(c) == col]
    if not match:
        raise KeyError(col)
    s = df[match[0]]
    lines = [str(s.describe())]
    if str(s.dtype) in ("object", "category", "bool", "string"):
        lines.append("")
        lines.append(str(s.value_counts(dropna=False).head(20)))
    else:
        lines.append(f"missing (NaN): {int(s.isna().sum())}")
    return "\n".join(lines)


def export_csv(name, path):
    _frame(name).to_csv(path, index=False)


# --------------------------------------------------------------------------
# Files
# --------------------------------------------------------------------------


def list_files(directory=None):
    directory = directory or os.getcwd()
    out = []
    for entry in sorted(os.listdir(directory)):
        if entry.startswith("."):
            continue
        full = os.path.join(directory, entry)
        st = os.stat(full)
        out.append({"name": entry, "path": full, "size": int(st.st_size), "mtime": float(st.st_mtime) * 1000, "isDir": os.path.isdir(full)})
    return out


def getwd():
    return os.getcwd()


def setwd(directory):
    os.makedirs(directory, exist_ok=True)
    os.chdir(directory)


builtins.display = display
