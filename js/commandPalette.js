// Unified VS Code Quick Input: Command Palette (>), Quick Open File, Go to Symbol (@), Go to Line (:), Theme / Language / Branch / EOL Pickers

import { vfs } from "./vfs.js";
import { git } from "./git.js";
import { state } from "./state.js";
import { THEMES, applyWorkbenchTheme } from "./themes.js";
import { getFileIcon } from "./icons.js";
import { escapeHtml, showPrompt } from "./menus.js";
import { openFile, revealLine, extractSymbols, getFileBufferContent, getMonaco } from "./editor.js";

let runCmd = () => {};
let commandCatalog = [];
let pickerMode = null; // null = standard (>, file, @, :), or custom { title, items, onSelect, onPreview, onCancel }
let currentItems = [];
let activeIdx = 0;

export function setCommandPaletteCatalog(commands, runner) {
  commandCatalog = commands;
  runCmd = runner;
}

export function initCommandPalette() {
  const backdrop = document.getElementById("quick-input-backdrop");
  const input = document.getElementById("quick-input-box");
  const list = document.getElementById("quick-input-list");

  backdrop.addEventListener("mousedown", (e) => {
    if (e.target === backdrop) closeQuickInput(true);
  });

  input.addEventListener("input", () => {
    activeIdx = 0;
    refreshList();
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeQuickInput(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (currentItems.length) {
        activeIdx = (activeIdx + 1) % currentItems.length;
        renderListRows();
        pickerMode?.onPreview?.(currentItems[activeIdx]);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (currentItems.length) {
        activeIdx = (activeIdx - 1 + currentItems.length) % currentItems.length;
        renderListRows();
        pickerMode?.onPreview?.(currentItems[activeIdx]);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      selectIndex(activeIdx);
    }
  });

  list.addEventListener("click", (e) => {
    const row = e.target.closest(".quick-input-row");
    if (row) selectIndex(Number(row.dataset.idx));
  });
}

export function openQuickInput(initialText = "", customPicker = null) {
  pickerMode = customPicker;
  activeIdx = 0;
  const backdrop = document.getElementById("quick-input-backdrop");
  const input = document.getElementById("quick-input-box");
  const msg = document.getElementById("quick-input-message");

  backdrop.classList.remove("hidden");
  input.value = initialText;
  input.placeholder = customPicker?.placeholder || "Search files by name (prefix '>' for commands, '@' for symbols, ':' for line)";
  if (customPicker?.message) {
    msg.textContent = customPicker.message;
    msg.classList.remove("hidden");
  } else {
    msg.classList.add("hidden");
  }

  refreshList();
  setTimeout(() => {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, 10);
}

export function closeQuickInput(cancelled = false) {
  if (cancelled && pickerMode?.onCancel) pickerMode.onCancel();
  pickerMode = null;
  document.getElementById("quick-input-backdrop")?.classList.add("hidden");
}

function fuzzyMatch(text, query) {
  if (!query) return true;
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (t.includes(q)) return true;
  let ti = 0;
  for (let qi = 0; qi < q.length; qi++) {
    ti = t.indexOf(q[qi], ti);
    if (ti === -1) return false;
    ti++;
  }
  return true;
}

function refreshList() {
  const input = document.getElementById("quick-input-box");
  const msg = document.getElementById("quick-input-message");
  const val = input.value;

  if (pickerMode) {
    const q = val.trim();
    currentItems = pickerMode.items.filter(it => fuzzyMatch(`${it.label} ${it.desc || ""}`, q));
    renderListRows();
    return;
  }

  msg.classList.add("hidden");

  // Mode 1: Command Palette ('>')
  if (val.startsWith(">")) {
    const q = val.slice(1).trim();
    currentItems = commandCatalog
      .filter(c => fuzzyMatch(`${c.label} ${c.id}`, q))
      .map(c => ({
        label: c.label,
        desc: c.category || "",
        shortcut: c.shortcut || "",
        onPick: () => runCmd(c.id)
      }));
    renderListRows();
    return;
  }

  // Mode 2: Go to Line (':')
  if (val.startsWith(":")) {
    const parts = val.slice(1).trim().split(/[:,]/);
    const line = Math.max(1, parseInt(parts[0], 10) || 1);
    const col = Math.max(1, parseInt(parts[1], 10) || 1);
    msg.textContent = `Press Enter to go to Line ${line}, Column ${col}`;
    msg.classList.remove("hidden");
    currentItems = [{
      label: `Go to Line ${line}, Column ${col}`,
      desc: state.getActiveTab()?.title || "",
      onPick: () => revealLine(line, col)
    }];
    renderListRows();
    return;
  }

  // Mode 3: Go to Symbol ('@')
  if (val.startsWith("@")) {
    const q = val.slice(1).trim();
    const tab = state.getActiveTab();
    if (!tab || tab.kind !== "file") {
      currentItems = [{ label: "No active code file for symbols", desc: "", onPick: () => {} }];
    } else {
      const syms = extractSymbols(tab.path, getFileBufferContent(tab.path) || "");
      currentItems = syms
        .filter(s => fuzzyMatch(s.name, q))
        .map(s => ({
          label: `${s.kind}  ${s.name}`,
          desc: `Line ${s.line}`,
          onPick: () => revealLine(s.line)
        }));
    }
    renderListRows();
    return;
  }

  // Mode 4: Quick Open Files (default Ctrl+P)
  const q = val.trim();
  currentItems = vfs.listFiles()
    .filter(f => fuzzyMatch(f, q))
    .map(f => ({
      icon: getFileIcon(f),
      label: f.split("/").pop(),
      desc: f.includes("/") ? f : "",
      onPick: () => openFile(f)
    }));
  renderListRows();
}

function renderListRows() {
  const list = document.getElementById("quick-input-list");
  if (!currentItems.length) {
    list.innerHTML = `<div class="pane-empty-hint">No matching results</div>`;
    return;
  }
  list.innerHTML = currentItems.map((it, idx) => `
    <div class="quick-input-row${idx === activeIdx ? " active" : ""}" data-idx="${idx}" role="option">
      <div class="qi-left">
        ${it.icon ? `<span class="tab-icon">${it.icon}</span>` : ""}
        <span>${escapeHtml(it.label)}</span>
        ${it.desc ? `<span class="qi-desc">${escapeHtml(it.desc)}</span>` : ""}
      </div>
      ${it.shortcut ? `<div class="qi-shortcut">${it.shortcut.split(" ").map(k => `<kbd>${escapeHtml(k)}</kbd>`).join("")}</div>` : ""}
    </div>
  `).join("");
  const activeEl = list.querySelector(".quick-input-row.active");
  activeEl?.scrollIntoView({ block: "nearest" });
}

function selectIndex(idx) {
  const item = currentItems[idx];
  if (!item) return;
  const custom = pickerMode;
  closeQuickInput(false);
  if (custom?.onSelect) custom.onSelect(item);
  else item.onPick?.();
}

// Specialized Pickers
export function openThemePicker() {
  const original = state.settings["workbench.colorTheme"];
  openQuickInput("", {
    placeholder: "Select Color Theme (Up/Down to preview)",
    message: "Select Color Theme — Live preview enabled",
    items: THEMES.map(t => ({
      id: t.id,
      label: t.name,
      desc: t.id === original ? "Current Theme" : t.type.toUpperCase()
    })),
    onPreview: (it) => { if (it) applyWorkbenchTheme(it.id, getMonaco()); },
    onCancel: () => applyWorkbenchTheme(original, getMonaco()),
    onSelect: (it) => state.setSetting("workbench.colorTheme", it.id)
  });
}

export function openLanguagePicker() {
  const tab = state.getActiveTab();
  if (!tab || tab.kind !== "file") return;
  const langs = [
    "javascript", "typescript", "html", "css", "scss", "json", "markdown",
    "python", "powershell", "bat", "shell", "csharp", "cpp", "c",
    "java", "go", "rust", "php", "sql", "xml", "yaml", "dockerfile", "plaintext"
  ];
  const cur = vfs.getLanguage(tab.path);
  openQuickInput("", {
    placeholder: "Select Language Mode...",
    items: langs.map(l => ({ id: l, label: l, desc: l === cur ? "Current" : "" })),
    onSelect: (it) => {
      vfs.setLanguage(tab.path, it.id);
      state.emit("tabs", {});
    }
  });
}

export function openEolPicker() {
  const tab = state.getActiveTab();
  if (!tab || tab.kind !== "file") return;
  openQuickInput("", {
    placeholder: "Select End of Line Sequence",
    items: [
      { id: "CRLF", label: "CRLF", desc: "Windows (\\r\\n)" },
      { id: "LF", label: "LF", desc: "Unix / macOS (\\n)" }
    ],
    onSelect: (it) => {
      vfs.setEol(tab.path, it.id);
      state.setSetting("files.eol", it.id === "CRLF" ? "\r\n" : "\n");
      state.notify(`End of line sequence changed to ${it.id}.`);
    }
  });
}

export function openIndentPicker() {
  openQuickInput("", {
    placeholder: "Configure Indentation",
    items: [
      { label: "Indent Using Spaces: 2", spaces: true, size: 2 },
      { label: "Indent Using Spaces: 4", spaces: true, size: 4 },
      { label: "Indent Using Tabs: 2", spaces: false, size: 2 },
      { label: "Indent Using Tabs: 4", spaces: false, size: 4 }
    ],
    onSelect: (it) => {
      state.setSetting("editor.insertSpaces", it.spaces);
      state.setSetting("editor.tabSize", it.size);
    }
  });
}

export function openBranchPicker() {
  const branches = git.listBranches();
  openQuickInput("", {
    placeholder: "Select a branch to checkout or create a new branch...",
    items: [
      { id: "__new__", label: "+ Create new branch...", desc: "Branch from current HEAD" },
      ...branches.map(b => ({ id: b, label: b, desc: b === git.branch ? "Current Branch" : "Local Branch" }))
    ],
    onSelect: async (it) => {
      if (it.id === "__new__") {
        const name = await showPrompt({ title: "Create Git Branch", placeholder: "feature/my-branch" });
        if (name && name.trim()) {
          const res = git.createBranch(name.trim());
          state.notify(res.ok ? `Switched to new branch '${res.branch}'` : res.error, res.ok ? "info" : "error");
        }
      } else {
        const res = git.checkout(it.id);
        state.notify(res.ok ? `Checked out branch '${res.branch}'` : res.error, res.ok ? "info" : "error");
      }
    }
  });
}
