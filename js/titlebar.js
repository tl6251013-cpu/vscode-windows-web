// Authentic Windows Custom Title Bar: Full Menu Bar, Nav Arrows, Command Center, Layout Controls, Windows Min/Max/Close

import { state } from "./state.js";
import { WORKSPACE_NAME } from "./defaultWorkspace.js";
import { ICONS } from "./icons.js";
import { showMenu, closeAllMenus, showModal } from "./menus.js";

let runCmd = () => {};
let openMenuKey = null;

function getMenuDefinitions() {
  const s = state.settings;
  const l = state.layout;
  return [
    {
      key: "File",
      items: [
        { label: "New Text File", shortcut: "Ctrl+N", action: () => runCmd("workbench.action.files.newUntitledFile") },
        { label: "New File...", shortcut: "Ctrl+Alt+Win+N", action: () => runCmd("explorer.newFile") },
        { label: "New Folder...", action: () => runCmd("explorer.newFolder") },
        { sep: true },
        { label: "Open File...", shortcut: "Ctrl+O", action: () => runCmd("workbench.action.files.openFile") },
        { label: "Open Folder...", shortcut: "Ctrl+K Ctrl+O", action: () => runCmd("workbench.action.files.openFolder") },
        { sep: true },
        { label: "Save", shortcut: "Ctrl+S", action: () => runCmd("workbench.action.files.save") },
        { label: "Save As (Download)...", shortcut: "Ctrl+Shift+S", action: () => runCmd("workbench.action.files.saveAs") },
        { label: "Save All", shortcut: "Ctrl+K S", action: () => runCmd("workbench.action.files.saveAll") },
        { label: "Download Workspace (.zip)", action: () => runCmd("workbench.action.downloadZip") },
        { sep: true },
        {
          label: "Auto Save",
          checked: s["files.autoSave"] === "afterDelay",
          action: () => state.setSetting("files.autoSave", s["files.autoSave"] === "afterDelay" ? "off" : "afterDelay")
        },
        {
          label: "Preferences",
          submenu: [
            { label: "Settings", shortcut: "Ctrl+,", action: () => runCmd("workbench.action.openSettings") },
            { label: "Keyboard Shortcuts", shortcut: "Ctrl+K Ctrl+S", action: () => runCmd("workbench.action.openGlobalKeybindings") },
            { label: "Color Theme", shortcut: "Ctrl+K Ctrl+T", action: () => runCmd("workbench.action.selectTheme") },
            { label: "Extensions", shortcut: "Ctrl+Shift+X", action: () => runCmd("workbench.view.extensions") }
          ]
        },
        { sep: true },
        { label: "Close Editor", shortcut: "Ctrl+W", action: () => runCmd("workbench.action.closeActiveEditor") },
        { label: "Close All Editors", shortcut: "Ctrl+K Ctrl+W", action: () => runCmd("workbench.action.closeAllEditors") },
        { sep: true },
        { label: "Reset Default Workspace...", action: () => runCmd("workbench.action.resetWorkspace") }
      ]
    },
    {
      key: "Edit",
      items: [
        { label: "Undo", shortcut: "Ctrl+Z", action: () => runCmd("editor.undo") },
        { label: "Redo", shortcut: "Ctrl+Y", action: () => runCmd("editor.redo") },
        { sep: true },
        { label: "Cut", shortcut: "Ctrl+X", action: () => document.execCommand("cut") },
        { label: "Copy", shortcut: "Ctrl+C", action: () => document.execCommand("copy") },
        { label: "Paste", shortcut: "Ctrl+V", action: () => navigator.clipboard?.readText().then(() => runCmd("editor.paste")).catch(() => {}) },
        { sep: true },
        { label: "Find", shortcut: "Ctrl+F", action: () => runCmd("editor.action.find") },
        { label: "Replace", shortcut: "Ctrl+H", action: () => runCmd("editor.action.replace") },
        { sep: true },
        { label: "Find in Files", shortcut: "Ctrl+Shift+F", action: () => runCmd("workbench.view.search") },
        { sep: true },
        { label: "Toggle Line Comment", shortcut: "Ctrl+/", action: () => runCmd("editor.action.commentLine") },
        { label: "Toggle Block Comment", shortcut: "Shift+Alt+A", action: () => runCmd("editor.action.blockComment") },
        { label: "Format Document", shortcut: "Shift+Alt+F", action: () => runCmd("editor.action.formatDocument") }
      ]
    },
    {
      key: "Selection",
      items: [
        { label: "Select All", shortcut: "Ctrl+A", action: () => runCmd("editor.selectAll") },
        { label: "Expand Selection", shortcut: "Shift+Alt+Right", action: () => runCmd("editor.action.smartSelect.expand") },
        { sep: true },
        { label: "Copy Line Up", shortcut: "Shift+Alt+Up", action: () => runCmd("editor.action.copyLinesUpAction") },
        { label: "Copy Line Down", shortcut: "Shift+Alt+Down", action: () => runCmd("editor.action.copyLinesDownAction") },
        { label: "Move Line Up", shortcut: "Alt+Up", action: () => runCmd("editor.action.moveLinesUpAction") },
        { label: "Move Line Down", shortcut: "Alt+Down", action: () => runCmd("editor.action.moveLinesDownAction") },
        { sep: true },
        { label: "Add Cursor Above", shortcut: "Ctrl+Alt+Up", action: () => runCmd("editor.action.insertCursorAbove") },
        { label: "Add Cursor Below", shortcut: "Ctrl+Alt+Down", action: () => runCmd("editor.action.insertCursorBelow") },
        { label: "Add Next Occurrence", shortcut: "Ctrl+D", action: () => runCmd("editor.action.addSelectionToNextFindMatch") },
        { label: "Select All Occurrences", shortcut: "Ctrl+Shift+L", action: () => runCmd("editor.action.selectHighlights") }
      ]
    },
    {
      key: "View",
      items: [
        { label: "Command Palette...", shortcut: "Ctrl+Shift+P", action: () => runCmd("workbench.action.showCommands") },
        { sep: true },
        {
          label: "Appearance",
          submenu: [
            { label: "Full Screen", shortcut: "F11", action: () => runCmd("workbench.action.toggleFullScreen") },
            { label: "Zen Mode", shortcut: "Ctrl+K Z", checked: l.zenMode, action: () => runCmd("workbench.action.toggleZenMode") },
            { sep: true },
            { label: "Primary Side Bar", shortcut: "Ctrl+B", checked: l.sidebarVisible, action: () => runCmd("workbench.action.toggleSidebarVisibility") },
            { label: "Secondary Side Bar", shortcut: "Ctrl+Alt+B", checked: l.secondaryVisible, action: () => runCmd("workbench.action.toggleAuxiliaryBar") },
            { label: "Panel", shortcut: "Ctrl+J", checked: l.panelVisible, action: () => runCmd("workbench.action.togglePanel") },
            { label: "Status Bar", checked: l.statusBarVisible, action: () => state.setLayout({ statusBarVisible: !l.statusBarVisible }) },
            { label: "Activity Bar", checked: l.activityBarVisible, action: () => state.setLayout({ activityBarVisible: !l.activityBarVisible }) },
            { sep: true },
            { label: "Minimap", checked: s["editor.minimap.enabled"], action: () => state.setSetting("editor.minimap.enabled", !s["editor.minimap.enabled"]) },
            { label: "Breadcrumbs", checked: s["breadcrumbs.enabled"], action: () => state.setSetting("breadcrumbs.enabled", !s["breadcrumbs.enabled"]) },
            { label: "Sticky Scroll", checked: s["editor.stickyScroll.enabled"], action: () => state.setSetting("editor.stickyScroll.enabled", !s["editor.stickyScroll.enabled"]) }
          ]
        },
        {
          label: "Editor Layout",
          submenu: [
            { label: "Split Right", shortcut: "Ctrl+\\", action: () => runCmd("workbench.action.splitEditor") },
            { label: "Single Column", action: () => runCmd("workbench.action.singleColumn") }
          ]
        },
        { sep: true },
        { label: "Explorer", shortcut: "Ctrl+Shift+E", action: () => runCmd("workbench.view.explorer") },
        { label: "Search", shortcut: "Ctrl+Shift+F", action: () => runCmd("workbench.view.search") },
        { label: "Source Control", shortcut: "Ctrl+Shift+G", action: () => runCmd("workbench.view.scm") },
        { label: "Run and Debug", shortcut: "Ctrl+Shift+D", action: () => runCmd("workbench.view.debug") },
        { label: "Extensions", shortcut: "Ctrl+Shift+X", action: () => runCmd("workbench.view.extensions") },
        { sep: true },
        { label: "Problems", shortcut: "Ctrl+Shift+M", action: () => runCmd("workbench.actions.view.problems") },
        { label: "Output", shortcut: "Ctrl+Shift+U", action: () => runCmd("workbench.action.output.toggleOutput") },
        { label: "Debug Console", shortcut: "Ctrl+Shift+Y", action: () => runCmd("workbench.debug.action.toggleRepl") },
        { label: "Terminal", shortcut: "Ctrl+`", action: () => runCmd("workbench.action.terminal.toggleTerminal") },
        { sep: true },
        { label: "Word Wrap", shortcut: "Alt+Z", checked: s["editor.wordWrap"] === "on", action: () => runCmd("editor.action.toggleWordWrap") }
      ]
    },
    {
      key: "Go",
      items: [
        { label: "Back", shortcut: "Alt+Left", action: () => runCmd("workbench.action.navigateBack") },
        { label: "Forward", shortcut: "Alt+Right", action: () => runCmd("workbench.action.navigateForward") },
        { sep: true },
        { label: "Go to File...", shortcut: "Ctrl+P", action: () => runCmd("workbench.action.quickOpen") },
        { label: "Go to Symbol in Editor...", shortcut: "Ctrl+Shift+O", action: () => runCmd("workbench.action.gotoSymbol") },
        { label: "Go to Line/Column...", shortcut: "Ctrl+G", action: () => runCmd("workbench.action.gotoLine") },
        { sep: true },
        { label: "Next Problem", shortcut: "F8", action: () => runCmd("editor.action.marker.next") }
      ]
    },
    {
      key: "Run",
      items: [
        { label: "Start Debugging", shortcut: "F5", action: () => runCmd("workbench.action.debug.start") },
        { label: "Run Without Debugging", shortcut: "Ctrl+F5", action: () => runCmd("workbench.action.debug.run") },
        { label: "Stop Debugging", shortcut: "Shift+F5", disabled: !state.debug.active, action: () => runCmd("workbench.action.debug.stop") },
        { label: "Restart Debugging", shortcut: "Ctrl+Shift+F5", disabled: !state.debug.active, action: () => runCmd("workbench.action.debug.restart") },
        { sep: true },
        { label: "Step Over", shortcut: "F10", disabled: !state.debug.paused, action: () => runCmd("workbench.action.debug.stepOver") },
        { label: "Step Into", shortcut: "F11", disabled: !state.debug.paused, action: () => runCmd("workbench.action.debug.stepInto") },
        { sep: true },
        { label: "Toggle Breakpoint", shortcut: "F9", action: () => runCmd("editor.debug.action.toggleBreakpoint") },
        { label: "Remove All Breakpoints", action: () => runCmd("workbench.debug.viewlet.action.removeAllBreakpoints") }
      ]
    },
    {
      key: "Terminal",
      items: [
        { label: "New Terminal", shortcut: "Ctrl+Shift+`", action: () => runCmd("workbench.action.terminal.new") },
        { label: "New PowerShell", action: () => runCmd("terminal.newPowerShell") },
        { label: "New Command Prompt (cmd.exe)", action: () => runCmd("terminal.newCmd") },
        { label: "New Git Bash", action: () => runCmd("terminal.newGitBash") },
        { sep: true },
        { label: "Run Active File", action: () => runCmd("terminal.runActiveFile") },
        { label: "Clear Terminal", action: () => runCmd("terminal.clear") }
      ]
    },
    {
      key: "Help",
      items: [
        { label: "Welcome", action: () => runCmd("workbench.action.showWelcome") },
        { label: "Show All Commands", shortcut: "Ctrl+Shift+P", action: () => runCmd("workbench.action.showCommands") },
        { label: "Keyboard Shortcuts Reference", shortcut: "Ctrl+K Ctrl+S", action: () => runCmd("workbench.action.openGlobalKeybindings") },
        { sep: true },
        { label: "Launch Live Server Preview", action: () => runCmd("liveServer.goLive") },
        { sep: true },
        { label: "About", action: () => showAboutDialog() }
      ]
    }
  ];
}

export function showAboutDialog() {
  showModal({
    title: "Visual Studio Code",
    bodyHTML: `
      <div style="display:flex;gap:16px;align-items:flex-start;">
        <div style="transform:scale(2.1);transform-origin:top left;width:40px;height:40px;">${ICONS.vscodeLogo}</div>
        <div style="font-family:var(--vscode-font-mono);font-size:12px;line-height:1.7;">
          <div><strong>Version:</strong> 1.96.4 (user setup — Windows Web Edition)</div>
          <div><strong>Commit:</strong> cd4ee3b1c348a13bafd8f9ad8060705f4d4b9cba</div>
          <div><strong>Date:</strong> 2026-12-29</div>
          <div><strong>Editor Core:</strong> Monaco Editor 0.52.2</div>
          <div><strong>OS:</strong> Windows_NT x64 10.0.22631 (Simulated Web Runtime)</div>
          <div><strong>Shell Profiles:</strong> PowerShell 7, cmd.exe, Git Bash</div>
        </div>
      </div>
    `,
    buttons: [{ label: "OK", primary: true }]
  });
}

export function initTitleBar(commandRunner) {
  runCmd = commandRunner;

  document.getElementById("app-icon").innerHTML = ICONS.vscodeLogo;
  document.getElementById("minimized-icon").innerHTML = `<div style="transform:scale(1.6);">${ICONS.vscodeLogo}</div>`;
  document.getElementById("btn-nav-back").innerHTML = ICONS.arrowLeft;
  document.getElementById("btn-nav-forward").innerHTML = ICONS.arrowRight;
  document.getElementById("command-center-icon").innerHTML = ICONS.search;
  document.getElementById("command-center-label").textContent = WORKSPACE_NAME;

  document.getElementById("btn-toggle-sidebar").innerHTML = ICONS.layoutSidebarLeft;
  document.getElementById("btn-toggle-panel").innerHTML = ICONS.layoutPanel;
  document.getElementById("btn-toggle-secondary").innerHTML = ICONS.layoutSidebarRight;
  document.getElementById("btn-customize-layout").innerHTML = ICONS.layoutCustomize;

  document.getElementById("win-minimize").innerHTML = ICONS.winMinimize;
  document.getElementById("win-maximize").innerHTML = ICONS.winMaximize;
  document.getElementById("win-close").innerHTML = ICONS.winClose;

  const renderMenuBar = () => {
    const menubar = document.getElementById("menubar");
    menubar.innerHTML = "";
    const defs = getMenuDefinitions();
    const compact = window.innerWidth < 1040;

    if (compact) {
      // Compact Windows VS Code Hamburger Menu + File menu (no clipping at narrow viewports)
      const fileDef = defs[0];
      const fileBtn = document.createElement("button");
      fileBtn.className = "menubar-item";
      fileBtn.textContent = state.t(fileDef.key);
      fileBtn.setAttribute("role", "menuitem");
      fileBtn.onclick = (e) => {
        e.stopPropagation();
        const fresh = getMenuDefinitions()[0];
        const rect = fileBtn.getBoundingClientRect();
        openMenuKey = "File";
        showMenu(fresh.items, rect.left, rect.bottom + 1, "menu-dropdown-layer");
        fileBtn.classList.add("open");
      };

      const moreBtn = document.createElement("button");
      moreBtn.className = "menubar-item";
      moreBtn.title = "Application Menu (Edit, Selection, View, Go, Run, Terminal, Help)";
      moreBtn.textContent = "☰";
      moreBtn.style.fontSize = "14px";
      moreBtn.onclick = (e) => {
        e.stopPropagation();
        const freshDefs = getMenuDefinitions();
        const rect = moreBtn.getBoundingClientRect();
        openMenuKey = "__all__";
        showMenu(
          freshDefs.map(d => ({ label: state.t(d.key), submenu: d.items })),
          rect.left,
          rect.bottom + 1,
          "menu-dropdown-layer"
        );
        moreBtn.classList.add("open");
      };
      menubar.append(fileBtn, moreBtn);
      return;
    }

    for (const m of defs) {
      const btn = document.createElement("button");
      btn.className = "menubar-item";
      btn.textContent = state.t(m.key);
      btn.setAttribute("role", "menuitem");

      const openThis = () => {
        const fresh = getMenuDefinitions().find(d => d.key === m.key);
        const rect = btn.getBoundingClientRect();
        openMenuKey = m.key;
        showMenu(fresh.items, rect.left, rect.bottom + 1, "menu-dropdown-layer");
        btn.classList.add("open");
      };

      btn.onclick = (e) => {
        e.stopPropagation();
        if (openMenuKey === m.key && document.getElementById("menu-dropdown-layer").children.length > 0) {
          closeAllMenus();
          openMenuKey = null;
        } else {
          openThis();
        }
      };

      btn.onmouseenter = () => {
        if (document.getElementById("menu-dropdown-layer").children.length > 0 && openMenuKey !== m.key) {
          openThis();
        }
      };

      menubar.appendChild(btn);
    }
  };

  renderMenuBar();
  window.addEventListener("resize", renderMenuBar);
  state.on("extensions", renderMenuBar);

  // Navigation & Command Center
  document.getElementById("btn-nav-back").onclick = () => runCmd("workbench.action.navigateBack");
  document.getElementById("btn-nav-forward").onclick = () => runCmd("workbench.action.navigateForward");
  document.getElementById("command-center").onclick = () => runCmd("workbench.action.quickOpen");

  // Layout Toggles
  document.getElementById("btn-toggle-sidebar").onclick = () => runCmd("workbench.action.toggleSidebarVisibility");
  document.getElementById("btn-toggle-panel").onclick = () => runCmd("workbench.action.togglePanel");
  document.getElementById("btn-toggle-secondary").onclick = () => runCmd("workbench.action.toggleAuxiliaryBar");
  document.getElementById("btn-customize-layout").onclick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    showMenu([
      { label: "Primary Side Bar", shortcut: "Ctrl+B", checked: state.layout.sidebarVisible, action: () => runCmd("workbench.action.toggleSidebarVisibility") },
      { label: "Secondary Side Bar", shortcut: "Ctrl+Alt+B", checked: state.layout.secondaryVisible, action: () => runCmd("workbench.action.toggleAuxiliaryBar") },
      { label: "Panel", shortcut: "Ctrl+J", checked: state.layout.panelVisible, action: () => runCmd("workbench.action.togglePanel") },
      { label: "Status Bar", checked: state.layout.statusBarVisible, action: () => state.setLayout({ statusBarVisible: !state.layout.statusBarVisible }) },
      { label: "Activity Bar", checked: state.layout.activityBarVisible, action: () => state.setLayout({ activityBarVisible: !state.layout.activityBarVisible }) },
      { sep: true },
      { label: "Zen Mode", shortcut: "Ctrl+K Z", checked: state.layout.zenMode, action: () => runCmd("workbench.action.toggleZenMode") }
    ], rect.left - 140, rect.bottom + 4);
  };

  // Windows Controls
  document.getElementById("win-minimize").onclick = () => {
    document.getElementById("minimized-overlay").classList.remove("hidden");
  };
  document.getElementById("btn-restore-window").onclick = () => {
    document.getElementById("minimized-overlay").classList.add("hidden");
  };

  const maxBtn = document.getElementById("win-maximize");
  maxBtn.onclick = () => runCmd("workbench.action.toggleFullScreen");
  document.addEventListener("fullscreenchange", () => {
    maxBtn.innerHTML = document.fullscreenElement ? ICONS.winRestore : ICONS.winMaximize;
  });

  document.getElementById("win-close").onclick = async () => {
    const res = await showModal({
      title: "Visual Studio Code",
      bodyHTML: `<p style="margin:0;">Do you want to close all open editors or keep working in this Windows VS Code workspace?</p>`,
      buttons: [
        { label: "Cancel", value: "cancel" },
        { label: "Close All Editors", value: "close", primary: true }
      ]
    });
    if (res === "close") runCmd("workbench.action.closeAllEditors");
  };

  const syncTitleBarState = () => {
    document.getElementById("btn-toggle-sidebar").classList.toggle("active", state.layout.sidebarVisible);
    document.getElementById("btn-toggle-panel").classList.toggle("active", state.layout.panelVisible);
    document.getElementById("btn-toggle-secondary").classList.toggle("active", state.layout.secondaryVisible);
    document.getElementById("btn-nav-back").disabled = state.navIndex <= 0;
    document.getElementById("btn-nav-forward").disabled = state.navIndex >= state.navHistory.length - 1;

    const tab = state.getActiveTab();
    const label = tab ? `${tab.title} — ${WORKSPACE_NAME}` : WORKSPACE_NAME;
    document.getElementById("command-center-label").textContent = label;
    document.title = `${label} — Visual Studio Code`;
  };

  state.on("layout", syncTitleBarState);
  state.on("tabs", syncTitleBarState);
  syncTitleBarState();
}
