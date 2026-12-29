// Secondary Side Bar (Right Dock): Outline, Developer Scratchpad, and 1-Click Code Snippets

import { state } from "./state.js";
import { vfs } from "./vfs.js";
import { ICONS } from "./icons.js";
import { escapeHtml } from "./menus.js";
import { extractSymbols, getFileBufferContent, setFileBufferContent, revealLine } from "./editor.js";

const SCRATCH_KEY = "vscode_win_scratchpad_v1";

const SNIPPETS = [
  { name: "HTML5 Boilerplate", lang: "html", code: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>Document</title>\n</head>\n<body>\n  \n</body>\n</html>\n` },
  { name: "Async Fetch Function", lang: "javascript", code: `async function fetchJson(url) {\n  const response = await fetch(url);\n  if (!response.ok) throw new Error(\`HTTP \${response.status}\`);\n  return await response.json();\n}\n` },
  { name: "TypeScript Interface", lang: "typescript", code: `export interface UserProfile {\n  id: string;\n  displayName: string;\n  email: string;\n  createdAt: Date;\n}\n` },
  { name: "PowerShell Script Header", lang: "powershell", code: `param(\n    [Parameter(Mandatory = $true)]\n    [string]$TargetPath\n)\nWrite-Host "Running on Windows: $TargetPath" -ForegroundColor Green\n` },
  { name: "CSS Flexbox Center", lang: "css", code: `.center-box {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 12px;\n}\n` }
];

export function initSecondarySidebar() {
  const actionsEl = document.getElementById("secondary-actions");
  actionsEl.innerHTML = `<button class="icon-btn" id="btn-close-secondary" title="Hide Secondary Side Bar">${ICONS.close}</button>`;
  actionsEl.querySelector("#btn-close-secondary").onclick = () => state.setLayout({ secondaryVisible: false });

  const render = () => {
    const tabsEl = document.getElementById("secondary-tabs");
    const contentEl = document.getElementById("secondary-content");
    const active = state.layout.secondaryTab || "outline";

    tabsEl.innerHTML = [
      { id: "outline", label: "Outline" },
      { id: "snippets", label: "Snippets" },
      { id: "notes", label: "Scratchpad" }
    ].map(t => `<button class="secondary-tab${active === t.id ? " active" : ""}" data-stab="${t.id}">${t.label}</button>`).join("");

    tabsEl.querySelectorAll("[data-stab]").forEach(btn => {
      btn.onclick = () => state.setLayout({ secondaryTab: btn.dataset.stab });
    });

    contentEl.innerHTML = "";
    if (active === "outline") {
      const tab = state.getActiveTab();
      if (!tab || tab.kind !== "file") {
        contentEl.innerHTML = `<div class="pane-empty-hint">Open a code file to view its symbol outline.</div>`;
        return;
      }
      const syms = extractSymbols(tab.path, getFileBufferContent(tab.path) || "");
      if (!syms.length) {
        contentEl.innerHTML = `<div class="pane-empty-hint">No symbols found in ${escapeHtml(tab.title)}.</div>`;
        return;
      }
      for (const s of syms) {
        const row = document.createElement("div");
        row.className = "tree-row";
        row.style.paddingLeft = "14px";
        row.innerHTML = `<span style="color:var(--fg-info);font-size:11px;min-width:34px;">${escapeHtml(s.kind)}</span><span class="tree-label">${escapeHtml(s.name)}</span><span style="color:var(--fg-muted);font-size:11px;">:${s.line}</span>`;
        row.onclick = () => revealLine(s.line);
        contentEl.appendChild(row);
      }
    } else if (active === "snippets") {
      const wrap = document.createElement("div");
      wrap.style.padding = "10px 12px";
      wrap.innerHTML = `<div style="font-size:11.5px;color:var(--fg-muted);margin-bottom:10px;">Click to insert snippet into active file:</div>`;
      for (const sn of SNIPPETS) {
        const card = document.createElement("div");
        card.className = "walkthrough-card";
        card.style.padding = "8px 10px";
        card.innerHTML = `<div style="font-weight:600;font-size:12.5px;">${escapeHtml(sn.name)}</div><div style="font-size:11px;color:var(--fg-muted);">${sn.lang}</div>`;
        card.onclick = () => {
          const tab = state.getActiveTab();
          if (!tab || tab.kind !== "file") {
            state.notify("Open a file first to insert a snippet.", "warning");
            return;
          }
          const cur = getFileBufferContent(tab.path) || "";
          setFileBufferContent(tab.path, cur + (cur.endsWith("\n") ? "" : "\n") + sn.code);
          state.notify(`Inserted snippet: ${sn.name}`);
        };
        wrap.appendChild(card);
      }
      contentEl.appendChild(wrap);
    } else {
      const saved = localStorage.getItem(SCRATCH_KEY) || "# Quick Developer Notes\n- Remember to test PowerShell & Git Bash\n- Press Ctrl+Shift+P for Command Palette\n";
      contentEl.innerHTML = `<textarea id="scratchpad-ta" class="vscode-textarea" style="flex:1;height:100%;border:none;resize:none;padding:12px;font-family:var(--vscode-font-mono);font-size:12.5px;background:transparent;">${escapeHtml(saved)}</textarea>`;
      contentEl.querySelector("#scratchpad-ta").oninput = (e) => localStorage.setItem(SCRATCH_KEY, e.target.value);
    }
  };

  state.on("layout", render);
  state.on("tabs", render);
  vfs.subscribe(render);
  render();
}
