// Real JavaScript Runner & Interactive Step-Through Breakpoint Debugger

import { state } from "./state.js";
import { vfs } from "./vfs.js";
import { ICONS } from "./icons.js";
import { getFileBufferContent, openFile, revealLine, openLivePreview, openSuavePlotsTab, openOpenVsp3DTab } from "./editor.js";
import { appendDebugConsole } from "./panel.js";
import { runPythonWithSuave } from "./suaveRuntime.js";

let resumeResolve = null;
let stepMode = false; // true = pause at every instrumented statement; false = pause only at breakpoints
let stopRequested = false;

export function initDebugger() {
  const toolbar = document.getElementById("debug-floating-toolbar");
  document.getElementById("dbg-continue").innerHTML = ICONS.continueDbg;
  document.getElementById("dbg-step-over").innerHTML = ICONS.stepOver;
  document.getElementById("dbg-step-into").innerHTML = ICONS.stepInto;
  document.getElementById("dbg-step-out").innerHTML = ICONS.stepOut;
  document.getElementById("dbg-restart").innerHTML = ICONS.restart;
  document.getElementById("dbg-stop").innerHTML = ICONS.stop;

  document.getElementById("dbg-continue").onclick = () => continueDebug();
  document.getElementById("dbg-step-over").onclick = () => stepOverDebug();
  document.getElementById("dbg-step-into").onclick = () => stepOverDebug();
  document.getElementById("dbg-step-out").onclick = () => continueDebug();
  document.getElementById("dbg-restart").onclick = () => restartDebug();
  document.getElementById("dbg-stop").onclick = () => stopDebug();

  // Draggable floating debug toolbar
  let dragging = false;
  let offsetX = 0;
  toolbar.querySelector(".debug-drag-grip").addEventListener("mousedown", (e) => {
    dragging = true;
    const rect = toolbar.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    toolbar.style.transform = "none";
    toolbar.style.left = `${rect.left}px`;
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    toolbar.style.left = `${Math.max(60, Math.min(window.innerWidth - 260, e.clientX - offsetX))}px`;
  });
  window.addEventListener("mouseup", () => { dragging = false; });

  state.on("debug-state", () => {
    toolbar.classList.toggle("hidden", !state.debug.active);
    document.getElementById("statusbar")?.classList.toggle("debugging", state.debug.active);
  });
}

function getTargetDebugFile() {
  const tab = state.getActiveTab();
  if (tab && tab.kind === "file") return tab.path;
  if (tab && tab.kind === "suave-source" && tab.path?.endsWith(".py")) return tab.path;
  if (vfs.isFile("src/algorithms.js")) return "src/algorithms.js";
  return vfs.listFiles().find(f => f.endsWith(".js")) || null;
}

// Lightweight TS-to-JS strip so simple .ts files can also run cleanly
function stripSimpleTsTypes(code) {
  return code
    .replace(/^\s*export\s+interface\s+\w+\s*\{[\s\S]*?\}\s*/gm, "")
    .replace(/^\s*export\s+/gm, "")
    .replace(/\b(public|private|protected)\s+/g, "")
    .replace(/:\s*(number|string|boolean|void|any|unknown|CalculationResult\[\]|CalculationResult|number\[\])(?=[,)=;\s{])/g, "");
}

// Instrument both top-level and local function statements for genuine async breakpoint & step debugging!
function instrumentForDebugger(code) {
  // Collect declared local functions and make them async so breakpoints inside functions pause cleanly
  const fnNames = [];
  for (const m of code.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
    if (!fnNames.includes(m[1])) fnNames.push(m[1]);
  }

  // Collect variable identifiers for live Variables & Watch inspection
  const varSet = new Set();
  for (const m of code.matchAll(/\b(?:let|const|var)\s+([A-Za-z_$][\w$]*)/g)) {
    varSet.add(m[1]);
  }
  for (const m of code.matchAll(/\bfunction\s+[A-Za-z_$][\w$]*\s*\(([^)]*)\)/g)) {
    m[1].split(",").map(s => s.trim().split(/[=\s:]/)[0]).filter(Boolean).forEach(p => varSet.add(p));
  }
  const varNames = [...varSet].slice(0, 22);
  const captureExpr = `(() => { const __s = {}; ${varNames.map(v => `try { if (typeof ${v} !== "undefined") __s["${v}"] = ${v}; } catch (_) {}`).join(" ")} return __s; })()`;

  const rawLines = code.split(/\r?\n/);
  const out = [];
  const checkpointLines = [];
  let currentFn = "<top-level>";
  let fnBraceDepth = 0;

  for (let i = 0; i < rawLines.length; i++) {
    let line = rawLines[i];
    const ln = i + 1;
    const trimmed = line.trim();

    // Rewrite local function declarations to async and calls to await
    const fnDecl = trimmed.match(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/);
    if (fnDecl) {
      if (!trimmed.startsWith("async ")) {
        line = line.replace(/\bfunction\s+/, "async function ");
      }
      currentFn = fnDecl[1];
      fnBraceDepth = 0;
    } else if (fnNames.length) {
      for (const name of fnNames) {
        const callRe = new RegExp(`(?<!async\\s+function\\s+)(?<!function\\s+)(?<!await\\s+)(?<!\\.)\\b(${name})\\s*\\(`, "g");
        line = line.replace(callRe, "await $1(");
      }
    }

    const isCommentOrBlank = !trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*");
    const isControlTail = /^(}|\)|\]|else\b|catch\b|finally\b|case\b|default\b|function\b|async\s+function\b|class\b|import\b|export\b)/.test(trimmed);
    const isMultilineObjProp = /:\s*[^;]+,$/.test(trimmed);

    if (!isCommentOrBlank && !isControlTail && !isMultilineObjProp) {
      const frameLabel = currentFn.replace(/"/g, "");
      out.push(`await __dbgPause(${ln}, "${frameLabel}", () => (${captureExpr}));`);
      checkpointLines.push(ln);
    }

    out.push(line);

    const opens = (rawLines[i].match(/\{/g) || []).length;
    const closes = (rawLines[i].match(/\}/g) || []).length;
    if (currentFn !== "<top-level>") {
      fnBraceDepth += opens - closes;
      if (fnBraceDepth <= 0) currentFn = "<top-level>";
    }
  }

  return { body: out.join("\n"), checkpointLines };
}

function makeDebugConsole() {
  const fmt = (a) => a.map(v => {
    if (typeof v === "object" && v !== null) {
      try { return JSON.stringify(v); } catch (_) { return String(v); }
    }
    return String(v);
  }).join(" ");
  return {
    log: (...a) => appendDebugConsole("log", fmt(a)),
    info: (...a) => appendDebugConsole("info", fmt(a)),
    warn: (...a) => appendDebugConsole("warn", fmt(a)),
    error: (...a) => appendDebugConsole("error", fmt(a)),
    table: (data) => appendDebugConsole("log", JSON.stringify(data, null, 2))
  };
}

export async function startDebugging(withBreakpoints = true) {
  if (state.debug.active && state.debug.paused) {
    return continueDebug();
  }
  const path = getTargetDebugFile();
  if (!path) {
    state.notify("No runnable file found in workspace.", "warning");
    return;
  }

  if (path.endsWith(".html") || path.endsWith(".htm")) {
    openLivePreview(path);
    return;
  }

  // Real Python / SUAVE 2.5.2 execution!
  if (path.endsWith(".py")) {
    const activeTab = state.getActiveTab();
    const isSuaveSrcTab = activeTab && activeTab.kind === "suave-source" && activeTab.path === path;
    state.setLayout({ panelVisible: true, activePanelTab: "debug-console" });
    appendDebugConsole("info", `── Running ${path} with Official SUAVE 2.5.2 ──`);
    state.debug.active = true;
    state.emit("debug-state");
    try {
      const code = isSuaveSrcTab
        ? (activeTab.extra?.content ?? "")
        : (getFileBufferContent(path) ?? vfs.readFile(path) ?? "");
      const res = await runPythonWithSuave({
        scriptPath: path,
        code,
        onProgress: (msg) => appendDebugConsole("info", `[SUAVE 2.5.2] ${msg}`),
        onStdout: (line) => appendDebugConsole("log", line),
        onStderr: (line) => appendDebugConsole("error", line)
      });
      if (res.exitCode === 0) {
        appendDebugConsole("result", `✓ ${res.engine} exited with code 0 (${(res.elapsedMs / 1000).toFixed(2)} s)`);
      } else {
        appendDebugConsole("error", `✗ ${res.engine} exited with code ${res.exitCode}`);
      }
      if (res.models3d && res.models3d.length > 0) {
        appendDebugConsole("info", `✈ Opened ${res.models3d.length} 3D model(s) in interactive OpenVSP 3D Viewer.`);
        openOpenVsp3DTab(res.models3d, res.artifacts || [], path.split("/").pop(), res.engine);
      }
      if (res.plots && res.plots.length > 0) {
        appendDebugConsole("info", `Rendered ${res.plots.length} Matplotlib plot(s) in SUAVE Plots Viewer.`);
        openSuavePlotsTab(res.plots, path.split("/").pop());
      }
    } catch (err) {
      appendDebugConsole("error", `SUAVE Runtime Error: ${err.message}`);
    } finally {
      state.debug.active = false;
      state.emit("debug-state");
    }
    return;
  }

  const raw = getFileBufferContent(path) ?? vfs.readFile(path) ?? "";
  const jsCode = path.endsWith(".ts") ? stripSimpleTsTypes(raw) : raw;

  state.setLayout({ panelVisible: true, activePanelTab: "debug-console" });
  appendDebugConsole("info", `── ${withBreakpoints ? "Debugging" : "Running"} ${path} (Node.js v22 Windows Runtime) ──`);

  stopRequested = false;
  stepMode = false;
  state.debug.active = true;
  state.debug.paused = false;
  state.debug.currentPath = path;
  state.debug.currentLine = null;
  state.debug.variables = {};
  state.debug.callStack = [{ name: "<module>", path, line: 1 }];
  state.emit("debug-state");

  const startTime = performance.now();
  const dbgConsole = makeDebugConsole();

  const instrumented = withBreakpoints ? instrumentForDebugger(jsCode) : { body: jsCode, checkpointLines: [] };

  // Snap any breakpoint placed on a blank/comment line to the next executable checkpoint line (just like real VS Code)
  const resolveEffectiveBreakpoints = () => {
    const rawBps = state.getBreakpoints(path);
    const resolved = new Set();
    for (const bp of rawBps) {
      if (instrumented.checkpointLines.includes(bp)) {
        resolved.add(bp);
      } else {
        const nextExec = instrumented.checkpointLines.find(ln => ln >= bp);
        if (nextExec) resolved.add(nextExec);
      }
    }
    return resolved;
  };

  const __dbgPause = async (lineNumber, fnName, getScope) => {
    if (stopRequested) throw new Error("__DEBUG_STOPPED__");
    const effectiveBps = resolveEffectiveBreakpoints();
    const shouldPause = withBreakpoints && (stepMode || effectiveBps.has(lineNumber));
    if (!shouldPause) return;

    let captured = {};
    try {
      const rawVars = getScope();
      for (const [k, v] of Object.entries(rawVars)) {
        if (v !== undefined) {
          captured[k] = typeof v === "object" ? JSON.stringify(v) : String(v);
        }
      }
    } catch (_) {}

    state.debug.paused = true;
    state.debug.currentPath = path;
    state.debug.currentLine = lineNumber;
    state.debug.variables = captured;
    state.debug.callStack = fnName && fnName !== "<top-level>"
      ? [{ name: `${fnName}()`, path, line: lineNumber }, { name: "<top-level>", path, line: lineNumber }]
      : [{ name: "<top-level>", path, line: lineNumber }];
    state.emit("debug-state");
    openFile(path, { line: lineNumber });
    revealLine(lineNumber);

    await new Promise((resolve) => { resumeResolve = resolve; });
    if (stopRequested) throw new Error("__DEBUG_STOPPED__");
    state.debug.paused = false;
    state.emit("debug-state");
  };

  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const runner = new AsyncFunction("console", "__dbgPause", instrumented.body);
    await runner(dbgConsole, __dbgPause);
    const elapsed = (performance.now() - startTime).toFixed(1);
    appendDebugConsole("result", `✓ Process exited with code 0 (${elapsed} ms)`);
  } catch (err) {
    if (err.message === "__DEBUG_STOPPED__") {
      appendDebugConsole("warn", "■ Debug session terminated by user.");
    } else {
      appendDebugConsole("error", `Uncaught ${err.name}: ${err.message}`);
    }
  } finally {
    state.debug.active = false;
    state.debug.paused = false;
    state.debug.currentLine = null;
    state.debug.callStack = [];
    state.debug.variables = {};
    resumeResolve = null;
    state.emit("debug-state");
  }
}

export function continueDebug() {
  if (!resumeResolve) return;
  stepMode = false;
  const r = resumeResolve;
  resumeResolve = null;
  r();
}

export function stepOverDebug() {
  if (!resumeResolve) return;
  stepMode = true;
  const r = resumeResolve;
  resumeResolve = null;
  r();
}

export function stopDebug() {
  stopRequested = true;
  if (resumeResolve) {
    const r = resumeResolve;
    resumeResolve = null;
    r();
  }
  state.debug.active = false;
  state.debug.paused = false;
  state.debug.currentLine = null;
  state.debug.callStack = [];
  state.emit("debug-state");
}

export function restartDebug() {
  stopDebug();
  setTimeout(() => startDebugging(true), 80);
}
