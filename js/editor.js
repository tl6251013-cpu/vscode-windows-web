// Genuine Monaco Editor & DiffEditor Manager + Offline Fallback + Custom VS Code Views

import { vfs, toWindowsPath } from "./vfs.js";
import { git } from "./git.js";
import { state, SETTING_DEFINITIONS, KEYBINDINGS_LIST } from "./state.js";
import { ICONS, getFileIcon } from "./icons.js";
import { registerMonacoThemes, applyWorkbenchTheme } from "./themes.js";
import { showMenu, escapeHtml } from "./menus.js";
import { readOfficialSuaveFile } from "./suaveRuntime.js";
import { mountOpenVspViewer } from "./openvspViewer.js";

const MONACO_CDN_BASES = [
  "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min",
  "https://unpkg.com/monaco-editor@0.52.2/min"
];

let monacoRef = null;
let monacoReady = false;
let monacoFailed = false;
const models = new Map(); // path -> monaco.editor.ITextModel
const editors = [null, null]; // group 0, group 1 code editors
const diffEditors = [null, null]; // group 0, group 1 diff editors
const fallbackEditors = [null, null];
const bpDecorations = [[], []];
const debugDecorations = [[], []];
let autoSaveTimer = null;
let commandRunner = () => {};

export function getMonaco() {
  return monacoRef;
}

export function setEditorCommandRunner(fn) {
  commandRunner = fn;
}

// Load Monaco AMD script with timeout + CDN failover
function loadScript(src, timeoutMs = 9000) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    const timer = setTimeout(() => { s.remove(); reject(new Error("Timeout")); }, timeoutMs);
    s.onload = () => { clearTimeout(timer); resolve(); };
    s.onerror = () => { clearTimeout(timer); s.remove(); reject(new Error("Load error")); };
    document.head.appendChild(s);
  });
}

async function initMonacoEngine() {
  for (const base of MONACO_CDN_BASES) {
    try {
      await loadScript(`${base}/vs/loader.js`);
      await new Promise((resolve, reject) => {
        if (!window.require) return reject(new Error("AMD require missing"));
        window.MonacoEnvironment = {
          getWorkerUrl: function (_workerId, label) {
            const proxy = `
              self.MonacoEnvironment = { baseUrl: '${base}/' };
              importScripts('${base}/vs/base/worker/workerMain.js');
            `;
            return URL.createObjectURL(new Blob([proxy], { type: "text/javascript" }));
          }
        };
        window.require.config({ paths: { vs: `${base}/vs` } });
        window.require(["vs/editor/editor.main"], (monaco) => {
          monacoRef = monaco;
          monacoReady = true;
          resolve();
        }, reject);
      });
      if (monacoReady) break;
    } catch (_) {
      continue;
    }
  }

  if (monacoReady && monacoRef) {
    registerMonacoThemes(monacoRef);
    applyWorkbenchTheme(state.settings["workbench.colorTheme"], monacoRef);

    // Configure TypeScript & JS language diagnostics
    const tsDefaults = monacoRef.languages.typescript?.typescriptDefaults;
    const jsDefaults = monacoRef.languages.typescript?.javascriptDefaults;
    if (tsDefaults) {
      tsDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false });
      tsDefaults.setCompilerOptions({
        target: monacoRef.languages.typescript.ScriptTarget.ES2022,
        allowNonTsExtensions: true,
        moduleResolution: monacoRef.languages.typescript.ModuleResolutionKind.NodeJs,
        strict: true
      });
    }
    if (jsDefaults) {
      jsDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false });
      jsDefaults.setCompilerOptions({
        target: monacoRef.languages.typescript.ScriptTarget.ES2022,
        allowNonTsExtensions: true,
        allowJs: true,
        checkJs: false
      });
    }

    // Listen to live Monaco diagnostics -> Problems Panel
    monacoRef.editor.onDidChangeMarkers(() => {
      syncMonacoProblems();
    });

    state.appendOutput("Extension Host", "Monaco Editor Engine (VS Code Core) loaded with IntelliSense & Language Workers.");
  } else {
    monacoFailed = true;
    state.appendOutput("Extension Host", "Offline mode detected — activated built-in lightweight code editor.");
  }
}

function syncMonacoProblems() {
  if (!monacoRef) return;
  const allMarkers = monacoRef.editor.getModelMarkers({});
  state.problems = allMarkers.map(m => {
    const uriPath = m.resource?.path?.replace(/^\/+/, "") || "unknown";
    const severity = m.severity >= 8 ? "error" : m.severity >= 4 ? "warning" : "info";
    return {
      path: uriPath,
      line: m.startLineNumber,
      col: m.startColumn,
      severity,
      message: m.message,
      source: m.source || "ts"
    };
  });
  state.emit("problems");
}

function getMonacoOptions() {
  const s = state.settings;
  return {
    theme: s["workbench.colorTheme"],
    fontSize: Number(s["editor.fontSize"]) || 14,
    fontFamily: s["editor.fontFamily"],
    tabSize: Number(s["editor.tabSize"]) || 2,
    insertSpaces: Boolean(s["editor.insertSpaces"]),
    wordWrap: s["editor.wordWrap"],
    minimap: { enabled: Boolean(s["editor.minimap.enabled"]) },
    lineNumbers: s["editor.lineNumbers"],
    renderWhitespace: s["editor.renderWhitespace"],
    cursorStyle: s["editor.cursorStyle"],
    cursorBlinking: s["editor.cursorBlinking"],
    "bracketPairColorization.enabled": Boolean(s["editor.bracketPairColorization.enabled"]),
    stickyScroll: { enabled: Boolean(s["editor.stickyScroll.enabled"]) },
    smoothScrolling: Boolean(s["editor.smoothScrolling"]),
    fontLigatures: Boolean(s["editor.fontLigatures"]),
    automaticLayout: true,
    glyphMargin: true,
    folding: true,
    scrollBeyondLastLine: false,
    padding: { top: 8 }
  };
}

function ensureModel(path) {
  if (!monacoRef) return null;
  let model = models.get(path);
  const content = vfs.readFile(path) ?? "";
  const lang = vfs.getLanguage(path);
  if (!model || model.isDisposed()) {
    const uri = monacoRef.Uri.parse(`file:///${path}`);
    model = monacoRef.editor.getModel(uri) || monacoRef.editor.createModel(content, lang, uri);
    model.onDidChangeContent(() => {
      const val = model.getValue();
      if (vfs.readFile(path) !== val) {
        state.dirtyFiles.add(path);
        state.emit("dirty", { path });
        renderTabs(0);
        renderTabs(1);
        updateLiveLinkedPreviews(path, val);
        if (state.settings["files.autoSave"] === "afterDelay") {
          clearTimeout(autoSaveTimer);
          autoSaveTimer = setTimeout(() => saveFile(path), 750);
        }
      }
    });
    models.set(path, model);
  } else {
    if (model.getLanguageId() !== lang) {
      monacoRef.editor.setModelLanguage(model, lang);
    }
  }
  return model;
}

function ensureMonacoEditor(groupIdx) {
  if (!monacoRef) return null;
  if (editors[groupIdx]) return editors[groupIdx];
  const container = document.getElementById(`monaco-${groupIdx}`);
  if (!container) return null;
  container.innerHTML = "";
  const ed = monacoRef.editor.create(container, getMonacoOptions());

  ed.onDidFocusEditorWidget(() => {
    if (state.activeGroup !== groupIdx) {
      state.activeGroup = groupIdx;
      updateActiveGroupClass();
      state.emit("active-group");
    }
    syncCursorFromEditor(ed);
  });

  ed.onDidChangeCursorPosition(() => {
    if (state.activeGroup === groupIdx) {
      syncCursorFromEditor(ed);
      renderBreadcrumbs(groupIdx);
    }
  });

  ed.onDidChangeCursorSelection(() => {
    if (state.activeGroup === groupIdx) syncCursorFromEditor(ed);
  });

  // Click on gutter margin toggles breakpoint!
  ed.onMouseDown((e) => {
    const t = e.target.type;
    if (
      t === monacoRef.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
      t === monacoRef.editor.MouseTargetType.GUTTER_LINE_NUMBERS
    ) {
      const tab = state.getActiveTab(groupIdx);
      if (tab && tab.kind === "file" && e.target.position?.lineNumber) {
        state.toggleBreakpoint(tab.path, e.target.position.lineNumber);
      }
    }
  });

  editors[groupIdx] = ed;
  return ed;
}

function syncCursorFromEditor(ed) {
  if (!ed) return;
  const pos = ed.getPosition();
  const sel = ed.getSelection();
  let selLen = 0;
  if (sel && !sel.isEmpty()) {
    const model = ed.getModel();
    if (model) selLen = model.getValueInRange(sel).length;
  }
  state.cursor = {
    line: pos?.lineNumber || 1,
    column: pos?.column || 1,
    selectionCount: selLen
  };
  state.emit("cursor");
}

function updateDecorationsForGroup(groupIdx) {
  const ed = editors[groupIdx];
  if (!ed || !monacoRef) return;
  const tab = state.getActiveTab(groupIdx);
  if (!tab || tab.kind !== "file") {
    bpDecorations[groupIdx] = ed.deltaDecorations(bpDecorations[groupIdx], []);
    debugDecorations[groupIdx] = ed.deltaDecorations(debugDecorations[groupIdx], []);
    return;
  }
  const bps = state.getBreakpoints(tab.path);
  bpDecorations[groupIdx] = ed.deltaDecorations(
    bpDecorations[groupIdx],
    bps.map(line => ({
      range: new monacoRef.Range(line, 1, line, 1),
      options: {
        isWholeLine: false,
        glyphMarginClassName: "monaco-breakpoint-glyph",
        glyphMarginHoverMessage: { value: `Breakpoint at line ${line}` }
      }
    }))
  );

  const dbgDecs = [];
  if (state.debug.active && state.debug.paused && state.debug.currentPath === tab.path && state.debug.currentLine) {
    dbgDecs.push({
      range: new monacoRef.Range(state.debug.currentLine, 1, state.debug.currentLine, 1),
      options: {
        isWholeLine: true,
        className: "monaco-debug-line",
        glyphMarginClassName: "monaco-debug-glyph"
      }
    });
  }
  debugDecorations[groupIdx] = ed.deltaDecorations(debugDecorations[groupIdx], dbgDecs);
}

// Fallback offline code editor
function renderFallbackEditor(groupIdx, path) {
  const container = document.getElementById(`monaco-${groupIdx}`);
  const content = vfs.readFile(path) ?? "";
  container.innerHTML = `
    <div class="fallback-editor" style="font-size:${state.settings["editor.fontSize"]}px;">
      <div class="fallback-gutter"></div>
      <textarea class="fallback-textarea" spellcheck="false"></textarea>
    </div>
  `;
  const gutter = container.querySelector(".fallback-gutter");
  const ta = container.querySelector(".fallback-textarea");
  ta.value = content;
  const syncGutter = () => {
    const count = ta.value.split("\n").length;
    gutter.innerHTML = Array.from({ length: count }, (_, i) => `<div>${i + 1}</div>`).join("");
  };
  syncGutter();
  ta.addEventListener("scroll", () => { gutter.scrollTop = ta.scrollTop; });
  ta.addEventListener("input", () => {
    syncGutter();
    state.dirtyFiles.add(path);
    vfs.files[path] = ta.value;
    state.emit("dirty", { path });
    renderTabs(groupIdx);
    updateLiveLinkedPreviews(path, ta.value);
  });
  ta.addEventListener("keyup", () => {
    const upTo = ta.value.slice(0, ta.selectionStart);
    const lines = upTo.split("\n");
    state.cursor = { line: lines.length, column: lines[lines.length - 1].length + 1, selectionCount: ta.selectionEnd - ta.selectionStart };
    state.emit("cursor");
  });
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const s = ta.selectionStart;
      const spaces = " ".repeat(state.settings["editor.tabSize"] || 2);
      ta.value = ta.value.slice(0, s) + spaces + ta.value.slice(ta.selectionEnd);
      ta.selectionStart = ta.selectionEnd = s + spaces.length;
      ta.dispatchEvent(new Event("input"));
    }
  });
  fallbackEditors[groupIdx] = { path, textarea: ta };
}

// Dispose diff editor if switching away from diff tab
function disposeDiffEditor(groupIdx) {
  if (diffEditors[groupIdx]) {
    try { diffEditors[groupIdx].dispose(); } catch (_) {}
    diffEditors[groupIdx] = null;
  }
}

export function getFileBufferContent(path) {
  if (monacoRef && models.has(path) && !models.get(path).isDisposed()) {
    return models.get(path).getValue();
  }
  for (const fb of fallbackEditors) {
    if (fb && fb.path === path && fb.textarea) return fb.textarea.value;
  }
  return vfs.readFile(path);
}

export function setFileBufferContent(path, content) {
  if (monacoRef && models.has(path) && !models.get(path).isDisposed()) {
    const model = models.get(path);
    if (model.getValue() !== content) {
      model.setValue(content);
    }
  }
  for (const fb of fallbackEditors) {
    if (fb && fb.path === path && fb.textarea) fb.textarea.value = content;
  }
}

export function saveFile(path) {
  if (!path) {
    const tab = state.getActiveTab();
    if (!tab || tab.kind !== "file") return;
    path = tab.path;
  }
  if (state.settings["editor.formatOnSave"]) {
    formatDocument(path, true);
  }
  const content = getFileBufferContent(path);
  if (content === null) return;
  vfs.writeFile(path, content, { recordTimeline: true, label: "File Saved" });
  state.dirtyFiles.delete(path);
  git.emit();
  renderTabs(0);
  renderTabs(1);
  state.emit("saved", { path });
  refreshLivePreviews();
}

export function saveAllFiles() {
  for (const path of [...state.dirtyFiles]) {
    saveFile(path);
  }
  state.notify("All modified files saved.", "info");
}

// Open any VFS file in editor
export function openFile(path, { groupIdx = state.activeGroup, line = null, col = 1 } = {}) {
  if (!vfs.isFile(path)) return;
  const ext = path.split(".").pop().toLowerCase();
  if (ext === "stl" || ext === "obj") {
    const content = vfs.readFile(path) || "";
    openOpenVsp3DTab([{ name: path.split("/").pop(), text: content, dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(content)}` }], [], path, "Workspace 3D Mesh", groupIdx);
    return;
  }
  const isImage = ["png", "jpg", "jpeg", "gif", "webp"].includes(ext);
  state.openTab({
    id: `file:${path}`,
    kind: isImage ? "image" : "file",
    path,
    title: path.split("/").pop()
  }, groupIdx);
  state.selectedExplorerPath = path;
  state.emit("explorer-select", { path });

  if (line !== null) {
    setTimeout(() => revealLine(line, col, groupIdx), 40);
  }
}

export function revealLine(line, col = 1, groupIdx = state.activeGroup) {
  const ed = editors[groupIdx];
  if (ed) {
    ed.revealLineInCenter(line);
    ed.setPosition({ lineNumber: line, column: col });
    ed.focus();
  }
}

export function openDiffTab(path, originalText, originalLabel = "HEAD", groupIdx = state.activeGroup) {
  state.openTab({
    id: `diff:${path}:${originalLabel}`,
    kind: "diff",
    path,
    title: `${path.split("/").pop()} (${originalLabel} ↔ Working Tree)`,
    extra: { originalText, originalLabel }
  }, groupIdx);
}

export function openMarkdownPreview(path, groupIdx = 1) {
  if (!path) {
    const tab = state.getActiveTab();
    path = tab?.path || "README.md";
  }
  state.openTab({
    id: `mdprev:${path}`,
    kind: "markdown-preview",
    path,
    title: `Preview ${path.split("/").pop()}`
  }, groupIdx);
}

export function openSuavePlotsTab(plots, sourceTitle = "SUAVE 2.5.2", groupIdx = 1) {
  state.openTab({
    id: `suave-plots:${sourceTitle}`,
    kind: "suave-plots",
    title: `SUAVE Plots (${plots.length}) — ${sourceTitle}`,
    extra: { plots, sourceTitle, generatedAt: new Date().toLocaleTimeString() }
  }, groupIdx);
}

export function openOpenVsp3DTab(models3d, downloads = [], sourceTitle = "OpenVSP 3D", engine = "", groupIdx = 1) {
  state.openTab({
    id: `openvsp-3d:${sourceTitle}`,
    kind: "openvsp-3d",
    title: `OpenVSP 3D — ${models3d[0]?.name || sourceTitle}`,
    extra: { models: models3d, downloads, sourceTitle, engine }
  }, groupIdx);
}

export async function openOfficialSuaveSourceTab(relPath, groupIdx = state.activeGroup) {
  try {
    const content = await readOfficialSuaveFile(relPath);
    state.openTab({
      id: `suave-src:${relPath}`,
      kind: "suave-source",
      path: relPath,
      title: `${relPath.split("/").pop()} [SUAVE 2.5.2]`,
      extra: { relPath, content }
    }, groupIdx);
  } catch (err) {
    state.notify(`Could not open ${relPath}: ${err.message}`, "error");
  }
}

export function openLivePreview(entryPath = "index.html", groupIdx = 1) {
  state.liveServer = { running: true, port: 5500, entry: entryPath };
  state.appendOutput("Live Server", `Server started at http://127.0.0.1:5500/${entryPath}`);
  state.emit("live-server");
  state.openTab({
    id: `live:${entryPath}`,
    kind: "live-preview",
    path: entryPath,
    title: `Simple Browser: 127.0.0.1:5500/${entryPath}`
  }, groupIdx);
}

export function stopLiveServer() {
  state.liveServer.running = false;
  state.appendOutput("Live Server", "Server stopped.");
  state.emit("live-server");
}

// Built-in Smart Code Formatter (JSON, JS/TS, HTML, CSS)
export function formatDocument(targetPath = null, silent = false) {
  const tab = state.getActiveTab();
  const path = targetPath || (tab?.kind === "file" ? tab.path : null);
  if (!path) return;
  const lang = vfs.getLanguage(path);
  const raw = getFileBufferContent(path);
  if (raw === null) return;
  const tabSize = Number(state.settings["editor.tabSize"]) || 2;
  const indentUnit = state.settings["editor.insertSpaces"] ? " ".repeat(tabSize) : "\t";
  let formatted = raw;

  try {
    if (lang === "json") {
      formatted = JSON.stringify(JSON.parse(raw), null, tabSize) + "\n";
    } else if (["javascript", "typescript", "css", "scss", "csharp", "java", "c", "cpp", "go", "rust"].includes(lang)) {
      let level = 0;
      const lines = raw.replace(/\r\n/g, "\n").split("\n");
      formatted = lines.map(line => {
        const trimmed = line.trim();
        if (!trimmed) return "";
        if (/^[}\])]/.test(trimmed)) level = Math.max(0, level - 1);
        const out = indentUnit.repeat(level) + trimmed;
        const opens = (trimmed.match(/[{([]/g) || []).length;
        const closes = (trimmed.match(/[})\]]/g) || []).length;
        level = Math.max(0, level + opens - closes);
        return out;
      }).join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
    } else if (lang === "html" || lang === "xml") {
      let level = 0;
      const voids = /^<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr|!doctype)/i;
      const lines = raw.replace(/\r\n/g, "\n").split("\n");
      formatted = lines.map(l => {
        const t = l.trim();
        if (!t) return "";
        if (/^<\//.test(t)) level = Math.max(0, level - 1);
        const out = indentUnit.repeat(level) + t;
        if (/^<[^/!]/.test(t) && !/\/>$/.test(t) && !voids.test(t) && !/<\/[^>]+>$/.test(t)) {
          level++;
        }
        return out;
      }).join("\n").trimEnd() + "\n";
    } else {
      formatted = raw.split(/\r?\n/).map(l => l.trimEnd()).join("\n").trimEnd() + "\n";
    }
    setFileBufferContent(path, formatted);
    state.appendOutput("Formatter", `Formatted ${path} (${lang}).`);
    if (!silent) state.notify(`Formatted ${path}`, "info");
  } catch (err) {
    state.appendOutput("Formatter", `Format error in ${path}: ${err.message}`);
    if (!silent) state.notify(`Format failed: ${err.message}`, "error");
  }
}

// Extract Outline Symbols for Breadcrumbs, Outline View, and Ctrl+Shift+O
export function extractSymbols(path, content = "") {
  const symbols = [];
  const lines = content.split(/\r?\n/);
  const lang = vfs.getLanguage(path);

  lines.forEach((line, idx) => {
    const ln = idx + 1;
    let m;
    if (lang === "markdown") {
      if ((m = line.match(/^(#{1,4})\s+(.+)/))) {
        symbols.push({ name: m[2].trim(), kind: `H${m[1].length}`, line: ln });
      }
    } else if (lang === "python") {
      if ((m = line.match(/^\s*class\s+([A-Za-z_]\w*)/))) symbols.push({ name: m[1], kind: "class", line: ln });
      else if ((m = line.match(/^\s*def\s+([A-Za-z_]\w*)/))) symbols.push({ name: m[1], kind: "fn", line: ln });
    } else if (lang === "css" || lang === "scss") {
      if ((m = line.match(/^([.#@]?[A-Za-z0-9_\-: ]+)\s*\{/))) symbols.push({ name: m[1].trim(), kind: "css", line: ln });
    } else if (lang === "json") {
      if ((m = line.match(/^\s*"([^"]+)"\s*:/))) symbols.push({ name: m[1], kind: "prop", line: ln });
    } else if (lang === "html") {
      if ((m = line.match(/<(header|main|section|footer|nav|form|div)[^>]*id="([^"]+)"/i))) {
        symbols.push({ name: `${m[1]}#${m[2]}`, kind: "tag", line: ln });
      }
    } else {
      if ((m = line.match(/\b(?:export\s+)?(?:class|interface|type)\s+([A-Za-z_$][\w$]*)/))) {
        symbols.push({ name: m[1], kind: "class", line: ln });
      } else if ((m = line.match(/\b(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/))) {
        symbols.push({ name: m[1], kind: "fn", line: ln });
      } else if ((m = line.match(/^\s*(?:public|private|protected)?\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::\s*[\w\[\]<>| ]+)?\s*\{/))) {
        if (!["if", "for", "while", "switch", "catch"].includes(m[1])) {
          symbols.push({ name: m[1], kind: "method", line: ln });
        }
      } else if ((m = line.match(/^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(/))) {
        symbols.push({ name: m[1], kind: "fn", line: ln });
      }
    }
  });
  return symbols;
}

// Trigger Monaco Editor built-in actions (Undo, Redo, Find, Replace, Comment, etc.)
export function runMonacoAction(actionId) {
  const ed = editors[state.activeGroup];
  if (!ed) return false;
  ed.focus();
  if (actionId === "undo") { ed.trigger("menu", "undo", null); return true; }
  if (actionId === "redo") { ed.trigger("menu", "redo", null); return true; }
  if (actionId === "selectAll") {
    const model = ed.getModel();
    if (model) ed.setSelection(model.getFullModelRange());
    return true;
  }
  const action = ed.getAction(actionId);
  if (action) {
    action.run();
    return true;
  }
  return false;
}

// Render Markdown HTML cleanly
function renderMarkdownHTML(md) {
  const esc = escapeHtml(md);
  let html = esc
    // Fenced code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => `<pre><code class="lang-${lang}">${code}</code></pre>`)
    // Headings
    .replace(/^#### (.+)$/gm, "<h4>$1</h4>")
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    // Blockquotes
    .replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>")
    // Horizontal rules
    .replace(/^---$/gm, "<hr/>")
    // Bold & italic & inline code
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" style="color:var(--accent);">$1</a>');

  // Simple GFM tables
  html = html.replace(/(\|.+\|\n\|[-| :]+\|\n(?:\|.+\|\n?)+)/g, (block) => {
    const rows = block.trim().split("\n").map(r => r.split("|").slice(1, -1).map(c => c.trim()));
    const header = rows[0];
    const body = rows.slice(2);
    return `<table class="kb-table" style="margin:12px 0;"><thead><tr>${header.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  });

  // Lists & paragraphs
  html = html
    .replace(/^\d+\.\s+(.+)$/gm, "<li>$1</li>")
    .replace(/^[-*]\s+(.+)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`)
    .replace(/\n{2,}/g, "</p><p>");

  return `<div class="markdown-preview"><p>${html}</p></div>`;
}

// Build live HTML preview srcdoc by inlining linked VFS CSS and JS!
function buildLiveHtmlDoc(entryPath) {
  let html = getFileBufferContent(entryPath) || vfs.readFile(entryPath) || "<h1>File not found</h1>";
  // Inline local <link rel="stylesheet" href="...">
  html = html.replace(/<link[^>]+href=["']([^"']+)["'][^>]*>/gi, (match, href) => {
    if (/^https?:\/\//i.test(href)) return match;
    const css = getFileBufferContent(href) ?? vfs.readFile(href);
    return css !== null ? `<style>\n${css}\n</style>` : match;
  });
  // Inline local <script src="...">
  html = html.replace(/<script[^>]+src=["']([^"']+)["'][^>]*><\/script>/gi, (match, src) => {
    if (/^https?:\/\//i.test(src)) return match;
    const js = getFileBufferContent(src) ?? vfs.readFile(src);
    return js !== null ? `<script>\n${js}\n<\/script>` : match;
  });
  // Bridge console logs back to VS Code Debug Console
  const bridge = `<script>
    ["log","warn","error"].forEach(m => {
      const orig = console[m].bind(console);
      console[m] = (...args) => {
        orig(...args);
        try { parent.postMessage({ vscodePreviewConsole: true, level: m, text: args.map(a => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ") }, "*"); } catch(_) {}
      };
    });
  <\/script>`;
  return html.includes("<head>") ? html.replace("<head>", `<head>${bridge}`) : bridge + html;
}

function updateLiveLinkedPreviews(changedPath, newVal) {
  for (let g = 0; g < 2; g++) {
    const tab = state.getActiveTab(g);
    if (!tab) continue;
    if (tab.kind === "markdown-preview" && tab.path === changedPath) {
      const host = document.getElementById(`custom-view-${g}`);
      if (host) host.innerHTML = renderMarkdownHTML(newVal);
    }
  }
}

export function refreshLivePreviews() {
  for (let g = 0; g < 2; g++) {
    const tab = state.getActiveTab(g);
    if (tab && tab.kind === "live-preview") {
      const frame = document.querySelector(`#custom-view-${g} iframe`);
      if (frame) frame.srcdoc = buildLiveHtmlDoc(tab.path);
    }
  }
}

// Render Custom Built-in Views
function renderCustomView(groupIdx, tab) {
  const host = document.getElementById(`custom-view-${groupIdx}`);
  host.innerHTML = "";

  if (tab.kind === "welcome") {
    const files = vfs.listFiles().slice(0, 6);
    host.innerHTML = `
      <div class="welcome-page">
        <h1 class="welcome-title">Visual Studio Code</h1>
        <p class="welcome-subtitle">Editing evolved — Windows Web Edition</p>
        <div class="welcome-grid">
          <div class="welcome-section">
            <h3>Start</h3>
            <button class="welcome-link" data-cmd="workbench.action.files.newUntitledFile">${ICONS.newFile} New File... <kbd>Ctrl+N</kbd></button>
            <button class="welcome-link" data-cmd="workbench.action.files.openFile">${ICONS.upload} Open Local File... <kbd>Ctrl+O</kbd></button>
            <button class="welcome-link" data-cmd="workbench.action.files.openFolder">${ICONS.folderOpen} Open Local Folder... <kbd>Ctrl+K Ctrl+O</kbd></button>
            <button class="welcome-link" data-cmd="workbench.action.terminal.toggleTerminal">${ICONS.terminal} Open Windows Terminal <kbd>Ctrl+\`</kbd></button>
            <button class="welcome-link" data-cmd="workbench.action.downloadZip">${ICONS.download} Download Workspace (.zip)</button>

            <h3 style="margin-top:28px;">Recent Workspace Files</h3>
            ${files.map(f => `<button class="welcome-link" data-open-file="${escapeHtml(f)}">${getFileIcon(f)} <span>${escapeHtml(f)}</span> <span style="color:var(--fg-muted);font-size:11px;">${escapeHtml(toWindowsPath(f))}</span></button>`).join("")}
          </div>
          <div class="welcome-section">
            <h3>Walkthroughs</h3>
            <div class="walkthrough-card" data-cmd="workbench.action.selectTheme">
              <div class="walkthrough-title">Choose Your Color Theme</div>
              <div class="walkthrough-desc">Switch between Dark Modern, Light Modern, Monokai, Dracula, One Dark Pro & Tokyo Night (Ctrl+K Ctrl+T).</div>
            </div>
            <div class="walkthrough-card" data-cmd="liveServer.goLive">
              <div class="walkthrough-title">Launch Live Server Preview</div>
              <div class="walkthrough-desc">Preview index.html live inside VS Code Simple Browser with instant reload on save.</div>
            </div>
            <div class="walkthrough-card" data-open-file="src/algorithms.js">
              <div class="walkthrough-title">Run & Step-Debug JavaScript</div>
              <div class="walkthrough-desc">Click any line gutter in src/algorithms.js to add a red breakpoint and press F5 to debug step-by-step.</div>
            </div>
            <div class="walkthrough-card" data-cmd="workbench.action.openSettings">
              <div class="walkthrough-title">Customize Settings & Windows Shortcuts</div>
              <div class="walkthrough-desc">Configure font size, tab size, minimap, CRLF/LF, Auto Save, and Windows shell profile (Ctrl+,).</div>
            </div>
          </div>
        </div>
      </div>
    `;
    host.querySelectorAll("[data-cmd]").forEach(el => {
      el.onclick = () => commandRunner(el.dataset.cmd);
    });
    host.querySelectorAll("[data-open-file]").forEach(el => {
      el.onclick = () => openFile(el.dataset.openFile, { groupIdx });
    });
    return;
  }

  if (tab.kind === "settings") {
    host.innerHTML = `
      <div class="settings-page">
        <div class="settings-header">
          <input id="settings-search-${groupIdx}" class="vscode-input" placeholder="Search settings (e.g. fontSize, theme, wordWrap, minimap, terminal)..." />
          <button class="vscode-btn" id="btn-open-settings-json-${groupIdx}" style="white-space:nowrap;">Open Settings (JSON)</button>
        </div>
        <div id="settings-list-${groupIdx}"></div>
      </div>
    `;
    const searchEl = host.querySelector(`#settings-search-${groupIdx}`);
    const listEl = host.querySelector(`#settings-list-${groupIdx}`);
    host.querySelector(`#btn-open-settings-json-${groupIdx}`).onclick = () => {
      const jsonPath = ".vscode/settings.json";
      vfs.writeFile(jsonPath, JSON.stringify(state.settings, null, 2) + "\n");
      openFile(jsonPath, { groupIdx });
    };

    const renderList = (query = "") => {
      const q = query.trim().toLowerCase();
      listEl.innerHTML = "";
      for (const def of SETTING_DEFINITIONS) {
        if (q && !def.key.toLowerCase().includes(q) && !def.desc.toLowerCase().includes(q) && !def.cat.toLowerCase().includes(q)) continue;
        const item = document.createElement("div");
        item.className = "setting-item";
        const shortName = def.key.split(".").slice(1).join(".");
        const currentVal = state.settings[def.key];

        item.innerHTML = `
          <div class="setting-key"><span class="setting-cat">${def.cat}: </span>${shortName}</div>
          <div class="setting-desc">${escapeHtml(def.desc)}</div>
          <div class="setting-control"></div>
        `;
        const ctrl = item.querySelector(".setting-control");

        if (def.type === "boolean") {
          const lbl = document.createElement("label");
          lbl.style.cssText = "display:inline-flex;align-items:center;gap:8px;cursor:pointer;";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = Boolean(currentVal);
          cb.onchange = () => state.setSetting(def.key, cb.checked);
          lbl.append(cb, document.createTextNode(cb.checked ? "Enabled" : "Disabled"));
          cb.addEventListener("change", () => { lbl.lastChild.textContent = cb.checked ? "Enabled" : "Disabled"; });
          ctrl.appendChild(lbl);
        } else if (def.type === "select") {
          const sel = document.createElement("select");
          sel.className = "vscode-select";
          sel.style.maxWidth = "260px";
          def.options.forEach((opt, i) => {
            const o = document.createElement("option");
            o.value = opt;
            o.textContent = def.labels ? def.labels[i] : opt;
            if (currentVal === opt) o.selected = true;
            sel.appendChild(o);
          });
          sel.onchange = () => state.setSetting(def.key, sel.value);
          ctrl.appendChild(sel);
        } else if (def.type === "number") {
          const inp = document.createElement("input");
          inp.type = "number";
          inp.className = "vscode-input";
          inp.style.maxWidth = "120px";
          inp.min = def.min;
          inp.max = def.max;
          inp.value = currentVal;
          inp.onchange = () => state.setSetting(def.key, Number(inp.value));
          ctrl.appendChild(inp);
        } else {
          const inp = document.createElement("input");
          inp.type = "text";
          inp.className = "vscode-input";
          inp.style.maxWidth = "440px";
          inp.value = currentVal;
          inp.onchange = () => state.setSetting(def.key, inp.value);
          ctrl.appendChild(inp);
        }
        listEl.appendChild(item);
      }
    };
    searchEl.oninput = () => renderList(searchEl.value);
    renderList();
    return;
  }

  if (tab.kind === "keybindings") {
    host.innerHTML = `
      <div class="settings-page">
        <div class="settings-header">
          <input id="kb-search-${groupIdx}" class="vscode-input" placeholder="Type to search in Windows keybindings..." />
        </div>
        <table class="kb-table">
          <thead><tr><th>Command</th><th>Keybinding (Windows)</th><th>Command ID</th></tr></thead>
          <tbody id="kb-tbody-${groupIdx}"></tbody>
        </table>
      </div>
    `;
    const searchEl = host.querySelector(`#kb-search-${groupIdx}`);
    const tbody = host.querySelector(`#kb-tbody-${groupIdx}`);
    const renderKb = (q = "") => {
      const f = q.trim().toLowerCase();
      tbody.innerHTML = KEYBINDINGS_LIST
        .filter(k => !f || k.label.toLowerCase().includes(f) || k.key.toLowerCase().includes(f) || k.command.toLowerCase().includes(f))
        .map(k => `
          <tr style="cursor:pointer;" data-cmd="${k.command}">
            <td>${escapeHtml(k.label)}</td>
            <td><kbd>${escapeHtml(k.key)}</kbd>${k.alt ? ` / <kbd>${escapeHtml(k.alt)}</kbd>` : ""}</td>
            <td style="color:var(--fg-muted);font-family:var(--vscode-font-mono);font-size:11.5px;">${escapeHtml(k.command)}</td>
          </tr>
        `).join("");
      tbody.querySelectorAll("tr").forEach(tr => {
        tr.ondblclick = () => commandRunner(tr.dataset.cmd);
      });
    };
    searchEl.oninput = () => renderKb(searchEl.value);
    renderKb();
    return;
  }

  if (tab.kind === "markdown-preview") {
    const md = getFileBufferContent(tab.path) ?? vfs.readFile(tab.path) ?? "";
    host.innerHTML = renderMarkdownHTML(md);
    return;
  }

  if (tab.kind === "live-preview") {
    host.innerHTML = `
      <div class="live-browser">
        <div class="live-browser-toolbar">
          <button class="icon-btn" id="lb-reload-${groupIdx}" title="Reload">${ICONS.refresh}</button>
          <input class="vscode-input" id="lb-url-${groupIdx}" value="http://127.0.0.1:5500/${escapeHtml(tab.path)}" />
          <button class="vscode-btn small" id="lb-open-ext-${groupIdx}" title="Open in New Browser Tab">↗</button>
          <button class="vscode-btn small" id="lb-stop-${groupIdx}" title="Stop Live Server">Stop</button>
        </div>
        <iframe class="live-browser-frame" sandbox="allow-scripts allow-forms allow-modals"></iframe>
      </div>
    `;
    const frame = host.querySelector("iframe");
    const urlInput = host.querySelector(`#lb-url-${groupIdx}`);
    const loadEntry = () => {
      const p = urlInput.value.replace(/^https?:\/\/[^/]+\/?/, "").trim() || tab.path;
      frame.srcdoc = buildLiveHtmlDoc(p);
    };
    loadEntry();
    host.querySelector(`#lb-reload-${groupIdx}`).onclick = loadEntry;
    urlInput.onkeydown = (e) => { if (e.key === "Enter") loadEntry(); };
    host.querySelector(`#lb-open-ext-${groupIdx}`).onclick = () => {
      const blob = new Blob([buildLiveHtmlDoc(tab.path)], { type: "text/html" });
      window.open(URL.createObjectURL(blob), "_blank");
    };
    host.querySelector(`#lb-stop-${groupIdx}`).onclick = () => {
      stopLiveServer();
      state.closeTab(tab.id, groupIdx);
    };
    return;
  }

  if (tab.kind === "image") {
    const content = vfs.readFile(tab.path) || "";
    host.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;padding:24px;"><img src="${content}" style="max-width:100%;max-height:100%;border:1px solid var(--border);" alt="${escapeHtml(tab.title)}" /></div>`;
    return;
  }

  if (tab.kind === "openvsp-3d") {
    mountOpenVspViewer(host, tab.extra || {});
    return;
  }

  if (tab.kind === "suave-plots") {
    const plots = tab.extra?.plots || [];
    host.innerHTML = `
      <div style="padding:16px 20px;max-width:1100px;margin:0 auto;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;border-bottom:1px solid var(--border);padding-bottom:10px;">
          <div>
            <div style="font-size:15px;font-weight:600;">✈ SUAVE 2.5.2 — Matplotlib Output (${plots.length} figure${plots.length === 1 ? "" : "s"})</div>
            <div style="font-size:11.5px;color:var(--fg-muted);">Source: ${escapeHtml(tab.extra?.sourceTitle || "")} • Generated at ${escapeHtml(tab.extra?.generatedAt || "")}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:16px;">
          ${plots.map((p, i) => `
            <div style="background:var(--bg-sidebar);border:1px solid var(--border);border-radius:6px;overflow:hidden;">
              <div style="padding:8px 12px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;font-size:12px;">
                <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.title || `Figure ${i + 1}`)}</span>
                <a href="${p.dataUrl}" download="suave_plot_${i + 1}.png" class="vscode-btn small" style="text-decoration:none;">Download PNG</a>
              </div>
              <div style="background:#ffffff;padding:8px;text-align:center;">
                <img src="${p.dataUrl}" style="max-width:100%;height:auto;display:block;margin:0 auto;" alt="${escapeHtml(p.title || "")}" />
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    return;
  }

  if (tab.kind === "suave-source") {
    const relPath = tab.extra?.relPath || tab.path;
    const content = tab.extra?.content || "";
    const isPy = relPath.toLowerCase().endsWith(".py");
    host.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;">
        <div style="padding:6px 14px;background:var(--bg-sidebar);border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;flex-wrap:wrap;">
          <span>🔒 <strong>SUAVE-2.5.2</strong> — <code>${escapeHtml(relPath)}</code></span>
          <div style="display:flex;align-items:center;gap:6px;">
            ${isPy ? `<button class="vscode-btn primary small" id="btn-run-suave-src-${groupIdx}">▶ Run Script</button>` : ""}
            <button class="vscode-btn ${isPy ? "" : "primary "}small" id="btn-copy-suave-ws-${groupIdx}">Copy to Workspace</button>
          </div>
        </div>
        <div id="suave-readonly-editor-${groupIdx}" style="flex:1;min-height:0;position:relative;overflow:auto;"></div>
      </div>
    `;
    if (isPy) {
      host.querySelector(`#btn-run-suave-src-${groupIdx}`).onclick = () => {
        state.activeGroup = groupIdx;
        commandRunner("workbench.action.debug.run");
      };
    }
    host.querySelector(`#btn-copy-suave-ws-${groupIdx}`).onclick = () => {
      const dst = `suave_custom/${relPath.split("/").pop()}`;
      vfs.writeFile(dst, content, { recordTimeline: true, label: `Copied from SUAVE-2.5.2 (${relPath})` });
      openFile(dst, { groupIdx });
      state.notify(`Copied file to ${dst} (editable in Workspace)`);
    };
    const edTarget = host.querySelector(`#suave-readonly-editor-${groupIdx}`);
    const langGuess = relPath.endsWith(".py") ? "python"
      : relPath.endsWith(".md") ? "markdown"
      : relPath.endsWith(".json") ? "json"
      : relPath.endsWith(".xml") ? "xml"
      : (relPath.endsWith(".yml") || relPath.endsWith(".yaml")) ? "yaml"
      : "plaintext";
    if (monacoReady && monacoRef) {
      monacoRef.editor.create(edTarget, {
        ...getMonacoOptions(),
        value: content,
        language: langGuess,
        readOnly: true
      });
    } else {
      edTarget.innerHTML = `<pre style="margin:0;padding:12px 16px;font-family:var(--vscode-font-mono);font-size:12.5px;line-height:1.5;white-space:pre;">${escapeHtml(content)}</pre>`;
    }
  }
}

// Render Diff Editor (Monaco DiffEditor or side-by-side fallback)
function renderDiffView(groupIdx, tab) {
  const monacoHost = document.getElementById(`monaco-${groupIdx}`);
  const customHost = document.getElementById(`custom-view-${groupIdx}`);
  const watermark = document.getElementById(`watermark-${groupIdx}`);
  watermark.classList.add("hidden");

  if (monacoRef) {
    customHost.classList.add("hidden");
    monacoHost.classList.remove("hidden");
    if (editors[groupIdx]) {
      editors[groupIdx].dispose();
      editors[groupIdx] = null;
    }
    disposeDiffEditor(groupIdx);
    monacoHost.innerHTML = "";
    const lang = vfs.getLanguage(tab.path);
    const diffEd = monacoRef.editor.createDiffEditor(monacoHost, {
      ...getMonacoOptions(),
      readOnly: false,
      renderSideBySide: true,
      originalEditable: false
    });
    const origModel = monacoRef.editor.createModel(tab.extra?.originalText ?? "", lang);
    const modModel = ensureModel(tab.path);
    diffEd.setModel({ original: origModel, modified: modModel });
    diffEditors[groupIdx] = diffEd;
  } else {
    monacoHost.classList.add("hidden");
    customHost.classList.remove("hidden");
    const unified = git.getUnifiedDiff(tab.path);
    customHost.innerHTML = `<pre class="output-log" style="padding:16px;">${escapeHtml(unified)}</pre>`;
  }
}

// Render Tabs, Breadcrumbs, Editor Actions, and Active Content for a Group
export function renderGroup(groupIdx) {
  renderTabs(groupIdx);
  renderEditorActions(groupIdx);
  renderBreadcrumbs(groupIdx);
  updateActiveGroupClass();

  const tab = state.getActiveTab(groupIdx);
  const monacoHost = document.getElementById(`monaco-${groupIdx}`);
  const customHost = document.getElementById(`custom-view-${groupIdx}`);
  const watermark = document.getElementById(`watermark-${groupIdx}`);

  if (!tab) {
    disposeDiffEditor(groupIdx);
    monacoHost.classList.add("hidden");
    customHost.classList.add("hidden");
    watermark.classList.remove("hidden");
    watermark.innerHTML = `
      ${ICONS.vscodeWatermark}
      <div class="watermark-shortcuts">
        <span>Show All Commands</span><div><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd></div>
        <span>Go to File</span><div><kbd>Ctrl</kbd>+<kbd>P</kbd></div>
        <span>Find in Files</span><div><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd></div>
        <span>Toggle Terminal</span><div><kbd>Ctrl</kbd>+<kbd>\`</kbd></div>
        <span>Start Debugging</span><div><kbd>F5</kbd></div>
      </div>
    `;
    return;
  }

  watermark.classList.add("hidden");

  if (tab.kind === "diff") {
    renderDiffView(groupIdx, tab);
    return;
  }

  disposeDiffEditor(groupIdx);

  if (tab.kind === "file") {
    customHost.classList.add("hidden");
    monacoHost.classList.remove("hidden");
    if (monacoReady && monacoRef) {
      const ed = ensureMonacoEditor(groupIdx);
      const model = ensureModel(tab.path);
      if (ed && model && ed.getModel() !== model) {
        ed.setModel(model);
      }
      ed?.layout();
      updateDecorationsForGroup(groupIdx);
      if (state.activeGroup === groupIdx) syncCursorFromEditor(ed);
    } else {
      renderFallbackEditor(groupIdx, tab.path);
    }
    return;
  }

  // Custom non-code views (welcome, settings, keybindings, markdown-preview, live-preview, image)
  monacoHost.classList.add("hidden");
  customHost.classList.remove("hidden");
  renderCustomView(groupIdx, tab);
}

export function renderTabs(groupIdx) {
  const container = document.getElementById(`tabs-${groupIdx}`);
  if (!container) return;
  const g = state.groups[groupIdx];
  const gitMap = git.getStatus().fileStatusMap;
  const errFiles = new Set(state.problems.filter(p => p.severity === "error").map(p => p.path));

  container.innerHTML = "";
  // Sort pinned tabs first
  const sortedTabs = [...g.tabs].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  for (const tab of sortedTabs) {
    const isActive = tab.id === g.activeTabId;
    const isDirty = tab.kind === "file" && state.dirtyFiles.has(tab.path);
    const gitStatus = tab.kind === "file" ? gitMap[tab.path] : null;

    const el = document.createElement("div");
    el.className = `editor-tab${isActive ? " active" : ""}${isDirty ? " dirty" : ""}${tab.pinned ? " pinned" : ""}`;
    el.setAttribute("role", "tab");
    el.title = tab.path ? toWindowsPath(tab.path) : tab.title;

    let iconHtml = ICONS.vscodeLogo;
    if (tab.kind === "file" || tab.kind === "image" || tab.kind === "suave-source") iconHtml = getFileIcon(tab.path || tab.title);
    else if (tab.kind === "settings") iconHtml = `<span style="display:flex;transform:scale(0.65);">${ICONS.gear}</span>`;
    else if (tab.kind === "diff") iconHtml = ICONS.diff;
    else if (tab.kind === "markdown-preview" || tab.kind === "live-preview" || tab.kind === "suave-plots" || tab.kind === "openvsp-3d") iconHtml = ICONS.preview;

    let labelClass = "tab-label";
    if (tab.kind === "file" && errFiles.has(tab.path)) labelClass += " has-error";
    else if (gitStatus === "M") labelClass += " git-modified";
    else if (gitStatus === "U") labelClass += " git-untracked";

    el.innerHTML = `
      <span class="tab-icon">${iconHtml}</span>
      <span class="${labelClass}">${escapeHtml(tab.title)}</span>
      <span class="tab-close-wrap" title="${tab.pinned ? "Unpin Tab" : "Close (Ctrl+W)"}">
        <span class="tab-dirty-dot"></span>
        <span class="tab-close-x">${tab.pinned ? "📌" : "✕"}</span>
      </span>
    `;

    el.onclick = () => {
      g.activeTabId = tab.id;
      state.activeGroup = groupIdx;
      renderGroup(groupIdx);
      updateActiveGroupClass();
      state.emit("tabs", { groupIdx, tab });
    };

    el.querySelector(".tab-close-wrap").onclick = (e) => {
      e.stopPropagation();
      if (tab.pinned) {
        tab.pinned = false;
        renderTabs(groupIdx);
      } else {
        state.closeTab(tab.id, groupIdx);
      }
    };

    el.oncontextmenu = (e) => {
      e.preventDefault();
      showMenu([
        { label: "Close", shortcut: "Ctrl+W", action: () => state.closeTab(tab.id, groupIdx) },
        { label: "Close Others", action: () => { g.tabs = [tab]; g.activeTabId = tab.id; state.emit("tabs", { groupIdx }); } },
        { label: "Close to the Right", action: () => { const i = g.tabs.indexOf(tab); g.tabs = g.tabs.slice(0, i + 1); state.emit("tabs", { groupIdx }); } },
        { label: "Close All", shortcut: "Ctrl+K Ctrl+W", action: () => { g.tabs = []; g.activeTabId = null; if (groupIdx === 1) state.layout.splitOpen = false; state.emit("tabs", { groupIdx }); state.emit("layout", {}); } },
        { sep: true },
        { label: tab.pinned ? "Unpin" : "Pin", action: () => { tab.pinned = !tab.pinned; renderTabs(groupIdx); } },
        { label: "Split Right", shortcut: "Ctrl+\\", action: () => { state.openTab({ ...tab }, 1); } },
        ...(tab.path ? [
          { sep: true },
          { label: "Copy Path (Windows)", action: () => { navigator.clipboard?.writeText(toWindowsPath(tab.path)); state.notify("Copied Windows path to clipboard."); } },
          { label: "Copy Relative Path", action: () => { navigator.clipboard?.writeText(tab.path); state.notify("Copied relative path."); } },
          { label: "Download File", action: () => vfs.downloadFile(tab.path) }
        ] : [])
      ], e.clientX, e.clientY);
    };

    container.appendChild(el);
    if (isActive) {
      requestAnimationFrame(() => el.scrollIntoView({ inline: "nearest", block: "nearest" }));
    }
  }
}

function renderEditorActions(groupIdx) {
  const el = document.getElementById(`editor-actions-${groupIdx}`);
  if (!el) return;
  el.innerHTML = "";
  const tab = state.getActiveTab(groupIdx);
  if (!tab) return;

  const addBtn = (icon, title, fn) => {
    const b = document.createElement("button");
    b.className = "icon-btn";
    b.title = title;
    b.innerHTML = icon;
    b.onclick = fn;
    el.appendChild(b);
  };

  if (tab.kind === "file") {
    const ext = tab.path.split(".").pop().toLowerCase();
    if (ext === "md") {
      addBtn(ICONS.preview, "Open Markdown Preview to the Side (Ctrl+K V)", () => openMarkdownPreview(tab.path, groupIdx === 0 ? 1 : 0));
    }
    if (ext === "html" || ext === "htm") {
      addBtn(ICONS.preview, "Open Live Server Preview", () => openLivePreview(tab.path, groupIdx === 0 ? 1 : 0));
    }
    if (["js", "ts", "mjs"].includes(ext)) {
      addBtn(ICONS.play, "Run / Debug Active File (F5)", () => commandRunner("workbench.action.debug.start"));
    }
    if (ext === "py") {
      addBtn(ICONS.play, "Run Python with Official SUAVE 2.5.2 (F5)", () => commandRunner("workbench.action.debug.start"));
    }
    const gitStatus = git.getStatus().fileStatusMap[tab.path];
    if (gitStatus === "M") {
      addBtn(ICONS.diff, "Open Changes (Git Diff)", () => openDiffTab(tab.path, git.getHeadContent(tab.path) ?? "", "HEAD", groupIdx));
    }
  }

  addBtn(ICONS.splitRight, "Split Editor Right (Ctrl+\\)", () => {
    const other = groupIdx === 0 ? 1 : 0;
    state.openTab({ ...tab }, other);
  });

  if (groupIdx === 1) {
    addBtn(ICONS.close, "Close Split Group", () => {
      state.groups[1].tabs = [];
      state.groups[1].activeTabId = null;
      state.layout.splitOpen = false;
      state.activeGroup = 0;
      state.emit("tabs", { groupIdx: 1 });
      state.emit("layout", {});
    });
  }
}

function renderBreadcrumbs(groupIdx) {
  const el = document.getElementById(`breadcrumbs-${groupIdx}`);
  if (!el) return;
  const tab = state.getActiveTab(groupIdx);
  if (!state.settings["breadcrumbs.enabled"] || !tab || !tab.path) {
    el.classList.add("hidden");
    return;
  }
  el.classList.remove("hidden");
  const parts = tab.path.split("/");
  const htmlParts = parts.map((part, idx) => {
    const isLast = idx === parts.length - 1;
    return `<span class="breadcrumb-item">${isLast ? getFileIcon(part) : ICONS.folderClosed}<span>${escapeHtml(part)}</span></span>`;
  });

  // Current enclosing symbol
  if (tab.kind === "file") {
    const content = getFileBufferContent(tab.path) || "";
    const symbols = extractSymbols(tab.path, content);
    const activeSym = [...symbols].reverse().find(s => s.line <= state.cursor.line);
    if (activeSym) {
      htmlParts.push(`<span class="breadcrumb-item" data-sym-line="${activeSym.line}" style="color:var(--fg-info);">ƒ ${escapeHtml(activeSym.name)}</span>`);
    }
  }

  el.innerHTML = htmlParts.join(`<span class="breadcrumb-sep">›</span>`);
  el.querySelectorAll("[data-sym-line]").forEach(item => {
    item.onclick = () => commandRunner("workbench.action.gotoSymbol");
  });
}

function updateActiveGroupClass() {
  document.getElementById("editor-group-0")?.classList.toggle("active", state.activeGroup === 0);
  document.getElementById("editor-group-1")?.classList.toggle("active", state.activeGroup === 1);
}

export function layoutEditors() {
  editors.forEach(e => e?.layout());
  diffEditors.forEach(d => d?.layout());
}

export async function initEditorManager() {
  await initMonacoEngine();

  // Listen for live preview iframe console messages
  window.addEventListener("message", (e) => {
    if (e.data && e.data.vscodePreviewConsole) {
      state.emit("debug-console", { level: e.data.level, text: `[Live Preview] ${e.data.text}` });
    }
  });

  state.on("tabs", () => {
    renderGroup(0);
    if (state.layout.splitOpen) renderGroup(1);
  });

  state.on("settings", ({ key, value }) => {
    if (key === "workbench.colorTheme") {
      applyWorkbenchTheme(value, monacoRef);
    }
    const opts = getMonacoOptions();
    editors.forEach(ed => ed?.updateOptions(opts));
    diffEditors.forEach(de => de?.updateOptions(opts));
    renderBreadcrumbs(0);
    renderBreadcrumbs(1);
  });

  state.on("breakpoints", () => {
    updateDecorationsForGroup(0);
    updateDecorationsForGroup(1);
  });

  state.on("debug-state", () => {
    updateDecorationsForGroup(0);
    updateDecorationsForGroup(1);
  });

  state.on("problems", () => {
    renderTabs(0);
    renderTabs(1);
  });

  git.subscribe(() => {
    renderTabs(0);
    renderTabs(1);
    renderEditorActions(0);
    renderEditorActions(1);
  });

  vfs.subscribe((ev) => {
    if (ev.type === "change" && ev.path) {
      const content = vfs.readFile(ev.path);
      if (content !== null && !state.dirtyFiles.has(ev.path)) {
        setFileBufferContent(ev.path, content);
      }
    }
    if (ev.type === "meta" && ev.path && monacoRef && models.has(ev.path)) {
      monacoRef.editor.setModelLanguage(models.get(ev.path), vfs.getLanguage(ev.path));
    }
    if (ev.type === "delete" && ev.path) {
      for (let g = 0; g < 2; g++) {
        const hit = state.groups[g].tabs.find(t => t.path === ev.path);
        if (hit) state.closeTab(hit.id, g);
      }
      if (models.has(ev.path)) {
        models.get(ev.path).dispose();
        models.delete(ev.path);
      }
    }
    if (ev.type === "rename") {
      for (let g = 0; g < 2; g++) {
        for (const t of state.groups[g].tabs) {
          if (t.path === ev.oldPath) {
            t.path = ev.newPath;
            t.id = `file:${ev.newPath}`;
            t.title = ev.newPath.split("/").pop();
            if (state.groups[g].activeTabId === `file:${ev.oldPath}`) {
              state.groups[g].activeTabId = t.id;
            }
          }
        }
      }
      if (models.has(ev.oldPath)) {
        models.get(ev.oldPath).dispose();
        models.delete(ev.oldPath);
      }
      renderGroup(0);
      if (state.layout.splitOpen) renderGroup(1);
    }
  });
}
