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
import BatchPasteWallModal from './components/BatchPasteWallModal';
import AiCompositeModal from './components/AiCompositeModal';
import PasswordLockScreen from './components/PasswordLockScreen';
import CloudSettingsModal from './components/CloudSettingsModal';
import {
  loadAppData,
  saveAppData,
  exportBackupJson,
  parseBackupJson,
  mergeNewPurchaseItems,
} from './utils/storage';
import { fetchCityWeather, CITIES } from './utils/weather';
import { autoTrimExistingDataUrl } from './utils/imageProcessing';
import { reorderItemsById } from './utils/wardrobeSort';
import {
  isSupabaseConfigured,
  fetchCloudWardrobe,
  pushCloudWardrobe,
  uploadDataUrlToSupabaseStorage,
} from './utils/supabaseClient';
import {
  isAppUnlocked,
  getActivePasswordSource,
  lockAppNow,
} from './utils/authLock';
import {
  generateLocalOutfitRecommendation,
  callGeminiAutoOutfit,
  layoutOutfitItemsOnCanvas,
  getProportionSlotForCategory,
} from './utils/stylistEngine';

export default function App() {
  const initialData = useRef(null);
  if (!initialData.current) {
    initialData.current = loadAppData();
  }

  // Persistent state stored under localStorage key `e_wardrobe_data_v1`
  const [items, setItems] = useState(initialData.current.items);
  const [savedOotds, setSavedOotds] = useState(initialData.current.savedOotds);
  const [trips, setTrips] = useState(initialData.current.trips);
  const [canvasItems, setCanvasItems] = useState(initialData.current.canvasItems);
  const [geminiApiKey, setGeminiApiKey] = useState(initialData.current.geminiApiKey);
  const [geminiModel, setGeminiModel] = useState(initialData.current.geminiModel);
  const [fetchedGeminiModels, setFetchedGeminiModels] = useState(
    initialData.current.fetchedGeminiModels || []
  );
  const [selectedCity, setSelectedCity] = useState(initialData.current.selectedCity);
  const [scenarioText, setScenarioText] = useState(initialData.current.scenarioText);
  const [wardrobeSortBy, setWardrobeSortBy] = useState(
    initialData.current.wardrobeSortBy || 'custom'
  );
  const [pinnedItemIds, setPinnedItemIds] = useState(
    initialData.current.pinnedItemIds || []
  );
  const [dismissedSeedNames, setDismissedSeedNames] = useState(
    initialData.current.dismissedSeedNames || []
  );

  // Studio UI states
  const [unlocked, setUnlocked] = useState(() => isAppUnlocked());
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState('wardrobe'); // 'wardrobe' | 'studio' | 'ai'
  const [canvasMode, setCanvasMode] = useState('flatlay'); // 'flatlay' | 'editorialOffset' | 'proportion'

  // Supabase Cloud Sync states
  const [syncStatus, setSyncStatus] = useState(
    isSupabaseConfigured ? 'syncing' : 'local'
  ); // 'local' | 'syncing' | 'synced' | 'error'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [syncError, setSyncError] = useState('');
  const [syncProgressText, setSyncProgressText] = useState('');
  const [showCloudSettingsModal, setShowCloudSettingsModal] = useState(false);

  const cloudHydratedRef = useRef(false);
  const skipNextAutoSyncRef = useRef(false);
  const debounceSyncTimerRef = useRef(null);
  const latestPayloadRef = useRef(null);

  // Live weather state
  const [liveWeather, setLiveWeather] = useState(() => {
    const c = CITIES[initialData.current.selectedCity] || CITIES.hongkong;
    return {
      cityId: c.id,
      cityName: c.name,
      temp: c.fallbackTemp,
      humidity: c.fallbackHumidity,
      condition: c.fallbackCondition,
      isLive: false,
    };
  });
  const [manualTempOverride, setManualTempOverride] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Auto-outfit states
  const [autoOutfitLoading, setAutoOutfitLoading] = useState(false);
  const [autoOutfitNote, setAutoOutfitNote] = useState(null);
  const [variationSeed, setVariationSeed] = useState(0);

  // Modals & batch actions
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeDetailItemId, setActiveDetailItemId] = useState(null);
  const [showLookbookModal, setShowLookbookModal] = useState(false);
  const [showSaveOotdModal, setShowSaveOotdModal] = useState(false);
  const [showBatchPasteModal, setShowBatchPasteModal] = useState(false);
  const [showAiCompositeModal, setShowAiCompositeModal] = useState(false);
  const [autoTrimmingAll, setAutoTrimmingAll] = useState(false);

  // Editorial Toast
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Automatically persist everything to `e_wardrobe_data_v1`
  useEffect(() => {
    const res = saveAppData({
      items,
      savedOotds,
      trips,
      canvasItems,
      geminiApiKey,
      geminiModel,
      fetchedGeminiModels,
      selectedCity,
      scenarioText,
      wardrobeSortBy,
      pinnedItemIds,
      dismissedSeedNames,
    });
    if (!res.ok && res.error) {
      notify(res.error, 'error');
    }
  }, [
    items,
    savedOotds,
    trips,
    canvasItems,
    geminiApiKey,
    geminiModel,
    fetchedGeminiModels,
    selectedCity,
    scenarioText,
    wardrobeSortBy,
    pinnedItemIds,
    dismissedSeedNames,
    notify,
  ]);

  // Keep a live ref of the latest app payload for async cloud sync callbacks
  latestPayloadRef.current = {
    items,
    savedOotds,
    trips,
    canvasItems,
    geminiApiKey,
    geminiModel,
    fetchedGeminiModels,
    selectedCity,
    scenarioText,
    wardrobeSortBy,
    pinnedItemIds,
    dismissedSeedNames,
  };

  // Helper to apply a pulled cloud payload cleanly to React state without causing echo sync.
  // When `preserveLocalPhotos` is true (initial boot sync), any locally uploaded photos
  // won't be erased if the cloud copy of the same item doesn't have an image yet.
  const applyCloudPayloadToState = useCallback(
    (cloudPayload, { preserveLocalPhotos = false } = {}) => {
      skipNextAutoSyncRef.current = true;
      const cloudDismissed = Array.isArray(cloudPayload.dismissedSeedNames)
        ? cloudPayload.dismissedSeedNames
        : [];
      let cloudItems = Array.isArray(cloudPayload.items) ? cloudPayload.items : [];

      if (preserveLocalPhotos && latestPayloadRef.current?.items?.length > 0) {
        const localItems = latestPayloadRef.current.items;
        const localById = new Map(localItems.map((it) => [it.id, it]));
        const localByName = new Map(
          localItems.map((it) => [String(it.name || '').trim().toLowerCase(), it])
        );

        cloudItems = cloudItems.map((ci) => {
          const localMatch =
            localById.get(ci.id) ||
            localByName.get(String(ci.name || '').trim().toLowerCase());
          if (!localMatch) return ci;
          return {
            ...ci,
            mainImage: ci.mainImage || localMatch.mainImage || '',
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
        cloudDismissed
      );

      if (mergedItems.length > 0) setItems(mergedItems);
      if (Array.isArray(cloudPayload.savedOotds)) setSavedOotds(cloudPayload.savedOotds);
      if (Array.isArray(cloudPayload.trips) && cloudPayload.trips.length > 0) {
        setTrips(cloudPayload.trips);
      }
      if (Array.isArray(cloudPayload.canvasItems)) setCanvasItems(cloudPayload.canvasItems);
      if (cloudPayload.wardrobeSortBy) setWardrobeSortBy(cloudPayload.wardrobeSortBy);
      if (Array.isArray(cloudPayload.pinnedItemIds)) {
        setPinnedItemIds(cloudPayload.pinnedItemIds.map(String));
      }
      if (cloudPayload.selectedCity === 'fukuoka' || cloudPayload.selectedCity === 'hongkong') {
        setSelectedCity(cloudPayload.selectedCity);
      }
      if (typeof cloudPayload.scenarioText === 'string') {
        setScenarioText(cloudPayload.scenarioText);
      }
      if (typeof cloudPayload.geminiModel === 'string' && cloudPayload.geminiModel.trim()) {
        setGeminiModel(cloudPayload.geminiModel.trim());
      }
      if (Array.isArray(cloudPayload.fetchedGeminiModels)) {
        setFetchedGeminiModels(cloudPayload.fetchedGeminiModels);
      }
      setDismissedSeedNames(cloudDismissed);
    },
    []
  );

  // Push current payload to Supabase (migrating Base64 images to Storage bucket `wardrobe-images`)
  const performCloudPush = useCallback(
    async ({ silent = false, showProgress = false } = {}) => {
      if (!isSupabaseConfigured) return;
      setSyncStatus('syncing');
      setSyncError('');
      try {
        const res = await pushCloudWardrobe(latestPayloadRef.current, {
          onProgress: showProgress ? (msg) => setSyncProgressText(msg) : undefined,
        });

        // If any Base64 images were promoted to Supabase Storage Public URLs, update local state cleanly
        if (res.uploadedCount > 0 && res.migratedPayload) {
          skipNextAutoSyncRef.current = true;
          setItems(res.migratedPayload.items);
          setSavedOotds(res.migratedPayload.savedOotds);
        }

        setSyncStatus('synced');
        setLastSyncedAt(res.updatedAt);
        setSyncProgressText('');
        if (!silent) {
          notify(
            res.uploadedCount > 0
              ? `☁️ 已同步至雲端並上傳 ${res.uploadedCount} 張圖片至 Storage！`
              : '☁️ 本機資料已成功同步覆蓋至 Supabase 雲端！'
          );
        }
      } catch (err) {
        const msg = err?.message || '雲端同步失敗，請檢查 Supabase 連線與 RLS 權限';
        setSyncStatus('error');
        setSyncError(msg);
        setSyncProgressText('');
        if (!silent) notify(`⚠️ ${msg}`, 'error');
      }
    },
    [notify]
  );

  // Initial Cloud Pull / Auto-Initialize after unlocking
  useEffect(() => {
    if (!unlocked || !isSupabaseConfigured || cloudHydratedRef.current) return;

    let cancelled = false;
    (async () => {
      setSyncStatus('syncing');
      setSyncError('');
      try {
        const cloud = await fetchCloudWardrobe();
        if (cancelled) return;

        if (cloud.exists && cloud.payload) {
          applyCloudPayloadToState(cloud.payload, { preserveLocalPhotos: true });
          setSyncStatus('synced');
          setLastSyncedAt(cloud.updatedAt || new Date().toISOString());
          cloudHydratedRef.current = true;
          notify('☁️ 已從 Supabase 雲端同步最新衣櫃資料');
        } else {
          // Cloud is empty -> auto-initialize cloud with local data + images
          cloudHydratedRef.current = true;
          setSyncProgressText('首次連線：正在將本機衣櫃與圖片初始化上傳至雲端...');
          await performCloudPush({ silent: true, showProgress: true });
          if (!cancelled) {
            notify('☁️ 雲端尚無資料，已自動將本機衣櫃與圖片初始化上傳至 Supabase！');
          }
        }
      } catch (err) {
        if (cancelled) return;
        cloudHydratedRef.current = true;
        setSyncStatus('error');
        setSyncError(err?.message || '無法連線 Supabase 雲端，已暫時使用本機資料');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [unlocked, applyCloudPayloadToState, performCloudPush, notify]);

  // Debounced (1 second) automatic push to Supabase whenever wardrobe state changes
  useEffect(() => {
    if (!unlocked || !isSupabaseConfigured || !cloudHydratedRef.current) return;

    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }

    setSyncStatus('syncing');
    if (debounceSyncTimerRef.current) {
      clearTimeout(debounceSyncTimerRef.current);
    }

    debounceSyncTimerRef.current = setTimeout(() => {
      performCloudPush({ silent: true, showProgress: false });
    }, 1000);

    return () => {
      if (debounceSyncTimerRef.current) {
        clearTimeout(debounceSyncTimerRef.current);
      }
    };
  }, [
    unlocked,
    items,
    savedOotds,
    trips,
    canvasItems,
    wardrobeSortBy,
    pinnedItemIds,
    selectedCity,
    scenarioText,
    geminiModel,
    fetchedGeminiModels,
    dismissedSeedNames,
    performCloudPush,
  ]);

  // Manual Safety Button 1: Force upload local data & images to overwrite cloud
  const handleForceUploadCloud = async () => {
    await performCloudPush({ silent: false, showProgress: true });
  };

  // Manual Safety Button 2: Re-pull latest data from cloud
  const handleForcePullCloud = async () => {
    if (!isSupabaseConfigured) return;
    setSyncStatus('syncing');
    setSyncError('');
    setSyncProgressText('正在從 Supabase 雲端拉取最新資料...');
    try {
      const cloud = await fetchCloudWardrobe();
      if (cloud.exists && cloud.payload) {
        applyCloudPayloadToState(cloud.payload);
        setSyncStatus('synced');
        setLastSyncedAt(cloud.updatedAt || new Date().toISOString());
        notify(`⬇️ 已從雲端重新拉取最新衣櫃（${cloud.payload.items?.length || 0} 件單品）！`);
      } else {
        setSyncStatus('synced');
        notify('雲端目前沒有資料，請先點擊「強制上傳覆蓋雲端」初始化', 'error');
      }
    } catch (err) {
      const msg = err?.message || '從雲端拉取資料失敗';
      setSyncStatus('error');
      setSyncError(msg);
      notify(`⚠️ ${msg}`, 'error');
    } finally {
      setSyncProgressText('');
    }
  };

  // Notify cleanly once if new seed items were auto-appended into existing localStorage
  useEffect(() => {
    const count = initialData.current?._newlySeededCount || 0;
    if (count > 0 && unlocked) {
      notify(`✨ 已自動為衣櫃追加 ${count} 件新單品（完整保留原有圖片與設定）！`);
    }
  }, [notify, unlocked]);

  // Fetch real-time Open-Meteo weather when city changes
  const refreshWeather = useCallback(async (cityId) => {
    setWeatherLoading(true);
    const data = await fetchCityWeather(cityId);
    setLiveWeather(data);
    setManualTempOverride(null);
    setWeatherLoading(false);
  }, []);

  useEffect(() => {
    refreshWeather(selectedCity);
  }, [selectedCity, refreshWeather]);

  const effectiveWeather = {
    ...liveWeather,
    temp: manualTempOverride !== null ? manualTempOverride : liveWeather.temp,
    isManual: manualTempOverride !== null,
  };

  // JSON Backup & Restore
  const handleExportJson = () => {
    exportBackupJson({
      items,
      savedOotds,
      trips,
      canvasItems,
      geminiApiKey,
      geminiModel,
      fetchedGeminiModels,
      selectedCity,
      scenarioText,
      wardrobeSortBy,
      pinnedItemIds,
      dismissedSeedNames,
    });
    notify(`已下載完整 JSON 備份檔（包含 ${items.length} 件單品與所有設定）`);
  };

  const handleImportJsonFile = async (file) => {
    try {
      const text = await file.text();
      const restored = parseBackupJson(text);
      setItems(restored.items);
      setSavedOotds(restored.savedOotds);
      setTrips(restored.trips);
      setCanvasItems(restored.canvasItems);
      setGeminiApiKey(restored.geminiApiKey);
      setGeminiModel(restored.geminiModel);
      setFetchedGeminiModels(restored.fetchedGeminiModels || []);
      setSelectedCity(restored.selectedCity);
      setScenarioText(restored.scenarioText);
      setWardrobeSortBy(restored.wardrobeSortBy || 'custom');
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

  // One-Click Batch Auto-Trim for all previously uploaded wardrobe photos
  const handleAutoTrimOldImages = async () => {
    const withImages = items.filter((i) => Boolean(i.mainImage));
    if (withImages.length === 0) {
      notify('目前衣櫃尚未上傳實物圖片，可使用「⚡ 批量貼圖換圖」秒速入圖！');
      return;
    }

    setAutoTrimmingAll(true);
    let trimmedCount = 0;
    try {
      const updatedMap = {};
      for (const item of withImages) {
        try {
          const res = await autoTrimExistingDataUrl(item.mainImage, {
            removeBackground: true,
          });
          if (res.trimmed || res.bgRemoved) {
            let finalUrl = res.dataUrl;
            if (isSupabaseConfigured) {
              const up = await uploadDataUrlToSupabaseStorage(
                res.dataUrl,
                `trimmed-${item.id}`
              );
              if (up.uploaded && up.url) finalUrl = up.url;
            }
            updatedMap[item.id] = finalUrl;
            trimmedCount++;
          }
        } catch (err) {
          console.warn(`[AutoTrimAll] Skipped ${item.name}:`, err);
        }
      }

      if (trimmedCount > 0) {
        setItems((prev) =>
          prev.map((it) =>
            updatedMap[it.id] ? { ...it, mainImage: updatedMap[it.id] } : it
          )
        );
        notify(`🔄 已自動整理並裁切 ${trimmedCount} / ${withImages.length} 張舊圖多餘白邊！`);
      } else {
        notify(`已檢查全部 ${withImages.length} 張衣櫃圖片，均已緊貼邊界無多餘白邊！`);
      }
    } finally {
      setAutoTrimmingAll(false);
    }
  };

  // Switch canvas mode; auto-arranges when entering 29CM Offset, 175cm Proportion, or returning from Proportion to Flat-lay
  const handleChangeCanvasMode = (nextMode) => {
    const prevMode = canvasMode;
    setCanvasMode(nextMode);
    if (canvasItems.length === 0) return;

    const selectedGarments = canvasItems
      .map((ci) => items.find((i) => i.id === ci.itemId))
      .filter(Boolean);
    if (selectedGarments.length === 0) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    if (nextMode === 'editorialOffset') {
      setCanvasItems(layoutOutfitItemsOnCanvas(selectedGarments, 'editorialOffset'));
      notify('已切換至「29CM 錯位平鋪」，內搭與外套自動斜向錯開 35% 展現層次！');
    } else if (nextMode === 'proportion') {
      setCanvasItems(layoutOutfitItemsOnCanvas(selectedGarments, 'proportion', { isMobile }));
      notify('已切換至「175cm 比例參考線」，單品已依百分比刻度對齊人台與圖層順序！');
    } else if (prevMode === 'proportion' && nextMode === 'flatlay') {
      setCanvasItems(layoutOutfitItemsOnCanvas(selectedGarments, 'flatlay'));
    }
  };

  // Canvas interactions
  const handleAddToCanvas = (garment) => {
    const maxZ = canvasItems.reduce((m, c) => Math.max(m, c.zIndex || 1), 1);
    const offset = (canvasItems.length % 5) * 4;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    let x = 50 + (offset - 8);
    let y = 50 + (offset - 8);
    let zIndex = maxZ + 1;

    if (canvasMode === 'proportion') {
      const slot = getProportionSlotForCategory(garment.category, isMobile);
      const sameCatCount = canvasItems.filter(
        (ci) => items.find((i) => i.id === ci.itemId)?.category === garment.category
      ).length;
      x = garment.category === '配件' ? slot.x : slot.x + sameCatCount * 3;
      y = garment.category === '配件' ? Math.min(74, slot.y + sameCatCount * 20) : slot.y;
      zIndex = slot.zIndex;
    } else if (canvasMode === 'editorialOffset') {
      if (garment.category === '上衣') {
        x = 30;
        y = 24;
      } else if (garment.category === '外套') {
        x = 45;
        y = 36;
      } else if (garment.category === '下身') {
        x = 68;
        y = 62;
      } else if (garment.category === '鞋履') {
        x = 27;
        y = 77;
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
      } else {
        x = 76;
        y = 21 + (offset % 14);
      }
    }

    const entry = {
      uid: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemId: garment.id,
      x,
      y,
      scale: 1.0,
      zIndex,
      translucent: false,
    };

    setCanvasItems((prev) => [...prev, entry]);
    notify(
      canvasMode === 'proportion'
        ? `已將「${garment.name}」對齊加入 175cm 人台刻度`
        : `已將「${garment.name}」加入畫布（標準分類尺寸）`
    );
  };

  // Reset single item to its standard category width (1.0x) and center (or exact 175cm slot in proportion mode)
  const handleResetCanvasItem = (uid) => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    setCanvasItems((prev) =>
      prev.map((ci) => {
        if (ci.uid !== uid) return ci;
        if (canvasMode === 'proportion') {
          const g = items.find((i) => i.id === ci.itemId);
          const slot = getProportionSlotForCategory(g?.category, isMobile);
          return {
            ...ci,
            scale: 1.0,
            x: slot.x,
            y: slot.y,
            zIndex: slot.zIndex,
            translucent: false,
          };
        }
        return { ...ci, scale: 1.0, x: 50, y: 50, translucent: false };
      })
    );
    notify(
      canvasMode === 'proportion'
        ? '已重設回 175cm 對應刻度與預設圖層順序'
        : '已重設為該分類標準寬度（100%）與畫布中央位置'
    );
  };

  // Toggle 75% translucent x-ray preview on outerwear items
  const handleToggleTranslucentOuterwear = () => {
    const anyOn = canvasItems.some((ci) => {
      const g = items.find((i) => i.id === ci.itemId);
      return g?.category === '外套' && Boolean(ci.translucent);
    });
    setCanvasItems((prev) =>
      prev.map((ci) => {
        const g = items.find((i) => i.id === ci.itemId);
        if (g?.category === '外套') {
          return { ...ci, translucent: !anyOn };
        }
        return ci;
      })
    );
    notify(!anyOn ? '已開啟外套 75% 微透明透視預覽' : '已關閉外套透視預覽');
  };

  // Align inner top collar directly above outerwear collar using Gemini Vision `collarAnchor` & `shoulderWidthRatio`
  const handleAlignCollar = () => {
    const outerEntry = canvasItems.find(
      (ci) => items.find((i) => i.id === ci.itemId)?.category === '外套'
    );
    const topEntry = canvasItems.find(
      (ci) => items.find((i) => i.id === ci.itemId)?.category === '上衣'
    );

    if (!outerEntry || !topEntry) {
      notify('畫布上需同時包含「外套」與「上衣」才能自動對齊領口', 'error');
      return;
    }

    const outerItem = items.find((i) => i.id === outerEntry.itemId);
    const topItem = items.find((i) => i.id === topEntry.itemId);

    const outerAnchor = outerItem?.collarAnchor || { x: 0.5, y: 0.15 };
    const topAnchor = topItem?.collarAnchor || { x: 0.5, y: 0.14 };
    const outerShoulder = outerItem?.shoulderWidthRatio || 0.78;
    const topShoulder = topItem?.shoulderWidthRatio || 0.72;

    // Harmonize inner top width slightly narrower than outerwear shoulder span
    const outerScale = outerEntry.scale || 1.0;
    const matchedTopScale = Math.max(
      0.65,
      Math.min(1.6, Number(((outerScale * (outerShoulder / Math.max(0.35, topShoulder))) * 0.92).toFixed(2)))
    );

    // Align top's collar center horizontally with outer's collar and sit slightly above outer collar to peek out
    const dxPct = (outerAnchor.x - topAnchor.x) * 28;
    const dyPct = (outerAnchor.y - topAnchor.y) * 24 - 3.6;

    const targetTopX = Math.max(12, Math.min(88, outerEntry.x + dxPct));
    const targetTopY = Math.max(10, Math.min(85, outerEntry.y + dyPct));

    const maxZ = canvasItems.reduce((m, c) => Math.max(m, c.zIndex || 1), 2);
    const usedVision = Boolean(outerItem?.collarAnchor || topItem?.collarAnchor);

    setCanvasItems((prev) =>
      prev.map((ci) => {
        if (ci.uid === topEntry.uid) {
          return {
            ...ci,
            x: targetTopX,
            y: targetTopY,
            scale: matchedTopScale,
            zIndex: maxZ,
          };
        }
        if (ci.uid === outerEntry.uid) {
          return {
            ...ci,
            zIndex: maxZ + 1,
          };
        }
        return ci;
      })
    );

    notify(
      usedVision
        ? '🎯 已依 Gemini Vision 領口與肩寬座標精準對齊內搭與外套！'
        : '🎯 已自動對齊內搭領口至外套領口上方（上傳實拍＋API Key 可啟用 Vision 精準錨點）'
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
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    setCanvasItems(layoutOutfitItemsOnCanvas(selectedGarments, 'proportion', { isMobile }));
    notify(
      isMobile
        ? '已依手機版 175cm 人台輪廓對齊（下身 2 → 鞋履 3 → 上衣 4 → 外套 5）'
        : '已依 175cm 百分比刻度對齊人台（圖層：鞋履 1 → 下身 2 → 上衣 3 → 外套 4 → 配件 5）'
    );
  };

  // One-Click Auto-Outfit (Prefers Gemini if API Key exists, smoothly falls back to local smart rules)
  const handleAutoOutfit = async () => {
    if (items.length === 0) {
      notify('衣櫃目前是空的，請先新增單品', 'error');
      return;
    }

    setAutoOutfitLoading(true);
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);

    try {
      if (geminiApiKey?.trim()) {
        try {
          const geminiResult = await callGeminiAutoOutfit({
            apiKey: geminiApiKey,
            model: geminiModel,
            items,
            weather: effectiveWeather,
            scenarioText,
            canvasMode,
            pinnedItemIds,
          });
          setCanvasItems(geminiResult.canvasItems);
          setAutoOutfitNote({
            reason: geminiResult.reason,
            tip: geminiResult.tip,
            source: 'gemini',
            modelName: geminiResult.modelName,
          });
          notify(
            pinnedItemIds.length > 0
              ? `📌 Gemini (${geminiResult.modelName}) 已圍繞必穿單品補齊全套造型！`
              : `✨ Gemini (${geminiResult.modelName}) 已為你完成穿搭並擺上畫布！`
          );
          return;
        } catch (err) {
          console.warn('[AutoOutfit] Gemini fallback to local engine:', err?.message);
        }
      }

      const localResult = generateLocalOutfitRecommendation({
        items,
        weather: effectiveWeather,
        scenarioText,
        canvasMode,
        variationSeed: nextSeed,
        pinnedItemIds,
      });
      setCanvasItems(localResult.canvasItems);
      setAutoOutfitNote({
        reason: localResult.reason,
        tip: localResult.tip,
        source: 'local',
      });
      notify(
        pinnedItemIds.length > 0
          ? `📌 已保留 ${pinnedItemIds.length} 件必穿單品並智能補齊其餘部位！`
          : `✨ 已根據 ${effectiveWeather.cityName} ${effectiveWeather.temp}°C 完成智能配搭！`
      );
    } finally {
      setAutoOutfitLoading(false);
    }
  };

  // Save current canvas as OOTD
  const handleSaveOotd = ({ name, tempNote, note }) => {
    const newOotd = {
      id: `ootd-${Date.now()}`,
      name,
      tempNote,
      note,
      createdAt: new Date().toISOString().slice(0, 10),
      items: canvasItems.map((ci) => ({ ...ci })),
    };
    setSavedOotds((prev) => [newOotd, ...prev]);
    notify(`已將「${name}」儲存至 Lookbook 造型庫！`);
  };

  const handleLoadOotdToCanvas = (ootd) => {
    setCanvasItems((ootd.items || []).map((ci, idx) => ({ ...ci, uid: `loaded-${Date.now()}-${idx}` })));
    if (ootd.note) {
      setAutoOutfitNote({
        reason: `已載入造型「${ootd.name}」`,
        tip: ootd.note,
        source: 'local',
      });
    }
    setMobileTab('studio');
    notify(`已將「${ootd.name}」載入畫布`);
  };

  const handleDeleteOotd = (ootdId) => {
    setSavedOotds((prev) => prev.filter((o) => o.id !== ootdId));
    notify('已刪除該 OOTD 造型');
  };

  // Save AI-synthesized unzipped flat-lay as OOTD cover image (auto-uploads to Supabase Storage if connected)
  const handleSaveAsOotdCover = async ({ coverImage, targetOotdId, newOotdName, tempNote }) => {
    let finalCover = coverImage;
    if (isSupabaseConfigured) {
      const up = await uploadDataUrlToSupabaseStorage(coverImage, 'ootd-cover');
      if (up.uploaded && up.url) finalCover = up.url;
    }

    if (targetOotdId) {
      setSavedOotds((prev) =>
        prev.map((o) => (o.id === targetOotdId ? { ...o, coverImage: finalCover } : o))
      );
      notify('已更新該 OOTD 的 AI 層次封面圖！');
    } else {
      const newOotd = {
        id: `ootd-${Date.now()}`,
        name: newOotdName,
        tempNote,
        note: autoOutfitNote
          ? `${autoOutfitNote.reason} ${autoOutfitNote.tip || ''}`.trim()
          : '由 AI 合成拉開拉鍊 29CM 雜誌平鋪層次封面。',
        createdAt: new Date().toISOString().slice(0, 10),
        items: canvasItems.map((ci) => ({ ...ci })),
        coverImage: finalCover,
      };
      setSavedOotds((prev) => [newOotd, ...prev]);
      notify(`已建立「${newOotdName}」並儲存 AI 封面圖至 Lookbook！`);
    }
  };

  const activeDetailItem = items.find((i) => i.id === activeDetailItemId) || null;
  const currentCanvasGarments = canvasItems
    .map((ci) => items.find((i) => i.id === ci.itemId))
    .filter(Boolean);

  // Render minimalist 29CM Lock Screen when password protection is enabled and locked
  if (!unlocked) {
    const passInfo = getActivePasswordSource();
    return (
      <PasswordLockScreen
        passwordSource={passInfo.source}
        onUnlock={() => setUnlocked(true)}
      />
    );
  }

  return (
    <div className="w-full h-[100dvh] flex flex-col bg-[#F6F5F2] text-[#18181B] overflow-hidden">
      {/* Top Editorial Navigation Bar */}
      <TopNav
        weather={effectiveWeather}
        weatherLoading={weatherLoading}
        selectedCity={selectedCity}
        onToggleCity={() =>
          setSelectedCity((prev) => (prev === 'hongkong' ? 'fukuoka' : 'hongkong'))
        }
        onOpenAddItem={() => setShowAddModal(true)}
        onOpenLookbook={() => setShowLookbookModal(true)}
        onOpenCloudSettings={() => setShowCloudSettingsModal(true)}
        onExportJson={handleExportJson}
        onImportJsonFile={handleImportJsonFile}
        isAiPanelOpen={isAiPanelOpen}
        onToggleAiPanel={() => setIsAiPanelOpen((v) => !v)}
        itemCount={items.length}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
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
            onReorderItems={handleReorderItems}
            onSelectItemDetail={(item) => setActiveDetailItemId(item.id)}
            onAddToCanvas={handleAddToCanvas}
            onOpenAddItem={() => setShowAddModal(true)}
            onOpenBatchPaste={() => setShowBatchPasteModal(true)}
            onAutoTrimOldImages={handleAutoTrimOldImages}
            autoTrimmingAll={autoTrimmingAll}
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
            onToggleTranslucentOuterwear={handleToggleTranslucentOuterwear}
            onAlignCollar={handleAlignCollar}
            onClearCanvas={() => {
              setCanvasItems([]);
              setAutoOutfitNote(null);
            }}
            onAutoOutfit={handleAutoOutfit}
            autoOutfitLoading={autoOutfitLoading}
            autoOutfitNote={autoOutfitNote}
            onDismissOutfitNote={() => setAutoOutfitNote(null)}
            onOpenSaveOotd={() => setShowSaveOotdModal(true)}
            onOpenAiComposite={() => setShowAiCompositeModal(true)}
            onSnapToProportion={handleSnapToProportion}
            weather={effectiveWeather}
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
              items={items}
              canvasItems={canvasItems}
              pinnedItemIds={pinnedItemIds}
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
              geminiApiKey={geminiApiKey}
              onSaveGeminiApiKey={setGeminiApiKey}
              geminiModel={geminiModel}
              onSaveGeminiModel={setGeminiModel}
              fetchedGeminiModels={fetchedGeminiModels}
              onSaveFetchedGeminiModels={setFetchedGeminiModels}
              onOpenCloudSettings={() => setShowCloudSettingsModal(true)}
              onNotify={notify}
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
              onReorderItems={handleReorderItems}
              onSelectItemDetail={(item) => setActiveDetailItemId(item.id)}
              onAddToCanvas={handleAddToCanvas}
              onOpenAddItem={() => setShowAddModal(true)}
              onOpenBatchPaste={() => setShowBatchPasteModal(true)}
              onAutoTrimOldImages={handleAutoTrimOldImages}
              autoTrimmingAll={autoTrimmingAll}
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
              onToggleTranslucentOuterwear={handleToggleTranslucentOuterwear}
              onAlignCollar={handleAlignCollar}
              onClearCanvas={() => {
                setCanvasItems([]);
                setAutoOutfitNote(null);
              }}
              onAutoOutfit={handleAutoOutfit}
              autoOutfitLoading={autoOutfitLoading}
              autoOutfitNote={autoOutfitNote}
              onDismissOutfitNote={() => setAutoOutfitNote(null)}
              onOpenSaveOotd={() => setShowSaveOotdModal(true)}
              onOpenAiComposite={() => setShowAiCompositeModal(true)}
              onSnapToProportion={handleSnapToProportion}
              weather={effectiveWeather}
            />
          </div>
        )}
        {mobileTab === 'ai' && (
          <div className="w-full h-full">
            <AiStylistPanel
              items={items}
              canvasItems={canvasItems}
              pinnedItemIds={pinnedItemIds}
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
              geminiApiKey={geminiApiKey}
              onSaveGeminiApiKey={setGeminiApiKey}
              geminiModel={geminiModel}
              onSaveGeminiModel={setGeminiModel}
              fetchedGeminiModels={fetchedGeminiModels}
              onSaveFetchedGeminiModels={setFetchedGeminiModels}
              onOpenCloudSettings={() => setShowCloudSettingsModal(true)}
              onNotify={notify}
            />
          </div>
        )}
      </main>

      <MobileBottomNav
        activeTab={mobileTab}
        onChangeTab={setMobileTab}
        canvasCount={canvasItems.length}
      />

      {/* Modals */}
      {showAddModal && (
        <AddItemModal
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          onClose={() => setShowAddModal(false)}
          onAddItem={handleAddItem}
          onNotify={notify}
        />
      )}

      {activeDetailItem && (
        <ItemDetailModal
          item={activeDetailItem}
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          onClose={() => setActiveDetailItemId(null)}
          onSaveItem={handleSaveItem}
          onDeleteItem={handleDeleteItem}
          onAddToCanvas={handleAddToCanvas}
          onNotify={notify}
        />
      )}

      {showBatchPasteModal && (
        <BatchPasteWallModal
          items={items}
          sortBy={wardrobeSortBy}
          onChangeSortBy={setWardrobeSortBy}
          onReorderItems={handleReorderItems}
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          onPatchItem={handlePatchItem}
          onClose={() => setShowBatchPasteModal(false)}
          onNotify={notify}
        />
      )}

      {showAiCompositeModal && (
        <AiCompositeModal
          canvasGarments={currentCanvasGarments}
          savedOotds={savedOotds}
          weather={effectiveWeather}
          geminiApiKey={geminiApiKey}
          fetchedGeminiModels={fetchedGeminiModels}
          onClose={() => setShowAiCompositeModal(false)}
          onSaveAsOotdCover={handleSaveAsOotdCover}
          onNotify={notify}
        />
      )}

      {showLookbookModal && (
        <LookbookTravelModal
          items={items}
          savedOotds={savedOotds}
          trips={trips}
          onClose={() => setShowLookbookModal(false)}
          onLoadOotdToCanvas={handleLoadOotdToCanvas}
          onDeleteOotd={handleDeleteOotd}
          onUpdateTrips={setTrips}
          onNotify={notify}
        />
      )}

      {showSaveOotdModal && (
        <SaveOotdModal
          weather={effectiveWeather}
          autoOutfitNote={autoOutfitNote}
          canvasCount={canvasItems.length}
          onClose={() => setShowSaveOotdModal(false)}
          onSave={handleSaveOotd}
        />
      )}

      {showCloudSettingsModal && (
        <CloudSettingsModal
          items={items}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          syncError={syncError}
          syncProgressText={syncProgressText}
          onForceUploadCloud={handleForceUploadCloud}
          onForcePullCloud={handleForcePullCloud}
          onLockNow={() => {
            lockAppNow();
            setUnlocked(false);
          }}
          onClose={() => setShowCloudSettingsModal(false)}
          onNotify={notify}
        />
      )}

      {/* Editorial Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-16 md:bottom-5 inset-x-4 mx-auto w-fit z-[70] px-4 py-2 text-xs font-medium shadow-float border animate-editorial-in max-w-[92vw] text-center ${
            toast.type === 'error'
              ? 'bg-red-700 text-white border-red-900'
              : 'bg-[#18181B] text-white border-[#9A5B32]/60'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
