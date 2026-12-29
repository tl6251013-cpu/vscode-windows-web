# Visual Studio Code — Windows Web Edition + Official SUAVE 2.5.2

A full-featured web replica of **Visual Studio Code for Windows** with **official Stanford SUAVE 2.5.2** (`suavecode/SUAVE` tag `2.5.2`, commit `6554d2b3d1e7c2f1d4ba572aec99e1fd69d34a93`) integrated directly into the browser — **runs on every computer and any Wi-Fi network** without local installation!

## Live Web IDE (Works on Any Computer / Wi-Fi)
👉 **https://tl6251013-cpu.github.io/vscode-windows-web/**

## Official SUAVE 2.5.2 Aerospace Integration
- **100% Exact Official Source Code & Formulas**: Bundles all **890 unmodified files** from `suavecode/SUAVE@2.5.2` (`trunk/SUAVE` + `regression/scripts/Vehicles` & Airfoils) in `assets/suave-2.5.2.zip`.
- **In-Browser SUAVE 2.5.2 Runtime (Default — Works Across All Wi-Fi Networks)**: Powered by Pyodide WebAssembly (Python 3.12 + NumPy 1.26.4 + SciPy 1.13.1 + Matplotlib + scikit-learn). Press **F5** on any `.py` file or run `python suave_projects/mission_B737.py` in the integrated Windows Terminal!
- **SUAVE Plots Viewer**: Automatically captures high-DPI Matplotlib charts (`plot_altitude_sfc_weight`, `plot_flight_conditions`, `plot_aerodynamic_coefficients`, `plot_drag_components`, etc.) into a split VS Code viewer tab with PNG download.
- **890-File Official SUAVE 2.5.2 Source Browser**: Search and inspect every official SUAVE 2.5.2 formula file directly in Monaco Editor from Explorer (`SUAVE 2.5.2 SOURCE (890)`).
- **Optional Native / Remote Bridge (`server/suave_bridge.py`)**: Connect your local Conda `suave252` environment (locally or across Wi-Fi via Cloudflare Tunnel with Bearer Token security) from the Status Bar (`✈ SUAVE 2.5.2`).

## Running the Optional Native Bridge Server
```bash
conda activate suave252
python server/suave_bridge.py --port 8765
```
To share your local Conda `suave252` machine across other Wi-Fi networks:
```bash
cloudflared tunnel --url http://127.0.0.1:8765
```
Then click **✈ SUAVE 2.5.2** on the VS Code Status Bar → **Connect Native / Remote SUAVE Bridge...** and paste the URL + Auth Token.
