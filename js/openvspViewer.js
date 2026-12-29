// Interactive OpenVSP / SUAVE 3D CAD Geometry Viewer (Three.js WebGL + Canvas2D Fallback)
// Renders ASCII & Binary .stl meshes and .obj meshes exported by OpenVSP C++ or SUAVE 2.5.2

import { escapeHtml } from "./menus.js";

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
let threePromise = null;

function loadThree() {
  if (!threePromise) {
    threePromise = import(THREE_CDN).catch(() => null);
  }
  return threePromise;
}

// Parse Binary or ASCII STL ArrayBuffer -> { positions: Float32Array, normals: Float32Array, triCount }
export function parseStlBuffer(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Detect binary STL: 84 + 50 * triCount == byteLength
  let isBinary = false;
  if (bytes.length >= 84) {
    const triCount = view.getUint32(80, true);
    if (84 + triCount * 50 === bytes.length && triCount > 0) {
      isBinary = true;
    }
  }

  if (isBinary) {
    const triCount = view.getUint32(80, true);
    const positions = new Float32Array(triCount * 9);
    const normals = new Float32Array(triCount * 9);
    let offset = 84;
    for (let i = 0; i < triCount; i++) {
      const nx = view.getFloat32(offset, true);
      const ny = view.getFloat32(offset + 4, true);
      const nz = view.getFloat32(offset + 8, true);
      offset += 12;
      for (let v = 0; v < 3; v++) {
        const idx = i * 9 + v * 3;
        positions[idx] = view.getFloat32(offset, true);
        positions[idx + 1] = view.getFloat32(offset + 4, true);
        positions[idx + 2] = view.getFloat32(offset + 8, true);
        normals[idx] = nx;
        normals[idx + 1] = ny;
        normals[idx + 2] = nz;
        offset += 12;
      }
      offset += 2; // attribute byte count
    }
    return { positions, normals, triCount };
  }

  // ASCII STL parser
  const text = new TextDecoder("utf-8").decode(bytes);
  const posList = [];
  const normList = [];
  let curN = [0, 0, 1];
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("facet normal")) {
      const parts = line.split(/\s+/);
      curN = [parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0, parseFloat(parts[4]) || 1];
    } else if (line.startsWith("vertex")) {
      const parts = line.split(/\s+/);
      posList.push(parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0);
      normList.push(curN[0], curN[1], curN[2]);
    }
  }
  return {
    positions: new Float32Array(posList),
    normals: new Float32Array(normList),
    triCount: Math.floor(posList.length / 9)
  };
}

// Parse simple Wavefront .obj text
export function parseObjText(text) {
  const verts = [];
  const posList = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("v ")) {
      const p = line.split(/\s+/);
      verts.push([parseFloat(p[1]) || 0, parseFloat(p[2]) || 0, parseFloat(p[3]) || 0]);
    } else if (line.startsWith("f ")) {
      const p = line.split(/\s+/).slice(1).map(tok => parseInt(tok.split("/")[0], 10) - 1);
      for (let i = 1; i + 1 < p.length; i++) {
        const a = verts[p[0]], b = verts[p[i]], c = verts[p[i + 1]];
        if (a && b && c) posList.push(...a, ...b, ...c);
      }
    }
  }
  const positions = new Float32Array(posList);
  return { positions, normals: new Float32Array(posList.length), triCount: Math.floor(posList.length / 9) };
}

function base64ToArrayBuffer(b64) {
  const clean = b64.includes(",") ? b64.split(",").pop() : b64;
  const bin = atob(clean);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr.buffer;
}

function computeBounds(positions) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  if (!isFinite(minX)) return { min: [0, 0, 0], max: [1, 1, 1], center: [0, 0, 0], size: [1, 1, 1], radius: 1 };
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
  const dx = maxX - minX, dy = maxY - minY, dz = maxZ - minZ;
  const radius = Math.max(0.5, Math.hypot(dx, dy, dz) / 2);
  return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ], center: [cx, cy, cz], size: [dx, dy, dz], radius };
}

// Mount interactive 3D OpenVSP Viewer into a VS Code custom tab host
export async function mountOpenVspViewer(hostEl, { models = [], downloads = [], sourceTitle = "OpenVSP 3D", engine = "" }) {
  hostEl.innerHTML = "";
  if (!models.length) {
    hostEl.innerHTML = `<div class="pane-empty-hint" style="padding:24px;">No 3D mesh (.stl / .obj) found to render.</div>`;
    return;
  }

  let selectedIdx = 0;
  let displayMode = "shaded-edges"; // "shaded" | "wireframe" | "shaded-edges" | "xray"
  let showGrid = true;

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "display:flex;flex-direction:column;height:100%;width:100%;overflow:hidden;background:#141820;";

  const toolbar = document.createElement("div");
  toolbar.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:6px 12px;background:var(--bg-sidebar);border-bottom:1px solid var(--border);font-size:12px;";
  toolbar.innerHTML = `
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      <strong style="color:var(--fg-editor);">✈ OpenVSP 3D Viewer</strong>
      ${models.length > 1 ? `<select id="vsp3d-model-sel" class="vscode-select" style="width:auto;height:24px;padding:0 6px;">${models.map((m, i) => `<option value="${i}">${escapeHtml(m.name)}</option>`).join("")}</select>` : `<span style="color:var(--fg-muted);">${escapeHtml(models[0].name)}</span>`}
      <span style="opacity:0.35;">|</span>
      <button class="vscode-btn small" data-cam="iso">Iso</button>
      <button class="vscode-btn small" data-cam="top">Top</button>
      <button class="vscode-btn small" data-cam="side">Side</button>
      <button class="vscode-btn small" data-cam="front">Front</button>
      <span style="opacity:0.35;">|</span>
      <select id="vsp3d-mode" class="vscode-select" style="width:auto;height:24px;padding:0 6px;">
        <option value="shaded-edges" selected>Shaded + Edges</option>
        <option value="shaded">Shaded</option>
        <option value="wireframe">Wireframe</option>
        <option value="xray">X-Ray</option>
      </select>
      <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:11.5px;">
        <input type="checkbox" id="vsp3d-grid" checked /> Grid
      </label>
    </div>
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;" id="vsp3d-downloads"></div>
  `;

  const dlBar = toolbar.querySelector("#vsp3d-downloads");
  const allDownloads = [...models, ...downloads];
  const seenNames = new Set();
  for (const item of allDownloads) {
    if (seenNames.has(item.name)) continue;
    seenNames.add(item.name);
    const a = document.createElement("a");
    a.className = `vscode-btn small${item.name.endsWith(".vsp3") ? " primary" : ""}`;
    a.style.textDecoration = "none";
    a.download = item.name;
    a.href = item.dataUrl || `data:application/octet-stream;base64,${item.base64}`;
    a.textContent = `⬇ ${item.name}`;
    dlBar.appendChild(a);
  }

  const canvasWrap = document.createElement("div");
  canvasWrap.style.cssText = "flex:1;min-height:0;position:relative;overflow:hidden;cursor:grab;";

  const hud = document.createElement("div");
  hud.style.cssText = "position:absolute;left:10px;bottom:10px;max-width:calc(100% - 20px);background:rgba(15,20,28,0.84);border:1px solid rgba(255,255,255,0.12);border-radius:5px;padding:6px 10px;font-family:var(--vscode-font-mono);font-size:11px;color:#d0d8e4;pointer-events:none;line-height:1.5;";

  const controlsHint = document.createElement("div");
  controlsHint.style.cssText = "position:absolute;right:10px;top:10px;background:rgba(15,20,28,0.74);border:1px solid rgba(255,255,255,0.1);border-radius:5px;padding:4px 8px;font-size:10.5px;color:#9aa8bc;pointer-events:none;";
  controlsHint.textContent = "Drag: Orbit • Shift+Drag: Pan • Scroll: Zoom";

  canvasWrap.append(hud, controlsHint);
  wrapper.append(toolbar, canvasWrap);
  hostEl.appendChild(wrapper);

  const parseModel = (m) => {
    if (m.name.toLowerCase().endsWith(".obj")) {
      const txt = m.text !== undefined ? m.text : new TextDecoder().decode(base64ToArrayBuffer(m.base64 || m.dataUrl));
      return parseObjText(txt);
    }
    const buf = m.buffer || base64ToArrayBuffer(m.base64 || m.dataUrl);
    return parseStlBuffer(buf);
  };

  let parsed = parseModel(models[selectedIdx]);
  let bounds = computeBounds(parsed.positions);

  const updateHud = () => {
    const [dx, dy, dz] = bounds.size;
    hud.innerHTML = `
      <div><strong>${escapeHtml(models[selectedIdx].name)}</strong> ${engine ? `<span style="color:#6cb6ff;">(${escapeHtml(engine)})</span>` : ""}</div>
      <div>Triangles: <strong>${parsed.triCount.toLocaleString()}</strong> | Bounds (m): L=${dx.toFixed(2)} × B=${dy.toFixed(2)} × H=${dz.toFixed(2)}</div>
    `;
  };
  updateHud();

  // Try Three.js WebGL first, fallback cleanly to Canvas2D 3D projection
  const THREE = await loadThree();
  let renderer = null;
  if (THREE) {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x131720, 1);
    } catch (_) {
      renderer = null;
    }
  }

  if (THREE && renderer) {
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    canvasWrap.insertBefore(renderer.domElement, hud);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 5000);

    // Aerospace studio lighting
    scene.add(new THREE.AmbientLight(0xdbe8ff, 0.65));
    const dir1 = new THREE.DirectionalLight(0xffffff, 1.05);
    dir1.position.set(1, 1.4, 1.2);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x7cb8ff, 0.5);
    dir2.position.set(-1.2, -0.8, -0.9);
    scene.add(dir2);

    const rootGroup = new THREE.Group();
    // OpenVSP/SUAVE uses X=aft, Y=right-wing, Z=up -> rotate to Three.js Y-up cleanly!
    rootGroup.rotation.x = -Math.PI / 2;
    scene.add(rootGroup);

    let meshObj = null;
    let edgeObj = null;
    let gridHelper = null;
    let axesHelper = null;

    // Orbit state
    let theta = Math.PI * 0.72;
    let phi = Math.PI * 0.34;
    let dist = bounds.radius * 2.8;
    let target = new THREE.Vector3(0, 0, 0);

    const buildSceneMesh = () => {
      if (meshObj) { rootGroup.remove(meshObj); meshObj.geometry.dispose(); }
      if (edgeObj) { rootGroup.remove(edgeObj); edgeObj.geometry.dispose(); }
      if (gridHelper) scene.remove(gridHelper);
      if (axesHelper) rootGroup.remove(axesHelper);

      bounds = computeBounds(parsed.positions);
      const geom = new THREE.BufferGeometry();
      // Center around bounding-box center
      const centered = new Float32Array(parsed.positions.length);
      for (let i = 0; i < parsed.positions.length; i += 3) {
        centered[i] = parsed.positions[i] - bounds.center[0];
        centered[i + 1] = parsed.positions[i + 1] - bounds.center[1];
        centered[i + 2] = parsed.positions[i + 2] - bounds.center[2];
      }
      geom.setAttribute("position", new THREE.BufferAttribute(centered, 3));
      geom.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        color: 0x3ba0f2,
        metalness: 0.25,
        roughness: 0.42,
        side: THREE.DoubleSide,
        wireframe: displayMode === "wireframe",
        transparent: displayMode === "xray",
        opacity: displayMode === "xray" ? 0.38 : 1.0,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
      });
      meshObj = new THREE.Mesh(geom, mat);
      rootGroup.add(meshObj);

      if (displayMode === "shaded-edges" || displayMode === "xray") {
        const wireMat = new THREE.LineBasicMaterial({ color: 0x0b2239, transparent: true, opacity: displayMode === "xray" ? 0.55 : 0.32 });
        const wireGeom = new THREE.WireframeGeometry(geom);
        edgeObj = new THREE.LineSegments(wireGeom, wireMat);
        rootGroup.add(edgeObj);
      }

      const gridSize = Math.max(10, Math.ceil(bounds.radius * 3.5));
      gridHelper = new THREE.GridHelper(gridSize, 20, 0x2d4363, 0x1d293b);
      gridHelper.position.y = -(bounds.size[2] / 2) - 0.1;
      gridHelper.visible = showGrid;
      scene.add(gridHelper);

      axesHelper = new THREE.AxesHelper(bounds.radius * 0.75);
      axesHelper.visible = showGrid;
      rootGroup.add(axesHelper);

      dist = bounds.radius * 2.75;
      target.set(0, 0, 0);
      updateHud();
      renderFrame();
    };

    const renderFrame = () => {
      const w = canvasWrap.clientWidth || 400;
      const h = canvasWrap.clientHeight || 300;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      const sinPhi = Math.sin(phi);
      camera.position.set(
        target.x + dist * sinPhi * Math.cos(theta),
        target.y + dist * Math.cos(phi),
        target.z + dist * sinPhi * Math.sin(theta)
      );
      camera.lookAt(target);
      renderer.render(scene, camera);
    };

    buildSceneMesh();

    // Pointer orbit / pan / zoom
    let dragging = false, panMode = false, lastX = 0, lastY = 0;
    canvasWrap.addEventListener("contextmenu", e => e.preventDefault());
    canvasWrap.addEventListener("mousedown", (e) => {
      dragging = true;
      panMode = e.button === 2 || e.shiftKey;
      lastX = e.clientX;
      lastY = e.clientY;
      canvasWrap.style.cursor = "grabbing";
    });
    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (panMode) {
        const scale = dist * 0.0015;
        target.x -= dx * scale;
        target.y += dy * scale;
      } else {
        theta += dx * 0.008;
        phi = Math.max(0.08, Math.min(Math.PI - 0.08, phi - dy * 0.008));
      }
      renderFrame();
    });
    window.addEventListener("mouseup", () => {
      if (dragging) { dragging = false; canvasWrap.style.cursor = "grab"; }
    });
    canvasWrap.addEventListener("wheel", (e) => {
      e.preventDefault();
      dist = Math.max(bounds.radius * 0.4, Math.min(bounds.radius * 12, dist * (e.deltaY > 0 ? 1.12 : 0.89)));
      renderFrame();
    }, { passive: false });

    toolbar.querySelectorAll("[data-cam]").forEach(btn => {
      btn.onclick = () => {
        const c = btn.dataset.cam;
        target.set(0, 0, 0);
        dist = bounds.radius * 2.75;
        if (c === "iso") { theta = Math.PI * 0.72; phi = Math.PI * 0.34; }
        else if (c === "top") { theta = 0; phi = 0.08; }
        else if (c === "side") { theta = Math.PI / 2; phi = Math.PI / 2; }
        else if (c === "front") { theta = Math.PI; phi = Math.PI / 2; }
        renderFrame();
      };
    });

    toolbar.querySelector("#vsp3d-mode").onchange = (e) => {
      displayMode = e.target.value;
      buildSceneMesh();
    };
    toolbar.querySelector("#vsp3d-grid").onchange = (e) => {
      showGrid = e.target.checked;
      if (gridHelper) gridHelper.visible = showGrid;
      if (axesHelper) axesHelper.visible = showGrid;
      renderFrame();
    };
    toolbar.querySelector("#vsp3d-model-sel")?.addEventListener("change", (e) => {
      selectedIdx = Number(e.target.value);
      parsed = parseModel(models[selectedIdx]);
      buildSceneMesh();
    });

    const ro = new ResizeObserver(() => renderFrame());
    ro.observe(canvasWrap);
    return;
  }

  // Pure Canvas2D Wireframe Fallback (zero external dependencies)
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;";
  canvasWrap.insertBefore(canvas, hud);
  let yaw = 0.8, pitch = 0.45, zoom = 1.0;

  const draw2d = () => {
    const w = canvasWrap.clientWidth || 400;
    const h = canvasWrap.clientHeight || 300;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#131720";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#4fb3ff";
    ctx.lineWidth = 0.8;

    const scale = (Math.min(w, h) * 0.38 * zoom) / bounds.radius;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const proj = (x, y, z) => {
      const rx = x - bounds.center[0], ry = y - bounds.center[1], rz = z - bounds.center[2];
      const x1 = rx * cy - ry * sy;
      const y1 = rx * sy + ry * cy;
      const z2 = rz * cp - y1 * sp;
      return [w / 2 + x1 * scale, h / 2 - z2 * scale];
    };

    const p = parsed.positions;
    ctx.beginPath();
    const step = p.length > 90000 ? 18 : 9;
    for (let i = 0; i < p.length; i += step) {
      const a = proj(p[i], p[i + 1], p[i + 2]);
      const b = proj(p[i + 3], p[i + 4], p[i + 5]);
      const c = proj(p[i + 6], p[i + 7], p[i + 8]);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(a[0], a[1]);
    }
    ctx.stroke();
  };
  draw2d();
  let drag = false, lx = 0, ly = 0;
  canvas.onmousedown = (e) => { drag = true; lx = e.clientX; ly = e.clientY; };
  window.addEventListener("mousemove", (e) => {
    if (!drag) return;
    yaw += (e.clientX - lx) * 0.01; pitch += (e.clientY - ly) * 0.01;
    lx = e.clientX; ly = e.clientY; draw2d();
  });
  window.addEventListener("mouseup", () => { drag = false; });
  canvas.onwheel = (e) => { e.preventDefault(); zoom = Math.max(0.2, Math.min(8, zoom * (e.deltaY > 0 ? 0.9 : 1.1))); draw2d(); };
}
