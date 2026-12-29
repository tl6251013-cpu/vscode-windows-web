// Authentic Windows VS Code Status Bar

import { state } from "./state.js";
import { vfs } from "./vfs.js";
import { git } from "./git.js";
import { ICONS } from "./icons.js";
import { escapeHtml, toggleNotificationCenter, showMenu } from "./menus.js";
import { openBranchPicker, openLanguagePicker, openEolPicker, openIndentPicker } from "./commandPalette.js";
import { suaveStatus, DEFAULT_CLOUD_BRIDGE_URL } from "./suaveRuntime.js";

let runCmd = () => {};

const LANG_LABELS = {
  javascript: "JavaScript", typescript: "TypeScript", html: "HTML", css: "CSS",
  scss: "SCSS", json: "JSON", markdown: "Markdown", python: "Python",
  powershell: "PowerShell", bat: "Batch", shell: "Shell Script", csharp: "C#",
  cpp: "C++", c: "C", java: "Java", go: "Go", rust: "Rust", php: "PHP",
  sql: "SQL", xml: "XML", yaml: "YAML", dockerfile: "Dockerfile", plaintext: "Plain Text"
};

export function initStatusBar(commandRunner) {
  runCmd = commandRunner;
  renderStatusBar();

  ["tabs", "cursor", "problems", "settings", "live-server", "debug-state", "chord", "notify", "notifications-cleared", "extensions", "suave-status"].forEach(ev => {
    state.on(ev, renderStatusBar);
  });
  git.subscribe(renderStatusBar);
  vfs.subscribe(renderStatusBar);
}

export function renderStatusBar() {
  const left = document.getElementById("statusbar-left");
  const center = document.getElementById("statusbar-center");
  const right = document.getElementById("statusbar-right");

  const gitStatus = git.getStatus();
  const errs = state.problems.filter(p => p.severity === "error").length;
  const warns = state.problems.filter(p => p.severity === "warning").length;

  // LEFT
  left.innerHTML = `
    <button class="statusbar-item statusbar-remote" id="sb-remote" title="Open a Remote Window / Local Windows Runtime">
      ${ICONS.remote}
    </button>
    <button class="statusbar-item" id="sb-branch" title="Checkout Branch / Create Branch">
      ${ICONS.branch} <span>${escapeHtml(git.branch)}${gitStatus.totalCount ? "*" : ""}</span>
    </button>
    <button class="statusbar-item" id="sb-problems" title="Problems (Ctrl+Shift+M)">
      ${ICONS.errorIcon} <span>${errs}</span>
      <span style="margin-left:4px;display:inline-flex;align-items:center;gap:3px;">${ICONS.warningIcon} ${warns}</span>
    </button>
  `;

  left.querySelector("#sb-remote").onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    showMenu([
      { label: "Local Windows x64 Workspace (Active)", checked: true, disabled: true },
      { sep: true },
      { label: "Open Local Folder...", shortcut: "Ctrl+K Ctrl+O", action: () => runCmd("workbench.action.files.openFolder") },
      { label: "Download Workspace (.zip)", action: () => runCmd("workbench.action.downloadZip") },
      { label: "Open New PowerShell Terminal", action: () => runCmd("terminal.newPowerShell") }
    ], r.left, r.top - 130);
  };
  left.querySelector("#sb-branch").onclick = () => openBranchPicker();
  left.querySelector("#sb-problems").onclick = () => runCmd("workbench.actions.view.problems");

  // CENTER (Chord hint)
  center.innerHTML = state.chordHint
    ? `<span class="statusbar-item" style="cursor:default;color:var(--accent);">${escapeHtml(state.chordHint)}</span>`
    : "";

  // RIGHT
  const tab = state.getActiveTab();
  const isFile = tab && tab.kind === "file";
  const langId = isFile ? vfs.getLanguage(tab.path) : null;
  const eol = isFile ? vfs.getEol(tab.path) : (state.settings["files.eol"] === "\r\n" ? "CRLF" : "LF");
  const indentLabel = `${state.settings["editor.insertSpaces"] ? "Spaces" : "Tab Size"}: ${state.settings["editor.tabSize"]}`;
  const hasLiveServer = state.extensions.find(e => e.id === "ritwickdey.liveserver")?.installed;
  const hasPrettier = state.extensions.find(e => e.id === "esbenp.prettier-vscode")?.installed;
  const suaveLabel = suaveStatus.loading
    ? `✈ ${suaveStatus.loadingText && suaveStatus.loadingText.length < 36 ? suaveStatus.loadingText : "SUAVE 2.5.2 (Loading...)"}`
    : suaveStatus.mode === "bridge"
      ? (suaveStatus.bridgeInfo?.openvsp_version
          ? `✈ SUAVE 2.5.2 + ${suaveStatus.bridgeInfo.openvsp_version} C++`
          : "✈ SUAVE 2.5.2 (Cloud Bridge)")
      : "✈ SUAVE 2.5.2 + 3D (WASM)";

  right.innerHTML = `
    ${isFile ? `
      <button class="statusbar-item" id="sb-cursor" title="Go to Line/Column (Ctrl+G)">
        Ln ${state.cursor.line}, Col ${state.cursor.column}${state.cursor.selectionCount ? ` (${state.cursor.selectionCount} selected)` : ""}
      </button>
      <button class="statusbar-item" id="sb-indent" title="Select Indentation">${indentLabel}</button>
      <button class="statusbar-item" id="sb-encoding" title="File Encoding">UTF-8</button>
      <button class="statusbar-item" id="sb-eol" title="Select End of Line Sequence">${eol}</button>
      <button class="statusbar-item" id="sb-lang" title="Select Language Mode">${escapeHtml(LANG_LABELS[langId] || langId)}</button>
    ` : ""}
    <button class="statusbar-item" id="sb-suave" title="SUAVE 2.5.2 Official Aerospace Engine (Click for options / Remote Bridge)">
      ${suaveLabel}
    </button>
    ${hasLiveServer ? `
      <button class="statusbar-item" id="sb-live" title="Live Server">
        ${ICONS.broadcast} <span>${state.liveServer.running ? `Port : ${state.liveServer.port}` : "Go Live"}</span>
      </button>
    ` : ""}
    ${hasPrettier ? `
      <button class="statusbar-item" id="sb-prettier" title="Format Document with Prettier (Shift+Alt+F)">
        ✓ Prettier
      </button>
    ` : ""}
    <button class="statusbar-item" id="sb-notifications" title="Notifications">
      ${ICONS.bell}${state.notifications.length ? `<span style="font-size:10px;margin-left:2px;">${state.notifications.length}</span>` : ""}
    </button>
  `;

  right.querySelector("#sb-cursor")?.addEventListener("click", () => runCmd("workbench.action.gotoLine"));
  right.querySelector("#sb-indent")?.addEventListener("click", () => openIndentPicker());
  right.querySelector("#sb-eol")?.addEventListener("click", () => openEolPicker());
  right.querySelector("#sb-lang")?.addEventListener("click", () => openLanguagePicker());
  right.querySelector("#sb-suave")?.addEventListener("click", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    showMenu([
      { label: "Engine: In-Browser WebAssembly (All Wi-Fi, Instant)", checked: suaveStatus.mode === "pyodide", action: () => runCmd("suave.useWasm") },
      { label: "Engine: Cloud NASA OpenVSP 3.57.1 C++ (Render Free)", checked: suaveStatus.mode === "bridge" && suaveStatus.bridgeUrl === DEFAULT_CLOUD_BRIDGE_URL, action: () => runCmd("suave.useCloudOpenVsp") },
      { label: "Configure Custom OpenVSP / Cloud Bridge URL...", checked: suaveStatus.mode === "bridge" && suaveStatus.bridgeUrl !== DEFAULT_CLOUD_BRIDGE_URL, action: () => runCmd("suave.connectBridge") },
      { sep: true },
      { label: "Run OpenVSP 3D Boeing 737-800 CAD Demo", action: () => runCmd("suave.runOpenVsp3D") },
      { label: "Run Official Boeing 737-800 Mission", action: () => runCmd("suave.runB737") },
      { label: "Run US Standard Atmosphere 1976", action: () => runCmd("suave.runAtmosphere") },
      { label: "Verify SUAVE 2.5.2 Source & Formulas", action: () => runCmd("suave.verify") }
    ], r.left - 190, r.top - 235);
  });
  right.querySelector("#sb-live")?.addEventListener("click", () => runCmd("liveServer.goLive"));
  right.querySelector("#sb-prettier")?.addEventListener("click", () => runCmd("editor.action.formatDocument"));
  right.querySelector("#sb-notifications")?.addEventListener("click", () => toggleNotificationCenter());
}
