import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';

// Register main-thread worker so pdf.js runs 100% locally with ZERO external CDN/worker fetch
// (works inside vite-plugin-singlefile, GitHub Pages, mobile WebViews, and strict CSP).
globalThis.pdfjsWorker = pdfjsWorker;

export function isPdfFile(file) {
  if (!file) return false;
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
}

/**
 * Render one or all pages of a PDF ArrayBuffer to HTMLCanvasElements + extract
 * embedded text items with normalized (0..1) coordinates for smart room labeling.
 */
export async function scanPdfDocument(arrayBuffer, options = {}) {
  const { maxPages = 5, targetWidth = 1100, onProgress = null, singlePageOnly = false } = options;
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

    await page.render({ canvasContext: ctx, viewport: vp, background: '#ffffff' }).promise;

    // Extract PDF text tokens & normalized image coordinates for room & floor naming
    let textItems = [];
    try {
      const tc = await page.getTextContent();
      textItems = tc.items
        .filter((it) => it && typeof it.str === 'string' && it.str.trim().length >= 2)
        .map((it) => {
          const tx = pdfjsLib.Util.transform(vp.transform, it.transform);
          return {
            text: it.str.trim(),
            nx: tx[4] / canvas.width,
            ny: tx[5] / canvas.height,
          };
        })
        .filter((it) => it.nx >= 0 && it.nx <= 1 && it.ny >= 0 && it.ny <= 1);
    } catch {
      textItems = [];
    }

    // Guess floor title directly from PDF text if present
    const fullText = textItems.map((t) => t.text).join(' ').toLowerCase();
    let suggestedLabel = p === 1 ? 'Ground floor' : `Floor ${p}`;
    if (/basement|cellar|lower level/.test(fullText)) suggestedLabel = 'Basement';
    else if (/rooftop|roof\s*plan|terrace\s*plan|penthouse/.test(fullText) && p === count && count > 1) suggestedLabel = 'Rooftop terrace';
    else if (/ground\s*floor|first\s*level|level\s*0|main\s*floor/.test(fullText)) suggestedLabel = 'Ground floor';
    else if (/second\s*floor|level\s*2|2nd\s*floor/.test(fullText)) suggestedLabel = 'Second floor';
    else if (/first\s*floor|upper\s*floor|level\s*1|1st\s*floor/.test(fullText)) suggestedLabel = p === 1 ? 'Ground floor' : 'First floor';

    pages.push({
      pageNumber: p,
      totalPages: pdf.numPages,
      canvas,
      width: canvas.width,
      height: canvas.height,
      textItems,
      suggestedLabel,
    });
  }

  return pages;
}

/** Draw an uploaded image file onto a clean white-backed canvas for identical CV scanning. */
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
        resolve({
          canvas,
          width: canvas.width,
          height: canvas.height,
          textItems: [],
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
