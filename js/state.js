// Central Reactive Workbench State: Settings, Tabs, Split Groups, Extensions, Diagnostics, i18n

const STORAGE_KEY_STATE = "vscode_win_state_v1";

export const DEFAULT_SETTINGS = {
  "workbench.colorTheme": "dark-modern",
  "workbench.sideBar.location": "left",
  "editor.fontSize": 14,
  "editor.fontFamily": "'Cascadia Code', Consolas, 'Courier New', monospace",
  "editor.tabSize": 2,
  "editor.insertSpaces": true,
  "editor.wordWrap": "off",
  "editor.minimap.enabled": true,
  "editor.lineNumbers": "on",
  "editor.renderWhitespace": "selection",
  "editor.cursorStyle": "line",
  "editor.cursorBlinking": "blink",
  "editor.bracketPairColorization.enabled": true,
  "editor.stickyScroll.enabled": false,
  "editor.formatOnSave": false,
  "editor.smoothScrolling": true,
  "editor.fontLigatures": true,
  "files.autoSave": "off",
  "files.eol": "\r\n",
  "files.encoding": "utf8",
  "breadcrumbs.enabled": true,
  "terminal.integrated.defaultProfile.windows": "PowerShell",
  "terminal.integrated.fontSize": 13,
  "window.zoomLevel": 0
};

export const SETTING_DEFINITIONS = [
  { key: "workbench.colorTheme", cat: "Workbench", type: "select", options: ["dark-modern", "dark-plus", "light-modern", "light-plus", "monokai", "dracula", "one-dark-pro", "tokyo-night", "github-dark", "solarized-dark", "high-contrast"], desc: "Specifies the color theme used in the workbench." },
  { key: "files.autoSave", cat: "Files", type: "select", options: ["off", "afterDelay"], desc: "Controls auto save of editors that have unsaved changes." },
  { key: "files.eol", cat: "Files", type: "select", options: ["\r\n", "\n"], labels: ["CRLF (Windows)", "LF (Unix)"], desc: "The default end of line character (Windows default: CRLF)." },
  { key: "editor.fontSize", cat: "Editor", type: "number", min: 10, max: 32, desc: "Controls the font size in pixels." },
  { key: "editor.fontFamily", cat: "Editor", type: "text", desc: "Controls the font family (Windows default: Cascadia Code, Consolas)." },
  { key: "editor.tabSize", cat: "Editor", type: "number", min: 1, max: 8, desc: "The number of spaces a tab is equal to." },
  { key: "editor.insertSpaces", cat: "Editor", type: "boolean", desc: "Insert spaces when pressing Tab." },
  { key: "editor.wordWrap", cat: "Editor", type: "select", options: ["off", "on", "wordWrapColumn"], desc: "Controls how lines should wrap." },
  { key: "editor.minimap.enabled", cat: "Editor", type: "boolean", desc: "Controls whether the minimap is shown." },
  { key: "editor.lineNumbers", cat: "Editor", type: "select", options: ["on", "relative", "off"], desc: "Controls the display of line numbers." },
  { key: "editor.renderWhitespace", cat: "Editor", type: "select", options: ["none", "boundary", "selection", "all"], desc: "Controls how the editor should render whitespace characters." },
  { key: "editor.cursorStyle", cat: "Editor", type: "select", options: ["line", "block", "underline"], desc: "Controls the cursor style." },
  { key: "editor.cursorBlinking", cat: "Editor", type: "select", options: ["blink", "smooth", "phase", "expand", "solid"], desc: "Control the cursor animation style." },
  { key: "editor.bracketPairColorization.enabled", cat: "Editor", type: "boolean", desc: "Controls whether bracket pair colorization is enabled." },
  { key: "editor.stickyScroll.enabled", cat: "Editor", type: "boolean", desc: "Shows the nested current scopes during the scroll at the top of the editor." },
  { key: "editor.formatOnSave", cat: "Editor", type: "boolean", desc: "Format a file on save." },
  { key: "editor.smoothScrolling", cat: "Editor", type: "boolean", desc: "Controls whether the editor will scroll using an animation." },
  { key: "breadcrumbs.enabled", cat: "Breadcrumbs", type: "boolean", desc: "Enable/disable navigation breadcrumbs." },
  { key: "terminal.integrated.defaultProfile.windows", cat: "Terminal", type: "select", options: ["PowerShell", "Command Prompt", "Git Bash"], desc: "The default terminal profile on Windows." },
  { key: "terminal.integrated.fontSize", cat: "Terminal", type: "number", min: 10, max: 24, desc: "Controls the font size in pixels of the terminal." }
];

export const EXTENSIONS_CATALOG = [
  { id: "stanford-adl.suave-252", name: "SUAVE 2.5.2 Aerospace Engine", publisher: "Stanford ADL (suavecode)", version: "2.5.2", installs: "Official", rating: "5.0", color: "#8c1515", badge: "SV", desc: "Official SUAVE 2.5.2 source & formulas (Pyodide WASM + Remote Bridge).", installed: true },
  { id: "esbenp.prettier-vscode", name: "Prettier - Code formatter", publisher: "Prettier", version: "11.0.0", installs: "48.2M", rating: "4.5", color: "#56b3b4", badge: "P", desc: "Code formatter supporting JS, TS, HTML, CSS, JSON & Markdown.", installed: true },
  { id: "ritwickdey.liveserver", name: "Live Server", publisher: "Ritwick Dey", version: "5.7.9", installs: "54.1M", rating: "4.8", color: "#7653c1", badge: "LS", desc: "Launch a local development server with live reload for static pages.", installed: true },
  { id: "dbaeumer.vscode-eslint", name: "ESLint", publisher: "Microsoft", version: "3.0.10", installs: "37.6M", rating: "4.6", color: "#4b32c3", badge: "ES", desc: "Integrates ESLint JavaScript linting into VS Code.", installed: true },
  { id: "eamodio.gitlens", name: "GitLens — Git supercharged", publisher: "GitKraken", version: "15.6.2", installs: "34.8M", rating: "4.4", color: "#1d9b7f", badge: "GL", desc: "Supercharge Git within VS Code with blame annotations and history.", installed: true },
  { id: "ms-python.python", name: "Python", publisher: "Microsoft", version: "2025.2.0", installs: "145.0M", rating: "4.7", color: "#3776ab", badge: "Py", desc: "Python language support with IntelliSense, linting and debugging.", installed: true },
  { id: "ms-vscode.powershell", name: "PowerShell", publisher: "Microsoft", version: "2025.0.0", installs: "11.2M", rating: "4.6", color: "#012456", badge: "PS", desc: "Develop PowerShell modules, commands and scripts in VS Code on Windows.", installed: true },
  { id: "dracula-theme.theme-dracula", name: "Dracula Official", publisher: "Dracula Theme", version: "2.25.1", installs: "7.8M", rating: "4.9", color: "#bd93f9", badge: "Dr", desc: "Official Dracula Color Theme. A dark theme for many editors.", installed: false, themeId: "dracula" },
  { id: "zhuangtongfa.material-theme", name: "One Dark Pro", publisher: "binaryify", version: "3.17.0", installs: "9.4M", rating: "4.8", color: "#e06c75", badge: "1D", desc: "Atom's iconic One Dark theme for Visual Studio Code.", installed: false, themeId: "one-dark-pro" },
  { id: "enkia.tokyo-night", name: "Tokyo Night", publisher: "enkia", version: "1.0.9", installs: "2.1M", rating: "4.9", color: "#7aa2f7", badge: "TN", desc: "A clean dark theme celebrating the lights of Downtown Tokyo at night.", installed: false, themeId: "tokyo-night" },
  { id: "github.github-vscode-theme", name: "GitHub Theme", publisher: "GitHub", version: "6.3.5", installs: "14.3M", rating: "4.8", color: "#24292f", badge: "GH", desc: "GitHub Dark & Light color themes for Visual Studio Code.", installed: false, themeId: "github-dark" },
  { id: "ms-ceintl.vscode-language-pack-vi", name: "Vietnamese Language Pack for VS Code", publisher: "Microsoft", version: "1.96.0", installs: "1.9M", rating: "4.9", color: "#da251d", badge: "VI", desc: "Gói giao diện Tiếng Việt cho Visual Studio Code (Windows).", installed: false, langPack: "vi" }
];

export const I18N = {
  en: {
    EXPLORER: "EXPLORER",
    SEARCH: "SEARCH",
    SOURCE_CONTROL: "SOURCE CONTROL",
    RUN_AND_DEBUG: "RUN AND DEBUG",
    EXTENSIONS: "EXTENSIONS",
    OPEN_EDITORS: "OPEN EDITORS",
    OUTLINE: "OUTLINE",
    TIMELINE: "TIMELINE",
    PROBLEMS: "PROBLEMS",
    OUTPUT: "OUTPUT",
    DEBUG_CONSOLE: "DEBUG CONSOLE",
    TERMINAL: "TERMINAL",
    PORTS: "PORTS",
    File: "File", Edit: "Edit", Selection: "Selection", View: "View",
    Go: "Go", Run: "Run", Terminal: "Terminal", Help: "Help"
  },
  vi: {
    EXPLORER: "TRÌNH KHÁM PHÁ",
    SEARCH: "TÌM KIẾM",
    SOURCE_CONTROL: "QUẢN LÝ MÃ NGUỒN (GIT)",
    RUN_AND_DEBUG: "CHẠY VÀ GỠ LỖI",
    EXTENSIONS: "TIỆN ÍCH MỞ RỘNG",
    OPEN_EDITORS: "TỆP ĐANG MỞ",
    OUTLINE: "ĐỀ CƯƠNG",
    TIMELINE: "DÒNG THỜI GIAN",
    PROBLEMS: "VẤN ĐỀ",
    OUTPUT: "ĐẦU RA",
    DEBUG_CONSOLE: "BẢNG GỠ LỖI",
    TERMINAL: "CỬA SỔ LỆNH",
    PORTS: "CỔNG",
    File: "Tệp", Edit: "Chỉnh sửa", Selection: "Vùng chọn", View: "Xem",
    Go: "Đi tới", Run: "Chạy", Terminal: "Terminal", Help: "Trợ giúp"
  }
};

export const KEYBINDINGS_LIST = [
  { command: "workbench.action.showCommands", label: "Show All Commands (Command Palette)", key: "Ctrl+Shift+P", alt: "F1" },
  { command: "workbench.action.quickOpen", label: "Go to File...", key: "Ctrl+P" },
  { command: "workbench.action.files.newUntitledFile", label: "File: New Text File", key: "Ctrl+N" },
  { command: "workbench.action.files.save", label: "File: Save", key: "Ctrl+S" },
  { command: "workbench.action.files.saveAll", label: "File: Save All", key: "Ctrl+K S" },
  { command: "workbench.action.closeActiveEditor", label: "View: Close Editor", key: "Ctrl+W" },
  { command: "workbench.action.splitEditor", label: "View: Split Editor Right", key: "Ctrl+\\" },
  { command: "workbench.action.toggleSidebarVisibility", label: "View: Toggle Primary Side Bar", key: "Ctrl+B" },
  { command: "workbench.action.toggleAuxiliaryBar", label: "View: Toggle Secondary Side Bar", key: "Ctrl+Alt+B" },
  { command: "workbench.action.togglePanel", label: "View: Toggle Panel", key: "Ctrl+J" },
  { command: "workbench.action.terminal.toggleTerminal", label: "View: Toggle Terminal", key: "Ctrl+`" },
  { command: "workbench.action.terminal.new", label: "Terminal: Create New Terminal", key: "Ctrl+Shift+`" },
  { command: "workbench.view.explorer", label: "View: Show Explorer", key: "Ctrl+Shift+E" },
  { command: "workbench.view.search", label: "View: Show Search", key: "Ctrl+Shift+F" },
  { command: "workbench.view.scm", label: "View: Show Source Control", key: "Ctrl+Shift+G" },
  { command: "workbench.view.debug", label: "View: Show Run and Debug", key: "Ctrl+Shift+D" },
  { command: "workbench.view.extensions", label: "View: Show Extensions", key: "Ctrl+Shift+X" },
  { command: "workbench.actions.view.problems", label: "View: Toggle Problems", key: "Ctrl+Shift+M" },
  { command: "workbench.action.openSettings", label: "Preferences: Open Settings (UI)", key: "Ctrl+," },
  { command: "workbench.action.selectTheme", label: "Preferences: Color Theme", key: "Ctrl+K Ctrl+T" },
  { command: "workbench.action.openGlobalKeybindings", label: "Preferences: Open Keyboard Shortcuts", key: "Ctrl+K Ctrl+S" },
  { command: "editor.action.formatDocument", label: "Format Document", key: "Shift+Alt+F" },
  { command: "editor.action.toggleWordWrap", label: "View: Toggle Word Wrap", key: "Alt+Z" },
  { command: "workbench.action.gotoLine", label: "Go to Line/Column...", key: "Ctrl+G" },
  { command: "workbench.action.gotoSymbol", label: "Go to Symbol in Editor...", key: "Ctrl+Shift+O" },
  { command: "markdown.showPreviewToSide", label: "Markdown: Open Preview to the Side", key: "Ctrl+K V" },
  { command: "workbench.action.toggleZenMode", label: "View: Toggle Zen Mode", key: "Ctrl+K Z" },
  { command: "workbench.action.toggleFullScreen", label: "View: Toggle Full Screen", key: "F11" },
  { command: "workbench.action.debug.start", label: "Debug: Start Debugging", key: "F5" },
  { command: "workbench.action.debug.run", label: "Debug: Run Without Debugging", key: "Ctrl+F5" },
  { command: "workbench.action.debug.stepOver", label: "Debug: Step Over", key: "F10" },
  { command: "workbench.action.debug.stepInto", label: "Debug: Step Into", key: "F11" },
  { command: "workbench.action.debug.stop", label: "Debug: Stop", key: "Shift+F5" },
  { command: "editor.debug.action.toggleBreakpoint", label: "Debug: Toggle Breakpoint", key: "F9" },
  { command: "workbench.action.navigateBack", label: "Go Back", key: "Alt+Left" },
  { command: "workbench.action.navigateForward", label: "Go Forward", key: "Alt+Right" }
];

class WorkbenchState {
  constructor() {
    this.listeners = new Map();
    this.settings = { ...DEFAULT_SETTINGS };
    this.layout = {
      activityBarVisible: true,
      sidebarVisible: true,
      sidebarWidth: 260,
      activeView: "explorer",
      secondaryVisible: false,
      secondaryWidth: 280,
      secondaryTab: "outline",
      panelVisible: true,
      panelHeight: 230,
      panelMaximized: false,
      activePanelTab: "terminal",
      statusBarVisible: true,
      zenMode: false,
      splitOpen: false
    };

    // Two editor groups (0 = primary, 1 = split right)
    // Tab object: { id, kind: 'file'|'welcome'|'settings'|'keybindings'|'diff'|'markdown-preview'|'live-preview'|'image', path?, title, pinned?, extra? }
    this.groups = [
      { tabs: [], activeTabId: null },
      { tabs: [], activeTabId: null }
    ];
    this.activeGroup = 0;
    this.dirtyFiles = new Set();
    this.cursor = { line: 1, column: 1, selectionCount: 0 };
    this.navHistory = [];
    this.navIndex = -1;
    this.selectedExplorerPath = null;
    this.expandedFolders = new Set(["suave_projects", "src", "scripts"]);

    this.extensions = EXTENSIONS_CATALOG.map(e => ({ ...e }));
    this.problems = []; // { path, line, col, severity: 'error'|'warning'|'info', message, source }
    this.outputs = {
      "SUAVE 2.5.2": [`[${this.timeStr()}] Official SUAVE 2.5.2 archive ready (suavecode/SUAVE@2.5.2, 890 files).`],
      "Tasks": [`[${this.timeStr()}] VS Code Windows Task Runner initialized.`],
      "Git": [`[${this.timeStr()}] git version 2.47.1.windows.1 — repository ready on branch 'main'.`],
      "Extension Host": [`[${this.timeStr()}] Extension Host started (Windows x64 Web Runtime).`],
      "Formatter": [`[${this.timeStr()}] Prettier Code Formatter ready.`],
      "Live Server": [`[${this.timeStr()}] Live Server extension ready. Click 'Go Live' to start.`]
    };
    this.activeOutputChannel = "Git";
    this.notifications = [];
    this.liveServer = { running: false, port: 5500, entry: "index.html" };
    this.breakpoints = {}; // path -> Set<lineNumber>
    this.debug = {
      active: false,
      paused: false,
      currentPath: null,
      currentLine: null,
      callStack: [],
      variables: {},
      watches: ["count", "total", "primes"]
    };
    this.chordHint = "";

    this.load();
  }

  timeStr() {
    return new Date().toTimeString().slice(0, 8);
  }

  getLocale() {
    const vi = this.extensions.find(e => e.id === "ms-ceintl.vscode-language-pack-vi");
    return vi && vi.installed ? "vi" : "en";
  }

  t(key) {
    const loc = this.getLocale();
    return (I18N[loc] && I18N[loc][key]) || I18N.en[key] || key;
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_STATE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.settings) this.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
        if (parsed.layout) this.layout = { ...this.layout, ...parsed.layout, zenMode: false };
        if (parsed.installedExtIds) {
          const set = new Set(parsed.installedExtIds);
          for (const ext of this.extensions) ext.installed = set.has(ext.id);
        }
        if (parsed.expandedFolders) this.expandedFolders = new Set(parsed.expandedFolders);
      }
    } catch (_) {}
  }

  persist() {
    try {
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify({
        settings: this.settings,
        layout: this.layout,
        installedExtIds: this.extensions.filter(e => e.installed).map(e => e.id),
        expandedFolders: [...this.expandedFolders]
      }));
    } catch (_) {}
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event)?.delete(fn);
  }

  emit(event, payload) {
    const set = this.listeners.get(event);
    if (set) {
      for (const fn of set) {
        try { fn(payload); } catch (e) { console.error(e); }
      }
    }
    const wild = this.listeners.get("*");
    if (wild) {
      for (const fn of wild) {
        try { fn(event, payload); } catch (e) { console.error(e); }
      }
    }
  }

  setSetting(key, value) {
    this.settings[key] = value;
    this.persist();
    this.emit("settings", { key, value });
  }

  setLayout(patch) {
    Object.assign(this.layout, patch);
    this.persist();
    this.emit("layout", patch);
  }

  getActiveTab(groupIdx = this.activeGroup) {
    const g = this.groups[groupIdx];
    if (!g) return null;
    return g.tabs.find(t => t.id === g.activeTabId) || null;
  }

  openTab(tab, groupIdx = this.activeGroup, recordHistory = true) {
    if (groupIdx === 1 && !this.layout.splitOpen) {
      this.layout.splitOpen = true;
    }
    const g = this.groups[groupIdx];
    let existing = g.tabs.find(t => t.id === tab.id);
    if (!existing) {
      g.tabs.push({ pinned: false, ...tab });
      existing = g.tabs[g.tabs.length - 1];
    } else if (tab.extra) {
      existing.extra = tab.extra;
    }
    g.activeTabId = existing.id;
    this.activeGroup = groupIdx;
    if (recordHistory && existing.kind === "file") {
      this.navHistory = this.navHistory.slice(0, this.navIndex + 1);
      if (this.navHistory[this.navHistory.length - 1] !== existing.path) {
        this.navHistory.push(existing.path);
        this.navIndex = this.navHistory.length - 1;
      }
    }
    this.emit("tabs", { groupIdx, tab: existing });
    this.emit("layout", {});
  }

  closeTab(tabId, groupIdx = this.activeGroup) {
    const g = this.groups[groupIdx];
    const idx = g.tabs.findIndex(t => t.id === tabId);
    if (idx === -1) return;
    g.tabs.splice(idx, 1);
    if (g.activeTabId === tabId) {
      const next = g.tabs[Math.min(idx, g.tabs.length - 1)];
      g.activeTabId = next ? next.id : null;
    }
    if (groupIdx === 1 && g.tabs.length === 0) {
      this.layout.splitOpen = false;
      this.activeGroup = 0;
    }
    this.emit("tabs", { groupIdx });
    this.emit("layout", {});
  }

  appendOutput(channel, text) {
    if (!this.outputs[channel]) this.outputs[channel] = [];
    this.outputs[channel].push(`[${this.timeStr()}] ${text}`);
    if (this.outputs[channel].length > 300) this.outputs[channel].shift();
    this.emit("output", { channel });
  }

  notify(message, type = "info", actions = []) {
    const item = {
      id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      message,
      type,
      actions,
      time: this.timeStr()
    };
    this.notifications.unshift(item);
    if (this.notifications.length > 40) this.notifications.length = 40;
    this.emit("notify", item);
  }

  toggleBreakpoint(path, line) {
    if (!this.breakpoints[path]) this.breakpoints[path] = new Set();
    if (this.breakpoints[path].has(line)) {
      this.breakpoints[path].delete(line);
      if (this.breakpoints[path].size === 0) delete this.breakpoints[path];
    } else {
      this.breakpoints[path].add(line);
    }
    this.emit("breakpoints", { path });
  }

  getBreakpoints(path) {
    return this.breakpoints[path] ? [...this.breakpoints[path]].sort((a, b) => a - b) : [];
  }
}

export const state = new WorkbenchState();
