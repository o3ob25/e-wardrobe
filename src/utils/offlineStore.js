import { MAIN_PROFILE_ID } from './profiles';

export const OFFLINE_DB_NAME = 'e_wardrobe_offline_db_v1';
export const OFFLINE_DB_VERSION = 1;
export const SNAPSHOT_STORE = 'snapshots';
export const META_STORE = 'meta';

export const OFFLINE_MANUAL_STORAGE_KEY = 'e_wardrobe_manual_offline_v1';
export const IMAGE_CACHE_NAME = 'e-wardrobe-images-v1';
export const STATIC_CACHE_PREFIX = 'e-wardrobe-static-';
export const WEAK_SIGNAL_TIMEOUT_MS = 3000;

let manualOfflineRuntimeFlag = null;

export function loadManualOffline() {
  if (manualOfflineRuntimeFlag !== null) return manualOfflineRuntimeFlag;
  try {
    const val = localStorage.getItem(OFFLINE_MANUAL_STORAGE_KEY) === 'true';
    manualOfflineRuntimeFlag = val;
    return val;
  } catch {
    manualOfflineRuntimeFlag = false;
    return false;
  }
}

export function saveManualOffline(enabled) {
  const next = Boolean(enabled);
  manualOfflineRuntimeFlag = next;
  try {
    localStorage.setItem(OFFLINE_MANUAL_STORAGE_KEY, next ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
  return next;
}

export function isManualOfflineActive() {
  return loadManualOffline();
}

export function createOfflineError(message, code = 'OFFLINE_BLOCKED') {
  const err = new Error(message);
  err.code = code;
  err.isOfflineError = true;
  if (code === 'OFFLINE_TIMEOUT') {
    err.isTimeout = true;
  }
  return err;
}

export function isNetworkOrTimeoutError(err) {
  if (!err) return false;
  if (err.isTimeout || err.isOfflineError || err.code === 'OFFLINE_TIMEOUT') return true;
  if (err.name === 'AbortError') return true;
  const msg = String(err.message || err).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('timed out') ||
    msg.includes('err_internet_disconnected')
  );
}

let dbPromise = null;

function openOfflineDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'profileId' });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGet(storeName, key) {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(storeName, value) {
  const db = await openOfflineDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(value);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(storeName, key) {
  const db = await openOfflineDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Loads the persisted IndexedDB snapshot for a specific profile.
 */
export async function loadProfileSnapshot(profileId = MAIN_PROFILE_ID) {
  const cleanId = profileId || MAIN_PROFILE_ID;
  const record = await idbGet(SNAPSHOT_STORE, cleanId);
  if (!record || typeof record !== 'object') return null;
  return record;
}

/**
 * Saves the complete profile snapshot (items, looks, plannedLooks, wearHistory,
 * travelCloset data, lastWeather, sync timestamps, and pending queue counters) into IndexedDB.
 */
export async function saveProfileSnapshot(profileId = MAIN_PROFILE_ID, snapshotPatch = {}) {
  const cleanId = profileId || MAIN_PROFILE_ID;
  const existing = (await idbGet(SNAPSHOT_STORE, cleanId)) || {};
  const nextRecord = {
    ...existing,
    ...snapshotPatch,
    profileId: cleanId,
    updatedAt: new Date().toISOString(),
  };
  await idbPut(SNAPSHOT_STORE, nextRecord);
  return nextRecord;
}

export async function deleteProfileSnapshot(profileId) {
  if (!profileId || profileId === MAIN_PROFILE_ID) return false;
  return idbDelete(SNAPSHOT_STORE, profileId);
}

/**
 * Saves/loads the multi-profile registry inside IndexedDB as an offline mirror.
 */
export async function saveProfilesMetaSnapshot(profiles) {
  if (!Array.isArray(profiles)) return false;
  return idbPut(META_STORE, {
    key: 'profiles',
    profiles,
    updatedAt: new Date().toISOString(),
  });
}

export async function loadProfilesMetaSnapshot() {
  const rec = await idbGet(META_STORE, 'profiles');
  return Array.isArray(rec?.profiles) ? rec.profiles : null;
}

/**
 * Saves/loads cached weather per city in IndexedDB (with localStorage fallback mirror).
 */
function getWeatherLocalStorageKey(cityId) {
  return `e_wardrobe_weather_cache_v1_${cityId || 'hongkong'}`;
}

export async function saveCachedWeather(cityId, weatherData) {
  if (!cityId || !weatherData || typeof weatherData !== 'object') return false;
  const stamped = {
    ...weatherData,
    cityId,
    fetchedAtIso: weatherData.fetchedAtIso || new Date().toISOString(),
    fetchedAt:
      weatherData.fetchedAt ||
      new Date().toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit' }),
  };
  try {
    localStorage.setItem(getWeatherLocalStorageKey(cityId), JSON.stringify(stamped));
  } catch {
    // ignore
  }
  return idbPut(META_STORE, {
    key: `weather:${cityId}`,
    weather: stamped,
    fetchedAtIso: stamped.fetchedAtIso,
  });
}

export function loadCachedWeatherSync(cityId) {
  try {
    const raw = localStorage.getItem(getWeatherLocalStorageKey(cityId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.temp === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

export async function loadCachedWeather(cityId) {
  const rec = await idbGet(META_STORE, `weather:${cityId || 'hongkong'}`);
  if (rec?.weather && typeof rec.weather.temp === 'number') {
    return rec.weather;
  }
  return loadCachedWeatherSync(cityId);
}

/**
 * Collects unique cacheable http(s) garment thumbnail / lookbook cover URLs for a profile.
 */
export function collectCacheableImageUrls(items = [], savedOotds = []) {
  const seen = new Set();
  const urls = [];

  const pushUrl = (raw) => {
    if (typeof raw !== 'string') return;
    const trimmed = raw.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) return;
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    urls.push(trimmed);
  };

  // Prioritize primary thumbnails first so wardrobe wall & canvas render offline fastest
  for (const item of Array.isArray(items) ? items : []) {
    pushUrl(item?.mainImage);
  }
  for (const item of Array.isArray(items) ? items : []) {
    pushUrl(item?.backImage);
  }
  for (const ootd of Array.isArray(savedOotds) ? savedOotds : []) {
    pushUrl(ootd?.coverImage);
  }
  return urls;
}

/**
 * Caches a single remote image URL into Cache API bucket `e-wardrobe-images-v1`.
 * Handles CORS gracefully (tries cors first, falls back to no-cors opaque response).
 * Never caches failed (4xx/5xx) responses.
 */
export async function cacheSingleImageUrl(url, { timeoutMs = 8000 } = {}) {
  if (typeof caches === 'undefined' || !url || !/^https?:\/\//i.test(url)) {
    return { ok: false, skipped: true };
  }
  if (isManualOfflineActive() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { ok: false, skipped: true };
  }

  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const existing = await cache.match(url);
    if (existing) {
      return { ok: true, already: true };
    }

    const tryFetch = async (mode) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          mode,
          credentials: 'omit',
          signal: controller.signal,
        });
        clearTimeout(timer);
        return res;
      } catch (err) {
        clearTimeout(timer);
        throw err;
      }
    };

    let response = null;
    try {
      response = await tryFetch('cors');
    } catch {
      // Cross-origin server without CORS headers -> safely store opaque response via no-cors
      response = await tryFetch('no-cors');
    }

    if (response && (response.ok || response.type === 'opaque')) {
      await cache.put(url, response.clone());
      return { ok: true, already: false };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

/**
 * Background / on-demand thumbnail preloader with bounded concurrency (default 3).
 */
export async function preloadProfileImages(
  urls = [],
  { concurrency = 3, shouldAbort, onProgress } = {}
) {
  const uniqueUrls = Array.isArray(urls) ? urls.filter(Boolean) : [];
  const total = uniqueUrls.length;
  if (total === 0 || typeof caches === 'undefined') {
    const count = await getCachedImageCount();
    return { total: 0, cachedCount: count, newlyCached: 0, failedCount: 0, aborted: false };
  }

  const maxWorkers = Math.max(1, Math.min(4, Number(concurrency) || 3));
  let cursor = 0;
  let processed = 0;
  let newlyCached = 0;
  let failedCount = 0;
  let aborted = false;

  const worker = async () => {
    while (cursor < total) {
      if (
        shouldAbort?.() ||
        isManualOfflineActive() ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        aborted = true;
        return;
      }
      const idx = cursor++;
      const url = uniqueUrls[idx];
      const res = await cacheSingleImageUrl(url);
      processed += 1;
      if (res.ok && !res.already) {
        newlyCached += 1;
      } else if (!res.ok && !res.skipped) {
        failedCount += 1;
      }
      onProgress?.({ processed, total, newlyCached, failedCount });
    }
  };

  const workers = Array.from({ length: Math.min(maxWorkers, total) }, () => worker());
  await Promise.all(workers);

  const cachedCount = await getCachedImageCount();
  return { total, cachedCount, newlyCached, failedCount, aborted };
}

export async function getCachedImageCount() {
  if (typeof caches === 'undefined') return 0;
  try {
    const hasBucket = await caches.has(IMAGE_CACHE_NAME);
    if (!hasBucket) return 0;
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

/**
 * Clears ONLY offline image & static PWA caches (Cache API).
 * Strictly preserves IndexedDB snapshots, pending sync queues, localStorage, and cloud data.
 */
export async function clearOfflineCaches() {
  if (typeof caches === 'undefined') {
    return { ok: true, deletedCaches: 0 };
  }
  try {
    const names = await caches.keys();
    let deletedCaches = 0;
    for (const name of names) {
      if (name === IMAGE_CACHE_NAME || name.startsWith(STATIC_CACHE_PREFIX)) {
        const deleted = await caches.delete(name);
        if (deleted) deletedCaches += 1;
      }
    }
    return { ok: true, deletedCaches };
  } catch (err) {
    return { ok: false, error: err?.message || '清除快取失敗' };
  }
}
