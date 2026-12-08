/**
 * Client-side garment image processing:
 * - Primary AI Background Removal via `@imgly/background-removal` (runs 100% in browser, no API key)
 *   producing genuine transparent PNG (`image/png`) cutouts
 * - Strict Bounding-Box Auto-Trim (crops excess transparent borders OR uniform outer white margins)
 * - Unified File, Blob (clipboard paste), DataURL, and remote image URL handling
 * - Surfaces actual background-removal error messages cleanly (never fails silently)
 */

let imglyModulePromise = null;

async function getImglyRemoveBackground() {
  if (!imglyModulePromise) {
    imglyModulePromise = import('@imgly/background-removal').then((mod) => {
      const fn = mod?.removeBackground || mod?.default;
      if (typeof fn !== 'function') {
        throw new Error('@imgly/background-removal 模組載入異常（找不到 removeBackground 函式）');
      }
      return fn;
    });
  }
  return imglyModulePromise;
}

function loadBlobToImage(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('無法解碼圖片內容，請確認圖片格式是否正常'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('讀取圖片檔案失敗'));
    reader.readAsDataURL(fileOrBlob);
  });
}

function loadDataUrlToImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(dataUrl)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('無法載入圖片網址（可能受跨網域 CORS 限制或連結失效）'));
    img.src = dataUrl;
  });
}

function canvasToBlob(canvas, mimeType = 'image/png', quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas 轉換圖片 Blob 失敗'));
      },
      mimeType,
      quality
    );
  });
}

function colorDistance(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);
}

function removeSolidBackgroundFromCanvas(canvas, tolerance = 38) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  if (width < 4 || height < 4) return { removedCount: 0, skipped: true };

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const sampleCoords = [
    [1, 1],
    [width - 2, 1],
    [1, height - 2],
    [width - 2, height - 2],
    [Math.floor(width / 2), 1],
    [1, Math.floor(height / 2)],
    [width - 2, Math.floor(height / 2)],
    [Math.floor(width / 2), height - 2],
  ].filter(([x, y]) => x >= 0 && y >= 0 && x < width && y < height);

  const cornerColors = sampleCoords.map(([x, y]) => {
    const idx = (y * width + x) * 4;
    return [data[idx], data[idx + 1], data[idx + 2], data[idx + 3]];
  });

  // Already has transparent corners -> no flood-fill needed, proceed directly to Auto-Trim
  const alreadyTransparent = cornerColors.filter((c) => c[3] < 20).length >= 3;
  if (alreadyTransparent) {
    return { removedCount: 0, skipped: false, alreadyTransparent: true };
  }

  const bgR = Math.round(cornerColors.slice(0, 4).reduce((s, c) => s + c[0], 0) / 4);
  const bgG = Math.round(cornerColors.slice(0, 4).reduce((s, c) => s + c[1], 0) / 4);
  const bgB = Math.round(cornerColors.slice(0, 4).reduce((s, c) => s + c[2], 0) / 4);

  const cornerSpread = cornerColors
    .slice(0, 4)
    .reduce((max, c) => Math.max(max, colorDistance(c[0], c[1], c[2], bgR, bgG, bgB)), 0);

  const adaptiveTolerance = cornerSpread > 45 ? Math.max(20, tolerance - 10) : tolerance;

  const total = width * height;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (x, y) => {
    const p = y * width + x;
    if (visited[p]) return;
    const idx = p * 4;
    if (data[idx + 3] < 20) {
      visited[p] = 1;
      removed[p] = 1;
      queue[tail++] = p;
      return;
    }
    const dist = colorDistance(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
    if (dist <= adaptiveTolerance) {
      visited[p] = 1;
      removed[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) enqueueIfBg(x - 1, y);
    if (x < width - 1) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y < height - 1) enqueueIfBg(x, y + 1);
  }

  if (tail / total > 0.94 || tail / total < 0.015) {
    return { removedCount: 0, skipped: true };
  }

  for (let p = 0; p < total; p++) {
    if (removed[p]) {
      data[p * 4 + 3] = 0;
    }
  }

  const featherTolerance = adaptiveTolerance + 22;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (removed[p]) continue;
      if (
        removed[p - 1] ||
        removed[p + 1] ||
        removed[p - width] ||
        removed[p + width]
      ) {
        const idx = p * 4;
        const dist = colorDistance(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
        if (dist < featherTolerance) {
          const factor = Math.max(0.16, (dist - adaptiveTolerance) / 22);
          data[idx + 3] = Math.round(data[idx + 3] * factor);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { removedCount: tail, skipped: false };
}

/**
 * Auto-Trim Bounding Box Scanner:
 * 1) Scans non-transparent pixels (alpha > 16) for tightest top/bottom/left/right bounds.
 * 2) If image is fully opaque (e.g., white-border studio screenshot), trims outer uniform light margins.
 */
export function autoTrimCanvas(canvas, pad = 2) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  if (width < 4 || height < 4) return { canvas, trimmed: false };

  const data = ctx.getImageData(0, 0, width, height).data;

  let hasTransparency = false;
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 24) {
      hasTransparency = true;
      break;
    }
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  if (hasTransparency) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 16) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } else {
    const c1 = [data[0], data[1], data[2]];
    const c2Idx = (width - 1) * 4;
    const c2 = [data[c2Idx], data[c2Idx + 1], data[c2Idx + 2]];
    const c3Idx = (height - 1) * width * 4;
    const c3 = [data[c3Idx], data[c3Idx + 1], data[c3Idx + 2]];
    const bgR = Math.round((c1[0] + c2[0] + c3[0]) / 3);
    const bgG = Math.round((c1[1] + c2[1] + c3[1]) / 3);
    const bgB = Math.round((c1[2] + c2[2] + c3[2]) / 3);
    const isLightMargin = bgR > 215 && bgG > 215 && bgB > 215;

    if (!isLightMargin) {
      return { canvas, trimmed: false };
    }

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        if (colorDistance(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB) > 22) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { canvas, trimmed: false };
  }

  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  if (sw >= width - 2 && sh >= height - 2) {
    return { canvas, trimmed: false };
  }

  const trimmedCanvas = document.createElement('canvas');
  trimmedCanvas.width = sw;
  trimmedCanvas.height = sh;
  trimmedCanvas.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return { canvas: trimmedCanvas, trimmed: true };
}

function drawResizedCanvas(img, maxSize = 720) {
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  return canvas;
}

function hasCanvasTransparency(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let transparentCount = 0;
  const step = Math.max(1, Math.floor((width * height) / 4000));
  for (let p = 0; p < width * height; p += step) {
    if (data[p * 4 + 3] < 220) {
      transparentCount++;
    }
  }
  return transparentCount >= 6;
}

async function resolveImageSourceToImage(source) {
  if (typeof source === 'string') {
    if (/^https?:\/\//i.test(source)) {
      try {
        const res = await fetch(source, { mode: 'cors' });
        if (res.ok) {
          const blob = await res.blob();
          return await loadBlobToImage(blob);
        }
      } catch {
        // Fallback to direct Image with crossOrigin='anonymous'
      }
    }
    return await loadDataUrlToImage(source);
  }
  if (source instanceof Blob) {
    return await loadBlobToImage(source);
  }
  throw new Error('不支援的圖片來源格式');
}

function formatImglyProgressMessage(key = '', current = 0, total = 0) {
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : null;
  const keyLower = String(key || '').toLowerCase();
  if (keyLower.includes('fetch') || keyLower.includes('download')) {
    return pct !== null
      ? `去背中... 載入 AI 去背模型 (${pct}%)`
      : '去背中... 載入 AI 去背模型';
  }
  if (keyLower.includes('compute') || keyLower.includes('inference')) {
    return 'AI 智慧去背中...（轉換透明底 PNG）';
  }
  return pct !== null ? `去背中... (${pct}%)` : 'AI 智慧去背中...';
}

/**
 * Runs browser-side AI background removal (`@imgly/background-removal`, zero API key)
 * and outputs a tightly Auto-Trimmed transparent PNG (`data:image/png;base64,...`).
 * Throws with the real error message if anything fails (never fails silently).
 */
export async function removeBackgroundWithImgly(
  source,
  { autoTrim = true, maxSize = 720, onProgress } = {}
) {
  onProgress?.('去背中... 準備圖片與 AI 引擎');
  const img = await resolveImageSourceToImage(source);

  // Pre-resize input to <= 1024px PNG Blob for fast, memory-safe inference on Desktop & iPhone Safari
  const prepCanvas = drawResizedCanvas(img, 1024);
  const inputBlob = await canvasToBlob(prepCanvas, 'image/png', 0.95);

  const removeBackground = await getImglyRemoveBackground();
  onProgress?.('AI 智慧去背中...');

  const cutoutBlob = await removeBackground(inputBlob, {
    model: 'isnet_quint8',
    device: 'cpu',
    proxyToWorker: false,
    output: {
      format: 'image/png',
      quality: 0.92,
    },
    progress: (key, current, total) => {
      onProgress?.(formatImglyProgressMessage(key, current, total));
    },
  });

  if (!cutoutBlob || cutoutBlob.size === 0) {
    throw new Error('AI 去背引擎未回傳有效圖片資料');
  }

  onProgress?.('去背完成，正在裁切透明邊界並輸出 PNG...');
  const cutoutImg = await loadBlobToImage(cutoutBlob);
  let outCanvas = drawResizedCanvas(cutoutImg, maxSize);
  let trimmed = false;

  if (autoTrim) {
    const trimRes = autoTrimCanvas(outCanvas, 2);
    outCanvas = trimRes.canvas;
    trimmed = trimRes.trimmed;
  }

  const pngDataUrl = outCanvas.toDataURL('image/png');
  return {
    dataUrl: pngDataUrl,
    bgRemoved: true,
    trimmed,
    width: outCanvas.width,
    height: outCanvas.height,
    engine: 'imgly',
  };
}

/**
 * Processes an uploaded or pasted garment main image (unified pipeline for onPaste & file upload):
 * - When `removeBackground` is true: uses `@imgly/background-removal` to produce a transparent PNG,
 *   then runs Auto-Trim.
 * - If AI removal fails: preserves a clean fallback preview AND attaches `bgError` with the exact
 *   error message so callers always alert the user (never silently ignored).
 */
export async function processMainGarmentImage(
  fileOrBlobOrUrl,
  { removeBackground = true, autoTrim = true, maxSize = 720, onProgress } = {}
) {
  // Always decode & build a fallback resized copy first so the user never loses their image
  const rawImg = await resolveImageSourceToImage(fileOrBlobOrUrl);
  const baseCanvas = drawResizedCanvas(rawImg, maxSize);
  const baseHasAlpha = hasCanvasTransparency(baseCanvas);

  if (removeBackground) {
    try {
      return await removeBackgroundWithImgly(fileOrBlobOrUrl, {
        autoTrim,
        maxSize,
        onProgress,
      });
    } catch (err) {
      const actualError =
        err?.message || (typeof err === 'string' ? err : '瀏覽器端 AI 去背引擎執行失敗');
      console.error('[ImageProcessing] @imgly/background-removal failed:', err);

      // Still return usable preview image + explicit error message so UI alerts loudly & offers manual retry
      let fallbackCanvas = baseCanvas;
      let trimmed = false;
      if (autoTrim) {
        try {
          const trimRes = autoTrimCanvas(baseCanvas, 2);
          fallbackCanvas = trimRes.canvas;
          trimmed = trimRes.trimmed;
        } catch {
          // keep untrimmed fallback
        }
      }
      const fallbackDataUrl = baseHasAlpha
        ? fallbackCanvas.toDataURL('image/png')
        : fallbackCanvas.toDataURL('image/jpeg', 0.86);

      return {
        dataUrl: fallbackDataUrl,
        bgRemoved: false,
        bgError: actualError,
        trimmed,
        width: fallbackCanvas.width,
        height: fallbackCanvas.height,
        engine: 'fallback',
      };
    }
  }

  // `removeBackground === false`: keep original image cleanly with optional Auto-Trim
  let outputCanvas = baseCanvas;
  let trimmed = false;
  if (autoTrim) {
    try {
      const trimResult = autoTrimCanvas(baseCanvas, 2);
      outputCanvas = trimResult.canvas;
      trimmed = trimResult.trimmed;
    } catch (err) {
      console.warn('[ImageProcessing] Auto-Trim skipped:', err);
    }
  }

  const dataUrl = baseHasAlpha
    ? outputCanvas.toDataURL('image/png')
    : outputCanvas.toDataURL('image/jpeg', 0.86);

  return {
    dataUrl,
    bgRemoved: false,
    bgError: null,
    trimmed,
    width: outputCanvas.width,
    height: outputCanvas.height,
    engine: 'original',
  };
}

/**
 * Batch Auto-Trim helper for already-saved garment images (fast canvas border/solid-margin trim).
 */
export async function autoTrimExistingDataUrl(
  dataUrl,
  { removeBackground = true, maxSize = 720 } = {}
) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return { dataUrl, trimmed: false, bgRemoved: false };
  }
  const img = await resolveImageSourceToImage(dataUrl);
  const canvas = drawResizedCanvas(img, maxSize);

  let bgRemoved = false;
  let hasAlpha = hasCanvasTransparency(canvas);

  if (removeBackground && !hasAlpha) {
    try {
      const result = removeSolidBackgroundFromCanvas(canvas, 38);
      if (!result.skipped) {
        bgRemoved = !result.alreadyTransparent;
        hasAlpha = true;
      }
    } catch (err) {
      console.warn('[ImageProcessing] Solid background trim fallback:', err);
    }
  }

  let outputCanvas = canvas;
  let trimmed = false;
  try {
    const trimResult = autoTrimCanvas(canvas, 2);
    outputCanvas = trimResult.canvas;
    trimmed = trimResult.trimmed;
  } catch (err) {
    console.warn('[ImageProcessing] Auto-Trim fallback:', err);
  }

  return {
    dataUrl: hasAlpha
      ? outputCanvas.toDataURL('image/png')
      : outputCanvas.toDataURL('image/jpeg', 0.86),
    bgRemoved,
    trimmed,
    width: outputCanvas.width,
    height: outputCanvas.height,
  };
}

/**
 * Extracts first image File/Blob from a ClipboardEvent (supports both `clipboardData.items` & `clipboardData.files`).
 */
export function extractImageBlobFromClipboard(clipboardEvent) {
  const cd = clipboardEvent?.clipboardData || clipboardEvent?.nativeEvent?.clipboardData;
  if (!cd) return null;

  if (cd.items && cd.items.length > 0) {
    for (let i = 0; i < cd.items.length; i++) {
      const item = cd.items[i];
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }

  if (cd.files && cd.files.length > 0) {
    for (let i = 0; i < cd.files.length; i++) {
      const file = cd.files[i];
      if (file && (!file.type || file.type.startsWith('image/'))) {
        return file;
      }
    }
  }

  return null;
}

/**
 * Loads a File, Blob, Base64 DataURL, or remote HTTPS image URL into a CORS-safe
 * HTMLImageElement + preview data URL suitable for Canvas cropping without taint errors.
 */
export async function loadSafeImageForCrop(source) {
  const img = await resolveImageSourceToImage(source);
  return {
    img,
    previewUrl: img.src,
    naturalWidth: img.naturalWidth || img.width,
    naturalHeight: img.naturalHeight || img.height,
  };
}

/**
 * Crops a pixel rectangle `{ sx, sy, sw, sh }` from a loaded HTMLImageElement,
 * optionally runs Auto-Trim to shave excess transparent/white borders, and returns
 * a crisp transparent PNG (or JPEG if fully opaque) along with a PNG Blob for AI re-removal.
 */
export async function cropImageToDataUrl(
  img,
  { sx, sy, sw, sh },
  { autoTrim = true, maxSize = 840 } = {}
) {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  const safeSx = Math.max(0, Math.min(natW - 1, Math.round(sx)));
  const safeSy = Math.max(0, Math.min(natH - 1, Math.round(sy)));
  const safeSw = Math.max(1, Math.min(natW - safeSx, Math.round(sw)));
  const safeSh = Math.max(1, Math.min(natH - safeSy, Math.round(sh)));

  const scale = Math.min(1, maxSize / Math.max(safeSw, safeSh));
  const outW = Math.max(1, Math.round(safeSw * scale));
  const outH = Math.max(1, Math.round(safeSh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, safeSx, safeSy, safeSw, safeSh, 0, 0, outW, outH);

  let outputCanvas = canvas;
  let trimmed = false;

  if (autoTrim) {
    try {
      const trimRes = autoTrimCanvas(canvas, 2);
      outputCanvas = trimRes.canvas;
      trimmed = trimRes.trimmed;
    } catch (err) {
      console.warn('[ImageProcessing] Crop Auto-Trim skipped:', err);
    }
  }

  const hasAlpha = hasCanvasTransparency(outputCanvas);
  const dataUrl = hasAlpha
    ? outputCanvas.toDataURL('image/png')
    : outputCanvas.toDataURL('image/jpeg', 0.9);
  const pngBlob = await canvasToBlob(outputCanvas, 'image/png', 0.95);

  return {
    dataUrl,
    blob: pngBlob,
    trimmed,
    hasAlpha,
    width: outputCanvas.width,
    height: outputCanvas.height,
  };
}

/**
 * Compresses buyer styling inspo photos (or AI generated OOTD covers) without background removal.
 */
export async function processInspoImage(fileOrDataUrl, { maxSize = 720, quality = 0.78 } = {}) {
  const img = await resolveImageSourceToImage(fileOrDataUrl);
  const canvas = drawResizedCanvas(img, maxSize);
  return canvas.toDataURL('image/jpeg', quality);
}
