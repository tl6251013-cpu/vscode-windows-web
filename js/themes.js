// VS Code Color Themes + Monaco Editor Token Theme Definitions

export const THEMES = [
  { id: "dark-modern", name: "Dark Modern", type: "dark", builtIn: true, monacoBase: "vs-dark", bg: "#1f1f1f", fg: "#cccccc" },
  { id: "dark-plus", name: "Dark+ (Default Dark)", type: "dark", builtIn: true, monacoBase: "vs-dark", bg: "#1e1e1e", fg: "#d4d4d4" },
  { id: "light-modern", name: "Light Modern", type: "light", builtIn: true, monacoBase: "vs", bg: "#ffffff", fg: "#3b3b3b" },
  { id: "light-plus", name: "Light+ (Default Light)", type: "light", builtIn: true, monacoBase: "vs", bg: "#ffffff", fg: "#333333" },
  { id: "monokai", name: "Monokai", type: "dark", builtIn: true, monacoBase: "vs-dark", bg: "#272822", fg: "#f8f8f2" },
  { id: "solarized-dark", name: "Solarized Dark", type: "dark", builtIn: true, monacoBase: "vs-dark", bg: "#002b36", fg: "#839496" },
  { id: "high-contrast", name: "Dark High Contrast", type: "hc", builtIn: true, monacoBase: "hc-black", bg: "#000000", fg: "#ffffff" },
  { id: "dracula", name: "Dracula Official", type: "dark", builtIn: false, extensionId: "dracula-theme.theme-dracula", monacoBase: "vs-dark", bg: "#282a36", fg: "#f8f8f2" },
  { id: "one-dark-pro", name: "One Dark Pro", type: "dark", builtIn: false, extensionId: "zhuangtongfa.material-theme", monacoBase: "vs-dark", bg: "#282c34", fg: "#abb2bf" },
  { id: "tokyo-night", name: "Tokyo Night", type: "dark", builtIn: false, extensionId: "enkia.tokyo-night", monacoBase: "vs-dark", bg: "#1a1b26", fg: "#c0caf5" },
  { id: "github-dark", name: "GitHub Dark Default", type: "dark", builtIn: false, extensionId: "github.github-vscode-theme", monacoBase: "vs-dark", bg: "#0d1117", fg: "#e6edf3" },
];

export function registerMonacoThemes(monaco) {
  if (!monaco || !monaco.editor) return;

  const customRules = {
    "dark-modern": {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: { "editor.background": "#1f1f1f", "editorGutter.background": "#1f1f1f" }
    },
    "dark-plus": {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: { "editor.background": "#1e1e1e" }
    },
    "light-modern": {
      base: "vs",
      inherit: true,
      rules: [],
      colors: { "editor.background": "#ffffff" }
    },
    "light-plus": {
      base: "vs",
      inherit: true,
      rules: [],
      colors: { "editor.background": "#ffffff" }
    },
    "monokai": {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "75715e", fontStyle: "italic" },
        { token: "keyword", foreground: "f92672" },
        { token: "string", foreground: "e6db74" },
        { token: "number", foreground: "ae81ff" },
        { token: "type", foreground: "66d9ef", fontStyle: "italic" },
        { token: "identifier", foreground: "f8f8f2" }
      ],
      colors: { "editor.background": "#272822", "editor.foreground": "#f8f8f2", "editorLineNumber.foreground": "#90908a", "editor.selectionBackground": "#49483e" }
    },
    "dracula": {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "6272a4", fontStyle: "italic" },
        { token: "keyword", foreground: "ff79c6" },
        { token: "string", foreground: "f1fa8c" },
        { token: "number", foreground: "bd93f9" },
        { token: "type", foreground: "8be9fd", fontStyle: "italic" },
        { token: "function", foreground: "50fa7b" }
      ],
      colors: { "editor.background": "#282a36", "editor.foreground": "#f8f8f2", "editor.selectionBackground": "#44475a" }
    },
    "one-dark-pro": {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "5c6370", fontStyle: "italic" },
        { token: "keyword", foreground: "c678dd" },
        { token: "string", foreground: "98c379" },
        { token: "number", foreground: "d19a66" },
        { token: "type", foreground: "e5c07b" }
      ],
      colors: { "editor.background": "#282c34", "editor.foreground": "#abb2bf", "editor.selectionBackground": "#3e4451" }
    },
    "tokyo-night": {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "565f89", fontStyle: "italic" },
        { token: "keyword", foreground: "bb9af7" },
        { token: "string", foreground: "9ece6a" },
        { token: "number", foreground: "ff9e64" },
        { token: "type", foreground: "2ac3de" }
      ],
      colors: { "editor.background": "#1a1b26", "editor.foreground": "#c0caf5", "editor.selectionBackground": "#283457" }
    },
    "github-dark": {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "8b949e" },
        { token: "keyword", foreground: "ff7b72" },
        { token: "string", foreground: "a5d6ff" },
        { token: "number", foreground: "79c0ff" },
        { token: "type", foreground: "ffa657" }
      ],
      colors: { "editor.background": "#0d1117", "editor.foreground": "#e6edf3", "editor.selectionBackground": "#264f78" }
    },
    "solarized-dark": {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "586e75", fontStyle: "italic" },
        { token: "keyword", foreground: "859900" },
        { token: "string", foreground: "2aa198" },
        { token: "number", foreground: "d33682" },
        { token: "type", foreground: "b58900" }
      ],
      colors: { "editor.background": "#002b36", "editor.foreground": "#839496", "editor.selectionBackground": "#073642" }
    },
    "high-contrast": {
      base: "hc-black",
      inherit: true,
      rules: [],
      colors: { "editor.background": "#000000" }
    }
  };

  for (const [id, def] of Object.entries(customRules)) {
    try {
      monaco.editor.defineTheme(id, def);
    } catch (_) {}
  }
}

export function applyWorkbenchTheme(themeId, monaco = null) {
  const valid = THEMES.find(t => t.id === themeId) ? themeId : "dark-modern";
  document.documentElement.setAttribute("data-theme", valid);
  if (monaco && monaco.editor) {
    try {
      monaco.editor.setTheme(valid);
    } catch (_) {}
  }
}
