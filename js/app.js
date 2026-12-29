// Main Workbench Bootstrap, Command Registry, Resizable Sashes, Drag & Drop Local Files

import { vfs } from "./vfs.js";
import { git } from "./git.js";
import { state } from "./state.js";
import { applyWorkbenchTheme } from "./themes.js";
import { initNotifications, initKeyboardShortcuts, showModal, showPrompt } from "./menus.js";
import {
  initEditorManager, setEditorCommandRunner, openFile, saveFile, saveAllFiles,
  openMarkdownPreview, openLivePreview, stopLiveServer, formatDocument,
  runMonacoAction, layoutEditors, getMonaco
} from "./editor.js";
import { initTitleBar, showAboutDialog } from "./titlebar.js";
import { initSidebar, promptNewItem } from "./sidebar.js";
import { initSecondarySidebar } from "./secondarySidebar.js";
import { initPanel, newTerminal, clearActiveTerminal, runCommandInTerminal, focusTerminalInput } from "./panel.js";
import { initDebugger, startDebugging, continueDebug, stepOverDebug, stopDebug, restartDebug } from "./debug.js";
import {
  initCommandPalette, setCommandPaletteCatalog, openQuickInput,
  openThemePicker, openLanguagePicker, openEolPicker, openIndentPicker, openBranchPicker
} from "./commandPalette.js";
import { initStatusBar } from "./statusbar.js";
import { suaveStatus, DEFAULT_CLOUD_BRIDGE_URL, connectSuaveBridge, disconnectSuaveBridge } from "./suaveRuntime.js";

let untitledCounter = 1;

// Master Command Registry (Windows VS Code Commands)
const COMMANDS = [
  { id: "workbench.action.showCommands", label: "Show All Commands", category: "View", shortcut: "Ctrl+Shift+P", run: () => openQuickInput(">") },
  { id: "workbench.action.quickOpen", label: "Go to File...", category: "Go", shortcut: "Ctrl+P", run: () => openQuickInput("") },
  { id: "workbench.action.gotoLine", label: "Go to Line/Column...", category: "Go", shortcut: "Ctrl+G", run: () => openQuickInput(":") },
  { id: "workbench.action.gotoSymbol", label: "Go to Symbol in Editor...", category: "Go", shortcut: "Ctrl+Shift+O", run: () => openQuickInput("@") },
  { id: "workbench.action.showWelcome", label: "Help: Welcome", category: "Help", run: () => state.openTab({ id: "special:welcome", kind: "welcome", title: "Welcome" }) },
  { id: "workbench.action.openSettings", label: "Preferences: Open Settings (UI)", category: "Preferences", shortcut: "Ctrl+,", run: () => state.openTab({ id: "special:settings", kind: "settings", title: "Settings" }) },
  { id: "workbench.action.openGlobalKeybindings", label: "Preferences: Open Keyboard Shortcuts", category: "Preferences", shortcut: "Ctrl+K Ctrl+S", run: () => state.openTab({ id: "special:keybindings", kind: "keybindings", title: "Keyboard Shortcuts" }) },
  { id: "workbench.action.selectTheme", label: "Preferences: Color Theme", category: "Preferences", shortcut: "Ctrl+K Ctrl+T", run: () => openThemePicker() },
  { id: "workbench.action.editor.changeLanguageMode", label: "Change Language Mode", category: "Editor", run: () => openLanguagePicker() },
  { id: "workbench.action.editor.changeEOL", label: "Change End of Line Sequence (CRLF / LF)", category: "Editor", run: () => openEolPicker() },
  { id: "workbench.action.editor.changeIndent", label: "Change Indentation", category: "Editor", run: () => openIndentPicker() },

  // Files
  {
    id: "workbench.action.files.newUntitledFile", label: "File: New Text File", category: "File", shortcut: "Ctrl+N",
    run: () => {
      const name = `Untitled-${untitledCounter++}.txt`;
      vfs.writeFile(name, "", { recordTimeline: true, label: "New Untitled File" });
      openFile(name);
    }
  },
  { id: "explorer.newFile", label: "File: New File...", category: "File", run: () => promptNewItem("file") },
  { id: "explorer.newFolder", label: "File: New Folder...", category: "File", run: () => promptNewItem("folder") },
  { id: "workbench.action.files.openFile", label: "File: Open Local File...", category: "File", shortcut: "Ctrl+O", run: () => document.getElementById("hidden-file-input").click() },
  {
    id: "workbench.action.files.openFolder", label: "File: Open Local Folder...", category: "File", shortcut: "Ctrl+K Ctrl+O",
    run: () => document.getElementById("hidden-folder-input").click()
  },
  { id: "workbench.action.files.save", label: "File: Save", category: "File", shortcut: "Ctrl+S", run: () => saveFile() },
  {
    id: "workbench.action.files.saveAs", label: "File: Save As (Download)", category: "File", shortcut: "Ctrl+Shift+S",
    run: () => { const tab = state.getActiveTab(); if (tab?.path) vfs.downloadFile(tab.path); }
  },
  { id: "workbench.action.files.saveAll", label: "File: Save All", category: "File", shortcut: "Ctrl+K S", run: () => saveAllFiles() },
  { id: "workbench.action.downloadZip", label: "File: Download Workspace (.zip)", category: "File", run: () => { vfs.downloadWorkspaceZip(); state.notify("Downloaded workspace ZIP archive."); } },
  {
    id: "workbench.action.closeActiveEditor", label: "View: Close Editor", category: "View", shortcut: "Ctrl+W",
    run: () => { const tab = state.getActiveTab(); if (tab) state.closeTab(tab.id, state.activeGroup); }
  },
  {
    id: "workbench.action.closeAllEditors", label: "View: Close All Editors", category: "View", shortcut: "Ctrl+K Ctrl+W",
    run: () => {
      state.groups[0].tabs = []; state.groups[0].activeTabId = null;
      state.groups[1].tabs = []; state.groups[1].activeTabId = null;
      state.layout.splitOpen = false;
      state.activeGroup = 0;
      state.emit("tabs", {});
      state.emit("layout", {});
    }
  },
  {
    id: "workbench.action.resetWorkspace", label: "File: Reset Default Workspace", category: "File",
    run: async () => {
      const r = await showModal({
        title: "Reset Default Workspace",
        bodyHTML: "<p style='margin:0;'>Reset all workspace files and Git history back to the initial starter project?</p>",
        buttons: [{ label: "Cancel", value: "cancel" }, { label: "Reset", value: "reset", primary: true }]
      });
      if (r === "reset") {
        vfs.resetToDefault(true);
        git.reset(true);
        state.dirtyFiles.clear();
        openFile("README.md", { groupIdx: 0 });
        state.notify("Workspace reset to default Windows starter project.");
      }
    }
  },

  // Layout & Views
  { id: "workbench.action.toggleSidebarVisibility", label: "View: Toggle Primary Side Bar Visibility", category: "View", shortcut: "Ctrl+B", run: () => state.setLayout({ sidebarVisible: !state.layout.sidebarVisible }) },
  { id: "workbench.action.toggleAuxiliaryBar", label: "View: Toggle Secondary Side Bar Visibility", category: "View", shortcut: "Ctrl+Alt+B", run: () => state.setLayout({ secondaryVisible: !state.layout.secondaryVisible }) },
  { id: "workbench.action.togglePanel", label: "View: Toggle Panel Visibility", category: "View", shortcut: "Ctrl+J", run: () => state.setLayout({ panelVisible: !state.layout.panelVisible }) },
  {
    id: "workbench.action.toggleZenMode", label: "View: Toggle Zen Mode", category: "View", shortcut: "Ctrl+K Z",
    run: () => {
      const next = !state.layout.zenMode;
      state.setLayout({ zenMode: next });
      const hint = document.getElementById("zen-hint");
      if (next) {
        hint.classList.remove("hidden");
        setTimeout(() => hint.classList.add("hidden"), 3200);
      } else hint.classList.add("hidden");
    }
  },
  {
    id: "workbench.action.toggleFullScreen", label: "View: Toggle Full Screen", category: "View", shortcut: "F11",
    run: () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    }
  },
  {
    id: "workbench.action.splitEditor", label: "View: Split Editor Right", category: "View", shortcut: "Ctrl+\\",
    run: () => {
      const tab = state.getActiveTab(0) || state.getActiveTab(1);
      if (tab) state.openTab({ ...tab }, 1);
    }
  },
  {
    id: "workbench.action.singleColumn", label: "View: Single Column Editor Layout", category: "View",
    run: () => {
      state.groups[1].tabs = []; state.groups[1].activeTabId = null;
      state.layout.splitOpen = false; state.activeGroup = 0;
      state.emit("tabs", {}); state.emit("layout", {});
    }
  },
  { id: "workbench.view.explorer", label: "View: Show Explorer", category: "View", shortcut: "Ctrl+Shift+E", run: () => state.setLayout({ sidebarVisible: true, activeView: "explorer" }) },
  { id: "workbench.view.search", label: "View: Show Search", category: "View", shortcut: "Ctrl+Shift+F", run: () => { state.setLayout({ sidebarVisible: true, activeView: "search" }); setTimeout(() => document.getElementById("search-query")?.focus(), 40); } },
  { id: "workbench.view.scm", label: "View: Show Source Control", category: "View", shortcut: "Ctrl+Shift+G", run: () => state.setLayout({ sidebarVisible: true, activeView: "scm" }) },
  { id: "workbench.view.debug", label: "View: Show Run and Debug", category: "View", shortcut: "Ctrl+Shift+D", run: () => state.setLayout({ sidebarVisible: true, activeView: "debug" }) },
  { id: "workbench.view.extensions", label: "View: Show Extensions", category: "View", shortcut: "Ctrl+Shift+X", run: () => state.setLayout({ sidebarVisible: true, activeView: "extensions" }) },

  // Panel Views & Terminal
  { id: "workbench.actions.view.problems", label: "View: Toggle Problems", category: "Panel", shortcut: "Ctrl+Shift+M", run: () => state.setLayout({ panelVisible: true, activePanelTab: "problems" }) },
  { id: "workbench.action.output.toggleOutput", label: "View: Toggle Output", category: "Panel", shortcut: "Ctrl+Shift+U", run: () => state.setLayout({ panelVisible: true, activePanelTab: "output" }) },
  { id: "workbench.debug.action.toggleRepl", label: "View: Toggle Debug Console", category: "Panel", shortcut: "Ctrl+Shift+Y", run: () => state.setLayout({ panelVisible: true, activePanelTab: "debug-console" }) },
  {
    id: "workbench.action.terminal.toggleTerminal", label: "View: Toggle Terminal", category: "Terminal", shortcut: "Ctrl+`",
    run: () => {
      if (state.layout.panelVisible && state.layout.activePanelTab === "terminal") {
        state.setLayout({ panelVisible: false });
      } else {
        state.setLayout({ panelVisible: true, activePanelTab: "terminal" });
        focusTerminalInput();
      }
    }
  },
  { id: "workbench.action.terminal.new", label: "Terminal: Create New Terminal", category: "Terminal", shortcut: "Ctrl+Shift+`", run: () => newTerminal() },
  { id: "terminal.newPowerShell", label: "Terminal: New PowerShell", category: "Terminal", run: () => newTerminal("PowerShell") },
  { id: "terminal.newCmd", label: "Terminal: New Command Prompt (cmd.exe)", category: "Terminal", run: () => newTerminal("Command Prompt") },
  { id: "terminal.newGitBash", label: "Terminal: New Git Bash", category: "Terminal", run: () => newTerminal("Git Bash") },
  { id: "terminal.clear", label: "Terminal: Clear", category: "Terminal", run: () => clearActiveTerminal() },
  {
    id: "terminal.runActiveFile", label: "Terminal: Run Active File", category: "Terminal",
    run: () => {
      const tab = state.getActiveTab();
      if (!tab || tab.kind !== "file") return;
      if (tab.path.endsWith(".py")) runCommandInTerminal(`python ${tab.path}`);
      else if (tab.path.endsWith(".html")) openLivePreview(tab.path);
      else runCommandInTerminal(`node ${tab.path}`);
    }
  },

  // Editor & Formatting
  { id: "editor.action.formatDocument", label: "Format Document", category: "Editor", shortcut: "Shift+Alt+F", run: () => formatDocument() },
  { id: "editor.action.toggleWordWrap", label: "View: Toggle Word Wrap", category: "Editor", shortcut: "Alt+Z", run: () => state.setSetting("editor.wordWrap", state.settings["editor.wordWrap"] === "on" ? "off" : "on") },
  { id: "editor.undo", label: "Edit: Undo", category: "Edit", shortcut: "Ctrl+Z", run: () => runMonacoAction("undo") },
  { id: "editor.redo", label: "Edit: Redo", category: "Edit", shortcut: "Ctrl+Y", run: () => runMonacoAction("redo") },
  { id: "editor.selectAll", label: "Selection: Select All", category: "Selection", shortcut: "Ctrl+A", run: () => runMonacoAction("selectAll") },
  { id: "editor.action.find", label: "Find", category: "Edit", shortcut: "Ctrl+F", run: () => runMonacoAction("actions.find") },
  { id: "editor.action.replace", label: "Replace", category: "Edit", shortcut: "Ctrl+H", run: () => runMonacoAction("editor.action.startFindReplaceAction") },
  { id: "editor.action.commentLine", label: "Toggle Line Comment", category: "Edit", shortcut: "Ctrl+/", run: () => runMonacoAction("editor.action.commentLine") },
  { id: "editor.action.blockComment", label: "Toggle Block Comment", category: "Edit", shortcut: "Shift+Alt+A", run: () => runMonacoAction("editor.action.blockComment") },
  { id: "editor.action.smartSelect.expand", label: "Expand Selection", category: "Selection", run: () => runMonacoAction("editor.action.smartSelect.expand") },
  { id: "editor.action.copyLinesUpAction", label: "Copy Line Up", category: "Selection", run: () => runMonacoAction("editor.action.copyLinesUpAction") },
  { id: "editor.action.copyLinesDownAction", label: "Copy Line Down", category: "Selection", run: () => runMonacoAction("editor.action.copyLinesDownAction") },
  { id: "editor.action.moveLinesUpAction", label: "Move Line Up", category: "Selection", run: () => runMonacoAction("editor.action.moveLinesUpAction") },
  { id: "editor.action.moveLinesDownAction", label: "Move Line Down", category: "Selection", run: () => runMonacoAction("editor.action.moveLinesDownAction") },
  { id: "editor.action.insertCursorAbove", label: "Add Cursor Above", category: "Selection", run: () => runMonacoAction("editor.action.insertCursorAbove") },
  { id: "editor.action.insertCursorBelow", label: "Add Cursor Below", category: "Selection", run: () => runMonacoAction("editor.action.insertCursorBelow") },
  { id: "editor.action.addSelectionToNextFindMatch", label: "Add Selection To Next Find Match", category: "Selection", run: () => runMonacoAction("editor.action.addSelectionToNextFindMatch") },
  { id: "editor.action.selectHighlights", label: "Select All Occurrences of Find Match", category: "Selection", run: () => runMonacoAction("editor.action.selectHighlights") },
  { id: "editor.action.marker.next", label: "Go to Next Problem", category: "Go", shortcut: "F8", run: () => runMonacoAction("editor.action.marker.nextInFiles") },

  // Previews & Live Server
  { id: "markdown.showPreviewToSide", label: "Markdown: Open Preview to the Side", category: "Markdown", shortcut: "Ctrl+K V", run: () => openMarkdownPreview() },
  {
    id: "liveServer.goLive", label: "Live Server: Go Live / Stop Live Server", category: "Live Server",
    run: () => {
      if (state.liveServer.running) stopLiveServer();
      else {
        const tab = state.getActiveTab();
        const entry = tab?.path?.endsWith(".html") ? tab.path : "index.html";
        openLivePreview(entry);
      }
    }
  },

  // Navigation History
  {
    id: "workbench.action.navigateBack", label: "Go Back", category: "Go", shortcut: "Alt+Left",
    run: () => {
      if (state.navIndex > 0) {
        state.navIndex--;
        const p = state.navHistory[state.navIndex];
        if (vfs.isFile(p)) state.openTab({ id: `file:${p}`, kind: "file", path: p, title: p.split("/").pop() }, state.activeGroup, false);
      }
    }
  },
  {
    id: "workbench.action.navigateForward", label: "Go Forward", category: "Go", shortcut: "Alt+Right",
    run: () => {
      if (state.navIndex < state.navHistory.length - 1) {
        state.navIndex++;
        const p = state.navHistory[state.navIndex];
        if (vfs.isFile(p)) state.openTab({ id: `file:${p}`, kind: "file", path: p, title: p.split("/").pop() }, state.activeGroup, false);
      }
    }
  },

  // Git
  { id: "git.checkout", label: "Git: Checkout Branch...", category: "Git", run: () => openBranchPicker() },
  {
    id: "git.createBranch", label: "Git: Create Branch...", category: "Git",
    run: async () => {
      const name = await showPrompt({ title: "Create Git Branch", placeholder: "feature/windows-ui" });
      if (name && name.trim()) {
        const res = git.createBranch(name.trim());
        state.notify(res.ok ? `Created & switched to branch '${res.branch}'` : res.error, res.ok ? "info" : "error");
      }
    }
  },

  // Debugging
  { id: "workbench.action.debug.start", label: "Debug: Start Debugging / Continue", category: "Debug", shortcut: "F5", run: () => startDebugging(true) },
  { id: "workbench.action.debug.run", label: "Debug: Run Without Debugging", category: "Debug", shortcut: "Ctrl+F5", run: () => startDebugging(false) },
  { id: "workbench.action.debug.stop", label: "Debug: Stop", category: "Debug", shortcut: "Shift+F5", run: () => stopDebug() },
  { id: "workbench.action.debug.restart", label: "Debug: Restart", category: "Debug", shortcut: "Ctrl+Shift+F5", run: () => restartDebug() },
  { id: "workbench.action.debug.stepOver", label: "Debug: Step Over", category: "Debug", shortcut: "F10", run: () => stepOverDebug() },
  { id: "workbench.action.debug.stepInto", label: "Debug: Step Into", category: "Debug", shortcut: "F11", run: () => stepOverDebug() },
  {
    id: "editor.debug.action.toggleBreakpoint", label: "Debug: Toggle Breakpoint", category: "Debug", shortcut: "F9",
    run: () => {
      const tab = state.getActiveTab();
      if (tab && tab.kind === "file") state.toggleBreakpoint(tab.path, state.cursor.line || 1);
    }
  },
  {
    id: "workbench.debug.viewlet.action.removeAllBreakpoints", label: "Debug: Remove All Breakpoints", category: "Debug",
    run: () => { state.breakpoints = {}; state.emit("breakpoints", {}); state.notify("Removed all breakpoints."); }
  },
  {
    id: "suave.runOpenVsp3D", label: "OpenVSP 3D: Build & View Boeing 737-800 3D CAD", category: "OpenVSP + SUAVE",
    run: () => { openFile("suave_projects/openvsp_B737_3d.py"); setTimeout(() => startDebugging(false), 60); }
  },
  {
    id: "suave.runB737", label: "SUAVE 2.5.2: Run Official Boeing 737-800 Mission", category: "SUAVE 2.5.2",
    run: () => { openFile("suave_projects/mission_B737.py"); setTimeout(() => startDebugging(false), 60); }
  },
  {
    id: "suave.runAtmosphere", label: "SUAVE 2.5.2: Run US Standard Atmosphere 1976", category: "SUAVE 2.5.2",
    run: () => { openFile("suave_projects/atmosphere_and_aero.py"); setTimeout(() => startDebugging(false), 60); }
  },
  {
    id: "suave.verify", label: "SUAVE 2.5.2: Verify Official Source & Formulas", category: "SUAVE 2.5.2",
    run: () => { openFile("suave_projects/verify_suave_252.py"); setTimeout(() => startDebugging(false), 60); }
  },
  {
    id: "suave.useWasm", label: "SUAVE 2.5.2: Use In-Browser WebAssembly Engine (All Wi-Fi)", category: "SUAVE 2.5.2",
    run: () => { disconnectSuaveBridge(); state.notify("Switched to built-in WebAssembly SUAVE 2.5.2 (runs on any computer & Wi-Fi)."); }
  },
  {
    id: "suave.useCloudOpenVsp", label: "OpenVSP C++: Connect Free Cloud Server (Render — OpenVSP 3.57.1 + VSPAERO)", category: "OpenVSP + SUAVE",
    run: () => connectDefaultCloudOpenVsp()
  },
  {
    id: "suave.connectBridge", label: "SUAVE 2.5.2: Configure Custom OpenVSP / Cloud Bridge URL...", category: "SUAVE 2.5.2",
    run: () => openSuaveBridgeDialog()
  },
  { id: "workbench.action.about", label: "Help: About Visual Studio Code", category: "Help", run: () => showAboutDialog() }
];

async function connectDefaultCloudOpenVsp() {
  state.notify("Connecting to Cloud NASA OpenVSP 3.57.1 C++ (Render Free)... Cold start may take 30-60s if sleeping.");
  try {
    const info = await connectSuaveBridge(DEFAULT_CLOUD_BRIDGE_URL, "");
    const vspText = info.openvsp_version ? ` + ${info.openvsp_version} C++${info.vspaero_available ? " + VSPAERO" : ""}` : "";
    state.notify(`Connected! SUAVE ${info.suave_version}${vspText} ready on Cloud (all Windows/Mac Wi-Fi).`);
  } catch (err) {
    state.notify(`Cloud OpenVSP connection failed: ${err.message}`, "error");
  }
}

async function openSuaveBridgeDialog() {
  const res = await showModal({
    title: "Connect NASA OpenVSP 3.57.1 C++ + SUAVE 2.5.2 Cloud Bridge (Option 2B)",
    bodyHTML: `
      <p style="margin:0 0 10px;color:var(--fg-muted);font-size:12px;">
        Pre-configured with your free <strong>Render.com Cloud Server</strong> running native <strong>NASA OpenVSP 3.57.1 C++</strong> (<code>import openvsp as vsp</code>, <code>vsp_write</code>, <code>CompGeom</code>, <code>VSPAERO</code>) + official <strong>SUAVE 2.5.2</strong> — works from any Windows/Mac browser on any Wi-Fi!<br/>
        <span style="opacity:0.85;">Note: Render Free spins down after 15 min idle; first connect wakes it automatically in ~30–60s.</span>
      </p>
      <label style="display:block;font-size:12px;margin-bottom:4px;">Cloud / Local Bridge URL:</label>
      <input id="bridge-url-inp" class="vscode-input" style="margin-bottom:10px;" placeholder="${DEFAULT_CLOUD_BRIDGE_URL}" value="${suaveStatus.bridgeUrl || DEFAULT_CLOUD_BRIDGE_URL}" />
      <label style="display:block;font-size:12px;margin-bottom:4px;">Bearer Auth Token (leave empty for public Render Cloud):</label>
      <input id="bridge-tok-inp" class="vscode-input" placeholder="Optional — only if AUTH_TOKEN is configured" value="${suaveStatus.bridgeToken || ""}" />
    `,
    buttons: [
      { label: "Use Built-in WASM", value: "wasm" },
      { label: "Cancel", value: "cancel" },
      { label: "Connect", value: "connect", primary: true }
    ]
  });
  if (res === "wasm") {
    disconnectSuaveBridge();
    state.notify("Using in-browser SUAVE 2.5.2 WebAssembly engine.");
  } else if (res === "connect") {
    const url = document.getElementById("bridge-url-inp")?.value || DEFAULT_CLOUD_BRIDGE_URL;
    const tok = document.getElementById("bridge-tok-inp")?.value || "";
    state.notify("Connecting to OpenVSP C++ Bridge... (auto-waking Render Free if sleeping)");
    try {
      const info = await connectSuaveBridge(url, tok);
      const vspText = info.openvsp_version ? ` + ${info.openvsp_version} C++${info.vspaero_available ? " + VSPAERO" : ""}` : "";
      state.notify(`Connected: SUAVE ${info.suave_version}${vspText} (Python ${info.python})!`);
    } catch (err) {
      state.notify(`Bridge connection failed: ${err.message}`, "error");
    }
  }
}

const commandMap = new Map(COMMANDS.map(c => [c.id, c]));

export function runCommand(id) {
  const cmd = commandMap.get(id);
  if (cmd) cmd.run();
}

function applyLayoutToDom() {
  const l = state.layout;
  const wb = document.getElementById("workbench");
  wb.classList.toggle("zen-mode", Boolean(l.zenMode));

  const act = document.getElementById("activitybar");
  const sb = document.getElementById("sidebar");
  const sashSb = document.getElementById("sash-sidebar");
  const panel = document.getElementById("panel");
  const sashPanel = document.getElementById("sash-panel");
  const sec = document.getElementById("secondary-sidebar");
  const sashSec = document.getElementById("sash-secondary");
  const status = document.getElementById("statusbar");
  const grp1 = document.getElementById("editor-group-1");
  const sashSplit = document.getElementById("sash-split");

  act.classList.toggle("hidden", !l.activityBarVisible);
  sb.classList.toggle("hidden", !l.sidebarVisible);
  sashSb.classList.toggle("hidden", !l.sidebarVisible);
  sb.style.width = `${l.sidebarWidth}px`;

  panel.classList.toggle("hidden", !l.panelVisible);
  sashPanel.classList.toggle("hidden", !l.panelVisible);
  panel.classList.toggle("maximized", Boolean(l.panelMaximized));
  if (!l.panelMaximized) panel.style.height = `${l.panelHeight}px`;

  sec.classList.toggle("hidden", !l.secondaryVisible);
  sashSec.classList.toggle("hidden", !l.secondaryVisible);
  sec.style.width = `${l.secondaryWidth}px`;

  status.classList.toggle("hidden", !l.statusBarVisible);

  grp1.classList.toggle("hidden", !l.splitOpen);
  sashSplit.classList.toggle("hidden", !l.splitOpen);

  requestAnimationFrame(() => layoutEditors());
}

// Resizable Sashes (Primary Sidebar, Bottom Panel, Secondary Sidebar, Split Editor)
function initSashes() {
  let activeSash = null;
  let startX = 0, startY = 0, startSize = 0;

  document.querySelectorAll(".sash").forEach(sash => {
    sash.addEventListener("mousedown", (e) => {
      e.preventDefault();
      activeSash = sash;
      sash.classList.add("dragging");
      startX = e.clientX;
      startY = e.clientY;
      const target = sash.dataset.target;
      if (target === "sidebar") startSize = state.layout.sidebarWidth;
      if (target === "secondary") startSize = state.layout.secondaryWidth;
      if (target === "panel") startSize = state.layout.panelHeight;
      if (target === "split") startSize = document.getElementById("editor-group-0").getBoundingClientRect().width;
    });
  });

  window.addEventListener("mousemove", (e) => {
    if (!activeSash) return;
    const target = activeSash.dataset.target;
    if (target === "sidebar") {
      state.layout.sidebarWidth = Math.max(170, Math.min(540, startSize + (e.clientX - startX)));
      document.getElementById("sidebar").style.width = `${state.layout.sidebarWidth}px`;
    } else if (target === "secondary") {
      state.layout.secondaryWidth = Math.max(200, Math.min(520, startSize - (e.clientX - startX)));
      document.getElementById("secondary-sidebar").style.width = `${state.layout.secondaryWidth}px`;
    } else if (target === "panel") {
      state.layout.panelMaximized = false;
      state.layout.panelHeight = Math.max(110, Math.min(window.innerHeight - 160, startSize - (e.clientY - startY)));
      document.getElementById("panel").style.height = `${state.layout.panelHeight}px`;
    } else if (target === "split") {
      const total = document.getElementById("editor-groups").getBoundingClientRect().width;
      const w0 = Math.max(200, Math.min(total - 200, startSize + (e.clientX - startX)));
      document.getElementById("editor-group-0").style.flex = `0 0 ${w0}px`;
    }
    layoutEditors();
  });

  window.addEventListener("mouseup", () => {
    if (!activeSash) return;
    activeSash.classList.remove("dragging");
    activeSash = null;
    state.persist();
  });
}

// Local File Import & Drag-and-Drop onto Editor
function initLocalFileImport() {
  const fileInput = document.getElementById("hidden-file-input");
  const folderInput = document.getElementById("hidden-folder-input");
  const overlay = document.getElementById("drop-overlay");

  fileInput.onchange = async () => {
    const added = await vfs.importFileList(fileInput.files, false);
    if (added.length) {
      openFile(added[0]);
      state.notify(`Imported ${added.length} local file(s) into workspace.`);
    }
    fileInput.value = "";
  };

  folderInput.onchange = async () => {
    const added = await vfs.importFileList(folderInput.files, true);
    if (added.length) {
      openFile(added[0]);
      state.notify(`Opened local folder with ${added.length} file(s).`);
    }
    folderInput.value = "";
  };

  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    if (e.dataTransfer?.types?.includes("Files")) {
      e.preventDefault();
      dragDepth++;
      overlay.classList.remove("hidden");
    }
  });
  window.addEventListener("dragover", (e) => {
    if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
  });
  window.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) overlay.classList.add("hidden");
  });
  window.addEventListener("drop", async (e) => {
    e.preventDefault();
    dragDepth = 0;
    overlay.classList.add("hidden");
    if (e.dataTransfer?.files?.length) {
      const added = await vfs.importFileList(e.dataTransfer.files, false);
      if (added.length) {
        openFile(added[0]);
        state.notify(`Added ${added.length} dropped file(s) to workspace.`);
      }
    }
  });
}

async function bootstrap() {
  applyWorkbenchTheme(state.settings["workbench.colorTheme"]);
  setEditorCommandRunner(runCommand);
  setCommandPaletteCatalog(COMMANDS, runCommand);

  initNotifications();
  initCommandPalette();
  initTitleBar(runCommand);
  initSidebar(runCommand);
  initSecondarySidebar();
  initPanel(runCommand);
  initDebugger();
  initStatusBar(runCommand);
  initSashes();
  initLocalFileImport();
  initKeyboardShortcuts(runCommand);

  state.on("layout", applyLayoutToDom);
  applyLayoutToDom();

  await initEditorManager();

  // Open realistic initial tabs: Welcome + README.md + Official SUAVE 2.5.2 Boeing 737 Mission!
  state.openTab({ id: "special:welcome", kind: "welcome", title: "Welcome" }, 0, false);
  openFile("README.md", { groupIdx: 0 });
  openFile("suave_projects/mission_B737.py", { groupIdx: 0 });
  // Pre-seed a helpful breakpoint on line 32 of src/algorithms.js for JS debugging demos
  state.toggleBreakpoint("src/algorithms.js", 32);

  window.addEventListener("resize", () => layoutEditors());
}

bootstrap();
