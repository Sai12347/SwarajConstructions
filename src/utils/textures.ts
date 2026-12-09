import * as THREE from 'three';
import { MaterialType } from '../types/blueprint';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const cache = new Map<MaterialType, PBRTextureSet>();

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function finalizeBump(canvas: HTMLCanvasElement, repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function addNoise(ctx: CanvasRenderingContext2D, size: number, amount: number, alpha = 0.08) {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

export function getMaterialTextures(material: MaterialType): PBRTextureSet {
  const existing = cache.get(material);
  if (existing) return existing;

  const size = 256;
  const [cColor, ctx] = createCanvas(size);
  const [cBump, bctx] = createCanvas(size);

  if (material === 'concrete') {
    ctx.fillStyle = '#c5ccd4';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Architectural formwork panel seams
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
    ctx.lineWidth = 2;
    bctx.strokeStyle = '#404040';
    bctx.lineWidth = 2;
    for (let y = 0; y < size; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(size, y);
      bctx.stroke();
    }
    for (let x = 0; x < size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    // Formwork tie-rod holes
    ctx.fillStyle = 'rgba(51, 65, 85, 0.45)';
    bctx.fillStyle = '#202020';
    for (let y = 32; y < size; y += 64) {
      for (let x = 32; x < size; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
        bctx.beginPath();
        bctx.arc(x, y, 3, 0, Math.PI * 2);
        bctx.fill();
      }
    }
    addNoise(ctx, size, 3500, 0.06);
    addNoise(bctx, size, 3500, 0.12);
  } else if (material === 'brick') {
    // Mortar background
    ctx.fillStyle = '#b8b2a6';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    const brickPalette = ['#9a3412', '#b45309', '#9f3a1c', '#8c3217', '#a8431e'];

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw / 2);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + offset + 3;
        const by = r * rh + 3;
        ctx.fillStyle = brickPalette[(r * 7 + c * 3 + 10) % brickPalette.length];
        ctx.fillRect(bx, by, cw - 6, rh - 6);
        bctx.fillStyle = '#d8d8d8';
        bctx.fillRect(bx, by, cw - 6, rh - 6);
      }
    }
    addNoise(ctx, size, 2600, 0.07);
    addNoise(bctx, size, 1800, 0.08);
  } else if (material === 'timber') {
    ctx.fillStyle = '#9a6332';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, size, size);

    // Wood planks & grain lines
    const planks = 6;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      ctx.fillStyle = p % 2 === 0 ? 'rgba(120, 72, 32, 0.25)' : 'rgba(168, 110, 56, 0.2)';
      ctx.fillRect(0, p * ph, size, ph - 2);
      ctx.fillStyle = 'rgba(56, 32, 12, 0.5)';
      ctx.fillRect(0, p * ph + ph - 2, size, 2);
      bctx.fillStyle = '#303030';
      bctx.fillRect(0, p * ph + ph - 2, size, 2);
    }
    ctx.strokeStyle = 'rgba(68, 36, 12, 0.14)';
    for (let i = 0; i < 65; i++) {
      const y = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + (Math.random() - 0.5) * 6, size * 0.7, y + (Math.random() - 0.5) * 6, size, y);
      ctx.stroke();
    }
  } else if (material === 'steel') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.5, '#7c8ea3');
    grad.addColorStop(1, '#526071');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Brushed steel horizontal grain + panel rivets
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < size; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.strokeRect(2, 2, size - 4, size - 4);
    bctx.strokeStyle = '#303030';
    bctx.strokeRect(2, 2, size - 4, size - 4);
  } else if (material === 'stone') {
    ctx.fillStyle = '#9c968d';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, size, size);

    const blocks = [
      [0, 0, 128, 64],
      [128, 0, 128, 64],
      [0, 64, 84, 64],
      [84, 64, 172, 64],
      [0, 128, 150, 64],
      [150, 128, 106, 64],
      [0, 192, 110, 64],
      [110, 192, 146, 64],
    ];
    const tones = ['#a8a29e', '#9c958e', '#b5afa6', '#8f8880'];
    blocks.forEach(([x, y, w, h], idx) => {
      ctx.fillStyle = tones[idx % tones.length];
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      bctx.fillStyle = '#cfcfcf';
      bctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    });
    addNoise(ctx, size, 3200, 0.08);
    addNoise(bctx, size, 2400, 0.14);
  } else if (material === 'copper') {
    // Standing-seam architectural metal roofing
    ctx.fillStyle = '#1f7a73';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, size, size);

    for (let x = 0; x < size; x += 32) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, 0, 4, size);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 4, 0, 3, size);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(x, 0, 5, size);
    }
    addNoise(ctx, size, 1200, 0.05);
  } else if (material === 'asphalt') {
    ctx.fillStyle = '#2d3540';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, size, size);
    addNoise(ctx, size, 5500, 0.14);
    addNoise(bctx, size, 5000, 0.25);
  } else {
    // Glass mullion grid
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, size, size);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  }

  const repeat = material === 'brick' || material === 'stone' ? 3 : 2;
  const set: PBRTextureSet = {
    map: finalizeTexture(cColor, repeat, repeat),
    bumpMap: finalizeBump(cBump, repeat, repeat),
  };
  cache.set(material, set);
  return set;
}
