// Reusable VS Code Context Menus, Modals, Input Prompts, Toast Notifications & Chord Shortcut Dispatcher

import { state } from "./state.js";

let activeMenuEl = null;

export function closeAllMenus() {
  const layers = [
    document.getElementById("menu-dropdown-layer"),
    document.getElementById("context-menu-layer")
  ];
  for (const layer of layers) {
    if (layer) layer.innerHTML = "";
  }
  activeMenuEl = null;
  document.querySelectorAll(".menubar-item.open").forEach(el => el.classList.remove("open"));
}

// Show a dropdown or context menu at (x, y)
// items: [{ label, shortcut?, checked?, disabled?, action?, submenu?, sep?: true }]
export function showMenu(items, x, y, layerId = "context-menu-layer") {
  closeAllMenus();
  const layer = document.getElementById(layerId);
  if (!layer) return;

  const buildMenu = (list, left, top, isSub = false) => {
    const menu = document.createElement("div");
    menu.className = "vscode-menu";
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    let subEl = null;
    const clearSub = () => {
      if (subEl) {
        subEl.remove();
        subEl = null;
      }
    };

    for (const item of list) {
      if (item.sep) {
        const sep = document.createElement("div");
        sep.className = "vscode-menu-sep";
        menu.appendChild(sep);
        continue;
      }
      const row = document.createElement("div");
      row.className = `vscode-menu-item${item.disabled ? " disabled" : ""}`;

      if (item.checked) {
        const ck = document.createElement("span");
        ck.className = "menu-check";
        ck.textContent = "✓";
        row.appendChild(ck);
      }

      const lbl = document.createElement("span");
      lbl.textContent = item.label;
      row.appendChild(lbl);

      if (item.submenu) {
        const arrow = document.createElement("span");
        arrow.className = "menu-shortcut";
        arrow.textContent = "▸";
        row.appendChild(arrow);
        row.addEventListener("mouseenter", () => {
          clearSub();
          const rect = row.getBoundingClientRect();
          subEl = buildMenu(item.submenu, rect.right - 2, rect.top - 4, true);
        });
      } else {
        row.addEventListener("mouseenter", clearSub);
        if (item.shortcut) {
          const sc = document.createElement("span");
          sc.className = "menu-shortcut";
          sc.textContent = item.shortcut;
          row.appendChild(sc);
        }
        if (!item.disabled && item.action) {
          row.addEventListener("click", (e) => {
            e.stopPropagation();
            closeAllMenus();
            item.action();
          });
        }
      }
      menu.appendChild(row);
    }

    layer.appendChild(menu);

    // Keep within viewport bounds
    const rect = menu.getBoundingClientRect();
    let nx = left;
    let ny = top;
    if (rect.right > window.innerWidth - 6) {
      nx = isSub ? Math.max(6, left - rect.width - 220) : Math.max(6, window.innerWidth - rect.width - 6);
    }
    if (rect.bottom > window.innerHeight - 6) {
      ny = Math.max(6, window.innerHeight - rect.height - 6);
    }
    menu.style.left = `${nx}px`;
    menu.style.top = `${ny}px`;
    return menu;
  };

  activeMenuEl = buildMenu(items, x, y, false);
}

// Modal Dialogs
export function showModal({ title, bodyHTML, buttons = [{ label: "OK", primary: true }] }) {
  return new Promise((resolve) => {
    const backdrop = document.getElementById("modal-backdrop");
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    const footerEl = document.getElementById("modal-footer");
    const closeBtn = document.getElementById("modal-close");

    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHTML;
    footerEl.innerHTML = "";
    backdrop.classList.remove("hidden");

    const finish = (val) => {
      backdrop.classList.add("hidden");
      closeBtn.onclick = null;
      backdrop.onclick = null;
      resolve(val);
    };

    closeBtn.onclick = () => finish(null);
    backdrop.onclick = (e) => { if (e.target === backdrop) finish(null); };

    buttons.forEach((b) => {
      const btn = document.createElement("button");
      btn.className = `vscode-btn${b.primary ? " primary" : ""}`;
      btn.textContent = b.label;
      btn.onclick = () => finish(b.value !== undefined ? b.value : b.label);
      footerEl.appendChild(btn);
    });
  });
}

export function showPrompt({ title, message = "", defaultValue = "", placeholder = "" }) {
  return new Promise((resolve) => {
    const backdrop = document.getElementById("modal-backdrop");
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    const footerEl = document.getElementById("modal-footer");
    const closeBtn = document.getElementById("modal-close");

    titleEl.textContent = title;
    bodyEl.innerHTML = `
      ${message ? `<p style="margin:0 0 10px;">${escapeHtml(message)}</p>` : ""}
      <input id="modal-prompt-input" class="vscode-input" type="text" placeholder="${escapeHtml(placeholder)}" />
    `;
    const input = bodyEl.querySelector("#modal-prompt-input");
    input.value = defaultValue;
    footerEl.innerHTML = "";
    backdrop.classList.remove("hidden");

    const finish = (val) => {
      backdrop.classList.add("hidden");
      closeBtn.onclick = null;
      backdrop.onclick = null;
      resolve(val);
    };

    const cancelBtn = document.createElement("button");
    cancelBtn.className = "vscode-btn";
    cancelBtn.textContent = "Cancel";
    cancelBtn.onclick = () => finish(null);

    const okBtn = document.createElement("button");
    okBtn.className = "vscode-btn primary";
    okBtn.textContent = "OK";
    okBtn.onclick = () => finish(input.value);

    footerEl.append(cancelBtn, okBtn);
    closeBtn.onclick = () => finish(null);
    backdrop.onclick = (e) => { if (e.target === backdrop) finish(null); };

    input.onkeydown = (e) => {
      if (e.key === "Enter") { e.preventDefault(); finish(input.value); }
      if (e.key === "Escape") { e.preventDefault(); finish(null); }
    };

    setTimeout(() => {
      input.focus();
      input.select();
    }, 20);
  });
}

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Toast Notifications + Notification Center
export function initNotifications() {
  const toastContainer = document.getElementById("notifications-toasts");
  const centerEl = document.getElementById("notifications-center");
  const listEl = document.getElementById("notif-center-list");
  const titleEl = document.getElementById("notif-center-title");

  const renderCenter = () => {
    titleEl.textContent = state.notifications.length
      ? `NOTIFICATIONS (${state.notifications.length})`
      : "NO NEW NOTIFICATIONS";
    if (!state.notifications.length) {
      listEl.innerHTML = `<div class="pane-empty-hint">No notifications yet.</div>`;
      return;
    }
    listEl.innerHTML = "";
    for (const n of state.notifications) {
      const row = document.createElement("div");
      row.style.cssText = "padding:8px 12px;border-bottom:1px solid var(--border-subtle);display:flex;gap:8px;align-items:flex-start;";
      const iconColor = n.type === "error" ? "var(--fg-error)" : n.type === "warning" ? "var(--fg-warning)" : "var(--fg-info)";
      row.innerHTML = `
        <span style="color:${iconColor};font-weight:700;">●</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:12.5px;word-break:break-word;">${escapeHtml(n.message)}</div>
          <div style="font-size:11px;color:var(--fg-muted);margin-top:2px;">${n.time}</div>
        </div>
      `;
      listEl.appendChild(row);
    }
  };

  state.on("notify", (item) => {
    renderCenter();
    const toast = document.createElement("div");
    toast.className = "notif-toast";
    const iconColor = item.type === "error" ? "var(--fg-error)" : item.type === "warning" ? "var(--fg-warning)" : "var(--fg-info)";
    toast.innerHTML = `
      <span style="color:${iconColor};font-size:14px;line-height:1.2;">●</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:12.5px;line-height:1.4;">${escapeHtml(item.message)}</div>
        ${item.actions?.length ? `<div class="toast-actions" style="margin-top:8px;display:flex;gap:6px;"></div>` : ""}
      </div>
      <button class="icon-btn" style="width:18px;height:18px;" title="Dismiss">✕</button>
    `;
    toast.querySelector("button").onclick = () => toast.remove();
    if (item.actions?.length) {
      const wrap = toast.querySelector(".toast-actions");
      for (const act of item.actions) {
        const b = document.createElement("button");
        b.className = "vscode-btn primary small";
        b.textContent = act.label;
        b.onclick = () => { toast.remove(); act.run(); };
        wrap.appendChild(b);
      }
    }
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), item.actions?.length ? 8500 : 4200);
  });

  document.getElementById("btn-clear-notifs").onclick = () => {
    state.notifications = [];
    renderCenter();
    state.emit("notifications-cleared");
  };
  document.getElementById("btn-close-notif-center").onclick = () => {
    centerEl.classList.add("hidden");
  };

  document.addEventListener("mousedown", (e) => {
    if (activeMenuEl && !e.target.closest(".vscode-menu") && !e.target.closest(".menubar-item")) {
      closeAllMenus();
    }
    if (!centerEl.classList.contains("hidden") && !e.target.closest("#notifications-center") && !e.target.closest("#sb-notifications")) {
      centerEl.classList.add("hidden");
    }
  });

  renderCenter();
}

export function toggleNotificationCenter() {
  document.getElementById("notifications-center")?.classList.toggle("hidden");
}

// Global Windows Keyboard Shortcut + 2-Key Chord Dispatcher (e.g. Ctrl+K Ctrl+T, Ctrl+K Z)
export function initKeyboardShortcuts(runCommand) {
  let pendingChord = null;
  let chordTimer = null;
  let lastEscTime = 0;

  const clearChord = () => {
    pendingChord = null;
    if (chordTimer) clearTimeout(chordTimer);
    if (state.chordHint) {
      state.chordHint = "";
      state.emit("chord");
    }
  };

  window.addEventListener("keydown", (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    const shift = e.shiftKey;
    const alt = e.altKey;
    const key = e.key.toLowerCase();

    // Double Esc exits Zen Mode
    if (key === "escape") {
      clearChord();
      closeAllMenus();
      if (state.layout.zenMode) {
        const now = Date.now();
        if (now - lastEscTime < 650) {
          runCommand("workbench.action.toggleZenMode");
        }
        lastEscTime = now;
      }
      return;
    }

    // Handle second key of Ctrl+K chord
    if (pendingChord === "ctrl+k") {
      e.preventDefault();
      e.stopPropagation();
      clearChord();
      if (key === "t") return runCommand("workbench.action.selectTheme");
      if (key === "s" && ctrl) return runCommand("workbench.action.openGlobalKeybindings");
      if (key === "s") return runCommand("workbench.action.files.saveAll");
      if (key === "v") return runCommand("markdown.showPreviewToSide");
      if (key === "z") return runCommand("workbench.action.toggleZenMode");
      if (key === "o") return runCommand("workbench.action.files.openFolder");
      if (key === "w") return runCommand("workbench.action.closeAllEditors");
      return;
    }

    // Start Ctrl+K chord
    if (ctrl && !shift && !alt && key === "k") {
      e.preventDefault();
      pendingChord = "ctrl+k";
      state.chordHint = "(Ctrl+K) was pressed. Waiting for second key of chord...";
      state.emit("chord");
      chordTimer = setTimeout(clearChord, 3500);
      return;
    }

    // Function keys
    if (e.key === "F1") { e.preventDefault(); return runCommand("workbench.action.showCommands"); }
    if (e.key === "F5" && !ctrl && !shift) { e.preventDefault(); return runCommand("workbench.action.debug.start"); }
    if (e.key === "F5" && ctrl && !shift) { e.preventDefault(); return runCommand("workbench.action.debug.run"); }
    if (e.key === "F5" && shift && !ctrl) { e.preventDefault(); return runCommand("workbench.action.debug.stop"); }
    if (e.key === "F5" && ctrl && shift) { e.preventDefault(); return runCommand("workbench.action.debug.restart"); }
    if (e.key === "F9") { e.preventDefault(); return runCommand("editor.debug.action.toggleBreakpoint"); }
    if (e.key === "F10" && state.debug.active) { e.preventDefault(); return runCommand("workbench.action.debug.stepOver"); }
    if (e.key === "F11" && state.debug.active) { e.preventDefault(); return runCommand("workbench.action.debug.stepInto"); }
    if (e.key === "F11" && !state.debug.active) { e.preventDefault(); return runCommand("workbench.action.toggleFullScreen"); }

    // Ctrl+Shift shortcuts
    if (ctrl && shift && !alt) {
      if (key === "p") { e.preventDefault(); return runCommand("workbench.action.showCommands"); }
      if (key === "e") { e.preventDefault(); return runCommand("workbench.view.explorer"); }
      if (key === "f") { e.preventDefault(); return runCommand("workbench.view.search"); }
      if (key === "g") { e.preventDefault(); return runCommand("workbench.view.scm"); }
      if (key === "d") { e.preventDefault(); return runCommand("workbench.view.debug"); }
      if (key === "x") { e.preventDefault(); return runCommand("workbench.view.extensions"); }
      if (key === "m") { e.preventDefault(); return runCommand("workbench.actions.view.problems"); }
      if (key === "u") { e.preventDefault(); return runCommand("workbench.action.output.toggleOutput"); }
      if (key === "y") { e.preventDefault(); return runCommand("workbench.debug.action.toggleRepl"); }
      if (key === "o") { e.preventDefault(); return runCommand("workbench.action.gotoSymbol"); }
      if (key === "s") { e.preventDefault(); return runCommand("workbench.action.files.saveAs"); }
      if (e.code === "Backquote") { e.preventDefault(); return runCommand("workbench.action.terminal.new"); }
    }

    // Shift+Alt shortcuts
    if (!ctrl && shift && alt) {
      if (key === "f") { e.preventDefault(); return runCommand("editor.action.formatDocument"); }
    }

    // Ctrl+Alt shortcuts
    if (ctrl && alt && !shift) {
      if (key === "b") { e.preventDefault(); return runCommand("workbench.action.toggleAuxiliaryBar"); }
    }

    // Alt shortcuts
    if (!ctrl && !shift && alt) {
      if (key === "z") { e.preventDefault(); return runCommand("editor.action.toggleWordWrap"); }
      if (key === "arrowleft") { e.preventDefault(); return runCommand("workbench.action.navigateBack"); }
      if (key === "arrowright") { e.preventDefault(); return runCommand("workbench.action.navigateForward"); }
    }

    // Single Ctrl shortcuts
    if (ctrl && !shift && !alt) {
      if (key === "p") { e.preventDefault(); return runCommand("workbench.action.quickOpen"); }
      if (key === "s") { e.preventDefault(); return runCommand("workbench.action.files.save"); }
      if (key === "b") { e.preventDefault(); return runCommand("workbench.action.toggleSidebarVisibility"); }
      if (key === "j") { e.preventDefault(); return runCommand("workbench.action.togglePanel"); }
      if (key === ",") { e.preventDefault(); return runCommand("workbench.action.openSettings"); }
      if (key === "\\") { e.preventDefault(); return runCommand("workbench.action.splitEditor"); }
      if (key === "g") { e.preventDefault(); return runCommand("workbench.action.gotoLine"); }
      if (key === "o") { e.preventDefault(); return runCommand("workbench.action.files.openFile"); }
      if (key === "n") { e.preventDefault(); return runCommand("workbench.action.files.newUntitledFile"); }
      if (e.code === "Backquote") { e.preventDefault(); return runCommand("workbench.action.terminal.toggleTerminal"); }
    }
  }, true);
}
