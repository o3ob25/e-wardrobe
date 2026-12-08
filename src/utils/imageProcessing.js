/**
 * Client-side image processing:
 * - Smart solid/studio background removal via edge-connected BFS flood fill + feathering
 * - Strict Bounding-Box Auto-Trim (crops excess transparent borders OR uniform outer white margins)
 * - Supports File, Blob (clipboard Ctrl+V), and existing Base64 data URLs
 * - Always degrades gracefully to compressed original image on any error
 */

function loadBlobToImage(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = reader.result;
    };
    reader.onerror = (e) => reject(e);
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
    img.onerror = (e) => reject(e);
    img.src = dataUrl;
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

  // Safety guard against accidentally erasing the subject
  if (tail / total > 0.94 || tail / total < 0.015) {
    return { removedCount: 0, skipped: true };
  }

  for (let p = 0; p < total; p++) {
    if (removed[p]) {
      data[p * 4 + 3] = 0;
    }
  }

  // 1px soft edge feathering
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
 * 2) If image is fully opaque (e.g., white-border studio screenshot), trims outer uniform white/near-white margins.
 */
export function autoTrimCanvas(canvas, pad = 2) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  if (width < 4 || height < 4) return { canvas, trimmed: false };

  const data = ctx.getImageData(0, 0, width, height).data;

  // Detect whether image has meaningful transparency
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
    // Opaque fallback: check if outer perimeter is uniform light/studio margin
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

  // Only crop if we actually shave off meaningful margin
  if (sw >= width - 2 && sh >= height - 2) {
    return { canvas, trimmed: false };
  }

  const trimmedCanvas = document.createElement('canvas');
  trimmedCanvas.width = sw;
  trimmedCanvas.height = sh;
  trimmedCanvas.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return { canvas: trimmedCanvas, trimmed: true };
}

function encodeCanvasBest(canvas, hasAlpha = true) {
  if (hasAlpha) {
    const webp = canvas.toDataURL('image/webp', 0.86);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/jpeg', 0.82);
}

function processLoadedImage(img, { removeBackground = true, autoTrim = true, maxSize = 620 } = {}) {
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);

  let bgRemoved = false;
  let hasAlpha = false;

  if (removeBackground) {
    try {
      const result = removeSolidBackgroundFromCanvas(canvas, 38);
      if (!result.skipped) {
        bgRemoved = !result.alreadyTransparent;
        hasAlpha = true;
      }
    } catch (err) {
      console.warn('[ImageProcessing] Background removal fallback:', err);
    }
  }

  let outputCanvas = canvas;
  let trimmed = false;

  if (autoTrim) {
    try {
      const trimResult = autoTrimCanvas(canvas, 2);
      outputCanvas = trimResult.canvas;
      trimmed = trimResult.trimmed;
    } catch (err) {
      console.warn('[ImageProcessing] Auto-Trim fallback:', err);
    }
  }

  // If background wasn't removed and original wasn't alpha, check if PNG transparency exists
  if (!hasAlpha) {
    const ctx = outputCanvas.getContext('2d', { willReadFrequently: true });
    const sample = ctx.getImageData(0, 0, Math.min(4, outputCanvas.width), Math.min(4, outputCanvas.height)).data;
    for (let i = 3; i < sample.length; i += 4) {
      if (sample[i] < 240) {
        hasAlpha = true;
        break;
      }
    }
  }

  return {
    dataUrl: encodeCanvasBest(outputCanvas, hasAlpha),
    bgRemoved,
    trimmed,
    width: outputCanvas.width,
    height: outputCanvas.height,
  };
}

/**
 * Processes an uploaded or pasted garment main image:
 * - Resizes for localStorage efficiency
 * - Optionally removes solid/studio background via Canvas flood-fill
 * - Automatically scans Bounding Box and crops excess transparent/white margins (Auto-Trim)
 */
export async function processMainGarmentImage(
  fileOrBlob,
  { removeBackground = true, autoTrim = true, maxSize = 620 } = {}
) {
  const img = await loadBlobToImage(fileOrBlob);
  return processLoadedImage(img, { removeBackground, autoTrim, maxSize });
}

/**
 * Auto-Trims (and cleans studio border on) an already-saved Base64 garment image.
 */
export async function autoTrimExistingDataUrl(
  dataUrl,
  { removeBackground = true, maxSize = 620 } = {}
) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return { dataUrl, trimmed: false, bgRemoved: false };
  }
  const img = await loadDataUrlToImage(dataUrl);
  return processLoadedImage(img, { removeBackground, autoTrim: true, maxSize });
}

/**
 * Extracts first image File/Blob from a ClipboardEvent (e.g. Win+Shift+S -> Ctrl+V).
 */
export function extractImageBlobFromClipboard(clipboardEvent) {
  const items = clipboardEvent?.clipboardData?.items;
  if (!items) return null;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.type && item.type.startsWith('image/')) {
      return item.getAsFile();
    }
  }
  return null;
}

/**
 * Compresses buyer styling inspo photos (or AI generated OOTD covers) without background removal.
 */
export async function processInspoImage(fileOrDataUrl, { maxSize = 720, quality = 0.78 } = {}) {
  const img =
    typeof fileOrDataUrl === 'string'
      ? await loadDataUrlToImage(fileOrDataUrl)
      : await loadBlobToImage(fileOrDataUrl);
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}
