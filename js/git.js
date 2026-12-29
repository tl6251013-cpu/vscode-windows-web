// In-Memory Git Source Control Engine persisted to localStorage

import { vfs } from "./vfs.js";
import { INITIAL_COMMIT_FILES } from "./defaultWorkspace.js";

const STORAGE_KEY_GIT = "vscode_win_git_v1";

function shortHash() {
  return Math.random().toString(16).slice(2, 9);
}

class GitEngine {
  constructor() {
    this.listeners = new Set();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_GIT);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.branch = parsed.branch || "main";
        this.branches = parsed.branches || { main: [] };
        this.staged = parsed.staged || {};
        this.stashes = parsed.stashes || [];
        return;
      }
    } catch (_) {}
    this.reset(false);
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY_GIT, JSON.stringify({
        branch: this.branch,
        branches: this.branches,
        staged: this.staged,
        stashes: this.stashes
      }));
    } catch (_) {}
  }

  reset(emit = true) {
    const initialCommit = {
      hash: "a7c9e21",
      message: "Initial commit: Windows VS Code starter project",
      author: "Developer",
      date: new Date(Date.now() - 3600 * 1000).toISOString(),
      snapshot: { ...INITIAL_COMMIT_FILES }
    };
    this.branch = "main";
    this.branches = {
      main: [initialCommit],
      develop: [initialCommit]
    };
    this.staged = {}; // path -> content | null (null means staged deletion)
    this.stashes = [];
    this.save();
    if (emit) this.emit();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) {
      try { fn(); } catch (e) { console.error(e); }
    }
  }

  getCommits(branchName = this.branch) {
    return this.branches[branchName] || [];
  }

  getHeadSnapshot() {
    const commits = this.getCommits();
    return commits.length ? commits[0].snapshot : {};
  }

  getHeadContent(path) {
    const snap = this.getHeadSnapshot();
    return path in snap ? snap[path] : null;
  }

  // Returns { staged: [{path, status}], changes: [{path, status}], fileStatusMap: {path: 'M'|'U'|'A'|'D'} }
  getStatus() {
    const head = this.getHeadSnapshot();
    const working = vfs.files;
    const stagedList = [];
    const changesList = [];
    const fileStatusMap = {};

    // Staged files
    for (const [path, stagedVal] of Object.entries(this.staged)) {
      if (stagedVal === null) {
        if (path in head) {
          stagedList.push({ path, status: "D" });
          fileStatusMap[path] = "D";
        }
      } else if (!(path in head)) {
        stagedList.push({ path, status: "A" });
        fileStatusMap[path] = "A";
      } else if (head[path] !== stagedVal) {
        stagedList.push({ path, status: "M" });
        fileStatusMap[path] = "M";
      }
    }

    // Working tree vs index (staged ?? head)
    const allPaths = new Set([...Object.keys(head), ...Object.keys(working), ...Object.keys(this.staged)]);
    for (const path of [...allPaths].sort()) {
      const hasStaged = path in this.staged;
      const baseContent = hasStaged ? this.staged[path] : (path in head ? head[path] : null);
      const workContent = path in working ? working[path] : null;

      if (baseContent === null && workContent !== null) {
        changesList.push({ path, status: "U" });
        if (!fileStatusMap[path]) fileStatusMap[path] = "U";
      } else if (baseContent !== null && workContent === null) {
        changesList.push({ path, status: "D" });
        fileStatusMap[path] = "D";
      } else if (baseContent !== null && workContent !== null && baseContent !== workContent) {
        changesList.push({ path, status: "M" });
        fileStatusMap[path] = "M";
      }
    }

    return {
      staged: stagedList.sort((a, b) => a.path.localeCompare(b.path)),
      changes: changesList.sort((a, b) => a.path.localeCompare(b.path)),
      fileStatusMap,
      totalCount: stagedList.length + changesList.length
    };
  }

  stage(path) {
    if (path in vfs.files) {
      this.staged[path] = vfs.files[path];
    } else if (path in this.getHeadSnapshot()) {
      this.staged[path] = null;
    }
    this.save();
    this.emit();
  }

  stageAll() {
    const { changes } = this.getStatus();
    for (const item of changes) {
      this.stage(item.path);
    }
    this.save();
    this.emit();
  }

  unstage(path) {
    delete this.staged[path];
    this.save();
    this.emit();
  }

  unstageAll() {
    this.staged = {};
    this.save();
    this.emit();
  }

  discard(path) {
    const head = this.getHeadSnapshot();
    const base = path in this.staged ? this.staged[path] : (path in head ? head[path] : null);
    if (base === null) {
      vfs.deletePath(path);
    } else {
      vfs.writeFile(path, base, { recordTimeline: true, label: "Git Discard" });
    }
    this.emit();
  }

  commit(message) {
    const msg = (message || "").trim();
    if (!msg) return { ok: false, error: "Please enter a commit message." };

    let { staged, changes } = this.getStatus();
    // Match VS Code convenience: auto-stage all if nothing is staged
    if (staged.length === 0 && changes.length > 0) {
      this.stageAll();
      ({ staged } = this.getStatus());
    }
    if (staged.length === 0) {
      return { ok: false, error: "Nothing to commit, working tree clean." };
    }

    const nextSnapshot = { ...this.getHeadSnapshot() };
    for (const [path, val] of Object.entries(this.staged)) {
      if (val === null) delete nextSnapshot[path];
      else nextSnapshot[path] = val;
    }

    const commitObj = {
      hash: shortHash(),
      message: msg,
      author: "Developer",
      date: new Date().toISOString(),
      snapshot: nextSnapshot,
      changedCount: staged.length
    };

    if (!this.branches[this.branch]) this.branches[this.branch] = [];
    this.branches[this.branch].unshift(commitObj);
    this.staged = {};
    this.save();
    this.emit();
    return { ok: true, commit: commitObj };
  }

  listBranches() {
    return Object.keys(this.branches).sort();
  }

  createBranch(name) {
    const clean = (name || "").trim().replace(/\s+/g, "-");
    if (!clean) return { ok: false, error: "Invalid branch name." };
    if (this.branches[clean]) return { ok: false, error: `Branch '${clean}' already exists.` };
    this.branches[clean] = [...this.getCommits()];
    this.branch = clean;
    this.save();
    this.emit();
    return { ok: true, branch: clean };
  }

  checkout(name) {
    if (!this.branches[name]) return { ok: false, error: `Branch '${name}' not found.` };
    this.branch = name;
    this.staged = {};
    const snap = this.getHeadSnapshot();
    vfs.files = { ...snap };
    vfs.folders = new Set();
    vfs.syncImplicitFolders();
    vfs.saveStorage();
    vfs.emit({ type: "checkout", branch: name });
    this.save();
    this.emit();
    return { ok: true, branch: name };
  }

  stash() {
    const { changes, staged } = this.getStatus();
    if (!changes.length && !staged.length) return { ok: false, error: "No local changes to save." };
    this.stashes.unshift({
      id: shortHash(),
      message: `WIP on ${this.branch}: ${this.getCommits()[0]?.message || ""}`,
      files: { ...vfs.files },
      date: new Date().toISOString()
    });
    const snap = this.getHeadSnapshot();
    vfs.files = { ...snap };
    this.staged = {};
    vfs.saveStorage();
    vfs.emit({ type: "stash" });
    this.save();
    this.emit();
    return { ok: true };
  }

  stashPop() {
    if (!this.stashes.length) return { ok: false, error: "No stash entries found." };
    const top = this.stashes.shift();
    vfs.files = { ...top.files };
    vfs.syncImplicitFolders();
    vfs.saveStorage();
    vfs.emit({ type: "stashPop" });
    this.save();
    this.emit();
    return { ok: true };
  }

  getUnifiedDiff(path) {
    const oldText = this.getHeadContent(path) ?? "";
    const newText = vfs.readFile(path) ?? "";
    const oldLines = oldText.split(/\r?\n/);
    const newLines = newText.split(/\r?\n/);
    const out = [`--- a/${path}`, `+++ b/${path}`];
    const max = Math.max(oldLines.length, newLines.length);
    for (let i = 0; i < max; i++) {
      const a = oldLines[i];
      const b = newLines[i];
      if (a === b) {
        out.push(`  ${a ?? ""}`);
      } else {
        if (a !== undefined) out.push(`- ${a}`);
        if (b !== undefined) out.push(`+ ${b}`);
      }
    }
    return out.join("\n");
  }
}

export const git = new GitEngine();
