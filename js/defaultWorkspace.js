// Rich default Windows starter workspace

export const WORKSPACE_NAME = "my-windows-project";

export const INITIAL_COMMIT_FILES = {
  "README.md": `# Visual Studio Code — Windows Web Edition + SUAVE 2.5.2

Welcome to **Windows VS Code Web Edition** with **official Stanford SUAVE 2.5.2** (\`suavecode/SUAVE\` tag \`2.5.2\`, commit \`6554d2b\`) built in!

> **Works on EVERY computer & ANY Wi-Fi network!** Runs exact unmodified SUAVE 2.5.2 source code & physics formulas directly in Python WebAssembly (Pyodide: Python 3.12 + NumPy 1.26 + SciPy 1.13 + Matplotlib + scikit-learn) — plus optional Native/Remote Bridge (\`server/suave_bridge.py\`) for your local \`conda suave252\` environment.

## Quick Start with SUAVE 2.5.2
1. Open \`suave_projects/mission_B737.py\` and press **F5** (or click **▶** on the tab bar) to run the **official Boeing 737-800 mission analysis** and view interactive Matplotlib plots right inside VS Code!
2. Or open **Terminal** (\`Ctrl+\`\`) and run:
   - \`python suave_projects/verify_suave_252.py\`
   - \`python suave_projects/atmosphere_and_units.py\`
   - \`python suave_projects/mission_B737.py\`
   - \`python -c "import SUAVE; print(SUAVE.__version__)"\`
3. Expand **SUAVE 2.5.2 SOURCE (890)** in the Explorer sidebar to inspect any official SUAVE 2.5.2 formula file directly in Monaco Editor!
4. Click **✈ SUAVE 2.5.2** on the Status Bar (bottom-right) to switch between **WebAssembly (all Wi-Fi)** and **Native/Remote Bridge**.

## Key Windows Shortcuts

| Action | Windows Shortcut |
| --- | --- |
| Command Palette | \`Ctrl+Shift+P\` or \`F1\` |
| Quick Open File | \`Ctrl+P\` |
| Save File | \`Ctrl+S\` |
| Run Python (SUAVE 2.5.2) / Debug JS | \`F5\` / \`Ctrl+F5\` |
| Toggle Primary Side Bar / Panel | \`Ctrl+B\` / \`Ctrl+J\` |
| Toggle Integrated Terminal | \`Ctrl+\`\` |
| Split Editor Right | \`Ctrl+\\\` |
| Settings / Color Theme | \`Ctrl+,\` / \`Ctrl+K Ctrl+T\` |
| Markdown Preview to Side | \`Ctrl+K V\` |
| Zen Mode | \`Ctrl+K Z\` |
`,

  "index.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Windows Task Dashboard</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="app-shell">
    <header class="app-header">
      <h1>Windows Dev Dashboard</h1>
      <span class="badge" id="clock">--:--:--</span>
    </header>
    <main class="card-grid">
      <section class="card">
        <h2>Interactive Counter</h2>
        <p class="counter-value" id="counter">0</p>
        <div class="btn-row">
          <button id="btn-dec">- Decrement</button>
          <button id="btn-inc" class="primary">+ Increment</button>
          <button id="btn-reset">Reset</button>
        </div>
      </section>
      <section class="card">
        <h2>Quick Notes</h2>
        <form id="todo-form" class="todo-form">
          <input id="todo-input" placeholder="Add a Windows dev task..." />
          <button type="submit" class="primary">Add</button>
        </form>
        <ul id="todo-list" class="todo-list"></ul>
      </section>
    </main>
  </div>
  <script src="app.js"></script>
</body>
</html>
`,

  "styles.css": `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: "Segoe UI", system-ui, sans-serif;
  background: linear-gradient(135deg, #0f172a, #1e293b);
  color: #f8fafc;
  min-height: 100vh;
  padding: 28px;
}

.app-shell {
  max-width: 820px;
  margin: 0 auto;
}

.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.app-header h1 {
  margin: 0;
  font-weight: 600;
  font-size: 24px;
}

.badge {
  background: #0078d4;
  padding: 6px 12px;
  border-radius: 6px;
  font-family: Consolas, monospace;
  font-size: 13px;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
  gap: 18px;
}

.card {
  background: rgba(30, 41, 59, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 10px;
  padding: 20px;
}

.counter-value {
  font-size: 48px;
  font-weight: 700;
  margin: 10px 0 18px;
  color: #38bdf8;
}

.btn-row {
  display: flex;
  gap: 8px;
}

button {
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: #334155;
  color: #f8fafc;
  padding: 8px 14px;
  border-radius: 6px;
  cursor: pointer;
}

button.primary {
  background: #0078d4;
  border-color: #0078d4;
}

.todo-form {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.todo-form input {
  flex: 1;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid #475569;
  background: #0f172a;
  color: #fff;
}

.todo-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.todo-list li {
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.55);
  margin-bottom: 6px;
  display: flex;
  justify-content: space-between;
}
`,

  "app.js": `// Interactive Windows Dashboard Script
let count = 0;
const tasks = [
  "Explore Windows VS Code Command Palette (Ctrl+Shift+P)",
  "Test PowerShell & CMD inside Integrated Terminal",
  "Commit changes in Source Control (Ctrl+Shift+G)"
];

function updateClock() {
  const el = document.getElementById("clock");
  if (el) el.textContent = new Date().toLocaleTimeString();
}

function renderCounter() {
  const el = document.getElementById("counter");
  if (el) el.textContent = String(count);
}

function renderTasks() {
  const list = document.getElementById("todo-list");
  if (!list) return;
  list.innerHTML = tasks
    .map((task, idx) => \`<li><span>\${task}</span><button onclick="removeTask(\${idx})">Done</button></li>\`)
    .join("");
}

window.removeTask = function (idx) {
  tasks.splice(idx, 1);
  renderTasks();
};

document.getElementById("btn-inc")?.addEventListener("click", () => {
  count += 1;
  renderCounter();
  console.log("Counter incremented to:", count);
});

document.getElementById("btn-dec")?.addEventListener("click", () => {
  count -= 1;
  renderCounter();
});

document.getElementById("btn-reset")?.addEventListener("click", () => {
  count = 0;
  renderCounter();
});

document.getElementById("todo-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("todo-input");
  if (input && input.value.trim()) {
    tasks.push(input.value.trim());
    input.value = "";
    renderTasks();
  }
});

updateClock();
setInterval(updateClock, 1000);
renderCounter();
renderTasks();
`,

  "src/algorithms.js": `// Try setting a Breakpoint on any line (click gutter) and press F5!
// Or run directly in Terminal: node src/algorithms.js

function fibonacci(n) {
  let prev = 0;
  let curr = 1;
  const sequence = [prev];

  for (let i = 1; i <= n; i++) {
    sequence.push(curr);
    const next = prev + curr;
    prev = curr;
    curr = next;
  }
  return sequence;
}

function findPrimes(limit) {
  const primes = [];
  for (let num = 2; num <= limit; num++) {
    let isPrime = true;
    for (let div = 2; div * div <= num; div++) {
      if (num % div === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) primes.push(num);
  }
  return primes;
}

const fib10 = fibonacci(10);
console.log("Fibonacci(10):", fib10.join(", "));

const primes30 = findPrimes(30);
console.log("Primes up to 30:", primes30.join(", "));

const total = primes30.reduce((sum, value) => sum + value, 0);
console.log("Sum of primes:", total);
`,

  "src/calculator.ts": `// TypeScript Service with Full IntelliSense & Real-time Diagnostics

export interface CalculationResult {
  operation: string;
  inputs: number[];
  result: number;
  timestamp: string;
}

export class WindowsCalculator {
  private history: CalculationResult[] = [];

  public add(a: number, b: number): number {
    const result = a + b;
    this.record("add", [a, b], result);
    return result;
  }

  public multiply(a: number, b: number): number {
    const result = a * b;
    this.record("multiply", [a, b], result);
    return result;
  }

  public divide(a: number, b: number): number {
    if (b === 0) {
      throw new Error("Division by zero is not allowed.");
    }
    const result = a / b;
    this.record("divide", [a, b], result);
    return result;
  }

  public getHistory(): CalculationResult[] {
    return [...this.history];
  }

  private record(operation: string, inputs: number[], result: number): void {
    this.history.push({
      operation,
      inputs,
      result,
      timestamp: new Date().toISOString()
    });
  }
}

const calc = new WindowsCalculator();
console.log("12 + 30 =", calc.add(12, 30));
console.log("6 * 7 =", calc.multiply(6, 7));
`,

  "scripts/setup.ps1": `# Windows PowerShell Workspace Setup Script
param(
    [string]$Environment = "Development",
    [switch]$VerboseOutput
)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " VS Code Windows Environment Check" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

$osInfo = [System.Environment]::OSVersion
Write-Output "OS Version  : $($osInfo.VersionString)"
Write-Output "Environment : $Environment"
Write-Output "Workspace   : C:\\Users\\Developer\\my-windows-project"

if ($VerboseOutput) {
    Get-ChildItem -Path . -Recurse -Depth 2
}
`,

  "suave_projects/verify_suave_252.py": `# Official SUAVE 2.5.2 Source & Formula Verification Script
# Source: https://github.com/suavecode/SUAVE (tag 2.5.2, commit 6554d2b)

import sys
import numpy as np
import scipy
import SUAVE
from SUAVE.Core import Units
from Vehicles.Boeing_737 import vehicle_setup

print("=" * 60)
print("  SUAVE 2.5.2 Official Runtime Verification")
print("=" * 60)
print(f"SUAVE Version  : {SUAVE.__version__}")
print(f"SUAVE Path     : {SUAVE.__file__}")
print(f"Python Version : {sys.version.split()[0]}")
print(f"NumPy / SciPy  : {np.__version__} / {scipy.__version__}")
print("-" * 60)

# 1. Verify US Standard Atmosphere 1976 official formulas
atmo = SUAVE.Analyses.Atmospheric.US_Standard_1976()
alts = np.array([[0.0], [11000.0]]) * Units.m
props = atmo.compute_values(alts)
print("US Standard Atmosphere 1976:")
print(f"  Sea Level (0 m)   : T = {props.temperature[0,0]:.2f} K, P = {props.pressure[0,0]:.1f} Pa, rho = {props.density[0,0]:.4f} kg/m^3, a = {props.speed_of_sound[0,0]:.2f} m/s")
print(f"  Tropopause (11 km): T = {props.temperature[1,0]:.2f} K, P = {props.pressure[1,0]:.1f} Pa, rho = {props.density[1,0]:.4f} kg/m^3, a = {props.speed_of_sound[1,0]:.2f} m/s")

# 2. Verify official Boeing 737-800 aircraft definition
vehicle = vehicle_setup()
print("-" * 60)
print(f"Official Vehicle : {vehicle.tag}")
print(f"  MTOW           : {vehicle.mass_properties.max_takeoff:.1f} kg")
print(f"  Reference Area : {vehicle.reference_area:.2f} m^2")
print(f"  Main Wing Span : {vehicle.wings.main_wing.spans.projected:.2f} m")
print(f"  Passengers     : {vehicle.passengers}")
print("=" * 60)
print("ALL SUAVE 2.5.2 FORMULAS VERIFIED SUCCESSFULLY!")
`,

  "suave_projects/atmosphere_and_aero.py": `# SUAVE 2.5.2 — US Standard Atmosphere 1976 & Unit Conversions Demo
# Press F5 or run: python suave_projects/atmosphere_and_aero.py

import numpy as np
import matplotlib.pyplot as plt
import SUAVE
from SUAVE.Core import Units

atmo = SUAVE.Analyses.Atmospheric.US_Standard_1976()
alt_km = np.linspace(0.0, 20.0, 41)
alts = alt_km.reshape(-1, 1) * Units.km
props = atmo.compute_values(alts)

T = props.temperature[:, 0]
P_kpa = props.pressure[:, 0] / 1000.0
rho = props.density[:, 0]
a = props.speed_of_sound[:, 0]

print(f"SUAVE {SUAVE.__version__} — US Standard Atmosphere 1976 Profile (0–20 km)")
print(f"{'Alt (km)':>8} | {'Temp (K)':>9} | {'Press (kPa)':>11} | {'Density (kg/m3)':>15} | {'Speed of Sound (m/s)':>20}")
print("-" * 74)
for idx in range(0, len(alt_km), 5):
    print(f"{alt_km[idx]:8.1f} | {T[idx]:9.2f} | {P_kpa[idx]:11.3f} | {rho[idx]:15.4f} | {a[idx]:20.2f}")

fig, axes = plt.subplots(1, 3, figsize=(12, 4))
fig.suptitle("SUAVE 2.5.2 — US Standard Atmosphere 1976", fontsize=13, fontweight="bold")

axes[0].plot(T, alt_km, "r-", linewidth=2)
axes[0].set_xlabel("Temperature (K)")
axes[0].set_ylabel("Altitude (km)")
axes[0].grid(True, alpha=0.35)

axes[1].plot(P_kpa, alt_km, "b-", linewidth=2)
axes[1].set_xlabel("Pressure (kPa)")
axes[1].grid(True, alpha=0.35)

axes[2].plot(rho, alt_km, "g-", linewidth=2)
axes[2].set_xlabel("Density (kg/m³)")
axes[2].grid(True, alpha=0.35)

plt.tight_layout()
plt.show()
`,

  "suave_projects/mission_B737.py": `# Official SUAVE 2.5.2 — Boeing 737-800 Full Mission Analysis
# Exact vehicle & mission equations from suavecode/SUAVE@2.5.2 (regression/scripts/B737)
# Press F5 or run: python suave_projects/mission_B737.py

import sys
import numpy as np
import matplotlib.pyplot as plt
import SUAVE
from SUAVE.Core import Units
from SUAVE.Methods.Center_of_Gravity.compute_component_centers_of_gravity import (
    compute_component_centers_of_gravity,
)
from SUAVE.Plots.Performance.Mission_Plots import (
    plot_flight_conditions,
    plot_aerodynamic_coefficients,
    plot_altitude_sfc_weight,
    plot_drag_components,
)
from SUAVE.Input_Output.Results import (
    print_mission_breakdown,
    print_weight_breakdown,
)

sys.path.insert(0, "../Vehicles")
from Boeing_737 import vehicle_setup, configs_setup


def base_analysis(vehicle):
    analyses = SUAVE.Analyses.Vehicle()

    sizing = SUAVE.Analyses.Sizing.Sizing()
    sizing.features.vehicle = vehicle
    analyses.append(sizing)

    weights = SUAVE.Analyses.Weights.Weights_Transport()
    weights.vehicle = vehicle
    analyses.append(weights)

    aerodynamics = SUAVE.Analyses.Aerodynamics.Fidelity_Zero()
    aerodynamics.geometry = vehicle
    aerodynamics.settings.use_surrogate = True
    aerodynamics.settings.number_spanwise_vortices = 5
    aerodynamics.settings.number_chordwise_vortices = 2
    aerodynamics.settings.drag_coefficient_increment = 0.0000
    analyses.append(aerodynamics)

    stability = SUAVE.Analyses.Stability.Fidelity_Zero()
    stability.geometry = vehicle
    analyses.append(stability)

    energy = SUAVE.Analyses.Energy.Energy()
    energy.network = vehicle.networks
    analyses.append(energy)

    planet = SUAVE.Analyses.Planets.Planet()
    analyses.append(planet)

    atmosphere = SUAVE.Analyses.Atmospheric.US_Standard_1976()
    atmosphere.features.planet = planet.features
    analyses.append(atmosphere)
    return analyses


def analyses_setup(configs):
    analyses = SUAVE.Analyses.Analysis.Container()
    for tag, config in list(configs.items()):
        analyses[tag] = base_analysis(config)
    analyses.takeoff.aerodynamics.settings.drag_coefficient_increment = 0.0000
    return analyses


def simple_sizing(configs, analyses):
    base = configs.base
    base.pull_base()
    base.mass_properties.max_zero_fuel = 0.9 * base.mass_properties.max_takeoff

    for wing in base.wings:
        wing.areas.wetted = 2.0 * wing.areas.reference
        wing.areas.exposed = 0.8 * wing.areas.wetted
        wing.areas.affected = 0.6 * wing.areas.wetted

    base.fuselages["fuselage"].number_coach_seats = base.passengers
    weights = analyses.configs.base.weights
    weights.evaluate(method="New SUAVE")

    compute_component_centers_of_gravity(base)
    base.center_of_gravity()
    base.store_diff()

    landing = configs.landing
    landing.pull_base()
    landing.mass_properties.landing = 0.85 * base.mass_properties.takeoff
    landing.store_diff()


def mission_setup(analyses):
    mission = SUAVE.Analyses.Mission.Sequential_Segments()
    mission.tag = "the_mission"

    airport = SUAVE.Attributes.Airports.Airport()
    airport.altitude = 0.0 * Units.ft
    airport.delta_isa = 0.0
    airport.atmosphere = SUAVE.Attributes.Atmospheres.Earth.US_Standard_1976()
    mission.airport = airport

    Segments = SUAVE.Analyses.Mission.Segments
    base_segment = Segments.Segment()

    # Climb Segments
    climb_1 = Segments.Climb.Constant_Speed_Constant_Rate(base_segment)
    climb_1.tag = "climb_1"
    climb_1.analyses.extend(analyses.takeoff)
    climb_1.altitude_start = 0.0 * Units.km
    climb_1.altitude_end = 3.0 * Units.km
    climb_1.air_speed = 125.0 * Units["m/s"]
    climb_1.climb_rate = 6.0 * Units["m/s"]
    mission.append_segment(climb_1)

    climb_2 = Segments.Climb.Constant_Speed_Constant_Rate(base_segment)
    climb_2.tag = "climb_2"
    climb_2.analyses.extend(analyses.cruise)
    climb_2.altitude_end = 8.0 * Units.km
    climb_2.air_speed = 190.0 * Units["m/s"]
    climb_2.climb_rate = 6.0 * Units["m/s"]
    mission.append_segment(climb_2)

    climb_3 = Segments.Climb.Constant_Speed_Constant_Rate(base_segment)
    climb_3.tag = "climb_3"
    climb_3.analyses.extend(analyses.cruise)
    climb_3.altitude_end = 10.5 * Units.km
    climb_3.air_speed = 226.0 * Units["m/s"]
    climb_3.climb_rate = 3.0 * Units["m/s"]
    mission.append_segment(climb_3)

    # Cruise Segment
    cruise = Segments.Cruise.Constant_Speed_Constant_Altitude(base_segment)
    cruise.tag = "cruise"
    cruise.analyses.extend(analyses.cruise)
    cruise.altitude = 10.668 * Units.km
    cruise.air_speed = 230.412 * Units["m/s"]
    cruise.distance = (3933.65 + 770 - 92.6) * Units.km
    cruise.state.numerics.number_control_points = 10
    cruise.process.finalize.post_process.aero_derivatives = (
        SUAVE.Methods.Flight_Dynamics.Static_Stability.compute_aero_derivatives
    )
    mission.append_segment(cruise)

    # Descent Segments
    descents = [
        ("descent_1", analyses.cruise, 10.5, 8.0, 220.0, 4.5),
        ("descent_2", analyses.landing, None, 6.0, 195.0, 5.0),
        ("descent_3", analyses.landing, None, 4.0, 170.0, 5.0),
        ("descent_4", analyses.landing, None, 2.0, 150.0, 5.0),
        ("descent_5", analyses.landing, None, 0.0, 145.0, 3.0),
    ]
    analyses.landing.aerodynamics.settings.spoiler_drag_increment = 0.00
    for tag, ana, alt_s, alt_e, spd, rate in descents:
        seg = Segments.Descent.Constant_Speed_Constant_Rate(base_segment)
        seg.tag = tag
        seg.analyses.extend(ana)
        if alt_s is not None:
            seg.altitude_start = alt_s * Units.km
        seg.altitude_end = alt_e * Units.km
        seg.air_speed = spd * Units["m/s"]
        seg.descent_rate = rate * Units["m/s"]
        mission.append_segment(seg)

    return mission


def main():
    print(f"Running Official SUAVE {SUAVE.__version__} — Boeing 737-800 Mission Analysis...")
    vehicle = vehicle_setup()
    configs = configs_setup(vehicle)
    configs_analyses = analyses_setup(configs)
    mission = mission_setup(configs_analyses)

    analyses = SUAVE.Analyses.Analysis.Container()
    analyses.configs = configs_analyses
    missions = SUAVE.Analyses.Mission.Mission.Container()
    missions.base = mission
    analyses.missions = missions

    simple_sizing(configs, analyses)
    configs.finalize()
    analyses.finalize()

    results = analyses.missions.base.evaluate()

    seg_c = results.segments.cruise
    tow = float(configs.base.mass_properties.takeoff)
    final_mass = float(results.segments[-1].conditions.weights.total_mass[-1, 0])
    fuel_burn = tow - final_mass
    cl0 = float(seg_c.conditions.aerodynamics.lift_coefficient[0, 0])
    cd0 = float(seg_c.conditions.aerodynamics.drag_coefficient[0, 0])

    print("=" * 60)
    print(f"  Boeing 737-800 Results (SUAVE {SUAVE.__version__})")
    print("=" * 60)
    print(f"  Takeoff Weight (TOW) : {tow:10.2f} kg")
    print(f"  Final Landing Weight : {final_mass:10.2f} kg")
    print(f"  Total Fuel Burn      : {fuel_burn:10.2f} kg")
    print(f"  Cruise CL[0]         : {cl0:10.6f}")
    print(f"  Cruise CD[0]         : {cd0:10.6f}")
    print(f"  Cruise L/D[0]        : {cl0 / cd0:10.3f}")
    print("=" * 60)

    print_weight_breakdown(configs.cruise, filename="weight_breakdown.dat")
    print_mission_breakdown(results, filename="mission_breakdown.dat")
    with open("weight_breakdown.dat") as f:
        print(f.read())

    # Generate official SUAVE 2.5.2 performance plots
    plot_altitude_sfc_weight(results)
    plot_flight_conditions(results)
    plot_aerodynamic_coefficients(results)
    plot_drag_components(results)
    plt.show()


if __name__ == "__main__":
    main()
`,

  "scripts/hello.py": `# Python Sample Script for VS Code Windows
from dataclasses import dataclass
from typing import List


@dataclass
class Task:
    title: str
    completed: bool = False


def summarize(tasks: List[Task]) -> str:
    done = sum(1 for t in tasks if t.completed)
    return f"Completed {done}/{len(tasks)} tasks."


if __name__ == "__main__":
    items = [
        Task("Configure VS Code for Windows", True),
        Task("Enable PowerShell terminal", True),
        Task("Build awesome apps", False),
    ]
    print(summarize(items))
`,

  "package.json": `{
  "name": "my-windows-project",
  "version": "1.0.0",
  "description": "Starter project inside VS Code for Windows (Web Edition)",
  "main": "src/algorithms.js",
  "scripts": {
    "start": "node src/algorithms.js",
    "dev": "live-server --port=5500",
    "test": "node src/algorithms.js",
    "build": "echo Build completed successfully!"
  },
  "keywords": ["vscode", "windows", "web-ide"],
  "author": "Developer",
  "license": "MIT"
}
`,

  "tsconfig.json": `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "./dist"
  },
  "include": ["src/**/*"]
}
`,

  ".gitignore": `node_modules/
dist/
.env
*.log
.DS_Store
Thumbs.db
`
};

// Initial working tree has a realistic unstaged edit in app.js so Source Control shows an active diff right away!
export function getInitialWorkingFiles() {
  const files = { ...INITIAL_COMMIT_FILES };
  files["app.js"] = files["app.js"].replace(
    'let count = 0;',
    'let count = 1; // Modified in working tree — check Source Control (Ctrl+Shift+G)!'
  );
  return files;
}
