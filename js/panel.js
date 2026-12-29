// Bottom Panel: Problems, Output, Debug Console (REPL), Integrated Windows Terminal (PowerShell/CMD/Git Bash), Ports

import { vfs, normalizePath, toWindowsPath } from "./vfs.js";
import { git } from "./git.js";
import { state } from "./state.js";
import { WORKSPACE_NAME } from "./defaultWorkspace.js";
import { ICONS } from "./icons.js";
import { escapeHtml, showMenu } from "./menus.js";
import { openFile, openLivePreview, stopLiveServer, getFileBufferContent, openSuavePlotsTab, openOpenVsp3DTab } from "./editor.js";
import { runPythonWithSuave, suaveStatus } from "./suaveRuntime.js";

let runCmd = () => {};
const debugConsoleLogs = [
  { level: "info", text: "VS Code Debug Console ready. Type any JavaScript expression below or press F5 to debug a file." }
];

// Multi-session Integrated Windows Terminals
let termIdSeq = 1;
const terminals = [];
let activeTerminalId = null;

function createTerminalSession(profile = null) {
  const chosen = profile || state.settings["terminal.integrated.defaultProfile.windows"] || "PowerShell";
  const id = `term_${termIdSeq++}`;
  const banner =
    chosen === "PowerShell"
      ? [
          { text: "Windows PowerShell", cls: "" },
          { text: "Copyright (C) Microsoft Corporation. All rights reserved.", cls: "term-muted" },
          { text: "Install the latest PowerShell for new features and improvements! https://aka.ms/PSWindows", cls: "term-muted" },
          { text: "Type 'help' for built-in Windows/VS Code commands (dir, cd, cat, code, node, git, npm, tree...).", cls: "term-info" },
          { text: "", cls: "" }
        ]
      : chosen === "Command Prompt"
      ? [
          { text: "Microsoft Windows [Version 10.0.22631.4602]", cls: "" },
          { text: "(c) Microsoft Corporation. All rights reserved.", cls: "term-muted" },
          { text: "", cls: "" }
        ]
      : [
          { text: "Welcome to Git Bash (MINGW64 — Windows x64)", cls: "term-success" },
          { text: "git version 2.47.1.windows.1 | GNU bash 5.2.26", cls: "term-muted" },
          { text: "", cls: "" }
        ];

  const session = {
    id,
    profile: chosen,
    shortName: chosen === "PowerShell" ? "pwsh" : chosen === "Command Prompt" ? "cmd" : "bash",
    cwd: "", // relative to workspace root
    lines: banner,
    history: [],
    histIdx: -1
  };
  terminals.push(session);
  activeTerminalId = id;
  return session;
}

export function newTerminal(profile = null) {
  createTerminalSession(profile);
  state.setLayout({ panelVisible: true, activePanelTab: "terminal" });
  renderPanel();
  focusTerminalInput();
}

export function clearActiveTerminal() {
  const t = terminals.find(x => x.id === activeTerminalId);
  if (t) {
    t.lines = [];
    renderPanel();
    focusTerminalInput();
  }
}

export function runCommandInTerminal(cmdText) {
  state.setLayout({ panelVisible: true, activePanelTab: "terminal" });
  if (!terminals.length) createTerminalSession();
  const term = terminals.find(x => x.id === activeTerminalId) || terminals[0];
  executeTerminalCommand(term, cmdText);
  renderPanel();
  focusTerminalInput();
}

export function appendDebugConsole(level, text) {
  debugConsoleLogs.push({ level, text: String(text) });
  if (debugConsoleLogs.length > 400) debugConsoleLogs.shift();
  if (state.layout.activePanelTab === "debug-console") renderPanel();
}

export function focusTerminalInput() {
  setTimeout(() => document.getElementById("active-term-input")?.focus(), 20);
}

export function initPanel(commandRunner) {
  runCmd = commandRunner;
  if (!terminals.length) createTerminalSession("PowerShell");

  state.on("layout", renderPanel);
  state.on("problems", renderPanel);
  state.on("output", () => { if (state.layout.activePanelTab === "output") renderPanel(); });
  state.on("live-server", () => { if (state.layout.activePanelTab === "ports") renderPanel(); });
  state.on("debug-console", ({ level, text }) => appendDebugConsole(level, text));
  state.on("extensions", renderPanel);
  renderPanel();
}

export function renderPanel() {
  const tabsEl = document.getElementById("panel-tabs");
  const actionsEl = document.getElementById("panel-actions");
  const contentEl = document.getElementById("panel-content");

  const active = state.layout.activePanelTab || "terminal";
  const problemCount = state.problems.length;
  const portCount = state.liveServer.running ? 1 : 0;

  const tabs = [
    { id: "problems", label: state.t("PROBLEMS"), badge: problemCount },
    { id: "output", label: state.t("OUTPUT") },
    { id: "debug-console", label: state.t("DEBUG_CONSOLE") },
    { id: "terminal", label: state.t("TERMINAL") },
    { id: "ports", label: state.t("PORTS"), badge: portCount }
  ];

  tabsEl.innerHTML = "";
  for (const t of tabs) {
    const btn = document.createElement("button");
    btn.className = `panel-tab${active === t.id ? " active" : ""}`;
    btn.innerHTML = `<span>${t.label}</span>${t.badge ? `<span class="panel-tab-badge">${t.badge}</span>` : ""}`;
    btn.onclick = () => state.setLayout({ activePanelTab: t.id });
    tabsEl.appendChild(btn);
  }

  actionsEl.innerHTML = "";

  // Context actions per panel tab
  if (active === "terminal") {
    const addBtn = document.createElement("button");
    addBtn.className = "icon-btn";
    addBtn.title = "New Terminal (Ctrl+Shift+`)";
    addBtn.innerHTML = ICONS.plus;
    addBtn.onclick = () => newTerminal();

    const profBtn = document.createElement("button");
    profBtn.className = "icon-btn";
    profBtn.title = "Launch Profile (PowerShell / CMD / Git Bash)";
    profBtn.innerHTML = ICONS.chevronDown;
    profBtn.onclick = (e) => {
      const r = profBtn.getBoundingClientRect();
      showMenu([
        { label: "PowerShell (Windows)", action: () => newTerminal("PowerShell") },
        { label: "Command Prompt (cmd.exe)", action: () => newTerminal("Command Prompt") },
        { label: "Git Bash (MINGW64)", action: () => newTerminal("Git Bash") },
        { sep: true },
        { label: "Clear Active Terminal", action: () => clearActiveTerminal() }
      ], r.left - 150, r.bottom + 4);
    };

    const trashBtn = document.createElement("button");
    trashBtn.className = "icon-btn";
    trashBtn.title = "Kill Active Terminal";
    trashBtn.innerHTML = ICONS.trash;
    trashBtn.onclick = () => {
      const idx = terminals.findIndex(t => t.id === activeTerminalId);
      if (idx !== -1) terminals.splice(idx, 1);
      if (terminals.length) activeTerminalId = terminals[Math.max(0, idx - 1)].id;
      else createTerminalSession();
      renderPanel();
    };
    actionsEl.append(addBtn, profBtn, trashBtn);
  } else if (active === "output") {
    const sel = document.createElement("select");
    sel.className = "vscode-select";
    sel.style.cssText = "height:22px;padding:0 6px;width:150px;";
    for (const ch of Object.keys(state.outputs)) {
      const o = document.createElement("option");
      o.value = ch;
      o.textContent = ch;
      if (ch === state.activeOutputChannel) o.selected = true;
      sel.appendChild(o);
    }
    sel.onchange = () => { state.activeOutputChannel = sel.value; renderPanel(); };
    const clr = document.createElement("button");
    clr.className = "icon-btn";
    clr.title = "Clear Output";
    clr.innerHTML = ICONS.trash;
    clr.onclick = () => { state.outputs[state.activeOutputChannel] = []; renderPanel(); };
    actionsEl.append(sel, clr);
  } else if (active === "debug-console") {
    const clr = document.createElement("button");
    clr.className = "icon-btn";
    clr.title = "Clear Console";
    clr.innerHTML = ICONS.trash;
    clr.onclick = () => { debugConsoleLogs.length = 0; renderPanel(); };
    actionsEl.appendChild(clr);
  }

  const maxBtn = document.createElement("button");
  maxBtn.className = "icon-btn";
  maxBtn.title = state.layout.panelMaximized ? "Restore Panel Size" : "Maximize Panel Size";
  maxBtn.innerHTML = ICONS.maximize;
  maxBtn.style.transform = state.layout.panelMaximized ? "rotate(180deg)" : "";
  maxBtn.onclick = () => state.setLayout({ panelMaximized: !state.layout.panelMaximized });

  const closeBtn = document.createElement("button");
  closeBtn.className = "icon-btn";
  closeBtn.title = "Close Panel (Ctrl+J)";
  closeBtn.innerHTML = ICONS.close;
  closeBtn.onclick = () => state.setLayout({ panelVisible: false });
  actionsEl.append(maxBtn, closeBtn);

  // Content
  contentEl.innerHTML = "";
  if (active === "problems") renderProblemsTab(contentEl);
  else if (active === "output") renderOutputTab(contentEl);
  else if (active === "debug-console") renderDebugConsoleTab(contentEl);
  else if (active === "terminal") renderTerminalTab(contentEl);
  else if (active === "ports") renderPortsTab(contentEl);
}

function renderProblemsTab(container) {
  const wrap = document.createElement("div");
  wrap.className = "panel-scroll";
  if (!state.problems.length) {
    wrap.innerHTML = `<div class="pane-empty-hint">No problems have been detected in the workspace.</div>`;
    container.appendChild(wrap);
    return;
  }
  for (const p of state.problems) {
    const row = document.createElement("div");
    row.className = "problem-row";
    const isErr = p.severity === "error";
    row.innerHTML = `
      <span style="color:${isErr ? "var(--fg-error)" : "var(--fg-warning)"};">${isErr ? ICONS.errorIcon : ICONS.warningIcon}</span>
      <span class="problem-msg">${escapeHtml(p.message)} <span style="color:var(--fg-muted);">[${escapeHtml(p.source)}]</span></span>
      <span class="problem-loc">${escapeHtml(p.path)} [Ln ${p.line}, Col ${p.col}]</span>
    `;
    row.onclick = () => openFile(p.path, { line: p.line, col: p.col });
    wrap.appendChild(row);
  }
  container.appendChild(wrap);
}

function renderOutputTab(container) {
  const wrap = document.createElement("div");
  wrap.className = "panel-scroll output-log";
  const lines = state.outputs[state.activeOutputChannel] || [];
  wrap.textContent = lines.join("\n") || "(No output yet)";
  container.appendChild(wrap);
  wrap.scrollTop = wrap.scrollHeight;
}

function renderDebugConsoleTab(container) {
  const wrap = document.createElement("div");
  wrap.className = "repl-container";

  const logEl = document.createElement("div");
  logEl.className = "panel-scroll output-log";
  for (const entry of debugConsoleLogs) {
    const div = document.createElement("div");
    div.className = `term-line ${entry.level === "error" ? "term-error" : entry.level === "warn" ? "term-warn" : entry.level === "info" ? "term-info" : entry.level === "result" ? "term-success" : ""}`;
    div.textContent = entry.text;
    logEl.appendChild(div);
  }

  const inputBar = document.createElement("div");
  inputBar.className = "repl-input-bar";
  inputBar.innerHTML = `<span style="color:var(--accent);font-weight:700;">&gt;</span><input id="repl-input" class="term-input" placeholder="Evaluate JavaScript expression..." />`;
  const inp = inputBar.querySelector("#repl-input");
  inp.onkeydown = (e) => {
    if (e.key === "Enter" && inp.value.trim()) {
      const code = inp.value.trim();
      inp.value = "";
      appendDebugConsole("cmd", `> ${code}`);
      try {
        // Expose active debug variables if paused
        const scope = { ...(state.debug.variables || {}) };
        const fn = new Function(...Object.keys(scope), `return (${code});`);
        const res = fn(...Object.values(scope));
        appendDebugConsole("result", typeof res === "object" ? JSON.stringify(res, null, 2) : String(res));
      } catch (err) {
        appendDebugConsole("error", `Error: ${err.message}`);
      }
    }
  };

  wrap.append(logEl, inputBar);
  container.appendChild(wrap);
  logEl.scrollTop = logEl.scrollHeight;
}

function renderPortsTab(container) {
  const wrap = document.createElement("div");
  wrap.className = "panel-scroll";
  wrap.style.padding = "10px 14px";
  if (!state.liveServer.running) {
    wrap.innerHTML = `
      <div style="color:var(--fg-muted);margin-bottom:10px;">No forwarded ports. Start Live Server to preview your web application on port 5500.</div>
      <button class="vscode-btn primary" id="ports-start-live">Start Live Server (Port 5500)</button>
    `;
    wrap.querySelector("#ports-start-live").onclick = () => openLivePreview("index.html");
  } else {
    wrap.innerHTML = `
      <table class="kb-table">
        <thead><tr><th>Port</th><th>Forwarded Address</th><th>Process</th><th>Action</th></tr></thead>
        <tbody>
          <tr>
            <td><strong>${state.liveServer.port}</strong></td>
            <td><a href="#" id="ports-open-link" style="color:var(--accent);">http://127.0.0.1:${state.liveServer.port}/${escapeHtml(state.liveServer.entry)}</a></td>
            <td>Live Server (Windows Local)</td>
            <td><button class="vscode-btn small" id="ports-stop-btn">Stop</button></td>
          </tr>
        </tbody>
      </table>
    `;
    wrap.querySelector("#ports-open-link").onclick = (e) => { e.preventDefault(); openLivePreview(state.liveServer.entry); };
    wrap.querySelector("#ports-stop-btn").onclick = () => stopLiveServer();
  }
  container.appendChild(wrap);
}

// ---------------------------------------------------------------------------
// INTEGRATED WINDOWS TERMINAL (PowerShell, CMD, Git Bash)
// ---------------------------------------------------------------------------
function formatPromptHtml(term) {
  const winCwd = toWindowsPath(term.cwd);
  if (term.profile === "PowerShell") {
    return `<span class="term-prompt-ps">PS ${escapeHtml(winCwd)}&gt;</span>`;
  }
  if (term.profile === "Command Prompt") {
    return `<span class="term-prompt-cmd">${escapeHtml(winCwd)}&gt;</span>`;
  }
  const unixPath = term.cwd ? `~/${WORKSPACE_NAME}/${term.cwd}` : `~/${WORKSPACE_NAME}`;
  return `<span class="term-prompt-bash-user">Developer@DESKTOP-WIN11</span> <span class="term-prompt-bash-host">MINGW64</span> <span class="term-prompt-bash-path">${escapeHtml(unixPath)}</span> <span class="term-prompt-bash-branch">(${escapeHtml(git.branch)})</span> $`;
}

function renderTerminalTab(container) {
  const term = terminals.find(t => t.id === activeTerminalId) || terminals[0];
  const wrapper = document.createElement("div");
  wrapper.className = "terminal-wrapper";

  const main = document.createElement("div");
  main.className = "terminal-main";
  main.style.fontSize = `${state.settings["terminal.integrated.fontSize"] || 13}px`;

  for (const ln of term.lines) {
    const div = document.createElement("div");
    div.className = `term-line ${ln.cls || ""}`;
    if (ln.html) div.innerHTML = ln.html;
    else div.textContent = ln.text;
    main.appendChild(div);
  }

  const inputRow = document.createElement("div");
  inputRow.className = "term-input-row";
  inputRow.innerHTML = `${formatPromptHtml(term)}<input id="active-term-input" class="term-input" autocomplete="off" spellcheck="false" />`;
  main.appendChild(inputRow);

  const inp = inputRow.querySelector("#active-term-input");
  main.onclick = () => {
    if (!window.getSelection()?.toString()) inp.focus();
  };

  inp.onkeydown = (e) => {
    if (e.key === "Enter") {
      const cmd = inp.value;
      inp.value = "";
      executeTerminalCommand(term, cmd);
      renderPanel();
      focusTerminalInput();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (term.history.length && term.histIdx < term.history.length - 1) {
        term.histIdx++;
        inp.value = term.history[term.histIdx];
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (term.histIdx > 0) {
        term.histIdx--;
        inp.value = term.history[term.histIdx];
      } else {
        term.histIdx = -1;
        inp.value = "";
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const parts = inp.value.split(/\s+/);
      const last = parts[parts.length - 1] || "";
      const { folders, files } = vfs.listDirectory(term.cwd);
      const candidates = [...folders, ...files].map(p => term.cwd ? p.slice(term.cwd.length + 1) : p);
      const hit = candidates.find(c => c.toLowerCase().startsWith(last.toLowerCase()));
      if (hit) {
        parts[parts.length - 1] = hit;
        inp.value = parts.join(" ");
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      clearActiveTerminal();
    } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      term.lines.push({ html: `${formatPromptHtml(term)} ${escapeHtml(inp.value)}^C` });
      inp.value = "";
      renderPanel();
      focusTerminalInput();
    }
  };

  // Right terminal session switcher list
  const sidebar = document.createElement("div");
  sidebar.className = "terminal-sidebar";
  for (const s of terminals) {
    const item = document.createElement("div");
    item.className = `terminal-session-item${s.id === activeTerminalId ? " active" : ""}`;
    item.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;">${ICONS.terminal} ${escapeHtml(s.shortName)}</span>`;
    item.onclick = () => { activeTerminalId = s.id; renderPanel(); focusTerminalInput(); };
    sidebar.appendChild(item);
  }

  wrapper.append(main, sidebar);
  container.appendChild(wrapper);
  main.scrollTop = main.scrollHeight;
}

function resolveRel(cwd, target = "") {
  const clean = target.replace(/\\/g, "/").trim();
  if (!clean || clean === ".") return cwd;
  if (clean === "~" || clean === "/") return "";
  const base = clean.startsWith("/") ? [] : (cwd ? cwd.split("/") : []);
  for (const seg of clean.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") base.pop();
    else base.push(seg);
  }
  return normalizePath(base.join("/"));
}

function executeTerminalCommand(term, rawInput) {
  const trimmed = rawInput.trim();
  term.lines.push({ html: `${formatPromptHtml(term)} ${escapeHtml(rawInput)}` });
  if (!trimmed) return;

  term.history.unshift(trimmed);
  if (term.history.length > 60) term.history.pop();
  term.histIdx = -1;

  const print = (text, cls = "") => term.lines.push({ text: String(text), cls });

  // Handle simple output redirection: echo "hello" > file.txt
  const redirMatch = trimmed.match(/^echo\s+(.+?)\s*(>>|>)\s*(\S+)$/i);
  if (redirMatch) {
    const text = redirMatch[1].replace(/^["']|["']$/g, "");
    const op = redirMatch[2];
    const target = resolveRel(term.cwd, redirMatch[3]);
    const prev = op === ">>" ? (vfs.readFile(target) || "") + "\n" : "";
    vfs.writeFile(target, prev + text + "\n", { recordTimeline: true, label: "Terminal Write" });
    return;
  }

  // Tokenize respecting quotes
  const tokens = trimmed.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)?.map(t => t.replace(/^["']|["']$/g, "")) || [];
  const cmd = (tokens[0] || "").toLowerCase();
  const args = tokens.slice(1);

  if (cmd === "cls" || cmd === "clear") {
    term.lines = [];
    return;
  }

  if (cmd === "help") {
    print("Available Windows / PowerShell / Bash / VS Code commands:", "term-info");
    print("  Files:   dir, ls, cd, pwd, tree, cat, type, echo, mkdir, md, touch, ni, rm, del, cp, mv, findstr, grep");
    print("  VS Code: code <file> (open in editor), cls / clear, history, exit");
    print("  Runtime: python <file.py> | python -c \"...\" (REAL SUAVE 2.5.2!), suave --verify, node <file.js>, npm run <script>");
    print("  Git:     git status | add <path|.> | commit -m \"msg\" | log | diff | branch | checkout <branch> | stash");
    print("  Windows: whoami, hostname, ver, systeminfo, date");
    return;
  }

  if (cmd === "pwd") {
    print(term.profile === "Git Bash" ? `/c/Users/Developer/${WORKSPACE_NAME}${term.cwd ? "/" + term.cwd : ""}` : toWindowsPath(term.cwd));
    return;
  }

  if (cmd === "dir" || cmd === "ls" || cmd === "gci" || cmd === "get-childitem") {
    const targetDir = args[0] && !args[0].startsWith("-") ? resolveRel(term.cwd, args[0]) : term.cwd;
    if (!vfs.isFolder(targetDir)) {
      print(`Directory not found: ${args[0]}`, "term-error");
      return;
    }
    const { folders, files } = vfs.listDirectory(targetDir);
    if (term.profile === "PowerShell" || cmd === "dir") {
      print(`    Directory: ${toWindowsPath(targetDir)}`, "term-muted");
      print("");
      print("Mode          LastWriteTime      Length Name");
      print("----          -------------      ------ ----");
      const now = new Date().toLocaleDateString();
      for (const f of folders) print(`d-----        ${now.padEnd(14)} ${"".padStart(10)} ${f.split("/").pop()}`, "term-info");
      for (const f of files) {
        const len = (vfs.readFile(f) || "").length;
        print(`-a----        ${now.padEnd(14)} ${String(len).padStart(10)} ${f.split("/").pop()}`);
      }
    } else {
      const items = [...folders.map(f => f.split("/").pop() + "/"), ...files.map(f => f.split("/").pop())];
      print(items.join("   "));
    }
    return;
  }

  if (cmd === "cd" || cmd === "sl" || cmd === "set-location") {
    const target = resolveRel(term.cwd, args[0] || "");
    if (vfs.isFolder(target)) term.cwd = target;
    else print(`cd: cannot find path '${args[0]}'`, "term-error");
    return;
  }

  if (cmd === "cat" || cmd === "type" || cmd === "gc") {
    if (!args[0]) return print("Usage: type <file>", "term-warn");
    const target = resolveRel(term.cwd, args[0]);
    const content = vfs.readFile(target);
    if (content === null) print(`Cannot find file '${args[0]}'`, "term-error");
    else print(content);
    return;
  }

  if (cmd === "echo") {
    print(args.join(" "));
    return;
  }

  if (cmd === "mkdir" || cmd === "md") {
    if (!args[0]) return print("Usage: mkdir <folder>", "term-warn");
    vfs.createFolder(resolveRel(term.cwd, args[0]));
    print(`Created directory ${args[0]}`, "term-success");
    return;
  }

  if (cmd === "touch" || cmd === "ni" || cmd === "new-item") {
    if (!args[0]) return print("Usage: touch <filename>", "term-warn");
    const p = resolveRel(term.cwd, args[0]);
    if (!vfs.isFile(p)) vfs.writeFile(p, "", { recordTimeline: true, label: "Terminal Create" });
    print(`Created ${p}`, "term-success");
    return;
  }

  if (cmd === "rm" || cmd === "del" || cmd === "rmdir" || cmd === "erase") {
    const targetArg = args.find(a => !a.startsWith("-"));
    if (!targetArg) return print("Usage: del <path>", "term-warn");
    const p = resolveRel(term.cwd, targetArg);
    if (vfs.deletePath(p)) print(`Removed ${p}`, "term-success");
    else print(`Path not found: ${targetArg}`, "term-error");
    return;
  }

  if (cmd === "cp" || cmd === "copy") {
    if (args.length < 2) return print("Usage: copy <src> <dest>", "term-warn");
    if (vfs.copyFile(resolveRel(term.cwd, args[0]), resolveRel(term.cwd, args[1]))) {
      print(`Copied ${args[0]} -> ${args[1]}`, "term-success");
    } else print("Copy failed.", "term-error");
    return;
  }

  if (cmd === "mv" || cmd === "move" || cmd === "ren") {
    if (args.length < 2) return print("Usage: move <src> <dest>", "term-warn");
    if (vfs.renamePath(resolveRel(term.cwd, args[0]), resolveRel(term.cwd, args[1]))) {
      print(`Moved ${args[0]} -> ${args[1]}`, "term-success");
    } else print("Move failed.", "term-error");
    return;
  }

  if (cmd === "tree") {
    print(toWindowsPath(term.cwd), "term-info");
    const walk = (dir, prefix) => {
      const { folders, files } = vfs.listDirectory(dir);
      const all = [...folders.map(p => ({ p, isDir: true })), ...files.map(p => ({ p, isDir: false }))];
      all.forEach((item, idx) => {
        const last = idx === all.length - 1;
        print(`${prefix}${last ? "└── " : "├── "}${item.p.split("/").pop()}${item.isDir ? "\\" : ""}`);
        if (item.isDir) walk(item.p, prefix + (last ? "    " : "│   "));
      });
    };
    walk(term.cwd, "");
    return;
  }

  if (cmd === "grep" || cmd === "findstr") {
    const q = args[0];
    if (!q) return print("Usage: findstr <text>", "term-warn");
    const lower = q.toLowerCase();
    for (const fp of vfs.listFiles()) {
      const lines = (vfs.readFile(fp) || "").split(/\r?\n/);
      lines.forEach((l, i) => {
        if (l.toLowerCase().includes(lower)) print(`${fp}:${i + 1}: ${l.trim()}`);
      });
    }
    return;
  }

  if (cmd === "code") {
    if (!args[0] || args[0] === ".") {
      print("Workspace already open in Visual Studio Code.", "term-info");
      return;
    }
    const p = resolveRel(term.cwd, args[0]);
    if (!vfs.isFile(p)) vfs.writeFile(p, "", { recordTimeline: true, label: "Created via code CLI" });
    openFile(p);
    print(`Opened ${p} in editor.`, "term-success");
    return;
  }

  if (cmd === "node") {
    if (args[0] === "-v" || args[0] === "--version") return print("v22.12.0");
    if (!args[0]) return print("Usage: node <script.js>", "term-warn");
    const p = resolveRel(term.cwd, args[0]);
    const src = getFileBufferContent(p) ?? vfs.readFile(p);
    if (src === null) return print(`Error: Cannot find module '${args[0]}'`, "term-error");
    runJsInTerminal(src, print);
    return;
  }

  if (cmd === "suave") {
    const sub = (args[0] || "--version").toLowerCase();
    if (sub === "--version" || sub === "-v") {
      print(`SUAVE 2.5.2 (Official suavecode/SUAVE tag 2.5.2, commit 6554d2b — Engine: ${suaveStatus.mode === "bridge" ? "Native Bridge" : "Pyodide WebAssembly"})`, "term-success");
      return;
    }
    if (sub === "--verify") {
      executeTerminalCommand(term, "python suave_projects/verify_suave_252.py");
      return;
    }
    if (sub === "--b737") {
      executeTerminalCommand(term, "python suave_projects/mission_B737.py");
      return;
    }
    print("Usage: suave --version | --verify | --b737", "term-info");
    return;
  }

  if (cmd === "python" || cmd === "python3" || cmd === "py") {
    if (args[0] === "--version" || args[0] === "-V") {
      print(suaveStatus.mode === "bridge" && suaveStatus.bridgeInfo ? `Python ${suaveStatus.bridgeInfo.python} (Native SUAVE Bridge)` : "Python 3.12.1 (Pyodide WebAssembly + Official SUAVE 2.5.2)");
      return;
    }
    if (!args[0]) return print("Usage: python <script.py>  or  python -c \"import SUAVE; print(SUAVE.__version__)\"", "term-warn");

    let scriptPath = null;
    let inlineCode = null;
    let label = "inline";

    if (args[0] === "-c") {
      const cIdx = trimmed.indexOf("-c");
      inlineCode = trimmed.slice(cIdx + 2).trim().replace(/^["']|["']$/g, "");
      label = "-c";
    } else {
      scriptPath = resolveRel(term.cwd, args[0]);
      const src = getFileBufferContent(scriptPath) ?? vfs.readFile(scriptPath);
      if (src === null) return print(`python: can't open file '${args[0]}': No such file or directory`, "term-error");
      inlineCode = src;
      label = scriptPath.split("/").pop();
    }

    const livePrint = (text, cls = "") => {
      term.lines.push({ text: String(text), cls });
      if (state.layout.activePanelTab === "terminal") renderPanel();
    };

    livePrint(`[Running with Official SUAVE 2.5.2 (${suaveStatus.mode === "bridge" ? "Native Bridge" : "WebAssembly"})...]`, "term-info");
    runPythonWithSuave({
      scriptPath,
      code: inlineCode,
      onProgress: (m) => livePrint(`  • ${m}`, "term-muted"),
      onStdout: (line) => livePrint(line),
      onStderr: (line) => livePrint(line, "term-error")
    }).then((res) => {
      livePrint(
        res.exitCode === 0
          ? `✓ Completed in ${(res.elapsedMs / 1000).toFixed(2)}s (${res.engine})`
          : `✗ Exited with code ${res.exitCode}`,
        res.exitCode === 0 ? "term-success" : "term-error"
      );
      if (res.models3d && res.models3d.length) {
        livePrint(`✈ Opened ${res.models3d.length} 3D model(s) in OpenVSP 3D Viewer.`, "term-info");
        openOpenVsp3DTab(res.models3d, res.artifacts || [], label, res.engine);
      }
      if (res.plots && res.plots.length) {
        livePrint(`📊 Opened ${res.plots.length} Matplotlib plot(s) in SUAVE Plots Viewer.`, "term-info");
        openSuavePlotsTab(res.plots, label);
      }
      focusTerminalInput();
    }).catch((err) => {
      livePrint(`Error: ${err.message}`, "term-error");
      focusTerminalInput();
    });
    return;
  }

  if (cmd === "npm") {
    if (args[0] === "-v" || args[0] === "--version") return print("10.9.2");
    let pkg = {};
    try { pkg = JSON.parse(vfs.readFile("package.json") || "{}"); } catch (_) {}
    const scriptName = args[0] === "run" ? args[1] : args[0];
    const scriptCmd = pkg.scripts?.[scriptName];
    if (!scriptCmd) {
      print(`npm error: Missing script "${scriptName || ""}". Available: ${Object.keys(pkg.scripts || {}).join(", ")}`, "term-error");
      return;
    }
    print(`> ${pkg.name || WORKSPACE_NAME}@${pkg.version || "1.0.0"} ${scriptName}`, "term-muted");
    print(`> ${scriptCmd}\n`, "term-muted");
    if (scriptCmd.startsWith("live-server")) {
      openLivePreview("index.html");
      print("Live Server running at http://127.0.0.1:5500/index.html", "term-success");
    } else {
      executeTerminalCommand(term, scriptCmd);
    }
    return;
  }

  if (cmd === "git") {
    handleGitCli(args, print);
    return;
  }

  if (cmd === "whoami") return print("desktop-win11\\developer");
  if (cmd === "hostname") return print("DESKTOP-WIN11");
  if (cmd === "ver") return print("Microsoft Windows [Version 10.0.22631.4602]");
  if (cmd === "date") return print(new Date().toString());
  if (cmd === "history") {
    term.history.slice().reverse().forEach((h, i) => print(`  ${i + 1}  ${h}`));
    return;
  }
  if (cmd === "systeminfo") {
    print("Host Name:                 DESKTOP-WIN11");
    print("OS Name:                   Microsoft Windows 11 Pro");
    print("OS Version:                10.0.22631 N/A Build 22631");
    print("System Type:               x64-based PC");
    print("Editor:                    Visual Studio Code 1.96.4 (Web Edition)");
    return;
  }
  if (cmd === "exit") {
    print("Session ended. Click '+' to open a new terminal.", "term-muted");
    return;
  }

  print(`'${tokens[0]}' is not recognized as an internal or external command, operable program or batch file. Type 'help' for available commands.`, "term-error");
}

function runJsInTerminal(code, print) {
  const customConsole = {
    log: (...a) => print(a.map(formatVal).join(" ")),
    info: (...a) => print(a.map(formatVal).join(" "), "term-info"),
    warn: (...a) => print(a.map(formatVal).join(" "), "term-warn"),
    error: (...a) => print(a.map(formatVal).join(" "), "term-error")
  };
  try {
    const fn = new Function("console", code);
    fn(customConsole);
  } catch (err) {
    print(`${err.name}: ${err.message}`, "term-error");
  }
}

function formatVal(v) {
  if (typeof v === "object" && v !== null) {
    try { return JSON.stringify(v); } catch (_) { return String(v); }
  }
  return String(v);
}

function handleGitCli(args, print) {
  const sub = (args[0] || "").toLowerCase();
  if (!sub || sub === "--version") return print("git version 2.47.1.windows.1");

  if (sub === "status") {
    const st = git.getStatus();
    print(`On branch ${git.branch}`, "term-info");
    if (!st.staged.length && !st.changes.length) {
      print("nothing to commit, working tree clean", "term-success");
      return;
    }
    if (st.staged.length) {
      print("\nChanges to be committed:");
      st.staged.forEach(s => print(`  ${s.status === "A" ? "new file" : s.status === "D" ? "deleted" : "modified"}:   ${s.path}`, "term-success"));
    }
    if (st.changes.length) {
      print("\nChanges not staged / untracked:");
      st.changes.forEach(s => print(`  ${s.status === "U" ? "untracked" : s.status === "D" ? "deleted" : "modified"}:   ${s.path}`, "term-warn"));
    }
    return;
  }

  if (sub === "add") {
    if (args[1] === "." || args[1] === "-A" || args[1] === "--all") {
      git.stageAll();
      print("Staged all changes.", "term-success");
    } else if (args[1]) {
      git.stage(normalizePath(args[1]));
      print(`Staged ${args[1]}.`, "term-success");
    } else print("Nothing specified, nothing added.", "term-warn");
    return;
  }

  if (sub === "commit") {
    const mIdx = args.indexOf("-m");
    const msg = mIdx !== -1 ? args.slice(mIdx + 1).join(" ") : "";
    const res = git.commit(msg);
    if (res.ok) print(`[${git.branch} ${res.commit.hash}] ${res.commit.message} (${res.commit.changedCount} file(s) changed)`, "term-success");
    else print(res.error, "term-error");
    return;
  }

  if (sub === "log") {
    for (const c of git.getCommits()) {
      print(`commit ${c.hash}`, "term-warn");
      print(`Author: ${c.author}`);
      print(`Date:   ${new Date(c.date).toLocaleString()}`);
      print(`\n    ${c.message}\n`);
    }
    return;
  }

  if (sub === "branch") {
    if (args[1]) {
      const res = git.createBranch(args[1]);
      print(res.ok ? `Switched to new branch '${res.branch}'` : res.error, res.ok ? "term-success" : "term-error");
    } else {
      for (const b of git.listBranches()) {
        print(`${b === git.branch ? "* " : "  "}${b}`, b === git.branch ? "term-success" : "");
      }
    }
    return;
  }

  if (sub === "checkout" || sub === "switch") {
    if (args[1] === "-b" && args[2]) {
      const res = git.createBranch(args[2]);
      print(res.ok ? `Switched to a new branch '${res.branch}'` : res.error, res.ok ? "term-success" : "term-error");
    } else if (args[1]) {
      const res = git.checkout(args[1]);
      print(res.ok ? `Switched to branch '${res.branch}'` : res.error, res.ok ? "term-success" : "term-error");
    } else print("Usage: git checkout [-b] <branch>", "term-warn");
    return;
  }

  if (sub === "diff") {
    const { changes } = git.getStatus();
    if (!changes.length) return print("No unstaged differences.");
    for (const c of changes) print(git.getUnifiedDiff(c.path));
    return;
  }

  if (sub === "stash") {
    const res = args[1] === "pop" ? git.stashPop() : git.stash();
    print(res.ok ? "Stash updated." : res.error, res.ok ? "term-success" : "term-warn");
    return;
  }

  print(`git: '${sub}' is not supported in this web Git runtime.`, "term-warn");
}
