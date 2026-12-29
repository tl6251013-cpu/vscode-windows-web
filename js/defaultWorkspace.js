// Rich default Windows starter workspace

export const WORKSPACE_NAME = "my-windows-project";

export const INITIAL_COMMIT_FILES = {
  "README.md": `# Visual Studio Code — Windows Web Edition

Welcome to your **Windows VS Code** workspace! This web IDE replicates the authentic Windows Visual Studio Code experience right in your browser.

## Key Features & Windows Shortcuts

| Action | Windows Shortcut |
| --- | --- |
| Command Palette | \`Ctrl+Shift+P\` or \`F1\` |
| Quick Open File | \`Ctrl+P\` |
| Save File | \`Ctrl+S\` |
| Toggle Primary Side Bar | \`Ctrl+B\` |
| Toggle Bottom Panel | \`Ctrl+J\` |
| Toggle Integrated Terminal | \`Ctrl+\`\` |
| Split Editor Right | \`Ctrl+\\\` |
| Find / Replace | \`Ctrl+F\` / \`Ctrl+H\` |
| Find in Files | \`Ctrl+Shift+F\` |
| Format Document | \`Shift+Alt+F\` |
| Settings | \`Ctrl+,\` |
| Color Theme | \`Ctrl+K Ctrl+T\` |
| Markdown Preview to Side | \`Ctrl+K V\` |
| Start Debugging / Run | \`F5\` / \`Ctrl+F5\` |
| Zen Mode | \`Ctrl+K Z\` |

## Try These Right Now
1. Click **Go Live** on the Status Bar (bottom-right) to preview \`index.html\` inside VS Code!
2. Open \`src/algorithms.js\`, click the line gutter to place a red **Breakpoint**, and press **F5** to step through code!
3. Open **Terminal** (\`Ctrl+\`\`) — switch between **PowerShell**, **Command Prompt (cmd.exe)**, and **Git Bash**!
4. Try \`git status\`, \`node src/algorithms.js\`, or \`dir\` right inside the Windows Terminal.
5. Press **Ctrl+K V** while viewing this file to see live side-by-side Markdown Preview.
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
