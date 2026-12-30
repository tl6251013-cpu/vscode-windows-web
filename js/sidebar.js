// Activity Bar + Primary Side Bar (Explorer, Search & Replace, Source Control Git, Run & Debug, Extensions)

import { vfs, toWindowsPath } from "./vfs.js";
import { git } from "./git.js";
import { state } from "./state.js";
import { WORKSPACE_NAME } from "./defaultWorkspace.js";
import { ICONS, getFileIcon } from "./icons.js";
import { showMenu, showPrompt, showModal, escapeHtml } from "./menus.js";
import { openFile, openDiffTab, revealLine, extractSymbols, getFileBufferContent, setFileBufferContent, openOfficialSuaveSourceTab } from "./editor.js";
import { getSuaveIndex } from "./suaveRuntime.js";

let runCmd = () => {};
const collapsedSections = new Set(["open-editors", "timeline"]);
let suaveLibFilter = "";
let suaveIndexLoaded = null;
const expandedSuaveDirs = new Set();

// Search state
const searchState = {
  query: "",
  replace: "",
  matchCase: false,
  wholeWord: false,
  useRegex: false,
  includeGlob: "",
  excludeGlob: ""
};
let extQuery = "";
let gitCommitMsg = "";
let selectedDebugConfig = "active-js";

export function initSidebar(commandRunner) {
  runCmd = commandRunner;
  renderActivityBar();
  renderSidebar();

  state.on("layout", () => { renderActivityBar(); renderSidebar(); });
  state.on("tabs", () => { if (state.layout.activeView === "explorer") renderSidebar(); });
  state.on("dirty", () => { if (state.layout.activeView === "explorer") renderSidebar(); });
  state.on("explorer-select", () => { if (state.layout.activeView === "explorer") renderSidebar(); });
  state.on("breakpoints", () => { if (state.layout.activeView === "debug") renderSidebar(); });
  state.on("debug-state", () => { if (state.layout.activeView === "debug") renderSidebar(); });
  state.on("extensions", () => { renderActivityBar(); renderSidebar(); });
  vfs.subscribe(() => {
    renderActivityBar();
    if (["explorer", "scm", "search"].includes(state.layout.activeView)) renderSidebar();
  });
  git.subscribe(() => {
    renderActivityBar();
    if (["explorer", "scm"].includes(state.layout.activeView)) renderSidebar();
  });
}

function renderActivityBar() {
  const top = document.getElementById("activitybar-top");
  const bottom = document.getElementById("activitybar-bottom");
  const gitCount = git.getStatus().totalCount;

  const views = [
    { id: "explorer", label: "Explorer (Ctrl+Shift+E)", icon: ICONS.explorer },
    { id: "search", label: "Search (Ctrl+Shift+F)", icon: ICONS.searchBig },
    { id: "scm", label: "Source Control (Ctrl+Shift+G)", icon: ICONS.git, badge: gitCount > 0 ? gitCount : null },
    { id: "debug", label: "Run and Debug (Ctrl+Shift+D)", icon: ICONS.debug, badge: state.debug.active ? "●" : null },
    { id: "extensions", label: "Extensions (Ctrl+Shift+X)", icon: ICONS.extensions }
  ];

  top.innerHTML = "";
  for (const v of views) {
    const btn = document.createElement("button");
    const isActive = state.layout.sidebarVisible && state.layout.activeView === v.id;
    btn.className = `activity-item${isActive ? " active" : ""}`;
    btn.title = v.label;
    btn.innerHTML = `${v.icon}${v.badge ? `<span class="activity-badge">${v.badge}</span>` : ""}`;
    btn.onclick = () => {
      if (state.layout.sidebarVisible && state.layout.activeView === v.id) {
        state.setLayout({ sidebarVisible: false });
      } else {
        state.setLayout({ sidebarVisible: true, activeView: v.id });
      }
    };
    top.appendChild(btn);
  }

  bottom.innerHTML = "";
  const accBtn = document.createElement("button");
  accBtn.className = "activity-item";
  accBtn.title = "Accounts";
  accBtn.innerHTML = ICONS.account;
  accBtn.onclick = (e) => {
    const r = accBtn.getBoundingClientRect();
    showMenu([
      { label: "Developer (Windows Local Profile)", disabled: true },
      { sep: true },
      { label: "Settings Sync: Local Storage Active", checked: true, action: () => state.notify("Workspace & settings auto-sync to browser localStorage.") },
      { label: "Download Workspace Backup (.zip)", action: () => runCmd("workbench.action.downloadZip") }
    ], r.right + 2, r.top - 60);
  };

  const gearBtn = document.createElement("button");
  gearBtn.className = "activity-item";
  gearBtn.title = "Manage";
  gearBtn.innerHTML = ICONS.gear;
  gearBtn.onclick = () => {
    const r = gearBtn.getBoundingClientRect();
    showMenu([
      { label: "Command Palette...", shortcut: "Ctrl+Shift+P", action: () => runCmd("workbench.action.showCommands") },
      { sep: true },
      { label: "Settings", shortcut: "Ctrl+,", action: () => runCmd("workbench.action.openSettings") },
      { label: "Extensions", shortcut: "Ctrl+Shift+X", action: () => runCmd("workbench.view.extensions") },
      { label: "Keyboard Shortcuts", shortcut: "Ctrl+K Ctrl+S", action: () => runCmd("workbench.action.openGlobalKeybindings") },
      { sep: true },
      { label: "Color Theme", shortcut: "Ctrl+K Ctrl+T", action: () => runCmd("workbench.action.selectTheme") },
      { sep: true },
      { label: "About VS Code Windows", action: () => runCmd("workbench.action.about") }
    ], r.right + 2, r.top - 180);
  };

  bottom.append(accBtn, gearBtn);
}

export function renderSidebar() {
  const titleEl = document.getElementById("sidebar-title");
  const actionsEl = document.getElementById("sidebar-header-actions");
  const contentEl = document.getElementById("sidebar-content");
  actionsEl.innerHTML = "";
  contentEl.innerHTML = "";

  const view = state.layout.activeView;
  if (view === "explorer") {
    titleEl.textContent = state.t("EXPLORER");
    renderExplorerView(contentEl, actionsEl);
  } else if (view === "search") {
    titleEl.textContent = state.t("SEARCH");
    renderSearchView(contentEl, actionsEl);
  } else if (view === "scm") {
    titleEl.textContent = state.t("SOURCE_CONTROL");
    renderGitView(contentEl, actionsEl);
  } else if (view === "debug") {
    titleEl.textContent = state.t("RUN_AND_DEBUG");
    renderDebugView(contentEl, actionsEl);
  } else if (view === "extensions") {
    titleEl.textContent = state.t("EXTENSIONS");
    renderExtensionsView(contentEl, actionsEl);
  }
}

function createCollapsibleSection(id, title, actions = [], bodyBuilder) {
  const sec = document.createElement("div");
  sec.className = `pane-section${collapsedSections.has(id) ? " collapsed" : ""}`;

  const header = document.createElement("div");
  header.className = "pane-section-header";
  header.innerHTML = `
    <div class="pane-section-left">
      <span class="pane-chevron">${ICONS.chevronDown}</span>
      <span>${escapeHtml(title)}</span>
    </div>
    <div class="pane-section-actions always-show"></div>
  `;
  const actWrap = header.querySelector(".pane-section-actions");
  for (const a of actions) {
    const b = document.createElement("button");
    b.className = "icon-btn";
    b.style.width = "20px";
    b.style.height = "20px";
    b.title = a.title;
    b.innerHTML = a.icon;
    b.onclick = (e) => { e.stopPropagation(); a.onClick(); };
    actWrap.appendChild(b);
  }
  header.onclick = () => {
    if (collapsedSections.has(id)) collapsedSections.delete(id);
    else collapsedSections.add(id);
    sec.classList.toggle("collapsed");
  };

  const body = document.createElement("div");
  body.className = "pane-section-body";
  bodyBuilder(body);

  sec.append(header, body);
  return sec;
}

// ---------------------------------------------------------------------------
// 1. EXPLORER VIEW (Open Editors, Workspace Tree, Outline, Timeline)
// ---------------------------------------------------------------------------
function renderExplorerView(container, headerActions) {
  const dlBtn = document.createElement("button");
  dlBtn.className = "icon-btn";
  dlBtn.title = "Download Workspace as ZIP";
  dlBtn.innerHTML = ICONS.download;
  dlBtn.onclick = () => runCmd("workbench.action.downloadZip");
  headerActions.appendChild(dlBtn);

  // OPEN EDITORS
  const allOpen = [...state.groups[0].tabs, ...state.groups[1].tabs];
  container.appendChild(createCollapsibleSection(
    "open-editors",
    `${state.t("OPEN_EDITORS")} (${allOpen.length})`,
    [],
    (body) => {
      if (!allOpen.length) {
        body.innerHTML = `<div class="pane-empty-hint">No open editors.</div>`;
        return;
      }
      for (let g = 0; g < 2; g++) {
        for (const tab of state.groups[g].tabs) {
          const row = document.createElement("div");
          row.className = `tree-row${state.activeGroup === g && state.groups[g].activeTabId === tab.id ? " selected" : ""}`;
          row.style.paddingLeft = "18px";
          row.innerHTML = `
            <span class="tree-icon">${tab.kind === "file" ? getFileIcon(tab.title) : ICONS.vscodeLogo}</span>
            <span class="tree-label">${escapeHtml(tab.title)}</span>
            ${tab.kind === "file" && state.dirtyFiles.has(tab.path) ? `<span class="tree-badge">●</span>` : ""}
          `;
          row.onclick = () => state.openTab(tab, g);
          body.appendChild(row);
        }
      }
    }
  ));

  // WORKSPACE TREE
  const gitMap = git.getStatus().fileStatusMap;
  const treeSection = createCollapsibleSection(
    "workspace-tree",
    WORKSPACE_NAME.toUpperCase(),
    [
      { icon: ICONS.newFile, title: "New File...", onClick: () => promptNewItem("file") },
      { icon: ICONS.newFolder, title: "New Folder...", onClick: () => promptNewItem("folder") },
      { icon: ICONS.upload, title: "Import Local File(s)", onClick: () => runCmd("workbench.action.files.openFile") },
      { icon: ICONS.collapseAll, title: "Collapse Folders in Explorer", onClick: () => { state.expandedFolders.clear(); renderSidebar(); } }
    ],
    (body) => {
      const renderDir = (dirPath, depth) => {
        const { folders, files } = vfs.listDirectory(dirPath);

        for (const fld of folders) {
          const name = fld.split("/").pop();
          const isOpen = state.expandedFolders.has(fld);
          const row = document.createElement("div");
          row.className = `tree-row${state.selectedExplorerPath === fld ? " selected" : ""}`;
          row.style.paddingLeft = `${10 + depth * 14}px`;
          row.innerHTML = `
            <span class="tree-chevron">${isOpen ? ICONS.chevronDown : ICONS.chevronRight}</span>
            <span class="tree-icon">${isOpen ? ICONS.folderOpen : ICONS.folderClosed}</span>
            <span class="tree-label">${escapeHtml(name)}</span>
          `;
          row.onclick = () => {
            state.selectedExplorerPath = fld;
            if (isOpen) state.expandedFolders.delete(fld);
            else state.expandedFolders.add(fld);
            state.persist();
            renderSidebar();
          };
          row.oncontextmenu = (e) => {
            e.preventDefault();
            showMenu([
              { label: "New File...", action: () => promptNewItem("file", fld) },
              { label: "New Folder...", action: () => promptNewItem("folder", fld) },
              { sep: true },
              { label: "Rename...", shortcut: "F2", action: () => promptRename(fld) },
              { label: "Delete", shortcut: "Delete", action: () => confirmDelete(fld) },
              { sep: true },
              { label: "Copy Path (Windows)", action: () => { navigator.clipboard?.writeText(toWindowsPath(fld)); state.notify("Copied path."); } }
            ], e.clientX, e.clientY);
          };
          body.appendChild(row);
          if (isOpen) renderDir(fld, depth + 1);
        }

        for (const fp of files) {
          const name = fp.split("/").pop();
          const st = gitMap[fp] || "";
          const row = document.createElement("div");
          row.className = `tree-row${state.selectedExplorerPath === fp ? " selected" : ""}`;
          row.style.paddingLeft = `${24 + depth * 14}px`;
          row.title = toWindowsPath(fp);
          row.innerHTML = `
            <span class="tree-icon">${getFileIcon(name)}</span>
            <span class="tree-label${st ? ` git-${st}` : ""}">${escapeHtml(name)}</span>
            ${st ? `<span class="tree-badge git-${st}">${st}</span>` : ""}
          `;
          row.onclick = () => openFile(fp);
          row.oncontextmenu = (e) => {
            e.preventDefault();
            showMenu([
              { label: "Open to the Side", action: () => openFile(fp, { groupIdx: 1 }) },
              { sep: true },
              { label: "Rename...", shortcut: "F2", action: () => promptRename(fp) },
              { label: "Duplicate", action: () => { const copy = fp.replace(/(\.[^.]+)?$/, "_copy$1"); vfs.copyFile(fp, copy); openFile(copy); } },
              { label: "Delete", shortcut: "Delete", action: () => confirmDelete(fp) },
              { sep: true },
              { label: "Copy Path (Windows)", action: () => { navigator.clipboard?.writeText(toWindowsPath(fp)); state.notify("Copied Windows path."); } },
              { label: "Copy Relative Path", action: () => { navigator.clipboard?.writeText(fp); state.notify("Copied relative path."); } },
              { label: "Download File", action: () => vfs.downloadFile(fp) }
            ], e.clientX, e.clientY);
          };
          body.appendChild(row);
        }
      };
      renderDir("", 0);
    }
  );
  treeSection.style.flex = "1";
  treeSection.style.minHeight = "120px";
  container.appendChild(treeSection);

  // FULL SUAVE-2.5.2 REPOSITORY TREE BROWSER (1,261 files — SUAVE, Vehicles, regression, doc, templates, ide)
  const suaveCountLabel = suaveIndexLoaded?.fileCount || 1261;
  container.appendChild(createCollapsibleSection(
    "suave-library",
    `SUAVE-2.5.2 (${suaveCountLabel.toLocaleString()})`,
    [
      { icon: ICONS.collapseAll, title: "Collapse SUAVE-2.5.2 Folders", onClick: () => { expandedSuaveDirs.clear(); renderSidebar(); } }
    ],
    (body) => {
      const wrap = document.createElement("div");
      wrap.style.padding = "6px 8px";
      wrap.innerHTML = `<input id="suave-lib-filter" class="vscode-input" placeholder="Search ${suaveCountLabel.toLocaleString()} SUAVE files (e.g. VTOL, concorde, B737, Fidelity_Zero)..." value="${escapeHtml(suaveLibFilter)}" />`;
      const listWrap = document.createElement("div");
      listWrap.style.cssText = "max-height:290px;overflow-y:auto;";
      body.append(wrap, listWrap);

      const buildSuaveTree = (fileList) => {
        const root = { dirs: new Map(), files: [] };
        for (const rel of fileList) {
          const parts = rel.split("/");
          let node = root;
          for (let i = 0; i < parts.length - 1; i++) {
            const d = parts[i];
            if (!node.dirs.has(d)) node.dirs.set(d, { dirs: new Map(), files: [] });
            node = node.dirs.get(d);
          }
          node.files.push({ name: parts[parts.length - 1], rel });
        }
        return root;
      };

      const renderMatches = (indexObj) => {
        const q = suaveLibFilter.trim().toLowerCase();
        const files = indexObj.files || [];
        listWrap.innerHTML = "";

        if (q) {
          const matched = files.filter(f => f.toLowerCase().includes(q)).slice(0, 80);
          if (!matched.length) {
            listWrap.innerHTML = `<div class="pane-empty-hint">No matching SUAVE-2.5.2 files.</div>`;
            return;
          }
          for (const rel of matched) {
            const row = document.createElement("div");
            row.className = "tree-row";
            row.style.paddingLeft = "10px";
            row.title = `SUAVE-2.5.2/${rel}`;
            row.innerHTML = `
              <span class="tree-icon">${getFileIcon(rel)}</span>
              <span class="tree-label">${escapeHtml(rel.split("/").pop())}</span>
              <span style="color:var(--fg-muted);font-size:10.5px;overflow:hidden;text-overflow:ellipsis;max-width:110px;">${escapeHtml(rel.split("/").slice(0, -1).join("/"))}</span>
            `;
            row.onclick = () => openOfficialSuaveSourceTab(rel);
            listWrap.appendChild(row);
          }
          return;
        }

        const tree = indexObj._tree || (indexObj._tree = buildSuaveTree(files));
        const renderNode = (node, prefix, depth) => {
          const dirNames = [...node.dirs.keys()].sort((a, b) => a.localeCompare(b));
          for (const dName of dirNames) {
            const dirPath = prefix ? `${prefix}/${dName}` : dName;
            const isOpen = expandedSuaveDirs.has(dirPath);
            const row = document.createElement("div");
            row.className = "tree-row";
            row.style.paddingLeft = `${8 + depth * 12}px`;
            row.title = `SUAVE-2.5.2/${dirPath}`;
            row.innerHTML = `
              <span class="tree-chevron">${isOpen ? ICONS.chevronDown : ICONS.chevronRight}</span>
              <span class="tree-icon">${isOpen ? ICONS.folderOpen : ICONS.folderClosed}</span>
              <span class="tree-label">${escapeHtml(dName)}</span>
            `;
            row.onclick = () => {
              if (isOpen) expandedSuaveDirs.delete(dirPath);
              else expandedSuaveDirs.add(dirPath);
              renderMatches(indexObj);
            };
            listWrap.appendChild(row);
            if (isOpen) renderNode(node.dirs.get(dName), dirPath, depth + 1);
          }

          const sortedFiles = [...node.files].sort((a, b) => a.name.localeCompare(b.name));
          for (const item of sortedFiles) {
            const row = document.createElement("div");
            row.className = "tree-row";
            row.style.paddingLeft = `${22 + depth * 12}px`;
            row.title = `SUAVE-2.5.2/${item.rel}`;
            row.innerHTML = `
              <span class="tree-icon">${getFileIcon(item.name)}</span>
              <span class="tree-label">${escapeHtml(item.name)}</span>
            `;
            row.onclick = () => openOfficialSuaveSourceTab(item.rel);
            listWrap.appendChild(row);
          }
        };
        renderNode(tree, "", 0);
      };

      const inp = wrap.querySelector("#suave-lib-filter");
      inp.oninput = () => {
        suaveLibFilter = inp.value;
        if (suaveIndexLoaded) renderMatches(suaveIndexLoaded);
      };

      if (suaveIndexLoaded) {
        renderMatches(suaveIndexLoaded);
      } else {
        listWrap.innerHTML = `<div class="pane-empty-hint">Loading SUAVE-2.5.2 repository index...</div>`;
        getSuaveIndex().then((idx) => {
          suaveIndexLoaded = idx;
          renderMatches(idx);
        }).catch(() => {
          listWrap.innerHTML = `<div class="pane-empty-hint">SUAVE-2.5.2 index unavailable.</div>`;
        });
      }
    }
  ));

  // OUTLINE
  container.appendChild(createCollapsibleSection("outline", state.t("OUTLINE"), [], (body) => {
    const tab = state.getActiveTab();
    if (!tab || tab.kind !== "file") {
      body.innerHTML = `<div class="pane-empty-hint">No symbols found in active editor.</div>`;
      return;
    }
    const syms = extractSymbols(tab.path, getFileBufferContent(tab.path) || "");
    if (!syms.length) {
      body.innerHTML = `<div class="pane-empty-hint">No symbols found in ${escapeHtml(tab.title)}.</div>`;
      return;
    }
    for (const sym of syms) {
      const row = document.createElement("div");
      row.className = "tree-row";
      row.style.paddingLeft = "18px";
      row.innerHTML = `
        <span style="color:var(--fg-info);font-size:11px;min-width:28px;">${escapeHtml(sym.kind)}</span>
        <span class="tree-label">${escapeHtml(sym.name)}</span>
        <span style="color:var(--fg-muted);font-size:11px;">:${sym.line}</span>
      `;
      row.onclick = () => revealLine(sym.line);
      body.appendChild(row);
    }
  }));

  // TIMELINE
  container.appendChild(createCollapsibleSection("timeline", state.t("TIMELINE"), [], (body) => {
    const tab = state.getActiveTab();
    if (!tab || tab.kind !== "file") {
      body.innerHTML = `<div class="pane-empty-hint">Open a file to inspect its local history timeline.</div>`;
      return;
    }
    const snaps = vfs.getTimeline(tab.path);
    if (!snaps.length) {
      body.innerHTML = `<div class="pane-empty-hint">No snapshots yet. Save file (Ctrl+S) to record snapshots.</div>`;
      return;
    }
    for (const snap of snaps) {
      const time = new Date(snap.timestamp).toLocaleTimeString();
      const row = document.createElement("div");
      row.className = "tree-row";
      row.style.paddingLeft = "18px";
      row.title = "Click to compare snapshot with current file";
      row.innerHTML = `
        <span style="color:var(--accent);">●</span>
        <span class="tree-label">${escapeHtml(snap.label)}</span>
        <span style="color:var(--fg-muted);font-size:11px;">${time}</span>
      `;
      row.onclick = () => openDiffTab(tab.path, snap.content, `${snap.label} ${time}`);
      body.appendChild(row);
    }
  }));
}

export async function promptNewItem(type, baseFolder = null) {
  let prefix = "";
  if (baseFolder) {
    prefix = `${baseFolder}/`;
  } else if (state.selectedExplorerPath) {
    prefix = vfs.isFolder(state.selectedExplorerPath)
      ? `${state.selectedExplorerPath}/`
      : state.selectedExplorerPath.includes("/") ? state.selectedExplorerPath.replace(/\/[^/]+$/, "/") : "";
  }
  const name = await showPrompt({
    title: type === "file" ? "New File" : "New Folder",
    message: `Enter ${type} path relative to workspace root:`,
    defaultValue: prefix,
    placeholder: type === "file" ? "src/example.js" : "src/components"
  });
  if (!name || !name.trim()) return;
  const clean = name.trim();
  if (type === "file") {
    vfs.writeFile(clean, "", { recordTimeline: true, label: "File Created" });
    if (clean.includes("/")) state.expandedFolders.add(clean.split("/").slice(0, -1).join("/"));
    openFile(clean);
  } else {
    vfs.createFolder(clean);
    state.expandedFolders.add(clean);
  }
  renderSidebar();
}

async function promptRename(oldPath) {
  const next = await showPrompt({
    title: "Rename",
    message: `Rename '${oldPath}' to:`,
    defaultValue: oldPath
  });
  if (next && next.trim() && next.trim() !== oldPath) {
    if (!vfs.renamePath(oldPath, next.trim())) {
      state.notify("Could not rename (target may already exist).", "error");
    }
  }
}

async function confirmDelete(path) {
  const res = await showModal({
    title: "Delete Confirmation",
    bodyHTML: `<p style="margin:0;">Are you sure you want to permanently delete <code>${escapeHtml(path)}</code>?</p>`,
    buttons: [
      { label: "Cancel", value: "cancel" },
      { label: "Delete", value: "delete", primary: true }
    ]
  });
  if (res === "delete") {
    vfs.deletePath(path);
    state.notify(`Deleted ${path}`);
  }
}

// ---------------------------------------------------------------------------
// 2. SEARCH & REPLACE VIEW
// ---------------------------------------------------------------------------
function renderSearchView(container) {
  const panel = document.createElement("div");
  panel.className = "search-panel";
  panel.innerHTML = `
    <div class="search-input-wrap">
      <input id="search-query" class="vscode-input" placeholder="Search" value="${escapeHtml(searchState.query)}" />
      <div class="search-toggles">
        <button class="search-toggle-btn${searchState.matchCase ? " active" : ""}" id="st-case" title="Match Case (Alt+C)">Aa</button>
        <button class="search-toggle-btn${searchState.wholeWord ? " active" : ""}" id="st-word" title="Match Whole Word (Alt+W)">ab</button>
        <button class="search-toggle-btn${searchState.useRegex ? " active" : ""}" id="st-regex" title="Use Regular Expression (Alt+R)">.*</button>
      </div>
    </div>
    <div style="display:flex;gap:4px;">
      <input id="search-replace" class="vscode-input" placeholder="Replace" value="${escapeHtml(searchState.replace)}" />
      <button class="vscode-btn small" id="btn-replace-all" title="Replace All">All</button>
    </div>
    <input id="search-include" class="vscode-input" placeholder="files to include (e.g. src/, *.js)" value="${escapeHtml(searchState.includeGlob)}" />
    <div class="search-summary" id="search-summary"></div>
  `;

  const resultsEl = document.createElement("div");
  resultsEl.className = "search-results";
  container.append(panel, resultsEl);

  const buildRegex = () => {
    if (!searchState.query) return null;
    try {
      let src = searchState.useRegex ? searchState.query : searchState.query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (searchState.wholeWord) src = `\\b${src}\\b`;
      return new RegExp(src, searchState.matchCase ? "g" : "gi");
    } catch (_) {
      return "INVALID";
    }
  };

  const matchGlob = (path, glob) => {
    if (!glob.trim()) return true;
    const patterns = glob.split(",").map(s => s.trim()).filter(Boolean);
    return patterns.some(p => {
      if (p.startsWith("*.")) return path.endsWith(p.slice(1));
      return path.toLowerCase().includes(p.toLowerCase());
    });
  };

  const runSearch = () => {
    const summaryEl = panel.querySelector("#search-summary");
    resultsEl.innerHTML = "";
    const re = buildRegex();
    if (!re) {
      summaryEl.textContent = "Type to search across all workspace files.";
      return;
    }
    if (re === "INVALID") {
      summaryEl.innerHTML = `<span style="color:var(--fg-error);">Invalid regular expression</span>`;
      return;
    }

    let totalMatches = 0;
    const groups = [];
    for (const fp of vfs.listFiles()) {
      if (!matchGlob(fp, searchState.includeGlob)) continue;
      const content = getFileBufferContent(fp) ?? vfs.readFile(fp) ?? "";
      const lines = content.split(/\r?\n/);
      const matches = [];
      lines.forEach((line, idx) => {
        re.lastIndex = 0;
        const m = re.exec(line);
        if (m) {
          matches.push({ line: idx + 1, col: m.index + 1, text: line, match: m[0] });
          totalMatches++;
        }
      });
      if (matches.length) groups.push({ path: fp, matches });
    }

    summaryEl.textContent = `${totalMatches} result${totalMatches === 1 ? "" : "s"} in ${groups.length} file${groups.length === 1 ? "" : "s"}`;

    for (const grp of groups) {
      const gEl = document.createElement("div");
      gEl.className = "search-file-group";
      gEl.innerHTML = `
        <div class="search-file-header">
          ${getFileIcon(grp.path)}
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(grp.path)}</span>
          <span class="panel-tab-badge">${grp.matches.length}</span>
        </div>
      `;
      for (const m of grp.matches) {
        const row = document.createElement("div");
        row.className = "search-match-row";
        const highlighted = escapeHtml(m.text.trim()).replace(
          new RegExp(escapeHtml(m.match).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), searchState.matchCase ? "g" : "gi"),
          (hit) => `<span class="search-match-hl">${hit}</span>`
        );
        row.innerHTML = `<span class="search-match-ln">${m.line}</span><span>${highlighted}</span>`;
        row.onclick = () => openFile(grp.path, { line: m.line, col: m.col });
        gEl.appendChild(row);
      }
      resultsEl.appendChild(gEl);
    }
  };

  panel.querySelector("#search-query").oninput = (e) => { searchState.query = e.target.value; runSearch(); };
  panel.querySelector("#search-replace").oninput = (e) => { searchState.replace = e.target.value; };
  panel.querySelector("#search-include").oninput = (e) => { searchState.includeGlob = e.target.value; runSearch(); };
  panel.querySelector("#st-case").onclick = () => { searchState.matchCase = !searchState.matchCase; renderSidebar(); };
  panel.querySelector("#st-word").onclick = () => { searchState.wholeWord = !searchState.wholeWord; renderSidebar(); };
  panel.querySelector("#st-regex").onclick = () => { searchState.useRegex = !searchState.useRegex; renderSidebar(); };

  panel.querySelector("#btn-replace-all").onclick = () => {
    const re = buildRegex();
    if (!re || re === "INVALID") return;
    let count = 0;
    for (const fp of vfs.listFiles()) {
      if (!matchGlob(fp, searchState.includeGlob)) continue;
      const content = getFileBufferContent(fp) ?? vfs.readFile(fp) ?? "";
      const next = content.replace(re, searchState.replace);
      if (next !== content) {
        vfs.writeFile(fp, next, { recordTimeline: true, label: "Search & Replace" });
        setFileBufferContent(fp, next);
        count++;
      }
    }
    state.notify(`Replaced occurrences in ${count} file(s).`);
    runSearch();
  };

  runSearch();
}

// ---------------------------------------------------------------------------
// 3. SOURCE CONTROL (GIT) VIEW
// ---------------------------------------------------------------------------
function renderGitView(container, headerActions) {
  const moreBtn = document.createElement("button");
  moreBtn.className = "icon-btn";
  moreBtn.title = "More Git Actions";
  moreBtn.textContent = "⋯";
  moreBtn.onclick = (e) => {
    const r = moreBtn.getBoundingClientRect();
    showMenu([
      { label: "Stage All Changes", action: () => git.stageAll() },
      { label: "Unstage All Changes", action: () => git.unstageAll() },
      { sep: true },
      { label: "Create Branch...", action: () => runCmd("git.createBranch") },
      { label: "Checkout Branch...", action: () => runCmd("git.checkout") },
      { sep: true },
      { label: "Stash Changes", action: () => { const res = git.stash(); state.notify(res.ok ? "Saved working directory to stash." : res.error); } },
      { label: "Pop Latest Stash", action: () => { const res = git.stashPop(); state.notify(res.ok ? "Applied stash." : res.error); } }
    ], r.left - 120, r.bottom + 4);
  };
  headerActions.appendChild(moreBtn);

  const status = git.getStatus();

  const branchBar = document.createElement("div");
  branchBar.className = "git-branch-bar";
  branchBar.innerHTML = `
    <span style="display:inline-flex;align-items:center;gap:5px;">${ICONS.branch} <strong>${escapeHtml(git.branch)}</strong></span>
    <button class="vscode-btn small" id="git-switch-branch">Switch Branch</button>
  `;
  branchBar.querySelector("#git-switch-branch").onclick = () => runCmd("git.checkout");
  container.appendChild(branchBar);

  const commitBox = document.createElement("div");
  commitBox.className = "git-commit-box";
  commitBox.innerHTML = `
    <textarea id="git-commit-msg" class="vscode-textarea" rows="2" placeholder="Message (Ctrl+Enter to commit on '${escapeHtml(git.branch)}')">${escapeHtml(gitCommitMsg)}</textarea>
    <button class="vscode-btn primary full" id="git-commit-btn">${ICONS.check} Commit</button>
  `;
  const ta = commitBox.querySelector("#git-commit-msg");
  const doCommit = () => {
    const res = git.commit(ta.value);
    if (res.ok) {
      gitCommitMsg = "";
      state.appendOutput("Git", `[${git.branch} ${res.commit.hash}] ${res.commit.message}`);
      state.notify(`Committed ${res.commit.hash}: ${res.commit.message}`);
    } else {
      state.notify(res.error, "warning");
    }
  };
  ta.oninput = () => { gitCommitMsg = ta.value; };
  ta.onkeydown = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); doCommit(); } };
  commitBox.querySelector("#git-commit-btn").onclick = doCommit;
  container.appendChild(commitBox);

  // STAGED CHANGES
  if (status.staged.length > 0) {
    container.appendChild(createCollapsibleSection(
      "git-staged",
      `STAGED CHANGES (${status.staged.length})`,
      [{ icon: "−", title: "Unstage All", onClick: () => git.unstageAll() }],
      (body) => {
        for (const item of status.staged) {
          const row = document.createElement("div");
          row.className = "tree-row";
          row.style.paddingLeft = "14px";
          row.innerHTML = `
            <span class="tree-icon">${getFileIcon(item.path)}</span>
            <span class="tree-label git-${item.status}">${escapeHtml(item.path)}</span>
            <span class="tree-row-actions">
              <button class="icon-btn" style="width:18px;height:18px;" title="Unstage">−</button>
            </span>
            <span class="tree-badge git-${item.status}">${item.status}</span>
          `;
          row.onclick = () => openDiffTab(item.path, git.getHeadContent(item.path) ?? "", "HEAD");
          row.querySelector("button").onclick = (e) => { e.stopPropagation(); git.unstage(item.path); };
          body.appendChild(row);
        }
      }
    ));
  }

  // CHANGES
  container.appendChild(createCollapsibleSection(
    "git-changes",
    `CHANGES (${status.changes.length})`,
    [{ icon: ICONS.plus, title: "Stage All Changes", onClick: () => git.stageAll() }],
    (body) => {
      if (!status.changes.length) {
        body.innerHTML = `<div class="pane-empty-hint">Working tree clean.</div>`;
        return;
      }
      for (const item of status.changes) {
        const row = document.createElement("div");
        row.className = "tree-row";
        row.style.paddingLeft = "14px";
        row.title = "Click to view diff";
        row.innerHTML = `
          <span class="tree-icon">${getFileIcon(item.path)}</span>
          <span class="tree-label git-${item.status}">${escapeHtml(item.path)}</span>
          <span class="tree-row-actions">
            <button class="icon-btn act-discard" style="width:18px;height:18px;" title="Discard Changes">${ICONS.discard}</button>
            <button class="icon-btn act-stage" style="width:18px;height:18px;" title="Stage Changes">${ICONS.plus}</button>
          </span>
          <span class="tree-badge git-${item.status}">${item.status}</span>
        `;
        row.onclick = () => openDiffTab(item.path, git.getHeadContent(item.path) ?? "", "HEAD");
        row.querySelector(".act-discard").onclick = (e) => { e.stopPropagation(); git.discard(item.path); };
        row.querySelector(".act-stage").onclick = (e) => { e.stopPropagation(); git.stage(item.path); };
        body.appendChild(row);
      }
    }
  ));

  // COMMIT HISTORY
  const commits = git.getCommits();
  container.appendChild(createCollapsibleSection("git-commits", `COMMITS (${commits.length})`, [], (body) => {
    for (const c of commits) {
      const el = document.createElement("div");
      el.className = "git-commit-item";
      el.innerHTML = `
        <div class="git-commit-msg">${escapeHtml(c.message)}</div>
        <div class="git-commit-meta">
          <span>${c.hash} • ${escapeHtml(c.author)}</span>
          <span>${new Date(c.date).toLocaleTimeString()}</span>
        </div>
      `;
      body.appendChild(el);
    }
  }));
}

// ---------------------------------------------------------------------------
// 4. RUN & DEBUG VIEW
// ---------------------------------------------------------------------------
function renderDebugView(container) {
  const ctrl = document.createElement("div");
  ctrl.className = "debug-controls-box";
  ctrl.innerHTML = `
    <button class="vscode-btn primary" id="dbg-start-btn" title="Start Debugging / Run (F5)">${ICONS.play}</button>
    <select id="dbg-config-select" class="vscode-select">
      <option value="active-js"${selectedDebugConfig === "active-js" ? " selected" : ""}>Run Active File (Python SUAVE / OpenVSP / JS)</option>
      <option value="openvsp-b737"${selectedDebugConfig === "openvsp-b737" ? " selected" : ""}>OpenVSP 3D: Boeing 737-800 CAD Viewer</option>
      <option value="suave-b737"${selectedDebugConfig === "suave-b737" ? " selected" : ""}>SUAVE 2.5.2: Boeing 737-800 Mission</option>
      <option value="suave-verify"${selectedDebugConfig === "suave-verify" ? " selected" : ""}>SUAVE 2.5.2: Verify Formulas</option>
      <option value="algorithms"${selectedDebugConfig === "algorithms" ? " selected" : ""}>Debug src/algorithms.js (Node.js)</option>
      <option value="live-html"${selectedDebugConfig === "live-html" ? " selected" : ""}>Launch index.html (Live Server)</option>
    </select>
  `;
  const sel = ctrl.querySelector("#dbg-config-select");
  sel.onchange = () => { selectedDebugConfig = sel.value; };
  ctrl.querySelector("#dbg-start-btn").onclick = () => {
    const mode = sel.value;
    if (mode === "live-html") runCmd("liveServer.goLive");
    else if (mode === "openvsp-b737") { openFile("suave_projects/openvsp_B737_3d.py"); setTimeout(() => runCmd("workbench.action.debug.start"), 60); }
    else if (mode === "suave-b737") { openFile("suave_projects/mission_B737.py"); setTimeout(() => runCmd("workbench.action.debug.start"), 60); }
    else if (mode === "suave-verify") { openFile("suave_projects/verify_suave_252.py"); setTimeout(() => runCmd("workbench.action.debug.start"), 60); }
    else if (mode === "algorithms") { openFile("src/algorithms.js"); setTimeout(() => runCmd("workbench.action.debug.start"), 60); }
    else runCmd("workbench.action.debug.start");
  };
  container.appendChild(ctrl);

  // VARIABLES
  container.appendChild(createCollapsibleSection("dbg-vars", "VARIABLES", [], (body) => {
    const entries = Object.entries(state.debug.variables || {});
    if (!entries.length) {
      body.innerHTML = `<div class="pane-empty-hint">${state.debug.active ? "No local variables captured at current line." : "Not debugging. Set a breakpoint in the gutter & press F5."}</div>`;
      return;
    }
    for (const [k, v] of entries) {
      const row = document.createElement("div");
      row.className = "debug-var-row";
      row.innerHTML = `<span class="debug-var-name">${escapeHtml(k)}:</span><span class="debug-var-val">${escapeHtml(String(v))}</span>`;
      body.appendChild(row);
    }
  }));

  // WATCH
  container.appendChild(createCollapsibleSection(
    "dbg-watch",
    "WATCH",
    [{
      icon: ICONS.plus,
      title: "Add Watch Expression",
      onClick: async () => {
        const expr = await showPrompt({ title: "Add Watch Expression", placeholder: "e.g. sequence.length" });
        if (expr && expr.trim()) {
          state.debug.watches.push(expr.trim());
          renderSidebar();
        }
      }
    }],
    (body) => {
      for (const expr of state.debug.watches) {
        const val = state.debug.variables && expr in state.debug.variables ? state.debug.variables[expr] : "not available";
        const row = document.createElement("div");
        row.className = "debug-var-row";
        row.innerHTML = `<span class="debug-var-name">${escapeHtml(expr)}:</span><span class="debug-var-val">${escapeHtml(String(val))}</span>`;
        body.appendChild(row);
      }
    }
  ));

  // CALL STACK
  container.appendChild(createCollapsibleSection("dbg-stack", "CALL STACK", [], (body) => {
    if (!state.debug.callStack.length) {
      body.innerHTML = `<div class="pane-empty-hint">No active debug session.</div>`;
      return;
    }
    for (const frame of state.debug.callStack) {
      const row = document.createElement("div");
      row.className = "tree-row";
      row.style.paddingLeft = "14px";
      row.innerHTML = `<span class="tree-label">${escapeHtml(frame.name)}</span><span style="color:var(--fg-muted);font-size:11px;">${escapeHtml(frame.path)}:${frame.line}</span>`;
      row.onclick = () => openFile(frame.path, { line: frame.line });
      body.appendChild(row);
    }
  }));

  // BREAKPOINTS
  const allBps = [];
  for (const [p, set] of Object.entries(state.breakpoints)) {
    for (const ln of [...set].sort((a, b) => a - b)) allBps.push({ path: p, line: ln });
  }
  container.appendChild(createCollapsibleSection(
    "dbg-bps",
    `BREAKPOINTS (${allBps.length})`,
    [{ icon: ICONS.trash, title: "Remove All Breakpoints", onClick: () => runCmd("workbench.debug.viewlet.action.removeAllBreakpoints") }],
    (body) => {
      if (!allBps.length) {
        body.innerHTML = `<div class="pane-empty-hint">Click the left gutter of any code file (or press F9) to add breakpoints.</div>`;
        return;
      }
      for (const bp of allBps) {
        const row = document.createElement("div");
        row.className = "tree-row";
        row.style.paddingLeft = "14px";
        row.innerHTML = `
          <span style="color:var(--fg-error);">●</span>
          <span class="tree-label">${escapeHtml(bp.path)}</span>
          <span style="color:var(--fg-muted);font-size:11px;">Ln ${bp.line}</span>
          <button class="icon-btn" style="width:18px;height:18px;" title="Remove">✕</button>
        `;
        row.onclick = () => openFile(bp.path, { line: bp.line });
        row.querySelector("button").onclick = (e) => { e.stopPropagation(); state.toggleBreakpoint(bp.path, bp.line); };
        body.appendChild(row);
      }
    }
  ));
}

// ---------------------------------------------------------------------------
// 5. EXTENSIONS MARKETPLACE VIEW
// ---------------------------------------------------------------------------
function renderExtensionsView(container) {
  const box = document.createElement("div");
  box.className = "ext-search-box";
  box.innerHTML = `<input id="ext-search-input" class="vscode-input" placeholder="Search Extensions in Marketplace..." value="${escapeHtml(extQuery)}" />`;
  container.appendChild(box);

  const list = document.createElement("div");
  list.style.flex = "1";
  list.style.overflowY = "auto";
  container.appendChild(list);

  const renderList = () => {
    const q = extQuery.trim().toLowerCase();
    list.innerHTML = "";
    const filtered = state.extensions.filter(e =>
      !q || e.name.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q) || e.publisher.toLowerCase().includes(q)
    );
    for (const ext of filtered) {
      const el = document.createElement("div");
      el.className = "ext-item";
      el.innerHTML = `
        <div class="ext-icon" style="background:${ext.color};">${escapeHtml(ext.badge)}</div>
        <div class="ext-body">
          <div class="ext-name">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(ext.name)}</span>
          </div>
          <div class="ext-desc" title="${escapeHtml(ext.desc)}">${escapeHtml(ext.desc)}</div>
          <div class="ext-footer">
            <span>${escapeHtml(ext.publisher)} • ★ ${ext.rating} • ${ext.installs}</span>
            <button class="vscode-btn small ${ext.installed ? "" : "primary"}" data-toggle-ext="${ext.id}">
              ${ext.installed ? "Uninstall" : "Install"}
            </button>
          </div>
        </div>
      `;
      el.querySelector("[data-toggle-ext]").onclick = (e) => {
        e.stopPropagation();
        ext.installed = !ext.installed;
        state.persist();
        state.emit("extensions", ext);
        state.appendOutput("Extension Host", `${ext.installed ? "Installed" : "Uninstalled"} extension '${ext.id}' (v${ext.version}).`);

        if (ext.installed && ext.themeId) {
          state.notify(`Installed ${ext.name}. Apply theme now?`, "info", [
            { label: "Set Color Theme", run: () => state.setSetting("workbench.colorTheme", ext.themeId) }
          ]);
        } else if (ext.langPack === "vi") {
          state.notify(ext.installed ? "Đã bật gói giao diện Tiếng Việt cho VS Code!" : "Switched UI language back to English.");
        } else {
          state.notify(`${ext.installed ? "Installed" : "Uninstalled"} ${ext.name}.`);
        }
      };
      list.appendChild(el);
    }
  };

  box.querySelector("#ext-search-input").oninput = (e) => { extQuery = e.target.value; renderList(); };
  renderList();
}
