import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(str = '') {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function periodicNoise(size, freq, seed) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(freq * freq);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * freq;
    const y0 = Math.floor(gy) % freq;
    const y1 = (y0 + 1) % freq;
    const fy = gy - Math.floor(gy);
    const sy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * freq;
      const x0 = Math.floor(gx) % freq;
      const x1 = (x0 + 1) % freq;
      const fx = gx - Math.floor(gx);
      const sx = fx * fx * (3 - 2 * fx);
      const n00 = grid[y0 * freq + x0], n10 = grid[y0 * freq + x1];
      const n01 = grid[y1 * freq + x0], n11 = grid[y1 * freq + x1];
      out[y * size + x] = (n00 + (n10 - n00) * sx) + ((n01 + (n11 - n01) * sx) - (n00 + (n10 - n00) * sx)) * sy;
    }
  }
  return out;
}

function fbm(size, seed, octaves = [4, 8, 16, 32, 64]) {
  const out = new Float32Array(size * size);
  let amp = 0.5, norm = 0;
  octaves.forEach((f, i) => {
    const n = periodicNoise(size, f, seed + i * 131);
    for (let p = 0; p < out.length; p++) out[p] += n[p] * amp;
    norm += amp;
    amp *= 0.5;
  });
  for (let p = 0; p < out.length; p++) out[p] /= norm;
  return out;
}

function heightToNormal(heights, size, strength = 1.5) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size, yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size, xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function mkTex(canvas, isColor = true, repeat = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

export const STYLE_PALETTES = {
  coastal: {
    name: 'Warm Coastal',
    wall: '#f5f1e9',
    ceiling: '#f8f6f2',
    trim: '#e4dbd0',
    accent: '#bc6d49',
    sofa: '#f5efe6',
    secondary: '#7d968e',
    woodTint: '#e9d6bc',
    metal: '#c8a35e',
    frame: '#2c2925',
  },
  minimal: {
    name: 'Minimal Oak',
    wall: '#f4f3ef',
    ceiling: '#f9f8f6',
    trim: '#e5e2dc',
    accent: '#6f7f6e',
    sofa: '#ebe6de',
    secondary: '#a89f93',
    woodTint: '#dfc7a5',
    metal: '#3a3835',
    frame: '#272624',
  },
  stone: {
    name: 'Contemporary Stone',
    wall: '#eceae5',
    ceiling: '#f3f1ed',
    trim: '#d2cec6',
    accent: '#8a6852',
    sofa: '#dad5cd',
    secondary: '#526066',
    woodTint: '#9c8168',
    metal: '#b7976b',
    frame: '#1f1e1c',
  },
};

export function createHighDetailTextures() {
  const S = 512;

  // 1. Micro-troweled limewash plaster
  const pf = fbm(S, 17, [3, 6, 12, 24, 48]);
  const pFine = periodicNoise(S, 96, 43);
  const pAlb = document.createElement('canvas');
  const pRgh = document.createElement('canvas');
  pAlb.width = pAlb.height = pRgh.width = pRgh.height = S;
  const pCtx = pAlb.getContext('2d'), prCtx = pRgh.getContext('2d');
  const pImg = pCtx.createImageData(S, S), prImg = prCtx.createImageData(S, S);
  const pH = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const v = pf[i] * 0.78 + pFine[i] * 0.22;
    pH[i] = v;
    const c = 232 + (v - 0.5) * 18;
    pImg.data[i * 4] = Math.min(255, c + 1);
    pImg.data[i * 4 + 1] = Math.min(255, c);
    pImg.data[i * 4 + 2] = Math.min(255, c - 3);
    pImg.data[i * 4 + 3] = 255;
    const rr = 208 + (1 - v) * 38;
    prImg.data[i * 4] = prImg.data[i * 4 + 1] = prImg.data[i * 4 + 2] = rr;
    prImg.data[i * 4 + 3] = 255;
  }
  pCtx.putImageData(pImg, 0, 0);
  prCtx.putImageData(prImg, 0, 0);
  const plaster = {
    map: mkTex(pAlb, true),
    roughnessMap: mkTex(pRgh, false),
    normalMap: mkTex(heightToNormal(pH, S, 0.78), false),
  };

  // 2. Honed Calacatta Gold marble (countertops, island waterfall, bath vanity)
  const mf1 = fbm(S, 31, [2, 4, 8, 16, 32]);
  const mf2 = fbm(S, 73, [4, 8, 16, 32]);
  const mAlb = document.createElement('canvas');
  const mRgh = document.createElement('canvas');
  mAlb.width = mAlb.height = mRgh.width = mRgh.height = S;
  const mCtx = mAlb.getContext('2d'), mrCtx = mRgh.getContext('2d');
  const mImg = mCtx.createImageData(S, S), mrImg = mrCtx.createImageData(S, S);
  const mH = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const warp = mf1[i] * 5.2 + mf2[i] * 1.4;
      const vein1 = Math.pow(1 - Math.abs(Math.sin((x / S * 2.2 + y / S * 1.4) * Math.PI + warp)), 12);
      const vein2 = Math.pow(1 - Math.abs(Math.sin((x / S * 1.2 - y / S * 2.6) * Math.PI + warp * 0.75)), 16) * 0.55;
      const gold = Math.max(0, Math.min(1, vein1 * 0.75 + vein2));
      const base = 240 + (mf2[i] - 0.5) * 14;
      mImg.data[i * 4] = base - gold * 48;
      mImg.data[i * 4 + 1] = base - 2 - gold * 56;
      mImg.data[i * 4 + 2] = base - 6 - gold * 66;
      mImg.data[i * 4 + 3] = 255;
      mH[i] = 0.75 - gold * 0.14;
      const rr = 34 + gold * 38;
      mrImg.data[i * 4] = mrImg.data[i * 4 + 1] = mrImg.data[i * 4 + 2] = rr;
      mrImg.data[i * 4 + 3] = 255;
    }
  }
  mCtx.putImageData(mImg, 0, 0);
  mrCtx.putImageData(mrImg, 0, 0);
  const marble = {
    map: mkTex(mAlb, true),
    roughnessMap: mkTex(mRgh, false),
    normalMap: mkTex(heightToNormal(mH, S, 0.45), false),
  };

  // 3. Natural honed travertine floor tile (2x2 large format slabs with subtle grout)
  const tf = fbm(S, 29, [4, 8, 16, 32, 64]);
  const tAlb = document.createElement('canvas');
  const tRgh = document.createElement('canvas');
  tAlb.width = tAlb.height = tRgh.width = tRgh.height = S;
  const tCtx = tAlb.getContext('2d'), trCtx = tRgh.getContext('2d');
  const tImg = tCtx.createImageData(S, S), trImg = trCtx.createImageData(S, S);
  const tH = new Float32Array(S * S);
  const rT = mulberry32(71);
  const tShift = Array.from({ length: 4 }, () => (rT() - 0.5) * 12);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const half = S / 2;
      const gx = x % half, gy = y % half;
      const grout = gx < 3 || gy < 3;
      const tid = Math.floor(y / half) * 2 + Math.floor(x / half);
      const strata = Math.sin((y / S) * Math.PI * 16 + tf[i] * 5.2) * 0.5 + 0.5;
      const v = tf[i] * 0.62 + strata * 0.38;
      if (grout) {
        tH[i] = 0.08;
        tImg.data[i * 4] = 186;
        tImg.data[i * 4 + 1] = 178;
        tImg.data[i * 4 + 2] = 166;
        trImg.data[i * 4] = trImg.data[i * 4 + 1] = trImg.data[i * 4 + 2] = 230;
      } else {
        tH[i] = 0.62 + v * 0.25;
        const dt = tShift[tid];
        tImg.data[i * 4] = 224 + (v - 0.5) * 24 + dt;
        tImg.data[i * 4 + 1] = 214 + (v - 0.5) * 22 + dt * 0.9;
        tImg.data[i * 4 + 2] = 198 + (v - 0.5) * 20 + dt * 0.72;
        const rr = 66 + (1 - v) * 62;
        trImg.data[i * 4] = trImg.data[i * 4 + 1] = trImg.data[i * 4 + 2] = rr;
      }
      tImg.data[i * 4 + 3] = trImg.data[i * 4 + 3] = 255;
    }
  }
  tCtx.putImageData(tImg, 0, 0);
  trCtx.putImageData(trImg, 0, 0);
  const travertine = {
    map: mkTex(tAlb, true),
    roughnessMap: mkTex(tRgh, false),
    normalMap: mkTex(heightToNormal(tH, S, 1.3), false),
  };

  // 4. European Wide-Plank White Oak (subtle realistic knots, bevel micro-seams, satin finish)
  const wf = fbm(S, 59, [4, 8, 16, 32, 64]);
  const wAlb = document.createElement('canvas');
  const wRgh = document.createElement('canvas');
  wAlb.width = wAlb.height = wRgh.width = wRgh.height = S;
  const wCtx = wAlb.getContext('2d'), wrCtx = wRgh.getContext('2d');
  const wImg = wCtx.createImageData(S, S), wrImg = wrCtx.createImageData(S, S);
  const wH = new Float32Array(S * S);
  const rW = mulberry32(97);
  const planks = 6;
  const pHpx = S / planks;
  const shifts = Array.from({ length: planks }, () => (rW() - 0.5) * 18);
  const phase = Array.from({ length: planks }, () => rW() * 10);
  for (let y = 0; y < S; y++) {
    const pid = Math.floor(y / pHpx);
    const ly = y % pHpx;
    const edgeY = Math.min(ly, pHpx - ly);
    const seamY = edgeY < 1.8;
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const stag = (pid * 197) % S;
      const lx = (x + stag) % S;
      const edgeX = Math.min(lx, S - lx);
      const seam = seamY || edgeX < 1.5;
      const bevelAO = seam ? 0.55 : Math.min(1, 0.8 + edgeY / 10);
      const ring = Math.sin((ly / pHpx) * Math.PI * 5.2 + wf[i] * 8.5 + phase[pid] + Math.sin(x / 52) * 0.9) * 0.5 + 0.5;
      const grain = ring * 0.72 + wf[i] * 0.28;
      const s = shifts[pid];
      wH[i] = seam ? 0.08 : 0.6 + grain * 0.28;
      wImg.data[i * 4] = Math.min(255, Math.max(0, (190 + (grain - 0.5) * 32 + s) * bevelAO));
      wImg.data[i * 4 + 1] = Math.min(255, Math.max(0, (152 + (grain - 0.5) * 26 + s * 0.8) * bevelAO));
      wImg.data[i * 4 + 2] = Math.min(255, Math.max(0, (112 + (grain - 0.5) * 20 + s * 0.6) * bevelAO));
      wImg.data[i * 4 + 3] = 255;
      const rr = seam ? 225 : 108 + (1 - grain) * 52;
      wrImg.data[i * 4] = wrImg.data[i * 4 + 1] = wrImg.data[i * 4 + 2] = rr;
      wrImg.data[i * 4 + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  wrCtx.putImageData(wrImg, 0, 0);
  const oak = {
    map: mkTex(wAlb, true),
    roughnessMap: mkTex(wRgh, false),
    normalMap: mkTex(heightToNormal(wH, S, 1.35), false),
  };

  // 5. Exterior limestone pavers
  const df = fbm(S, 113, [4, 8, 16, 32]);
  const dAlb = document.createElement('canvas');
  dAlb.width = dAlb.height = S;
  const dCtx = dAlb.getContext('2d');
  const dImg = dCtx.createImageData(S, S);
  const dH = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const seam = (x % 128 < 3) || (y % 128 < 3);
      const v = df[i];
      dH[i] = seam ? 0.1 : 0.66 + v * 0.24;
      const mul = seam ? 0.72 : 1.0;
      dImg.data[i * 4] = (214 + (v - 0.5) * 26) * mul;
      dImg.data[i * 4 + 1] = (202 + (v - 0.5) * 24) * mul;
      dImg.data[i * 4 + 2] = (183 + (v - 0.5) * 22) * mul;
      dImg.data[i * 4 + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  const deck = {
    map: mkTex(dAlb, true),
    normalMap: mkTex(heightToNormal(dH, S, 1.65), false),
  };

  // 6. Tactile boucle / linen weave
  const fS = 256;
  const fAlb = document.createElement('canvas');
  fAlb.width = fAlb.height = fS;
  const fCtx = fAlb.getContext('2d');
  const fImg = fCtx.createImageData(fS, fS);
  const fH = new Float32Array(fS * fS);
  const ff = periodicNoise(fS, 64, 151);
  for (let y = 0; y < fS; y++) {
    for (let x = 0; x < fS; x++) {
      const i = y * fS + x;
      const weave = (Math.sin(x * 1.15) * 0.5 + 0.5) * 0.4 + (Math.sin(y * 1.15) * 0.5 + 0.5) * 0.4 + ff[i] * 0.2;
      fH[i] = weave;
      const c = 232 + (weave - 0.5) * 28;
      fImg.data[i * 4] = Math.min(255, c);
      fImg.data[i * 4 + 1] = Math.min(255, c - 3);
      fImg.data[i * 4 + 2] = Math.min(255, c - 8);
      fImg.data[i * 4 + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);
  const fabric = {
    map: mkTex(fAlb, true, 3),
    normalMap: mkTex(heightToNormal(fH, fS, 1.2), false, 3),
  };

  // 7. Pool mosaic tile
  const mS = 256;
  const poolC = document.createElement('canvas');
  poolC.width = poolC.height = mS;
  const pc = poolC.getContext('2d');
  const rM = mulberry32(211);
  pc.fillStyle = '#d3e9ec';
  pc.fillRect(0, 0, mS, mS);
  for (let gy = 0; gy < 16; gy++) {
    for (let gx = 0; gx < 16; gx++) {
      const sh = Math.round(rM() * 34);
      pc.fillStyle = `rgb(${44 + sh}, ${142 + sh}, ${166 + Math.round(sh * 0.7)})`;
      pc.fillRect(gx * 16 + 1, gy * 16 + 1, 14, 14);
    }
  }
  const poolMosaic = mkTex(poolC, true, 4);

  // 8. Soft radial Contact AO Shadow decal
  const aoC = document.createElement('canvas');
  aoC.width = aoC.height = 128;
  const aoCtx = aoC.getContext('2d');
  const grad = aoCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(18, 14, 10, 0.42)');
  grad.addColorStop(0.55, 'rgba(18, 14, 10, 0.22)');
  grad.addColorStop(1.0, 'rgba(18, 14, 10, 0.0)');
  aoCtx.fillStyle = grad;
  aoCtx.fillRect(0, 0, 128, 128);
  const contactAO = new THREE.CanvasTexture(aoC);

  // 9. Realistic leaf card texture (for indoor olive / fiddle-leaf trees)
  const lfC = document.createElement('canvas');
  lfC.width = lfC.height = 128;
  const lCtx = lfC.getContext('2d');
  lCtx.clearRect(0, 0, 128, 128);
  const lg = lCtx.createLinearGradient(64, 12, 64, 118);
  lg.addColorStop(0, '#5a8249');
  lg.addColorStop(0.55, '#3e6635');
  lg.addColorStop(1, '#2b4a26');
  lCtx.fillStyle = lg;
  lCtx.beginPath();
  lCtx.moveTo(64, 8);
  lCtx.bezierCurveTo(106, 26, 114, 84, 64, 120);
  lCtx.bezierCurveTo(14, 84, 22, 26, 64, 8);
  lCtx.fill();
  lCtx.strokeStyle = 'rgba(130,170,102,0.45)';
  lCtx.lineWidth = 2;
  lCtx.beginPath();
  lCtx.moveTo(64, 16);
  lCtx.lineTo(64, 114);
  lCtx.stroke();
  const leafTex = new THREE.CanvasTexture(lfC);
  leafTex.colorSpace = THREE.SRGBColorSpace;

  // 10. Original abstract gallery artwork textures
  function makeArt(bg, arch, sun, stroke, seed) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 320;
    const ctx = c.getContext('2d');
    const r = mulberry32(seed);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 320);
    // Subtle linen texture lines
    ctx.strokeStyle = 'rgba(60,50,40,0.03)';
    for (let y = 0; y < 320; y += 3) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    ctx.fillStyle = arch;
    ctx.beginPath();
    ctx.arc(128, 178, 86, Math.PI, 0);
    ctx.lineTo(214, 286); ctx.lineTo(42, 286); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sun;
    ctx.beginPath(); ctx.arc(136, 124, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    for (let k = 0; k < 5; k++) {
      const yy = 210 + k * 14;
      ctx.beginPath();
      ctx.moveTo(42, yy);
      ctx.bezierCurveTo(100, yy - 8 + r() * 14, 158, yy + 8 - r() * 14, 214, yy);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // 11. Physically weathered exterior lime-plaster (rainwater drip streaks under eaves + rising damp/moss at base, clean middle!)
  const wSize = 512;
  const wfExt = fbm(wSize, 613, [4, 8, 16, 32]);
  const streakN = periodicNoise(wSize, 20, 719);
  const patchRng = mulberry32(809);
  const exAlb = document.createElement('canvas');
  const exRgh = document.createElement('canvas');
  exAlb.width = exAlb.height = exRgh.width = exRgh.height = wSize;
  const exCtx = exAlb.getContext('2d'), exrCtx = exRgh.getContext('2d');
  const exImg = exCtx.createImageData(wSize, wSize), exrImg = exrCtx.createImageData(wSize, wSize);
  // Precompute vertical drip columns (subtle gravity-aligned rainwater streaks!)
  const dripCol = new Float32Array(wSize);
  for (let x = 0; x < wSize; x++) {
    const s1 = streakN[x] * 0.55 + wfExt[x] * 0.45;
    dripCol[x] = Math.max(0, s1 - 0.46) * 1.15;
  }
  const exH = new Float32Array(wSize * wSize);
  for (let y = 0; y < wSize; y++) {
    // v=0 at TOP (eave / parapet), v=1 at BOTTOM (ground plinth)
    const v = y / (wSize - 1);
    const eaveMask = Math.exp(-v / 0.14);
    const baseMask = Math.exp(-(1 - v) / 0.17);
    for (let x = 0; x < wSize; x++) {
      const i = y * wSize + x;
      const n = wfExt[i];
      const streak = dripCol[x] * eaveMask * (0.45 + n * 0.55);
      const damp = baseMask * (0.42 + n * 0.68);
      const moss = Math.max(0, baseMask * (n - 0.50) * 1.35);
      const tone = 229 + (n - 0.5) * 14;
      const darken = Math.min(0.32, streak * 0.16 + damp * 0.20);
      const r = tone * (1 - darken) - moss * 20;
      const g = tone * (1 - darken * 0.96) + moss * 4;
      const b = (tone - 2) * (1 - darken * 0.88) - moss * 22;
      exImg.data[i * 4] = Math.max(0, Math.min(255, r));
      exImg.data[i * 4 + 1] = Math.max(0, Math.min(255, g));
      exImg.data[i * 4 + 2] = Math.max(0, Math.min(255, b));
      exImg.data[i * 4 + 3] = 255;
      exH[i] = 0.65 + (n - 0.5) * 0.22 - damp * 0.06;
      const rr = Math.max(168, Math.min(250, 214 + (1 - n) * 24 - damp * 28));
      exrImg.data[i * 4] = exrImg.data[i * 4 + 1] = exrImg.data[i * 4 + 2] = rr;
      exrImg.data[i * 4 + 3] = 255;
    }
  }
  exCtx.putImageData(exImg, 0, 0);
  // Subtle rectangular plaster patch variations (repairs around old conduit holes!)
  for (let k = 0; k < 3; k++) {
    const px = patchRng() * (wSize - 90), py = (0.35 + patchRng() * 0.45) * wSize;
    const pw = 24 + patchRng() * 52, ph = 18 + patchRng() * 38;
    exCtx.fillStyle = `rgba(${188 + Math.round(patchRng() * 14)}, ${186 + Math.round(patchRng() * 12)}, ${184 + Math.round(patchRng() * 10)}, 0.11)`;
    exCtx.fillRect(px, py, pw, ph);
  }
  exrCtx.putImageData(exrImg, 0, 0);
  const exMap = mkTex(exAlb, true);
  exMap.wrapT = THREE.ClampToEdgeWrapping; // keep eave drip top & rising damp bottom!
  const exRMap = mkTex(exRgh, false);
  exRMap.wrapT = THREE.ClampToEdgeWrapping;
  const exNMap = mkTex(heightToNormal(exH, wSize, 0.85), false);
  exNMap.wrapT = THREE.ClampToEdgeWrapping;
  const exteriorPlaster = { map: exMap, roughnessMap: exRMap, normalMap: exNMap };

  // 12. Cool-neutral concrete (b* ≈ -15 under daylight white balance — sidewalks, plinths, neighbor roofs)
  const cf = fbm(S, 907, [4, 8, 16, 32, 64]);
  const cFine = periodicNoise(S, 128, 941);
  const cAlb = document.createElement('canvas');
  cAlb.width = cAlb.height = S;
  const cCtx = cAlb.getContext('2d');
  const cImg = cCtx.createImageData(S, S);
  const cH = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const joint = (x % 512 < 2) || (y % 512 < 2);
      const v = cf[i] * 0.76 + cFine[i] * 0.24;
      const mul = joint ? 0.90 : 1.0;
      const base = (168 + (v - 0.5) * 30) * mul;
      cImg.data[i * 4] = base - 3;
      cImg.data[i * 4 + 1] = base;
      cImg.data[i * 4 + 2] = base + 8; // cool daylight slate tint
      cImg.data[i * 4 + 3] = 255;
      cH[i] = joint ? 0.34 : 0.5 + v * 0.32;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  const concreteCool = {
    map: mkTex(cAlb, true, 2),
    normalMap: mkTex(heightToNormal(cH, S, 1.1), false, 2),
  };

  // 13. Mottled organic turf / lawn (varied grass tufts, dry straw hints, soil undertones)
  const lf = fbm(S, 1013, [4, 8, 16, 32, 64]);
  const lFine = periodicNoise(S, 128, 1049);
  const gAlb = document.createElement('canvas');
  gAlb.width = gAlb.height = S;
  const gCtx = gAlb.getContext('2d');
  const gImg = gCtx.createImageData(S, S);
  const gH = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const patch = lf[i], blade = lFine[i];
    const dry = Math.max(0, patch - 0.62) * 1.4;
    const r = 92 + patch * 28 + (blade - 0.5) * 20 + dry * 32;
    const g = 108 + patch * 32 + (blade - 0.5) * 24 + dry * 12;
    const b = 74 + patch * 16 + (blade - 0.5) * 14 - dry * 10;
    gImg.data[i * 4] = Math.max(0, Math.min(255, r));
    gImg.data[i * 4 + 1] = Math.max(0, Math.min(255, g));
    gImg.data[i * 4 + 2] = Math.max(0, Math.min(255, b));
    gImg.data[i * 4 + 3] = 255;
    gH[i] = 0.4 + blade * 0.45 + patch * 0.15;
  }
  gCtx.putImageData(gImg, 0, 0);
  const lawn = {
    map: mkTex(gAlb, true, 16),
    normalMap: mkTex(heightToNormal(gH, S, 1.4), false, 16),
  };

  // 14. Fine-aggregate asphalt road with subtle tire polish bands
  const af = fbm(256, 1213, [4, 8, 16, 32]);
  const aFine = periodicNoise(256, 96, 1237);
  const aAlb = document.createElement('canvas');
  aAlb.width = aAlb.height = 256;
  const aCtx = aAlb.getContext('2d');
  const aImg = aCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const lane = Math.sin((y / 256) * Math.PI * 2) * 6;
    for (let x = 0; x < 256; x++) {
      const i = y * 256 + x;
      const v = af[i] * 0.55 + aFine[i] * 0.45;
      const c = 42 + (v - 0.5) * 26 + lane * 0.4;
      aImg.data[i * 4] = c - 1;
      aImg.data[i * 4 + 1] = c;
      aImg.data[i * 4 + 2] = c + 4;
      aImg.data[i * 4 + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const asphalt = mkTex(aAlb, true, 14);

  // 15. Subtle ceramic kitchen backsplash tile with darkened grout
  const bkC = document.createElement('canvas');
  bkC.width = bkC.height = 256;
  const bkCtx = bkC.getContext('2d');
  const bkR = mulberry32(1301);
  bkCtx.fillStyle = '#9a968e';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let gy = 0; gy < 8; gy++) {
    const off = (gy % 2) * 32;
    for (let gx = -1; gx < 5; gx++) {
      const t = 224 + Math.round((bkR() - 0.5) * 14);
      bkCtx.fillStyle = `rgb(${t}, ${t - 2}, ${t - 6})`;
      bkCtx.fillRect(gx * 64 + off + 2, gy * 32 + 2, 60, 28);
    }
  }
  const tileBacksplash = mkTex(bkC, true, 2);

  return {
    plaster,
    exteriorPlaster,
    concreteCool,
    lawn,
    asphalt,
    tileBacksplash,
    marble,
    travertine,
    oak,
    deck,
    fabric,
    poolMosaic,
    contactAO,
    leafTex,
    artLiving: makeArt('#f0e8dc', '#c97e57', '#ebd0a2', '#2f4e56', 301),
    artBed: makeArt('#eae4da', '#729296', '#dab88d', '#3e3731', 401),
    artGallery: makeArt('#ede7da', '#314c54', '#c97e57', '#ebe1d0', 501),
  };
}
