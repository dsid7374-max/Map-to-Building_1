import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';

// Register main-thread worker so pdf.js runs 100% locally with ZERO external CDN/worker fetch
// (works inside vite-plugin-singlefile, GitHub Pages, mobile WebViews, and strict CSP).
globalThis.pdfjsWorker = pdfjsWorker;

const OPS = pdfjsLib.OPS;

export function isPdfFile(file) {
  if (!file) return false;
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
}

export function inferFloorLabel(text = '', fileName = '', fallbackIdx = 0) {
  const src = `${fileName} ${text}`.toLowerCase();
  if (/basement|cellar|lower[\s_-]*level/.test(src)) return { label: 'Basement', rank: -1 };
  if (/ground[\s_-]*floor|ground[\s_-]*plan|\bgf\b|level[\s_-]*0|main[\s_-]*floor/.test(src)) return { label: 'Ground floor', rank: 0 };
  if (/first[\s_-]*floor|1st[\s_-]*floor|\bff\b|upper[\s_-]*floor|level[\s_-]*1/.test(src)) return { label: 'First floor', rank: 1 };
  if (/second[\s_-]*floor|2nd[\s_-]*floor|\bsf\b|level[\s_-]*2/.test(src)) return { label: 'Second floor', rank: 2 };
  if (/third[\s_-]*floor|3rd[\s_-]*floor|level[\s_-]*3/.test(src)) return { label: 'Third floor', rank: 3 };
  if (/rooftop|roof[\s_-]*plan|terrace[\s_-]*plan|penthouse/.test(src)) return { label: 'Rooftop terrace', rank: 9 };
  return {
    label: fallbackIdx === 0 ? 'Ground floor' : `Floor ${fallbackIdx + 1}`,
    rank: fallbackIdx,
  };
}

function mulMat(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMat(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function classifyLayer(layerName = '') {
  const n = layerName.toLowerCase().trim();
  if (/border|titleblock|title[\s_-]*block|sheet|frame|logo|stamp/.test(n)) return 'ignore';
  if (/^(text|text2|taxt|txt|annot|note|label|tag)/.test(n) || /\b(dim|dimension|pipe|plumb|elec|beam|grid|count\.)\b/.test(n)) {
    if (/count\./.test(n)) return 'counter';
    return 'ignore';
  }
  if (/wall[\s_-]*hatch|brick[\s_-]*hatch|masonry[\s_-]*hatch/.test(n)) return 'wallHatch';
  if (/col(umn)?|rcc|pillar/.test(n)) return 'column';
  if (/boundr?y|plot|compound|site[\s_-]*line/.test(n)) return 'boundary';
  if (/wall|masonry|brick|partition/.test(n)) return 'wall';
  if (/win|glaz|glass|door|opening/.test(n)) return 'window';
  if (/stair|step/.test(n)) return 'stair';
  if (/rail|balcon|parapet/.test(n)) return 'railing';
  if (/dotted|dashed|ots|sky|void|shaft/.test(n)) return 'dotted';
  if (/furn|ar-furn|fixture|sanit|bed|sofa/.test(n)) return 'furniture';
  if (n === '0') return 'layer0';
  return 'other';
}

function extractPathSegs(coords, ctm, pageW, pageH) {
  const segs = [];
  if (!coords || !coords.length) return segs;
  let cx = 0, cy = 0, sx = 0, sy = 0;
  let i = 0;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const track = (px, py) => {
    const nx = px / pageW, ny = py / pageH;
    if (nx < x0) x0 = nx; if (nx > x1) x1 = nx;
    if (ny < y0) y0 = ny; if (ny > y1) y1 = ny;
    return [nx, ny];
  };
  while (i < coords.length) {
    const op = coords[i++];
    if (op === 0 && i + 1 < coords.length) {
      const [px, py] = applyMat(ctm, coords[i++], coords[i++]);
      [cx, cy] = track(px, py);
      sx = cx; sy = cy;
    } else if (op === 1 && i + 1 < coords.length) {
      const [px, py] = applyMat(ctm, coords[i++], coords[i++]);
      const [nx, ny] = track(px, py);
      segs.push([cx, cy, nx, ny]);
      cx = nx; cy = ny;
    } else if (op === 2 && i + 5 < coords.length) {
      i += 4;
      const [px, py] = applyMat(ctm, coords[i++], coords[i++]);
      const [nx, ny] = track(px, py);
      segs.push([cx, cy, nx, ny]);
      cx = nx; cy = ny;
    } else if (op === 3 && i + 3 < coords.length) {
      i += 2;
      const [px, py] = applyMat(ctm, coords[i++], coords[i++]);
      const [nx, ny] = track(px, py);
      segs.push([cx, cy, nx, ny]);
      cx = nx; cy = ny;
    } else if (op === 4) {
      if (Math.hypot(cx - sx, cy - sy) > 1e-4) segs.push([cx, cy, sx, sy]);
      cx = sx; cy = sy;
    } else {
      break;
    }
  }
  return { segs, box: x0 < 1e8 ? [x0, y0, x1, y1] : null };
}

function unionBoxes(boxes) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0, valid = false;
  for (const b of boxes) {
    if (!b) continue;
    valid = true;
    if (b[0] < x0) x0 = b[0];
    if (b[1] < y0) y0 = b[1];
    if (b[2] > x1) x1 = b[2];
    if (b[3] > y1) y1 = b[3];
  }
  return valid ? [x0, y0, x1, y1] : null;
}

function inBox(b, clip, pad = 0.015) {
  if (!b || !clip) return false;
  const cx = 0.5 * (b[0] + b[2]), cy = 0.5 * (b[1] + b[3]);
  return cx >= clip[0] - pad && cx <= clip[2] + pad && cy >= clip[1] - pad && cy <= clip[3] + pad;
}

function clusterBoxes(boxes, gap = 0.012, minW = 0.004, minH = 0.004) {
  const arr = boxes.filter((b) => b && (b[2] - b[0] >= minW || b[3] - b[1] >= minH)).map((b) => b.slice());
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i], b = arr[j];
        if (b[0] <= a[2] + gap && b[2] >= a[0] - gap && b[1] <= a[3] + gap && b[3] >= a[1] - gap) {
          a[0] = Math.min(a[0], b[0]); a[1] = Math.min(a[1], b[1]);
          a[2] = Math.max(a[2], b[2]); a[3] = Math.max(a[3], b[3]);
          arr.splice(j, 1);
          merged = true;
          j--;
        }
      }
    }
  }
  return arr;
}

async function extractCadVectorData(doc, page, vp1) {
  let oc = null;
  try { oc = await doc.getOptionalContentConfig(); } catch { oc = null; }
  let ops = null;
  try { ops = await page.getOperatorList(); } catch { return { hasCadLayers: false }; }

  const pageW = vp1.width, pageH = vp1.height;
  const stack = [];
  let ctm = vp1.transform.slice();
  let curStroke = '#000000';
  let curFill = '#000000';
  const colorStack = [];
  const layerStack = ['_root'];
  const layerNames = new Set();

  const buckets = {
    wall: [], wallHatch: [], column: [], boundary: [],
    window: [], stair: [], railing: [], dotted: [],
    furniture: [], counter: [], layer0: [],
  };

  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i];
    const args = ops.argsArray[i];
    if (fn === OPS.save) {
      stack.push(ctm.slice());
      colorStack.push([curStroke, curFill]);
    } else if (fn === OPS.restore) {
      ctm = stack.pop() || vp1.transform.slice();
      const prev = colorStack.pop();
      if (prev) [curStroke, curFill] = prev;
    } else if (fn === OPS.transform) {
      ctm = mulMat(ctm, args);
    } else if (fn === OPS.setStrokeRGBColor) {
      curStroke = String(args?.[0] || '#000000').toLowerCase();
    } else if (fn === OPS.setFillRGBColor) {
      curFill = String(args?.[0] || '#000000').toLowerCase();
    } else if (fn === OPS.beginMarkedContentProps) {
      const id = args?.[1]?.id;
      const nm = oc?.getGroup?.(id)?.name || '';
      if (nm) layerNames.add(nm);
      layerStack.push(nm);
    } else if (fn === OPS.endMarkedContent) {
      if (layerStack.length > 1) layerStack.pop();
    } else if (fn === OPS.constructPath) {
      const lay = layerStack[layerStack.length - 1] || '';
      const cls = classifyLayer(lay);
      if (cls === 'ignore' || cls === 'other') continue;
      const drawOp = args?.[0];
      const coords = args?.[1]?.[0];
      if (!coords || !coords.length) continue;
      const { segs, box } = extractPathSegs(coords, ctm, pageW, pageH);
      if (!box) continue;
      buckets[cls].push({ segs, box, drawOp, stroke: curStroke, fill: curFill, layer: lay });
    }
  }

  const hasWallLayer = buckets.wall.length + buckets.wallHatch.length >= 25;
  if (!hasWallLayer || layerNames.size < 3) {
    console.warn('CAD_SKIP_WALLS', { walls: buckets.wall.length, hatch: buckets.wallHatch.length, layers: layerNames.size, names: [...layerNames] });
    return { hasCadLayers: false, layerNames: [...layerNames] };
  }

  // Compute strict building plot coreBox from structural layers ONLY (automatically excludes BORDER, TITLEBLOCK, North arrow!)
  const structuralBoxes = [
    ...buckets.wallHatch.map((p) => p.box),
    ...buckets.column.map((p) => p.box),
    ...buckets.boundary.map((p) => p.box),
    ...buckets.stair.map((p) => p.box),
  ];
  const coreBox = unionBoxes(structuralBoxes);
  if (!coreBox || coreBox[2] - coreBox[0] < 0.1 || coreBox[3] - coreBox[1] < 0.1) {
    console.warn('CAD_SKIP_COREBOX', coreBox);
    return { hasCadLayers: false, layerNames: [...layerNames] };
  }

  // Clip WALL, WIN, stair, railing, furniture, layer0 strictly to the plot coreBox (drops North arrow / border noise!)
  const clip = [coreBox[0] - 0.012, coreBox[1] - 0.012, coreBox[2] + 0.012, coreBox[3] + 0.012];
  const wallClipped = buckets.wall.filter((p) => inBox(p.box, clip, 0.008));
  const hatchClipped = buckets.wallHatch.filter((p) => inBox(p.box, clip, 0.008));
  const boundaryClipped = buckets.boundary.filter((p) => inBox(p.box, clip, 0.01));
  const winClipped = buckets.window.filter((p) => inBox(p.box, clip, 0.01));
  const stairClipped = buckets.stair.filter((p) => inBox(p.box, clip, 0.01));
  const railClipped = buckets.railing.filter((p) => inBox(p.box, clip, 0.01));
  const furnClipped = buckets.furniture.filter((p) => inBox(p.box, clip, 0.01));
  const counterClipped = buckets.counter.filter((p) => inBox(p.box, clip, 0.01));
  const l0Clipped = buckets.layer0.filter((p) => inBox(p.box, clip, 0.01));

  // Cluster red RCC structural columns
  const columnBoxes = clusterBoxes(
    buckets.column.filter((p) => inBox(p.box, clip, 0.008)).map((p) => p.box),
    0.004,
    0.005,
    0.005
  ).filter((b) => (b[2] - b[0]) < 0.09 && (b[3] - b[1]) < 0.09);

  // Cluster stairs (keep significant flights >= 3% width/height)
  const stairBoxes = clusterBoxes(
    stairClipped.map((p) => p.box),
    0.012,
    0.006,
    0.006
  ).filter((b) => (b[2] - b[0]) > 0.035 && (b[3] - b[1]) > 0.055);

  // Cluster red driveway vehicles on layer 0 (typical car strokes are red '#ff0000' outside WALL HATCH footprint)
  const wallMassBox = unionBoxes(hatchClipped.map((p) => p.box)) || coreBox;
  const redCarRaw = l0Clipped.filter((p) => p.stroke === '#ff0000' || p.stroke === '#dd0000');
  const carBoxes = clusterBoxes(redCarRaw.map((p) => p.box), 0.012, 0.003, 0.003)
    .filter((b) => (b[2] - b[0]) > 0.045 && (b[3] - b[1]) > 0.075 && (b[2] - b[0]) < 0.22);

  // Cluster purple/orange/gold furniture cues for room type classification
  const diningBoxes = clusterBoxes(
    furnClipped.filter((p) => p.stroke === '#bf7fff' || p.layer.toUpperCase() === 'FURNITURE').map((p) => p.box),
    0.015, 0.01, 0.01
  ).filter((b) => (b[2] - b[0]) > 0.03 && (b[3] - b[1]) > 0.03);

  const bedBoxes = clusterBoxes(
    furnClipped.filter((p) => p.layer.toUpperCase() === 'FURN').map((p) => p.box),
    0.014, 0.008, 0.008
  ).filter((b) => (b[2] - b[0]) > 0.04 && (b[3] - b[1]) > 0.04);

  const kitchenBoxes = clusterBoxes(
    counterClipped.map((p) => p.box),
    0.015, 0.01, 0.01
  );

  const livingFurnBoxes = clusterBoxes(
    furnClipped.filter((p) => p.layer.toLowerCase().includes('ar-furn')).map((p) => p.box),
    0.018, 0.01, 0.01
  ).filter((b) => (b[2] - b[0]) > 0.025 && (b[3] - b[1]) > 0.025);

  // Detect driveway/open apron below/above wallHatch inside coreBox
  const drivewayBand = (coreBox[3] - wallMassBox[3]) > 0.09
    ? [coreBox[0], wallMassBox[3], coreBox[2], coreBox[3]]
    : null;

  // Extract TRUE angled / diagonal walls (non-horizontal, non-vertical) from WALL + boundry wall
  const angledWallSegs = [];
  for (const p of [...wallClipped, ...boundaryClipped]) {
    for (const s of p.segs) {
      const dx = Math.abs(s[2] - s[0]), dy = Math.abs(s[3] - s[1]);
      const len = Math.hypot(dx, dy);
      if (len >= 0.025 && dx > 0.002 && dy > 0.002) {
        angledWallSegs.push(s);
      }
    }
  }

  // Extract TRUE skewed/trapezoidal 4-corner outer polygon via extremal quadrant points (handles ANY non-square angle!)
  const quadPolygon = (pathLists, extraBoxes = []) => {
    const pts = [];
    for (const list of pathLists) {
      for (const p of list) {
        for (const s of p.segs) {
          pts.push([s[0], s[1]], [s[2], s[3]]);
        }
      }
    }
    for (const b of extraBoxes) {
      pts.push([b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]);
    }
    if (pts.length < 4) return null;
    // Use normalized extremal corners (x+y min/max, x-y max/min) to stay exact on skewed parallelograms & trapezoids
    let nw = pts[0], ne = pts[0], se = pts[0], sw = pts[0];
    for (const q of pts) {
      if (q[0] + q[1] < nw[0] + nw[1]) nw = q;
      if (q[0] - q[1] > ne[0] - ne[1]) ne = q;
      if (q[0] + q[1] > se[0] + se[1]) se = q;
      if (q[1] - q[0] > sw[1] - sw[0]) sw = q;
    }
    return [nw, ne, se, sw];
  };

  const plotPolygon = quadPolygon([boundaryClipped, wallClipped, hatchClipped], columnBoxes);
  const wallMassPolygon = quadPolygon([hatchClipped, wallClipped], columnBoxes);

  // Render PURE structural blueprint canvas (walls + brick hatch + RCC columns, ZERO borders/titleblock/cars/text!)
  const bw = 960;
  const bh = Math.round(bw * (pageH / pageW));
  const wallOnlyCanvas = document.createElement('canvas');
  wallOnlyCanvas.width = bw;
  wallOnlyCanvas.height = bh;
  const wctx = wallOnlyCanvas.getContext('2d', { willReadFrequently: true });
  wctx.fillStyle = '#ffffff';
  wctx.fillRect(0, 0, bw, bh);

  const drawSegList = (list, color, widthPx) => {
    wctx.strokeStyle = color;
    wctx.lineWidth = widthPx;
    wctx.lineCap = 'square';
    wctx.beginPath();
    for (const p of list) {
      for (const s of p.segs) {
        wctx.moveTo(s[0] * bw, s[1] * bh);
        wctx.lineTo(s[2] * bw, s[3] * bh);
      }
    }
    wctx.stroke();
  };

  // Solidify masonry hatch first, then crisp outer wall borders, then solid RCC columns!
  drawSegList(hatchClipped, '#111111', 2.6);
  drawSegList(wallClipped, '#000000', 3.0);
  wctx.fillStyle = '#000000';
  for (const cb of columnBoxes) {
    wctx.fillRect(cb[0] * bw, cb[1] * bh, Math.max(3, (cb[2] - cb[0]) * bw), Math.max(3, (cb[3] - cb[1]) * bh));
  }

  // Build crisp clean visual preview canvas (walls black, columns terracotta, windows cyan, stairs teal, cars muted crimson)
  const cleanPreviewCanvas = document.createElement('canvas');
  cleanPreviewCanvas.width = bw;
  cleanPreviewCanvas.height = bh;
  const pctx = cleanPreviewCanvas.getContext('2d');
  pctx.fillStyle = '#faf7f2';
  pctx.fillRect(0, 0, bw, bh);
  const strokeOverlay = (list, color, lw) => {
    pctx.strokeStyle = color; pctx.lineWidth = lw; pctx.beginPath();
    for (const p of list) for (const s of p.segs) { pctx.moveTo(s[0] * bw, s[1] * bh); pctx.lineTo(s[2] * bw, s[3] * bh); }
    pctx.stroke();
  };
  strokeOverlay(boundaryClipped, '#c8b496', 1.6);
  strokeOverlay(hatchClipped, '#8f8579', 1.1);
  strokeOverlay(wallClipped, '#1a1612', 2.0);
  strokeOverlay(winClipped, '#2ea4bd', 2.0);
  strokeOverlay(stairClipped, '#1e88a8', 1.6);
  strokeOverlay(railClipped, '#d06a4a', 1.3);
  strokeOverlay(furnClipped, '#c28548', 1.1);
  strokeOverlay(redCarRaw, '#b84242', 1.2);
  pctx.fillStyle = '#c84b2a';
  for (const cb of columnBoxes) {
    pctx.fillRect(cb[0] * bw, cb[1] * bh, Math.max(3, (cb[2] - cb[0]) * bw), Math.max(3, (cb[3] - cb[1]) * bh));
  }

  return {
    hasCadLayers: true,
    layerNames: [...layerNames].sort(),
    coreBox,
    wallMassBox,
    plotPolygon,
    wallMassPolygon,
    angledWallSegs,
    drivewayBand,
    wallOnlyCanvas,
    cleanPreviewCanvas,
    wallPaths: wallClipped,
    hatchPaths: hatchClipped,
    boundaryPaths: boundaryClipped,
    windowBoxes: clusterBoxes(winClipped.map((p) => p.box), 0.005, 0.004, 0.004),
    columnBoxes,
    stairBoxes,
    railingBoxes: clusterBoxes(railClipped.map((p) => p.box), 0.006, 0.005, 0.005),
    carBoxes,
    diningBoxes,
    bedBoxes,
    kitchenBoxes,
    livingFurnBoxes,
    stats: {
      hatchCount: hatchClipped.length,
      wallCount: wallClipped.length,
      columnCount: columnBoxes.length,
      windowCount: winClipped.length,
      stairCount: stairBoxes.length,
      carCount: carBoxes.length,
      angledCount: angledWallSegs.length,
    },
  };
}

function detectPoolInPdf(textItems, canvas, coreBox = null) {
  if (textItems.some((t) => /\b(swimming\s*pool|lap\s*pool|plunge\s*pool|pool\b|jacuzzi)\b/i.test(t.text))) {
    return true;
  }
  // Check for a large SOLID filled aqua/blue pool area inside the plot (never thin window strokes or cyan border lines)
  try {
    const W = Math.min(200, canvas.width), H = Math.min(280, canvas.height);
    const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    const [cx0, cy0, cx1, cy1] = coreBox || [0.1, 0.1, 0.9, 0.9];
    const x0 = Math.floor(cx0 * W), x1 = Math.ceil(cx1 * W);
    const y0 = Math.floor(cy0 * H), y1 = Math.ceil(cy1 * H);
    let aquaSolid = 0, total = 0;
    for (let y = y0 + 2; y < y1 - 2; y++) {
      for (let x = x0 + 2; x < x1 - 2; x++) {
        total++;
        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (b > r + 42 && g > r + 24 && b > 140) {
          // Verify dense interior (surrounded by aqua pixels, not thin CAD stroke)
          const iR = (y * W + x + 1) * 4, iD = ((y + 1) * W + x) * 4;
          if (d[iR + 2] > d[iR] + 40 && d[iD + 2] > d[iD] + 40) aquaSolid++;
        }
      }
    }
    return total > 0 && aquaSolid / total > 0.03;
  } catch {
    return false;
  }
}

/**
 * Render one or all pages of a PDF ArrayBuffer to HTMLCanvasElements + extract
 * embedded text items AND AutoCAD Optional-Content vector layers when present.
 */
export async function scanPdfDocument(arrayBuffer, options = {}) {
  const { maxPages = 5, targetWidth = 1100, onProgress = null, singlePageOnly = false, fileName = '' } = options;
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
  });
  const pdf = await loadingTask.promise;
  const count = singlePageOnly ? 1 : Math.min(pdf.numPages, maxPages);
  const pages = [];

  for (let p = 1; p <= count; p++) {
    if (onProgress) onProgress(p, count, `Scanning PDF page ${p} of ${count}…`);
    const page = await pdf.getPage(p);
    const vp1 = page.getViewport({ scale: 1.0 });
    const scale = Math.min(3.0, Math.max(1.2, targetWidth / Math.max(1, vp1.width)));
    const vp = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Extract REAL AutoCAD vector layers if present BEFORE page.render consumes operator cache!
    let cadData = null;
    try {
      cadData = await extractCadVectorData(pdf, page, vp1);
    } catch (err) {
      console.error('CAD vector extraction failed:', err);
      cadData = { hasCadLayers: false };
    }

    await page.render({ canvasContext: ctx, viewport: vp, background: '#ffffff' }).promise;

    let textItems = [];
    try {
      const tc = await page.getTextContent();
      textItems = tc.items
        .filter((it) => it && typeof it.str === 'string' && it.str.trim().length >= 2)
        .map((it) => {
          const tx = pdfjsLib.Util.transform(vp.transform, it.transform);
          return { text: it.str.trim(), nx: tx[4] / canvas.width, ny: tx[5] / canvas.height };
        })
        .filter((it) => it.nx >= 0 && it.nx <= 1 && it.ny >= 0 && it.ny <= 1);
    } catch {
      textItems = [];
    }

    const hasPool = detectPoolInPdf(textItems, canvas, cadData?.coreBox);
    if (cadData) cadData.hasPool = hasPool;

    const fullText = textItems.map((t) => t.text).join(' ');
    const guess = inferFloorLabel(fullText, fileName, p - 1);

    pages.push({
      pageNumber: p,
      totalPages: pdf.numPages,
      canvas,
      width: canvas.width,
      height: canvas.height,
      textItems,
      cadData,
      hasPool,
      suggestedLabel: guess.label,
      sortRank: guess.rank,
    });
  }

  return pages;
}

/** Draw an uploaded image file onto a clean white-backed canvas for CV scanning. */
export function loadImageToCanvas(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode image'));
      img.onload = () => {
        const maxW = 1100;
        const scale = Math.min(1.0, maxW / Math.max(1, img.naturalWidth));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(100, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(100, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const guess = inferFloorLabel('', file.name || '', 0);
        resolve({
          canvas,
          width: canvas.width,
          height: canvas.height,
          textItems: [],
          cadData: { hasCadLayers: false },
          suggestedLabel: guess.label,
          sortRank: guess.rank,
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
