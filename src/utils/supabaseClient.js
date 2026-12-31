import { createClient } from '@supabase/supabase-js';
import { MAIN_PROFILE_ID, normalizeProfilesList } from './profiles';
import { ensureItemTaxonomy } from './taxonomy';
import {
  isManualOfflineActive,
  createOfflineError,
  WEAK_SIGNAL_TIMEOUT_MS,
} from './offlineStore';

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
export const ENV_APP_PASSWORD = (import.meta.env.VITE_APP_PASSWORD || '').trim();
export const ENV_GEMINI_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
export const ENV_GEMINI_MODEL = (import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.8-flash').trim();
export const ENV_GEMINI_LITE_MODEL = (import.meta.env.VITE_GEMINI_LITE_MODEL || '').trim();
export const ENV_OPENAI_API_KEY = (import.meta.env.VITE_OPENAI_API_KEY || '').trim();

export const SYNC_TABLE = 'wardrobe_sync';
export const SYNC_ROW_ID = MAIN_PROFILE_ID;
export const PROFILES_REGISTRY_ROW_ID = 'e_wardrobe_profiles_registry';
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

function assertOnlineAllowed() {
  if (isManualOfflineActive()) {
    throw createOfflineError('目前為手動離線模式，已暫停雲端請求', 'MANUAL_OFFLINE');
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw createOfflineError('目前偵測無網路連線', 'BROWSER_OFFLINE');
  }
}

async function runWithAbortTimeout(factory, timeoutMs = WEAK_SIGNAL_TIMEOUT_MS) {
  assertOnlineAllowed();
  const controller = new AbortController();
  let timedOut = false;
  let timer = null;

  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      try {
        controller.abort();
      } catch {
        // ignore
      }
      reject(createOfflineError('雲端連線逾時（超過 3 秒），已切換離線模式', 'OFFLINE_TIMEOUT'));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([
      Promise.resolve().then(() => factory(controller.signal)),
      timeoutPromise,
    ]);
    clearTimeout(timer);
    return result;
  } catch (err) {
    clearTimeout(timer);
    if (timedOut || controller.signal.aborted || err?.name === 'AbortError') {
      throw createOfflineError('雲端連線逾時（超過 3 秒），已切換離線模式', 'OFFLINE_TIMEOUT');
    }
    throw err;
  }
}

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
  return (
    String(str || 'img')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'item'
  );
}

/**
 * Uploads a Base64 PNG/WebP/JPEG data URL to Supabase Storage bucket `wardrobe-images`,
 * isolated strictly inside the profile's folder (`${profileId}/...`).
 */
export async function uploadDataUrlToSupabaseStorage(
  dataUrl,
  pathPrefix = 'garment',
  profileId = MAIN_PROFILE_ID
) {
  if (!isSupabaseConfigured || !supabase || !isBase64ImageDataUrl(dataUrl)) {
    return { url: dataUrl, uploaded: false };
  }
  if (
    isManualOfflineActive() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return { url: dataUrl, uploaded: false, offline: true };
  }

  try {
    const { blob, mimeType, ext } = dataUrlToBlob(dataUrl);
    const folder = sanitizeSegment(profileId || MAIN_PROFILE_ID);
    const safePrefix = sanitizeSegment(pathPrefix);
    const rand = Math.random().toString(36).slice(2, 7);
    const filePath = `${folder}/${safePrefix}-${Date.now()}-${rand}.${ext}`;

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
 * Promotes any remaining Base64 images in items & OOTD covers to Supabase Storage
 * inside the active profile's folder (`wardrobe-images/${profileId}/...`).
 */
export async function migratePayloadImagesToCloud(
  payload,
  { profileId = MAIN_PROFILE_ID, onProgress } = {}
) {
  if (!isSupabaseConfigured || !supabase || !payload) {
    return { migratedPayload: payload, uploadedCount: 0, failedCount: 0 };
  }

  let uploadedCount = 0;
  let failedCount = 0;

  const items = Array.isArray(payload.items) ? payload.items : [];
  const nextItems = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const origMain = item.mainImage || '';
    const origOriginal = item.originalImage || '';
    let nextMain = origMain;
    let nextOriginal = origOriginal;

    if (isBase64ImageDataUrl(nextMain)) {
      onProgress?.(`正在上傳單品圖片 (${i + 1}/${items.length})...`);
      const res = await uploadDataUrlToSupabaseStorage(
        nextMain,
        `main-${item.id}`,
        profileId
      );
      if (res.uploaded) {
        nextMain = res.url;
        uploadedCount++;
        if (origOriginal && origOriginal === origMain) {
          nextOriginal = res.url;
        }
      } else {
        failedCount++;
      }
    }

    if (nextOriginal && isBase64ImageDataUrl(nextOriginal)) {
      const res = await uploadDataUrlToSupabaseStorage(
        nextOriginal,
        `orig-${item.id}`,
        profileId
      );
      if (res.uploaded) {
        nextOriginal = res.url;
        uploadedCount++;
      } else {
        failedCount++;
      }
    }

    const origBack = item.backImage || '';
    const origBackOriginal = item.backOriginalImage || '';
    let nextBack = origBack;
    let nextBackOriginal = origBackOriginal;

    if (nextBack && isBase64ImageDataUrl(nextBack)) {
      const res = await uploadDataUrlToSupabaseStorage(
        nextBack,
        `back-${item.id}`,
        profileId
      );
      if (res.uploaded) {
        nextBack = res.url;
        uploadedCount++;
        if (origBackOriginal && origBackOriginal === origBack) {
          nextBackOriginal = res.url;
        }
      } else {
        failedCount++;
      }
    }

    if (nextBackOriginal && isBase64ImageDataUrl(nextBackOriginal)) {
      const res = await uploadDataUrlToSupabaseStorage(
        nextBackOriginal,
        `back-orig-${item.id}`,
        profileId
      );
      if (res.uploaded) {
        nextBackOriginal = res.url;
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
          const res = await uploadDataUrlToSupabaseStorage(
            src,
            `inspo-${item.id}-${j}`,
            profileId
          );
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

    const taxonomyNormalized = ensureItemTaxonomy(item);
    nextItems.push({
      ...taxonomyNormalized,
      brand: typeof taxonomyNormalized.brand === 'string' ? taxonomyNormalized.brand.trim() : '',
      mainImage: nextMain,
      ...(nextOriginal ? { originalImage: nextOriginal } : {}),
      ...(nextBack ? { backImage: nextBack } : {}),
      ...(nextBackOriginal ? { backOriginalImage: nextBackOriginal } : {}),
      inspoImages: nextInspos,
    });
  }

  const savedOotds = Array.isArray(payload.savedOotds) ? payload.savedOotds : [];
  const nextOotds = [];

  for (let i = 0; i < savedOotds.length; i++) {
    const ootd = savedOotds[i];
    let nextCover = ootd.coverImage || '';
    if (isBase64ImageDataUrl(nextCover)) {
      onProgress?.('正在上傳 OOTD 封面圖...');
      const res = await uploadDataUrlToSupabaseStorage(
        nextCover,
        `cover-${ootd.id}`,
        profileId
      );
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
 * Lightweight remote timestamp check for conflict detection and connectivity probing
 * without downloading the full wardrobe payload.
 */
export async function fetchCloudWardrobeMeta(
  profileId = MAIN_PROFILE_ID,
  { timeoutMs = WEAK_SIGNAL_TIMEOUT_MS } = {}
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('尚未設定 Supabase 環境變數（VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY）。');
  }

  const rowId = profileId || MAIN_PROFILE_ID;
  const { data, error } = await runWithAbortTimeout(
    (signal) =>
      supabase
        .from(SYNC_TABLE)
        .select('id, updated_at')
        .eq('id', rowId)
        .abortSignal(signal)
        .maybeSingle(),
    timeoutMs
  );

  if (error) {
    throw new Error(error.message || '檢查雲端同步時間失敗');
  }

  return {
    exists: Boolean(data),
    updatedAt: data?.updated_at || null,
  };
}

/**
 * Reads the synced wardrobe state for a specific Profile ID from `wardrobe_sync`.
 */
export async function fetchCloudWardrobe(
  profileId = MAIN_PROFILE_ID,
  { timeoutMs = WEAK_SIGNAL_TIMEOUT_MS } = {}
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('尚未設定 Supabase 環境變數（VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY）。');
  }

  const rowId = profileId || MAIN_PROFILE_ID;
  const { data, error } = await runWithAbortTimeout(
    (signal) =>
      supabase
        .from(SYNC_TABLE)
        .select('id, payload, updated_at')
        .eq('id', rowId)
        .abortSignal(signal)
        .maybeSingle(),
    timeoutMs
  );

  if (error) {
    throw new Error(error.message || '讀取 Supabase 雲端資料失敗');
  }

  return {
    exists: Boolean(data && data.payload && Array.isArray(data.payload.items)),
    payload: data?.payload || null,
    updatedAt: data?.updated_at || data?.payload?.updatedAt || null,
  };
}

/**
 * Uploads any Base64 images to Storage (in the profile's folder) and upserts the
 * profile's independent wardrobe row to `wardrobe_sync`.
 */
export async function pushCloudWardrobe(
  payload,
  { profileId = MAIN_PROFILE_ID, onProgress, timeoutMs = WEAK_SIGNAL_TIMEOUT_MS } = {}
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('尚未設定 Supabase 環境變數（VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY）。');
  }
  assertOnlineAllowed();

  const rowId = profileId || MAIN_PROFILE_ID;
  const { migratedPayload, uploadedCount, failedCount } =
    await migratePayloadImagesToCloud(payload, { profileId: rowId, onProgress });

  const nowIso = new Date().toISOString();

  const cloudPayload = {
    version: 1,
    items: migratedPayload.items,
    savedOotds: migratedPayload.savedOotds,
    trips: migratedPayload.trips,
    trip_items: Array.isArray(migratedPayload.trip_items) ? migratedPayload.trip_items : [],
    ootd_logs: Array.isArray(migratedPayload.ootd_logs) ? migratedPayload.ootd_logs : [],
    plannedLooks: Array.isArray(migratedPayload.plannedLooks)
      ? migratedPayload.plannedLooks
      : [],
    wearHistory: Array.isArray(migratedPayload.wearHistory)
      ? migratedPayload.wearHistory
      : [],
    ...(Array.isArray(migratedPayload.aiWornLibrary) &&
    migratedPayload.aiWornLibrary.length > 0
      ? { aiWornLibrary: migratedPayload.aiWornLibrary }
      : {}),
    canvasItems: migratedPayload.canvasItems,
    wardrobeSortBy: migratedPayload.wardrobeSortBy || 'custom',
    wardrobeSeasonMode: migratedPayload.wardrobeSeasonMode || 'all',
    isAcIndoorMode: Boolean(migratedPayload.isAcIndoorMode),
    brandMigrationDone: Boolean(migratedPayload.brandMigrationDone),
    taxonomyMigrationDone: Boolean(migratedPayload.taxonomyMigrationDone),
    seasonalBinResetV1Done: Boolean(migratedPayload.seasonalBinResetV1Done),
    pinnedItemIds: Array.isArray(migratedPayload.pinnedItemIds)
      ? migratedPayload.pinnedItemIds
      : [],
    selectedCity: migratedPayload.selectedCity || 'hongkong',
    scenarioText: migratedPayload.scenarioText || '',
    aiProvider: migratedPayload.aiProvider === 'gemini' ? 'gemini' : 'openai',
    geminiModel: migratedPayload.geminiModel || ENV_GEMINI_MODEL,
    geminiLiteModel: typeof migratedPayload.geminiLiteModel === 'string'
      ? migratedPayload.geminiLiteModel.trim()
      : ENV_GEMINI_LITE_MODEL,
    geminiThinkingLevel: ['default', 'medium', 'low'].includes(migratedPayload.geminiThinkingLevel)
      ? migratedPayload.geminiThinkingLevel
      : 'default',
    fetchedGeminiModels: migratedPayload.fetchedGeminiModels || [],
    openaiBaseUrl: migratedPayload.openaiBaseUrl || 'https://api.openai.com/v1',
    openaiModel: migratedPayload.openaiModel || 'gpt-4o-mini',
    dismissedSeedNames: migratedPayload.dismissedSeedNames || [],
    updatedAt: nowIso,
  };

  onProgress?.('正在寫入 Supabase 雲端資料庫...');
  const { error } = await runWithAbortTimeout(
    (signal) =>
      supabase
        .from(SYNC_TABLE)
        .upsert(
          {
            id: rowId,
            payload: cloudPayload,
            updated_at: nowIso,
          },
          { onConflict: 'id' }
        )
        .abortSignal(signal),
    timeoutMs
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
      openaiApiKey: payload.openaiApiKey,
    },
    uploadedCount,
    failedCount,
    updatedAt: nowIso,
  };
}

/**
 * Deletes a custom profile's cloud row from `wardrobe_sync` (never deletes `samuel_main_wardrobe`).
 */
export async function deleteCloudWardrobe(profileId) {
  if (
    !isSupabaseConfigured ||
    !supabase ||
    !profileId ||
    profileId === MAIN_PROFILE_ID
  ) {
    return;
  }
  if (
    isManualOfflineActive() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return;
  }
  try {
    await runWithAbortTimeout((signal) =>
      supabase.from(SYNC_TABLE).delete().eq('id', profileId).abortSignal(signal)
    );
  } catch (err) {
    console.warn('[Supabase] Failed to delete custom profile row:', err?.message);
  }
}

/**
 * Reads shared multi-profile registry from Supabase so Desktop & iPhone see the same user list.
 */
export async function fetchCloudProfiles({ timeoutMs = WEAK_SIGNAL_TIMEOUT_MS } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, profiles: null };
  }
  if (
    isManualOfflineActive() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return { ok: false, profiles: null, offline: true };
  }
  try {
    const { data, error } = await runWithAbortTimeout(
      (signal) =>
        supabase
          .from(SYNC_TABLE)
          .select('id, payload, updated_at')
          .eq('id', PROFILES_REGISTRY_ROW_ID)
          .abortSignal(signal)
          .maybeSingle(),
      timeoutMs
    );

    if (error) {
      return { ok: false, profiles: null, error: error.message };
    }
    if (data?.payload?.profiles && Array.isArray(data.payload.profiles)) {
      return {
        ok: true,
        profiles: normalizeProfilesList(data.payload.profiles),
        updatedAt: data.updated_at,
      };
    }
    return { ok: true, profiles: null };
  } catch (err) {
    return {
      ok: false,
      profiles: null,
      error: err?.message,
      isTimeout: Boolean(err?.isTimeout),
      offline: Boolean(err?.isOfflineError),
    };
  }
}

/**
 * Syncs the profile directory list to Supabase (`e_wardrobe_profiles_registry`).
 */
export async function pushCloudProfiles(
  profiles,
  { timeoutMs = WEAK_SIGNAL_TIMEOUT_MS } = {}
) {
  if (!isSupabaseConfigured || !supabase) return { ok: false };
  if (
    isManualOfflineActive() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return { ok: false, offline: true };
  }
  try {
    const normalized = normalizeProfilesList(profiles);
    const nowIso = new Date().toISOString();
    const { error } = await runWithAbortTimeout(
      (signal) =>
        supabase
          .from(SYNC_TABLE)
          .upsert(
            {
              id: PROFILES_REGISTRY_ROW_ID,
              payload: { profiles: normalized, updatedAt: nowIso },
              updated_at: nowIso,
            },
            { onConflict: 'id' }
          )
          .abortSignal(signal),
      timeoutMs
    );
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err?.message,
      isTimeout: Boolean(err?.isTimeout),
      offline: Boolean(err?.isOfflineError),
    };
  }
}
