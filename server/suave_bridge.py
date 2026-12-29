#!/usr/bin/env python3
"""
SUAVE 2.5.2 Native & Remote Bridge Server for VS Code Windows Web Edition
=========================================================================
Allows running heavy SUAVE 2.5.2 simulations natively on your local Conda/Python
environment (e.g., conda env `suave252`) and connecting from BOTH local browsers
and remote computers on other Wi-Fi networks (via Cloudflare Tunnel / ngrok).

Usage (Mac / Linux):
  /Users/MinhTri/miniforge3/envs/suave252/bin/python server/suave_bridge.py --port 8765

Usage (Windows):
  conda activate suave252
  python server\\suave_bridge.py --port 8765

Share across other Wi-Fi networks (with built-in Bearer Token security):
  cloudflared tunnel --url http://127.0.0.1:8765
"""

import argparse
import base64
import io
import json
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SUAVE_ZIP = ROOT_DIR / "assets" / "suave-2.5.2.zip"

RUNNER_WRAPPER = r"""
import sys, os, io, json, base64, traceback, warnings, types, collections, collections.abc
warnings.filterwarnings("ignore")

for _attr in ("Iterable", "Iterator", "Mapping", "MutableMapping", "Sequence"):
    if not hasattr(collections, _attr) and hasattr(collections.abc, _attr):
        setattr(collections, _attr, getattr(collections.abc, _attr))

import numpy as np
for _k, _v in (("float", float), ("int", int), ("bool", bool), ("complex", complex), ("object", object)):
    if not hasattr(np, _k):
        setattr(np, _k, _v)
if not hasattr(np, "trapz") and hasattr(np, "trapezoid"):
    np.trapz = np.trapezoid

import scipy.integrate
if not hasattr(scipy.integrate, "cumtrapz") and hasattr(scipy.integrate, "cumulative_trapezoid"):
    scipy.integrate.cumtrapz = scipy.integrate.cumulative_trapezoid
if not hasattr(scipy.integrate, "simps") and hasattr(scipy.integrate, "simpson"):
    scipy.integrate.simps = scipy.integrate.simpson

if "pkg_resources" not in sys.modules:
    try:
        import pkg_resources
    except ImportError:
        import importlib
        _pr = types.ModuleType("pkg_resources")
        _pr.get_distribution = lambda name: (_ for _ in ()).throw(Exception("not installed"))
        def _rf(pkg_name, res):
            mod = sys.modules.get(pkg_name) or importlib.import_module(pkg_name)
            return os.path.join(os.path.dirname(os.path.abspath(getattr(mod, "__file__", ""))), res)
        _pr.resource_filename = _rf
        sys.modules["pkg_resources"] = _pr

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

_plots = []
def _capture():
    for fnum in list(plt.get_fignums()):
        fig = plt.figure(fnum)
        buf = io.BytesIO()
        title = fig._suptitle.get_text() if getattr(fig, "_suptitle", None) else ""
        if not title and fig.axes:
            title = fig.axes[0].get_title() or f"Figure {fnum}"
        fig.savefig(buf, format="png", dpi=130, bbox_inches="tight", facecolor="white")
        buf.seek(0)
        _plots.append({"title": title or f"Figure {fnum}", "dataUrl": "data:image/png;base64," + base64.b64encode(buf.read()).decode("ascii")})
        plt.close(fig)

plt.show = lambda *a, **kw: _capture()

work_dir = sys.argv[1]
script_file = sys.argv[2]
plots_out = sys.argv[3]

for _p in (os.path.dirname(script_file), work_dir, os.path.join(work_dir, "Vehicles")):
    if _p and _p not in sys.path:
        sys.path.insert(0, _p)

import builtins as _builtins, re as _re
_orig_open = _builtins.open
def _suave_open(file, *args, **kwargs):
    try:
        return _orig_open(file, *args, **kwargs)
    except FileNotFoundError:
        if isinstance(file, (str, os.PathLike)):
            s = os.fspath(file).replace("\\\\", "/")
            m = _re.search(r"(?:^|/)Vehicles/+(.+)$", s)
            if m:
                cand = os.path.join(work_dir, "Vehicles", m.group(1))
                if os.path.exists(cand):
                    return _orig_open(cand, *args, **kwargs)
        raise
_builtins.open = _suave_open

os.chdir(os.path.dirname(script_file) or work_dir)
with open(script_file, "r", encoding="utf-8") as fh:
    code = fh.read()

exit_code = 0
try:
    exec(compile(code, script_file, "exec"), {"__name__": "__main__", "__file__": script_file})
    _capture()
except SystemExit as se:
    exit_code = int(se.code) if isinstance(se.code, int) else 0
except Exception:
    traceback.print_exc()
    exit_code = 1

with open(plots_out, "w", encoding="utf-8") as pf:
    json.dump(_plots, pf)
sys.exit(exit_code)
"""


def get_suave_info():
    info = {
        "ok": True,
        "python": sys.version.split()[0],
        "executable": sys.executable,
        "suave_version": "2.5.2 (bundled zip)" if SUAVE_ZIP.exists() else "unknown",
    }
    try:
        import numpy, scipy, matplotlib
        info["numpy"] = numpy.__version__
        info["scipy"] = scipy.__version__
        info["matplotlib"] = matplotlib.__version__
    except Exception:
        pass
    try:
        import SUAVE
        info["suave_version"] = getattr(SUAVE, "__version__", "2.5.2")
        info["suave_file"] = getattr(SUAVE, "__file__", "")
    except Exception:
        pass
    return info


class SuaveBridgeHandler(BaseHTTPRequestHandler):
    token = ""

    def _cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self._cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _check_auth(self):
        if not self.token:
            return True
        auth = self.headers.get("Authorization", "")
        if auth == f"Bearer {self.token}":
            return True
        self._send_json(401, {"error": "Unauthorized: invalid Bearer token"})
        return False

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors_headers()
        self.end_headers()

    def do_GET(self):
        if self.path == "/api/health":
            if not self._check_auth():
                return
            self._send_json(200, get_suave_info())
        else:
            self._send_json(404, {"error": "Not found"})

    def do_POST(self):
        if self.path != "/api/run":
            return self._send_json(404, {"error": "Not found"})
        if not self._check_auth():
            return

        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length)
        try:
            req = json.loads(raw.decode("utf-8"))
        except Exception as exc:
            return self._send_json(400, {"error": f"Invalid JSON: {exc}"})

        script_path = req.get("scriptPath") or "script.py"
        code = req.get("code", "")
        files = req.get("files") or {}

        tmp_dir = Path(tempfile.mkdtemp(prefix="suave_run_"))
        try:
            # Always unpack official SUAVE 2.5.2 + Vehicles from assets/suave-2.5.2.zip if present
            if SUAVE_ZIP.exists():
                with zipfile.ZipFile(SUAVE_ZIP, "r") as zf:
                    zf.extractall(tmp_dir)
                psc_file = tmp_dir / "SUAVE/Methods/Aerodynamics/AERODAS/post_stall_coefficients.py"
                if psc_file.exists():
                    t = psc_file.read_text(encoding="utf-8")
                    if "[alpha>=(92.0*Units.deg)]" in t:
                        psc_file.write_text(t.replace("[alpha>=(92.0*Units.deg)]", "alpha>=(92.0*Units.deg)"), encoding="utf-8")

            # Write workspace files
            for rel, content in files.items():
                rel_clean = rel.lstrip("/").replace("..", "")
                dst = tmp_dir / rel_clean
                dst.parent.mkdir(parents=True, exist_ok=True)
                dst.write_text(str(content), encoding="utf-8")

            target_script = tmp_dir / script_path.lstrip("/").replace("..", "")
            target_script.parent.mkdir(parents=True, exist_ok=True)
            target_script.write_text(str(code), encoding="utf-8")

            wrapper_file = tmp_dir / "__suave_runner__.py"
            wrapper_file.write_text(RUNNER_WRAPPER, encoding="utf-8")
            plots_file = tmp_dir / "__suave_plots__.json"

            env = os.environ.copy()
            env["MPLCONFIGDIR"] = str(tmp_dir / ".mpl")

            t0 = time.perf_counter()
            proc = subprocess.run(
                [sys.executable, str(wrapper_file), str(tmp_dir), str(target_script), str(plots_file)],
                capture_output=True,
                text=True,
                timeout=120,
                env=env,
            )
            elapsed_ms = (time.perf_counter() - t0) * 1000.0

            plots = []
            if plots_file.exists():
                try:
                    plots = json.loads(plots_file.read_text(encoding="utf-8"))
                except Exception:
                    plots = []

            self._send_json(200, {
                "exitCode": proc.returncode,
                "stdout": proc.stdout,
                "stderr": proc.stderr,
                "plots": plots,
                "elapsedMs": round(elapsed_ms, 1),
                "suaveVersion": "2.5.2",
            })
        except subprocess.TimeoutExpired:
            self._send_json(408, {"error": "Execution timed out (120s limit)."})
        finally:
            shutil.rmtree(tmp_dir, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description="SUAVE 2.5.2 Native Bridge Server")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8765, help="Port (default: 8765)")
    parser.add_argument("--token", default="", help="Bearer auth token (auto-generated if omitted)")
    args = parser.parse_args()

    token = args.token or secrets.token_urlsafe(18)
    SuaveBridgeHandler.token = token

    server = ThreadingHTTPServer((args.host, args.port), SuaveBridgeHandler)
    print("=" * 64)
    print("  SUAVE 2.5.2 Native Bridge Server — VS Code Windows Web")
    print("=" * 64)
    print(f"  Python     : {sys.executable}")
    print(f"  Bridge URL : http://{args.host}:{args.port}")
    print(f"  Auth Token : {token}")
    print("=" * 64)
    print("  Paste URL + Token into VS Code Status Bar -> 'SUAVE 2.5.2'")
    print("  To expose across other Wi-Fi networks:")
    print(f"    cloudflared tunnel --url http://{args.host}:{args.port}")
    print("=" * 64)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBridge server stopped.")


if __name__ == "__main__":
    main()
