# Visual Studio Code — Windows Web Edition + SUAVE 2.5.2 + OpenVSP C++

A full-featured web replica of **Visual Studio Code for Windows** with:
- **Official Stanford SUAVE 2.5.2** (`suavecode/SUAVE` tag `2.5.2`, commit `6554d2b3d1e7c2f1d4ba572aec99e1fd69d34a93`) running directly in browser WebAssembly on **every computer & any Wi-Fi network**!
- **Interactive OpenVSP / SUAVE 3D WebGL CAD Viewer** (`.stl` / `.obj` rendering, Iso/Top/Side/Front views, Shaded/Wireframe/X-Ray, `.vsp3` & `.stl` download).
- **Option 2B: Official NASA OpenVSP C++ Cloud Backend (`cloud-openvsp/`)** — turnkey Ubuntu 24.04 Docker image compiling real NASA **OpenVSP C++ Python API (`openvsp` / `vsp`) + `vspaero` + SUAVE 2.5.2** for free 24/7 hosting on **Hugging Face Spaces** so any Windows/Mac/Linux browser can run native OpenVSP C++ with zero local install!

## Live Web IDE (Works on Any Computer / Wi-Fi)
👉 **https://tl6251013-cpu.github.io/vscode-windows-web/**

## Deploy the Free 24/7 OpenVSP C++ Cloud Backend (Option 2B)
1. Go to https://huggingface.co/new-space and create a **Docker (Blank)** Space on **CPU basic (Free — 2 vCPU, 16 GB RAM)**.
2. Upload the contents of [`cloud-openvsp/`](./cloud-openvsp/) (`Dockerfile`, `suave_bridge.py`, `README.md`) to your Space.
3. Once the Space shows **Running**, copy its URL (`https://<your-username>-<space-name>.hf.space`), open the Web IDE above, click **`✈ SUAVE 2.5.2 + 3D (WASM)`** on the bottom-right Status Bar → **Connect OpenVSP C++ / Cloud Bridge (Option 2B)...** → paste the URL and click **Connect**.
4. Run `suave_projects/openvsp_B737_3d.py` (`F5`) — executes native C++ `SUAVE.Input_Output.OpenVSP.write()`, `vsp.ComputeCompGeom()`, and exports `Boeing_737.vsp3` + `Boeing_737.stl` right into the interactive 3D Viewer!
