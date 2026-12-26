// Texturas procedurais geradas em canvas (sem imagens externas).

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

// Ruído suave reutilizável (cimento, carpete, tecido).
function speckle(ctx, size, colors, count, alpha = 0.16, maxR = 2.2) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.4 + Math.random() * 0.6);
    ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
    const r = 0.6 + Math.random() * maxR;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function woodPlanks(ctx, size, base, dark, light, plankH = 64) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += plankH) {
    // Variação de tom por tábua
    ctx.globalAlpha = 0.10 + Math.random() * 0.12;
    ctx.fillStyle = Math.random() > 0.5 ? light : dark;
    ctx.fillRect(0, y, size, plankH);
    ctx.globalAlpha = 1;
    // Veios
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = Math.random() > 0.45 ? dark : light;
      ctx.globalAlpha = 0.10 + Math.random() * 0.16;
      ctx.lineWidth = 0.8 + Math.random() * 1.6;
      const gy = y + 4 + Math.random() * (plankH - 8);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (let x = 0; x <= size; x += 32) {
        ctx.lineTo(x, gy + Math.sin(x / 57 + i) * 2.4);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Junta horizontal e emenda vertical desencontrada
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, y, size, 2);
    const jointX = ((y / plankH) % 3) * (size / 3) + size / 6;
    ctx.fillRect(jointX, y, 2, plankH);
    ctx.globalAlpha = 1;
  }
}

function tiles(ctx, size, base, grout, vein) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const tile = size / 2;
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      ctx.globalAlpha = 0.05 + Math.random() * 0.07;
      ctx.fillStyle = Math.random() > 0.5 ? '#ffffff' : vein;
      ctx.fillRect(tx * tile, ty * tile, tile, tile);
      ctx.globalAlpha = 1;
      // Veios de mármore discretos
      for (let i = 0; i < 7; i++) {
        ctx.strokeStyle = vein;
        ctx.globalAlpha = 0.10 + Math.random() * 0.14;
        ctx.lineWidth = 0.7 + Math.random() * 1.4;
        ctx.beginPath();
        let x = tx * tile + Math.random() * tile;
        let y = ty * tile;
        ctx.moveTo(x, y);
        while (y < (ty + 1) * tile) {
          y += 22 + Math.random() * 30;
          x += (Math.random() - 0.5) * 46;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, size, 3);
  ctx.fillRect(0, tile - 1, size, 3);
  ctx.fillRect(0, 0, 3, size);
  ctx.fillRect(tile - 1, 0, 3, size);
}

export const FLOOR_STYLES = [
  { id: 'madeira-clara', label: 'Madeira clara' },
  { id: 'madeira-escura', label: 'Madeira escura' },
  { id: 'porcelanato', label: 'Porcelanato' },
  { id: 'cimento', label: 'Cimento queimado' },
  { id: 'carpete', label: 'Carpete' },
];

const cache = new Map();

export function floorCanvas(styleId) {
  if (cache.has(styleId)) return cache.get(styleId);
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  switch (styleId) {
    case 'madeira-escura':
      woodPlanks(ctx, size, '#6b4630', '#3f2817', '#96684a');
      break;
    case 'porcelanato':
      tiles(ctx, size, '#e8e4dc', '#b9b2a4', '#9aa0a3');
      break;
    case 'cimento':
      ctx.fillStyle = '#9a968f';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 26; i++) {
        const g = ctx.createRadialGradient(
          Math.random() * size, Math.random() * size, 4,
          Math.random() * size, Math.random() * size, 60 + Math.random() * 130,
        );
        g.addColorStop(0, Math.random() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(60,58,54,0.12)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }
      speckle(ctx, size, ['#7d7a73', '#b5b1a9', '#8b8880'], 2600, 0.20, 1.6);
      ctx.fillStyle = 'rgba(70,68,64,0.5)';
      ctx.fillRect(0, size / 2, size, 2);
      ctx.fillRect(size / 2, 0, 2, size);
      break;
    case 'carpete':
      ctx.fillStyle = '#8d8578';
      ctx.fillRect(0, 0, size, size);
      speckle(ctx, size, ['#776f61', '#a39a89', '#948b7a', '#6b6355'], 15000, 0.5, 1.5);
      break;
    case 'madeira-clara':
    default:
      woodPlanks(ctx, size, '#c9a273', '#9a744a', '#e4c491');
      break;
  }
  cache.set(styleId, canvas);
  return canvas;
}

export function floorDataUrl(styleId) {
  return floorCanvas(styleId).toDataURL('image/png');
}

// Textura de madeira para móveis (veio fino sobre a cor escolhida).
const woodCache = new Map();
export function woodCanvas(hex) {
  if (woodCache.has(hex)) return woodCache.get(hex);
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = i % 3 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 0.7 + Math.random() * 1.8;
    const y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 24) ctx.lineTo(x, y + Math.sin(x / 41 + i) * 2);
    ctx.stroke();
  }
  woodCache.set(hex, canvas);
  return canvas;
}

// Arte procedural para quadros e tela de TV.
export function artCanvas(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (kind === 'tv') {
    const sky = ctx.createLinearGradient(0, 0, 0, 384);
    sky.addColorStop(0, '#1d3557');
    sky.addColorStop(0.55, '#457b9d');
    sky.addColorStop(1, '#f4a261');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(392, 108, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14213d';
    ctx.beginPath();
    ctx.moveTo(0, 384); ctx.lineTo(120, 210); ctx.lineTo(240, 320);
    ctx.lineTo(360, 190); ctx.lineTo(512, 330); ctx.lineTo(512, 384);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 30px system-ui, sans-serif';
    ctx.fillText('Minha Casa AR', 26, 52);
  } else if (kind === 'abstrato') {
    ctx.fillStyle = '#f3ead9';
    ctx.fillRect(0, 0, 512, 384);
    const cols = ['#c96f4a', '#2f5d50', '#e0a458', '#41586e', '#a44a3f'];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(90 + i * 86, 120 + (i % 3) * 72, 58 - i * 5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#33302a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(30, 330);
    ctx.bezierCurveTo(170, 240, 330, 390, 482, 280);
    ctx.stroke();
  } else {
    // paisagem
    const sky = ctx.createLinearGradient(0, 0, 0, 384);
    sky.addColorStop(0, '#a8c6c0');
    sky.addColorStop(0.6, '#e9dcc3');
    sky.addColorStop(1, '#d9a05b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#e76f51';
    ctx.beginPath(); ctx.arc(256, 218, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f5d50';
    ctx.beginPath();
    ctx.moveTo(0, 384); ctx.lineTo(0, 300); ctx.quadraticCurveTo(170, 240, 330, 305);
    ctx.quadraticCurveTo(430, 340, 512, 310); ctx.lineTo(512, 384);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1e3a32';
    [70, 120, 415, 455].forEach((x, i) => {
      const h = 62 + i * 9;
      ctx.beginPath();
      ctx.moveTo(x, 330 - h); ctx.lineTo(x - 17, 330); ctx.lineTo(x + 17, 330);
      ctx.closePath(); ctx.fill();
    });
  }
  return canvas;
}

// Padrão de tapete.
export function rugCanvas(hex, accent = '#e8dcc8') {
  const canvas = makeCanvas(384);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 384, 384);
  speckle(ctx, 384, ['rgba(0,0,0,0.25)', 'rgba(255,255,255,0.20)'], 5000, 0.35, 1.4);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, 332, 332);
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, 280, 280);
  ctx.save();
  ctx.translate(192, 192);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-72, -72, 144, 144);
  ctx.restore();
  return canvas;
}
