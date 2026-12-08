import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
export const ENV_APP_PASSWORD = (import.meta.env.VITE_APP_PASSWORD || '').trim();
export const ENV_GEMINI_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();

export const SYNC_TABLE = 'wardrobe_sync';
export const SYNC_ROW_ID = 'samuel_main_wardrobe';
export const STORAGE_BUCKET = 'wardrobe-images';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

export function isBase64ImageDataUrl(value) {
  return typeof value === 'string' && /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(value);
}

function dataUrlToBlob(dataUrl) {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid image data URL');
  }
  const mimeType = match[1];
  const base64 = match[2];
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const ext = mimeType.includes('webp')
    ? 'webp'
    : mimeType.includes('png')
    ? 'png'
    : 'jpg';
  return { blob: new Blob([bytes], { type: mimeType }), mimeType, ext };
}

function sanitizeSegment(str) {
  return String(str || 'img')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'item';
}

/**
 * Uploads a Base64 PNG/WebP/JPEG data URL to Supabase Storage bucket `wardrobe-images`
 * and returns its Public URL. Gracefully falls back to the original dataUrl if offline
 * or if Supabase is not configured.
 */
export async function uploadDataUrlToSupabaseStorage(dataUrl, pathPrefix = 'garment') {
  if (!isSupabaseConfigured || !supabase || !isBase64ImageDataUrl(dataUrl)) {
    return { url: dataUrl, uploaded: false };
  }

  try {
    const { blob, mimeType, ext } = dataUrlToBlob(dataUrl);
    const safePrefix = sanitizeSegment(pathPrefix);
    const rand = Math.random().toString(36).slice(2, 7);
    const filePath = `${SYNC_ROW_ID}/${safePrefix}-${Date.now()}-${rand}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, blob, {
        contentType: mimeType,
        cacheControl: '31536000',
        upsert: true,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data: publicData } = supabase.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(filePath);

    if (!publicData?.publicUrl) {
      throw new Error('Supabase 未返回公開圖片網址');
    }

    return { url: publicData.publicUrl, uploaded: true };
  } catch (err) {
    console.warn('[Supabase Storage] Upload failed, keeping local image:', err?.message);
    return { url: dataUrl, uploaded: false, error: err?.message };
  }
}

/**
 * Promotes any remaining Base64 images in items (`mainImage`, `inspoImages`)
 * and savedOotds (`coverImage`) to Supabase Storage Public URLs so `wardrobe_sync`
 * stays lightweight and fast across desktop and iPhone.
 */
export async function migratePayloadImagesToCloud(payload, onProgress) {
  if (!isSupabaseConfigured || !supabase || !payload) {
    return { migratedPayload: payload, uploadedCount: 0, failedCount: 0 };
  }

  let uploadedCount = 0;
  let failedCount = 0;

  const items = Array.isArray(payload.items) ? payload.items : [];
  const nextItems = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    let nextMain = item.mainImage || '';

    if (isBase64ImageDataUrl(nextMain)) {
      onProgress?.(`正在上傳單品圖片 (${i + 1}/${items.length})...`);
      const res = await uploadDataUrlToSupabaseStorage(nextMain, `main-${item.id}`);
      if (res.uploaded) {
        nextMain = res.url;
        uploadedCount++;
      } else {
        failedCount++;
      }
    }

    let nextInspos = Array.isArray(item.inspoImages) ? item.inspoImages : [];
    if (nextInspos.some((img) => isBase64ImageDataUrl(img))) {
      const updatedInspos = [];
      for (let j = 0; j < nextInspos.length; j++) {
        const src = nextInspos[j];
        if (isBase64ImageDataUrl(src)) {
          const res = await uploadDataUrlToSupabaseStorage(src, `inspo-${item.id}-${j}`);
          if (res.uploaded) {
            updatedInspos.push(res.url);
            uploadedCount++;
          } else {
            updatedInspos.push(src);
            failedCount++;
          }
        } else {
          updatedInspos.push(src);
        }
      }
      nextInspos = updatedInspos;
    }

    nextItems.push({
      ...item,
      mainImage: nextMain,
      inspoImages: nextInspos,
    });
  }

  const savedOotds = Array.isArray(payload.savedOotds) ? payload.savedOotds : [];
  const nextOotds = [];

  for (let i = 0; i < savedOotds.length; i++) {
    const ootd = savedOotds[i];
    let nextCover = ootd.coverImage || '';
    if (isBase64ImageDataUrl(nextCover)) {
      onProgress?.(`正在上傳 OOTD 封面圖...`);
      const res = await uploadDataUrlToSupabaseStorage(nextCover, `cover-${ootd.id}`);
      if (res.uploaded) {
        nextCover = res.url;
        uploadedCount++;
      } else {
        failedCount++;
      }
    }
    nextOotds.push(nextCover ? { ...ootd, coverImage: nextCover } : ootd);
  }

  return {
    migratedPayload: {
      ...payload,
      items: nextItems,
      savedOotds: nextOotds,
    },
    uploadedCount,
    failedCount,
  };
}

/**
 * Reads the synced wardrobe state from Supabase table `wardrobe_sync` (`id = 'samuel_main_wardrobe'`).
 */
export async function fetchCloudWardrobe() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('尚未設定 Supabase 環境變數（VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY）。');
  }

  const { data, error } = await supabase
    .from(SYNC_TABLE)
    .select('id, payload, updated_at')
    .eq('id', SYNC_ROW_ID)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || '讀取 Supabase 雲端資料失敗');
  }

  return {
    exists: Boolean(data && data.payload && Array.isArray(data.payload.items)),
    payload: data?.payload || null,
    updatedAt: data?.updated_at || null,
  };
}

/**
 * Uploads any Base64 images to Storage and upserts the clean wardrobe state to Supabase.
 */
export async function pushCloudWardrobe(payload, { onProgress } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('尚未設定 Supabase 環境變數（VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY）。');
  }

  const { migratedPayload, uploadedCount, failedCount } =
    await migratePayloadImagesToCloud(payload, onProgress);

  const nowIso = new Date().toISOString();

  // Keep payload focused & clean (avoid overwriting env keys)
  const cloudPayload = {
    version: 1,
    items: migratedPayload.items,
    savedOotds: migratedPayload.savedOotds,
    trips: migratedPayload.trips,
    canvasItems: migratedPayload.canvasItems,
    wardrobeSortBy: migratedPayload.wardrobeSortBy || 'custom',
    pinnedItemIds: Array.isArray(migratedPayload.pinnedItemIds)
      ? migratedPayload.pinnedItemIds
      : [],
    selectedCity: migratedPayload.selectedCity || 'hongkong',
    scenarioText: migratedPayload.scenarioText || '',
    geminiModel: migratedPayload.geminiModel || 'gemini-2.5-flash',
    fetchedGeminiModels: migratedPayload.fetchedGeminiModels || [],
    dismissedSeedNames: migratedPayload.dismissedSeedNames || [],
    updatedAt: nowIso,
  };

  onProgress?.('正在寫入 Supabase 雲端資料庫...');
  const { error } = await supabase
    .from(SYNC_TABLE)
    .upsert(
      {
        id: SYNC_ROW_ID,
        payload: cloudPayload,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );

  if (error) {
    throw new Error(error.message || '寫入 Supabase 雲端資料失敗');
  }

  return {
    ok: true,
    migratedPayload: {
      ...migratedPayload,
      ...cloudPayload,
      geminiApiKey: payload.geminiApiKey,
    },
    uploadedCount,
    failedCount,
    updatedAt: nowIso,
  };
}
