// Virtual File System with Persistence, Timeline Snapshots, Language Detection, Local Import, and Pure-JS ZIP Export

import { getInitialWorkingFiles, WORKSPACE_NAME } from "./defaultWorkspace.js";

const STORAGE_KEY_FILES = "vscode_win_vfs_files_v1";
const STORAGE_KEY_FOLDERS = "vscode_win_vfs_folders_v1";
const STORAGE_KEY_TIMELINE = "vscode_win_vfs_timeline_v1";

export const LANGUAGE_MAP = {
  js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript",
  ts: "typescript", tsx: "typescript",
  html: "html", htm: "html",
  css: "css", scss: "scss", less: "less",
  json: "json", jsonc: "json",
  md: "markdown", markdown: "markdown",
  py: "python",
  ps1: "powershell",
  bat: "bat", cmd: "bat",
  sh: "shell", bash: "shell",
  c: "c", h: "c",
  cpp: "cpp", cc: "cpp", hpp: "cpp",
  cs: "csharp",
  java: "java",
  go: "go",
  rs: "rust",
  php: "php",
  sql: "sql",
  xml: "xml", svg: "xml",
  yml: "yaml", yaml: "yaml",
  ini: "ini",
  txt: "plaintext", log: "plaintext",
  gitignore: "plaintext", env: "plaintext"
};

export function detectLanguage(path = "") {
  const base = path.split("/").pop().toLowerCase();
  if (base === "dockerfile") return "dockerfile";
  if (base.startsWith(".git")) return "plaintext";
  const ext = base.includes(".") ? base.split(".").pop() : "";
  return LANGUAGE_MAP[ext] || "plaintext";
}

export function normalizePath(p = "") {
  return p
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/")
    .replace(/\/$/, "");
}

export function toWindowsPath(relPath = "") {
  const clean = normalizePath(relPath);
  const base = `C:\\Users\\Developer\\${WORKSPACE_NAME}`;
  return clean ? `${base}\\${clean.replace(/\//g, "\\")}` : base;
}

class VirtualFileSystem {
  constructor() {
    this.files = {};
    this.folders = new Set(); // tracks explicit empty folders too
    this.timeline = {}; // path -> [{ id, timestamp, label, content }]
    this.languageOverrides = {}; // path -> languageId
    this.eolOverrides = {}; // path -> 'CRLF' | 'LF'
    this.listeners = new Set();
    this.load();
  }

  load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_FILES);
      const savedFolders = localStorage.getItem(STORAGE_KEY_FOLDERS);
      const savedTimeline = localStorage.getItem(STORAGE_KEY_TIMELINE);
      if (saved) {
        this.files = JSON.parse(saved);
        this.folders = new Set(savedFolders ? JSON.parse(savedFolders) : []);
        this.timeline = savedTimeline ? JSON.parse(savedTimeline) : {};
        // Ensure official SUAVE 2.5.2 starter scripts exist & upgrade old OpenVSP demo for returning workspaces
        const defaults = getInitialWorkingFiles();
        let injected = false;
        for (const [k, v] of Object.entries(defaults)) {
          if (k.startsWith("suave_projects/") && !(k in this.files)) {
            this.files[k] = v;
            injected = true;
          }
        }
        const vspKey = "suave_projects/openvsp_B737_3d.py";
        if (this.files[vspKey] && defaults[vspKey] && !this.files[vspKey].includes("ErrorMgrSingleton_getInstance")) {
          this.files[vspKey] = defaults[vspKey];
          injected = true;
        }
        if (injected) this.saveStorage();
      } else {
        this.resetToDefault(false);
      }
    } catch (_) {
      this.resetToDefault(false);
    }
    this.syncImplicitFolders();
  }

  saveStorage() {
    try {
      localStorage.setItem(STORAGE_KEY_FILES, JSON.stringify(this.files));
      localStorage.setItem(STORAGE_KEY_FOLDERS, JSON.stringify([...this.folders]));
      localStorage.setItem(STORAGE_KEY_TIMELINE, JSON.stringify(this.timeline));
    } catch (e) {
      console.warn("Storage quota exceeded:", e);
    }
  }

  resetToDefault(emitEvent = true) {
    this.files = getInitialWorkingFiles();
    this.folders = new Set(["suave_projects", "src", "scripts"]);
    this.timeline = {};
    const now = Date.now();
    for (const [p, content] of Object.entries(this.files)) {
      this.timeline[p] = [{ id: `snap_${now}`, timestamp: now, label: "Workspace Initialized", content }];
    }
    this.syncImplicitFolders();
    this.saveStorage();
    if (emitEvent) this.emit({ type: "reset" });
  }

  syncImplicitFolders() {
    for (const filePath of Object.keys(this.files)) {
      const parts = filePath.split("/");
      let acc = "";
      for (let i = 0; i < parts.length - 1; i++) {
        acc = acc ? `${acc}/${parts[i]}` : parts[i];
        this.folders.add(acc);
      }
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event) {
    for (const fn of this.listeners) {
      try { fn(event); } catch (e) { console.error(e); }
    }
  }

  exists(path) {
    const p = normalizePath(path);
    return p === "" || p in this.files || this.folders.has(p);
  }

  isFile(path) {
    return normalizePath(path) in this.files;
  }

  isFolder(path) {
    const p = normalizePath(path);
    return p === "" || this.folders.has(p);
  }

  readFile(path) {
    const p = normalizePath(path);
    return p in this.files ? this.files[p] : null;
  }

  writeFile(path, content, { recordTimeline = false, label = "File Saved" } = {}) {
    const p = normalizePath(path);
    if (!p) return false;
    const existed = p in this.files;
    this.files[p] = String(content ?? "");
    this.syncImplicitFolders();
    if (recordTimeline || !this.timeline[p]) {
      this.addTimelineSnapshot(p, this.files[p], existed ? label : "File Created");
    }
    this.saveStorage();
    this.emit({ type: existed ? "change" : "create", path: p });
    return true;
  }

  addTimelineSnapshot(path, content, label = "File Saved") {
    const p = normalizePath(path);
    if (!this.timeline[p]) this.timeline[p] = [];
    const list = this.timeline[p];
    if (list.length > 0 && list[0].content === content && label === "File Saved") return;
    list.unshift({
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      label,
      content
    });
    if (list.length > 25) list.length = 25;
  }

  getTimeline(path) {
    return this.timeline[normalizePath(path)] || [];
  }

  createFolder(path) {
    const p = normalizePath(path);
    if (!p) return false;
    const parts = p.split("/");
    let acc = "";
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part;
      this.folders.add(acc);
    }
    this.saveStorage();
    this.emit({ type: "mkdir", path: p });
    return true;
  }

  deletePath(path) {
    const p = normalizePath(path);
    if (!p) return false;
    if (p in this.files) {
      delete this.files[p];
      this.saveStorage();
      this.emit({ type: "delete", path: p });
      return true;
    }
    if (this.folders.has(p)) {
      const prefix = `${p}/`;
      for (const fp of Object.keys(this.files)) {
        if (fp.startsWith(prefix)) delete this.files[fp];
      }
      for (const fld of [...this.folders]) {
        if (fld === p || fld.startsWith(prefix)) this.folders.delete(fld);
      }
      this.saveStorage();
      this.emit({ type: "delete", path: p });
      return true;
    }
    return false;
  }

  renamePath(oldPath, newPath) {
    const src = normalizePath(oldPath);
    const dst = normalizePath(newPath);
    if (!src || !dst || src === dst) return false;

    if (src in this.files) {
      if (dst in this.files) return false;
      this.files[dst] = this.files[src];
      delete this.files[src];
      if (this.timeline[src]) {
        this.timeline[dst] = this.timeline[src];
        delete this.timeline[src];
      }
      this.syncImplicitFolders();
      this.saveStorage();
      this.emit({ type: "rename", oldPath: src, newPath: dst });
      return true;
    }

    if (this.folders.has(src)) {
      const prefix = `${src}/`;
      for (const fp of Object.keys(this.files)) {
        if (fp.startsWith(prefix)) {
          const moved = `${dst}/${fp.slice(prefix.length)}`;
          this.files[moved] = this.files[fp];
          delete this.files[fp];
        }
      }
      for (const fld of [...this.folders]) {
        if (fld === src) {
          this.folders.delete(src);
          this.folders.add(dst);
        } else if (fld.startsWith(prefix)) {
          this.folders.delete(fld);
          this.folders.add(`${dst}/${fld.slice(prefix.length)}`);
        }
      }
      this.saveStorage();
      this.emit({ type: "rename", oldPath: src, newPath: dst });
      return true;
    }
    return false;
  }

  copyFile(srcPath, dstPath) {
    const content = this.readFile(srcPath);
    if (content === null) return false;
    return this.writeFile(dstPath, content, { recordTimeline: true, label: "Copied File" });
  }

  listFiles() {
    return Object.keys(this.files).sort();
  }

  listDirectory(dirPath = "") {
    const base = normalizePath(dirPath);
    const prefix = base ? `${base}/` : "";
    const folders = new Set();
    const files = [];

    for (const fld of this.folders) {
      if (!prefix) {
        if (!fld.includes("/")) folders.add(fld);
      } else if (fld.startsWith(prefix)) {
        const rest = fld.slice(prefix.length);
        if (rest && !rest.includes("/")) folders.add(fld);
      }
    }

    for (const fp of Object.keys(this.files)) {
      if (!prefix) {
        if (!fp.includes("/")) files.push(fp);
      } else if (fp.startsWith(prefix)) {
        const rest = fp.slice(prefix.length);
        if (rest && !rest.includes("/")) files.push(fp);
      }
    }

    return {
      folders: [...folders].sort((a, b) => a.localeCompare(b)),
      files: files.sort((a, b) => a.localeCompare(b))
    };
  }

  getLanguage(path) {
    const p = normalizePath(path);
    return this.languageOverrides[p] || detectLanguage(p);
  }

  setLanguage(path, langId) {
    this.languageOverrides[normalizePath(path)] = langId;
    this.emit({ type: "meta", path: normalizePath(path) });
  }

  getEol(path) {
    const p = normalizePath(path);
    if (this.eolOverrides[p]) return this.eolOverrides[p];
    const content = this.files[p] || "";
    if (content.includes("\r\n")) return "CRLF";
    return "CRLF"; // Authentic Windows default!
  }

  setEol(path, eol) {
    const p = normalizePath(path);
    this.eolOverrides[p] = eol;
    if (p in this.files) {
      const normalized = this.files[p].replace(/\r\n/g, "\n");
      this.files[p] = eol === "CRLF" ? normalized.replace(/\n/g, "\r\n") : normalized;
      this.saveStorage();
    }
    this.emit({ type: "meta", path: p });
  }

  // Export single file to user's disk
  downloadFile(path) {
    const content = this.readFile(path);
    if (content === null) return;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = path.split("/").pop();
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Pure JavaScript Store-Mode ZIP Builder (zero dependencies!)
  downloadWorkspaceZip(zipName = `${WORKSPACE_NAME}.zip`) {
    const encoder = new TextEncoder();
    const entries = Object.entries(this.files).map(([name, content]) => ({
      nameBytes: encoder.encode(name),
      data: encoder.encode(content)
    }));

    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[n] = c >>> 0;
    }
    const crc32 = (bytes) => {
      let c = 0xffffffff;
      for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };

    const parts = [];
    const central = [];
    let offset = 0;

    for (const entry of entries) {
      const crc = crc32(entry.data);
      const localHeader = new ArrayBuffer(30);
      const lv = new DataView(localHeader);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true); // Store
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, entry.data.length, true);
      lv.setUint32(22, entry.data.length, true);
      lv.setUint16(26, entry.nameBytes.length, true);
      lv.setUint16(28, 0, true);

      parts.push(new Uint8Array(localHeader), entry.nameBytes, entry.data);

      const cd = new ArrayBuffer(46);
      const cv = new DataView(cd);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, entry.data.length, true);
      cv.setUint32(24, entry.data.length, true);
      cv.setUint16(28, entry.nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);

      central.push(new Uint8Array(cd), entry.nameBytes);
      offset += 30 + entry.nameBytes.length + entry.data.length;
    }

    const centralSize = central.reduce((s, a) => s + a.length, 0);
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const blob = new Blob([...parts, ...central, new Uint8Array(eocd)], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = zipName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  async importFileList(fileList, replaceWorkspace = false) {
    if (!fileList || !fileList.length) return [];
    if (replaceWorkspace) {
      this.files = {};
      this.folders = new Set();
    }
    const added = [];
    for (const file of fileList) {
      if (file.size > 2 * 1024 * 1024) continue; // skip >2MB binaries
      let rel = file.webkitRelativePath || file.name;
      // Strip top root folder name when opening a local folder
      if (file.webkitRelativePath && file.webkitRelativePath.includes("/")) {
        const idx = file.webkitRelativePath.indexOf("/");
        rel = file.webkitRelativePath.slice(idx + 1);
      }
      rel = normalizePath(rel);
      if (!rel || rel.startsWith(".git/")) continue;
      const text = await file.text();
      this.files[rel] = text;
      added.push(rel);
    }
    this.syncImplicitFolders();
    this.saveStorage();
    this.emit({ type: "import", paths: added });
    return added;
  }
}

export const vfs = new VirtualFileSystem();
