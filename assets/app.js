// Minha Casa AR — app principal.
// Dois modos: câmera sobreposta (getUserMedia + cena transparente, com
// WebXR opcional) e cômodo 3D orbitável. Tudo roda localmente; nenhuma
// imagem da câmera é gravada ou enviada.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ARButton } from 'three/addons/webxr/ARButton.js';
import { CATALOG, findCategory, buildItem } from './models.js';
import { FLOOR_STYLES, floorCanvas, floorDataUrl } from './textures.js';

const $ = (sel) => document.querySelector(sel);
const STORAGE_KEY = 'minha-casa-ar:v1';

const WALL_COLORS = [
  { label: 'Branco gelo', hex: '#f4f1ea' },
  { label: 'Areia', hex: '#e8ddc8' },
  { label: 'Bege quente', hex: '#d9c3a5' },
  { label: 'Verde sálvia', hex: '#a9bfa8' },
  { label: 'Verde escuro', hex: '#2f5d50' },
  { label: 'Azul sereno', hex: '#9db8c6' },
  { label: 'Azul marinho', hex: '#31455c' },
  { label: 'Terracota', hex: '#c96f4a' },
  { label: 'Rosa antigo', hex: '#d9a7a0' },
  { label: 'Cinza claro', hex: '#c9c9c4' },
  { label: 'Amarelo manteiga', hex: '#ecd9a0' },
  { label: 'Lavanda', hex: '#c3b8d9' },
];

const PRESETS = {
  quarto: {
    name: 'Quarto', wall: '#e8ddc8', floor: 'madeira-clara',
    items: [
      ['tapete', 'retangular', 'bege', -0.7, -0.55, 0],
      ['cama', 'casal', 'bege', -1.85, -1.42, 0],
      ['criado-mudo', '2-gavetas', 'madeira-clara', -0.78, -2.18, 0],
      ['roupeiro', '3-portas-espelho', 'madeira-clara', 1.95, -2.16, 0],
      ['tv', 'parede-43', 'madeira-clara', -2.9, -0.35, Math.PI / 2],
      ['quadro', 'paisagem', 'madeira-escura', 0.15, -2.44, 0],
      ['planta', 'alta', 'terracota', 2.55, 0.9, 0],
      ['luminaria', 'tripe', 'preto', -2.55, 0.75, 0],
      ['comoda', '3-gavetas', 'branco', 0.35, -2.2, 0],
    ],
  },
  sala: {
    name: 'Sala', wall: '#a9bfa8', floor: 'madeira-escura',
    items: [
      ['tapete', 'retangular', 'cinza', 0, -0.55, 0],
      ['tv', 'rack', 'madeira-escura', 0, -2.22, 0],
      ['sofa', '3-lugares', 'cinza', 0, 0.75, Math.PI],
      ['mesa-jantar', 'redonda', 'madeira-clara', -2.05, 1.35, 0],
      ['cadeira', 'estofada', 'azul', -2.75, 0.75, Math.PI / 4],
      ['cadeira', 'estofada', 'azul', -1.35, 1.95, Math.PI + Math.PI / 4],
      ['luminaria', 'arco', 'preto', 1.95, 0.95, Math.PI],
      ['planta', 'alta', 'branco', 2.5, -1.95, 0],
      ['quadro', 'abstrato', 'preto', -2.92, -0.7, Math.PI / 2],
      ['estante', 'aberta', 'madeira-clara', 2.45, -2.25, 0],
    ],
  },
  escritorio: {
    name: 'Escritório', wall: '#9db8c6', floor: 'porcelanato',
    items: [
      ['tapete', 'redondo', 'azul', -0.4, 0.35, 0],
      ['escrivaninha', 'gavetas', 'madeira-clara', -1.05, -2.12, 0],
      ['cadeira', 'estofada', 'verde', -1.15, -1.28, Math.PI],
      ['estante', 'portas', 'branco', 1.35, -2.28, 0],
      ['sofa', '2-lugares', 'azul', -2.42, 0.85, Math.PI / 2],
      ['planta', 'vaso', 'verde', 2.5, -1.8, 0],
      ['luminaria', 'tripe', 'dourado', 2.45, 0.7, 0],
      ['quadro', 'paisagem', 'preto', 0.35, -2.44, 0],
      ['comoda', '6-gavetas', 'madeira-escura', 1.55, 1.9, Math.PI],
    ],
  },
};

function uid() {
  return globalThis.crypto?.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function presetState(key) {
  const p = PRESETS[key];
  return {
    name: p.name,
    wall: p.wall,
    floor: p.floor,
    previewIntensity: 35,
    items: p.items.map(([category, variant, color, x, z, rot]) => ({
      id: uid(), category, variant, color, x, z, rot, scale: 1,
    })),
  };
}

let state = loadState() || presetState('quarto');
let mode = '3d'; // '3d' | 'camera'
let selectedId = null;
let history = [];
let cameraStream = null;
let xrSupported = false;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return {
      name: parsed.name || 'Meu cômodo',
      wall: parsed.wall || '#e8ddc8',
      floor: parsed.floor || 'madeira-clara',
      previewIntensity: parsed.previewIntensity ?? 35,
      items: parsed.items.filter((i) => i && i.category),
    };
  } catch {
    return null;
  }
}

let saveTimer = null;
function saveState() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* sem espaço */ }
  }, 180);
}

function pushHistory(snapshot = null) {
  history.push(snapshot || JSON.stringify(state));
  if (history.length > 40) history.shift();
  $('#btn-undo').disabled = false;
}

function undo() {
  const prev = history.pop();
  if (!prev) return;
  state = JSON.parse(prev);
  selectedId = null;
  rebuildAll();
  applySurfaces();
  syncProjectUI();
  closeSheets();
  $('#item-panel').hidden = true;
  $('#btn-undo').disabled = history.length === 0;
  saveState();
  toast('Ação desfeita.');
}

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

// ------------------------------------------------------------------ cena
const wrap = $('#canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.xr.enabled = true;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe7dc');

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
const CAM_3D = new THREE.Vector3(4.6, 3.4, 5.2);
const CAM_AR = new THREE.Vector3(0, 1.62, 4.4);
camera.position.copy(CAM_3D);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.85, -0.4);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.04;
controls.minDistance = 1.6;
controls.maxDistance = 11;
controls.enablePan = true;

scene.add(new THREE.HemisphereLight('#fff6e6', '#7d8a7a', 0.95));
const sun = new THREE.DirectionalLight('#fff1d8', 2.1);
sun.position.set(3.5, 5.5, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -5; sun.shadow.camera.right = 5;
sun.shadow.camera.top = 5; sun.shadow.camera.bottom = -5;
sun.shadow.camera.far = 16;
sun.shadow.bias = -0.0004;
scene.add(sun);
const fill = new THREE.DirectionalLight('#dfeaf2', 0.5);
fill.position.set(-4, 3, 4);
scene.add(fill);

// Cômodo virtual: 6 m × 5 m, paredes ao fundo e à esquerda (vista dollhouse).
const ROOM = { w: 6, d: 5, h: 2.8 };
const room = new THREE.Group();
scene.add(room);

const wallMat = new THREE.MeshStandardMaterial({ color: state.wall, roughness: 0.94 });
const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });

function buildRoom() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  room.add(floor);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.h), wallMat);
  back.position.set(0, ROOM.h / 2, -ROOM.d / 2);
  back.receiveShadow = true;
  room.add(back);

  const left = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.d, ROOM.h), wallMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(-ROOM.w / 2, ROOM.h / 2, 0);
  left.receiveShadow = true;
  room.add(left);

  const trimMat = new THREE.MeshStandardMaterial({ color: '#fbf8f1', roughness: 0.6 });
  const base1 = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w, 0.1, 0.025), trimMat);
  base1.position.set(0, 0.05, -ROOM.d / 2 + 0.013);
  room.add(base1);
  const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.1, ROOM.d), trimMat);
  base2.position.set(-ROOM.w / 2 + 0.013, 0.05, 0);
  room.add(base2);

  // Janela na parede do fundo, à direita.
  const win = new THREE.Group();
  win.position.set(1.85, 1.68, -ROOM.d / 2 + 0.02);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.06), trimMat);
  win.add(frame);
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, 1.34),
    new THREE.MeshStandardMaterial({ color: '#cfe4ea', emissive: '#bcd9e8', emissiveIntensity: 0.85, roughness: 0.2 }),
  );
  pane.position.z = 0.035;
  win.add(pane);
  const muntinV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.34, 0.02), trimMat);
  muntinV.position.z = 0.045;
  win.add(muntinV);
  const muntinH = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.045, 0.02), trimMat);
  muntinH.position.z = 0.045;
  win.add(muntinH);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 0.14), trimMat);
  sill.position.set(0, -0.78, 0.05);
  sill.castShadow = true;
  win.add(sill);
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#e6d7bd', roughness: 0.95 });
  [-0.88, 0.88].forEach((x) => {
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.95, 0.07), curtainMat);
    curtain.position.set(x, -0.12, 0.09);
    curtain.castShadow = true;
    win.add(curtain);
  });
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 2.1, 12),
    new THREE.MeshStandardMaterial({ color: '#8a6d3b', roughness: 0.35, metalness: 0.8 }),
  );
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 0.92, 0.1);
  win.add(rod);
  room.add(win);
}
buildRoom();

const furniture = new THREE.Group();
scene.add(furniture);

// Anel de seleção no piso.
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.94, 1, 48),
  new THREE.MeshBasicMaterial({ color: '#c96f4a', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.016;
ring.visible = false;
scene.add(ring);

// Retícula do WebXR (hit-test).
const reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.11, 0.14, 32),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
);
reticle.rotation.x = -Math.PI / 2;
reticle.visible = false;
reticle.matrixAutoUpdate = false;
scene.add(reticle);

// ------------------------------------------------------------------ itens
const itemObjects = new Map();

function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    }
  });
}

function instantiate(item) {
  const obj = buildItem(item.category, item.variant, item.color);
  obj.position.set(item.x, 0, item.z);
  obj.rotation.y = item.rot || 0;
  obj.scale.setScalar(item.scale || 1);
  obj.traverse((child) => { child.userData.itemId = item.id; });
  obj.userData.itemId = item.id;
  furniture.add(obj);
  itemObjects.set(item.id, obj);
  return obj;
}

function rebuildAll() {
  [...furniture.children].forEach((child) => {
    furniture.remove(child);
    disposeObject(child);
  });
  itemObjects.clear();
  state.items.forEach(instantiate);
  updateSelectionVisual();
  renderList();
}

function getItem(id) {
  return state.items.find((i) => i.id === id) || null;
}

function refreshItemObject(item) {
  const old = itemObjects.get(item.id);
  if (old) {
    furniture.remove(old);
    disposeObject(old);
    itemObjects.delete(item.id);
  }
  instantiate(item);
  updateSelectionVisual();
}

function updateSelectionVisual() {
  const obj = selectedId ? itemObjects.get(selectedId) : null;
  if (!obj) {
    ring.visible = false;
    return;
  }
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const radius = Math.max(0.32, Math.hypot(size.x, size.z) / 2 + 0.07);
  ring.scale.set(radius, radius, 1);
  ring.position.set(obj.position.x, 0.016, obj.position.z);
  ring.visible = true;
}

// ------------------------------------------------------------------ superfícies
function applySurfaces() {
  wallMat.color.set(state.wall);
  const tex = new THREE.CanvasTexture(floorCanvas(state.floor));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.5);
  tex.anisotropy = 8;
  if (floorMat.map) floorMat.map.dispose();
  floorMat.map = tex;
  floorMat.needsUpdate = true;

  // Prévia sobre a câmera.
  const alpha = (state.previewIntensity ?? 35) / 100;
  const wallPrev = $('#preview-wall');
  const floorPrev = $('#preview-floor');
  wallPrev.style.background = state.wall;
  wallPrev.style.opacity = String(alpha);
  floorPrev.style.backgroundImage = `url(${floorDataUrl(state.floor)})`;
  floorPrev.style.opacity = String(Math.min(1, alpha + 0.12));
  $('#preview-intensity').value = String(state.previewIntensity ?? 35);
  $('#preview-out').textContent = `${state.previewIntensity ?? 35}%`;

  document.querySelectorAll('#wall-colors .swatch').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.hex.toLowerCase() === state.wall.toLowerCase()));
  });
  document.querySelectorAll('#floor-styles .floor-card').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.floor === state.floor));
  });
  const custom = $('#wall-custom');
  if (/^#[0-9a-f]{6}$/i.test(state.wall)) custom.value = state.wall;
}

// ------------------------------------------------------------------ seleção / edição
function selectItem(id, openPanel = true) {
  selectedId = id;
  updateSelectionVisual();
  renderList();
  if (!id) {
    $('#item-panel').hidden = true;
    return;
  }
  if (openPanel) renderItemPanel();
}

function renderItemPanel() {
  const item = getItem(selectedId);
  const panel = $('#item-panel');
  if (!item) {
    panel.hidden = true;
    return;
  }
  const cat = findCategory(item.category);
  const variant = cat.variants.find((v) => v.id === item.variant) || cat.variants[0];
  $('#item-title').textContent = cat.label;
  $('#item-size').textContent = `${variant.label} · ${variant.size || ''} · arraste no cômodo para mover`;

  const variantsEl = $('#item-variants');
  variantsEl.innerHTML = '';
  cat.variants.forEach((v) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.setAttribute('aria-pressed', String(v.id === item.variant));
    btn.innerHTML = `${v.label}<small>${v.size || ''}</small>`;
    btn.addEventListener('click', () => {
      if (item.variant === v.id) return;
      pushHistory();
      item.variant = v.id;
      refreshItemObject(item);
      renderItemPanel();
      renderList();
      saveState();
    });
    variantsEl.appendChild(btn);
  });

  const colorsEl = $('#item-colors');
  colorsEl.innerHTML = '';
  cat.colors.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.style.background = c.hex;
    btn.title = c.label;
    btn.setAttribute('aria-label', c.label);
    btn.setAttribute('aria-pressed', String(c.id === item.color));
    btn.addEventListener('click', () => {
      if (item.color === c.id) return;
      pushHistory();
      item.color = c.id;
      refreshItemObject(item);
      renderItemPanel();
      renderList();
      saveState();
    });
    colorsEl.appendChild(btn);
  });

  const deg = Math.round(THREE.MathUtils.radToDeg(item.rot || 0));
  const normalized = ((deg + 540) % 360) - 180;
  $('#item-rotate').value = String(normalized);
  $('#rotate-out').textContent = `${normalized}°`;
  const pct = Math.round((item.scale || 1) * 100);
  $('#item-scale').value = String(pct);
  $('#scale-out').textContent = `${pct}%`;

  closeSheets();
  panel.hidden = false;
}

let sliderSnapshot = null;
function sliderHistoryStart() {
  sliderSnapshot = JSON.stringify(state);
}
function sliderHistoryCommit() {
  if (sliderSnapshot && sliderSnapshot !== JSON.stringify(state)) {
    pushHistory(sliderSnapshot);
  }
  sliderSnapshot = null;
  saveState();
}

$('#item-rotate').addEventListener('pointerdown', sliderHistoryStart);
$('#item-rotate').addEventListener('focus', sliderHistoryStart);
$('#item-rotate').addEventListener('input', (e) => {
  const item = getItem(selectedId);
  if (!item) return;
  item.rot = THREE.MathUtils.degToRad(Number(e.target.value));
  const obj = itemObjects.get(item.id);
  if (obj) obj.rotation.y = item.rot;
  $('#rotate-out').textContent = `${e.target.value}°`;
  updateSelectionVisual();
});
$('#item-rotate').addEventListener('change', sliderHistoryCommit);

$('#item-scale').addEventListener('pointerdown', sliderHistoryStart);
$('#item-scale').addEventListener('focus', sliderHistoryStart);
$('#item-scale').addEventListener('input', (e) => {
  const item = getItem(selectedId);
  if (!item) return;
  item.scale = Number(e.target.value) / 100;
  const obj = itemObjects.get(item.id);
  if (obj) obj.scale.setScalar(item.scale);
  $('#scale-out').textContent = `${e.target.value}%`;
  updateSelectionVisual();
});
$('#item-scale').addEventListener('change', sliderHistoryCommit);

$('#item-rotate90').addEventListener('click', () => {
  const item = getItem(selectedId);
  if (!item) return;
  pushHistory();
  item.rot = (item.rot || 0) + Math.PI / 2;
  const obj = itemObjects.get(item.id);
  if (obj) obj.rotation.y = item.rot;
  renderItemPanel();
  updateSelectionVisual();
  saveState();
});

$('#item-duplicate').addEventListener('click', () => {
  const item = getItem(selectedId);
  if (!item) return;
  pushHistory();
  const copy = { ...item, id: uid(), x: item.x + 0.45, z: item.z + 0.35 };
  state.items.push(copy);
  instantiate(copy);
  selectItem(copy.id);
  saveState();
  toast('Elemento duplicado.');
});

$('#item-delete').addEventListener('click', () => {
  const item = getItem(selectedId);
  if (!item) return;
  pushHistory();
  state.items = state.items.filter((i) => i.id !== item.id);
  const obj = itemObjects.get(item.id);
  if (obj) { furniture.remove(obj); disposeObject(obj); itemObjects.delete(item.id); }
  selectItem(null);
  renderList();
  saveState();
  toast('Elemento excluído. Toque em desfazer para restaurar.');
});

$('#item-close').addEventListener('click', () => selectItem(null));

// ------------------------------------------------------------------ toque / arrastar
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
let drag = null;
let downInfo = null;

function pickItem(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(furniture.children, true);
  for (const hit of hits) {
    if (hit.object.userData.itemId) return hit.object.userData.itemId;
  }
  return null;
}

function floorPoint(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointerNdc, camera);
  return raycaster.ray.intersectPlane(floorPlane, hitPoint) ? hitPoint : null;
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (renderer.xr.isPresenting) return;
  downInfo = { x: event.clientX, y: event.clientY, time: Date.now() };
  const id = pickItem(event);
  if (id) {
    const item = getItem(id);
    const point = floorPoint(event);
    drag = {
      id,
      snapshot: JSON.stringify(state),
      offsetX: point ? item.x - point.x : 0,
      offsetZ: point ? item.z - point.z : 0,
      moved: false,
    };
    controls.enabled = false;
    renderer.domElement.setPointerCapture(event.pointerId);
    if (selectedId !== id) selectItem(id);
  }
});

renderer.domElement.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const item = getItem(drag.id);
  const point = floorPoint(event);
  if (!item || !point) return;
  const limX = mode === 'camera' ? 3.6 : ROOM.w / 2 - 0.15;
  const limZMin = mode === 'camera' ? -3.4 : -ROOM.d / 2 + 0.1;
  const limZMax = mode === 'camera' ? 2.2 : ROOM.d / 2 - 0.1;
  item.x = THREE.MathUtils.clamp(point.x + drag.offsetX, -limX, limX);
  item.z = THREE.MathUtils.clamp(point.z + drag.offsetZ, limZMin, limZMax);
  const obj = itemObjects.get(item.id);
  if (obj) obj.position.set(item.x, 0, item.z);
  drag.moved = true;
  updateSelectionVisual();
});

function endPointer(event) {
  if (drag) {
    if (drag.moved) {
      pushHistory(drag.snapshot);
      saveState();
    }
    drag = null;
    controls.enabled = mode === '3d';
  } else if (downInfo) {
    const dist = Math.hypot(event.clientX - downInfo.x, event.clientY - downInfo.y);
    if (dist < 7 && Date.now() - downInfo.time < 400 && !pickItem(event)) {
      selectItem(null);
    }
  }
  downInfo = null;
}
renderer.domElement.addEventListener('pointerup', endPointer);
renderer.domElement.addEventListener('pointercancel', endPointer);

// ------------------------------------------------------------------ catálogo
function renderCatalog() {
  const body = $('#catalog-body');
  body.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'catalog-grid';
  CATALOG.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-card';
    btn.innerHTML = `<svg aria-hidden="true"><use href="#i-${cat.icon}"/></svg><span>${cat.label}</span>`;
    btn.addEventListener('click', () => renderCatalogVariants(cat));
    grid.appendChild(btn);
  });
  body.appendChild(grid);
}

function renderCatalogVariants(cat) {
  const body = $('#catalog-body');
  body.innerHTML = '';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'back-btn';
  back.textContent = '← Todas as categorias';
  back.addEventListener('click', renderCatalog);
  body.appendChild(back);

  const title = document.createElement('p');
  title.className = 'field-label';
  title.textContent = `${cat.label} — escolha o modelo`;
  body.appendChild(title);

  const list = document.createElement('div');
  list.className = 'variant-list';
  cat.variants.forEach((v) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-card';
    btn.innerHTML = `<span>${v.label}<small>${v.size || ''}${v.wall ? ' · vai na parede' : ''}</small></span>
      <span class="add-mark" aria-hidden="true"><svg><use href="#i-plus"/></svg></span>`;
    btn.addEventListener('click', () => addItem(cat, v));
    list.appendChild(btn);
  });
  body.appendChild(list);
}

function addItem(cat, variant) {
  pushHistory();
  const jitter = (Math.random() - 0.5) * 0.5;
  const item = {
    id: uid(),
    category: cat.id,
    variant: variant.id,
    color: cat.colors[0].id,
    x: jitter,
    z: variant.wall ? (mode === 'camera' ? -1.6 : -ROOM.d / 2 + 0.08) : 0.25 + jitter,
    rot: 0,
    scale: 1,
  };
  state.items.push(item);
  instantiate(item);
  closeSheets();
  selectItem(item.id);
  saveState();
  toast(`${cat.label} adicionado. Arraste para posicionar.`);
}

// ------------------------------------------------------------------ lista
function renderList() {
  const list = $('#item-list');
  if (!list) return;
  list.innerHTML = '';
  $('#list-count').textContent = state.items.length
    ? `${state.items.length} elemento(s) em “${state.name}”. Toque para selecionar.`
    : 'Nenhum elemento ainda. Use “Adicionar” para começar.';
  state.items.forEach((item) => {
    const cat = findCategory(item.category);
    const variant = cat.variants.find((v) => v.id === item.variant) || cat.variants[0];
    const color = cat.colors.find((c) => c.id === item.color) || cat.colors[0];
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'list-item';
    btn.setAttribute('aria-current', String(item.id === selectedId));
    btn.innerHTML = `<svg aria-hidden="true"><use href="#i-${cat.icon}"/></svg>
      <span>${cat.label}<small>${variant.label} · ${color.label}</small></span>`;
    btn.addEventListener('click', () => {
      closeSheets();
      selectItem(item.id);
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'list-delete';
    del.setAttribute('aria-label', `Excluir ${cat.label}`);
    del.innerHTML = '<svg aria-hidden="true"><use href="#i-trash"/></svg>';
    del.addEventListener('click', () => {
      pushHistory();
      state.items = state.items.filter((i) => i.id !== item.id);
      const obj = itemObjects.get(item.id);
      if (obj) { furniture.remove(obj); disposeObject(obj); itemObjects.delete(item.id); }
      if (selectedId === item.id) selectItem(null);
      renderList();
      saveState();
    });
    li.append(btn, del);
    list.appendChild(li);
  });
}

// ------------------------------------------------------------------ sheets / navegação
const SHEETS = ['catalog-sheet', 'surfaces-sheet', 'list-sheet', 'project-sheet'];
function closeSheets() {
  SHEETS.forEach((id) => { document.getElementById(id).hidden = true; });
}
function openSheet(id) {
  const el = document.getElementById(id);
  const wasHidden = el.hidden;
  closeSheets();
  $('#item-panel').hidden = true;
  if (wasHidden) {
    el.hidden = false;
    if (id === 'catalog-sheet') renderCatalog();
    if (id === 'list-sheet') renderList();
    if (id === 'project-sheet') syncProjectUI();
  }
}
document.querySelectorAll('#bottombar [data-open]').forEach((btn) => {
  btn.addEventListener('click', () => openSheet(btn.dataset.open));
});
document.querySelectorAll('.sheet-close').forEach((btn) => {
  btn.addEventListener('click', () => { document.getElementById(btn.dataset.close).hidden = true; });
});

// ------------------------------------------------------------------ parede/piso UI
function renderSurfacesUI() {
  const wallEl = $('#wall-colors');
  wallEl.innerHTML = '';
  WALL_COLORS.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.style.background = c.hex;
    btn.dataset.hex = c.hex;
    btn.title = c.label;
    btn.setAttribute('aria-label', `Parede ${c.label}`);
    btn.addEventListener('click', () => {
      if (state.wall === c.hex) return;
      pushHistory();
      state.wall = c.hex;
      applySurfaces();
      saveState();
    });
    wallEl.appendChild(btn);
  });

  const floorEl = $('#floor-styles');
  floorEl.innerHTML = '';
  FLOOR_STYLES.forEach((f) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'floor-card';
    btn.dataset.floor = f.id;
    btn.innerHTML = `<img alt="" src="${floorDataUrl(f.id)}"><span>${f.label}</span>`;
    btn.addEventListener('click', () => {
      if (state.floor === f.id) return;
      pushHistory();
      state.floor = f.id;
      applySurfaces();
      saveState();
    });
    floorEl.appendChild(btn);
  });
}

let customSnapshot = null;
$('#wall-custom').addEventListener('pointerdown', () => { customSnapshot = JSON.stringify(state); });
$('#wall-custom').addEventListener('input', (e) => {
  state.wall = e.target.value;
  applySurfaces();
});
$('#wall-custom').addEventListener('change', () => {
  if (customSnapshot && customSnapshot !== JSON.stringify(state)) pushHistory(customSnapshot);
  customSnapshot = null;
  saveState();
});

$('#preview-intensity').addEventListener('input', (e) => {
  state.previewIntensity = Number(e.target.value);
  applySurfaces();
  saveState();
});

// ------------------------------------------------------------------ projeto
function syncProjectUI() {
  $('#room-name').value = state.name;
  $('#room-name-label').textContent = state.name;
}
$('#room-name').addEventListener('input', (e) => {
  state.name = e.target.value.trim() || 'Meu cômodo';
  $('#room-name-label').textContent = state.name;
  saveState();
});

document.querySelectorAll('.preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    pushHistory();
    state = presetState(btn.dataset.preset);
    selectedId = null;
    rebuildAll();
    applySurfaces();
    syncProjectUI();
    closeSheets();
    saveState();
    toast(`Modelo “${state.name}” carregado. Você pode desfazer se quiser voltar.`);
  });
});

$('#btn-new-room').addEventListener('click', () => {
  pushHistory();
  state = { name: 'Novo cômodo', wall: '#f4f1ea', floor: 'madeira-clara', previewIntensity: 35, items: [] };
  selectedId = null;
  rebuildAll();
  applySurfaces();
  syncProjectUI();
  closeSheets();
  saveState();
  toast('Cômodo vazio criado. Adicione elementos pelo catálogo.');
});

$('#btn-undo').addEventListener('click', undo);

// Instalação PWA
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('#btn-install').hidden = false;
});
$('#btn-install').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $('#btn-install').hidden = true;
});

// ------------------------------------------------------------------ modos
function setModeUI() {
  const isCamera = mode === 'camera';
  $('#mode-camera').classList.toggle('active', isCamera);
  $('#mode-3d').classList.toggle('active', !isCamera);
  $('#mode-camera').setAttribute('aria-selected', String(isCamera));
  $('#mode-3d').setAttribute('aria-selected', String(!isCamera));
  $('#preview-wall').hidden = !isCamera;
  $('#preview-floor').hidden = !isCamera;
  $('#preview-note').hidden = !isCamera;
  $('#preview-intensity-wrap').hidden = !isCamera;
  $('#xr-slot').hidden = !(isCamera && xrSupported);
  document.body.classList.toggle('has-xr', isCamera && xrSupported);
  $('#surfaces-note').textContent = isCamera
    ? 'Na câmera, parede e piso são uma prévia de cor/textura sobre a imagem.'
    : 'No cômodo 3D a mudança é aplicada na cena.';
  $('#hint').textContent = isCamera
    ? 'Aponte a câmera para o cômodo. Arraste os móveis para posicionar e ajuste tamanho/girar no painel.'
    : 'Arraste para girar o cômodo. Toque num móvel para selecionar e arraste para mover.';
}

async function enterCameraMode() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showCameraError('Este navegador não oferece acesso à câmera. Use o cômodo 3D ou abra em um navegador atualizado, via HTTPS.');
    return;
  }
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch (err) {
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    showCameraError(denied
      ? 'A permissão da câmera foi negada. Libere o acesso nas configurações do navegador e tente de novo — a imagem fica só no seu aparelho.'
      : 'Não foi possível abrir a câmera (ela pode estar em uso por outro app). A câmera só funciona em HTTPS ou localhost.');
    return;
  }
  const video = $('#camera');
  video.srcObject = cameraStream;
  video.hidden = false;
  await video.play().catch(() => {});
  mode = 'camera';
  room.visible = false;
  scene.background = null;
  controls.enabled = false;
  camera.position.copy(CAM_AR);
  camera.lookAt(0, 1.05, -1);
  setModeUI();
  toast('Câmera ligada. Nada é gravado nem enviado.');
}

function enter3dMode() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((t) => t.stop());
    cameraStream = null;
  }
  const video = $('#camera');
  video.srcObject = null;
  video.hidden = true;
  $('#camera-error').hidden = true;
  mode = '3d';
  room.visible = true;
  scene.background = new THREE.Color('#dfe7dc');
  controls.enabled = true;
  camera.position.copy(CAM_3D);
  controls.target.set(0, 0.85, -0.4);
  controls.update();
  setModeUI();
}

function showCameraError(text) {
  $('#camera-error-text').textContent = text;
  $('#camera-error').hidden = false;
}

$('#mode-camera').addEventListener('click', () => { if (mode !== 'camera') enterCameraMode(); });
$('#mode-3d').addEventListener('click', () => { if (mode !== '3d') enter3dMode(); });
$('#camera-retry').addEventListener('click', () => {
  $('#camera-error').hidden = true;
  enterCameraMode();
});
$('#camera-fallback').addEventListener('click', enter3dMode);

// ------------------------------------------------------------------ WebXR (opcional)
async function setupXR() {
  if (!navigator.xr?.isSessionSupported) return;
  try {
    xrSupported = await navigator.xr.isSessionSupported('immersive-ar');
  } catch {
    xrSupported = false;
  }
  if (!xrSupported) return;
  const button = ARButton.createButton(renderer, {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay'],
    domOverlay: { root: document.body },
  });
  button.textContent = 'AR real (WebXR)';
  button.setAttribute('aria-label', 'Abrir realidade aumentada com WebXR');
  $('#xr-slot').appendChild(button);

  let hitTestSource = null;
  renderer.xr.addEventListener('sessionstart', async () => {
    room.visible = false;
    ring.visible = false;
    const session = renderer.xr.getSession();
    const viewerSpace = await session.requestReferenceSpace('viewer');
    hitTestSource = await session.requestHitTestSource({ space: viewerSpace });
    session.addEventListener('select', () => {
      if (reticle.visible) {
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scl = new THREE.Vector3();
        reticle.matrix.decompose(pos, quat, scl);
        furniture.position.copy(pos);
        toast('Cômodo posicionado no ambiente.');
      }
    });
  });
  renderer.xr.addEventListener('sessionend', () => {
    hitTestSource = null;
    reticle.visible = false;
    furniture.position.set(0, 0, 0);
    room.visible = mode === '3d';
    updateSelectionVisual();
  });
  renderer.userData.getHitTestSource = () => hitTestSource;
}

// ------------------------------------------------------------------ foto
$('#btn-photo').addEventListener('click', async () => {
  renderer.render(scene, camera);
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');

  if (mode === 'camera' && cameraStream) {
    const video = $('#camera');
    if (video.videoWidth) {
      const vr = video.videoWidth / video.videoHeight;
      const cr = canvas.width / canvas.height;
      let dw = canvas.width, dh = canvas.height, dx = 0, dy = 0;
      if (vr > cr) { dw = canvas.height * vr; dx = (canvas.width - dw) / 2; }
      else { dh = canvas.width / vr; dy = (canvas.height - dh) / 2; }
      ctx.drawImage(video, dx, dy, dw, dh);
    }
    // Prévia de parede/piso (aproximação da tela).
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = (state.previewIntensity ?? 35) / 100;
    ctx.fillStyle = state.wall;
    ctx.fillRect(0, 0, canvas.width, canvas.height * 0.62);
    const floorImg = new Image();
    await new Promise((resolve) => { floorImg.onload = resolve; floorImg.onerror = resolve; floorImg.src = floorDataUrl(state.floor); });
    ctx.globalAlpha = Math.min(1, (state.previewIntensity ?? 35) / 100 + 0.12);
    const pat = ctx.createPattern(floorImg, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, canvas.height * 0.62, canvas.width, canvas.height * 0.38);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  } else {
    ctx.fillStyle = '#dfe7dc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);

  canvas.toBlob(async (blob) => {
    if (!blob) { toast('Não consegui gerar a foto.'); return; }
    const file = new File([blob], 'minha-casa-ar.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Minha Casa AR', text: `Projeto: ${state.name}` });
        return;
      } catch { /* usuário cancelou ou falhou: baixa o arquivo */ }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'minha-casa-ar.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Foto baixada.');
  }, 'image/png');
});

// ------------------------------------------------------------------ loop / resize
function resize() {
  const w = wrap.clientWidth || window.innerWidth;
  const h = wrap.clientHeight || window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));

renderer.setAnimationLoop((time, frame) => {
  if (frame && renderer.xr.isPresenting) {
    const source = renderer.userData.getHitTestSource?.();
    if (source) {
      const results = frame.getHitTestResults(source);
      if (results.length) {
        const refSpace = renderer.xr.getReferenceSpace();
        const pose = results[0].getPose(refSpace);
        reticle.visible = true;
        reticle.matrix.fromArray(pose.transform.matrix);
      } else {
        reticle.visible = false;
      }
    }
  } else if (mode === '3d') {
    controls.update();
  }
  renderer.render(scene, camera);
});

// ------------------------------------------------------------------ início
renderSurfacesUI();
rebuildAll();
applySurfaces();
syncProjectUI();
setModeUI();
resize();
setupXR();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('service-worker.js').catch(() => {});
}
