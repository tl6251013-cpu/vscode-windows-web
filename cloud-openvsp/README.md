---
title: SUAVE 2.5.2 + OpenVSP C++ Cloud Backend
emoji: ✈️
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# SUAVE 2.5.2 + NASA OpenVSP C++ Cloud Backend (Option 2B)

This Docker container runs **official SUAVE 2.5.2** (`suavecode/SUAVE@2.5.2`) together with **official NASA OpenVSP C++ Python API (`openvsp` / `vsp`) + `vspaero`** over HTTPS, allowing **any Windows, macOS, or Linux computer on any Wi-Fi** to execute real OpenVSP C++ geometry & aerodynamic workflows directly from **VS Code Windows Web**:

👉 **https://tl6251013-cpu.github.io/vscode-windows-web/**

## Deploy Free 24/7 on Hugging Face Spaces (3 Steps)
1. Create a free account at https://huggingface.co and click **New Space** → choose **Docker (Blank)** → **CPU basic (2 vCPU · 16 GB RAM · Free)**.
2. Upload the files in this `cloud-openvsp/` folder (`Dockerfile`, `suave_bridge.py`, `README.md`) to your Space.
   - *(Optional security: in Space **Settings → Variables and secrets**, set `PUBLIC_BRIDGE=0` and add a secret `AUTH_TOKEN=your-password` if you want password protection.)*
3. Wait for the Space Docker build to turn **Running**, then copy your Space direct URL (`https://<your-hf-username>-<space-name>.hf.space`), open **VS Code Windows Web**, click **`✈ SUAVE 2.5.2`** on the bottom Status Bar → **Connect OpenVSP C++ / Cloud Bridge...** → paste the URL!

## Or Run Locally / on Any VPS with Docker
```bash
docker compose up --build
```
Then connect VS Code Windows Web to `http://127.0.0.1:7860`!
