#!/usr/bin/env python3
"""
SUAVE 2.5.2 + NASA OpenVSP C++ Cloud & Local Bridge Server
==========================================================
Runs official SUAVE 2.5.2 and native C++ OpenVSP Python API (`openvsp` / `vsp` + `vspaero`)
on Linux/Cloud (Hugging Face Spaces Docker, VPS) or local macOS/Windows machines, streaming
stdout/stderr, Matplotlib plots, .vsp3 CAD files, and interactive 3D .stl/.obj meshes back
to VS Code Windows Web Edition on any OS/Wi-Fi.

Cloud (Hugging Face Spaces / Docker):
  PORT=7860 PUBLIC_BRIDGE=1 python3 suave_bridge.py --host 0.0.0.0 --port 7860

Local (with Bearer token protection):
  python3 suave_bridge.py --port 8765
"""

import argparse
import base64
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
MAX_ARTIFACT_BYTES = 18 * 1024 * 1024  # 18 MB per file

RUNNER_WRAPPER = r"""
import sys, os, io, re, json, base64, builtins, traceback, warnings, types, collections, collections.abc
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

# Ensure both `import openvsp as vsp` and `import vsp` work seamlessly for SUAVE 2.5.2
_vsp_mod = None
try:
    import openvsp as _vsp_mod
    sys.modules.setdefault("vsp", _vsp_mod)
except ImportError:
    try:
        import vsp as _vsp_mod
        sys.modules.setdefault("openvsp", _vsp_mod)
    except ImportError:
        _vsp_mod = None

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

_plots = []
def _capture_plots():
    for fnum in list(plt.get_fignums()):
        fig = plt.figure(fnum)
        buf = io.BytesIO()
        title = fig._suptitle.get_text() if getattr(fig, "_suptitle", None) else ""
        if not title and fig.axes:
            title = fig.axes[0].get_title() or f"Figure {fnum}"
        fig.savefig(buf, format="png", dpi=130, bbox_inches="tight", facecolor="white")
        buf.seek(0)
        _plots.append({
            "title": title or f"Figure {fnum}",
            "dataUrl": "data:image/png;base64," + base64.b64encode(buf.read()).decode("ascii")
        })
        plt.close(fig)

plt.show = lambda *a, **kw: _capture_plots()

work_dir = sys.argv[1]
script_file = sys.argv[2]
plots_out = sys.argv[3]
run_dir = os.path.dirname(script_file) or work_dir

for _p in (run_dir, work_dir, os.path.join(work_dir, "Vehicles"), "/opt/suave", "/opt/suave/Vehicles"):
    if _p and os.path.isdir(_p) and _p not in sys.path:
        sys.path.insert(0, _p)

_orig_open = builtins.open
def _suave_open(file, *args, **kwargs):
    try:
        return _orig_open(file, *args, **kwargs)
    except FileNotFoundError:
        if isinstance(file, (str, os.PathLike)):
            s = os.fspath(file).replace("\\", "/")
            m = re.search(r"(?:^|/)Vehicles/+(.+)$", s)
            if m:
                for base in (os.path.join(work_dir, "Vehicles"), "/opt/suave/Vehicles"):
                    cand = os.path.join(base, m.group(1))
                    if os.path.exists(cand):
                        return _orig_open(cand, *args, **kwargs)
        raise
builtins.open = _suave_open

os.chdir(run_dir)
with open(script_file, "r", encoding="utf-8") as fh:
    code = fh.read()

exit_code = 0
try:
    exec(compile(code, script_file, "exec"), {"__name__": "__main__", "__file__": script_file})
    _capture_plots()

    # If OpenVSP C++ built geometry in memory and script did not export an .stl yet, auto-export 3D preview!
    if _vsp_mod is not None:
        try:
            geoms = _vsp_mod.FindGeoms()
            has_stl = any(f.lower().endswith((".stl", ".obj")) for f in os.listdir(run_dir))
            if geoms and not has_stl:
                _vsp_mod.Update()
                _vsp_mod.ExportFile(os.path.join(run_dir, "openvsp_model.stl"), _vsp_mod.SET_ALL, _vsp_mod.EXPORT_STL)
        except Exception:
            pass
except SystemExit as se:
    exit_code = int(se.code) if isinstance(se.code, int) else 0
except Exception:
    traceback.print_exc()
    exit_code = 1

with open(plots_out, "w", encoding="utf-8") as pf:
    json.dump(_plots, pf)
sys.exit(exit_code)
"""


def get_runtime_info():
    info = {
        "ok": True,
        "python": sys.version.split()[0],
        "executable": sys.executable,
        "suave_version": "2.5.2" if (SUAVE_ZIP.exists() or Path("/opt/suave/SUAVE").exists()) else "not detected",
        "openvsp_version": None,
        "vspaero_available": bool(shutil.which("vspaero")),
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
    except Exception:
        pass
    for modname in ("openvsp", "vsp"):
        try:
            vmod = __import__(modname)
            info["openvsp_version"] = vmod.GetVSPVersion() if hasattr(vmod, "GetVSPVersion") else "3.x"
            break
        except Exception:
            continue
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

    def _send_html(self, status, html):
        body = html.encode("utf-8")
        self.send_response(status)
        self._cors_headers()
        self.send_header("Content-Type", "text/html; charset=utf-8")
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
        if self.path in ("/", "/index.html"):
            info = get_runtime_info()
            vsp_badge = f"OpenVSP C++ {info['openvsp_version']}" if info["openvsp_version"] else "OpenVSP C++ not installed"
            self._send_html(200, f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>SUAVE 2.5.2 + OpenVSP C++ Cloud Engine</title>
<style>body{{font-family:'Segoe UI',system-ui,sans-serif;background:#181818;color:#e0e0e0;padding:40px;max-width:720px;margin:0 auto;line-height:1.6}}
.card{{background:#222;border:1px solid #333;border-radius:8px;padding:24px}}
.ok{{color:#73c991;font-weight:700}} code{{background:#303030;padding:2px 6px;border-radius:4px}}</style></head>
<body><div class="card">
<h2>&#9992; SUAVE 2.5.2 + NASA OpenVSP C++ Cloud Backend</h2>
<p>Status: <span class="ok">ONLINE</span></p>
<ul>
  <li><strong>Python:</strong> {info['python']}</li>
  <li><strong>SUAVE:</strong> {info['suave_version']}</li>
  <li><strong>OpenVSP C++ API:</strong> {vsp_badge}</li>
  <li><strong>VSPAERO Solver:</strong> {'Available' if info['vspaero_available'] else 'Not on PATH'}</li>
  <li><strong>Auth:</strong> {'Bearer Token Protected' if self.token else 'Public Access Enabled'}</li>
</ul>
<p>Connect this URL inside <strong>VS Code Windows Web</strong> &rarr; Status Bar <code>&#9992; SUAVE 2.5.2</code> &rarr; <em>Connect OpenVSP C++ / Cloud Bridge...</em></p>
</div></body></html>""")
            return
        if self.path == "/api/health":
            if not self._check_auth():
                return
            self._send_json(200, get_runtime_info())
            return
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

        tmp_dir = Path(tempfile.mkdtemp(prefix="suave_vsp_run_"))
        try:
            # Unpack official SUAVE 2.5.2 zip if not pre-installed in /opt/suave
            if SUAVE_ZIP.exists() and not Path("/opt/suave/SUAVE").exists():
                with zipfile.ZipFile(SUAVE_ZIP, "r") as zf:
                    zf.extractall(tmp_dir)
                psc_file = tmp_dir / "SUAVE/Methods/Aerodynamics/AERODAS/post_stall_coefficients.py"
                if psc_file.exists():
                    t = psc_file.read_text(encoding="utf-8")
                    if "[alpha>=(92.0*Units.deg)]" in t:
                        psc_file.write_text(t.replace("[alpha>=(92.0*Units.deg)]", "alpha>=(92.0*Units.deg)"), encoding="utf-8")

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
                timeout=180,
                env=env,
            )
            elapsed_ms = (time.perf_counter() - t0) * 1000.0

            plots = []
            if plots_file.exists():
                try:
                    plots = json.loads(plots_file.read_text(encoding="utf-8"))
                except Exception:
                    plots = []

            # Collect generated 3D meshes (.stl, .obj) and CAD outputs (.vsp3, .igs, .stp)
            models3d = []
            artifacts = []
            search_dirs = {target_script.parent, tmp_dir}
            seen = set()
            for sdir in search_dirs:
                if not sdir.exists():
                    continue
                for p in sorted(sdir.iterdir()):
                    if not p.is_file() or p.name in seen:
                        continue
                    low = p.name.lower()
                    if p.stat().st_size > MAX_ARTIFACT_BYTES:
                        continue
                    if low.endswith((".stl", ".obj")):
                        seen.add(p.name)
                        models3d.append({
                            "name": p.name,
                            "base64": base64.b64encode(p.read_bytes()).decode("ascii")
                        })
                    elif low.endswith((".vsp3", ".igs", ".stp")):
                        seen.add(p.name)
                        artifacts.append({
                            "name": p.name,
                            "base64": base64.b64encode(p.read_bytes()).decode("ascii")
                        })

            info = get_runtime_info()
            self._send_json(200, {
                "exitCode": proc.returncode,
                "stdout": proc.stdout,
                "stderr": proc.stderr,
                "plots": plots,
                "models3d": models3d,
                "artifacts": artifacts,
                "elapsedMs": round(elapsed_ms, 1),
                "suaveVersion": info.get("suave_version", "2.5.2"),
                "openvspVersion": info.get("openvsp_version"),
            })
        except subprocess.TimeoutExpired:
            self._send_json(408, {"error": "Execution timed out (180s limit)."})
        finally:
            shutil.rmtree(tmp_dir, ignore_errors=True)


def main():
    default_port = int(os.environ.get("PORT", "8765"))
    default_host = "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1"

    parser = argparse.ArgumentParser(description="SUAVE 2.5.2 + OpenVSP C++ Bridge Server")
    parser.add_argument("--host", default=default_host, help="Bind address")
    parser.add_argument("--port", type=int, default=default_port, help="Port")
    parser.add_argument("--token", default=os.environ.get("AUTH_TOKEN", ""), help="Bearer auth token")
    parser.add_argument("--public", action="store_true", default=os.environ.get("PUBLIC_BRIDGE", "") == "1", help="Disable auth token (for public cloud demos)")
    args = parser.parse_args()

    token = "" if args.public else (args.token or secrets.token_urlsafe(18))
    SuaveBridgeHandler.token = token

    info = get_runtime_info()
    server = ThreadingHTTPServer((args.host, args.port), SuaveBridgeHandler)
    print("=" * 66)
    print("  SUAVE 2.5.2 + NASA OpenVSP C++ Bridge Server")
    print("=" * 66)
    print(f"  Python      : {info['python']} ({sys.executable})")
    print(f"  SUAVE       : {info['suave_version']}")
    print(f"  OpenVSP C++ : {info['openvsp_version'] or 'Not installed (SUAVE-only mode)'}")
    print(f"  VSPAERO     : {'Available' if info['vspaero_available'] else 'Not found'}")
    print(f"  Bridge URL  : http://{args.host}:{args.port}")
    print(f"  Auth Token  : {token if token else '(Public mode — no token required)'}")
    print("=" * 66)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBridge server stopped.")


if __name__ == "__main__":
    main()
