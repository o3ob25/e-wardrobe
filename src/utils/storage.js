import {
  ALL_INITIAL_WARDROBE_ITEMS,
  AUTO_APPEND_WARDROBE_ITEMS,
  DEFAULT_SAVED_OOTDS,
  DEFAULT_TRIPS,
  INITIAL_CANVAS_ITEMS,
} from '../data/defaultWardrobe';
import {
  ENV_GEMINI_API_KEY,
  ENV_GEMINI_MODEL,
  ENV_GEMINI_LITE_MODEL,
  ENV_OPENAI_API_KEY,
} from './supabaseClient';
import { MAIN_PROFILE_ID } from './profiles';
import {
  resolvePlannedLooksFromPayload,
  normalizePlannedLooksList,
} from './plannedLooks';
import { normalizeWearHistoryList } from './wearHistory';
import {
  ensureItemsHaveSeasons,
  resetItemsToDefaultWardrobeBins,
  VALID_SEASON_MODES,
  VALID_WARDROBE_BINS,
} from './seasons';
import {
  ensureItemBrandField,
  migrateItemsBrandSplit,
  splitBrandFromItemName,
} from './brands';
import {
  ensureItemTaxonomy,
  migrateItemsTaxonomy,
} from './taxonomy';
import { ensureItemsHaveCodes, THICKNESS_OPTIONS, isPantsItem } from './itemMeta';
import { normalizeTravelData } from './travelCloset';

export const STORAGE_KEY = 'e_wardrobe_data_v1';
export const DEFAULT_START_TAB_KEY = 'e_wardrobe_default_start_tab';
export const AI_PROVIDER_PREF_KEY_PREFIX = 'e_wardrobe_ai_provider_v1';
export const DEFAULT_GEMINI_MODEL = ENV_GEMINI_MODEL || 'gemini-3.8-flash';
export const DEFAULT_GEMINI_LITE_MODEL = ENV_GEMINI_LITE_MODEL || '';
export const VALID_GEMINI_THINKING_LEVELS = new Set(['default', 'medium', 'low']);
export const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';
export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
export const DEFAULT_AI_PROVIDER =
  ENV_GEMINI_API_KEY && !ENV_OPENAI_API_KEY ? 'gemini' : 'openai';

const VALID_AI_PROVIDERS = new Set(['gemini', 'openai']);
const VALID_DEFAULT_START_TABS = new Set(['wardrobe', 'canvas']);

export function loadDefaultStartTab() {
  try {
    const val = localStorage.getItem(DEFAULT_START_TAB_KEY);
    return VALID_DEFAULT_START_TABS.has(val) ? val : 'wardrobe';
  } catch {
    return 'wardrobe';
  }
}

export function saveDefaultStartTab(tab) {
  const safeTab = VALID_DEFAULT_START_TABS.has(tab) ? tab : 'wardrobe';
  try {
    localStorage.setItem(DEFAULT_START_TAB_KEY, safeTab);
  } catch {
    // ignore storage quota errors
  }
  return safeTab;
}

export function sanitizeGeminiModelId(model) {
  const raw = String(model || '').trim();
  if (!raw) return DEFAULT_GEMINI_MODEL;
  if (/^gemini-(?:1\.[05].*|2\.0-flash(?:-exp|-lite)?|pro)$/i.test(raw)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return raw;
}

export function sanitizeGeminiThinkingLevel(level) {
  const raw = String(level || '').trim().toLowerCase();
  return VALID_GEMINI_THINKING_LEVELS.has(raw) ? raw : 'default';
}

export function getAiProviderPrefKey(profileId = MAIN_PROFILE_ID) {
  const cleanId = profileId || MAIN_PROFILE_ID;
  return `${AI_PROVIDER_PREF_KEY_PREFIX}_${cleanId}`;
}

export function saveAiProviderPreference(profileId = MAIN_PROFILE_ID, provider) {
  if (!VALID_AI_PROVIDERS.has(provider)) return;
  try {
    localStorage.setItem(getAiProviderPrefKey(profileId), provider);
  } catch {
    // ignore storage quota errors
  }
}

export function loadAiProviderPreference(profileId = MAIN_PROFILE_ID) {
  try {
    const val = localStorage.getItem(getAiProviderPrefKey(profileId));
    return VALID_AI_PROVIDERS.has(val) ? val : null;
  } catch {
    return null;
  }
}

const VALID_SORT_MODES = ['custom', 'layer', 'newest', 'oldest', 'color', 'brand'];

export function getStorageKeyForProfile(profileId = MAIN_PROFILE_ID) {
  if (!profileId || profileId === MAIN_PROFILE_ID) {
    return STORAGE_KEY;
  }
  return `${STORAGE_KEY}_${profileId}`;
}

export function deleteProfileLocalData(profileId) {
  if (!profileId || profileId === MAIN_PROFILE_ID) return;
  try {
    localStorage.removeItem(getStorageKeyForProfile(profileId));
  } catch {
    // ignore
  }
}

/**
 * Non-destructively appends any missing items from AUTO_APPEND_WARDROBE_ITEMS
 * (matched by normalized name) without modifying or overwriting existing items.
 * Only applies to the primary `samuel_main_wardrobe` profile.
 */
export function mergeNewPurchaseItems(
  existingItems,
  dismissedSeedNames = [],
  profileId = MAIN_PROFILE_ID
) {
  if (profileId !== MAIN_PROFILE_ID) {
    return { items: existingItems || [], addedCount: 0 };
  }
  const existingNames = new Set();
  for (const it of existingItems) {
    const rawN = String(it.name || '').trim().toLowerCase();
    const fullN = `${String(it.brand || '').trim()} ${String(it.name || '').trim()}`
      .trim()
      .toLowerCase();
    if (rawN) existingNames.add(rawN);
    if (fullN) existingNames.add(fullN);
  }
  const dismissedSet = new Set(
    (dismissedSeedNames || []).map((n) => String(n || '').trim().toLowerCase())
  );
  const existingIds = new Set(existingItems.map((it) => it.id));

  const toAppend = [];
  for (const candidate of AUTO_APPEND_WARDROBE_ITEMS) {
    const normFull = candidate.name.trim().toLowerCase();
    const splitCandidate = splitBrandFromItemName(candidate.name, candidate.brand || '');
    const normSplit = splitCandidate.name.trim().toLowerCase();

    const alreadyPresent =
      existingIds.has(candidate.id) ||
      existingNames.has(normFull) ||
      existingNames.has(normSplit) ||
      dismissedSet.has(normFull) ||
      dismissedSet.has(normSplit);

    if (!alreadyPresent) {
      const uniqueId = existingIds.has(candidate.id)
        ? `${candidate.id}-${Date.now()}`
        : candidate.id;
      toAppend.push({
        ...candidate,
        id: uniqueId,
        brand: splitCandidate.brand,
        name: splitCandidate.name,
      });
      existingNames.add(normFull);
      existingNames.add(normSplit);
      existingIds.add(uniqueId);
    }
  }

  return {
    items: toAppend.length > 0 ? [...existingItems, ...toAppend] : existingItems,
    addedCount: toAppend.length,
  };
}

export function getDefaultAppData(profileId = MAIN_PROFILE_ID) {
  const isMain = !profileId || profileId === MAIN_PROFILE_ID;
  const seededItems = isMain
    ? ensureItemsHaveCodes(
        migrateItemsTaxonomy(
          migrateItemsBrandSplit(ensureItemsHaveSeasons(ALL_INITIAL_WARDROBE_ITEMS)).items
        ).items
      )
    : [];
  const defaultOotds = isMain ? DEFAULT_SAVED_OOTDS : [];
  const travelInit = normalizeTravelData({
    trips: isMain
      ? DEFAULT_TRIPS
      : [
          {
            id: `trip-${Date.now()}`,
            name: '我的旅行執篋清單',
            location: '自由行',
            startDate: new Date().toISOString().slice(0, 10),
            endDate: new Date().toISOString().slice(0, 10),
            expectedTemp: '',
            notes: '',
          },
        ],
    items: seededItems,
    savedOotds: defaultOotds,
  });
  return {
    version: 1,
    items: seededItems,
    savedOotds: defaultOotds,
    trips: travelInit.trips,
    trip_items: travelInit.trip_items,
    ootd_logs: travelInit.ootd_logs,
    plannedLooks: [],
    wearHistory: [],
    aiWornLibrary: [],
    canvasItems: isMain ? INITIAL_CANVAS_ITEMS : [],
    aiProvider: DEFAULT_AI_PROVIDER,
    geminiApiKey: ENV_GEMINI_API_KEY || '',
    geminiModel: DEFAULT_GEMINI_MODEL,
    geminiLiteModel: DEFAULT_GEMINI_LITE_MODEL,
    geminiThinkingLevel: 'default',
    fetchedGeminiModels: [],
    openaiApiKey: ENV_OPENAI_API_KEY || '',
    openaiBaseUrl: DEFAULT_OPENAI_BASE_URL,
    openaiModel: DEFAULT_OPENAI_MODEL,
    selectedCity: 'hongkong',
    scenarioText: '',
    wardrobeSortBy: 'custom',
    wardrobeSeasonMode: 'all',
    isAcIndoorMode: false,
    brandMigrationDone: true,
    taxonomyMigrationDone: true,
    seasonalBinResetV1Done: true,
    pinnedItemIds: [],
    dismissedSeedNames: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadAppData(profileId = MAIN_PROFILE_ID) {
  const key = getStorageKeyForProfile(profileId);
  const isMain = !profileId || profileId === MAIN_PROFILE_ID;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const defaults = getDefaultAppData(profileId);
      saveAppData(defaults, profileId);
      return { ...defaults, _newlySeededCount: 0 };
    }
    const parsed = JSON.parse(raw);
    const defaults = getDefaultAppData(profileId);

    const baseItems = Array.isArray(parsed.items)
      ? isMain && parsed.items.length === 0
        ? defaults.items
        : parsed.items
      : defaults.items;
    const dismissedSeedNames = Array.isArray(parsed.dismissedSeedNames)
      ? parsed.dismissedSeedNames
      : [];

    const { items: mergedItems, addedCount } = mergeNewPurchaseItems(
      baseItems,
      dismissedSeedNames,
      profileId
    );
    const seasonedItems = ensureItemsHaveSeasons(mergedItems);

    // One-time brand/name auto-split migration for existing localStorage data
    const alreadyBrandMigrated = Boolean(parsed.brandMigrationDone);
    let brandProcessedItems = seasonedItems;
    let brandSplitCount = 0;

    if (!alreadyBrandMigrated) {
      const migrated = migrateItemsBrandSplit(seasonedItems);
      brandProcessedItems = migrated.items;
      brandSplitCount = migrated.splitCount;
    } else {
      brandProcessedItems = seasonedItems.map(ensureItemBrandField);
    }

    // Automatic 2-tier taxonomy migration (fills missing `sub_category` & splits legacy `配件` -> `袋款`/`配飾`)
    const { items: taxonomyItems, migratedCount: taxonomyMigratedCount } =
      migrateItemsTaxonomy(brandProcessedItems);
    const alreadyTaxonomyMigrated = Boolean(parsed.taxonomyMigrationDone);

    // One-time seasonal bin reset (clears prior manual overrides & applies autumn/winter accessory rules)
    const alreadySeasonalBinReset = Boolean(parsed.seasonalBinResetV1Done);
    const seasonalItems = alreadySeasonalBinReset
      ? taxonomyItems
      : resetItemsToDefaultWardrobeBins(taxonomyItems);

    // Ensure immutable short codes (`item_code`) & optional material/thickness defaults (zero-destructive)
    const finalItems = ensureItemsHaveCodes(seasonalItems);

    const savedOotdsHydrated = Array.isArray(parsed.savedOotds)
      ? parsed.savedOotds
      : defaults.savedOotds;
    const travelNormalized = normalizeTravelData({
      trips: Array.isArray(parsed.trips) && parsed.trips.length > 0 ? parsed.trips : defaults.trips,
      trip_items: Array.isArray(parsed.trip_items) ? parsed.trip_items : null,
      ootd_logs: Array.isArray(parsed.ootd_logs) ? parsed.ootd_logs : null,
      items: finalItems,
      savedOotds: savedOotdsHydrated,
    });

    const hydrated = {
      ...defaults,
      ...parsed,
      items: finalItems,
      savedOotds: savedOotdsHydrated,
      trips: travelNormalized.trips,
      trip_items: travelNormalized.trip_items,
      ootd_logs: travelNormalized.ootd_logs,
      plannedLooks: resolvePlannedLooksFromPayload(parsed),
      wearHistory: normalizeWearHistoryList(parsed.wearHistory),
      aiWornLibrary: Array.isArray(parsed.aiWornLibrary) ? parsed.aiWornLibrary : [],
      canvasItems: Array.isArray(parsed.canvasItems) ? parsed.canvasItems : defaults.canvasItems,
      aiProvider:
        loadAiProviderPreference(profileId) ||
        (VALID_AI_PROVIDERS.has(parsed.aiProvider) ? parsed.aiProvider : DEFAULT_AI_PROVIDER),
      geminiApiKey:
        typeof parsed.geminiApiKey === 'string' && parsed.geminiApiKey.trim()
          ? parsed.geminiApiKey.trim()
          : ENV_GEMINI_API_KEY || '',
      geminiModel: sanitizeGeminiModelId(parsed.geminiModel),
      geminiLiteModel:
        typeof parsed.geminiLiteModel === 'string'
          ? parsed.geminiLiteModel.trim()
          : DEFAULT_GEMINI_LITE_MODEL,
      geminiThinkingLevel: sanitizeGeminiThinkingLevel(parsed.geminiThinkingLevel),
      fetchedGeminiModels: Array.isArray(parsed.fetchedGeminiModels)
        ? parsed.fetchedGeminiModels
        : [],
      openaiApiKey:
        typeof parsed.openaiApiKey === 'string' && parsed.openaiApiKey.trim()
          ? parsed.openaiApiKey.trim()
          : ENV_OPENAI_API_KEY || '',
      openaiBaseUrl:
        typeof parsed.openaiBaseUrl === 'string' && parsed.openaiBaseUrl.trim()
          ? parsed.openaiBaseUrl.trim()
          : DEFAULT_OPENAI_BASE_URL,
      openaiModel:
        typeof parsed.openaiModel === 'string' && parsed.openaiModel.trim()
          ? parsed.openaiModel.trim()
          : DEFAULT_OPENAI_MODEL,
      selectedCity: parsed.selectedCity === 'fukuoka' ? 'fukuoka' : 'hongkong',
      scenarioText: typeof parsed.scenarioText === 'string' ? parsed.scenarioText : '',
      wardrobeSortBy: VALID_SORT_MODES.includes(parsed.wardrobeSortBy)
        ? parsed.wardrobeSortBy
        : 'custom',
      wardrobeSeasonMode: VALID_SEASON_MODES.has(parsed.wardrobeSeasonMode)
        ? parsed.wardrobeSeasonMode
        : 'all',
      isAcIndoorMode: Boolean(parsed.isAcIndoorMode),
      brandMigrationDone: true,
      taxonomyMigrationDone: true,
      seasonalBinResetV1Done: true,
      pinnedItemIds: Array.isArray(parsed.pinnedItemIds)
        ? parsed.pinnedItemIds.map(String)
        : [],
      dismissedSeedNames,
    };

    if (
      addedCount > 0 ||
      !alreadyBrandMigrated ||
      !alreadyTaxonomyMigrated ||
      !alreadySeasonalBinReset ||
      taxonomyMigratedCount > 0
    ) {
      saveAppData(hydrated, profileId);
    }

    return {
      ...hydrated,
      _newlySeededCount: addedCount,
      _brandSplitCount: brandSplitCount,
      _taxonomyMigratedCount: taxonomyMigratedCount,
    };
  } catch (err) {
    console.warn('[E-WARDROBE] Failed to read localStorage, falling back to defaults:', err);
    return { ...getDefaultAppData(profileId), _newlySeededCount: 0 };
  }
}

export function saveAppData(data, profileId = MAIN_PROFILE_ID) {
  const key = getStorageKeyForProfile(profileId);
  try {
    const payload = {
      ...data,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    console.error('[E-WARDROBE] Failed to save to localStorage:', err);
    return {
      ok: false,
      error:
        err?.name === 'QuotaExceededError'
          ? '瀏覽器儲存空間已滿，建議先匯出 JSON 備份或減少高解析度圖片數量。'
          : '儲存資料時發生錯誤，建議立即匯出 JSON 備份。',
    };
  }
}

export function exportBackupJson(data, profileMeta = null) {
  const profileId = profileMeta?.id || MAIN_PROFILE_ID;
  const profileName = profileMeta?.name || 'Samuel';
  const payload = {
    app: 'E-WARDROBE',
    profileId,
    profileName,
    storageKey: getStorageKeyForProfile(profileId),
    exportedAt: new Date().toISOString(),
    version: 1,
    data: {
      items: data.items,
      savedOotds: data.savedOotds,
      trips: data.trips,
      trip_items: Array.isArray(data.trip_items) ? data.trip_items : [],
      ootd_logs: Array.isArray(data.ootd_logs) ? data.ootd_logs : [],
      plannedLooks: normalizePlannedLooksList(data.plannedLooks),
      wearHistory: normalizeWearHistoryList(data.wearHistory),
      ...(Array.isArray(data.aiWornLibrary) && data.aiWornLibrary.length > 0
        ? { aiWornLibrary: data.aiWornLibrary }
        : {}),
      canvasItems: data.canvasItems,
      aiProvider: VALID_AI_PROVIDERS.has(data.aiProvider)
        ? data.aiProvider
        : DEFAULT_AI_PROVIDER,
      geminiApiKey: data.geminiApiKey || '',
      geminiModel: data.geminiModel || DEFAULT_GEMINI_MODEL,
      geminiLiteModel: typeof data.geminiLiteModel === 'string' ? data.geminiLiteModel.trim() : '',
      geminiThinkingLevel: sanitizeGeminiThinkingLevel(data.geminiThinkingLevel),
      fetchedGeminiModels: Array.isArray(data.fetchedGeminiModels)
        ? data.fetchedGeminiModels
        : [],
      openaiApiKey: data.openaiApiKey || '',
      openaiBaseUrl: data.openaiBaseUrl || DEFAULT_OPENAI_BASE_URL,
      openaiModel: data.openaiModel || DEFAULT_OPENAI_MODEL,
      selectedCity: data.selectedCity,
      scenarioText: data.scenarioText,
      wardrobeSortBy: data.wardrobeSortBy || 'custom',
      wardrobeSeasonMode: VALID_SEASON_MODES.has(data.wardrobeSeasonMode)
        ? data.wardrobeSeasonMode
        : 'all',
      isAcIndoorMode: Boolean(data.isAcIndoorMode),
      brandMigrationDone: Boolean(data.brandMigrationDone),
      taxonomyMigrationDone: Boolean(data.taxonomyMigrationDone),
      seasonalBinResetV1Done: Boolean(data.seasonalBinResetV1Done),
      pinnedItemIds: Array.isArray(data.pinnedItemIds) ? data.pinnedItemIds : [],
      dismissedSeedNames: Array.isArray(data.dismissedSeedNames)
        ? data.dismissedSeedNames
        : [],
    },
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const safeSlug = profileName.replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, '').slice(0, 16) || 'wardrobe';
  const a = document.createElement('a');
  a.href = url;
  a.download = `e-wardrobe-${safeSlug}-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseBackupJson(rawText) {
  const parsed = JSON.parse(rawText);
  const source = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;

  if (!source || !Array.isArray(source.items)) {
    throw new Error('JSON 檔案格式不正確，找不到衣櫃單品資料 (items)。');
  }

  const sanitizedItems = ensureItemsHaveCodes(
    ensureItemsHaveSeasons(
      source.items.map((item, idx) =>
        ensureItemTaxonomy({
          id: item.id || `imported-${Date.now()}-${idx}`,
          ...(typeof item.item_code === 'string' && item.item_code.trim()
            ? { item_code: item.item_code.trim().toUpperCase() }
            : {}),
          brand: typeof item.brand === 'string' ? item.brand.trim() : '',
          name: String(item.name || '未命名單品'),
          category: typeof item.category === 'string' ? item.category : '上衣',
          ...(typeof item.sub_category === 'string' && item.sub_category.trim()
            ? { sub_category: item.sub_category.trim() }
            : {}),
          color: String(item.color || '未指定'),
          ...(typeof item.material === 'string' && item.material.trim()
            ? { material: item.material.trim() }
            : {}),
          ...(typeof item.thickness === 'string' && THICKNESS_OPTIONS.includes(item.thickness.trim())
            ? { thickness: item.thickness.trim() }
            : {}),
          ...(typeof item.reserved_note === 'string' ? { reserved_note: item.reserved_note.trim() } : {}),
          ...(typeof item.reserved_date === 'string' ? { reserved_date: item.reserved_date.trim() } : {}),
          ...(isPantsItem(item) && item.noBeltRequired === true
            ? { noBeltRequired: true }
            : {}),
          tempRange: String(item.tempRange || '全年'),
          fit: String(item.fit || '標準'),
          tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
          ...(Array.isArray(item.seasons) ? { seasons: item.seasons } : {}),
          ...(VALID_WARDROBE_BINS.has(item.wardrobeBin) ? { wardrobeBin: item.wardrobeBin } : {}),
          productUrl: String(item.productUrl || ''),
          mainImage: String(item.mainImage || ''),
          ...(item.originalImage ? { originalImage: String(item.originalImage) } : {}),
          ...(item.backImage ? { backImage: String(item.backImage) } : {}),
          ...(item.backOriginalImage ? { backOriginalImage: String(item.backOriginalImage) } : {}),
          inspoImages: Array.isArray(item.inspoImages) ? item.inspoImages.map(String) : [],
          ...(item.collarAnchor &&
          typeof item.collarAnchor.x === 'number' &&
          typeof item.collarAnchor.y === 'number'
            ? { collarAnchor: { x: item.collarAnchor.x, y: item.collarAnchor.y } }
            : {}),
          ...(typeof item.shoulderWidthRatio === 'number'
            ? { shoulderWidthRatio: item.shoulderWidthRatio }
            : {}),
          ...(item.createdAt ? { createdAt: item.createdAt } : {}),
        })
      )
    )
  );

  const restoredOotds = Array.isArray(source.savedOotds) ? source.savedOotds : [];
  const restoredTravel = normalizeTravelData({
    trips: Array.isArray(source.trips) && source.trips.length > 0 ? source.trips : DEFAULT_TRIPS,
    trip_items: Array.isArray(source.trip_items) ? source.trip_items : null,
    ootd_logs: Array.isArray(source.ootd_logs) ? source.ootd_logs : null,
    items: sanitizedItems,
    savedOotds: restoredOotds,
  });

  return {
    items: sanitizedItems,
    savedOotds: restoredOotds,
    trips: restoredTravel.trips,
    trip_items: restoredTravel.trip_items,
    ootd_logs: restoredTravel.ootd_logs,
    plannedLooks: resolvePlannedLooksFromPayload(source),
    wearHistory: normalizeWearHistoryList(source.wearHistory),
    aiWornLibrary: Array.isArray(source.aiWornLibrary) ? source.aiWornLibrary : [],
    canvasItems: Array.isArray(source.canvasItems) ? source.canvasItems : [],
    aiProvider: VALID_AI_PROVIDERS.has(source.aiProvider)
      ? source.aiProvider
      : DEFAULT_AI_PROVIDER,
    geminiApiKey: typeof source.geminiApiKey === 'string' ? source.geminiApiKey.trim() : '',
    geminiModel: sanitizeGeminiModelId(source.geminiModel),
    geminiLiteModel:
      typeof source.geminiLiteModel === 'string' ? source.geminiLiteModel.trim() : '',
    geminiThinkingLevel: sanitizeGeminiThinkingLevel(source.geminiThinkingLevel),
    fetchedGeminiModels: Array.isArray(source.fetchedGeminiModels)
      ? source.fetchedGeminiModels
      : [],
    openaiApiKey: typeof source.openaiApiKey === 'string' ? source.openaiApiKey.trim() : '',
    openaiBaseUrl:
      typeof source.openaiBaseUrl === 'string' && source.openaiBaseUrl.trim()
        ? source.openaiBaseUrl.trim()
        : DEFAULT_OPENAI_BASE_URL,
    openaiModel:
      typeof source.openaiModel === 'string' && source.openaiModel.trim()
        ? source.openaiModel.trim()
        : DEFAULT_OPENAI_MODEL,
    selectedCity: source.selectedCity === 'fukuoka' ? 'fukuoka' : 'hongkong',
    scenarioText: typeof source.scenarioText === 'string' ? source.scenarioText : '',
    wardrobeSortBy: VALID_SORT_MODES.includes(source.wardrobeSortBy)
      ? source.wardrobeSortBy
      : 'custom',
    wardrobeSeasonMode: VALID_SEASON_MODES.has(source.wardrobeSeasonMode)
      ? source.wardrobeSeasonMode
      : 'all',
    isAcIndoorMode: Boolean(source.isAcIndoorMode),
    brandMigrationDone:
      typeof source.brandMigrationDone === 'boolean' ? source.brandMigrationDone : true,
    taxonomyMigrationDone: true,
    seasonalBinResetV1Done:
      typeof source.seasonalBinResetV1Done === 'boolean' ? source.seasonalBinResetV1Done : true,
    pinnedItemIds: Array.isArray(source.pinnedItemIds)
      ? source.pinnedItemIds.map(String)
      : [],
    dismissedSeedNames: Array.isArray(source.dismissedSeedNames)
      ? source.dismissedSeedNames
      : [],
  };
}
