// Catálogo de elementos com modelos procedurais em Three.js.
// Cada modelo é montado com caixas/cilindros arredondados, materiais e
// detalhes (puxadores, almofadas, livros, roupas...). Medidas em metros,
// origem no centro da base (piso), frente voltada para +Z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { woodCanvas, artCanvas, rugCanvas } from './textures.js';

const texCache = new Map();
function canvasTexture(canvas, repeat = 1) {
  const key = canvas;
  if (!texCache.has(key)) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    texCache.set(key, t);
  }
  const tex = texCache.get(key).clone();
  tex.needsUpdate = true;
  tex.repeat.set(repeat, repeat);
  return tex;
}

export function material(color, opts = {}) {
  const kind = color?.kind || 'solid';
  const hex = color?.hex || '#cccccc';
  if (kind === 'wood') {
    return new THREE.MeshStandardMaterial({
      map: canvasTexture(woodCanvas(hex)), roughness: 0.72, metalness: 0.02, ...opts,
    });
  }
  if (kind === 'fabric') {
    return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.96, metalness: 0, ...opts });
  }
  if (kind === 'metal') {
    return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.32, metalness: 0.85, ...opts });
  }
  if (kind === 'mirror') {
    return new THREE.MeshStandardMaterial({ color: '#d7e9ec', roughness: 0.06, metalness: 0.95, ...opts });
  }
  return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.03, ...opts });
}

const solid = (hex, opts) => material({ hex, kind: 'solid' }, opts);
const fabric = (hex) => material({ hex, kind: 'fabric' });
const metal = (hex = '#8a8d90') => material({ hex, kind: 'metal' });
const mirrorMat = () => material({ kind: 'mirror' });

function box(group, w, h, d, mat, x = 0, y = h / 2, z = 0, rounded = 0) {
  const geo = rounded > 0
    ? new RoundedBoxGeometry(w, h, d, 3, Math.min(rounded, Math.min(w, h, d) / 2.01))
    : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function cyl(group, rTop, rBot, h, mat, x = 0, y = h / 2, z = 0, seg = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function sphere(group, r, mat, x, y, z, sy = 1) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), mat);
  mesh.position.set(x, y, z);
  mesh.scale.y = sy;
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function legs(group, w, d, h, mat, inset = 0.05, r = 0.022) {
  const xs = [-w / 2 + inset, w / 2 - inset];
  const zs = [-d / 2 + inset, d / 2 - inset];
  xs.forEach((x) => zs.forEach((z) => cyl(group, r, r * 0.8, h, mat, x, h / 2, z, 10)));
}

function handle(group, x, y, z, vertical = true) {
  const h = cyl(group, 0.008, 0.008, vertical ? 0.16 : 0.12, metal('#6f7276'), x, y, z, 10);
  if (!vertical) h.rotation.z = Math.PI / 2;
  return h;
}

const BOOK_COLORS = ['#a44a3f', '#2f5d50', '#e0a458', '#41586e', '#7d5ba6', '#c96f4a', '#38618c', '#8a9a5b'];
function bookRow(group, x0, y, z, count, depth = 0.16) {
  let x = x0;
  for (let i = 0; i < count; i++) {
    const w = 0.022 + Math.random() * 0.02;
    const h = 0.19 + Math.random() * 0.07;
    box(group, w, h, depth, fabric(BOOK_COLORS[i % BOOK_COLORS.length]), x + w / 2, y + h / 2, z, 0.004);
    x += w + 0.004;
  }
  return x;
}

// ---------------------------------------------------------------- roupeiro
function wardrobeDoors(color, doors, withMirror) {
  const g = new THREE.Group();
  const W = doors === 3 ? 1.8 : 1.2;
  const H = 2.1;
  const D = 0.56;
  const body = material(color);
  const darker = material({ ...color, hex: shade(color.hex, -18) });
  box(g, W, 0.08, D - 0.04, darker, 0, 0.04, -0.01); // rodapé/plinto
  box(g, W, H - 0.08, D, body, 0, 0.08 + (H - 0.08) / 2, 0);
  box(g, W + 0.04, 0.05, D + 0.04, darker, 0, H + 0.025, 0); // cornija
  const doorW = (W - 0.06) / doors;
  for (let i = 0; i < doors; i++) {
    const x = -W / 2 + 0.03 + doorW * (i + 0.5);
    const isMirror = withMirror && i === 1;
    box(g, doorW - 0.02, H - 0.22, 0.025, isMirror ? mirrorMat() : body, x, 0.12 + (H - 0.22) / 2, D / 2 + 0.012, 0.006);
    if (!isMirror) {
      // moldura interna da porta
      box(g, doorW - 0.14, H - 0.42, 0.008, darker, x, 0.12 + (H - 0.22) / 2, D / 2 + 0.026);
    }
    const hx = i % 2 === 0 ? x + doorW / 2 - 0.07 : x - doorW / 2 + 0.07;
    handle(g, hx, 1.05, D / 2 + 0.045);
  }
  return g;
}

function wardrobeCloset(color) {
  const g = new THREE.Group();
  const W = 1.6, H = 2.1, D = 0.55;
  const body = material(color);
  const inner = material({ ...color, hex: shade(color.hex, 14) });
  box(g, 0.04, H, D, body, -W / 2 + 0.02, H / 2, 0);
  box(g, 0.04, H, D, body, W / 2 - 0.02, H / 2, 0);
  box(g, W, 0.04, D, body, 0, H - 0.02, 0);
  box(g, W, H, 0.03, inner, 0, H / 2, -D / 2 + 0.015);
  box(g, W, 0.06, D, body, 0, 0.03, 0);
  // divisória + prateleiras à direita
  box(g, 0.03, H - 0.1, D - 0.06, body, 0.18, H / 2, 0);
  for (let i = 0; i < 4; i++) {
    const y = 0.55 + i * 0.42;
    box(g, 0.58, 0.03, D - 0.08, body, 0.49, y, 0);
  }
  // caixas organizadoras e pilha de roupas dobradas
  box(g, 0.42, 0.26, 0.38, fabric('#b7c4bd'), 0.49, 0.72, 0, 0.01);
  box(g, 0.42, 0.26, 0.38, fabric('#d9c7a7'), 0.49, 1.56, 0, 0.01);
  ['#41586e', '#e8e2d4', '#a44a3f'].forEach((c, i) =>
    box(g, 0.36, 0.07, 0.3, fabric(c), 0.49, 1.02 + i * 0.075, 0, 0.02));
  // varão + roupas penduradas à esquerda
  const rod = cyl(g, 0.012, 0.012, 0.92, metal(), -0.32, 1.86, 0, 12);
  rod.rotation.z = Math.PI / 2;
  const clothes = ['#38618c', '#e8e2d4', '#2f5d50', '#c96f4a', '#33383f', '#8a9a5b', '#7d5ba6'];
  clothes.forEach((c, i) => {
    const x = -0.72 + i * 0.13;
    box(g, 0.1, 0.78 - (i % 3) * 0.09, 0.045, fabric(c), x, 1.44 - (i % 3) * 0.045, 0, 0.015);
  });
  // gavetas embaixo do varão
  for (let i = 0; i < 2; i++) {
    box(g, 0.9, 0.2, 0.03, body, -0.32, 0.18 + i * 0.23, D / 2 - 0.02, 0.005);
    handle(g, -0.32, 0.18 + i * 0.23, D / 2 + 0.01, false);
  }
  return g;
}

// ---------------------------------------------------------------- cama
function bed(color, variant) {
  const g = new THREE.Group();
  const single = variant === 'solteiro';
  const W = single ? 0.92 : 1.58;
  const L = 2.05;
  const frame = material(color);
  const linen = fabric('#f2ede2');
  const blanket = fabric(single ? '#7fa6a0' : '#b4654a');
  const baseY = variant === 'box-bau' ? 0.34 : 0.26;
  if (variant === 'box-bau') {
    box(g, W, 0.34, L, fabric(shade(color.hex, 6)), 0, 0.17, 0, 0.02);
    // frente das gavetas do baú
    [-W / 4, W / 4].forEach((x) => {
      box(g, W / 2 - 0.08, 0.2, 0.02, fabric(shade(color.hex, -14)), x, 0.16, L / 2 + 0.005, 0.008);
      handle(g, x, 0.16, L / 2 + 0.035, false);
    });
  } else {
    box(g, W, 0.16, L, frame, 0, baseY - 0.08, 0, 0.015);
    legs(g, W, L, baseY - 0.16, metal('#55585c'), 0.07, 0.025);
  }
  // colchão
  box(g, W - 0.04, 0.22, L - 0.04, linen, 0, baseY + 0.11, 0, 0.045);
  // cobertor dobrado
  box(g, W - 0.02, 0.07, L * 0.58, blanket, 0, baseY + 0.245, L * 0.19, 0.03);
  box(g, W - 0.02, 0.045, 0.22, fabric(shade(single ? '#7fa6a0' : '#b4654a', 22)), 0, baseY + 0.26, -L * 0.06, 0.02);
  // cabeceira
  if (variant === 'casal') {
    const panels = 3;
    for (let i = 0; i < panels; i++) {
      const pw = W / panels;
      box(g, pw - 0.03, 1.05, 0.11, fabric(color.hex), -W / 2 + pw * (i + 0.5), 0.62, -L / 2 - 0.05, 0.045);
    }
  } else {
    box(g, W, 0.85, 0.07, frame, 0, 0.55, -L / 2 - 0.035, 0.02);
    box(g, W - 0.16, 0.55, 0.03, material({ ...color, hex: shade(color.hex, -16) }), 0, 0.58, -L / 2 + 0.005);
  }
  // travesseiros
  const pillows = single ? [0] : [-W / 4, W / 4];
  pillows.forEach((x) => {
    const p = box(g, single ? 0.58 : 0.62, 0.14, 0.4, fabric('#fbf8f1'), x, baseY + 0.28, -L / 2 + 0.32, 0.06);
    p.rotation.x = -0.28;
  });
  return g;
}

// ---------------------------------------------------------------- TV
function tvScreen(w, h) {
  const g = new THREE.Group();
  box(g, w, h, 0.045, solid('#14161a', { roughness: 0.4 }), 0, 0, 0, 0.01);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.05, h - 0.05),
    new THREE.MeshStandardMaterial({
      map: canvasTexture(artCanvas('tv')), roughness: 0.25, metalness: 0.1,
      emissive: '#ffffff', emissiveMap: canvasTexture(artCanvas('tv')), emissiveIntensity: 0.55,
    }),
  );
  screen.position.z = 0.026;
  g.add(screen);
  return g;
}

function tv(color, variant) {
  const g = new THREE.Group();
  if (variant === 'rack') {
    const body = material(color);
    const W = 1.7, H = 0.46, D = 0.42;
    box(g, W, H - 0.09, D, body, 0, 0.09 + (H - 0.09) / 2, 0, 0.012);
    legs(g, W, D, 0.09, metal('#4c4f52'), 0.06, 0.018);
    // portas / nicho central
    box(g, 0.52, H - 0.17, 0.02, material({ ...color, hex: shade(color.hex, -14) }), -0.56, 0.09 + (H - 0.09) / 2, D / 2 + 0.005, 0.006);
    box(g, 0.52, H - 0.17, 0.02, material({ ...color, hex: shade(color.hex, -14) }), 0.56, 0.09 + (H - 0.09) / 2, D / 2 + 0.005, 0.006);
    box(g, 0.44, 0.09, 0.3, solid('#22252a'), 0, 0.2, 0.02, 0.01); // aparelho
    const screen = tvScreen(1.23, 0.72);
    screen.position.set(0, H + 0.42, -0.04);
    g.add(screen);
    box(g, 0.5, 0.03, 0.26, solid('#1c1e22'), 0, H + 0.015, -0.02, 0.008); // base
    cyl(g, 0.025, 0.025, 0.12, solid('#1c1e22'), 0, H + 0.07, -0.06, 12);
  } else {
    const big = variant === 'parede-65';
    const screen = tvScreen(big ? 1.45 : 0.97, big ? 0.83 : 0.56);
    screen.position.set(0, 1.38, 0);
    g.add(screen);
    box(g, 0.34, 0.22, 0.05, solid('#2a2d31'), 0, 1.38, -0.05); // suporte de parede
    // soundbar embaixo
    const bar = cyl(g, 0.035, 0.035, big ? 0.95 : 0.7, fabric('#26282c'), 0, 1.38 - (big ? 0.52 : 0.38), 0.02, 16);
    bar.rotation.z = Math.PI / 2;
  }
  return g;
}

// ---------------------------------------------------------------- sofá
function sofa(color, variant) {
  const g = new THREE.Group();
  const seats = variant === '2-lugares' ? 2 : 3;
  const W = seats === 2 ? 1.7 : 2.25;
  const D = 0.95;
  const body = fabric(color.hex);
  const cushion = fabric(shade(color.hex, 10));
  legs(g, W, D, 0.1, material({ hex: '#7a5a3e', kind: 'wood' }), 0.09, 0.028);
  box(g, W, 0.34, D, body, 0, 0.27, 0, 0.05); // base
  box(g, W, 0.52, 0.22, body, 0, 0.68, -D / 2 + 0.11, 0.06); // encosto
  [-1, 1].forEach((s) => box(g, 0.22, 0.34, D, body, s * (W / 2 - 0.11), 0.6, 0, 0.07)); // braços
  const seatW = (W - 0.44) / seats;
  for (let i = 0; i < seats; i++) {
    const x = -W / 2 + 0.22 + seatW * (i + 0.5);
    box(g, seatW - 0.04, 0.17, D - 0.3, cushion, x, 0.5, 0.08, 0.06);
    const back = box(g, seatW - 0.04, 0.42, 0.16, cushion, x, 0.76, -D / 2 + 0.28, 0.07);
    back.rotation.x = -0.13;
  }
  if (variant === 'chaise') {
    box(g, 0.72, 0.34, 0.75, body, W / 2 - 0.58, 0.27, D / 2 + 0.36, 0.05);
    box(g, 0.66, 0.17, 0.72, cushion, W / 2 - 0.58, 0.5, D / 2 + 0.36, 0.06);
  }
  // almofadas decorativas
  const acc = ['#e0a458', '#f0e6d2'];
  [-W / 2 + 0.42, W / 2 - 0.42].forEach((x, i) => {
    const p = box(g, 0.38, 0.38, 0.13, fabric(acc[i]), x, 0.68, -D / 2 + 0.36, 0.09);
    p.rotation.set(-0.18, (i ? -1 : 1) * 0.22, (i ? 1 : -1) * 0.08);
  });
  return g;
}

// ---------------------------------------------------------------- mesas/cadeiras
function diningTable(color, variant) {
  const g = new THREE.Group();
  const body = material(color);
  if (variant === 'redonda') {
    cyl(g, 0.55, 0.55, 0.045, body, 0, 0.74, 0, 36);
    cyl(g, 0.05, 0.07, 0.68, metal('#4c4f52'), 0, 0.37, 0, 16);
    cyl(g, 0.32, 0.34, 0.035, metal('#4c4f52'), 0, 0.018, 0, 28);
    // vaso decorativo
    cyl(g, 0.05, 0.07, 0.2, solid('#a44a3f'), 0, 0.86, 0, 16);
    sphere(g, 0.11, fabric('#5d7d5a'), 0, 1.04, 0, 0.85);
  } else {
    box(g, 1.5, 0.05, 0.9, body, 0, 0.735, 0, 0.01);
    legs(g, 1.5, 0.9, 0.71, body, 0.08, 0.032);
    box(g, 1.3, 0.07, 0.7, material({ ...color, hex: shade(color.hex, -12) }), 0, 0.67, 0);
    // fruteira
    cyl(g, 0.17, 0.1, 0.07, solid('#e8e2d4'), 0.25, 0.8, 0, 24);
    ['#d97742', '#c94f4f', '#e0a458'].forEach((c, i) =>
      sphere(g, 0.045, fabric(c), 0.19 + i * 0.07, 0.86, (i % 2) * 0.06 - 0.03));
  }
  return g;
}

function chair(color, variant) {
  const g = new THREE.Group();
  const body = material(color);
  if (variant === 'estofada') {
    legs(g, 0.46, 0.46, 0.45, metal('#3c3f42'), 0.04, 0.016);
    box(g, 0.48, 0.09, 0.46, fabric(color.hex), 0, 0.495, 0, 0.035);
    const back = box(g, 0.46, 0.5, 0.08, fabric(color.hex), 0, 0.82, -0.22, 0.035);
    back.rotation.x = -0.09;
  } else {
    legs(g, 0.44, 0.44, 0.45, body, 0.035, 0.02);
    box(g, 0.46, 0.04, 0.44, body, 0, 0.47, 0, 0.01);
    [-0.19, 0.19].forEach((x) => box(g, 0.035, 0.48, 0.035, body, x, 0.73, -0.2));
    [0.78, 0.92].forEach((y) => box(g, 0.42, 0.07, 0.025, body, 0, y, -0.2, 0.008));
    box(g, 0.4, 0.035, 0.38, fabric('#c96f4a'), 0, 0.505, 0, 0.015); // almofada
  }
  return g;
}

function desk(color, variant) {
  const g = new THREE.Group();
  const body = material(color);
  const W = 1.4, D = 0.62;
  box(g, W, 0.045, D, body, 0, 0.745, 0, 0.01);
  if (variant === 'gavetas') {
    box(g, 0.42, 0.68, D - 0.06, body, W / 2 - 0.24, 0.36, 0, 0.01);
    for (let i = 0; i < 3; i++) {
      box(g, 0.36, 0.17, 0.02, material({ ...color, hex: shade(color.hex, -12) }), W / 2 - 0.24, 0.16 + i * 0.21, D / 2 - 0.02, 0.006);
      handle(g, W / 2 - 0.24, 0.16 + i * 0.21, D / 2 + 0.005, false);
    }
    [-W / 2 + 0.05].forEach((x) => [-D / 2 + 0.05, D / 2 - 0.05].forEach((z) =>
      cyl(g, 0.024, 0.02, 0.72, metal('#4c4f52'), x, 0.36, z, 10)));
  } else {
    legs(g, W, D, 0.72, metal('#4c4f52'), 0.05, 0.022);
  }
  // notebook aberto
  box(g, 0.34, 0.018, 0.24, solid('#2b2e33'), -0.18, 0.78, 0.05, 0.006);
  const lid = box(g, 0.34, 0.23, 0.012, solid('#2b2e33'), -0.18, 0.89, -0.075, 0.006);
  lid.rotation.x = -0.22;
  const scr = new THREE.Mesh(
    new THREE.PlaneGeometry(0.31, 0.2),
    new THREE.MeshStandardMaterial({ map: canvasTexture(artCanvas('abstrato')), emissive: '#fff', emissiveMap: canvasTexture(artCanvas('abstrato')), emissiveIntensity: 0.4 }),
  );
  scr.position.set(-0.18, 0.89, -0.062);
  scr.rotation.x = -0.22;
  g.add(scr);
  // luminária de mesa + caneca
  cyl(g, 0.07, 0.08, 0.02, metal('#33363a'), 0.48, 0.78, -0.14, 18);
  const arm = cyl(g, 0.011, 0.011, 0.34, metal('#33363a'), 0.44, 0.95, -0.14, 8);
  arm.rotation.z = 0.35;
  const shadeMesh = cyl(g, 0.045, 0.075, 0.11, solid('#e0a458', { emissive: '#ffca7a', emissiveIntensity: 0.5 }), 0.37, 1.1, -0.14, 18);
  shadeMesh.rotation.z = 0.5;
  cyl(g, 0.04, 0.035, 0.09, solid('#a44a3f'), 0.12, 0.815, 0.12, 16);
  return g;
}

function shelf(color, variant) {
  const g = new THREE.Group();
  const body = material(color);
  const W = 0.9, H = 1.85, D = 0.32;
  box(g, 0.035, H, D, body, -W / 2 + 0.018, H / 2, 0);
  box(g, 0.035, H, D, body, W / 2 - 0.018, H / 2, 0);
  box(g, W, 0.035, D, body, 0, H - 0.018, 0);
  box(g, W, 0.05, D, body, 0, 0.025, 0);
  box(g, W - 0.05, H - 0.08, 0.02, material({ ...color, hex: shade(color.hex, 12) }), 0, H / 2, -D / 2 + 0.012);
  const levels = variant === 'portas' ? [0.62, 1.02, 1.42] : [0.45, 0.88, 1.31];
  levels.forEach((y) => box(g, W - 0.07, 0.03, D - 0.04, body, 0, y, 0));
  if (variant === 'portas') {
    [-W / 4, W / 4].forEach((x) => {
      box(g, W / 2 - 0.05, 0.56, 0.025, body, x, 0.33, D / 2 - 0.005, 0.006);
      handle(g, x + (x < 0 ? 0.16 : -0.16), 0.33, D / 2 + 0.025);
    });
  }
  bookRow(g, -W / 2 + 0.07, levels[0] + 0.015, 0, 9);
  bookRow(g, -0.02, levels[1] + 0.015, 0, 7);
  // vaso e caixinha nas prateleiras
  cyl(g, 0.05, 0.065, 0.16, solid('#41586e'), 0.28, levels[0] + 0.095, 0, 16);
  sphere(g, 0.085, fabric('#5d7d5a'), 0.28, levels[0] + 0.24, 0, 0.9);
  box(g, 0.24, 0.15, 0.2, fabric('#d9c7a7'), -0.24, levels[2] + 0.09, 0, 0.01);
  bookRow(g, 0.02, levels[2] + 0.015, 0, 6);
  if (variant !== 'portas') bookRow(g, -W / 2 + 0.07, 0.05, 0, 11);
  return g;
}

function dresser(color, variant) {
  const g = new THREE.Group();
  const body = material(color);
  const wide = variant === '6-gavetas';
  const W = wide ? 1.4 : 0.9;
  const H = wide ? 0.82 : 0.95;
  const D = 0.45;
  legs(g, W, D, 0.12, material({ hex: '#6e5138', kind: 'wood' }), 0.06, 0.024);
  box(g, W, H - 0.12, D, body, 0, 0.12 + (H - 0.12) / 2, 0, 0.012);
  const cols = wide ? 2 : 1;
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dw = (W - 0.08) / cols;
      const dh = (H - 0.2) / rows;
      const x = -W / 2 + 0.04 + dw * (c + 0.5);
      const y = 0.16 + dh * (r + 0.5);
      box(g, dw - 0.03, dh - 0.03, 0.02, material({ ...color, hex: shade(color.hex, r % 2 ? -8 : 6) }), x, y, D / 2 + 0.004, 0.006);
      handle(g, x, y, D / 2 + 0.03, false);
    }
  }
  // bandeja com perfumes sobre a cômoda
  box(g, 0.34, 0.025, 0.2, material({ hex: '#a87f52', kind: 'wood' }), -W / 4, H + 0.013, 0, 0.008);
  ['#c96f4a', '#41586e', '#e0a458'].forEach((c, i) =>
    cyl(g, 0.028, 0.032, 0.11 + i * 0.02, solid(c, { roughness: 0.25 }), -W / 4 - 0.09 + i * 0.09, H + 0.08 + i * 0.01, 0, 12));
  return g;
}

function nightstand(color, variant) {
  const g = new THREE.Group();
  const body = material(color);
  const W = 0.45, D = 0.38, H = 0.55;
  legs(g, W, D, 0.1, material({ hex: '#6e5138', kind: 'wood' }), 0.045, 0.02);
  box(g, W, H - 0.1, D, body, 0, 0.1 + (H - 0.1) / 2, 0, 0.01);
  const drawers = variant === '2-gavetas' ? 2 : 1;
  for (let i = 0; i < drawers; i++) {
    const dh = drawers === 2 ? 0.19 : 0.2;
    const y = drawers === 2 ? 0.21 + i * 0.21 : 0.42;
    box(g, W - 0.07, dh, 0.02, material({ ...color, hex: shade(color.hex, -10) }), 0, y, D / 2 + 0.004, 0.006);
    handle(g, 0, y, D / 2 + 0.028, false);
  }
  if (drawers === 1) box(g, W - 0.1, 0.14, 0.3, solid('#3a3d40'), 0, 0.2, 0.01); // nicho
  // abajur
  cyl(g, 0.055, 0.065, 0.025, metal('#8a6d3b'), -0.1, H + 0.013, -0.04, 16);
  cyl(g, 0.012, 0.012, 0.2, metal('#8a6d3b'), -0.1, H + 0.12, -0.04, 8);
  cyl(g, 0.075, 0.095, 0.13, fabric('#f3e3c2'), -0.1, H + 0.27, -0.04, 20);
  // livro
  box(g, 0.16, 0.035, 0.23, fabric('#2f5d50'), 0.11, H + 0.018, 0.02, 0.006);
  return g;
}

function plant(color, variant) {
  const g = new THREE.Group();
  const pot = solid(color.hex, { roughness: 0.8 });
  const leaf = fabric('#4d7a4a');
  const leaf2 = fabric('#63915c');
  if (variant === 'alta') {
    cyl(g, 0.19, 0.15, 0.36, pot, 0, 0.18, 0, 22);
    cyl(g, 0.17, 0.17, 0.04, fabric('#4a3826'), 0, 0.36, 0, 22);
    const trunk = cyl(g, 0.025, 0.035, 0.85, material({ hex: '#6e5138', kind: 'wood' }), 0, 0.78, 0, 10);
    trunk.rotation.z = 0.06;
    const blobs = [[0, 1.42, 0, 0.34], [-0.24, 1.24, 0.08, 0.24], [0.25, 1.28, -0.06, 0.26], [0.05, 1.66, 0.1, 0.24], [-0.1, 1.55, -0.18, 0.2]];
    blobs.forEach(([x, y, z, r], i) => sphere(g, r, i % 2 ? leaf2 : leaf, x, y, z, 0.88));
  } else {
    cyl(g, 0.16, 0.12, 0.3, pot, 0, 0.15, 0, 22);
    cyl(g, 0.145, 0.145, 0.035, fabric('#4a3826'), 0, 0.3, 0, 22);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const leafMesh = sphere(g, 0.16, i % 2 ? leaf2 : leaf, Math.cos(a) * 0.13, 0.52 + (i % 3) * 0.07, Math.sin(a) * 0.13, 0.45);
      leafMesh.rotation.set(Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7);
    }
    sphere(g, 0.17, leaf, 0, 0.62, 0, 0.8);
  }
  return g;
}

function floorLamp(color, variant) {
  const g = new THREE.Group();
  const frame = metal(color.hex);
  const glow = new THREE.PointLight('#ffd9a0', 2.2, 3.2, 1.8);
  if (variant === 'arco') {
    cyl(g, 0.16, 0.18, 0.035, frame, 0, 0.018, 0, 24);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.03, 0),
      new THREE.Vector3(0, 1.5, 0),
      new THREE.Vector3(0.18, 1.78, 0),
      new THREE.Vector3(0.55, 1.86, 0),
      new THREE.Vector3(0.78, 1.72, 0),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.016, 10), frame);
    tube.castShadow = true;
    g.add(tube);
    cyl(g, 0.11, 0.15, 0.18, solid('#f3e3c2', { emissive: '#ffca7a', emissiveIntensity: 0.65 }), 0.78, 1.62, 0, 22);
    glow.position.set(0.78, 1.55, 0);
  } else {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = cyl(g, 0.014, 0.014, 1.35, frame, Math.cos(a) * 0.11, 0.66, Math.sin(a) * 0.11, 8);
      leg.rotation.set(Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17);
    }
    cyl(g, 0.16, 0.2, 0.26, fabric('#f3e3c2'), 0, 1.48, 0, 24);
    const bulb = sphere(g, 0.05, solid('#ffe9bd', { emissive: '#ffd9a0', emissiveIntensity: 1.4 }), 0, 1.44, 0);
    bulb.castShadow = false;
    glow.position.set(0, 1.44, 0);
  }
  g.add(glow);
  return g;
}

function rug(color, variant) {
  const g = new THREE.Group();
  const tex = canvasTexture(rugCanvas(color.hex));
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.98 });
  let mesh;
  if (variant === 'redondo') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.018, 40), mat);
    mesh.position.y = 0.009;
  } else {
    mesh = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.018, 1.4, 2, 0.008), mat);
    mesh.position.y = 0.009;
  }
  mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

function picture(color, variant) {
  const g = new THREE.Group();
  const frame = material(color);
  const W = variant === 'abstrato' ? 0.8 : 1.0;
  const H = variant === 'abstrato' ? 1.0 : 0.72;
  box(g, W, H, 0.04, frame, 0, 1.52, 0, 0.008);
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.09, H - 0.09),
    new THREE.MeshStandardMaterial({ map: canvasTexture(artCanvas(variant)), roughness: 0.85 }),
  );
  art.position.set(0, 1.52, 0.023);
  g.add(art);
  return g;
}

function mirror(color, variant) {
  const g = new THREE.Group();
  const frame = material(color);
  if (variant === 'redondo') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 14, 44), frame);
    ring.position.y = 1.5;
    ring.castShadow = true;
    g.add(ring);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.355, 44), mirrorMat());
    glass.position.set(0, 1.5, 0.004);
    g.add(glass);
  } else {
    box(g, 0.62, 1.25, 0.035, frame, 0, 1.32, 0, 0.01);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 1.16), mirrorMat());
    glass.position.set(0, 1.32, 0.02);
    g.add(glass);
  }
  return g;
}

// Escurece/clareia um hex (amount -100..100).
export function shade(hex, amount) {
  const n = parseInt(hex.replace('#', ''), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount);
  const g = clamp(((n >> 8) & 0xff) + amount);
  const b = clamp((n & 0xff) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

// ---------------------------------------------------------------- catálogo
const WOODS = [
  { id: 'madeira-clara', label: 'Madeira clara', hex: '#c9a273', kind: 'wood' },
  { id: 'madeira-escura', label: 'Madeira escura', hex: '#6e4a30', kind: 'wood' },
  { id: 'branco', label: 'Branco', hex: '#f1ede4', kind: 'solid' },
  { id: 'preto', label: 'Preto', hex: '#2b2d30', kind: 'solid' },
  { id: 'cinza', label: 'Cinza', hex: '#9aa0a3', kind: 'solid' },
];
const FABRICS = [
  { id: 'cinza', label: 'Tecido cinza', hex: '#8d9299', kind: 'fabric' },
  { id: 'azul', label: 'Tecido azul', hex: '#41586e', kind: 'fabric' },
  { id: 'verde', label: 'Tecido verde', hex: '#4c6b5d', kind: 'fabric' },
  { id: 'bege', label: 'Tecido bege', hex: '#d8c8ae', kind: 'fabric' },
  { id: 'terracota', label: 'Terracota', hex: '#b4654a', kind: 'fabric' },
];

export const CATALOG = [
  {
    id: 'roupeiro', label: 'Roupeiro', icon: 'wardrobe', colors: WOODS,
    variants: [
      { id: '2-portas', label: '2 portas', size: '1,20 × 2,10 m', build: (c) => wardrobeDoors(c, 2, false) },
      { id: '3-portas-espelho', label: '3 portas c/ espelho', size: '1,80 × 2,10 m', build: (c) => wardrobeDoors(c, 3, true) },
      { id: 'closet-aberto', label: 'Closet aberto', size: '1,60 × 2,10 m', build: wardrobeCloset },
    ],
  },
  {
    id: 'cama', label: 'Cama', icon: 'bed', colors: [...FABRICS.slice(0, 4), WOODS[0], WOODS[1]],
    variants: [
      { id: 'solteiro', label: 'Solteiro', size: '0,92 × 2,05 m', build: (c) => bed(c, 'solteiro') },
      { id: 'casal', label: 'Casal c/ cabeceira estofada', size: '1,58 × 2,05 m', build: (c) => bed(c, 'casal') },
      { id: 'box-bau', label: 'Box com baú', size: '1,58 × 2,05 m', build: (c) => bed(c, 'box-bau') },
    ],
  },
  {
    id: 'tv', label: 'TV', icon: 'tv', colors: WOODS,
    variants: [
      { id: 'parede-43', label: 'Parede 43"', size: '0,97 m de largura', wall: true, build: (c) => tv(c, 'parede-43') },
      { id: 'parede-65', label: 'Parede 65"', size: '1,45 m de largura', wall: true, build: (c) => tv(c, 'parede-65') },
      { id: 'rack', label: 'Com rack', size: 'rack 1,70 m', build: (c) => tv(c, 'rack') },
    ],
  },
  {
    id: 'sofa', label: 'Sofá', icon: 'sofa', colors: FABRICS,
    variants: [
      { id: '2-lugares', label: '2 lugares', size: '1,70 m', build: (c) => sofa(c, '2-lugares') },
      { id: '3-lugares', label: '3 lugares', size: '2,25 m', build: (c) => sofa(c, '3-lugares') },
      { id: 'chaise', label: 'Com chaise', size: '2,25 m + chaise', build: (c) => sofa(c, 'chaise') },
    ],
  },
  {
    id: 'mesa-jantar', label: 'Mesa de jantar', icon: 'table', colors: WOODS,
    variants: [
      { id: 'retangular', label: 'Retangular', size: '1,50 × 0,90 m', build: (c) => diningTable(c, 'retangular') },
      { id: 'redonda', label: 'Redonda', size: 'Ø 1,10 m', build: (c) => diningTable(c, 'redonda') },
    ],
  },
  {
    id: 'cadeira', label: 'Cadeira', icon: 'chair', colors: [...WOODS, FABRICS[1], FABRICS[2]],
    variants: [
      { id: 'madeira', label: 'Madeira', size: '0,46 m', build: (c) => chair(c, 'madeira') },
      { id: 'estofada', label: 'Estofada', size: '0,48 m', build: (c) => chair(c, 'estofada') },
    ],
  },
  {
    id: 'escrivaninha', label: 'Escrivaninha', icon: 'desk', colors: WOODS,
    variants: [
      { id: 'simples', label: 'Simples', size: '1,40 × 0,62 m', build: (c) => desk(c, 'simples') },
      { id: 'gavetas', label: 'Com gavetas', size: '1,40 × 0,62 m', build: (c) => desk(c, 'gavetas') },
    ],
  },
  {
    id: 'estante', label: 'Estante', icon: 'shelf', colors: WOODS,
    variants: [
      { id: 'aberta', label: 'Aberta c/ livros', size: '0,90 × 1,85 m', build: (c) => shelf(c, 'aberta') },
      { id: 'portas', label: 'Com portas', size: '0,90 × 1,85 m', build: (c) => shelf(c, 'portas') },
    ],
  },
  {
    id: 'comoda', label: 'Cômoda', icon: 'dresser', colors: WOODS,
    variants: [
      { id: '3-gavetas', label: '3 gavetas', size: '0,90 m', build: (c) => dresser(c, '3-gavetas') },
      { id: '6-gavetas', label: '6 gavetas', size: '1,40 m', build: (c) => dresser(c, '6-gavetas') },
    ],
  },
  {
    id: 'criado-mudo', label: 'Criado-mudo', icon: 'nightstand', colors: WOODS,
    variants: [
      { id: '1-gaveta', label: '1 gaveta + nicho', size: '0,45 m', build: (c) => nightstand(c, '1-gaveta') },
      { id: '2-gavetas', label: '2 gavetas', size: '0,45 m', build: (c) => nightstand(c, '2-gavetas') },
    ],
  },
  {
    id: 'planta', label: 'Planta', icon: 'plant',
    colors: [
      { id: 'terracota', label: 'Vaso terracota', hex: '#b4654a', kind: 'solid' },
      { id: 'branco', label: 'Vaso branco', hex: '#f1ede4', kind: 'solid' },
      { id: 'preto', label: 'Vaso preto', hex: '#2b2d30', kind: 'solid' },
      { id: 'verde', label: 'Vaso verde', hex: '#4c6b5d', kind: 'solid' },
    ],
    variants: [
      { id: 'vaso', label: 'Em vaso', size: '≈ 0,75 m de altura', build: (c) => plant(c, 'vaso') },
      { id: 'alta', label: 'Alta (ficus)', size: '≈ 1,80 m de altura', build: (c) => plant(c, 'alta') },
    ],
  },
  {
    id: 'luminaria', label: 'Luminária de piso', icon: 'lamp',
    colors: [
      { id: 'preto', label: 'Preto', hex: '#2b2d30', kind: 'metal' },
      { id: 'dourado', label: 'Dourado', hex: '#b08a4f', kind: 'metal' },
      { id: 'cromado', label: 'Cromado', hex: '#c8ccd0', kind: 'metal' },
    ],
    variants: [
      { id: 'tripe', label: 'Tripé', size: '1,60 m', build: (c) => floorLamp(c, 'tripe') },
      { id: 'arco', label: 'Arco', size: '1,86 m', build: (c) => floorLamp(c, 'arco') },
    ],
  },
  {
    id: 'tapete', label: 'Tapete', icon: 'rug',
    colors: [
      { id: 'bege', label: 'Bege', hex: '#c9b18c', kind: 'fabric' },
      { id: 'cinza', label: 'Cinza', hex: '#8d9299', kind: 'fabric' },
      { id: 'azul', label: 'Azul', hex: '#41586e', kind: 'fabric' },
      { id: 'verde', label: 'Verde', hex: '#4c6b5d', kind: 'fabric' },
      { id: 'terracota', label: 'Terracota', hex: '#b4654a', kind: 'fabric' },
    ],
    variants: [
      { id: 'retangular', label: 'Retangular', size: '2,00 × 1,40 m', build: (c) => rug(c, 'retangular') },
      { id: 'redondo', label: 'Redondo', size: 'Ø 1,70 m', build: (c) => rug(c, 'redondo') },
    ],
  },
  {
    id: 'quadro', label: 'Quadro', icon: 'picture',
    colors: [
      { id: 'madeira-escura', label: 'Moldura madeira', hex: '#6e4a30', kind: 'wood' },
      { id: 'preto', label: 'Moldura preta', hex: '#2b2d30', kind: 'solid' },
      { id: 'dourado', label: 'Moldura dourada', hex: '#b08a4f', kind: 'metal' },
      { id: 'branco', label: 'Moldura branca', hex: '#f1ede4', kind: 'solid' },
    ],
    variants: [
      { id: 'paisagem', label: 'Paisagem', size: '1,00 × 0,72 m', wall: true, build: (c) => picture(c, 'paisagem') },
      { id: 'abstrato', label: 'Abstrato', size: '0,80 × 1,00 m', wall: true, build: (c) => picture(c, 'abstrato') },
    ],
  },
  {
    id: 'espelho', label: 'Espelho', icon: 'mirror',
    colors: [
      { id: 'dourado', label: 'Dourado', hex: '#b08a4f', kind: 'metal' },
      { id: 'preto', label: 'Preto', hex: '#2b2d30', kind: 'metal' },
      { id: 'madeira-clara', label: 'Madeira clara', hex: '#c9a273', kind: 'wood' },
    ],
    variants: [
      { id: 'retangular', label: 'Retangular', size: '0,62 × 1,25 m', wall: true, build: (c) => mirror(c, 'retangular') },
      { id: 'redondo', label: 'Redondo', size: 'Ø 0,72 m', wall: true, build: (c) => mirror(c, 'redondo') },
    ],
  },
];

export function findCategory(id) {
  return CATALOG.find((c) => c.id === id) || CATALOG[0];
}

export function buildItem(categoryId, variantId, colorId) {
  const cat = findCategory(categoryId);
  const variant = cat.variants.find((v) => v.id === variantId) || cat.variants[0];
  const color = cat.colors.find((c) => c.id === colorId) || cat.colors[0];
  const group = variant.build(color);
  group.userData.category = cat.id;
  group.userData.variant = variant.id;
  group.userData.color = color.id;
  return group;
}
