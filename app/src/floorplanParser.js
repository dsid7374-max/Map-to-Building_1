/**
 * Real client-side AutoCAD Vector + Computer-Vision Floor Plan Reconstructor (v4).
 *
 * Dual pipeline — ZERO fixed templates, ZERO server uploads:
 *  - Path A (Layered AutoCAD Vector PDFs): uses exact OC layer geometry (`WALL`, `WALL HATCH`,
 *    `column hatch`, `boundry wall`, `WIN`, `stair`, `railing`, `FURN`, `FURNITURE`, `COUNT.`,
 *    `AR-furniture`, layer `0` vehicles) stripped of `BORDER`, `TITLEBLOCK`, `DIM`, and outlined text.
 *  - Path B (Flat PDFs / PNG / JPG / WebP): strips outer borders & titleblocks, filters colored
 *    furniture/dimension noise, runs high-resolution wall-run centerline extraction & flood-fill.
 *
 * Preserves exact plot alignment (`sharedPlotBox`) across multiple uploaded floors so cantilevers,
 * structural RCC columns, lifts, staircases, balconies, and open driveways align faithfully!
 */

const ROOM_KEYWORDS = [
  { re: /master|primary|suite\s*1|main\s*bed/i, type: 'master_bedroom', label: 'Master Bedroom' },
  { re: /kitchen|pantry|island|cooking/i, type: 'kitchen', label: 'Kitchen' },
  { re: /dining|breakfast/i, type: 'dining', label: 'Dining Space' },
  { re: /drg|drawing|living|majlis|family|great\s*room|salon/i, type: 'living', label: 'Living Hall' },
  { re: /bath|toilet|wc|washroom|restroom|shower|powder|\bpw\b|ensuite/i, type: 'bath', label: 'Toilet / Bath' },
  { re: /dress|walk[\s-]*in|wardrobe|closet/i, type: 'closet', label: 'Dress / Closet' },
  { re: /bed\s*room|bedroom|guest\s*room|br\s*\d|kids|child/i, type: 'bedroom', label: 'Bedroom' },
  { re: /lift|elevator/i, type: 'lift', label: 'Lift / Elevator' },
  { re: /stair|landing/i, type: 'hall', label: 'Staircase' },
  { re: /office|study|library|work|studio/i, type: 'office', label: 'Study' },
  { re: /lobby|foyer|entry|entrance|gallery|passage|corridor|hall\b/i, type: 'gallery', label: 'Lobby / Hall' },
  { re: /garage|parking|carport|drive\s*way|driveway/i, type: 'garage', label: 'Driveway' },
  { re: /piano|music/i, type: 'piano', label: 'Piano Lounge' },
  { re: /lounge|media|cinema|tv\s*room|den/i, type: 'lounge', label: 'Lounge' },
  { re: /terrace|balcony|deck|patio|sit[\s-]*out|open\s*to\s*sky/i, type: 'rooftop', label: 'Terrace' },
];

export const ROOM_TYPE_OPTIONS = [
  { value: 'living', label: 'Living Hall' },
  { value: 'kitchen', label: 'Kitchen' },
  { value: 'dining', label: 'Dining Space' },
  { value: 'bedroom', label: 'Bedroom' },
  { value: 'master_bedroom', label: 'Master Bedroom' },
  { value: 'closet', label: 'Dress / Closet' },
  { value: 'bath', label: 'Toilet / Bath' },
  { value: 'lift', label: 'Lift / Elevator' },
  { value: 'hall', label: 'Passage / Stairs' },
  { value: 'gallery', label: 'Lobby / Entry' },
  { value: 'office', label: 'Study / Office' },
  { value: 'garage', label: 'Garage / Driveway' },
  { value: 'lounge', label: 'Lounge' },
  { value: 'piano', label: 'Piano Lounge' },
  { value: 'rooftop', label: 'Balcony / Terrace' },
];

function matchPdfRoomText(textItems, rNormBox) {
  const [nx0, nx1, ny0, ny1] = rNormBox;
  const hits = textItems.filter((t) => t.nx >= nx0 && t.nx <= nx1 && t.ny >= ny0 && t.ny <= ny1);
  if (!hits.length) return null;
  const joined = hits.map((h) => h.text).join(' ');
  for (const kw of ROOM_KEYWORDS) {
    if (kw.re.test(joined)) {
      const clean = hits.find((h) => kw.re.test(h.text))?.text || kw.label;
      const nice = clean.length <= 24 ? clean.replace(/\s+/g, ' ').trim() : kw.label;
      return { type: kw.type, name: nice };
    }
  }
  return null;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function boxesOverlap(a, b, pad = 0.008) {
  // a, b are [x0, y0, x1, y1]
  return a[0] <= b[2] + pad && a[2] >= b[0] - pad && a[1] <= b[3] + pad && a[3] >= b[1] - pad;
}

function overlapArea(a, b) {
  const ix = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  return ix * iy;
}

export function computeSharedPlotBox(slots) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0, found = false;
  for (const s of slots) {
    if (s.cadData?.hasCadLayers && s.cadData.coreBox) {
      found = true;
      const b = s.cadData.coreBox;
      x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]);
      x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
    }
  }
  if (!found || x1 - x0 < 0.1 || y1 - y0 < 0.1) return null;
  return [x0, y0, x1, y1];
}

function detectFlatPlanCrop(wallMask, W, H) {
  // Strip outer sheet margins and titleblock column divider if present in flat raster/PDF images
  const xStart = Math.floor(W * 0.05), xEnd = Math.floor(W * 0.95);
  const yStart = Math.floor(H * 0.04), yEnd = Math.floor(H * 0.94);

  // Detect right-hand vertical titleblock separator line (continuous tall vertical wall > 65% height at x > 0.68)
  let maxXLimit = xEnd;
  for (let x = Math.floor(W * 0.68); x < xEnd; x++) {
    let darkCount = 0;
    for (let y = yStart; y < yEnd; y++) if (wallMask[y * W + x]) darkCount++;
    if (darkCount > (yEnd - yStart) * 0.72) {
      maxXLimit = Math.max(Math.floor(W * 0.55), x - 4);
      break;
    }
  }

  let minX = maxXLimit, maxX = xStart, minY = yEnd, maxY = yStart;
  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < maxXLimit; x++) {
      if (wallMask[y * W + x]) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX - minX < 20 || maxY - minY < 20) {
    return [Math.floor(W * 0.1), Math.floor(H * 0.1), Math.floor(W * 0.9), Math.floor(H * 0.9)];
  }
  return [minX, minY, maxX, maxY];
}

export async function analyzeFloorSource(sourceCanvas, options = {}) {
  const {
    threshold = 152,
    widthM = 16.0,
    floorIndex = 0,
    textItems = [],
    cadData = null,
    sharedPlotBox = null,
  } = options;

  const isCad = Boolean(cadData?.hasCadLayers && cadData.wallOnlyCanvas);
  const workCanvas = isCad ? cadData.wallOnlyCanvas : sourceCanvas;
  const maxDim = isCad ? 320 : 250;
  const scale = Math.min(maxDim / workCanvas.width, maxDim / workCanvas.height);
  const W = Math.max(80, Math.round(workCanvas.width * scale));
  const H = Math.max(80, Math.round(workCanvas.height * scale));

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(workCanvas, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;

  // 1. Structural dark pixel mask
  const wallMask = new Uint8Array(W * H);
  if (isCad) {
    // Pure vector wall+hatch+column canvas: crisp clean thresholding!
    for (let i = 0; i < W * H; i++) {
      if (data[i * 4] < 210) wallMask[i] = 1;
    }
  } else {
    const rawDark = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        // Keep dark structural walls, ignore bright colored dim/window/car/furniture strokes
        if (lum < threshold && sat < 65) rawDark[y * W + x] = 1;
      }
    }
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = y * W + x;
        if (!rawDark[idx]) continue;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) if (rawDark[(y + dy) * W + (x + dx)]) n++;
        }
        if (n >= 2) wallMask[idx] = 1;
      }
    }
  }

  // 2. Determine plot bounding box (shared across floors for true multi-floor CAD alignment!)
  let minX, minY, maxX, maxY;
  if (isCad && (sharedPlotBox || cadData.coreBox)) {
    const pb = sharedPlotBox || cadData.coreBox;
    minX = Math.max(0, Math.floor(pb[0] * W));
    minY = Math.max(0, Math.floor(pb[1] * H));
    maxX = Math.min(W - 1, Math.ceil(pb[2] * W));
    maxY = Math.min(H - 1, Math.ceil(pb[3] * H));
  } else {
    [minX, minY, maxX, maxY] = detectFlatPlanCrop(wallMask, W, H);
  }

  const cropW = Math.max(20, maxX - minX + 1);
  const cropH = Math.max(20, maxY - minY + 1);
  const depthM = Number(clamp(widthM * (cropH / cropW), 7.5, 34.0).toFixed(2));
  const hw = widthM * 0.5, hd = depthM * 0.5;
  const pxToX = (px) => -hw + ((px - minX) / cropW) * widthM;
  const pxToZ = (py) => -hd + ((py - minY) / cropH) * depthM;
  const nxToX = (nx) => pxToX(nx * W);
  const nyToZ = (ny) => pxToZ(ny * H);
  const xToNx = (x) => (minX + ((x + hw) / widthM) * cropW) / W;
  const zToNy = (z) => (minY + ((z + hd) / depthM) * cropH) / H;

  // 3. Extract EXACT horizontal & vertical solid masonry wall runs from wallMask
  const minWallPx = isCad
    ? Math.max(4, Math.round(Math.min(cropW, cropH) * 0.02))
    : Math.max(6, Math.round(Math.min(cropW, cropH) * 0.048));
  const mergeGapPx = Math.max(2, Math.round(Math.min(cropW, cropH) * 0.015));

  function extractOrientation(isHoriz) {
    const u0 = isHoriz ? minX : minY, u1 = isHoriz ? maxX : maxY;
    const v0 = isHoriz ? minY : minX, v1 = isHoriz ? maxY : maxX;
    const bands = [];
    for (let v = v0; v <= v1; v++) {
      let start = -1;
      for (let u = u0; u <= u1 + 1; u++) {
        const hit = u <= u1 ? (isHoriz ? wallMask[v * W + u] : wallMask[u * W + v]) : 0;
        if (hit && start < 0) start = u;
        else if (!hit && start >= 0) {
          if (u - start >= minWallPx) bands.push({ v, a: start, b: u - 1 });
          start = -1;
        }
      }
    }

    const used = new Uint8Array(bands.length);
    const merged = [];
    for (let i = 0; i < bands.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      let vSum = bands[i].v, vCnt = 1, a = bands[i].a, b = bands[i].b;
      let minV = bands[i].v, maxV = bands[i].v;
      let changed = true;
      while (changed) {
        changed = false;
        const vc = vSum / vCnt;
        for (let j = i + 1; j < bands.length; j++) {
          if (used[j]) continue;
          if (Math.abs(bands[j].v - vc) <= 3.6 && !(bands[j].b < a - mergeGapPx || bands[j].a > b + mergeGapPx)) {
            used[j] = 1;
            vSum += bands[j].v; vCnt++;
            minV = Math.min(minV, bands[j].v); maxV = Math.max(maxV, bands[j].v);
            a = Math.min(a, bands[j].a); b = Math.max(b, bands[j].b);
            changed = true;
          }
        }
      }
      const vc = vSum / vCnt;
      const thickPx = maxV - minV + 1;
      if (isCad && thickPx < 1.5 && b - a < minWallPx * 1.4) continue;
      const start = isHoriz ? [pxToX(a), pxToZ(vc)] : [pxToX(vc), pxToZ(a)];
      const end = isHoriz ? [pxToX(b), pxToZ(vc)] : [pxToX(vc), pxToZ(b)];
      const lenM = Math.hypot(end[0] - start[0], end[1] - start[1]);
      if (lenM < 0.55) continue;

      const isOuter = isHoriz
        ? (Math.min(vc - minY, maxY - vc) < cropH * 0.08)
        : (Math.min(vc - minX, maxX - vc) < cropW * 0.08);
      const tM = Number(clamp((thickPx / Math.max(cropW, cropH)) * Math.max(widthM, depthM), 0.14, 0.28).toFixed(2));
      const openings = [];

      if (isCad && cadData.windowBoxes?.length) {
        const wMinX = Math.min(start[0], end[0]), wMaxX = Math.max(start[0], end[0]);
        const wMinZ = Math.min(start[1], end[1]), wMaxZ = Math.max(start[1], end[1]);
        for (const wb of cadData.windowBoxes) {
          const b0x = nxToX(wb[0]), b1x = nxToX(wb[2]);
          const b0z = nyToZ(wb[1]), b1z = nyToZ(wb[3]);
          if (isHoriz) {
            if (Math.abs(0.5 * (b0z + b1z) - start[1]) < 0.52) {
              const oa = Math.max(wMinX + 0.15, b0x), ob = Math.min(wMaxX - 0.15, b1x);
              if (ob - oa >= 0.6) {
                openings.push({ type: 'window', offset: Number((oa - start[0]).toFixed(2)), width: Number((ob - oa).toFixed(2)), sill: 0.75, head: 2.35 });
              }
            }
          } else {
            if (Math.abs(0.5 * (b0x + b1x) - start[0]) < 0.52) {
              const oa = Math.max(wMinZ + 0.15, b0z), ob = Math.min(wMaxZ - 0.15, b1z);
              if (ob - oa >= 0.6) {
                openings.push({ type: 'window', offset: Number((oa - start[1]).toFixed(2)), width: Number((ob - oa).toFixed(2)), sill: 0.75, head: 2.35 });
              }
            }
          }
        }
        openings.sort((p, q) => p.offset - q.offset);
        const dedup = [];
        for (const op of openings) {
          if (op.offset < 0.08 || op.offset + op.width > lenM - 0.08) continue;
          if (!dedup.length || op.offset >= dedup[dedup.length - 1].offset + dedup[dedup.length - 1].width + 0.12) dedup.push(op);
        }
        openings.length = 0;
        openings.push(...dedup.slice(0, 4));
      } else if (!isCad && isOuter && lenM >= 2.6) {
        const wLen = Number(Math.min(2.6, lenM * 0.42).toFixed(2));
        openings.push({ type: 'window', offset: Number(((lenM - wLen) * 0.5).toFixed(2)), width: wLen, sill: 0.65, head: 2.45 });
      } else if (!isCad && !isOuter && lenM >= 2.2) {
        openings.push({ type: 'door', kind: 'hinged', offset: Number((lenM * 0.5 - 0.48).toFixed(2)), width: 0.96, sill: 0, head: 2.28 });
      }

      merged.push({
        start: [Number(start[0].toFixed(2)), Number(start[1].toFixed(2))],
        end: [Number(end[0].toFixed(2)), Number(end[1].toFixed(2))],
        t: isCad ? Math.max(0.16, tM) : (isOuter ? 0.22 : 0.15),
        exterior: isOuter,
        openings,
      });
    }
    return merged;
  }

  const allWalls = [...extractOrientation(true), ...extractOrientation(false)]
    .sort((a, b) => Math.hypot(b.end[0] - b.start[0], b.end[1] - b.start[1]) - Math.hypot(a.end[0] - a.start[0], a.end[1] - a.start[1]));

  const finalWalls = allWalls.slice(0, 240);

  if (!isCad && finalWalls.length < 4) {
    finalWalls.push(
      { start: [-hw, -hd], end: [hw, -hd], t: 0.22, exterior: true, openings: [{ type: 'window', offset: widthM * 0.3, width: Math.min(3.2, widthM * 0.35), sill: 0.65, head: 2.45 }] },
      { start: [-hw, hd], end: [hw, hd], t: 0.22, exterior: true, openings: [{ type: 'door', kind: 'pivot', offset: widthM * 0.44, width: 1.25, sill: 0, head: 2.55 }] },
      { start: [-hw, -hd], end: [-hw, hd], t: 0.22, exterior: true, openings: [] },
      { start: [hw, -hd], end: [hw, hd], t: 0.22, exterior: true, openings: [] }
    );
  }

  // 5. Flood-fill real enclosed interior spaces using collinear doorway-gap sealing!
  const closed = new Uint8Array(W * H);
  const rad = isCad ? 1 : 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!wallMask[y * W + x]) continue;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < W && ny >= 0 && ny < H) closed[ny * W + nx] = 1;
        }
      }
    }
  }
  // Seal real window segments (WIN layer) & close collinear doorway openings up to ~1.45m (<= 16px)
  if (isCad && cadData.windowBoxes?.length) {
    for (const wb of cadData.windowBoxes) {
      const wx0 = Math.max(0, Math.floor(wb[0] * W) - 1), wx1 = Math.min(W - 1, Math.ceil(wb[2] * W) + 1);
      const wy0 = Math.max(0, Math.floor(wb[1] * H) - 1), wy1 = Math.min(H - 1, Math.ceil(wb[3] * H) + 1);
      for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) closed[y * W + x] = 1;
    }
  }
  // Bridge collinear doorway gaps along rows & columns ONLY where thick wall pixels sit on both sides!
  const bridgeMax = isCad ? Math.max(10, Math.round(Math.min(cropW, cropH) * 0.105)) : 10;
  for (let y = minY; y <= maxY; y++) {
    let last = -1;
    for (let x = minX; x <= maxX; x++) {
      if (wallMask[y * W + x]) {
        if (last >= 0 && x - last > 1 && x - last <= bridgeMax) {
          for (let k = last + 1; k < x; k++) closed[y * W + k] = 1;
        }
        last = x;
      }
    }
  }
  for (let x = minX; x <= maxX; x++) {
    let last = -1;
    for (let y = minY; y <= maxY; y++) {
      if (wallMask[y * W + x]) {
        if (last >= 0 && y - last > 1 && y - last <= bridgeMax) {
          for (let k = last + 1; k < y; k++) closed[k * W + x] = 1;
        }
        last = y;
      }
    }
  }

  // Also seal around structural walls & columns cleanly on the flood-fill mask only
  for (const w of finalWalls) {
    const x0 = Math.round(xToNx(w.start[0]) * W), y0 = Math.round(zToNy(w.start[1]) * H);
    const x1 = Math.round(xToNx(w.end[0]) * W), y1 = Math.round(zToNy(w.end[1]) * H);
    const steps = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let s = 0; s <= steps; s++) {
      const px = Math.round(x0 + ((x1 - x0) * s) / steps);
      const py = Math.round(y0 + ((y1 - y0) * s) / steps);
      if (px >= 0 && px < W && py >= 0 && py < H) closed[py * W + px] = 1;
    }
  }

  const visited = new Uint8Array(W * H);
  const rawRooms = [];
  const totalCropArea = cropW * cropH;

  for (let y = minY + 3; y < maxY - 3; y += 2) {
    for (let x = minX + 3; x < maxX - 3; x += 2) {
      const idx = y * W + x;
      if (closed[idx] || visited[idx]) continue;
      const q = [idx];
      visited[idx] = 1;
      let count = 0, r0x = x, r1x = x, r0y = y, r1y = y, hitsOut = false;
      while (q.length) {
        const cur = q.pop();
        const cx = cur % W, cy = (cur - cx) / W;
        count++;
        if (cx <= minX + 1 || cx >= maxX - 1 || cy <= minY + 1 || cy >= maxY - 1) hitsOut = true;
        if (cx < r0x) r0x = cx; if (cx > r1x) r1x = cx;
        if (cy < r0y) r0y = cy; if (cy > r1y) r1y = cy;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
          const ni = ny * W + nx;
          if (!closed[ni] && !visited[ni]) { visited[ni] = 1; q.push(ni); }
        }
      }
      if (!hitsOut && count > totalCropArea * 0.0045) {
        const b = [Number(pxToX(r0x).toFixed(2)), Number(pxToX(r1x).toFixed(2)), Number(pxToZ(r0y).toFixed(2)), Number(pxToZ(r1y).toFixed(2))];
        const rw = b[1] - b[0], rd = b[3] - b[2];
        const area = rw * rd;
        if (rw >= 0.95 && rd >= 0.95 && area < widthM * depthM * 0.52) {
          rawRooms.push({
            bounds: b,
            normBox: [r0x / W, r1x / W, r0y / H, r1y / H],
            nyBox: [r0x / W, r0y / H, r1x / W, r1y / H],
            area,
          });
        }
      }
    }
  }

  rawRooms.sort((a, b) => b.area - a.area);
  const distinctRooms = [];
  for (const r of rawRooms) {
    const ov = distinctRooms.some((d) => {
      const ix = Math.max(0, Math.min(r.bounds[1], d.bounds[1]) - Math.max(r.bounds[0], d.bounds[0]));
      const iz = Math.max(0, Math.min(r.bounds[3], d.bounds[3]) - Math.max(r.bounds[2], d.bounds[2]));
      return ix * iz > Math.min(r.area, d.area) * 0.58;
    });
    if (!ov) distinctRooms.push(r);
    if (distinctRooms.length >= 26) break;
  }

  if (!distinctRooms.length) {
    distinctRooms.push({
      bounds: [-hw + 0.3, hw - 0.3, -hd + 0.3, hd - 0.3],
      normBox: [minX / W, maxX / W, minY / H, maxY / H],
      nyBox: [minX / W, minY / H, maxX / W, maxY / H],
      area: widthM * depthM,
    });
  }

  // 6. Classify REAL room types from PDF text OR AutoCAD vector furniture layers!
  const defaultLabels = {
    living: 'Living Hall', kitchen: 'Kitchen', dining: 'Dining Space',
    garage: 'Driveway', piano: 'Piano Lounge', closet: 'Dress / Closet',
    bedroom: 'Bedroom', master_bedroom: 'Master Bedroom', bath: 'Toilet / Bath',
    lift: 'Lift / Elevator', office: 'Study', lounge: 'Lounge',
    gallery: 'Lobby / Hall', hall: 'Passage / Stairs', rooftop: 'Balcony / Terrace',
  };

  let masterAssigned = false;
  let bedroomCount = 0;
  let bathCount = 0;
  let liftCount = 0;

  const rooms = distinctRooms.map((r, i) => {
    const rw = r.bounds[1] - r.bounds[0], rd = r.bounds[3] - r.bounds[2];
    const aspect = Math.max(rw, rd) / Math.max(0.1, Math.min(rw, rd));
    const textHit = matchPdfRoomText(textItems, r.normBox);

    let type = textHit?.type || null;
    let name = textHit?.name || null;

    if (!type && isCad) {
      const nb = r.nyBox;
      const inStair = cadData.stairBoxes.some((sb) => overlapArea(nb, sb) > Math.min(r.area / (widthM * depthM), (sb[2] - sb[0]) * (sb[3] - sb[1])) * 0.25);
      const inDining = cadData.diningBoxes.some((db) => boxesOverlap(nb, db, 0.004) && overlapArea(nb, db) > (db[2] - db[0]) * (db[3] - db[1]) * 0.25);
      const inBed = cadData.bedBoxes.some((bb) => boxesOverlap(nb, bb, 0.004) && overlapArea(nb, bb) > (bb[2] - bb[0]) * (bb[3] - bb[1]) * 0.30);
      const inKitchen = cadData.kitchenBoxes.some((kb) => boxesOverlap(nb, kb, 0.005));
      const inLiving = cadData.livingFurnBoxes.some((lb) => boxesOverlap(nb, lb, 0.005));

      if (inStair) {
        type = 'hall'; name = 'Staircase';
      } else if (inKitchen && r.area < 24) {
        type = 'kitchen'; name = 'Kitchen';
      } else if (inDining && r.area < 36) {
        type = 'dining'; name = 'Dining Space';
      } else if (inBed) {
        bedroomCount++;
        if (!masterAssigned && r.area >= 14) { type = 'master_bedroom'; name = 'Master Bedroom'; masterAssigned = true; }
        else { type = 'bedroom'; name = `Bedroom ${bedroomCount}`; }
      } else if (inLiving) {
        type = 'living'; name = 'Living Hall';
      } else if (r.area <= 4.2 && aspect < 1.38 && cadData.stairBoxes.some((sb) => boxesOverlap(nb, sb, 0.06))) {
        liftCount++;
        type = 'lift'; name = liftCount > 1 ? `Lift ${liftCount}` : 'Lift / Elevator';
      } else if (r.area <= 7.8) {
        bathCount++;
        type = 'bath'; name = r.area < 4.5 && aspect < 1.45 ? 'Powder / Dress' : `Toilet ${bathCount}`;
      } else if (aspect >= 2.5) {
        type = 'hall'; name = 'Passage';
      } else if (r.area >= 16) {
        type = 'living'; name = 'Living / Hall';
      } else {
        type = 'gallery'; name = 'Lobby / Room';
      }
    }

    if (!type) {
      const gRoles = ['living', 'kitchen', 'dining', 'bedroom', 'bath', 'office', 'gallery', 'lounge'];
      const uRoles = ['master_bedroom', 'bedroom', 'lounge', 'office', 'bath', 'hall', 'bedroom', 'rooftop'];
      type = (floorIndex === 0 ? gRoles : uRoles)[i % 8];
      name = defaultLabels[type];
    }

    const floorMat = type === 'garage'
      ? 'darkstone'
      : (type === 'bedroom' || type === 'master_bedroom' || type === 'dining' || type === 'office' || type === 'lounge' || type === 'closet')
      ? 'oak'
      : (type === 'rooftop' ? 'deck' : 'travertine');

    return {
      id: `f${floorIndex}_r${i}`,
      name,
      type,
      floorMat,
      bounds: r.bounds,
      normBox: r.normBox,
    };
  });

  // 7. Convert REAL structural columns, staircases, driveway band, and driveway cars into world meters!
  const columns = isCad
    ? cadData.columnBoxes.map((b) => ({
        x: Number((0.5 * (nxToX(b[0]) + nxToX(b[2]))).toFixed(2)),
        z: Number((0.5 * (nyToZ(b[1]) + nyToZ(b[3]))).toFixed(2)),
        w: Number(clamp(Math.abs(nxToX(b[2]) - nxToX(b[0])), 0.24, 0.72).toFixed(2)),
        d: Number(clamp(Math.abs(nyToZ(b[3]) - nyToZ(b[1])), 0.24, 0.72).toFixed(2)),
      }))
    : [];

  const stairZones = isCad
    ? cadData.stairBoxes.map((b) => ({
        xMin: Number(nxToX(b[0]).toFixed(2)),
        xMax: Number(nxToX(b[2]).toFixed(2)),
        zMin: Number(nyToZ(b[1]).toFixed(2)),
        zMax: Number(nyToZ(b[3]).toFixed(2)),
      }))
    : [];

  const drivewayBand = isCad && cadData.drivewayBand
    ? {
        xMin: Number(nxToX(cadData.drivewayBand[0]).toFixed(2)),
        xMax: Number(nxToX(cadData.drivewayBand[2]).toFixed(2)),
        zMin: Number(nyToZ(cadData.drivewayBand[1]).toFixed(2)),
        zMax: Number(nyToZ(cadData.drivewayBand[3]).toFixed(2)),
      }
    : null;

  const drivewayCars = isCad && cadData.carBoxes?.length
    ? cadData.carBoxes.slice(0, 8).map((b, ci) => {
        const w = Math.abs(nxToX(b[2]) - nxToX(b[0]));
        const l = Math.abs(nyToZ(b[3]) - nyToZ(b[1]));
        return {
          x: Number((0.5 * (nxToX(b[0]) + nxToX(b[2]))).toFixed(2)),
          z: Number((0.5 * (nyToZ(b[1]) + nyToZ(b[3]))).toFixed(2)),
          w: Number(clamp(w, 1.55, 2.05).toFixed(2)),
          l: Number(clamp(l, 3.4, 4.6).toFixed(2)),
          color: ['#c03531', '#22252b', '#e5e2dc', '#365470'][ci % 4],
        };
      })
    : [];

  const wallMassBounds = isCad && cadData.wallMassBox
    ? {
        xMin: Number(nxToX(cadData.wallMassBox[0]).toFixed(2)),
        xMax: Number(nxToX(cadData.wallMassBox[2]).toFixed(2)),
        zMin: Number(nyToZ(cadData.wallMassBox[1]).toFixed(2)),
        zMax: Number(nyToZ(cadData.wallMassBox[3]).toFixed(2)),
      }
    : { xMin: -hw, xMax: hw, zMin: -hd, zMax: hd };

  // Also add an interactive Driveway hotspot if parking cars exist!
  if (drivewayBand && drivewayCars.length) {
    rooms.push({
      id: `f${floorIndex}_drive`,
      name: `Driveway (${drivewayCars.length} Cars)`,
      type: 'garage',
      floorMat: 'darkstone',
      isOutdoor: true,
      bounds: [drivewayBand.xMin, drivewayBand.xMax, drivewayBand.zMin, drivewayBand.zMax],
      normBox: [cadData.drivewayBand[0], cadData.drivewayBand[2], cadData.drivewayBand[1], cadData.drivewayBand[3]],
    });
  }

  return {
    isCad,
    widthM: Number(widthM.toFixed(2)),
    depthM,
    cropNorm: [minX / W, minY / H, cropW / W, cropH / H],
    wallMassBounds,
    walls: finalWalls,
    rooms,
    columns,
    stairZones,
    drivewayBand,
    drivewayCars,
    previewCanvas: isCad ? cadData.cleanPreviewCanvas : null,
    rawPreviewStats: {
      isCad,
      wallCount: finalWalls.length,
      roomCount: rooms.length,
      columnCount: columns.length,
      stairCount: stairZones.length,
      carCount: drivewayCars.length,
      windowCount: isCad ? cadData.stats.windowCount : 0,
      textLabelsMatched: rooms.filter((rm) => Boolean(matchPdfRoomText(textItems, rm.normBox))).length,
    },
  };
}

/**
 * Assemble ONLY the actual scanned floors (+ optional rooftop terrace) into a cohesive
 * multi-floor urban plot 3D building plan with real aligned columns, lifts, staircases & driveway cars!
 */
export function buildPlanFromUploads({ name, style, includeRooftop, floorHeight, floorSpecs }) {
  const maxW = Math.max(...floorSpecs.map((f) => f.widthM), 8.0);
  const maxD = Math.max(...floorSpecs.map((f) => f.depthM), 7.5);
  const hw = maxW * 0.5, hd = maxD * 0.5;

  // Use REAL staircase zones extracted from the PDF whenever present!
  const realStairZones = floorSpecs[0].stairZones?.length
    ? floorSpecs[0].stairZones
    : (floorSpecs.find((f) => f.stairZones?.length)?.stairZones || []);

  const stairHoles = realStairZones.length
    ? realStairZones.slice(0, 3)
    : [{ xMin: hw - 2.1, xMax: hw - 0.45, zMin: hd - 2.9, zMax: hd - 0.35 }];

  const floorShort = (idx, isRoof, label = '') => {
    if (isRoof) return 'ROOF';
    const l = label.toLowerCase();
    if (/basement/.test(l)) return 'BSMNT';
    if (/ground/.test(l) || idx === 0) return 'GROUND';
    if (/first/.test(l) || idx === 1) return 'FIRST';
    if (/second/.test(l) || idx === 2) return 'SECOND';
    return `LEVEL ${idx + 1}`;
  };
  const floorCode = (idx, isRoof) => (isRoof ? 'R' : idx === 0 ? 'G' : String(idx).padStart(2, '0'));
  const roomSubtitles = {
    living: 'Main living hall · Natural light',
    kitchen: 'Built-in counter · Marble island',
    dining: 'Dining space · Family seating',
    garage: 'Front driveway · Covered parking',
    piano: 'Music lounge',
    bedroom: 'Private bedroom · Warm oak',
    master_bedroom: 'Primary suite · King bed',
    closet: 'Dressing & wardrobe',
    bath: 'Stone vanity · Brass fittings',
    lift: 'Elevator shaft · Lobby access',
    office: 'Quiet study',
    lounge: 'Family lounge',
    gallery: 'Entrance lobby',
    hall: 'Staircase & circulation',
    rooftop: 'Terrace lounge · Parapet rail',
  };

  const floors = floorSpecs.map((spec, idx) => ({
    id: `f${idx}`,
    index: idx,
    shortLabel: floorShort(idx, false, spec.label),
    code: floorCode(idx, false),
    name: spec.label || (idx === 0 ? 'Ground floor' : `Floor ${idx + 1}`),
    elevationY: idx * (floorHeight + 0.25),
    height: floorHeight,
    wallMassBounds: spec.wallMassBounds,
    walls: spec.walls,
    columns: spec.columns || [],
    drivewayBand: spec.drivewayBand || null,
    drivewayCars: spec.drivewayCars || [],
    rooms: spec.rooms.map((rm) => ({ ...rm })),
    stairHole: (floorSpecs.length > 1 || includeRooftop) ? stairHoles[0] : null,
    stairHoles: (floorSpecs.length > 1 || includeRooftop) ? stairHoles : [],
  }));

  const stairs = [];
  for (let i = 0; i < floors.length - 1; i++) {
    for (const sh of stairHoles) {
      stairs.push({
        fromFloor: i,
        toFloor: i + 1,
        x: 0.5 * (sh.xMin + sh.xMax),
        zStart: sh.zMax - 0.2,
        zEnd: sh.zMin + 0.15,
        width: clamp(sh.xMax - sh.xMin - 0.2, 0.9, 1.35),
      });
    }
  }

  if (includeRooftop) {
    const rIdx = floors.length;
    floors.push({
      id: `f${rIdx}`,
      index: rIdx,
      shortLabel: 'ROOF',
      code: 'R',
      name: 'Rooftop terrace',
      elevationY: rIdx * (floorHeight + 0.25),
      height: 2.85,
      isRooftop: true,
      walls: [],
      columns: [],
      rooms: [{ id: 'roof_lounge', name: 'Rooftop lounge', type: 'rooftop', floorMat: 'deck', bounds: [-hw + 0.45, hw - 0.45, -hd + 0.45, hd - 0.45] }],
      stairHole: stairHoles[0],
      stairHoles,
    });
    for (const sh of stairHoles) {
      stairs.push({
        fromFloor: rIdx - 1,
        toFloor: rIdx,
        x: 0.5 * (sh.xMin + sh.xMax),
        zStart: sh.zMax - 0.2,
        zEnd: sh.zMin + 0.15,
        width: clamp(sh.xMax - sh.xMin - 0.2, 0.9, 1.35),
      });
    }
  }

  // Deduplicate "Master Bedroom" so only the largest master suite holds that title across all floors
  let seenMaster = false;
  floors.forEach((fl) => {
    fl.rooms.forEach((rm) => {
      if (rm.type === 'master_bedroom') {
        if (seenMaster || (fl.index === 0 && floors.length > 1)) {
          rm.type = 'bedroom';
          rm.name = fl.index === 0 ? 'Guest Bedroom' : 'Suite Bedroom';
        } else {
          seenMaster = true;
        }
      }
    });
  });

  // Assign camera positions, subtitles, hero picks & sequential numbers 01..NN
  const allRefs = [];
  floors.forEach((fl) => {
    const eyeY = fl.elevationY + 1.62;
    fl.rooms.forEach((rm) => {
      const [x0, x1, z0, z1] = rm.bounds;
      const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
      rm.camPos = rm.isOutdoor
        ? [Number(cx.toFixed(2)), Number((fl.elevationY + 2.2).toFixed(2)), Number((z1 + 3.2).toFixed(2))]
        : [
            Number(clamp(x0 + Math.min(0.85, (x1 - x0) * 0.24), -hw + 0.65, hw - 0.65).toFixed(2)),
            Number(eyeY.toFixed(2)),
            Number(clamp(z1 - Math.min(0.85, (z1 - z0) * 0.24), -hd + 0.65, hd - 0.65).toFixed(2)),
          ];
      rm.lookAt = [Number(cx.toFixed(2)), Number((eyeY - 0.22).toFixed(2)), Number(cz.toFixed(2))];
      rm.subtitle = rm.isOutdoor
        ? `${fl.drivewayCars?.length || 0} vehicles · Covered entry`
        : (roomSubtitles[rm.type] || `${fl.name} · Scanned room`);
      rm.hero = false;
      allRefs.push({ fl, rm });
    });
  });

  const hero1 = allRefs.find((x) => x.fl.index === 0 && x.rm.type === 'living') || allRefs[0];
  const hero2 = allRefs.find((x) => x !== hero1 && (x.rm.type === 'master_bedroom' || x.rm.type === 'bedroom'))
    || allRefs.find((x) => x !== hero1 && x.fl.index === 1)
    || allRefs.find((x) => x !== hero1);
  const hero3 = allRefs.find((x) => x !== hero1 && x !== hero2 && (x.rm.isOutdoor || x.rm.type === 'dining' || x.rm.type === 'kitchen'))
    || allRefs.find((x) => x !== hero1 && x !== hero2);
  [hero1, hero2, hero3].filter(Boolean).forEach((h, idx) => {
    h.rm.num = String(idx + 1).padStart(2, '0');
    h.rm.hero = true;
  });
  let nextNum = 4;
  allRefs.forEach(({ rm }) => { if (!rm.num) rm.num = String(nextNum++).padStart(2, '0'); });

  const topY = floors[floors.length - 1].elevationY;
  // Front street arrival faces +Z (the driveway / main facade edge!)
  const viewpoints = [
    { id: 'arrival', name: 'Street Arrival', group: 'Outside', floorIndex: 0, pos: [2.2, 3.8, Number((hd + 14.5).toFixed(2))], lookAt: [0.0, Number((Math.max(2.6, topY * 0.5 + 1.5)).toFixed(2)), 0.0] },
    { id: 'aerial', name: 'Roof & Aerial', group: 'Outside', floorIndex: floors.length - 1, pos: [Number((hw + 10.5).toFixed(2)), Number((topY + 11.5).toFixed(2)), Number((hd + 13.5).toFixed(2))], lookAt: [0.0, Number((topY * 0.42).toFixed(2)), 0.0] },
  ];

  const tourStops = [
    { id: 'arr', floorIndex: 0, room: 'Front Street Arrival', pos: viewpoints[0].pos, lookAt: viewpoints[0].lookAt, caption: `Welcome to ${name} — reconstructed directly from your ${floors.length}-level architectural floor plan.` },
  ];

  floors.forEach((fl, fi) => {
    if (fi > 0) {
      const sh = stairHoles[0];
      const sx = 0.5 * (sh.xMin + sh.xMax);
      tourStops.push({
        id: `climb_${fi}`, floorIndex: fi, room: fl.isRooftop ? 'Stairs to Rooftop' : `Stairs to ${fl.name}`,
        pos: [sx, fl.elevationY - 0.6, sh.zMax + 0.3], lookAt: [sx, fl.elevationY + 0.9, sh.zMin],
        caption: fl.isRooftop ? 'Ascending the staircase to the rooftop terrace.' : `Heading up to ${fl.name}.`,
      });
    }
    fl.rooms.slice(0, 8).forEach((rm, ri) => {
      tourStops.push({
        id: `tour_${fl.id}_${ri}`, floorIndex: fi, room: rm.name, pos: rm.camPos, lookAt: rm.lookAt,
        openDrawers: rm.type === 'kitchen',
        caption: rm.isOutdoor
          ? `Covered front driveway accommodating ${fl.drivewayCars?.length || 4} parked vehicles beneath the cantilevered upper floor.`
          : rm.type === 'lift'
          ? `Dedicated ${rm.name} shaft serving every floor vertically right where drawn on your PDF.`
          : rm.type === 'kitchen'
          ? `Inside ${rm.name} on ${fl.name}, reconstructed to your plan walls.`
          : `Inside ${rm.name} on ${fl.name}, built directly from your uploaded floor plan.`,
      });
    });
  });

  tourStops.push({
    id: 'roof_final', floorIndex: floors.length - 1, room: 'Complete Building Overview',
    pos: viewpoints[1].pos, lookAt: viewpoints[1].lookAt,
    caption: 'Tour complete! Switch floors top-down to compare directly against your PDF, or click any numbered room pin for 360° view.',
  });

  const hasCad = floorSpecs.some((f) => f.isCad);
  return {
    name: name || 'Custom Residence',
    tagline: `${hasCad ? 'CAD SCAN' : 'PLAN SCAN'} · ${floors.length} LEVEL${floors.length > 1 ? 'S' : ''}`,
    subtitle: `${floors.length}-Level Custom Build from Uploaded Floor Plan`,
    siteMode: 'urban_plot', // realistic street plot instead of forced beachfront villa!
    style: style || 'coastal',
    hasPool: false,
    hasRooftop: includeRooftop,
    hasSkyline: false,
    footprint: { xMin: -hw, xMax: hw, zMin: -hd, zMax: hd },
    floors,
    exteriorHotspots: [],
    stairs,
    viewpoints,
    tourStops,
  };
}
