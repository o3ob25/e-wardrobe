import React, { useState, useEffect, useCallback, useRef } from 'react';
import TopNav from './components/TopNav';
import WardrobePanel from './components/WardrobePanel';
import CanvasStudio from './components/CanvasStudio';
import AiStylistPanel from './components/AiStylistPanel';
import MobileBottomNav from './components/MobileBottomNav';
import AddItemModal from './components/AddItemModal';
import ItemDetailModal from './components/ItemDetailModal';
import LookbookTravelModal from './components/LookbookTravelModal';
import SaveOotdModal from './components/SaveOotdModal';
import ProfileSelectorScreen from './components/ProfileSelectorScreen';
import SettingsModal from './components/SettingsModal';
import ApiSettingsModal from './components/ApiSettingsModal';
import TravelClosetPanel from './components/TravelClosetPanel';
import CatalogView from './components/CatalogView';
import PlannedLookFormModal from './components/PlannedLookFormModal';
import WearHistoryFormModal from './components/WearHistoryFormModal';
import {
  ensureItemsHaveCodes,
  findItemByCodeOrId,
  normalizeItemCode,
} from './utils/itemMeta';
import {
  normalizeTravelData,
  getTripGarments,
  computeTripUsageStats,
} from './utils/travelCloset';
import {
  loadPlannedExpiryMode,
  savePlannedExpiryMode,
  resolvePlannedLooksFromPayload,
  normalizePlannedLook,
  createPlannedLook,
  pruneExpiredPlannedLooks,
  removeAllExpiredPlannedLooks,
  formatMonthDay,
} from './utils/plannedLooks';
import {
  getLocalTodayDateStr,
  normalizeWearHistoryEntry,
  normalizeWearHistoryList,
  normalizePeopleTags,
  collectKnownPeopleFromHistory,
  createWearHistoryEntry,
  buildLastWornMap,
  formatWearHistoryWeatherSummary,
} from './utils/wearHistory';
import {
  parseStudioUrlParams,
  buildCanvasShareUrl,
  formatOutfitPlainText,
} from './utils/canvasShare';
import {
  loadAppData,
  saveAppData,
  exportBackupJson,
  parseBackupJson,
  mergeNewPurchaseItems,
  deleteProfileLocalData,
  DEFAULT_AI_PROVIDER,
  DEFAULT_GEMINI_MODEL,
  saveAiProviderPreference,
  loadAiProviderPreference,
  sanitizeGeminiModelId,
  loadDefaultStartTab,
  saveDefaultStartTab,
} from './utils/storage';
import {
  MAIN_PROFILE_ID,
  loadLocalProfiles,
  saveLocalProfiles,
  normalizeProfilesList,
  createProfileObject,
  normalizePinCode,
  loadAutoEnterLastProfile,
  saveAutoEnterLastProfile,
  loadLastProfileId,
  saveLastProfileId,
  clearLastProfileId,
  resolveAutoEnterProfileId,
} from './utils/profiles';
import {
  ensureItemsHaveSeasons,
  resetItemsToDefaultWardrobeBins,
  VALID_SEASON_MODES,
} from './utils/seasons';
import { ensureItemBrandField, migrateItemsBrandSplit } from './utils/brands';
import { migrateItemsTaxonomy } from './utils/taxonomy';
import { fetchCityWeather, CITIES } from './utils/weather';
import { reorderItemsById } from './utils/wardrobeSort';
import SyncConflictModal from './components/SyncConflictModal';
import {
  isSupabaseConfigured,
  ENV_GEMINI_API_KEY,
  ENV_OPENAI_API_KEY,
  fetchCloudWardrobe,
  fetchCloudWardrobeMeta,
  pushCloudWardrobe,
  deleteCloudWardrobe,
  fetchCloudProfiles,
  pushCloudProfiles,
} from './utils/supabaseClient';
import {
  loadManualOffline,
  saveManualOffline,
  loadProfileSnapshot,
  saveProfileSnapshot,
  deleteProfileSnapshot,
  saveProfilesMetaSnapshot,
  loadProfilesMetaSnapshot,
  loadCachedWeatherSync,
  loadCachedWeather,
  saveCachedWeather,
  collectCacheableImageUrls,
  preloadProfileImages,
  getCachedImageCount,
  clearOfflineCaches,
  isNetworkOrTimeoutError,
  WEAK_SIGNAL_TIMEOUT_MS,
} from './utils/offlineStore';
import {
  isProfileUnlocked,
  lockProfileSession,
  clearAllProfileUnlocks,
} from './utils/authLock';
import {
  DEFAULT_OPENAI_BASE_URL,
  DEFAULT_OPENAI_MODEL,
  runAutoOutfitWithFallback,
  layoutOutfitItemsOnCanvas,
  getProportionSlotForGarment,
  recordRecommendationHistory,
} from './utils/stylistEngine';

export default function App() {
  const initialUrlParamsRef = useRef(null);
  if (!initialUrlParamsRef.current) {
    initialUrlParamsRef.current = parseStudioUrlParams(
      typeof window !== 'undefined' ? window.location.search : ''
    );
  }
  const initialUrlParams = initialUrlParamsRef.current;

  const [profiles, setProfiles] = useState(() => loadLocalProfiles());
  const [profilesLoading, setProfilesLoading] = useState(false);
  const [autoEnterLastProfile, setAutoEnterLastProfile] = useState(() =>
    loadAutoEnterLastProfile()
  );
  const [activeProfileId, setActiveProfileId] = useState(() => {
    const wantsDirectOpen =
      Boolean(initialUrlParams.view) || initialUrlParams.canvasCodes.length > 0;
    const list = loadLocalProfiles();
    if (wantsDirectOpen) {
      const main = list.find((p) => p.id === MAIN_PROFILE_ID) || list[0];
      if (!main) return null;
      // Never bypass an enabled PIN lock
      if (main.pinEnabled && main.pinCode && !isProfileUnlocked(main)) {
        return null;
      }
      return main.id;
    }
    return resolveAutoEnterProfileId(list, isProfileUnlocked);
  });
  const [pendingPinProfileId, setPendingPinProfileId] = useState(null);

  const [selectorToast, setSelectorToast] = useState(null);
  const selectorToastTimerRef = useRef(null);

  const notifySelector = useCallback((message, type = 'info') => {
    setSelectorToast({ message, type });
    if (selectorToastTimerRef.current) clearTimeout(selectorToastTimerRef.current);
    selectorToastTimerRef.current = setTimeout(() => setSelectorToast(null), 3400);
  }, []);

  // Global offline state: manualOffline (localStorage) || isBrowserOffline || isWeakSignalOffline
  const [manualOffline, setManualOffline] = useState(() => loadManualOffline());
  const [isBrowserOffline, setIsBrowserOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [isWeakSignalOffline, setIsWeakSignalOffline] = useState(false);

  const isOffline = manualOffline || isBrowserOffline || isWeakSignalOffline;
  const offlineStatusLabel = manualOffline
    ? '手動離線'
    : isBrowserOffline
    ? '偵測無網路'
    : isWeakSignalOffline
    ? '弱訊號自動離線'
    : '正常連線';

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsBrowserOffline(false);
    const handleOffline = () => setIsBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleSetManualOffline = useCallback((nextEnabled) => {
    const clean = saveManualOffline(Boolean(nextEnabled));
    setManualOffline(clean);
    setIsWeakSignalOffline(false);
  }, []);

  const handleToggleAutoEnterLastProfile = useCallback((checked) => {
    const next = Boolean(checked);
    setAutoEnterLastProfile(next);
    saveAutoEnterLastProfile(next);
    if (!next) {
      clearLastProfileId();
    }
  }, []);

  // Sync multi-profile directory (names & independent PIN settings) with Supabase on boot (or IndexedDB mirror offline)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const idbProfiles = await loadProfilesMetaSnapshot();
      if (!cancelled && Array.isArray(idbProfiles) && idbProfiles.length > 0) {
        const localNow = loadLocalProfiles();
        if (localNow.length <= 1 && idbProfiles.length > localNow.length) {
          const normalizedIdb = normalizeProfilesList(idbProfiles);
          setProfiles(normalizedIdb);
          saveLocalProfiles(normalizedIdb);
        }
      }

      if (!isSupabaseConfigured || manualOffline || isBrowserOffline) return;

      setProfilesLoading(true);
      try {
        const res = await fetchCloudProfiles({ timeoutMs: WEAK_SIGNAL_TIMEOUT_MS });
        if (cancelled) return;
        if (res.ok && Array.isArray(res.profiles)) {
          const normalized = normalizeProfilesList(res.profiles);
          setProfiles(normalized);
          saveLocalProfiles(normalized);
          saveProfilesMetaSnapshot(normalized).catch(() => {});
          const savedLastId = loadLastProfileId();
          if (savedLastId && !normalized.some((p) => p.id === savedLastId)) {
            clearLastProfileId();
          }
          setActiveProfileId((curr) =>
            curr && !normalized.some((p) => p.id === curr) ? null : curr
          );
        } else if (res.ok && res.profiles === null) {
          const localList = loadLocalProfiles();
          saveProfilesMetaSnapshot(localList).catch(() => {});
          pushCloudProfiles(localList).catch(() => {});
        } else if (res.isTimeout) {
          setIsWeakSignalOffline(true);
        }
      } finally {
        if (!cancelled) setProfilesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [manualOffline, isBrowserOffline]);

  const handleCreateProfile = useCallback(
    async ({ name, avatarColor }) => {
      const created = createProfileObject(name, avatarColor);
      const nextList = normalizeProfilesList([...loadLocalProfiles(), created]);
      saveLocalProfiles(nextList);
      saveProfilesMetaSnapshot(nextList).catch(() => {});
      setProfiles(nextList);
      notifySelector(`✨ 已建立「${created.name}」獨立衣櫃，點擊頭像即可進入！`);

      if (isSupabaseConfigured && !isOffline) {
        const res = await pushCloudProfiles(nextList);
        if (!res.ok && res.error) {
          console.warn('[Profiles] Cloud profile sync skipped:', res.error);
        }
      }
    },
    [notifySelector, isOffline]
  );

  const handleUpdateProfile = useCallback(
    async (profileId, { name, avatarColor, pinEnabled, pinCode } = {}) => {
      const currentList = loadLocalProfiles();
      const target = currentList.find((p) => p.id === profileId);
      if (!target) return;

      const nextName =
        typeof name === 'string' && name.trim() ? name.trim() : target.name;
      const nextPinEnabled =
        typeof pinEnabled === 'boolean' ? pinEnabled : Boolean(target.pinEnabled);
      const normalizedPin =
        pinCode !== undefined ? normalizePinCode(pinCode) : target.pinCode || '';
      const finalPinEnabled = nextPinEnabled && Boolean(normalizedPin);

      const nextList = normalizeProfilesList(
        currentList.map((p) =>
          p.id === profileId
            ? {
                ...p,
                name: nextName,
                avatarColor: avatarColor || p.avatarColor,
                pinEnabled: finalPinEnabled,
                pinCode: finalPinEnabled ? normalizedPin : '',
              }
            : p
        )
      );
      saveLocalProfiles(nextList);
      saveProfilesMetaSnapshot(nextList).catch(() => {});
      setProfiles(nextList);
      notifySelector(`已更新「${nextName}」使用者設定`);

      if (isSupabaseConfigured && !isOffline) {
        await pushCloudProfiles(nextList).catch(() => {});
      }
    },
    [notifySelector, isOffline]
  );

  const handleDeleteProfile = useCallback(
    async (profileId) => {
      if (!profileId || profileId === MAIN_PROFILE_ID) return;
      const currentList = loadLocalProfiles();
      const target = currentList.find((p) => p.id === profileId);
      const deletedName = target?.name || '使用者';
      const nextList = normalizeProfilesList(
        currentList.filter((p) => p.id !== profileId)
      );
      saveLocalProfiles(nextList);
      saveProfilesMetaSnapshot(nextList).catch(() => {});
      setProfiles(nextList);

      deleteProfileLocalData(profileId);
      deleteProfileSnapshot(profileId).catch(() => {});
      lockProfileSession(profileId);
      if (loadLastProfileId() === profileId) {
        clearLastProfileId();
      }
      setActiveProfileId((curr) => (curr === profileId ? null : curr));
      notifySelector(`已刪除「${deletedName}」的獨立衣櫃（主衣櫃不受影響）`);

      if (isSupabaseConfigured && !isOffline) {
        await deleteCloudWardrobe(profileId);
        pushCloudProfiles(nextList).catch(() => {});
      }
    },
    [notifySelector, isOffline]
  );

  const handleSelectProfile = useCallback(
    (profileId) => {
      const target = profiles.find((p) => p.id === profileId);
      if (!target) return;
      if (target.pinEnabled && target.pinCode && !isProfileUnlocked(target)) {
        setPendingPinProfileId(profileId);
        return;
      }
      if (autoEnterLastProfile) {
        saveLastProfileId(profileId);
      }
      setActiveProfileId(profileId);
    },
    [profiles, autoEnterLastProfile]
  );

  const handleLockNow = useCallback((profileIdToLock) => {
    if (profileIdToLock) {
      lockProfileSession(profileIdToLock);
    } else {
      clearAllProfileUnlocks();
    }
    setActiveProfileId(null);
    setPendingPinProfileId(null);
  }, []);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || null;
  const pendingPinProfile = profiles.find((p) => p.id === pendingPinProfileId) || null;

  // Netflix-style Multi-Profile Selector Screen (with per-profile PIN modal if enabled)
  if (!activeProfile) {
    return (
      <>
        <ProfileSelectorScreen
          profiles={profiles}
          profilesLoading={profilesLoading}
          pendingPinProfile={pendingPinProfile}
          autoEnterLastProfile={autoEnterLastProfile}
          onToggleAutoEnterLastProfile={handleToggleAutoEnterLastProfile}
          onCancelPinPrompt={() => setPendingPinProfileId(null)}
          onUnlockPendingProfile={() => {
            if (pendingPinProfileId) {
              if (autoEnterLastProfile) {
                saveLastProfileId(pendingPinProfileId);
              }
              setActiveProfileId(pendingPinProfileId);
              setPendingPinProfileId(null);
            }
          }}
          onSelectProfile={handleSelectProfile}
          onCreateProfile={handleCreateProfile}
          onUpdateProfile={handleUpdateProfile}
          onDeleteProfile={handleDeleteProfile}
        />
        {selectorToast && (
          <div
            role="status"
            className={`fixed bottom-5 inset-x-4 mx-auto w-fit z-[70] px-4 py-2 text-xs font-medium shadow-float border backdrop-blur-sm pointer-events-none select-none animate-editorial-in max-w-[92vw] text-center ${
              selectorToast.type === 'error'
                ? 'bg-red-700/50 text-white border-red-900/50'
                : 'bg-[#18181B]/50 text-white border-[#9A5B32]/50'
            }`}
          >
            {selectorToast.message}
          </div>
        )}
      </>
    );
  }

  // Isolated Wardrobe Studio keyed strictly by activeProfile.id
  return (
    <WardrobeStudio
      key={activeProfile.id}
      profile={activeProfile}
      initialUrlParams={initialUrlParams}
      manualOffline={manualOffline}
      isBrowserOffline={isBrowserOffline}
      isWeakSignalOffline={isWeakSignalOffline}
      isOffline={isOffline}
      offlineStatusLabel={offlineStatusLabel}
      onSetManualOffline={handleSetManualOffline}
      onSetWeakSignalOffline={setIsWeakSignalOffline}
      onUpdateProfile={(updates) => handleUpdateProfile(activeProfile.id, updates)}
      onSwitchProfile={() => {
        lockProfileSession(activeProfile.id);
        setActiveProfileId(null);
      }}
      onLockNow={() => handleLockNow(activeProfile.id)}
    />
  );
}

function WardrobeStudio({
  profile,
  initialUrlParams = { view: null, canvasCodes: [], canvasMode: null },
  manualOffline = false,
  isBrowserOffline = false,
  isWeakSignalOffline = false,
  isOffline = false,
  offlineStatusLabel = '正常連線',
  onSetManualOffline,
  onSetWeakSignalOffline,
  onUpdateProfile,
  onSwitchProfile,
  onLockNow,
}) {
  const profileId = profile.id;
  const isMainProfile = profileId === MAIN_PROFILE_ID;

  const initialData = useRef(null);
  if (!initialData.current) {
    initialData.current = loadAppData(profileId);
  }

  // Persistent state stored strictly under this profile's localStorage key
  const [items, setItems] = useState(initialData.current.items);
  const [savedOotds, setSavedOotds] = useState(initialData.current.savedOotds);
  const [trips, setTrips] = useState(initialData.current.trips);
  const [tripItems, setTripItems] = useState(initialData.current.trip_items || []);
  const [ootdLogs, setOotdLogs] = useState(initialData.current.ootd_logs || []);
  const [plannedExpiryMode, setPlannedExpiryMode] = useState(() =>
    loadPlannedExpiryMode()
  );
  const plannedExpiryModeRef = useRef(plannedExpiryMode);
  plannedExpiryModeRef.current = plannedExpiryMode;
  const [plannedLooks, setPlannedLooks] = useState(() => {
    const resolved = resolvePlannedLooksFromPayload(initialData.current);
    return pruneExpiredPlannedLooks(resolved, loadPlannedExpiryMode()).list;
  });
  const [wearHistory, setWearHistory] = useState(() =>
    normalizeWearHistoryList(initialData.current.wearHistory)
  );
  const [wearHistoryModalConfig, setWearHistoryModalConfig] = useState(null);
  const lastWornMap = React.useMemo(
    () => buildLastWornMap(wearHistory),
    [wearHistory]
  );
  const knownHistoryPeople = React.useMemo(
    () => collectKnownPeopleFromHistory(wearHistory),
    [wearHistory]
  );
  const [legacyAiWornLibrary, setLegacyAiWornLibrary] = useState(() =>
    Array.isArray(initialData.current.aiWornLibrary)
      ? initialData.current.aiWornLibrary
      : []
  );
  const [canvasItems, setCanvasItems] = useState(initialData.current.canvasItems);
  const [aiProvider, setAiProvider] = useState(
    initialData.current.aiProvider || DEFAULT_AI_PROVIDER
  );
  const [geminiApiKey, setGeminiApiKey] = useState(initialData.current.geminiApiKey);
  const [geminiModel, setGeminiModel] = useState(initialData.current.geminiModel);
  const [geminiLiteModel, setGeminiLiteModel] = useState(
    initialData.current.geminiLiteModel || ''
  );
  const [geminiThinkingLevel, setGeminiThinkingLevel] = useState(
    initialData.current.geminiThinkingLevel || 'default'
  );
  const [fetchedGeminiModels, setFetchedGeminiModels] = useState(
    initialData.current.fetchedGeminiModels || []
  );
  const [openaiApiKey, setOpenaiApiKey] = useState(initialData.current.openaiApiKey || '');
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(
    initialData.current.openaiBaseUrl || DEFAULT_OPENAI_BASE_URL
  );
  const [openaiModel, setOpenaiModel] = useState(
    initialData.current.openaiModel || DEFAULT_OPENAI_MODEL
  );
  const [selectedCity, setSelectedCity] = useState(initialData.current.selectedCity);
  const [scenarioText, setScenarioText] = useState(initialData.current.scenarioText);
  const [wardrobeSortBy, setWardrobeSortBy] = useState(
    initialData.current.wardrobeSortBy || 'custom'
  );
  const [wardrobeSeasonMode, setWardrobeSeasonMode] = useState(
    initialData.current.wardrobeSeasonMode || 'all'
  );
  const [isAcIndoorMode, setIsAcIndoorMode] = useState(
    Boolean(initialData.current.isAcIndoorMode)
  );
  const [brandMigrationDone, setBrandMigrationDone] = useState(
    Boolean(initialData.current.brandMigrationDone)
  );
  const [taxonomyMigrationDone, setTaxonomyMigrationDone] = useState(
    Boolean(initialData.current.taxonomyMigrationDone)
  );
  const [seasonalBinResetV1Done, setSeasonalBinResetV1Done] = useState(
    Boolean(initialData.current.seasonalBinResetV1Done)
  );
  const [pinnedItemIds, setPinnedItemIds] = useState(
    initialData.current.pinnedItemIds || []
  );
  const [dismissedSeedNames, setDismissedSeedNames] = useState(
    initialData.current.dismissedSeedNames || []
  );

  // Studio UI states
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(true);
  const [defaultStartTab, setDefaultStartTab] = useState(() => loadDefaultStartTab());
  const handleChangeDefaultStartTab = useCallback((nextTab) => {
    const saved = saveDefaultStartTab(nextTab);
    setDefaultStartTab(saved);
  }, []);
  const [mobileTab, setMobileTab] = useState(() => {
    if (initialUrlParams?.canvasCodes?.length > 0) return 'studio';
    if (!initialUrlParams?.view) {
      return loadDefaultStartTab() === 'canvas' ? 'studio' : 'wardrobe';
    }
    return 'wardrobe';
  }); // 'wardrobe' | 'studio' | 'ai'
  const [showMobileAiTab, setShowMobileAiTab] = useState(() => {
    try {
      const raw = localStorage.getItem('e_wardrobe_show_mobile_ai_tab_v1');
      return raw === null ? true : raw !== 'false';
    } catch {
      return true;
    }
  });
  const handleToggleShowMobileAiTab = useCallback((nextVal) => {
    const enabled = Boolean(nextVal);
    setShowMobileAiTab(enabled);
    try {
      localStorage.setItem('e_wardrobe_show_mobile_ai_tab_v1', enabled ? 'true' : 'false');
    } catch {}
    if (!enabled) {
      setMobileTab((prev) => (prev === 'ai' ? 'studio' : prev));
    }
  }, []);
  useEffect(() => {
    if (!showMobileAiTab && mobileTab === 'ai') {
      setMobileTab('studio');
    }
  }, [showMobileAiTab, mobileTab]);
  const [canvasMode, setCanvasMode] = useState(initialUrlParams?.canvasMode || 'flatlay'); // 'flatlay' | 'editorialOffset' | 'proportion'
  const [isSmartCasual, setIsSmartCasual] = useState(false); // 預設關閉：日常出街模式（High-Low 街頭混搭去返工感）
  const [activeTripId, setActiveTripId] = useState(null);
  const [viewMode, setViewMode] = useState(
    initialUrlParams?.view === 'catalog' ? 'catalog' : 'studio'
  ); // 'studio' | 'catalog'
  const urlCanvasPendingRef = useRef(
    Boolean(initialUrlParams?.canvasCodes?.length > 0)
  );
  const urlCanvasOverridesCloudRef = useRef(
    Boolean(initialUrlParams?.canvasCodes?.length > 0)
  );
  const urlCanvasModeRef = useRef(initialUrlParams?.canvasMode || 'flatlay');
  const urlCanvasCodesRef = useRef(initialUrlParams?.canvasCodes || []);

  // Supabase Cloud Sync & Offline Queue states
  const [syncStatus, setSyncStatus] = useState(() =>
    !isSupabaseConfigured ? 'local' : isOffline ? 'offline' : 'syncing'
  ); // 'local' | 'offline' | 'syncing' | 'synced' | 'error'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [baseRemoteUpdatedAt, setBaseRemoteUpdatedAt] = useState(null);
  const [localModifiedAt, setLocalModifiedAt] = useState(null);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncError, setSyncError] = useState('');
  const [syncProgressText, setSyncProgressText] = useState('');
  const [cachedImageCount, setCachedImageCount] = useState(0);
  const [preloadingImages, setPreloadingImages] = useState(false);
  const [preloadProgressText, setPreloadProgressText] = useState('');
  const [syncConflict, setSyncConflict] = useState(null);
  const [resolvingConflict, setResolvingConflict] = useState(false);

  const isMountedRef = useRef(true);
  const cloudHydratedRef = useRef(false);
  const skipNextAutoSyncRef = useRef(false);
  const debounceSyncTimerRef = useRef(null);
  const latestPayloadRef = useRef(null);
  const isOfflineRef = useRef(isOffline);
  isOfflineRef.current = isOffline;
  const manualOfflineRef = useRef(manualOffline);
  manualOfflineRef.current = manualOffline;
  const hasPendingChangesRef = useRef(hasPendingChanges);
  hasPendingChangesRef.current = hasPendingChanges;
  const pendingSyncCountRef = useRef(pendingSyncCount);
  pendingSyncCountRef.current = pendingSyncCount;
  const baseRemoteUpdatedAtRef = useRef(baseRemoteUpdatedAt);
  baseRemoteUpdatedAtRef.current = baseRemoteUpdatedAt;
  const localModifiedAtRef = useRef(localModifiedAt);
  localModifiedAtRef.current = localModifiedAt;
  const lastSyncedAtRef = useRef(lastSyncedAt);
  lastSyncedAtRef.current = lastSyncedAt;
  const syncConflictRef = useRef(syncConflict);
  syncConflictRef.current = syncConflict;
  const reconcilingRef = useRef(false);
  const idlePreloadTriggeredRef = useRef(false);
  const preloadAbortRef = useRef(false);
  const prevWasOfflineRef = useRef(isOffline);

  useEffect(() => {
    isMountedRef.current = true;
    preloadAbortRef.current = false;
    return () => {
      isMountedRef.current = false;
      preloadAbortRef.current = true;
      if (debounceSyncTimerRef.current) {
        clearTimeout(debounceSyncTimerRef.current);
      }
    };
  }, []);

  // Live / Cached weather state (hydrates synchronously from last cached weather if present)
  const [liveWeather, setLiveWeather] = useState(() => {
    const cached = loadCachedWeatherSync(initialData.current.selectedCity);
    if (cached) return cached;
    const c = CITIES[initialData.current.selectedCity] || CITIES.hongkong;
    return {
      cityId: c.id,
      cityName: c.name,
      temp: c.fallbackTemp,
      humidity: c.fallbackHumidity,
      condition: c.fallbackCondition,
      isLive: false,
      fetchedAt: '預設氣象',
    };
  });
  const liveWeatherRef = useRef(liveWeather);
  liveWeatherRef.current = liveWeather;
  const [manualTempOverride, setManualTempOverride] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Auto-outfit states & recent 3 recommendations anti-repeat memory
  const [autoOutfitLoading, setAutoOutfitLoading] = useState(false);
  const [autoOutfitNote, setAutoOutfitNote] = useState(null);
  const [isOutfitNoteOpen, setIsOutfitNoteOpen] = useState(false);
  const [recentRecommendations, setRecentRecommendations] = useState([]);
  const recentRecommendationsRef = useRef([]);

  // Modals & batch actions
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeDetailItemId, setActiveDetailItemId] = useState(null);
  const [detailSubScreen, setDetailSubScreen] = useState(null); // null | 'edit'
  const [travelPickerOpen, setTravelPickerOpen] = useState(false);
  const [showLookbookModal, setShowLookbookModal] = useState(
    initialUrlParams?.view === 'lookbook'
  );
  const [lookbookInitialTab, setLookbookInitialTab] = useState(
    initialUrlParams?.view === 'lookbook' && initialUrlParams?.tab === 'planned'
      ? 'planned'
      : initialUrlParams?.view === 'lookbook' && initialUrlParams?.tab === 'history'
      ? 'history'
      : 'daily'
  );
  const [showTravelClosetModal, setShowTravelClosetModal] = useState(
    initialUrlParams?.view === 'trips'
  );
  const [travelInitialSubTab, setTravelInitialSubTab] = useState(
    initialUrlParams?.view === 'trips' && initialUrlParams?.tab === 'travel-ootd'
      ? 'travel-ootd'
      : 'checklist'
  );
  const [showSaveOotdModal, setShowSaveOotdModal] = useState(false);
  const [showSavePlannedModal, setShowSavePlannedModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(
    initialUrlParams?.view === 'settings'
  );
  const [showApiSettingsModal, setShowApiSettingsModal] = useState(false);

  // Editorial Toast
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Automatically persist everything to both localStorage and IndexedDB profile snapshot
  useEffect(() => {
    const snapshotPayload = {
      items,
      savedOotds,
      trips,
      trip_items: tripItems,
      ootd_logs: ootdLogs,
      plannedLooks,
      wearHistory,
      aiWornLibrary: legacyAiWornLibrary,
      canvasItems,
      aiProvider,
      geminiApiKey,
      geminiModel,
      geminiLiteModel,
      geminiThinkingLevel,
      fetchedGeminiModels,
      openaiApiKey,
      openaiBaseUrl,
      openaiModel,
      selectedCity,
      scenarioText,
      wardrobeSortBy,
      wardrobeSeasonMode,
      isAcIndoorMode,
      brandMigrationDone,
      taxonomyMigrationDone,
      seasonalBinResetV1Done,
      pinnedItemIds,
      dismissedSeedNames,
    };
    const res = saveAppData(snapshotPayload, profileId);
    if (!res.ok && res.error) {
      notify(res.error, 'error');
    }
    saveProfileSnapshot(profileId, {
      payload: snapshotPayload,
      lastWeather: liveWeatherRef.current,
      lastSyncedAt: lastSyncedAtRef.current,
      baseRemoteUpdatedAt: baseRemoteUpdatedAtRef.current,
      localModifiedAt: localModifiedAtRef.current,
      hasPendingChanges: hasPendingChangesRef.current,
      pendingSyncCount: pendingSyncCountRef.current,
    }).catch(() => {});
  }, [
    profileId,
    items,
    savedOotds,
    trips,
    tripItems,
    ootdLogs,
    plannedLooks,
    wearHistory,
    legacyAiWornLibrary,
    canvasItems,
    aiProvider,
    geminiApiKey,
    geminiModel,
    geminiLiteModel,
    geminiThinkingLevel,
    fetchedGeminiModels,
    openaiApiKey,
    openaiBaseUrl,
    openaiModel,
    selectedCity,
    scenarioText,
    wardrobeSortBy,
    wardrobeSeasonMode,
    isAcIndoorMode,
    brandMigrationDone,
    taxonomyMigrationDone,
    seasonalBinResetV1Done,
    pinnedItemIds,
    dismissedSeedNames,
    notify,
  ]);

  // Keep a live ref of the latest app payload for async cloud sync callbacks
  latestPayloadRef.current = {
    items,
    savedOotds,
    trips,
    trip_items: tripItems,
    ootd_logs: ootdLogs,
    plannedLooks,
    wearHistory,
    aiWornLibrary: legacyAiWornLibrary,
    canvasItems,
    aiProvider,
    geminiApiKey,
    geminiModel,
    geminiLiteModel,
    geminiThinkingLevel,
    fetchedGeminiModels,
    openaiApiKey,
    openaiBaseUrl,
    openaiModel,
    selectedCity,
    scenarioText,
    wardrobeSortBy,
    wardrobeSeasonMode,
    isAcIndoorMode,
    brandMigrationDone,
    taxonomyMigrationDone,
    seasonalBinResetV1Done,
    pinnedItemIds,
    dismissedSeedNames,
  };

  // Persist current metadata snapshot to IndexedDB helper
  const persistSnapshotMeta = useCallback(
    (metaPatch = {}) => {
      return saveProfileSnapshot(profileId, {
        payload: latestPayloadRef.current,
        lastWeather: liveWeatherRef.current,
        lastSyncedAt:
          metaPatch.lastSyncedAt !== undefined
            ? metaPatch.lastSyncedAt
            : lastSyncedAtRef.current,
        baseRemoteUpdatedAt:
          metaPatch.baseRemoteUpdatedAt !== undefined
            ? metaPatch.baseRemoteUpdatedAt
            : baseRemoteUpdatedAtRef.current,
        localModifiedAt:
          metaPatch.localModifiedAt !== undefined
            ? metaPatch.localModifiedAt
            : localModifiedAtRef.current,
        hasPendingChanges:
          metaPatch.hasPendingChanges !== undefined
            ? metaPatch.hasPendingChanges
            : hasPendingChangesRef.current,
        pendingSyncCount:
          metaPatch.pendingSyncCount !== undefined
            ? metaPatch.pendingSyncCount
            : pendingSyncCountRef.current,
      }).catch(() => {});
    },
    [profileId]
  );

  // Background / on-demand low-concurrency thumbnail preloader (3 concurrent max)
  const runImagePreload = useCallback(
    async ({ silent = true, itemsOverride = null, ootdsOverride = null } = {}) => {
      if (isOfflineRef.current || manualOfflineRef.current) {
        if (!silent) notify('離線中無法預載縮圖，請先恢復連線', 'info');
        return;
      }
      const targetItems = itemsOverride || latestPayloadRef.current?.items || [];
      const targetOotds = ootdsOverride || latestPayloadRef.current?.savedOotds || [];
      const urls = collectCacheableImageUrls(targetItems, targetOotds);
      if (urls.length === 0) {
        const count = await getCachedImageCount();
        if (isMountedRef.current) setCachedImageCount(count);
        if (!silent) notify('目前衣櫃沒有需要預載的遠端縮圖');
        return;
      }

      if (!silent) {
        setPreloadingImages(true);
        setPreloadProgressText(`準備預載 0 / ${urls.length} 張縮圖...`);
      }

      const result = await preloadProfileImages(urls, {
        concurrency: 3,
        shouldAbort: () =>
          !isMountedRef.current ||
          preloadAbortRef.current ||
          isOfflineRef.current ||
          manualOfflineRef.current,
        onProgress: ({ processed, total }) => {
          if (!silent && isMountedRef.current) {
            setPreloadProgressText(`正在快取縮圖 ${processed} / ${total}...`);
          }
        },
      });

      if (!isMountedRef.current) return;
      setCachedImageCount(result.cachedCount);
      if (!silent) {
        setPreloadingImages(false);
        setPreloadProgressText('');
        if (result.aborted) {
          notify(`已暫停縮圖預載（目前共快取 ${result.cachedCount} 張）`);
        } else {
          notify(
            result.newlyCached > 0
              ? `已補齊 ${result.newlyCached} 張縮圖快取（共 ${result.cachedCount} 張可用於離線瀏覽）`
              : `所有可快取縮圖均已就緒（共 ${result.cachedCount} 張）`
          );
        }
      }
    },
    [notify]
  );

  const scheduleIdleImagePreload = useCallback(
    (itemsOverride = null, ootdsOverride = null) => {
      if (idlePreloadTriggeredRef.current || isOfflineRef.current || manualOfflineRef.current) {
        return;
      }
      idlePreloadTriggeredRef.current = true;
      const run = () => {
        if (!isMountedRef.current || isOfflineRef.current || manualOfflineRef.current) return;
        runImagePreload({ silent: true, itemsOverride, ootdsOverride });
      };
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(run, { timeout: 3500 });
      } else {
        setTimeout(run, 1800);
      }
    },
    [runImagePreload]
  );

  const handleClearOfflineCache = useCallback(async () => {
    if (pendingSyncCountRef.current > 0 || hasPendingChangesRef.current) {
      notify('尚有待同步的離線修改，請先恢復連線同步後再清除快取', 'error');
      return;
    }
    const res = await clearOfflineCaches();
    if (!isMountedRef.current) return;
    if (res.ok) {
      const count = await getCachedImageCount();
      setCachedImageCount(count);
      idlePreloadTriggeredRef.current = false;
      notify('已清除離線圖片及靜態快取（雲端資料與本機紀錄不受影響）');
    } else {
      notify(res.error || '清除離線快取失敗', 'error');
    }
  }, [notify]);

  // Helper to apply a pulled cloud payload cleanly to React state without causing echo sync.
  const applyCloudPayloadToState = useCallback(
    (cloudPayload, { preserveLocalPhotos = false, skipMigrationSync = false } = {}) => {
      const cloudAlreadyBrandMigrated = Boolean(cloudPayload.brandMigrationDone);
      const cloudAlreadyTaxonomyMigrated = Boolean(cloudPayload.taxonomyMigrationDone);
      const cloudAlreadySeasonalReset = Boolean(cloudPayload.seasonalBinResetV1Done);

      const cloudDismissed = Array.isArray(cloudPayload.dismissedSeedNames)
        ? cloudPayload.dismissedSeedNames
        : [];
      let cloudItems = Array.isArray(cloudPayload.items) ? cloudPayload.items : [];

      if (preserveLocalPhotos && latestPayloadRef.current?.items?.length > 0) {
        const localItems = latestPayloadRef.current.items;
        const localById = new Map(localItems.map((it) => [it.id, it]));
        const localByName = new Map();
        for (const it of localItems) {
          const rawN = String(it.name || '').trim().toLowerCase();
          const fullN = `${String(it.brand || '').trim()} ${String(it.name || '').trim()}`
            .trim()
            .toLowerCase();
          if (rawN) localByName.set(rawN, it);
          if (fullN) localByName.set(fullN, it);
        }

        cloudItems = cloudItems.map((ci) => {
          const ciRaw = String(ci.name || '').trim().toLowerCase();
          const ciFull = `${String(ci.brand || '').trim()} ${String(ci.name || '').trim()}`
            .trim()
            .toLowerCase();
          const localMatch =
            localById.get(ci.id) || localByName.get(ciFull) || localByName.get(ciRaw);
          if (!localMatch) return ci;
          return {
            ...ci,
            mainImage: ci.mainImage || localMatch.mainImage || '',
            ...(ci.originalImage || localMatch.originalImage
              ? { originalImage: ci.originalImage || localMatch.originalImage }
              : {}),
            ...(ci.backImage || localMatch.backImage
              ? { backImage: ci.backImage || localMatch.backImage }
              : {}),
            ...(ci.backOriginalImage || localMatch.backOriginalImage
              ? { backOriginalImage: ci.backOriginalImage || localMatch.backOriginalImage }
              : {}),
            inspoImages:
              ci.inspoImages?.length > 0
                ? ci.inspoImages
                : localMatch.inspoImages || [],
            collarAnchor: ci.collarAnchor || localMatch.collarAnchor,
            shoulderWidthRatio:
              ci.shoulderWidthRatio ?? localMatch.shoulderWidthRatio,
          };
        });
      }

      const { items: mergedItems } = mergeNewPurchaseItems(
        cloudItems,
        cloudDismissed,
        profileId
      );
      const seasonedMerged = ensureItemsHaveSeasons(mergedItems);

      let brandMerged = seasonedMerged;
      let brandSplitCount = 0;
      if (!cloudAlreadyBrandMigrated) {
        const migrated = migrateItemsBrandSplit(seasonedMerged);
        brandMerged = migrated.items;
        brandSplitCount = migrated.splitCount;
      } else {
        brandMerged = seasonedMerged.map(ensureItemBrandField);
      }

      const { items: taxonomyMerged, migratedCount: taxonomyMigratedCount } =
        migrateItemsTaxonomy(brandMerged);

      const finalMerged = ensureItemsHaveCodes(
        cloudAlreadySeasonalReset
          ? taxonomyMerged
          : resetItemsToDefaultWardrobeBins(taxonomyMerged)
      );

      const normalizedCloudTravel = normalizeTravelData({
        trips: Array.isArray(cloudPayload.trips) ? cloudPayload.trips : [],
        trip_items: Array.isArray(cloudPayload.trip_items) ? cloudPayload.trip_items : null,
        ootd_logs: Array.isArray(cloudPayload.ootd_logs) ? cloudPayload.ootd_logs : null,
        items: finalMerged,
        savedOotds: Array.isArray(cloudPayload.savedOotds) ? cloudPayload.savedOotds : [],
      });

      const needsCloudMigrationSync =
        !skipMigrationSync &&
        (!cloudAlreadyBrandMigrated ||
          !cloudAlreadyTaxonomyMigrated ||
          !cloudAlreadySeasonalReset ||
          taxonomyMigratedCount > 0);

      skipNextAutoSyncRef.current = !needsCloudMigrationSync;

      setBrandMigrationDone(true);
      setTaxonomyMigrationDone(true);
      setSeasonalBinResetV1Done(true);

      if (isMainProfile) {
        if (finalMerged.length > 0) setItems(finalMerged);
      } else {
        setItems(finalMerged);
      }
      if (Array.isArray(cloudPayload.savedOotds)) setSavedOotds(cloudPayload.savedOotds);
      if (normalizedCloudTravel.trips.length > 0) {
        setTrips(normalizedCloudTravel.trips);
      }
      if (
        Array.isArray(cloudPayload.trip_items) ||
        normalizedCloudTravel.trip_items.length > 0
      ) {
        setTripItems(normalizedCloudTravel.trip_items);
      }
      if (
        Array.isArray(cloudPayload.ootd_logs) ||
        normalizedCloudTravel.ootd_logs.length > 0
      ) {
        setOotdLogs(normalizedCloudTravel.ootd_logs);
      }
      if (
        Array.isArray(cloudPayload.plannedLooks) ||
        Array.isArray(cloudPayload.museTempLooks)
      ) {
        const resolvedPlanned = resolvePlannedLooksFromPayload(cloudPayload);
        const pruned = pruneExpiredPlannedLooks(
          resolvedPlanned,
          plannedExpiryModeRef.current
        );
        setPlannedLooks(pruned.list);
      }
      if (Array.isArray(cloudPayload.wearHistory)) {
        setWearHistory(normalizeWearHistoryList(cloudPayload.wearHistory));
      }
      if (Array.isArray(cloudPayload.aiWornLibrary)) {
        setLegacyAiWornLibrary(cloudPayload.aiWornLibrary);
      }
      if (urlCanvasOverridesCloudRef.current && urlCanvasCodesRef.current.length > 0) {
        const matched = [];
        for (const code of urlCanvasCodesRef.current) {
          const found = findItemByCodeOrId(finalMerged, code);
          if (found && !matched.some((g) => g.id === found.id)) matched.push(found);
        }
        if (matched.length > 0) {
          const targetMode = urlCanvasModeRef.current || 'flatlay';
          setCanvasMode(targetMode);
          setCanvasItems(layoutOutfitItemsOnCanvas(matched, targetMode));
          urlCanvasPendingRef.current = false;
          urlCanvasOverridesCloudRef.current = false;
        }
      } else if (Array.isArray(cloudPayload.canvasItems)) {
        setCanvasItems(cloudPayload.canvasItems);
      }
      if (cloudPayload.wardrobeSortBy) setWardrobeSortBy(cloudPayload.wardrobeSortBy);
      if (VALID_SEASON_MODES.has(cloudPayload.wardrobeSeasonMode)) {
        setWardrobeSeasonMode(cloudPayload.wardrobeSeasonMode);
      }
      if (typeof cloudPayload.isAcIndoorMode === 'boolean') {
        setIsAcIndoorMode(cloudPayload.isAcIndoorMode);
      }
      if (Array.isArray(cloudPayload.pinnedItemIds)) {
        setPinnedItemIds(cloudPayload.pinnedItemIds.map(String));
      }
      if (cloudPayload.selectedCity === 'fukuoka' || cloudPayload.selectedCity === 'hongkong') {
        setSelectedCity(cloudPayload.selectedCity);
      }
      if (typeof cloudPayload.scenarioText === 'string') {
        setScenarioText(cloudPayload.scenarioText);
      }
      const savedLocalProvider = loadAiProviderPreference(profileId);
      if (!savedLocalProvider && (cloudPayload.aiProvider === 'gemini' || cloudPayload.aiProvider === 'openai')) {
        setAiProvider(cloudPayload.aiProvider);
      }
      if (typeof cloudPayload.geminiModel === 'string' && cloudPayload.geminiModel.trim()) {
        setGeminiModel(sanitizeGeminiModelId(cloudPayload.geminiModel));
      }
      if (typeof cloudPayload.geminiLiteModel === 'string') {
        setGeminiLiteModel(cloudPayload.geminiLiteModel.trim());
      }
      if (['default', 'medium', 'low'].includes(cloudPayload.geminiThinkingLevel)) {
        setGeminiThinkingLevel(cloudPayload.geminiThinkingLevel);
      }
      if (Array.isArray(cloudPayload.fetchedGeminiModels)) {
        setFetchedGeminiModels(cloudPayload.fetchedGeminiModels);
      }
      if (typeof cloudPayload.openaiBaseUrl === 'string' && cloudPayload.openaiBaseUrl.trim()) {
        setOpenaiBaseUrl(cloudPayload.openaiBaseUrl.trim());
      }
      if (typeof cloudPayload.openaiModel === 'string' && cloudPayload.openaiModel.trim()) {
        setOpenaiModel(cloudPayload.openaiModel.trim());
      }
      setDismissedSeedNames(cloudDismissed);

      return {
        brandSplitCount,
        taxonomyMigratedCount,
        needsCloudMigrationSync,
        finalItems: finalMerged,
        savedOotds: Array.isArray(cloudPayload.savedOotds) ? cloudPayload.savedOotds : [],
      };
    },
    [isMainProfile, profileId]
  );

  // Push current payload to Supabase with 3-second weak-signal timeout & offline fallback
  const performCloudPush = useCallback(
    async ({ silent = false, showProgress = false, customToast = '' } = {}) => {
      if (!isSupabaseConfigured) return { ok: false, skipped: true };
      if (isOfflineRef.current || manualOfflineRef.current) {
        const nowIso = new Date().toISOString();
        setSyncStatus('offline');
        setHasPendingChanges(true);
        setPendingSyncCount((c) => Math.max(1, c));
        setLocalModifiedAt(nowIso);
        persistSnapshotMeta({
          hasPendingChanges: true,
          pendingSyncCount: Math.max(1, pendingSyncCountRef.current),
          localModifiedAt: nowIso,
        });
        return { ok: false, offline: true };
      }

      setSyncStatus('syncing');
      setSyncError('');
      try {
        const res = await pushCloudWardrobe(latestPayloadRef.current, {
          profileId,
          timeoutMs: WEAK_SIGNAL_TIMEOUT_MS,
          onProgress: showProgress ? (msg) => setSyncProgressText(msg) : undefined,
        });

        if (!isMountedRef.current) return { ok: false };

        if (res.uploadedCount > 0 && res.migratedPayload) {
          skipNextAutoSyncRef.current = true;
          setItems(res.migratedPayload.items);
          setSavedOotds(res.migratedPayload.savedOotds);
        }

        onSetWeakSignalOffline?.(false);
        setSyncStatus('synced');
        setLastSyncedAt(res.updatedAt);
        setBaseRemoteUpdatedAt(res.updatedAt);
        setHasPendingChanges(false);
        setPendingSyncCount(0);
        setLocalModifiedAt(null);
        setSyncProgressText('');

        persistSnapshotMeta({
          lastSyncedAt: res.updatedAt,
          baseRemoteUpdatedAt: res.updatedAt,
          localModifiedAt: null,
          hasPendingChanges: false,
          pendingSyncCount: 0,
        });

        if (customToast) {
          notify(customToast);
        } else if (!silent) {
          notify(
            res.uploadedCount > 0
              ? `☁️ 已同步「${profile.name}」至雲端並上傳 ${res.uploadedCount} 張圖片至專屬資料夾！`
              : `☁️ 「${profile.name}」本機資料已成功同步覆蓋至 Supabase 雲端！`
          );
        }
        return { ok: true, updatedAt: res.updatedAt };
      } catch (err) {
        if (!isMountedRef.current) return { ok: false };
        setSyncProgressText('');
        if (isNetworkOrTimeoutError(err)) {
          if (!manualOfflineRef.current) {
            onSetWeakSignalOffline?.(true);
          }
          const nowIso = localModifiedAtRef.current || new Date().toISOString();
          const nextCount = Math.max(1, pendingSyncCountRef.current || 1);
          setSyncStatus('offline');
          setSyncError('');
          setHasPendingChanges(true);
          setPendingSyncCount(nextCount);
          setLocalModifiedAt(nowIso);
          persistSnapshotMeta({
            hasPendingChanges: true,
            pendingSyncCount: nextCount,
            localModifiedAt: nowIso,
          });
          notify('連線逾時或訊號微弱，修改已暫存本機並切換離線模式');
          return { ok: false, offline: true };
        }
        const msg = err?.message || '雲端同步失敗，請檢查 Supabase 連線與 RLS 權限';
        setSyncStatus('error');
        setSyncError(msg);
        if (!silent) notify(`⚠️ ${msg}`, 'error');
        return { ok: false, error: msg };
      }
    },
    [notify, onSetWeakSignalOffline, persistSnapshotMeta, profile.name, profileId]
  );

  // Conflict-checked reconciliation for pending offline changes before overwriting cloud
  const reconcilePendingChanges = useCallback(
    async ({ silentNoChange = false } = {}) => {
      if (
        !isSupabaseConfigured ||
        reconcilingRef.current ||
        manualOfflineRef.current ||
        (typeof navigator !== 'undefined' && navigator.onLine === false)
      ) {
        return { status: 'skipped' };
      }

      reconcilingRef.current = true;
      setSyncStatus('syncing');
      setSyncError('');
      try {
        const meta = await fetchCloudWardrobeMeta(profileId, {
          timeoutMs: WEAK_SIGNAL_TIMEOUT_MS,
        });
        if (!isMountedRef.current) return { status: 'unmounted' };

        onSetWeakSignalOffline?.(false);

        const remoteMs = meta.updatedAt ? Date.parse(meta.updatedAt) : 0;
        const baseMs = baseRemoteUpdatedAtRef.current
          ? Date.parse(baseRemoteUpdatedAtRef.current)
          : 0;

        // Detect whether another device updated Supabase while this device was offline
        const hasRemoteConflict = Boolean(
          meta.exists && remoteMs > 0 && (!baseMs || remoteMs > baseMs + 1000)
        );

        if (hasRemoteConflict) {
          setSyncStatus('offline');
          setSyncConflict({
            localModifiedAt: localModifiedAtRef.current || new Date().toISOString(),
            remoteUpdatedAt: meta.updatedAt,
            pendingSyncCount: Math.max(1, pendingSyncCountRef.current || 1),
          });
          return { status: 'conflict' };
        }

        // No cloud conflict -> automatically push queued local snapshot
        const pushRes = await performCloudPush({
          silent: silentNoChange,
          showProgress: false,
          customToast: '已自動同步離線修改',
        });
        return { status: pushRes?.ok ? 'synced' : 'failed' };
      } catch (err) {
        if (!isMountedRef.current) return { status: 'unmounted' };
        if (isNetworkOrTimeoutError(err)) {
          if (!manualOfflineRef.current) {
            onSetWeakSignalOffline?.(true);
          }
          setSyncStatus('offline');
          return { status: 'timeout' };
        }
        setSyncStatus('error');
        setSyncError(err?.message || '檢查雲端同步狀態失敗');
        return { status: 'error' };
      } finally {
        reconcilingRef.current = false;
      }
    },
    [onSetWeakSignalOffline, performCloudPush, profileId]
  );

  // Conflict Modal Actions
  const handleResolveConflictKeepLocal = useCallback(async () => {
    setResolvingConflict(true);
    try {
      const res = await performCloudPush({
        silent: true,
        showProgress: true,
        customToast: '已保留此裝置修改並覆蓋雲端版本',
      });
      if (res?.ok && isMountedRef.current) {
        setSyncConflict(null);
      }
    } finally {
      if (isMountedRef.current) setResolvingConflict(false);
    }
  }, [performCloudPush]);

  const handleResolveConflictUseRemote = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setResolvingConflict(true);
    setSyncStatus('syncing');
    try {
      const cloud = await fetchCloudWardrobe(profileId, {
        timeoutMs: WEAK_SIGNAL_TIMEOUT_MS,
      });
      if (!isMountedRef.current) return;
      if (cloud.exists && cloud.payload) {
        urlCanvasOverridesCloudRef.current = false;
        applyCloudPayloadToState(cloud.payload, { skipMigrationSync: true });
        const syncedAt = cloud.updatedAt || new Date().toISOString();
        setSyncStatus('synced');
        setLastSyncedAt(syncedAt);
        setBaseRemoteUpdatedAt(syncedAt);
        setHasPendingChanges(false);
        setPendingSyncCount(0);
        setLocalModifiedAt(null);
        setSyncConflict(null);
        persistSnapshotMeta({
          lastSyncedAt: syncedAt,
          baseRemoteUpdatedAt: syncedAt,
          localModifiedAt: null,
          hasPendingChanges: false,
          pendingSyncCount: 0,
        });
        notify('已採用雲端最新版本（本機離線修改已放棄）');
      } else {
        setSyncConflict(null);
        setSyncStatus('synced');
      }
    } catch (err) {
      if (isMountedRef.current) {
        notify(`⚠️ ${err?.message || '拉取雲端版本失敗'}`, 'error');
      }
    } finally {
      if (isMountedRef.current) setResolvingConflict(false);
    }
  }, [applyCloudPayloadToState, notify, persistSnapshotMeta, profileId]);

  // Refresh weather (strictly silent / cached when offline)
  const refreshWeather = useCallback(async (cityId, { forceNetwork = false } = {}) => {
    if (!forceNetwork && (isOfflineRef.current || manualOfflineRef.current)) {
      const cached = await loadCachedWeather(cityId);
      if (cached && isMountedRef.current) {
        setLiveWeather({ ...cached, isLive: false, isCached: true });
      } else if (isMountedRef.current) {
        const c = CITIES[cityId] || CITIES.hongkong;
        setLiveWeather({
          cityId: c.id,
          cityName: c.name,
          temp: c.fallbackTemp,
          humidity: c.fallbackHumidity,
          condition: c.fallbackCondition,
          source: 'fallback',
          isLive: false,
          isCached: true,
          fetchedAt: '預設氣象',
        });
      }
      return;
    }

    setWeatherLoading(true);
    try {
      const data = await fetchCityWeather(cityId);
      if (!isMountedRef.current) return;
      setLiveWeather(data);
      setManualTempOverride(null);
      if (data?.isLive) {
        saveCachedWeather(cityId, data).catch(() => {});
        persistSnapshotMeta({});
      }
    } finally {
      if (isMountedRef.current) setWeatherLoading(false);
    }
  }, [persistSnapshotMeta]);

  // Boot Hydration: 1) Read IndexedDB snapshot -> 2) If offline stop silently -> 3) If pending reconcile -> 4) Pull cloud with 3s timeout
  useEffect(() => {
    if (cloudHydratedRef.current) return;

    let cancelled = false;
    (async () => {
      const [snapshot, imgCount] = await Promise.all([
        loadProfileSnapshot(profileId),
        getCachedImageCount(),
      ]);
      if (cancelled) return;

      setCachedImageCount(imgCount);

      let restoredPending = false;
      if (snapshot) {
        if (snapshot.lastSyncedAt) {
          setLastSyncedAt(snapshot.lastSyncedAt);
          lastSyncedAtRef.current = snapshot.lastSyncedAt;
        }
        const snapBase = snapshot.baseRemoteUpdatedAt || snapshot.lastSyncedAt || null;
        if (snapBase) {
          setBaseRemoteUpdatedAt(snapBase);
          baseRemoteUpdatedAtRef.current = snapBase;
        }
        if (snapshot.localModifiedAt) {
          setLocalModifiedAt(snapshot.localModifiedAt);
          localModifiedAtRef.current = snapshot.localModifiedAt;
        }
        if (snapshot.hasPendingChanges) {
          restoredPending = true;
          const cnt = Math.max(1, Number(snapshot.pendingSyncCount) || 1);
          setHasPendingChanges(true);
          hasPendingChangesRef.current = true;
          setPendingSyncCount(cnt);
          pendingSyncCountRef.current = cnt;
        }
        if (snapshot.lastWeather && typeof snapshot.lastWeather.temp === 'number') {
          setLiveWeather(snapshot.lastWeather);
          liveWeatherRef.current = snapshot.lastWeather;
        }
        const localTs = initialData.current?.updatedAt
          ? Date.parse(initialData.current.updatedAt)
          : 0;
        const snapTs = snapshot.updatedAt ? Date.parse(snapshot.updatedAt) : 0;
        if (
          snapshot.payload &&
          Array.isArray(snapshot.payload.items) &&
          (restoredPending || isOfflineRef.current || snapTs > localTs)
        ) {
          applyCloudPayloadToState(snapshot.payload, {
            preserveLocalPhotos: true,
            skipMigrationSync: true,
          });
        }
      }

      if (!isSupabaseConfigured) {
        cloudHydratedRef.current = true;
        setSyncStatus('local');
        return;
      }

      // Strictly do not make any Supabase requests if offline on boot
      if (
        manualOfflineRef.current ||
        (typeof navigator !== 'undefined' && navigator.onLine === false)
      ) {
        cloudHydratedRef.current = true;
        setSyncStatus('offline');
        return;
      }

      // If we have queued local changes from a prior offline session, reconcile before pulling
      if (restoredPending) {
        cloudHydratedRef.current = true;
        await reconcilePendingChanges({ silentNoChange: false });
        return;
      }

      setSyncStatus('syncing');
      setSyncError('');
      try {
        const cloud = await fetchCloudWardrobe(profileId, {
          timeoutMs: WEAK_SIGNAL_TIMEOUT_MS,
        });
        if (cancelled) return;

        if (cloud.exists && cloud.payload) {
          const migrationInfo = applyCloudPayloadToState(cloud.payload, {
            preserveLocalPhotos: true,
          });
          const syncedAt = cloud.updatedAt || new Date().toISOString();
          setSyncStatus(migrationInfo?.needsCloudMigrationSync ? 'syncing' : 'synced');
          setLastSyncedAt(syncedAt);
          setBaseRemoteUpdatedAt(syncedAt);
          baseRemoteUpdatedAtRef.current = syncedAt;
          lastSyncedAtRef.current = syncedAt;
          cloudHydratedRef.current = true;
          onSetWeakSignalOffline?.(false);

          saveProfileSnapshot(profileId, {
            payload: {
              ...latestPayloadRef.current,
              ...cloud.payload,
              items: migrationInfo?.finalItems || cloud.payload.items,
            },
            lastWeather: liveWeatherRef.current,
            lastSyncedAt: syncedAt,
            baseRemoteUpdatedAt: syncedAt,
            localModifiedAt: null,
            hasPendingChanges: false,
            pendingSyncCount: 0,
          }).catch(() => {});

          scheduleIdleImagePreload(
            migrationInfo?.finalItems || cloud.payload.items,
            migrationInfo?.savedOotds || cloud.payload.savedOotds
          );

          notify(
            migrationInfo?.taxonomyMigratedCount > 0
              ? `✨ 已自動為 ${migrationInfo.taxonomyMigratedCount} 件單品升級主分類與細分類，正寫回雲端資料庫！`
              : migrationInfo?.brandSplitCount > 0
              ? `✨ 已自動為 ${migrationInfo.brandSplitCount} 件單品拆分品牌與名稱，正同步至雲端！`
              : `☁️ 已從 Supabase 雲端同步「${profile.name}」最新衣櫃資料`
          );
        } else if (isMainProfile || (latestPayloadRef.current?.items?.length || 0) > 0) {
          cloudHydratedRef.current = true;
          setSyncProgressText('首次連線：正在將本機衣櫃與圖片初始化上傳至雲端...');
          await performCloudPush({ silent: true, showProgress: true });
          if (!cancelled) {
            notify(`☁️ 雲端尚無資料，已自動將「${profile.name}」衣櫃初始化上傳至 Supabase！`);
          }
        } else {
          cloudHydratedRef.current = true;
          setSyncStatus('synced');
        }
      } catch (err) {
        if (cancelled) return;
        cloudHydratedRef.current = true;
        if (isNetworkOrTimeoutError(err)) {
          if (!manualOfflineRef.current) {
            onSetWeakSignalOffline?.(true);
          }
          setSyncStatus('offline');
          setSyncError('');
          notify('訊號微弱逾時（>3 秒），已自動切換離線模式使用本機快取');
        } else {
          setSyncStatus('error');
          setSyncError(err?.message || '無法連線 Supabase 雲端，已暫時使用本機資料');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    isMainProfile,
    profile.name,
    profileId,
    applyCloudPayloadToState,
    performCloudPush,
    reconcilePendingChanges,
    onSetWeakSignalOffline,
    scheduleIdleImagePreload,
    notify,
  ]);

  // Silent connectivity probe & recovery (on online event, visibilitychange, or manual retry)
  const probeAndReconnect = useCallback(
    async ({ manual = false } = {}) => {
      if (manualOfflineRef.current) {
        if (manual) notify('目前為手動離線模式，請先關閉離線開關');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (manual) notify('目前偵測無網路連線，稍後恢復網路將自動同步');
        return;
      }
      if (!isSupabaseConfigured) return;

      if (hasPendingChangesRef.current) {
        await reconcilePendingChanges({ silentNoChange: false });
        refreshWeather(selectedCity, { forceNetwork: true });
        return;
      }

      try {
        const meta = await fetchCloudWardrobeMeta(profileId, {
          timeoutMs: WEAK_SIGNAL_TIMEOUT_MS,
        });
        if (!isMountedRef.current) return;
        onSetWeakSignalOffline?.(false);
        setSyncStatus('synced');
        refreshWeather(selectedCity, { forceNetwork: true });

        // If cloud has newer data than our last hydrated base, pull fresh cleanly
        const remoteMs = meta.updatedAt ? Date.parse(meta.updatedAt) : 0;
        const baseMs = baseRemoteUpdatedAtRef.current
          ? Date.parse(baseRemoteUpdatedAtRef.current)
          : 0;
        if (meta.exists && (!baseMs || remoteMs > baseMs + 1000)) {
          const cloud = await fetchCloudWardrobe(profileId, {
            timeoutMs: WEAK_SIGNAL_TIMEOUT_MS,
          });
          if (cloud.exists && cloud.payload && isMountedRef.current) {
            applyCloudPayloadToState(cloud.payload, { preserveLocalPhotos: true });
            const syncedAt = cloud.updatedAt || new Date().toISOString();
            setLastSyncedAt(syncedAt);
            setBaseRemoteUpdatedAt(syncedAt);
            persistSnapshotMeta({
              lastSyncedAt: syncedAt,
              baseRemoteUpdatedAt: syncedAt,
              hasPendingChanges: false,
              pendingSyncCount: 0,
              localModifiedAt: null,
            });
            scheduleIdleImagePreload(cloud.payload.items, cloud.payload.savedOotds);
            notify(`☁️ 已恢復連線並同步「${profile.name}」最新衣櫃資料`);
          }
        } else if (manual) {
          notify('☁️ 已恢復正常連線');
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        if (isNetworkOrTimeoutError(err)) {
          onSetWeakSignalOffline?.(true);
          setSyncStatus('offline');
          if (manual) notify('網路訊號仍然微弱，維持離線模式');
        }
      }
    },
    [
      applyCloudPayloadToState,
      notify,
      onSetWeakSignalOffline,
      persistSnapshotMeta,
      profile.name,
      profileId,
      reconcilePendingChanges,
      refreshWeather,
      scheduleIdleImagePreload,
      selectedCity,
    ]
  );

  // Trigger reconnect flow when transitioning from offline -> online (manual toggle off or browser online)
  useEffect(() => {
    const wasOffline = prevWasOfflineRef.current;
    prevWasOfflineRef.current = isOffline;

    if (isOffline) {
      if (debounceSyncTimerRef.current) {
        clearTimeout(debounceSyncTimerRef.current);
        debounceSyncTimerRef.current = null;
      }
      if (isSupabaseConfigured) {
        setSyncStatus('offline');
      }
      return;
    }

    if (wasOffline && !isOffline && cloudHydratedRef.current) {
      probeAndReconnect({ manual: false });
    }
  }, [isOffline, probeAndReconnect]);

  // Silent foreground probe when user switches back to app tab
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (manualOfflineRef.current || isBrowserOffline) return;
      if (isWeakSignalOffline || hasPendingChangesRef.current) {
        probeAndReconnect({ manual: false });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isBrowserOffline, isWeakSignalOffline, probeAndReconnect]);

  // Toggle handlers for TopNav Wi-Fi pill & Settings Manual Offline switch (two-way synced)
  const handleToggleManualOfflineSetting = useCallback(
    (nextManualOffline) => {
      const enabled = Boolean(nextManualOffline);
      if (enabled) {
        if (debounceSyncTimerRef.current) {
          clearTimeout(debounceSyncTimerRef.current);
          debounceSyncTimerRef.current = null;
        }
        onSetManualOffline?.(true);
        setSyncStatus('offline');
        notify('已切換至手動離線模式（暫停所有雲端與 AI 請求）');
      } else {
        onSetManualOffline?.(false);
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          notify('已關閉手動離線，但目前偵測無網路');
        } else {
          notify('已關閉手動離線，正在恢復連線...');
        }
      }
    },
    [notify, onSetManualOffline]
  );

  const handleToggleTopNavOfflinePill = useCallback(() => {
    if (!isOffline) {
      handleToggleManualOfflineSetting(true);
    } else if (manualOffline) {
      handleToggleManualOfflineSetting(false);
    } else if (isWeakSignalOffline) {
      notify('正在重新探測雲端連線...');
      probeAndReconnect({ manual: true });
    } else {
      notify('目前偵測無網路連線，已維持離線模式');
    }
  }, [
    handleToggleManualOfflineSetting,
    isOffline,
    isWeakSignalOffline,
    manualOffline,
    notify,
    probeAndReconnect,
  ]);

  // Debounced (1 second) automatic push to Supabase when online, or queue locally when offline
  useEffect(() => {
    if (!isSupabaseConfigured || !cloudHydratedRef.current) return;

    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }

    if (isOfflineRef.current || syncConflictRef.current) {
      if (debounceSyncTimerRef.current) {
        clearTimeout(debounceSyncTimerRef.current);
        debounceSyncTimerRef.current = null;
      }
      const nowIso = new Date().toISOString();
      const nextCount = pendingSyncCountRef.current + 1;
      setHasPendingChanges(true);
      hasPendingChangesRef.current = true;
      setPendingSyncCount(nextCount);
      pendingSyncCountRef.current = nextCount;
      setLocalModifiedAt(nowIso);
      localModifiedAtRef.current = nowIso;
      setSyncStatus('offline');
      persistSnapshotMeta({
        hasPendingChanges: true,
        pendingSyncCount: nextCount,
        localModifiedAt: nowIso,
      });
      return;
    }

    setSyncStatus('syncing');
    if (debounceSyncTimerRef.current) {
      clearTimeout(debounceSyncTimerRef.current);
    }

    debounceSyncTimerRef.current = setTimeout(() => {
      if (hasPendingChangesRef.current) {
        reconcilePendingChanges({ silentNoChange: true });
      } else {
        performCloudPush({ silent: true, showProgress: false });
      }
    }, 1000);

    return () => {
      if (debounceSyncTimerRef.current) {
        clearTimeout(debounceSyncTimerRef.current);
      }
    };
  }, [
    items,
    savedOotds,
    trips,
    tripItems,
    ootdLogs,
    plannedLooks,
    wearHistory,
    canvasItems,
    wardrobeSortBy,
    wardrobeSeasonMode,
    isAcIndoorMode,
    brandMigrationDone,
    taxonomyMigrationDone,
    seasonalBinResetV1Done,
    pinnedItemIds,
    selectedCity,
    scenarioText,
    aiProvider,
    geminiModel,
    fetchedGeminiModels,
    openaiBaseUrl,
    openaiModel,
    dismissedSeedNames,
    performCloudPush,
    persistSnapshotMeta,
    reconcilePendingChanges,
  ]);

  // Flush any pending debounced cloud write cleanly to this profile's own row before leaving studio
  const flushPendingSyncIfNeeded = () => {
    if (debounceSyncTimerRef.current) {
      clearTimeout(debounceSyncTimerRef.current);
      debounceSyncTimerRef.current = null;
      if (isSupabaseConfigured && cloudHydratedRef.current && !isOfflineRef.current) {
        pushCloudWardrobe(latestPayloadRef.current, { profileId }).catch(() => {});
      }
    }
  };

  const handleSwitchProfileSafe = () => {
    flushPendingSyncIfNeeded();
    onSwitchProfile();
  };

  // Manual Safety Button 1: Force upload local data & images to overwrite cloud
  const handleForceUploadCloud = async () => {
    if (isOfflineRef.current) {
      notify('離線中暫不可用雲端同步', 'info');
      return;
    }
    await performCloudPush({ silent: false, showProgress: true });
  };

  // Manual Safety Button 2: Re-pull latest data from cloud
  const handleForcePullCloud = async () => {
    if (!isSupabaseConfigured || isOfflineRef.current) {
      if (isOfflineRef.current) notify('離線中暫不可用雲端拉取', 'info');
      return;
    }
    setSyncStatus('syncing');
    setSyncError('');
    setSyncProgressText('正在從 Supabase 雲端拉取最新資料...');
    try {
      const cloud = await fetchCloudWardrobe(profileId, {
        timeoutMs: WEAK_SIGNAL_TIMEOUT_MS,
      });
      if (cloud.exists && cloud.payload) {
        urlCanvasOverridesCloudRef.current = false;
        applyCloudPayloadToState(cloud.payload);
        const syncedAt = cloud.updatedAt || new Date().toISOString();
        setSyncStatus('synced');
        setLastSyncedAt(syncedAt);
        setBaseRemoteUpdatedAt(syncedAt);
        setHasPendingChanges(false);
        setPendingSyncCount(0);
        setLocalModifiedAt(null);
        persistSnapshotMeta({
          lastSyncedAt: syncedAt,
          baseRemoteUpdatedAt: syncedAt,
          localModifiedAt: null,
          hasPendingChanges: false,
          pendingSyncCount: 0,
        });
        notify(
          `⬇️ 已從雲端重新拉取「${profile.name}」最新衣櫃（${cloud.payload.items?.length || 0} 件單品）！`
        );
      } else {
        setSyncStatus('synced');
        notify('雲端目前沒有資料，請先點擊「強制上傳覆蓋雲端」初始化', 'error');
      }
    } catch (err) {
      if (isNetworkOrTimeoutError(err)) {
        if (!manualOfflineRef.current) onSetWeakSignalOffline?.(true);
        setSyncStatus('offline');
        notify('連線逾時，已維持離線模式');
      } else {
        const msg = err?.message || '從雲端拉取資料失敗';
        setSyncStatus('error');
        setSyncError(msg);
        notify(`⚠️ ${msg}`, 'error');
      }
    } finally {
      setSyncProgressText('');
    }
  };

  // Notify cleanly once if new seed items were auto-appended into existing localStorage
  useEffect(() => {
    const count = initialData.current?._newlySeededCount || 0;
    if (count > 0) {
      notify(`✨ 已自動為衣櫃追加 ${count} 件新單品（完整保留原有圖片與設定）！`);
    }
  }, [notify]);

  useEffect(() => {
    refreshWeather(selectedCity);
  }, [selectedCity, refreshWeather]);

  const effectiveWeather = {
    ...liveWeather,
    temp: manualTempOverride !== null ? manualTempOverride : liveWeather.temp,
    isManual: manualTempOverride !== null,
  };

  // Apply URL `?canvas=OUT-001,TOP-002&mode=ig` immediately against locally loaded items
  useEffect(() => {
    if (!urlCanvasPendingRef.current || !urlCanvasCodesRef.current.length || !items.length) {
      return;
    }
    const matched = [];
    for (const code of urlCanvasCodesRef.current) {
      const found = findItemByCodeOrId(items, code);
      if (found && !matched.some((g) => g.id === found.id)) matched.push(found);
    }
    if (matched.length > 0) {
      const targetMode = urlCanvasModeRef.current || 'flatlay';
      setCanvasMode(targetMode);
      setCanvasItems(layoutOutfitItemsOnCanvas(matched, targetMode));
      setMobileTab('studio');
      urlCanvasPendingRef.current = false;
      notify(`已透過分享連結自動載入 ${matched.length} 件單品至畫布！`);
    }
  }, [items, notify]);

  // JSON Backup & Restore
  const handleExportJson = () => {
    exportBackupJson(
      {
        items,
        savedOotds,
        trips,
        trip_items: tripItems,
        ootd_logs: ootdLogs,
        plannedLooks,
        wearHistory,
        aiWornLibrary: legacyAiWornLibrary,
        canvasItems,
        aiProvider,
        geminiApiKey,
        geminiModel,
        geminiLiteModel,
        geminiThinkingLevel,
        fetchedGeminiModels,
        openaiApiKey,
        openaiBaseUrl,
        openaiModel,
        selectedCity,
        scenarioText,
        wardrobeSortBy,
        wardrobeSeasonMode,
        isAcIndoorMode,
        brandMigrationDone,
        taxonomyMigrationDone,
        seasonalBinResetV1Done,
        pinnedItemIds,
        dismissedSeedNames,
      },
      profile
    );
    notify(`已下載「${profile.name}」完整 JSON 備份檔（包含 ${items.length} 件單品與所有設定）`);
  };

  const handleImportJsonFile = async (file) => {
    try {
      const text = await file.text();
      const restored = parseBackupJson(text);
      setItems(restored.items);
      setSavedOotds(restored.savedOotds);
      setTrips(restored.trips);
      setTripItems(restored.trip_items || []);
      setOotdLogs(restored.ootd_logs || []);
      setPlannedLooks(resolvePlannedLooksFromPayload(restored));
      setWearHistory(normalizeWearHistoryList(restored.wearHistory));
      if (Array.isArray(restored.aiWornLibrary)) {
        setLegacyAiWornLibrary(restored.aiWornLibrary);
      }
      setCanvasItems(restored.canvasItems);
      setAiProvider(restored.aiProvider || DEFAULT_AI_PROVIDER);
      setGeminiApiKey(restored.geminiApiKey);
      setGeminiModel(restored.geminiModel);
      setGeminiLiteModel(restored.geminiLiteModel || '');
      setGeminiThinkingLevel(restored.geminiThinkingLevel || 'default');
      setFetchedGeminiModels(restored.fetchedGeminiModels || []);
      setOpenaiApiKey(restored.openaiApiKey || '');
      setOpenaiBaseUrl(restored.openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
      setOpenaiModel(restored.openaiModel || DEFAULT_OPENAI_MODEL);
      setSelectedCity(restored.selectedCity);
      setScenarioText(restored.scenarioText);
      setWardrobeSortBy(restored.wardrobeSortBy || 'custom');
      setWardrobeSeasonMode(restored.wardrobeSeasonMode || 'all');
      setIsAcIndoorMode(Boolean(restored.isAcIndoorMode));
      setBrandMigrationDone(Boolean(restored.brandMigrationDone));
      setTaxonomyMigrationDone(true);
      setSeasonalBinResetV1Done(Boolean(restored.seasonalBinResetV1Done));
      setPinnedItemIds(restored.pinnedItemIds || []);
      setDismissedSeedNames(restored.dismissedSeedNames || []);
      notify(`已成功還原衣櫃備份（${restored.items.length} 件單品）！`);
    } catch (err) {
      notify(err?.message || 'JSON 檔案還原失敗，請確認檔案格式', 'error');
    }
  };

  // Wardrobe CRUD
  const handleAddItem = (newItem) => {
    setItems((prev) => [newItem, ...prev]);
    notify(`已將「${newItem.name}」加入衣櫃`);
  };

  const handleSaveItem = (updatedItem) => {
    setItems((prev) => prev.map((it) => (it.id === updatedItem.id ? updatedItem : it)));
    notify(`已更新「${updatedItem.name}」`);
  };

  const handlePatchItem = useCallback((itemId, patch) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it))
    );
  }, []);

  const handleDeleteItem = (itemId) => {
    const target = items.find((i) => i.id === itemId);
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setCanvasItems((prev) => prev.filter((ci) => ci.itemId !== itemId));
    setPinnedItemIds((prev) => prev.filter((id) => id !== itemId));
    if (target) {
      setDismissedSeedNames((prev) =>
        prev.includes(target.name) ? prev : [...prev, target.name]
      );
      notify(`已從衣櫃刪除「${target.name}」`);
    }
  };

  const handleTogglePinItem = useCallback(
    (itemId) => {
      const target = items.find((i) => i.id === itemId);
      setPinnedItemIds((prev) => {
        const exists = prev.includes(itemId);
        if (exists) {
          if (target) notify(`已取消鎖定必穿「${target.name}」`);
          return prev.filter((id) => id !== itemId);
        }
        if (target) notify(`📌 已鎖定必穿「${target.name}」（一鍵搭配將強制保留）`);
        return [...prev, itemId];
      });
    },
    [items, notify]
  );

  const handleClearPinnedItems = useCallback(() => {
    setPinnedItemIds([]);
    notify('已清除所有必穿鎖定單品');
  }, [notify]);

  const handleReorderItems = useCallback(
    (sourceId, targetId) => {
      setItems((prev) => reorderItemsById(prev, sourceId, targetId));
      notify('已更新自訂排序並自動儲存！');
    },
    [notify]
  );

  // Switch canvas mode; ALWAYS re-computes layout coordinates, rotation & scale so switching
  // between IG 平鋪 (0° clean grid) <-> 29CM 雜誌拼貼 (staggered angled collage) <-> 175cm 比例參考線 works every time!
  const handleChangeCanvasMode = (nextMode) => {
    setCanvasMode(nextMode);
    if (canvasItems.length === 0) return;

    const selectedGarments = canvasItems
      .map((ci) => items.find((i) => i.id === ci.itemId))
      .filter(Boolean);
    if (selectedGarments.length === 0) return;

    setCanvasItems(layoutOutfitItemsOnCanvas(selectedGarments, nextMode));

    if (nextMode === 'editorialOffset') {
      notify('已切換至「29CM 雜誌拼貼」，單品已呈韓系雜誌微傾錯落層次！');
    } else if (nextMode === 'proportion') {
      notify('已切換至「175cm 比例參考線」，袋款、鞋履與配飾已自動移至人物左右兩側！');
    } else {
      notify('已切換至「IG 平鋪」，所有單品已重設為 0° 整齊對稱網格！');
    }
  };

  // Canvas interactions
  const handleAddToCanvas = (garment, dropCoords = null) => {
    const isDrop =
      dropCoords &&
      typeof dropCoords.x === 'number' &&
      typeof dropCoords.y === 'number';

    if (isDrop) {
      const existing = canvasItems.find((ci) => ci.itemId === garment.id);
      if (existing) {
        notify(`「${garment.name}」已在畫布上，已為你選取該單品`);
        return existing.uid;
      }
    }

    const maxZ = canvasItems.reduce((m, c) => Math.max(m, c.zIndex || 1), 1);
    const offset = (canvasItems.length % 5) * 4;

    let x = 50 + (offset - 8);
    let y = 50 + (offset - 8);
    let zIndex = maxZ + 1;

    if (isDrop) {
      const minY = canvasMode === 'proportion' ? 0 : 5;
      x = Math.max(5, Math.min(95, dropCoords.x));
      y = Math.max(minY, Math.min(95, dropCoords.y));
      zIndex = maxZ + 1;
    } else if (canvasMode === 'proportion') {
      const slot = getProportionSlotForGarment(garment);
      const sameCatCount = canvasItems.filter(
        (ci) => items.find((i) => i.id === ci.itemId)?.category === garment.category
      ).length;
      const isSideSlot =
        garment.category === '鞋履' ||
        garment.category === '袋款' ||
        garment.category === '配飾' ||
        garment.category === '配件';
      x = isSideSlot
        ? garment.category === '鞋履' && sameCatCount > 0
          ? 14
          : slot.x
        : garment.category === '上衣' && sameCatCount > 0
        ? 54
        : slot.x + sameCatCount * 3;
      y = isSideSlot
        ? garment.category === '鞋履'
          ? slot.y
          : Math.min(76, slot.y + sameCatCount * 22)
        : slot.y;
      zIndex = slot.zIndex + sameCatCount;
    } else if (canvasMode === 'editorialOffset') {
      const sameCatCount = canvasItems.filter(
        (ci) => items.find((i) => i.id === ci.itemId)?.category === garment.category
      ).length;
      if (garment.category === '上衣') {
        x = 29 + sameCatCount * 11;
        y = 23 + sameCatCount * 8;
      } else if (garment.category === '外套') {
        x = 45 + sameCatCount * 4;
        y = 36 + sameCatCount * 4;
      } else if (garment.category === '下身') {
        x = 68;
        y = 62;
      } else if (garment.category === '鞋履') {
        x = 27;
        y = 77;
      } else if (garment.category === '袋款') {
        x = 18;
        y = 58;
      } else {
        x = 78;
        y = 22 + (offset % 14);
      }
    } else {
      if (garment.category === '外套') {
        x = 24 + (offset % 10);
        y = 30;
      } else if (garment.category === '上衣') {
        x = 42 + (offset % 8);
        y = 27;
      } else if (garment.category === '下身') {
        x = 67;
        y = 56;
      } else if (garment.category === '鞋履') {
        x = 30;
        y = 78;
      } else if (garment.category === '袋款') {
        x = 18;
        y = 58;
      } else {
        x = 76;
        y = 21 + (offset % 14);
      }
    }

    let rotation = 0;
    if (!isDrop && canvasMode === 'editorialOffset') {
      if (garment.category === '上衣') rotation = -4;
      else if (garment.category === '外套') rotation = 4.5;
      else if (garment.category === '下身') rotation = -3.5;
      else if (garment.category === '鞋履') rotation = 5;
      else if (garment.category === '袋款') rotation = -5.5;
      else rotation = 5.5;
    }

    const entry = {
      uid: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemId: garment.id,
      x,
      y,
      scale: 1.0,
      rotation,
      zIndex,
      translucent: false,
    };

    if (!isDrop && canvasMode === 'flatlay') {
      const nextGarments = [
        ...canvasItems.map((ci) => items.find((i) => i.id === ci.itemId)).filter(Boolean),
        garment,
      ];
      setCanvasItems(layoutOutfitItemsOnCanvas(nextGarments, 'flatlay'));
    } else {
      setCanvasItems((prev) => [...prev, entry]);
    }
    notify(
      isDrop
        ? `已將「${garment.name}」拖放加入畫布`
        : canvasMode === 'proportion'
        ? `已將「${garment.name}」對齊加入 175cm 人台刻度`
        : canvasMode === 'flatlay'
        ? `已將「${garment.name}」加入 IG 整齊平鋪網格`
        : `已將「${garment.name}」加入 29CM 雜誌拼貼畫布`
    );
    return entry.uid;
  };

  // Reset single item to its standard category width (1.0x), 0deg upright, and center (or unified 3:4 175cm slot in proportion mode)
  const handleResetCanvasItem = (uid) => {
    setCanvasItems((prev) =>
      prev.map((ci) => {
        if (ci.uid !== uid) return ci;
        if (canvasMode === 'proportion') {
          const g = items.find((i) => i.id === ci.itemId);
          const slot = getProportionSlotForGarment(g);
          return {
            ...ci,
            scale: 1.0,
            rotation: 0,
            x: slot.x,
            y: slot.y,
            zIndex: slot.zIndex,
            translucent: false,
          };
        }
        return { ...ci, scale: 1.0, rotation: 0, x: 50, y: 50, translucent: false };
      })
    );
    notify(
      canvasMode === 'proportion'
        ? '已重設回 175cm 對應刻度與預設圖層順序'
        : '已重設為該分類標準寬度（100%）、0° 垂直與畫布中央位置'
    );
  };

  const handleUpdateCanvasItem = (uid, patch) => {
    setCanvasItems((prev) =>
      prev.map((ci) => (ci.uid === uid ? { ...ci, ...patch } : ci))
    );
  };

  const handleRemoveCanvasItem = (uid) => {
    setCanvasItems((prev) => prev.filter((ci) => ci.uid !== uid));
  };

  const handleBringToFront = (uid) => {
    setCanvasItems((prev) => {
      const maxZ = prev.reduce((m, c) => Math.max(m, c.zIndex || 1), 1);
      return prev.map((ci) => (ci.uid === uid ? { ...ci, zIndex: maxZ + 1 } : ci));
    });
  };

  const handleAdjustZIndex = (uid, delta) => {
    setCanvasItems((prev) =>
      prev.map((ci) =>
        ci.uid === uid
          ? { ...ci, zIndex: Math.max(1, (ci.zIndex || 1) + delta) }
          : ci
      )
    );
  };

  const handleSnapToProportion = () => {
    const selectedGarments = canvasItems
      .map((ci) => items.find((i) => i.id === ci.itemId))
      .filter(Boolean);
    if (!selectedGarments.length) return;
    setCanvasItems(layoutOutfitItemsOnCanvas(selectedGarments, 'proportion'));
    notify('已依 175cm 人台比例對齊，並將袋款、鞋履與配飾自動擺放於左右兩側！');
  };

  const handleToggleSmartCasual = useCallback(() => {
    setIsSmartCasual((prev) => {
      const next = !prev;
      notify(
        next
          ? '👔 已開啟 Smart Casual 模式：解鎖西裝外套搭裇衫、領呔及西褲配皮鞋等斯文層次'
          : '已切換至日常出街模式：啟用 High-Low 街頭混搭去返工感（停用領呔）'
      );
      return next;
    });
  }, [notify]);

  const handleSelectAiProvider = useCallback(
    (nextProvider) => {
      if (nextProvider !== 'gemini' && nextProvider !== 'openai') return;
      saveAiProviderPreference(profileId, nextProvider);
      setAiProvider(nextProvider);
    },
    [profileId]
  );

  const handleSaveAiConfig = ({
    aiProvider: nextProvider,
    geminiApiKey: nextGeminiKey,
    geminiModel: nextGeminiModel,
    geminiLiteModel: nextGeminiLiteModel,
    geminiThinkingLevel: nextThinkingLevel,
    openaiApiKey: nextOpenAiKey,
    openaiBaseUrl: nextBaseUrl,
    openaiModel: nextOpenAiModel,
  } = {}) => {
    if (nextProvider === 'gemini' || nextProvider === 'openai') {
      saveAiProviderPreference(profileId, nextProvider);
      setAiProvider(nextProvider);
    }
    if (nextGeminiKey !== undefined) {
      setGeminiApiKey(String(nextGeminiKey || '').trim());
    }
    if (nextGeminiModel !== undefined) {
      setGeminiModel(sanitizeGeminiModelId(nextGeminiModel));
    }
    if (nextGeminiLiteModel !== undefined) {
      setGeminiLiteModel(String(nextGeminiLiteModel || '').trim());
    }
    if (nextThinkingLevel !== undefined && ['default', 'medium', 'low'].includes(nextThinkingLevel)) {
      setGeminiThinkingLevel(nextThinkingLevel);
    }
    if (nextOpenAiKey !== undefined) {
      setOpenaiApiKey(String(nextOpenAiKey || '').trim());
    }
    if (nextBaseUrl !== undefined) {
      setOpenaiBaseUrl(String(nextBaseUrl || DEFAULT_OPENAI_BASE_URL).trim() || DEFAULT_OPENAI_BASE_URL);
    }
    if (nextOpenAiModel !== undefined) {
      setOpenaiModel(String(nextOpenAiModel || DEFAULT_OPENAI_MODEL).trim() || DEFAULT_OPENAI_MODEL);
    }
  };

  // Active Travel Closet derived data (strictly isolates manual picking + AI Stylist when locked)
  const activeTrip = activeTripId
    ? trips.find((t) => t.id === activeTripId) || null
    : null;
  const activeTripGarments = React.useMemo(
    () => (activeTrip ? getTripGarments(items, tripItems, activeTrip.id) : items),
    [activeTrip, items, tripItems]
  );
  const activeTripUsageMap = React.useMemo(
    () =>
      activeTrip ? computeTripUsageStats(tripItems, ootdLogs, activeTrip.id) : {},
    [activeTrip, tripItems, ootdLogs]
  );

  // Helper to construct URL preserving existing search params (canvas, mode, etc.)
  const getUrlWithView = useCallback((targetView, targetTab = null) => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    if (targetView && targetView !== 'studio') {
      url.searchParams.set('view', targetView);
    } else {
      url.searchParams.delete('view');
    }
    if (targetTab) {
      url.searchParams.set('tab', targetTab);
    } else {
      url.searchParams.delete('tab');
    }
    return url.toString();
  }, []);

  // Central state applicator (invoked on popstate or state transitions)
  const applyHistoryState = useCallback((state) => {
    const v = state?.view || 'studio';
    const tab = state?.tab || null;
    setViewMode(v === 'catalog' ? 'catalog' : 'studio');
    setShowTravelClosetModal(v === 'trips');
    setShowLookbookModal(v === 'lookbook');
    setShowSettingsModal(v === 'settings');

    if (v === 'trips') {
      setTravelInitialSubTab(tab === 'travel-ootd' ? 'travel-ootd' : 'checklist');
    } else if (v === 'lookbook') {
      setLookbookInitialTab(
        tab === 'planned' ? 'planned' : tab === 'history' ? 'history' : 'daily'
      );
    }

    const m = state?.modal || null;
    setShowAddModal(m === 'addItem');
    setActiveDetailItemId(m === 'detail' ? state.modalPayload : null);
    setDetailSubScreen(state?.subScreen || null);
    setTravelPickerOpen(state?.modal === 'tripPicker' || state?.subScreen === 'tripPicker');
    setShowSaveOotdModal(m === 'saveOotd');
    setShowSavePlannedModal(m === 'savePlannedLook');
    setShowApiSettingsModal(m === 'apiSettings');
  }, []);

  // Planned Looks (預訂裝束) handlers — synced into wearHistory with linkedPlannedId (anti-duplicate, retained on delete)
  const handleChangePlannedExpiryMode = useCallback(
    (nextMode) => {
      const saved = savePlannedExpiryMode(nextMode);
      setPlannedExpiryMode(saved);
      plannedExpiryModeRef.current = saved;
      if (saved !== 'manual') {
        let removed = 0;
        setPlannedLooks((prev) => {
          const res = pruneExpiredPlannedLooks(prev, saved);
          removed = res.removedCount;
          return res.removedCount > 0 ? res.list : prev;
        });
        if (removed > 0) {
          notify(`已按新規則自動清理 ${removed} 套過期預訂裝束（相關歷史紀錄已保留）`);
        }
      }
    },
    [notify]
  );

  const handleAutoPrunePlannedLooks = useCallback(() => {
    const mode = plannedExpiryModeRef.current;
    if (mode === 'manual') return;
    setPlannedLooks((prev) => {
      const res = pruneExpiredPlannedLooks(prev, mode);
      return res.removedCount > 0 ? res.list : prev;
    });
  }, []);

  const handleClearExpiredPlannedLooks = useCallback(() => {
    let removed = 0;
    setPlannedLooks((prev) => {
      const res = removeAllExpiredPlannedLooks(prev);
      removed = res.removedCount;
      return res.removedCount > 0 ? res.list : prev;
    });
    if (removed > 0) {
      notify(`已清除 ${removed} 套已過期預訂裝束（相關歷史紀錄已保留）`);
    }
  }, [notify]);

  const handleCreatePlannedLook = useCallback(
    (payload) => {
      const created = createPlannedLook(payload);
      if (!created || created.itemCodes.length === 0) return;
      setPlannedLooks((prev) => [created, ...prev]);

      // Auto-ingest into wearHistory (weather prefilled ONLY when targetDate === today)
      const todayStr = getLocalTodayDateStr();
      const isTargetToday = created.targetDate === todayStr;
      const mergedNote = [created.title, created.note].filter(Boolean).join(' · ');
      const linkedHist = createWearHistoryEntry({
        wornDate: created.targetDate,
        itemCodes: created.itemCodes,
        tempC:
          isTargetToday &&
          effectiveWeather?.temp !== undefined &&
          effectiveWeather?.temp !== null &&
          Number.isFinite(Number(effectiveWeather.temp))
            ? Number(effectiveWeather.temp)
            : null,
        humidity:
          isTargetToday &&
          effectiveWeather?.humidity !== undefined &&
          effectiveWeather?.humidity !== null &&
          Number.isFinite(Number(effectiveWeather.humidity))
            ? Number(effectiveWeather.humidity)
            : null,
        weatherText: isTargetToday
          ? [effectiveWeather?.cityName, effectiveWeather?.condition].filter(Boolean).join(' ').trim()
          : '',
        note: mergedNote,
        linkedPlannedId: created.id,
      });
      if (linkedHist) {
        setWearHistory((prev) => [linkedHist, ...prev]);
      }

      notify(
        `已儲存預訂裝束「${created.title || formatMonthDay(created.targetDate)}」（已同步寫入穿搭歷史）`
      );
    },
    [effectiveWeather, notify]
  );

  const handleUpdatePlannedLook = useCallback(
    (plannedId, payload) => {
      if (!plannedId) return;
      const existing = plannedLooks.find((p) => p && p.id === plannedId);
      if (!existing) return;
      const updated = normalizePlannedLook({
        ...existing,
        ...payload,
        id: plannedId,
        createdAt: existing.createdAt,
      });
      if (!updated || updated.itemCodes.length === 0) return;

      setPlannedLooks((prev) => prev.map((p) => (p.id === plannedId ? updated : p)));

      // Sync linked wearHistory ONLY if it still exists (do NOT recreate if user deleted it)
      const hasLinked = wearHistory.some((h) => h && h.linkedPlannedId === plannedId);
      if (hasLinked) {
        const todayStr = getLocalTodayDateStr();
        const isTargetToday = updated.targetDate === todayStr;
        const mergedNote = [updated.title, updated.note].filter(Boolean).join(' · ');
        setWearHistory((prev) =>
          prev.map((h) => {
            if (!h || h.linkedPlannedId !== plannedId) return h;
            const noWeatherYet =
              (h.tempC === null || h.tempC === undefined) &&
              (h.humidity === null || h.humidity === undefined) &&
              !String(h.weatherText || '').trim();
            return normalizeWearHistoryEntry({
              ...h,
              wornDate: updated.targetDate,
              itemCodes: updated.itemCodes,
              note: mergedNote,
              tempC:
                isTargetToday && noWeatherYet && Number.isFinite(Number(effectiveWeather?.temp))
                  ? Number(effectiveWeather.temp)
                  : h.tempC,
              humidity:
                isTargetToday && noWeatherYet && Number.isFinite(Number(effectiveWeather?.humidity))
                  ? Number(effectiveWeather.humidity)
                  : h.humidity,
              weatherText:
                isTargetToday && noWeatherYet
                  ? [effectiveWeather?.cityName, effectiveWeather?.condition]
                      .filter(Boolean)
                      .join(' ')
                      .trim()
                  : h.weatherText,
              linkedPlannedId: plannedId,
            });
          })
        );
        notify('已更新預訂裝束並同步更新穿搭歷史');
      } else {
        notify('已更新預訂裝束');
      }
    },
    [plannedLooks, wearHistory, effectiveWeather, notify]
  );

  const handleDeletePlannedLook = useCallback(
    (plannedId) => {
      setPlannedLooks((prev) => prev.filter((p) => p.id !== plannedId));
      notify('已移除預訂裝束，相關紀錄仍保留於穿搭歷史');
    },
    [notify]
  );

  const handlePromotePlannedLook = useCallback(
    (entry, validGarments = []) => {
      if (!entry) return;
      const resolvedGarments =
        Array.isArray(validGarments) && validGarments.length > 0
          ? validGarments
          : (Array.isArray(entry.itemCodes) ? entry.itemCodes : [])
              .map((code) => findItemByCodeOrId(items, code))
              .filter(Boolean);
      const itemCodes = resolvedGarments
        .map((g) => normalizeItemCode(g.item_code) || g.id)
        .filter(Boolean);
      if (itemCodes.length === 0) {
        notify('此預訂裝束沒有有效單品，未能轉存', 'error');
        return;
      }

      const displayName =
        entry.title || `${formatMonthDay(entry.targetDate)} 日常穿搭`;
      const newOotd = {
        id: `ootd-${Date.now()}`,
        trip_id: null,
        name: displayName,
        occasion: '',
        tempNote: '',
        weatherNote: '',
        note: entry.note || '',
        canvasMode: 'flatlay',
        item_codes: itemCodes,
        createdAt: entry.targetDate || new Date().toISOString().slice(0, 10),
        items: layoutOutfitItemsOnCanvas(resolvedGarments, 'flatlay'),
      };

      setSavedOotds((prev) => [newOotd, ...prev]);
      setPlannedLooks((prev) => prev.filter((p) => p.id !== entry.id));

      // Keep any linked wearHistory in-sync without creating duplicate entries
      const mergedNote = [entry.title, entry.note].filter(Boolean).join(' · ');
      setWearHistory((prev) =>
        prev.map((h) => {
          if (!h || h.linkedPlannedId !== entry.id) return h;
          return normalizeWearHistoryEntry({
            ...h,
            itemCodes,
            note: mergedNote || h.note,
            linkedPlannedId: entry.id,
          });
        })
      );

      notify(`已將「${displayName}」轉存至日常穿搭，並由預訂裝束移除`);
    },
    [items, notify]
  );

  const handleLoadPlannedLookToCanvas = useCallback(
    (entry) => {
      const codes = Array.isArray(entry?.itemCodes) ? entry.itemCodes : [];
      const matched = [];
      for (const code of codes) {
        const found = findItemByCodeOrId(items, code);
        if (found && !matched.some((g) => g.id === found.id)) matched.push(found);
      }
      if (!matched.length) {
        notify('找不到對應的單品，無法載入畫布', 'error');
        return;
      }
      setCanvasItems(layoutOutfitItemsOnCanvas(matched, canvasMode));
      setMobileTab('studio');
      notify(`已將預訂裝束（${matched.length} 件單品）載入畫布！`);
    },
    [items, canvasMode, notify]
  );

  // Sync Lookbook tab query param cleanly without pushing extra history entries
  const handleChangeLookbookTab = useCallback(
    (tabId) => {
      const safeTab = tabId === 'planned' ? 'planned' : tabId === 'history' ? 'history' : 'daily';
      setLookbookInitialTab(safeTab);
      if (typeof window !== 'undefined' && window.history?.state?.view === 'lookbook') {
        const nextUrl = getUrlWithView('lookbook', safeTab === 'daily' ? null : safeTab);
        window.history.replaceState(
          { ...window.history.state, view: 'lookbook', tab: safeTab },
          '',
          nextUrl
        );
      }
    },
    [getUrlWithView]
  );

  // Wear History (穿搭歷史) handlers — strictly derived from canvasItems & items (no TDZ reference)
  const handleOpenCanvasWearHistory = useCallback(() => {
    const seen = new Set();
    const codes = [];
    for (const ci of Array.isArray(canvasItems) ? canvasItems : []) {
      const found = items.find((it) => it.id === ci.itemId);
      const code = normalizeItemCode(found?.item_code) || found?.id || '';
      if (code && !seen.has(code)) {
        seen.add(code);
        codes.push(code);
      }
    }
    if (codes.length === 0) return;
    setWearHistoryModalConfig({
      mode: 'canvas',
      initialItemCodes: codes,
      initialNote: '',
    });
  }, [canvasItems, items]);

  const handleOpenPlannedWearHistory = useCallback(
    (plannedEntry) => {
      if (!plannedEntry) return;
      const existingLinked = wearHistory.find(
        (h) => h && h.linkedPlannedId === plannedEntry.id
      );
      if (existingLinked) {
        setWearHistoryModalConfig({
          mode: 'edit',
          initialEntry: existingLinked,
          plannedLookId: plannedEntry.id,
          plannedLookTitle: plannedEntry.title || formatMonthDay(plannedEntry.targetDate),
        });
        return;
      }
      setWearHistoryModalConfig({
        mode: 'planned',
        initialItemCodes: Array.isArray(plannedEntry.itemCodes) ? plannedEntry.itemCodes : [],
        initialNote: [plannedEntry.title, plannedEntry.note].filter(Boolean).join(' · '),
        plannedLookId: plannedEntry.id,
        plannedLookTitle: plannedEntry.title || formatMonthDay(plannedEntry.targetDate),
      });
    },
    [wearHistory]
  );

  const handleOpenDailyWearHistory = useCallback((dailyEntry, validGarments = []) => {
    if (!dailyEntry) return;
    const codes =
      Array.isArray(validGarments) && validGarments.length > 0
        ? validGarments.map((g) => normalizeItemCode(g.item_code) || g.id).filter(Boolean)
        : Array.isArray(dailyEntry.item_codes)
        ? dailyEntry.item_codes
        : [];
    setWearHistoryModalConfig({
      mode: 'daily',
      initialItemCodes: codes,
      initialNote: [dailyEntry.name, dailyEntry.note].filter(Boolean).join(' · '),
    });
  }, []);

  const handleOpenBackfillWearHistory = useCallback(() => {
    setWearHistoryModalConfig({
      mode: 'backfill',
      initialItemCodes: [],
      initialNote: '',
    });
  }, []);

  const handleOpenEditWearHistory = useCallback((historyEntry) => {
    if (!historyEntry) return;
    setWearHistoryModalConfig({
      mode: 'edit',
      initialEntry: historyEntry,
    });
  }, []);

  const handleSaveWearHistoryModal = useCallback(
    (payload, options = {}) => {
      if (wearHistoryModalConfig?.mode === 'edit' && wearHistoryModalConfig?.initialEntry?.id) {
        const targetId = wearHistoryModalConfig.initialEntry.id;
        const originalCreatedAt = wearHistoryModalConfig.initialEntry.createdAt;
        const preservedLinkedId = wearHistoryModalConfig.initialEntry.linkedPlannedId || '';
        const updated = normalizeWearHistoryEntry({
          ...payload,
          id: targetId,
          linkedPlannedId: preservedLinkedId,
          createdAt: originalCreatedAt,
        });
        if (updated) {
          setWearHistory((prev) => prev.map((h) => (h.id === targetId ? updated : h)));
          if (options?.removePlannedLook && wearHistoryModalConfig?.plannedLookId) {
            const removeId = wearHistoryModalConfig.plannedLookId;
            setPlannedLooks((prev) => prev.filter((p) => p.id !== removeId));
            notify(`已更新穿搭歷史（${updated.wornDate}），並由預訂裝束移除`);
          } else {
            notify('已更新該筆穿搭歷史紀錄');
          }
        }
      } else {
        const created = createWearHistoryEntry({
          ...payload,
          linkedPlannedId:
            wearHistoryModalConfig?.mode === 'planned'
              ? wearHistoryModalConfig.plannedLookId || ''
              : '',
        });
        if (created && created.itemCodes.length > 0) {
          setWearHistory((prev) => [created, ...prev]);
          if (
            wearHistoryModalConfig?.mode === 'planned' &&
            options?.removePlannedLook &&
            wearHistoryModalConfig?.plannedLookId
          ) {
            const removeId = wearHistoryModalConfig.plannedLookId;
            setPlannedLooks((prev) => prev.filter((p) => p.id !== removeId));
            notify(`已記入穿搭歷史（${created.wornDate}），並由預訂裝束移除`);
          } else {
            notify(`已記入穿搭歷史（${created.wornDate} · ${created.itemCodes.length} 件單品）`);
          }
        }
      }
      setWearHistoryModalConfig(null);
    },
    [wearHistoryModalConfig, notify]
  );

  const handleDeleteWearHistory = useCallback(
    (historyId) => {
      setWearHistory((prev) => prev.filter((h) => h.id !== historyId));
      notify('已刪除該筆穿搭歷史');
    },
    [notify]
  );

  const handleUpdateWearHistoryMeta = useCallback(
    (historyId, { location = '', people = [] } = {}) => {
      if (!historyId) return;
      setWearHistory((prev) =>
        prev.map((h) => {
          if (!h || h.id !== historyId) return h;
          return normalizeWearHistoryEntry({
            ...h,
            location: String(location || '').trim(),
            people: normalizePeopleTags(people),
          });
        })
      );
      notify('已更新地點與人物標籤');
    },
    [notify]
  );

  const handleSaveHistoryToDaily = useCallback(
    (historyEntry) => {
      if (!historyEntry) return;
      const codes = Array.isArray(historyEntry.itemCodes) ? historyEntry.itemCodes : [];
      const resolvedGarments = [];
      for (const code of codes) {
        const found = findItemByCodeOrId(items, code);
        if (found && !resolvedGarments.some((g) => g.id === found.id)) {
          resolvedGarments.push(found);
        }
      }
      if (resolvedGarments.length === 0) {
        notify('找不到有效單品，未能收藏至日常穿搭', 'error');
        return;
      }
      const weatherSummary = formatWearHistoryWeatherSummary(historyEntry);
      const newOotd = {
        id: `ootd-${Date.now()}`,
        trip_id: null,
        name: `${formatMonthDay(historyEntry.wornDate)} 實穿造型`,
        occasion: '',
        tempNote: weatherSummary,
        weatherNote: weatherSummary,
        note: historyEntry.note || '',
        canvasMode: 'flatlay',
        item_codes: resolvedGarments
          .map((g) => normalizeItemCode(g.item_code) || g.id)
          .filter(Boolean),
        createdAt: historyEntry.wornDate,
        items: layoutOutfitItemsOnCanvas(resolvedGarments, 'flatlay'),
      };
      setSavedOotds((prev) => [newOotd, ...prev]);
      notify('已收藏至「日常穿搭」（原歷史紀錄保留）');
    },
    [items, notify]
  );

  const handleLoadHistoryToCanvas = useCallback(
    (historyEntry) => {
      const codes = Array.isArray(historyEntry?.itemCodes) ? historyEntry.itemCodes : [];
      const matched = [];
      for (const code of codes) {
        const found = findItemByCodeOrId(items, code);
        if (found && !matched.some((g) => g.id === found.id)) matched.push(found);
      }
      if (!matched.length) {
        notify('找不到對應的單品，無法載入畫布', 'error');
        return;
      }
      setCanvasItems(layoutOutfitItemsOnCanvas(matched, canvasMode));
      setMobileTab('studio');
      notify(`已將歷史穿搭（${matched.length} 件單品）載入畫布！`);
    },
    [items, canvasMode, notify]
  );

  // Top-level view transition (e.g. clicking '旅行衣櫃', '清單總覽', '穿搭簿', '設定')
  const handleOpenTopView = useCallback(
    (targetView) => {
      const currentDepth = window.history?.state?.depth ?? 0;
      const nextState = {
        ewardrobe: true,
        depth: currentDepth + 1,
        view: targetView,
        modal: null,
        modalPayload: null,
        subScreen: null,
      };
      const nextUrl = getUrlWithView(targetView);
      window.history.pushState(nextState, '', nextUrl);
      applyHistoryState(nextState);
    },
    [applyHistoryState, getUrlWithView]
  );

  // Replace current top-level view cleanly (e.g. Lookbook -> TravelCloset without double pop)
  const handleSwitchTopView = useCallback(
    (targetView) => {
      const currentDepth = window.history?.state?.depth ?? 0;
      const nextState = {
        ewardrobe: true,
        depth: currentDepth > 0 ? currentDepth : 1,
        view: targetView,
        modal: null,
        modalPayload: null,
        subScreen: null,
      };
      const nextUrl = getUrlWithView(targetView);
      if (currentDepth > 0) {
        window.history.replaceState(nextState, '', nextUrl);
      } else {
        window.history.pushState(nextState, '', nextUrl);
      }
      applyHistoryState(nextState);
    },
    [applyHistoryState, getUrlWithView]
  );

  // Secondary modal opening (e.g. '+ 新增單品', ItemDetailModal, TravelItemPickerModal)
  const handleOpenModal = useCallback(
    (modalName, modalPayload = null, subScreen = null) => {
      const currentDepth = window.history?.state?.depth ?? 0;
      const currentView =
        window.history?.state?.view || (viewMode === 'catalog' ? 'catalog' : 'studio');
      const nextState = {
        ewardrobe: true,
        depth: currentDepth + 1,
        view: currentView,
        modal: modalName,
        modalPayload,
        subScreen,
      };
      window.history.pushState(nextState, '', window.location.href);
      applyHistoryState(nextState);
    },
    [applyHistoryState, viewMode]
  );

  // Sub-screen opening (e.g. entering edit mode inside ItemDetailModal)
  const handleOpenDetailEdit = useCallback(
    (itemId) => {
      const currentDepth = window.history?.state?.depth ?? 0;
      const currentView =
        window.history?.state?.view || (viewMode === 'catalog' ? 'catalog' : 'studio');
      const nextState = {
        ewardrobe: true,
        depth: currentDepth + 1,
        view: currentView,
        modal: 'detail',
        modalPayload: itemId,
        subScreen: 'edit',
      };
      window.history.pushState(nextState, '', window.location.href);
      applyHistoryState(nextState);
    },
    [applyHistoryState, viewMode]
  );

  const isClosingHistoryRef = useRef(false);

  // Unified Request Close (synced with ×, Cancel, and history.back())
  const handleRequestClose = useCallback(
    (fallbackView = 'studio') => {
      if (isClosingHistoryRef.current) return;
      const state = window.history?.state;
      if (state?.ewardrobe && typeof state.depth === 'number' && state.depth > 0) {
        isClosingHistoryRef.current = true;
        window.history.back();
        setTimeout(() => {
          isClosingHistoryRef.current = false;
        }, 60);
      } else {
        // Direct link / initial entry (depth === 0)
        const nextUrl = getUrlWithView(fallbackView === 'studio' ? null : fallbackView);
        const nextState = {
          ewardrobe: true,
          depth: 0,
          view: fallbackView,
          modal: null,
          modalPayload: null,
          subScreen: null,
        };
        window.history.replaceState(nextState, '', nextUrl);
        applyHistoryState(nextState);
      }
    },
    [applyHistoryState, getUrlWithView]
  );

  // Close multiple history layers cleanly (e.g. Delete inside Edit -> go back 2 steps)
  const handleCloseMultiple = useCallback(
    (steps = 2, fallbackView = 'studio') => {
      const state = window.history?.state;
      if (state?.ewardrobe && typeof state.depth === 'number' && state.depth >= steps) {
        isClosingHistoryRef.current = true;
        window.history.go(-steps);
        setTimeout(() => {
          isClosingHistoryRef.current = false;
        }, 80);
      } else {
        handleRequestClose(fallbackView);
      }
    },
    [handleRequestClose]
  );

  // Backwards compatibility alias for setViewMode
  const handleSetViewMode = useCallback(
    (nextView) => {
      if (nextView === 'catalog') {
        handleOpenTopView('catalog');
      } else {
        handleRequestClose('studio');
      }
    },
    [handleOpenTopView, handleRequestClose]
  );

  // Initialize history state on mount and listen to popstate
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!window.history.state || !window.history.state.ewardrobe) {
      const initialView = initialUrlParams?.view || 'studio';
      const initialTab = initialUrlParams?.tab || null;
      const initialState = {
        ewardrobe: true,
        depth: 0,
        view: initialView,
        tab: initialTab,
        modal: null,
        modalPayload: null,
        subScreen: null,
      };
      const normalizedUrl =
        initialView === 'trips' && initialTab === 'travel-ootd'
          ? getUrlWithView('trips', 'travel-ootd')
          : window.location.href;
      window.history.replaceState(initialState, '', normalizedUrl);
    }

    const onPopState = (e) => {
      const state = e.state;
      if (!state || !state.ewardrobe) {
        const urlParams = parseStudioUrlParams(window.location.search);
        applyHistoryState({
          ewardrobe: true,
          depth: 0,
          view: urlParams.view || 'studio',
          tab: urlParams.tab || null,
          modal: null,
          modalPayload: null,
          subScreen: null,
        });
        return;
      }
      applyHistoryState(state);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyHistoryState, getUrlWithView, initialUrlParams]);

  // Travel Closet CRUD (strictly separated trips / trip_items / ootd_logs)
  const handleCreateTrip = useCallback(
    (payload) => {
      const newTrip = {
        id: `trip-${Date.now()}`,
        name: payload.name || '新旅行行程',
        startDate: payload.startDate || '',
        endDate: payload.endDate || '',
        location: payload.location || '',
        expectedTemp: payload.expectedTemp || '',
        notes: payload.notes || '',
      };
      setTrips((prev) => [newTrip, ...prev]);
      notify(`🧳 已建立旅行衣櫃「${newTrip.name}」`);
      return newTrip;
    },
    [notify]
  );

  const handleUpdateTrip = useCallback(
    (tripId, patch) => {
      setTrips((prev) =>
        prev.map((t) => (t.id === tripId ? { ...t, ...patch } : t))
      );
      notify('已更新行程資料');
    },
    [notify]
  );

  const handleDeleteTrip = useCallback(
    (tripId) => {
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      setTripItems((prev) => prev.filter((ti) => ti.trip_id !== tripId));
      setOotdLogs((prev) => prev.filter((l) => l.trip_id !== tripId));
      setActiveTripId((curr) => (curr === tripId ? null : curr));
      notify('已刪除該旅行衣櫃及其執箱紀錄');
    },
    [notify]
  );

  const handleAddTripItem = useCallback((tripId, rawCode, status = 'unpacked') => {
    const code = normalizeItemCode(rawCode) || String(rawCode || '').toUpperCase();
    if (!tripId || !code) return;
    setTripItems((prev) => {
      if (prev.some((ti) => ti.trip_id === tripId && normalizeItemCode(ti.item_code) === code)) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `ti-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          trip_id: tripId,
          item_code: code,
          packing_status: status,
          addedAt: new Date().toISOString(),
        },
      ];
    });
  }, []);

  const handleRemoveTripItem = useCallback((tripId, rawCode) => {
    const code = normalizeItemCode(rawCode) || String(rawCode || '').toUpperCase();
    setTripItems((prev) =>
      prev.filter(
        (ti) => !(ti.trip_id === tripId && normalizeItemCode(ti.item_code) === code)
      )
    );
  }, []);

  const handleUpdateTripItemStatus = useCallback((tripId, rawCode, status) => {
    const code = normalizeItemCode(rawCode) || String(rawCode || '').toUpperCase();
    setTripItems((prev) =>
      prev.map((ti) =>
        ti.trip_id === tripId && normalizeItemCode(ti.item_code) === code
          ? { ...ti, packing_status: status }
          : ti
      )
    );
  }, []);

  const handleUpsertOotdLog = useCallback((logDraft) => {
    setOotdLogs((prev) => {
      if (logDraft.id && prev.some((l) => l.id === logDraft.id)) {
        return prev.map((l) => (l.id === logDraft.id ? { ...l, ...logDraft } : l));
      }
      return [
        ...prev,
        {
          id: logDraft.id || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          trip_id: logDraft.trip_id || null,
          date: logDraft.date || '',
          day_label: logDraft.day_label || '',
          weather_note: logDraft.weather_note || '',
          occasion: logDraft.occasion || '',
          status: logDraft.status || 'planned',
          item_codes: Array.isArray(logDraft.item_codes) ? logDraft.item_codes : [],
          note: logDraft.note || '',
          createdAt: new Date().toISOString(),
        },
      ];
    });
  }, []);

  const handleDeleteOotdLog = useCallback((logId) => {
    setOotdLogs((prev) => prev.filter((l) => l.id !== logId));
  }, []);

  const handleLoadCodesToCanvas = useCallback(
    (codes = [], modeOverride = null) => {
      const matched = [];
      for (const code of codes || []) {
        const found = findItemByCodeOrId(items, code);
        if (found && !matched.some((g) => g.id === found.id)) matched.push(found);
      }
      if (!matched.length) {
        notify('找不到對應的單品短 ID，無法載入畫布', 'error');
        return;
      }
      const nextMode = modeOverride || canvasMode;
      setCanvasMode(nextMode);
      setCanvasItems(layoutOutfitItemsOnCanvas(matched, nextMode));
      setMobileTab('studio');
      notify(`已將 ${matched.length} 件單品載入畫布！`);
    },
    [items, canvasMode, notify]
  );

  const copyToClipboard = useCallback(
    async (text, successMsg) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        notify(successMsg);
      } catch {
        notify('複製失敗，請檢查瀏覽器剪貼簿權限', 'error');
      }
    },
    [notify]
  );

  const handleCopyOutfitList = useCallback(() => {
    const garments = canvasItems
      .map((ci) => items.find((i) => i.id === ci.itemId))
      .filter(Boolean);
    if (!garments.length) return;
    const text = formatOutfitPlainText({
      garments,
      weather: effectiveWeather,
      tripName: activeTrip?.name || '',
      canvasMode,
    });
    copyToClipboard(text, `已複製 ${garments.length} 件成套穿搭文字清單！`);
  }, [canvasItems, items, effectiveWeather, activeTrip, canvasMode, copyToClipboard]);

  const handleCopyShareUrl = useCallback(() => {
    const garments = canvasItems
      .map((ci) => items.find((i) => i.id === ci.itemId))
      .filter(Boolean);
    if (!garments.length) return;
    const url = buildCanvasShareUrl({ garments, canvasMode });
    copyToClipboard(url, '已複製穿搭畫布分享連結（含 item_code 與畫布模式）！');
  }, [canvasItems, items, canvasMode, copyToClipboard]);

  // One-Click Auto-Outfit with 3-Tier Auto Fallback (Primary AI -> Secondary AI -> Local Smart Engine)
  const handleAutoOutfit = async () => {
    if (isOfflineRef.current) {
      notify('離線中暫不可用 AI 一鍵搭配功能', 'info');
      return;
    }
    const candidatePoolItems = activeTrip ? activeTripGarments : items;
    if (candidatePoolItems.length === 0) {
      notify(
        activeTrip
          ? `旅行衣櫃「${activeTrip.name}」目前未加入任何單品，請先加入單品！`
          : '衣櫃目前是空的，請先新增單品',
        'error'
      );
      return;
    }
    const scopedPinnedIds = activeTrip
      ? pinnedItemIds.filter((pid) => candidatePoolItems.some((it) => it.id === pid))
      : pinnedItemIds;

    setAutoOutfitLoading(true);
    const currentHistory = recentRecommendationsRef.current;

    const commitHistory = (result) => {
      const nextHistory = recordRecommendationHistory(currentHistory, {
        selectedItems: result.selectedItems,
        pinnedItemIds: scopedPinnedIds,
        themeId: result.themeId,
      });
      recentRecommendationsRef.current = nextHistory;
      setRecentRecommendations(nextHistory);
    };

    try {
      const isRefreshAction = Boolean(autoOutfitNote);
      const excludeItemIds = isRefreshAction
        ? canvasItems
            .map((ci) => ci.itemId || ci.id)
            .filter((id) => id && !scopedPinnedIds.includes(id))
        : [];
      const result = await runAutoOutfitWithFallback({
        profileId,
        primaryProvider: aiProvider,
        geminiApiKey,
        envGeminiApiKey: ENV_GEMINI_API_KEY,
        geminiModel,
        geminiLiteModel,
        geminiThinkingLevel,
        openaiApiKey,
        envOpenaiApiKey: ENV_OPENAI_API_KEY,
        openaiBaseUrl,
        openaiModel,
        items: candidatePoolItems,
        weather: effectiveWeather,
        scenarioText: activeTrip
          ? `${scenarioText ? `${scenarioText} ` : ''}（旅行衣櫃模式：${activeTrip.name}）`
          : scenarioText,
        canvasMode,
        pinnedItemIds: scopedPinnedIds,
        recentHistory: currentHistory,
        excludeItemIds,
        forceRefresh: isRefreshAction,
        seasonMode: activeTrip ? 'all' : wardrobeSeasonMode,
        isAcIndoorMode,
        isSmartCasual,
      });

      setCanvasItems(result.canvasItems);
      commitHistory(result);
      setAutoOutfitNote({
        reason: result.reason,
        tip: result.tip,
        source: result.source,
        modelName: result.modelName,
        fallbackNotice: result.fallbackNotice || '',
        themeLabel: result.themeLabel,
        isSoloLayer: result.isSoloLayer,
        isSummerMode: result.isSummerMode,
        isAcIndoorMode: result.isAcIndoorMode,
        isSmartCasual: result.isSmartCasual,
      });
      setIsOutfitNoteOpen(true);

      if (result.fallbackNotice) {
        notify(`🔄 ${result.fallbackNotice}並完成搭配！`);
      } else if (result.source === 'gemini' || result.source === 'openai') {
        const tag = result.source === 'gemini' ? 'Gemini' : 'OpenAI';
        notify(
          pinnedItemIds.length > 0
            ? `📌 ${tag} (${result.modelName}) 已圍繞必穿單品補齊全套造型！`
            : result.isSummerMode
            ? `☀️ ${tag} 已依香港夏日${result.isAcIndoorMode ? '冷氣房薄外搭' : '單穿'}規則完成搭配！`
            : result.isSmartCasual
            ? `👔 ${tag} 已依 Smart Casual 模式完成斯文層次搭配！`
            : result.themeLabel
            ? `✨ ${tag} 已切換【${result.themeLabel}】風格完成搭配！`
            : `✨ ${tag} (${result.modelName}) 已為你完成穿搭並擺上畫布！`
        );
      } else {
        notify(
          pinnedItemIds.length > 0
            ? `📌 已保留 ${pinnedItemIds.length} 件必穿單品並智能輪換補齊其餘部位！`
            : result.isSummerMode
            ? `☀️ 已套用香港夏日${result.isAcIndoorMode ? '＋❄️ 冷氣房薄外搭' : '清爽單穿'}搭配！`
            : result.isSmartCasual
            ? `👔 已依 Smart Casual 模式完成都會層次配搭！`
            : result.themeLabel
            ? `✨ 已切換【${result.themeLabel}】${
                result.isSoloLayer ? '（單穿層次）' : ''
              }並避開近期重複單品！`
            : `✨ 已根據 ${effectiveWeather.cityName} ${effectiveWeather.temp}°C 完成智能配搭！`
        );
      }
    } finally {
      setAutoOutfitLoading(false);
    }
  };

  // Save current canvas as daily outfit in Lookbook (independent from Travel Closet, trip_id = null)
  const handleSaveOotd = ({ name, occasion = '', tempNote = '', note = '' }) => {
    const itemCodes = canvasItems
      .map((ci) => {
        const g = items.find((i) => i.id === ci.itemId);
        return normalizeItemCode(g?.item_code) || ci.itemId;
      })
      .filter(Boolean);
    const newOotd = {
      id: `ootd-${Date.now()}`,
      trip_id: null,
      name: name || `${effectiveWeather.cityName} ${effectiveWeather.temp}°C 日常穿搭`,
      occasion,
      tempNote,
      weatherNote: tempNote,
      note,
      canvasMode,
      item_codes: itemCodes,
      createdAt: new Date().toISOString().slice(0, 10),
      items: canvasItems.map((ci) => ({ ...ci })),
    };
    setSavedOotds((prev) => [newOotd, ...prev]);
    notify(`已將「${newOotd.name}」存入穿搭簿！`);
  };

  const handleLoadOotdToCanvas = (ootd) => {
    const targetMode = ootd.canvasMode || canvasMode;
    if (ootd.canvasMode) {
      setCanvasMode(ootd.canvasMode);
    }

    const rawCanvasEntries = Array.isArray(ootd.items) ? ootd.items : [];
    const resolvedCanvasEntries = [];
    const seenIds = new Set();

    for (let idx = 0; idx < rawCanvasEntries.length; idx++) {
      const ci = rawCanvasEntries[idx];
      const g = findItemByCodeOrId(items, ci?.itemId || ci?.item_code);
      if (!g || seenIds.has(g.id)) continue;
      seenIds.add(g.id);
      resolvedCanvasEntries.push({
        ...ci,
        itemId: g.id,
        uid: `loaded-${Date.now()}-${idx}`,
      });
    }

    if (resolvedCanvasEntries.length > 0) {
      setCanvasItems(resolvedCanvasEntries);
    } else if (Array.isArray(ootd.item_codes) && ootd.item_codes.length > 0) {
      const matched = [];
      for (const code of ootd.item_codes) {
        const g = findItemByCodeOrId(items, code);
        if (g && !matched.some((m) => m.id === g.id)) matched.push(g);
      }
      if (matched.length === 0) {
        notify('該套裝內的單品已從衣櫃移除，無法載入畫布', 'error');
        return;
      }
      setCanvasItems(layoutOutfitItemsOnCanvas(matched, targetMode));
    } else {
      notify('該套裝沒有可載入的單品資料', 'error');
      return;
    }

    if (ootd.note) {
      setAutoOutfitNote({
        reason: `已載入穿搭「${ootd.name || '日常穿搭'}」`,
        tip: ootd.note,
        source: 'local',
      });
    }
    setMobileTab('studio');
    notify(`已將「${ootd.name || '日常穿搭'}」套用至畫布！`);
  };

  const handleUpdateOotd = (ootdId, patch) => {
    setSavedOotds((prev) =>
      prev.map((o) => (o.id === ootdId ? { ...o, ...patch } : o))
    );
    notify(`已更新「${patch.name || '造型'}」資料`);
  };

  const handleDeleteOotd = (ootdId) => {
    setSavedOotds((prev) => prev.filter((o) => o.id !== ootdId));
    notify('已刪除該造型');
  };

  const activeDetailItem = items.find((i) => i.id === activeDetailItemId) || null;
  const currentCanvasGarments = canvasItems
    .map((ci) => items.find((i) => i.id === ci.itemId))
    .filter(Boolean);

  return (
    <div className="w-full h-[100dvh] flex flex-col bg-[#F6F5F2] text-[#18181B] overflow-hidden">
      {/* Top Editorial Navigation Bar (Minimalist) */}
      <TopNav
        weather={effectiveWeather}
        weatherLoading={weatherLoading}
        selectedCity={selectedCity}
        onToggleCity={() =>
          setSelectedCity((prev) => (prev === 'hongkong' ? 'fukuoka' : 'hongkong'))
        }
        onOpenAddItem={() => handleOpenModal('addItem')}
        onOpenLookbook={() => handleOpenTopView('lookbook')}
        onOpenTravelCloset={() => handleOpenTopView('trips')}
        activeTrip={activeTrip}
        onOpenSettings={() => handleOpenTopView('settings')}
        isAiPanelOpen={isAiPanelOpen}
        onToggleAiPanel={() => setIsAiPanelOpen((v) => !v)}
        itemCount={items.length}
        isOffline={isOffline}
        manualOffline={manualOffline}
        offlineStatusLabel={offlineStatusLabel}
        lastSyncedAt={lastSyncedAt}
        pendingSyncCount={pendingSyncCount}
        onToggleOfflinePill={handleToggleTopNavOfflinePill}
        onRetryPendingSync={() => probeAndReconnect({ manual: true })}
      />

      {/* Desktop Full-Bleed Collapsible 3-Column (30% / 44% / 26%) <-> 2-Column (35% / 65%) Layout */}
      <main className="hidden md:flex flex-1 w-full min-h-0 overflow-hidden">
        {/* Left Column: Visual Wardrobe Wall */}
        <div
          className={`h-full transition-all duration-300 ease-out shrink-0 ${
            isAiPanelOpen ? 'w-[30%]' : 'w-[35%]'
          }`}
        >
          <WardrobePanel
            items={items}
            canvasItems={canvasItems}
            pinnedItemIds={pinnedItemIds}
            onTogglePinItem={handleTogglePinItem}
            sortBy={wardrobeSortBy}
            onChangeSortBy={setWardrobeSortBy}
            seasonMode={wardrobeSeasonMode}
            onChangeSeasonMode={setWardrobeSeasonMode}
            activeTrip={activeTrip}
            tripItems={tripItems}
            tripUsageMap={activeTripUsageMap}
            lastWornMap={lastWornMap}
            currentTemp={effectiveWeather?.temp ?? null}
            onOpenTravelCloset={() => handleOpenTopView('trips')}
            onUnlockTripMode={() => {
              setActiveTripId(null);
              notify('已返回全衣櫃模式');
            }}
            onReorderItems={handleReorderItems}
            onSelectItemDetail={(item) => handleOpenModal('detail', item.id)}
            onAddToCanvas={handleAddToCanvas}
            onOpenAddItem={() => handleOpenModal('addItem')}
          />
        </div>

        {/* Center Column: Styling Canvas Studio */}
        <div
          className={`h-full transition-all duration-300 ease-out shrink-0 ${
            isAiPanelOpen ? 'w-[44%]' : 'w-[65%]'
          }`}
        >
          <CanvasStudio
            items={items}
            canvasItems={canvasItems}
            pinnedItemIds={pinnedItemIds}
            onTogglePinItem={handleTogglePinItem}
            onClearPinnedItems={handleClearPinnedItems}
            canvasMode={canvasMode}
            onChangeCanvasMode={handleChangeCanvasMode}
            onUpdateCanvasItem={handleUpdateCanvasItem}
            onRemoveCanvasItem={handleRemoveCanvasItem}
            onBringToFront={handleBringToFront}
            onAdjustZIndex={handleAdjustZIndex}
            onResetCanvasItem={handleResetCanvasItem}
            onClearCanvas={() => {
              setCanvasItems([]);
              setAutoOutfitNote(null);
              setIsOutfitNoteOpen(false);
            }}
            onAutoOutfit={handleAutoOutfit}
            autoOutfitLoading={autoOutfitLoading}
            autoOutfitNote={autoOutfitNote}
            isOutfitNoteOpen={isOutfitNoteOpen}
            onToggleOutfitNote={() => setIsOutfitNoteOpen((v) => !v)}
            onCloseOutfitNote={() => setIsOutfitNoteOpen(false)}
            isSmartCasual={isSmartCasual}
            onToggleSmartCasual={handleToggleSmartCasual}
            onOpenSaveOotd={() => handleOpenModal('saveOotd')}
            onSnapToProportion={handleSnapToProportion}
            onOpenItemDetail={(garment) => handleOpenModal('detail', garment.id)}
            weather={effectiveWeather}
            activeTrip={activeTrip}
            onCopyOutfitList={handleCopyOutfitList}
            onCopyShareUrl={handleCopyShareUrl}
            onOpenSavePlannedLook={() => handleOpenModal('savePlannedLook')}
            onOpenLogWearHistory={handleOpenCanvasWearHistory}
            allowCanvasDrop={wardrobeSortBy !== 'custom'}
            onDropItemToCanvas={(garment, dropCoords) =>
              handleAddToCanvas(garment, dropCoords)
            }
            isOffline={isOffline}
          />
        </div>

        {/* Right Collapsible Column: AI Stylist Sidebar */}
        <div
          className={`h-full transition-all duration-300 ease-out overflow-hidden shrink-0 min-w-0 ${
            isAiPanelOpen ? 'w-[26%] opacity-100' : 'w-0 opacity-0 pointer-events-none'
          }`}
        >
          <div className="w-full h-full min-w-[260px]">
            <AiStylistPanel
              items={activeTrip ? activeTripGarments : items}
              canvasItems={canvasItems}
              pinnedItemIds={pinnedItemIds}
              recentHistory={recentRecommendations}
              seasonMode={activeTrip ? 'all' : wardrobeSeasonMode}
              isAcIndoorMode={isAcIndoorMode}
              onToggleAcIndoorMode={() => setIsAcIndoorMode((v) => !v)}
              isSmartCasual={isSmartCasual}
              onTogglePinItem={handleTogglePinItem}
              onClearPinnedItems={handleClearPinnedItems}
              weather={effectiveWeather}
              weatherLoading={weatherLoading}
              selectedCity={selectedCity}
              onSelectCity={setSelectedCity}
              onRefreshWeather={() => refreshWeather(selectedCity)}
              onAdjustTemp={(t) => setManualTempOverride(Math.max(0, Math.min(36, t)))}
              onResetManualTemp={() => setManualTempOverride(null)}
              scenarioText={scenarioText}
              onChangeScenarioText={setScenarioText}
              aiProvider={aiProvider}
              geminiApiKey={geminiApiKey}
              geminiModel={geminiModel}
              geminiThinkingLevel={geminiThinkingLevel}
              openaiApiKey={openaiApiKey}
              openaiBaseUrl={openaiBaseUrl}
              openaiModel={openaiModel}
              onSaveAiConfig={handleSaveAiConfig}
              onOpenApiSettings={() => handleOpenModal('apiSettings')}
              onNotify={notify}
              isOffline={isOffline}
            />
          </div>
        </div>
      </main>

      {/* Mobile App View (< 768px): Single Active Page + Fixed Bottom 3-Tab Nav */}
      <main className="flex md:hidden flex-1 w-full min-h-0 overflow-hidden">
        {mobileTab === 'wardrobe' && (
          <div className="w-full h-full">
            <WardrobePanel
              items={items}
              canvasItems={canvasItems}
              pinnedItemIds={pinnedItemIds}
              onTogglePinItem={handleTogglePinItem}
              sortBy={wardrobeSortBy}
              onChangeSortBy={setWardrobeSortBy}
              seasonMode={wardrobeSeasonMode}
              onChangeSeasonMode={setWardrobeSeasonMode}
              activeTrip={activeTrip}
              tripItems={tripItems}
              tripUsageMap={activeTripUsageMap}
              lastWornMap={lastWornMap}
              currentTemp={effectiveWeather?.temp ?? null}
              onOpenTravelCloset={() => handleOpenTopView('trips')}
              onUnlockTripMode={() => {
                setActiveTripId(null);
                notify('已返回全衣櫃模式');
              }}
              onReorderItems={handleReorderItems}
              onSelectItemDetail={(item) => handleOpenModal('detail', item.id)}
              onAddToCanvas={handleAddToCanvas}
              onOpenAddItem={() => handleOpenModal('addItem')}
            />
          </div>
        )}
        {mobileTab === 'studio' && (
          <div className="w-full h-full">
            <CanvasStudio
              items={items}
              canvasItems={canvasItems}
              pinnedItemIds={pinnedItemIds}
              onTogglePinItem={handleTogglePinItem}
              onClearPinnedItems={handleClearPinnedItems}
              canvasMode={canvasMode}
              onChangeCanvasMode={handleChangeCanvasMode}
              onUpdateCanvasItem={handleUpdateCanvasItem}
              onRemoveCanvasItem={handleRemoveCanvasItem}
              onBringToFront={handleBringToFront}
              onAdjustZIndex={handleAdjustZIndex}
              onResetCanvasItem={handleResetCanvasItem}
              onClearCanvas={() => {
                setCanvasItems([]);
                setAutoOutfitNote(null);
                setIsOutfitNoteOpen(false);
              }}
              onAutoOutfit={handleAutoOutfit}
              autoOutfitLoading={autoOutfitLoading}
              autoOutfitNote={autoOutfitNote}
              isOutfitNoteOpen={isOutfitNoteOpen}
              onToggleOutfitNote={() => setIsOutfitNoteOpen((v) => !v)}
              onCloseOutfitNote={() => setIsOutfitNoteOpen(false)}
              isSmartCasual={isSmartCasual}
              onToggleSmartCasual={handleToggleSmartCasual}
              onOpenSaveOotd={() => handleOpenModal('saveOotd')}
              onSnapToProportion={handleSnapToProportion}
              onOpenItemDetail={(garment) => handleOpenModal('detail', garment.id)}
              weather={effectiveWeather}
              activeTrip={activeTrip}
              onCopyOutfitList={handleCopyOutfitList}
              onCopyShareUrl={handleCopyShareUrl}
              onOpenSavePlannedLook={() => handleOpenModal('savePlannedLook')}
              onOpenLogWearHistory={handleOpenCanvasWearHistory}
              isOffline={isOffline}
            />
          </div>
        )}
        {showMobileAiTab && mobileTab === 'ai' && (
          <div className="w-full h-full">
            <AiStylistPanel
              items={activeTrip ? activeTripGarments : items}
              canvasItems={canvasItems}
              pinnedItemIds={pinnedItemIds}
              recentHistory={recentRecommendations}
              seasonMode={activeTrip ? 'all' : wardrobeSeasonMode}
              isAcIndoorMode={isAcIndoorMode}
              onToggleAcIndoorMode={() => setIsAcIndoorMode((v) => !v)}
              isSmartCasual={isSmartCasual}
              onTogglePinItem={handleTogglePinItem}
              onClearPinnedItems={handleClearPinnedItems}
              weather={effectiveWeather}
              weatherLoading={weatherLoading}
              selectedCity={selectedCity}
              onSelectCity={setSelectedCity}
              onRefreshWeather={() => refreshWeather(selectedCity)}
              onAdjustTemp={(t) => setManualTempOverride(Math.max(0, Math.min(36, t)))}
              onResetManualTemp={() => setManualTempOverride(null)}
              scenarioText={scenarioText}
              onChangeScenarioText={setScenarioText}
              aiProvider={aiProvider}
              geminiApiKey={geminiApiKey}
              geminiModel={geminiModel}
              geminiThinkingLevel={geminiThinkingLevel}
              openaiApiKey={openaiApiKey}
              openaiBaseUrl={openaiBaseUrl}
              openaiModel={openaiModel}
              onSaveAiConfig={handleSaveAiConfig}
              onOpenApiSettings={() => handleOpenModal('apiSettings')}
              onNotify={notify}
              isOffline={isOffline}
            />
          </div>
        )}
      </main>

      <MobileBottomNav
        activeTab={mobileTab}
        onChangeTab={setMobileTab}
        canvasCount={canvasItems.length}
        showAiTab={showMobileAiTab}
      />

      {/* Modals */}
      {showAddModal && (
        <AddItemModal
          profileId={profileId}
          existingItems={items}
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          geminiLiteModel={geminiLiteModel}
          geminiThinkingLevel={geminiThinkingLevel}
          isOffline={isOffline}
          onClose={() => handleRequestClose()}
          onAddItem={handleAddItem}
          onNotify={notify}
        />
      )}

      {viewMode === 'catalog' && (
        <CatalogView
          items={items}
          activeTrip={activeTrip}
          tripItems={tripItems}
          ootdLogs={ootdLogs}
          onBackToStudio={() => handleRequestClose('studio')}
          onSelectItemDetail={(item) => handleOpenModal('detail', item.id)}
          onNotify={notify}
        />
      )}

      {activeDetailItem && (
        <ItemDetailModal
          profileId={profileId}
          item={activeDetailItem}
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          geminiLiteModel={geminiLiteModel}
          geminiThinkingLevel={geminiThinkingLevel}
          isOffline={isOffline}
          trips={trips}
          tripItems={tripItems}
          externalIsEditing={detailSubScreen === 'edit'}
          onStartEdit={() => handleOpenDetailEdit(activeDetailItemId)}
          onEndEdit={() => handleRequestClose()}
          onAddTripItem={handleAddTripItem}
          onUpdateTripItemStatus={handleUpdateTripItemStatus}
          onRemoveTripItem={handleRemoveTripItem}
          onOpenTravelCloset={() => handleSwitchTopView('trips')}
          onClose={() => handleRequestClose()}
          onSaveItem={handleSaveItem}
          onPatchItem={handlePatchItem}
          onDeleteItem={(id) => {
            handleDeleteItem(id);
            handleCloseMultiple(detailSubScreen === 'edit' ? 2 : 1);
          }}
          onAddToCanvas={(g) => {
            handleAddToCanvas(g);
            if (viewMode === 'catalog') handleSwitchTopView('studio');
          }}
          onNotify={notify}
          lastWornInfo={
            activeDetailItem
              ? lastWornMap[
                  normalizeItemCode(activeDetailItem.item_code) ||
                    String(activeDetailItem.item_code || '').trim().toUpperCase()
                ] || null
              : null
          }
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          itemCount={items.length}
          profile={profile}
          profileName={profile.name}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          syncError={syncError}
          syncProgressText={syncProgressText}
          isSupabaseConfigured={isSupabaseConfigured}
          isOffline={isOffline}
          manualOffline={manualOffline}
          offlineStatusLabel={offlineStatusLabel}
          cachedImageCount={cachedImageCount}
          pendingSyncCount={pendingSyncCount}
          preloadingImages={preloadingImages}
          preloadProgressText={preloadProgressText}
          onToggleManualOffline={handleToggleManualOfflineSetting}
          onPreloadThumbnails={() => runImagePreload({ silent: false })}
          onClearOfflineCache={handleClearOfflineCache}
          onRetryPendingSync={() => probeAndReconnect({ manual: true })}
          onUpdateCurrentProfile={onUpdateProfile}
          onForceCloudPush={handleForceUploadCloud}
          onForceCloudPull={handleForcePullCloud}
          onSwitchProfile={handleSwitchProfileSafe}
          aiProvider={aiProvider}
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          geminiLiteModel={geminiLiteModel}
          geminiThinkingLevel={geminiThinkingLevel}
          fetchedGeminiModels={fetchedGeminiModels}
          openaiApiKey={openaiApiKey}
          openaiBaseUrl={openaiBaseUrl}
          openaiModel={openaiModel}
          onSelectAiProvider={handleSelectAiProvider}
          onSaveAiConfig={handleSaveAiConfig}
          onUpdateFetchedGeminiModels={setFetchedGeminiModels}
          onOpenApiSettings={() => handleOpenModal('apiSettings')}
          showMobileAiTab={showMobileAiTab}
          onToggleShowMobileAiTab={handleToggleShowMobileAiTab}
          defaultStartTab={defaultStartTab}
          onChangeDefaultStartTab={handleChangeDefaultStartTab}
          onOpenCatalogView={() => handleSwitchTopView('catalog')}
          onExportJson={handleExportJson}
          onImportJsonFile={handleImportJsonFile}
          onNotify={notify}
          onClose={() => handleRequestClose()}
        />
      )}

      {showApiSettingsModal && (
        <ApiSettingsModal
          aiProvider={aiProvider}
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          geminiLiteModel={geminiLiteModel}
          geminiThinkingLevel={geminiThinkingLevel}
          fetchedGeminiModels={fetchedGeminiModels}
          openaiApiKey={openaiApiKey}
          openaiBaseUrl={openaiBaseUrl}
          openaiModel={openaiModel}
          onSelectAiProvider={handleSelectAiProvider}
          onSaveAiConfig={handleSaveAiConfig}
          onUpdateFetchedGeminiModels={setFetchedGeminiModels}
          onNotify={notify}
          onClose={() => handleRequestClose()}
        />
      )}

      {showLookbookModal && (
        <LookbookTravelModal
          items={items}
          savedOotds={savedOotds}
          trips={trips}
          ootdLogs={ootdLogs}
          plannedLooks={plannedLooks}
          wearHistory={wearHistory}
          plannedExpiryMode={plannedExpiryMode}
          onChangePlannedExpiryMode={handleChangePlannedExpiryMode}
          onCreatePlannedLook={handleCreatePlannedLook}
          onUpdatePlannedLook={handleUpdatePlannedLook}
          onDeletePlannedLook={handleDeletePlannedLook}
          onPromotePlannedLook={handlePromotePlannedLook}
          onLoadPlannedLookToCanvas={handleLoadPlannedLookToCanvas}
          onAutoPrunePlannedLooks={handleAutoPrunePlannedLooks}
          onClearExpiredPlannedLooks={handleClearExpiredPlannedLooks}
          onOpenNewWearHistory={handleOpenBackfillWearHistory}
          onOpenEditWearHistory={handleOpenEditWearHistory}
          onUpdateWearHistoryMeta={handleUpdateWearHistoryMeta}
          onDeleteWearHistory={handleDeleteWearHistory}
          onLoadHistoryToCanvas={handleLoadHistoryToCanvas}
          onSaveHistoryToDaily={handleSaveHistoryToDaily}
          onLogPlannedToHistory={handleOpenPlannedWearHistory}
          onLogDailyToHistory={handleOpenDailyWearHistory}
          onChangeActiveTab={handleChangeLookbookTab}
          initialTab={lookbookInitialTab}
          weather={effectiveWeather}
          onClose={() => handleRequestClose('studio')}
          onLoadOotdToCanvas={handleLoadOotdToCanvas}
          onUpdateOotd={handleUpdateOotd}
          onDeleteOotd={handleDeleteOotd}
          onUpsertOotdLog={handleUpsertOotdLog}
          onDeleteOotdLog={handleDeleteOotdLog}
          onOpenTravelCloset={() => handleSwitchTopView('trips')}
          onCopyText={copyToClipboard}
          onNotify={notify}
        />
      )}

      {showTravelClosetModal && (
        <TravelClosetPanel
          items={items}
          savedOotds={savedOotds}
          trips={trips}
          tripItems={tripItems}
          ootdLogs={ootdLogs}
          activeTripId={activeTripId}
          initialSubTab={travelInitialSubTab}
          canvasGarments={currentCanvasGarments}
          isVisualPickerOpen={travelPickerOpen}
          onOpenVisualPicker={() => handleOpenModal('tripPicker')}
          onCloseVisualPicker={() => handleRequestClose()}
          onLockTripMode={(tripId) => {
            setActiveTripId(tripId);
            const t = trips.find((x) => x.id === tripId);
            notify(`🔒 已鎖定旅行衣櫃模式：${t?.name || ''}（手動與 AI 均僅從櫃內揀衫）`);
          }}
          onUnlockTripMode={() => {
            setActiveTripId(null);
            notify('已解除旅行衣櫃鎖定，返回全衣櫃模式');
          }}
          onCreateTrip={handleCreateTrip}
          onUpdateTrip={handleUpdateTrip}
          onDeleteTrip={handleDeleteTrip}
          onAddTripItem={handleAddTripItem}
          onRemoveTripItem={handleRemoveTripItem}
          onUpdateTripItemStatus={handleUpdateTripItemStatus}
          onUpsertOotdLog={handleUpsertOotdLog}
          onDeleteOotdLog={handleDeleteOotdLog}
          onLoadOotdToCanvas={handleLoadOotdToCanvas}
          onUpdateOotd={handleUpdateOotd}
          onDeleteOotd={handleDeleteOotd}
          onCopyText={copyToClipboard}
          onLoadCodesToCanvas={handleLoadCodesToCanvas}
          onNotify={notify}
          onClose={() => handleRequestClose('studio')}
        />
      )}

      {showSaveOotdModal && (
        <SaveOotdModal
          weather={effectiveWeather}
          autoOutfitNote={autoOutfitNote}
          canvasCount={canvasItems.length}
          onClose={() => handleRequestClose()}
          onSave={handleSaveOotd}
        />
      )}

      {showSavePlannedModal && (
        <PlannedLookFormModal
          items={items}
          weather={effectiveWeather}
          initialItemCodes={currentCanvasGarments
            .map((g) => normalizeItemCode(g.item_code) || g.id)
            .filter(Boolean)}
          fromCanvas
          onSave={(payload) => {
            handleCreatePlannedLook(payload);
            handleRequestClose();
          }}
          onClose={() => handleRequestClose()}
        />
      )}

      {wearHistoryModalConfig && (
        <WearHistoryFormModal
          mode={wearHistoryModalConfig.mode}
          items={items}
          weather={effectiveWeather}
          knownPeople={knownHistoryPeople}
          initialEntry={wearHistoryModalConfig.initialEntry || null}
          initialItemCodes={wearHistoryModalConfig.initialItemCodes || []}
          initialNote={wearHistoryModalConfig.initialNote || ''}
          plannedLookTitle={wearHistoryModalConfig.plannedLookTitle || ''}
          onSave={handleSaveWearHistoryModal}
          onClose={() => setWearHistoryModalConfig(null)}
        />
      )}

      {syncConflict && (
        <SyncConflictModal
          profileName={profile.name}
          localModifiedAt={syncConflict.localModifiedAt}
          remoteUpdatedAt={syncConflict.remoteUpdatedAt}
          pendingSyncCount={syncConflict.pendingSyncCount}
          resolving={resolvingConflict}
          onKeepLocal={handleResolveConflictKeepLocal}
          onUseRemote={handleResolveConflictUseRemote}
        />
      )}

      {/* Editorial Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 inset-x-4 mx-auto w-fit z-[70] px-4 py-2 text-xs font-medium shadow-float border backdrop-blur-sm pointer-events-none select-none animate-editorial-in max-w-[92vw] text-center ${
            toast.type === 'error'
              ? 'bg-red-700/50 text-white border-red-900/50'
              : 'bg-[#18181B]/50 text-white border-[#9A5B32]/50'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
