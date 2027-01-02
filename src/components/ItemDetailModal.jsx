import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  ExternalLink,
  Search,
  Upload,
  Trash2,
  Plus,
  Images,
  Loader2,
  ZoomIn,
  Crosshair,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  Link2,
  ClipboardPaste,
  Luggage,
  ChevronDown,
  ChevronUp,
  Check,
  Clock,
} from 'lucide-react';
import { ITEM_CATEGORIES } from '../data/defaultWardrobe';
import {
  getSubCategoriesForMain,
  getDefaultSubCategory,
  inferSubCategoryForMain,
  inferTaxonomyForItem,
  isValidSubCategory,
} from '../utils/taxonomy';
import {
  processMainGarmentImage,
  removeBackgroundWithImgly,
  processInspoImage,
  extractImageBlobFromClipboard,
} from '../utils/imageProcessing';
import {
  isSupabaseConfigured,
  uploadDataUrlToSupabaseStorage,
} from '../utils/supabaseClient';
import { MAIN_PROFILE_ID } from '../utils/profiles';
import {
  SEASON_OPTIONS,
  WARDROBE_BIN_OPTIONS,
  VALID_WARDROBE_BINS,
  ensureItemSeasons,
  toggleSeasonSelection,
  formatItemSeasonLabels,
  getItemWardrobeBin,
  getWardrobeBinMeta,
  hasManualWardrobeBinOverride,
  syncSeasonsForWardrobeBin,
} from '../utils/seasons';
import {
  analyzeGarmentAnchorsWithGemini,
  recognizeGarmentMetadataWithGemini,
} from '../utils/stylistEngine';
import {
  MATERIAL_OPTIONS,
  THICKNESS_OPTIONS,
  hasItemReservedMarker,
  normalizeItemCode,
  isPantsItem,
  isNoBeltRequired,
} from '../utils/itemMeta';
import GarmentIllustration from './GarmentIllustration';
import ImageCropModal from './ImageCropModal';
import ImageLightboxModal from './ImageLightboxModal';

const CHECKERBOARD_BG_STYLE = {
  backgroundColor: '#FFFFFF',
  backgroundImage:
    'linear-gradient(45deg, #F0EDE6 25%, transparent 25%), linear-gradient(-45deg, #F0EDE6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F0EDE6 75%), linear-gradient(-45deg, transparent 75%, #F0EDE6 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
};

export default function ItemDetailModal({
  profileId = MAIN_PROFILE_ID,
  item,
  geminiApiKey,
  geminiModel,
  geminiLiteModel = '',
  geminiThinkingLevel = 'default',
  trips = [],
  tripItems = [],
  externalIsEditing = false,
  onStartEdit,
  onEndEdit,
  onAddTripItem,
  onUpdateTripItemStatus,
  onRemoveTripItem,
  onOpenTravelCloset,
  onClose,
  onSaveItem,
  onPatchItem,
  onDeleteItem,
  onAddToCanvas,
  onNotify,
  lastWornInfo = null,
  isOffline = false,
}) {
  const LAST_TRIP_STORAGE_KEY = 'ewardrobe_last_travel_trip_id';
  const PACKING_STATUS_OPTIONS = [
    { id: 'unpacked', label: '未執' },
    { id: 'packed', label: '已執' },
    { id: 'airport', label: '去程機場' },
  ];
  const [travelExpanded, setTravelExpanded] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState(() => {
    try {
      const saved = localStorage.getItem(LAST_TRIP_STORAGE_KEY);
      if (saved && trips.some((t) => t.id === saved)) return saved;
    } catch {}
    return trips[0]?.id || '';
  });
  const [pendingTripStatus, setPendingTripStatus] = useState('unpacked');

  useEffect(() => {
    if (trips.length === 0) {
      setSelectedTripId('');
      return;
    }
    if (!trips.some((t) => t.id === selectedTripId)) {
      try {
        const saved = localStorage.getItem(LAST_TRIP_STORAGE_KEY);
        if (saved && trips.some((t) => t.id === saved)) {
          setSelectedTripId(saved);
          return;
        }
      } catch {}
      setSelectedTripId(trips[0].id);
    }
  }, [trips, selectedTripId]);

  const normalizedCode = normalizeItemCode(item?.item_code) || String(item?.item_code || '').toUpperCase();
  const activeSelectedTrip = trips.find((t) => t.id === selectedTripId) || trips[0] || null;
  const existingTripEntry = activeSelectedTrip
    ? tripItems.find(
        (ti) =>
          ti.trip_id === activeSelectedTrip.id &&
          normalizeItemCode(ti.item_code) === normalizedCode
      )
    : null;
  const currentStatusLabel =
    PACKING_STATUS_OPTIONS.find((s) => s.id === existingTripEntry?.packing_status)?.label || '未執';
  const initialTaxonomy = inferTaxonomyForItem(item);

  // Default strictly to Read-Only View Mode; unlocks full form only after clicking "✏️ 編輯資料"
  const [isEditing, setIsEditing] = useState(Boolean(externalIsEditing));
  const suppressEndEditRef = useRef(false);

  const [brand, setBrand] = useState(item.brand || '');
  const [name, setName] = useState(item.name || '');
  const [category, setCategory] = useState(initialTaxonomy.category);
  const [subCategory, setSubCategory] = useState(initialTaxonomy.sub_category);
  const [color, setColor] = useState(item.color || '');
  const [tempRange, setTempRange] = useState(item.tempRange || '');
  const [fit, setFit] = useState(item.fit || '');
  const [material, setMaterial] = useState(item.material || '');
  const [thickness, setThickness] = useState(item.thickness || '');
  const [noBeltRequired, setNoBeltRequired] = useState(
    isPantsItem(initialTaxonomy) && item.noBeltRequired === true
  );
  const [reservedNote, setReservedNote] = useState(item.reserved_note || '');
  const [reservedDate, setReservedDate] = useState(item.reserved_date || '');
  const [tagsText, setTagsText] = useState((item.tags || []).join(', '));
  const [seasons, setSeasons] = useState(() => ensureItemSeasons(item).seasons);
  const [wardrobeBin, setWardrobeBin] = useState(() =>
    item.wardrobeBin && VALID_WARDROBE_BINS.has(item.wardrobeBin) ? item.wardrobeBin : ''
  );
  const [productUrl, setProductUrl] = useState(item.productUrl || '');
  const [mainImage, setMainImage] = useState(item.mainImage || '');
  const [originalImage, setOriginalImage] = useState(
    item.originalImage || item.mainImage || ''
  );
  const [backImage, setBackImage] = useState(item.backImage || '');
  const [backOriginalImage, setBackOriginalImage] = useState(
    item.backOriginalImage || item.backImage || ''
  );
  const [backUrlInput, setBackUrlInput] = useState('');
  const [inspoImages, setInspoImages] = useState(item.inspoImages || []);
  const [collarAnchor, setCollarAnchor] = useState(item.collarAnchor || null);
  const [shoulderWidthRatio, setShoulderWidthRatio] = useState(item.shoulderWidthRatio || null);

  const [processingMain, setProcessingMain] = useState(false);
  const [visionLoading, setVisionLoading] = useState(false);
  const [bgProgressText, setBgProgressText] = useState('');
  const [mainImageNote, setMainImageNote] = useState('');
  const [mainImageError, setMainImageError] = useState('');
  const [processingBack, setProcessingBack] = useState(false);
  const [backBgProgressText, setBackBgProgressText] = useState('');
  const [backImageNote, setBackImageNote] = useState('');
  const [backImageError, setBackImageError] = useState('');
  const [processingInspo, setProcessingInspo] = useState(false);
  const [lightboxState, setLightboxState] = useState(null);
  const [cropTarget, setCropTarget] = useState(null);
  const [pasteTarget, setPasteTarget] = useState(item.mainImage ? 'inspo' : 'main');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const mainInputRef = useRef(null);
  const backInputRef = useRef(null);
  const inspoInputRef = useRef(null);
  const categoryRef = useRef(category);
  const rawMainSourceRef = useRef(null);
  const rawBackSourceRef = useRef(null);
  const handledPasteRef = useRef(new WeakSet());
  const processingLockRef = useRef(false);
  const backProcessingLockRef = useRef(false);
  const editSnapshotRef = useRef(null);

  const subCategoryOptions = getSubCategoriesForMain(category);

  const syncFormFromSource = useCallback((src) => {
    const tax = inferTaxonomyForItem(src);
    setBrand(src.brand || '');
    setName(src.name || '');
    setCategory(tax.category);
    setSubCategory(tax.sub_category);
    setColor(src.color || '');
    setTempRange(src.tempRange || '');
    setFit(src.fit || '');
    setMaterial(src.material || '');
    setThickness(src.thickness || '');
    setNoBeltRequired(isPantsItem(tax) && src.noBeltRequired === true);
    setReservedNote(src.reserved_note || '');
    setReservedDate(src.reserved_date || '');
    setTagsText((src.tags || []).join(', '));
    setSeasons(ensureItemSeasons(src).seasons);
    setWardrobeBin(
      src.wardrobeBin && VALID_WARDROBE_BINS.has(src.wardrobeBin) ? src.wardrobeBin : ''
    );
    setProductUrl(src.productUrl || '');
    setMainImage(src.mainImage || '');
    setOriginalImage(src.originalImage || src.mainImage || '');
    setBackImage(src.backImage || '');
    setBackOriginalImage(src.backOriginalImage || src.backImage || '');
    setBackUrlInput('');
    setInspoImages(src.inspoImages || []);
    setCollarAnchor(src.collarAnchor || null);
    setShoulderWidthRatio(src.shoulderWidthRatio || null);
    setMainImageNote('');
    setMainImageError('');
    setBackImageNote('');
    setBackImageError('');
    setActiveImageIndex(0);
    setConfirmDelete(false);
    rawMainSourceRef.current = null;
    rawBackSourceRef.current = null;
  }, []);

  // Reset to View Mode cleanly whenever a different garment is opened
  useEffect(() => {
    setIsEditing(false);
    editSnapshotRef.current = null;
    syncFormFromSource(item);
    setPasteTarget(item.mainImage ? 'inspo' : 'main');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  // Keep activeImageIndex valid if backImage is removed
  useEffect(() => {
    if (!mainImage || !backImage) {
      setActiveImageIndex(0);
    }
  }, [mainImage, backImage]);

  // Keep wardrobeBin & seasons synced when toggled directly from Read-Only View Mode
  useEffect(() => {
    if (isEditing) return;
    setWardrobeBin(
      item.wardrobeBin && VALID_WARDROBE_BINS.has(item.wardrobeBin) ? item.wardrobeBin : ''
    );
    setSeasons(ensureItemSeasons(item).seasons);
  }, [isEditing, item]);

  useEffect(() => {
    categoryRef.current = category;
  }, [category]);

  const handleEnterEditMode = () => {
    editSnapshotRef.current = {
      brand,
      name,
      category,
      sub_category: subCategory,
      color,
      tempRange,
      fit,
      material,
      thickness,
      noBeltRequired: isPantsItem({ category, sub_category: subCategory }) && Boolean(noBeltRequired),
      reserved_note: reservedNote,
      reserved_date: reservedDate,
      tags: tagsText
        .split(/[,，、/#]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      seasons: [...seasons],
      ...(wardrobeBin ? { wardrobeBin } : {}),
      productUrl,
      mainImage,
      originalImage,
      backImage,
      backOriginalImage,
      inspoImages: [...inspoImages],
      collarAnchor,
      shoulderWidthRatio,
    };
    setConfirmDelete(false);
    setMainImageNote('');
    setMainImageError('');
    setBackImageNote('');
    setBackImageError('');
    // Protect existing main image by defaulting clipboard paste target to Inspo photos
    setPasteTarget(mainImage ? 'inspo' : 'main');
    setIsEditing(true);
    onStartEdit?.();
  };

  const handleCancelEdit = useCallback(() => {
    const snap = editSnapshotRef.current || item;
    syncFormFromSource(snap);
    // Roll back any live image patch made during edit if user cancels
    if (
      editSnapshotRef.current &&
      (editSnapshotRef.current.mainImage !== mainImage ||
        editSnapshotRef.current.originalImage !== originalImage ||
        (editSnapshotRef.current.backImage || '') !== backImage ||
        (editSnapshotRef.current.backOriginalImage || '') !== backOriginalImage)
    ) {
      onPatchItem?.(item.id, {
        mainImage: editSnapshotRef.current.mainImage,
        originalImage: editSnapshotRef.current.originalImage,
        backImage: editSnapshotRef.current.backImage || '',
        backOriginalImage: editSnapshotRef.current.backOriginalImage || '',
      });
    }
    editSnapshotRef.current = null;
    setCropTarget(null);
    setIsEditing(false);
    if (suppressEndEditRef.current) {
      suppressEndEditRef.current = false;
    } else {
      onEndEdit?.();
    }
  }, [backImage, backOriginalImage, item, mainImage, onEndEdit, onPatchItem, originalImage, syncFormFromSource]);

  useEffect(() => {
    if (externalIsEditing && !isEditing) {
      handleEnterEditMode();
    } else if (!externalIsEditing && isEditing) {
      // History already popped: do NOT trigger another history.back()
      suppressEndEditRef.current = true;
      handleCancelEdit();
    }
  }, [externalIsEditing]);

  // Escape & ArrowLeft/ArrowRight key behavior
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (lightboxState) {
          setLightboxState(null);
        } else if (cropTarget) {
          setCropTarget(null);
        } else if (isEditing) {
          handleCancelEdit();
        } else {
          onClose?.();
        }
        return;
      }
      if (!isEditing && !lightboxState && mainImage && backImage) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          setActiveImageIndex((prev) => (prev === 0 ? 1 : 0));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [backImage, cropTarget, handleCancelEdit, isEditing, lightboxState, mainImage, onClose]);

  const openGarmentLightbox = useCallback(
    (requestedIndex = 0) => {
      const slides = [];
      if (mainImage) {
        slides.push({
          src: mainImage,
          label: backImage ? '主單品圖 · 正面' : '主單品圖',
          isCutout: true,
        });
      }
      if (backImage) {
        slides.push({
          src: backImage,
          label: mainImage ? '主單品圖 · 背面' : '主單品圖 · 背面',
          isCutout: true,
        });
      }
      if (slides.length === 0) return;
      const safeIdx = Math.max(0, Math.min(requestedIndex, slides.length - 1));
      setLightboxState({ slides, initialIndex: safeIdx });
    },
    [backImage, mainImage]
  );

  const openInspoLightbox = useCallback(
    (requestedIndex = 0) => {
      if (!Array.isArray(inspoImages) || inspoImages.length === 0) return;
      const total = inspoImages.length;
      const slides = inspoImages
        .map((src, idx) => ({
          src,
          label: total > 1 ? `買家上身實拍 ${idx + 1}/${total}` : '買家上身實拍',
          isCutout: false,
        }))
        .filter((s) => Boolean(s.src));
      if (slides.length === 0) return;
      const safeIdx = Math.max(0, Math.min(requestedIndex, slides.length - 1));
      setLightboxState({ slides, initialIndex: safeIdx });
    },
    [inspoImages]
  );

  const handleCategoryChange = (nextMain) => {
    setCategory(nextMain);
    if (!isValidSubCategory(nextMain, subCategory)) {
      const inferred = name.trim()
        ? inferSubCategoryForMain(nextMain, { brand, name, fit })
        : getDefaultSubCategory(nextMain);
      setSubCategory(inferred);
    }
  };

  // "✨ AI 辨識填表" inside Edit Mode
  const runVisionAutoFill = useCallback(
    async (imageSource, { manualTrigger = true } = {}) => {
      if (!imageSource) return;
      if (isOffline) {
        if (manualTrigger) {
          onNotify('離線中暫不可用 AI 辨識填表', 'info');
        }
        return;
      }
      if (!geminiApiKey?.trim()) {
        if (manualTrigger) {
          onNotify('請先於「⚙️ 設定 → 🔑 API 設定」或右側「AI 造型顧問」填寫 Gemini API Key', 'error');
        }
        return;
      }
      setVisionLoading(true);
      setMainImageError('');
      try {
        const meta = await recognizeGarmentMetadataWithGemini({
          apiKey: geminiApiKey,
          model: geminiModel,
          liteModel: geminiLiteModel,
          thinkingLevel: geminiThinkingLevel,
          imageDataUrl: imageSource,
          productUrl,
        });
        if (meta.brand) setBrand(meta.brand);
        if (meta.name) setName(meta.name);
        if (meta.category) {
          setCategory(meta.category);
          if (meta.sub_category && isValidSubCategory(meta.category, meta.sub_category)) {
            setSubCategory(meta.sub_category);
          } else {
            setSubCategory(inferSubCategoryForMain(meta.category, meta));
          }
        }
        if (meta.color) setColor(meta.color);
        if (meta.tempRange) setTempRange(meta.tempRange);
        if (meta.fit) setFit(meta.fit);
        if (meta.tags?.length) setTagsText(meta.tags.join(', '));
        if (meta.collarAnchor) setCollarAnchor(meta.collarAnchor);
        if (meta.shoulderWidthRatio) setShoulderWidthRatio(meta.shoulderWidthRatio);
        setMainImageNote('✨ Gemini Vision 已自動辨識並更新單品欄位與領口座標！');
        onNotify('✨ Gemini Vision 已完成看圖辨識填表！');
      } catch (err) {
        const errMsg = err?.message || '請檢查 Gemini API Key 或網絡狀態';
        if (manualTrigger) {
          setMainImageError(`AI 辨識填表失敗：${errMsg}`);
          onNotify(`⚠️ AI 辨識填表失敗：${errMsg}`, 'error');
        }
      } finally {
        setVisionLoading(false);
      }
    },
    [geminiApiKey, geminiModel, onNotify, productUrl]
  );

  // Unified upload/paste handler (Edit Mode only): preserves intact `originalImage` first
  const handleProcessMainBlob = useCallback(
    async (fileOrBlob) => {
      if (!fileOrBlob || processingLockRef.current) return;
      processingLockRef.current = true;
      rawMainSourceRef.current = fileOrBlob;

      setProcessingMain(true);
      setMainImageError('');
      setMainImageNote('');
      setBgProgressText('正在載入完整原圖...');

      try {
        const { dataUrl } = await processMainGarmentImage(fileOrBlob, {
          removeBackground: false,
          autoTrim: false,
          maxSize: 960,
        });

        setOriginalImage(dataUrl);
        setMainImage(dataUrl);
        setPasteTarget('inspo');
        setMainImageNote('🖼️ 已更新為完整原圖；如需透明底可點下方「✂️ 去背」或「📐 剪裁／放大」');
        onNotify('🖼️ 已更新為主圖（保留完整原圖）');
        onPatchItem?.(item.id, { mainImage: dataUrl, originalImage: dataUrl });

        if (isSupabaseConfigured && !isOffline) {
          uploadDataUrlToSupabaseStorage(dataUrl, `orig-${item.id}`, profileId).then((res) => {
            if (res.uploaded && res.url) {
              setOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
              setMainImage((prev) => (prev === dataUrl ? res.url : prev));
              onPatchItem?.(item.id, { mainImage: res.url, originalImage: res.url });
            }
          });
        }

        if (!isOffline && geminiApiKey?.trim()) {
          analyzeGarmentAnchorsWithGemini({
            apiKey: geminiApiKey,
            model: geminiModel,
            liteModel: geminiLiteModel,
            thinkingLevel: geminiThinkingLevel,
            imageDataUrl: dataUrl,
            category: categoryRef.current,
          })
            .then((anchors) => {
              if (anchors) {
                setCollarAnchor(anchors.collarAnchor);
                setShoulderWidthRatio(anchors.shoulderWidthRatio);
              }
            })
            .catch(() => {});
        }
      } catch (err) {
        const errMsg = err?.message || '未知錯誤，請嘗試其他圖片';
        setMainImageError(`圖片載入失敗：${errMsg}`);
        onNotify(`⚠️ 圖片載入失敗：${errMsg}`, 'error');
      } finally {
        processingLockRef.current = false;
        setProcessingMain(false);
        setBgProgressText('');
      }
    },
    [geminiApiKey, geminiModel, item.id, onNotify, onPatchItem, profileId]
  );

  // On-demand manual background removal button: "✂️ 去背"
  const handleManualRemoveBg = useCallback(async () => {
    const source = rawMainSourceRef.current || originalImage || mainImage;
    if (!source || processingLockRef.current) return;
    processingLockRef.current = true;
    setProcessingMain(true);
    setMainImageError('');
    setBgProgressText('去背中... 準備圖片與 AI 去背引擎');

    const preservedOrig = originalImage || mainImage;
    if (!originalImage && mainImage) {
      setOriginalImage(mainImage);
    }

    try {
      const { dataUrl, trimmed } = await removeBackgroundWithImgly(source, {
        autoTrim: true,
        onProgress: (msg) => setBgProgressText(msg),
      });
      setMainImage(dataUrl);
      setMainImageNote(
        trimmed
          ? '✅ 去背成功，已轉成透明底 PNG（若裁走細節可按「🖼️ 還原原圖」）'
          : '✅ 去背成功，已轉成透明底 PNG'
      );
      onNotify('✂️ 去背成功，已轉成透明底 PNG！');
      onPatchItem?.(item.id, { mainImage: dataUrl, originalImage: preservedOrig });

      if (isSupabaseConfigured) {
        uploadDataUrlToSupabaseStorage(dataUrl, `cutout-${item.id}`, profileId).then((res) => {
          if (res.uploaded && res.url) {
            setMainImage((prev) => (prev === dataUrl ? res.url : prev));
            onPatchItem?.(item.id, { mainImage: res.url, originalImage: preservedOrig });
          }
        });
      }
    } catch (err) {
      const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗';
      setMainImageError(`去背失敗：${errMsg}`);
      onNotify(`⚠️ 去背失敗：${errMsg}`, 'error');
    } finally {
      processingLockRef.current = false;
      setProcessingMain(false);
      setBgProgressText('');
    }
  }, [item.id, mainImage, onNotify, onPatchItem, originalImage, profileId]);

  // One-click restore button: "🖼️ 還原原圖"
  const handleRestoreOriginal = useCallback(() => {
    if (!originalImage || processingLockRef.current) return;
    setMainImage(originalImage);
    setMainImageError('');
    setMainImageNote('🖼️ 已還原為未去背的完整原圖');
    onPatchItem?.(item.id, { mainImage: originalImage, originalImage });
    onNotify('🖼️ 已還原為未去背的完整原圖！');
  }, [item.id, onNotify, onPatchItem, originalImage]);

  // Apply crop (supports both 'main' and 'back')
  const handleApplyCrop = useCallback(
    async ({ mode, dataUrl: croppedDataUrl, blob: croppedBlob, trimmed }) => {
      const target = cropTarget || 'main';
      setCropTarget(null);

      if (target === 'back') {
        rawBackSourceRef.current = croppedBlob;
        setBackOriginalImage(croppedDataUrl);
        setBackImage(croppedDataUrl);
        setBackImageError('');

        if (mode === 'cropOnly') {
          onPatchItem?.(item.id, {
            backImage: croppedDataUrl,
            backOriginalImage: croppedDataUrl,
          });

          if (isSupabaseConfigured) {
            setProcessingBack(true);
            setBackBgProgressText('正在上載剪裁後背面圖至雲端...');
            try {
              const up = await uploadDataUrlToSupabaseStorage(
                croppedDataUrl,
                `back-orig-cropped-${item.id}`,
                profileId
              );
              const finalUrl = up.uploaded && up.url ? up.url : croppedDataUrl;
              setBackOriginalImage(finalUrl);
              setBackImage(finalUrl);
              onPatchItem?.(item.id, { backImage: finalUrl, backOriginalImage: finalUrl });
              setBackImageNote('📐 背面圖已套用剪裁並更新為最新原圖');
              onNotify(
                up.uploaded
                  ? '📐 背面圖已套用剪裁並同步更新至 Supabase 雲端！'
                  : '📐 背面圖已套用剪裁！'
              );
            } finally {
              setProcessingBack(false);
              setBackBgProgressText('');
            }
          } else {
            setBackImageNote('📐 背面圖已套用剪裁並更新為最新原圖');
            onNotify(
              trimmed
                ? '📐 背面圖已套用剪裁並自動裁走多餘白邊！'
                : '📐 背面圖已套用剪裁並更新為第 2 張相！'
            );
          }
          return;
        }

        if (backProcessingLockRef.current) return;
        backProcessingLockRef.current = true;
        setProcessingBack(true);
        setBackBgProgressText('去背中... 對剪裁後的背面圖執行 AI 透明去背');

        let storedBackOrig = croppedDataUrl;
        try {
          if (isSupabaseConfigured) {
            const origUp = await uploadDataUrlToSupabaseStorage(
              croppedDataUrl,
              `back-orig-cropped-${item.id}`,
              profileId
            );
            if (origUp.uploaded && origUp.url) {
              storedBackOrig = origUp.url;
              setBackOriginalImage(storedBackOrig);
            }
          }

          const bgRes = await removeBackgroundWithImgly(croppedBlob, {
            autoTrim: true,
            onProgress: (msg) => setBackBgProgressText(msg),
          });
          let finalUrl = bgRes.dataUrl;
          setBackImage(finalUrl);
          onPatchItem?.(item.id, { backImage: finalUrl, backOriginalImage: storedBackOrig });

          if (isSupabaseConfigured) {
            setBackBgProgressText('正在上載背面透明底 PNG 至 Supabase 雲端...');
            const up = await uploadDataUrlToSupabaseStorage(
              finalUrl,
              `back-cutout-cropped-${item.id}`,
              profileId
            );
            if (up.uploaded && up.url) {
              finalUrl = up.url;
              setBackImage(finalUrl);
              onPatchItem?.(item.id, { backImage: finalUrl, backOriginalImage: storedBackOrig });
            }
          }

          setBackImageNote('✅ 背面圖已完成剪裁與 AI 去背（可隨時按「🖼️ 還原原圖」）');
          onNotify('✂️ 背面圖已完成剪裁並去背為透明底 PNG！');
        } catch (err) {
          const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗';
          setBackImageError(`已套用剪裁，但去背失敗：${errMsg}`);
          onPatchItem?.(item.id, { backImage: croppedDataUrl, backOriginalImage: storedBackOrig });
          onNotify(`⚠️ 背面圖剪裁已套用，但去背失敗：${errMsg}`, 'error');
        } finally {
          backProcessingLockRef.current = false;
          setProcessingBack(false);
          setBackBgProgressText('');
        }
        return;
      }

      rawMainSourceRef.current = croppedBlob;
      setOriginalImage(croppedDataUrl);
      setMainImage(croppedDataUrl);
      setMainImageError('');

      if (mode === 'cropOnly') {
        onPatchItem?.(item.id, { mainImage: croppedDataUrl, originalImage: croppedDataUrl });

        if (isSupabaseConfigured) {
          setProcessingMain(true);
          setBgProgressText('正在上載剪裁後主圖至雲端...');
          try {
            const up = await uploadDataUrlToSupabaseStorage(
              croppedDataUrl,
              `orig-cropped-${item.id}`,
              profileId
            );
            const finalUrl = up.uploaded && up.url ? up.url : croppedDataUrl;
            setOriginalImage(finalUrl);
            setMainImage(finalUrl);
            onPatchItem?.(item.id, { mainImage: finalUrl, originalImage: finalUrl });
            setMainImageNote('📐 已套用剪裁並同步更新為最新原圖');
            onNotify(
              up.uploaded
                ? '📐 已套用剪裁（自動裁邊）並同步更新至 Supabase 雲端！'
                : '📐 已套用剪裁並自動裁走多餘白邊！'
            );
          } finally {
            setProcessingMain(false);
            setBgProgressText('');
          }
        } else {
          setMainImageNote('📐 已套用剪裁並更新為最新原圖');
          onNotify(
            trimmed
              ? '📐 已套用剪裁並自動裁走多餘透明／白邊！'
              : '📐 已套用剪裁並更新為主圖！'
          );
        }
        return;
      }

      if (processingLockRef.current) return;
      processingLockRef.current = true;
      setProcessingMain(true);
      setBgProgressText('去背中... 對剪裁後的單品執行 AI 透明去背');

      let storedOriginalUrl = croppedDataUrl;
      try {
        if (isSupabaseConfigured) {
          const origUp = await uploadDataUrlToSupabaseStorage(
            croppedDataUrl,
            `orig-cropped-${item.id}`,
            profileId
          );
          if (origUp.uploaded && origUp.url) {
            storedOriginalUrl = origUp.url;
            setOriginalImage(storedOriginalUrl);
          }
        }

        const bgRes = await removeBackgroundWithImgly(croppedBlob, {
          autoTrim: true,
          onProgress: (msg) => setBgProgressText(msg),
        });
        let finalUrl = bgRes.dataUrl;
        setMainImage(finalUrl);
        onPatchItem?.(item.id, { mainImage: finalUrl, originalImage: storedOriginalUrl });

        if (isSupabaseConfigured) {
          setBgProgressText('正在上載透明底 PNG 至 Supabase 雲端...');
          const up = await uploadDataUrlToSupabaseStorage(
            finalUrl,
            `cutout-cropped-${item.id}`,
            profileId
          );
          if (up.uploaded && up.url) {
            finalUrl = up.url;
            setMainImage(finalUrl);
            onPatchItem?.(item.id, { mainImage: finalUrl, originalImage: storedOriginalUrl });
          }
        }

        if (!isOffline && geminiApiKey?.trim()) {
          analyzeGarmentAnchorsWithGemini({
            apiKey: geminiApiKey,
            model: geminiModel,
            liteModel: geminiLiteModel,
            thinkingLevel: geminiThinkingLevel,
            imageDataUrl: bgRes.dataUrl,
            category: categoryRef.current,
          })
            .then((anchors) => {
              if (anchors) {
                setCollarAnchor(anchors.collarAnchor);
                setShoulderWidthRatio(anchors.shoulderWidthRatio);
              }
            })
            .catch(() => {});
        }

        setMainImageNote('✅ 已完成剪裁與 AI 去背（若不理想可按「🖼️ 還原原圖」）');
        onNotify(
          isSupabaseConfigured
            ? '✂️ 已完成剪裁、AI 透明去背並同步更新至 Supabase！'
            : '✂️ 已完成剪裁與 AI 透明去背（透明底 PNG）！'
        );
      } catch (err) {
        const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗';
        setMainImageError(`已套用剪裁，但去背失敗：${errMsg}`);
        onPatchItem?.(item.id, { mainImage: croppedDataUrl, originalImage: storedOriginalUrl });
        onNotify(`⚠️ 剪裁已套用，但去背失敗：${errMsg}`, 'error');
      } finally {
        processingLockRef.current = false;
        setProcessingMain(false);
        setBgProgressText('');
      }
    },
    [cropTarget, geminiApiKey, geminiModel, item.id, onNotify, onPatchItem, profileId]
  );

  // Back image upload / paste / URL loader (Edit Mode)
  const handleProcessBackSource = useCallback(
    async (src) => {
      if (!src || backProcessingLockRef.current) return;
      backProcessingLockRef.current = true;
      setProcessingBack(true);
      setBackImageError('');
      setBackImageNote('');
      setBackBgProgressText('正在載入第 2 張相（背面圖）...');

      const isHttpUrl = typeof src === 'string' && /^https?:\/\//i.test(src.trim());

      try {
        if (isHttpUrl) {
          const cleanUrl = src.trim();
          try {
            const { dataUrl } = await processMainGarmentImage(cleanUrl, {
              removeBackground: false,
              autoTrim: false,
              maxSize: 960,
            });
            rawBackSourceRef.current = null;
            setBackOriginalImage(dataUrl);
            setBackImage(dataUrl);
            setBackImageNote('🖼️ 已載入背面圖連結；可點擊「✂️ 去背」或「📐 剪裁／放大」');
            onPatchItem?.(item.id, { backImage: dataUrl, backOriginalImage: dataUrl });
            if (isSupabaseConfigured) {
              uploadDataUrlToSupabaseStorage(dataUrl, `back-orig-${item.id}`, profileId).then(
                (res) => {
                  if (res.uploaded && res.url) {
                    setBackOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
                    setBackImage((prev) => (prev === dataUrl ? res.url : prev));
                    onPatchItem?.(item.id, { backImage: res.url, backOriginalImage: res.url });
                  }
                }
              );
            }
          } catch {
            await new Promise((resolve, reject) => {
              const testImg = new Image();
              testImg.onload = () => resolve();
              testImg.onerror = () => reject(new Error('無法載入該圖片連結，請確認網址有效'));
              testImg.src = cleanUrl;
            });
            rawBackSourceRef.current = null;
            setBackOriginalImage(cleanUrl);
            setBackImage(cleanUrl);
            onPatchItem?.(item.id, { backImage: cleanUrl, backOriginalImage: cleanUrl });
            setBackImageNote('🔗 已載入外部背面圖連結（若需瀏覽器去背／剪裁，建議改用截圖貼上或上載檔案）');
          }
          onNotify('🖼️ 已更新第 2 張相（背面圖）！');
          return;
        }

        rawBackSourceRef.current = src;
        const { dataUrl } = await processMainGarmentImage(src, {
          removeBackground: false,
          autoTrim: false,
          maxSize: 960,
        });
        setBackOriginalImage(dataUrl);
        setBackImage(dataUrl);
        setBackImageNote('🖼️ 已載入背面完整原圖；如需透明底可點「✂️ 去背」或「📐 剪裁／放大」');
        onNotify('🖼️ 已更新第 2 張相（背面圖）！');
        onPatchItem?.(item.id, { backImage: dataUrl, backOriginalImage: dataUrl });

        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(dataUrl, `back-orig-${item.id}`, profileId).then((res) => {
            if (res.uploaded && res.url) {
              setBackOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
              setBackImage((prev) => (prev === dataUrl ? res.url : prev));
              onPatchItem?.(item.id, { backImage: res.url, backOriginalImage: res.url });
            }
          });
        }
      } catch (err) {
        const errMsg = err?.message || '未知錯誤，請檢查圖片格式或連結';
        setBackImageError(`載入背面圖失敗：${errMsg}`);
        onNotify(`⚠️ 載入背面圖失敗：${errMsg}`, 'error');
      } finally {
        backProcessingLockRef.current = false;
        setProcessingBack(false);
        setBackBgProgressText('');
      }
    },
    [item.id, onNotify, onPatchItem, profileId]
  );

  const handleBackRemoveBg = useCallback(async () => {
    const source = rawBackSourceRef.current || backOriginalImage || backImage;
    if (!source || backProcessingLockRef.current) return;
    backProcessingLockRef.current = true;
    setProcessingBack(true);
    setBackImageError('');
    setBackBgProgressText('去背中... 準備背面圖片與 AI 去背引擎');

    const preservedBackOrig = backOriginalImage || backImage;
    if (!backOriginalImage && backImage) {
      setBackOriginalImage(backImage);
    }

    try {
      const { dataUrl, trimmed } = await removeBackgroundWithImgly(source, {
        autoTrim: true,
        onProgress: (msg) => setBackBgProgressText(msg),
      });
      setBackImage(dataUrl);
      setBackImageNote(
        trimmed
          ? '✅ 背面圖去背成功，已轉成透明底 PNG（可按「🖼️ 還原原圖」）'
          : '✅ 背面圖去背成功，已轉成透明底 PNG'
      );
      onNotify('✂️ 背面圖去背成功，已轉成透明底 PNG！');
      onPatchItem?.(item.id, { backImage: dataUrl, backOriginalImage: preservedBackOrig });

      if (isSupabaseConfigured) {
        uploadDataUrlToSupabaseStorage(dataUrl, `back-cutout-${item.id}`, profileId).then((res) => {
          if (res.uploaded && res.url) {
            setBackImage((prev) => (prev === dataUrl ? res.url : prev));
            onPatchItem?.(item.id, { backImage: res.url, backOriginalImage: preservedBackOrig });
          }
        });
      }
    } catch (err) {
      const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗';
      setBackImageError(`背面圖去背失敗：${errMsg}`);
      onNotify(`⚠️ 背面圖去背失敗：${errMsg}`, 'error');
    } finally {
      backProcessingLockRef.current = false;
      setProcessingBack(false);
      setBackBgProgressText('');
    }
  }, [backImage, backOriginalImage, item.id, onNotify, onPatchItem, profileId]);

  const handleBackRestoreOriginal = useCallback(() => {
    if (!backOriginalImage || backProcessingLockRef.current) return;
    setBackImage(backOriginalImage);
    setBackImageError('');
    setBackImageNote('🖼️ 背面圖已還原為未去背的完整原圖');
    onPatchItem?.(item.id, { backImage: backOriginalImage, backOriginalImage });
    onNotify('🖼️ 背面圖已還原為完整原圖！');
  }, [backOriginalImage, item.id, onNotify, onPatchItem]);

  const handleBackUrlLoad = async () => {
    const url = backUrlInput.trim();
    if (!url) {
      onNotify('請先貼上背面圖圖片連結', 'error');
      return;
    }
    await handleProcessBackSource(url);
    setBackUrlInput('');
  };

  const handleSwapFrontBack = () => {
    if (!mainImage && !backImage) return;
    const prevMain = mainImage;
    const prevOrig = originalImage;
    const prevRawMain = rawMainSourceRef.current;

    const nextMain = backImage;
    const nextOrig = backOriginalImage || backImage;
    const nextBack = prevMain;
    const nextBackOrig = prevOrig || prevMain;

    setMainImage(nextMain);
    setOriginalImage(nextOrig);
    rawMainSourceRef.current = rawBackSourceRef.current;

    setBackImage(nextBack);
    setBackOriginalImage(nextBackOrig);
    rawBackSourceRef.current = prevRawMain;

    setCollarAnchor(null);
    setShoulderWidthRatio(null);
    setMainImageError('');
    setBackImageError('');
    onPatchItem?.(item.id, {
      mainImage: nextMain,
      originalImage: nextOrig,
      backImage: nextBack,
      backOriginalImage: nextBackOrig,
    });
    onNotify('⇄ 已對調正面主圖與第 2 張相（背面圖）！');
  };

  // Unified Inspo image upload / paste processor (uploads to Supabase Storage if connected)
  const handleAddInspoBlobs = useCallback(
    async (files, { fromPaste = false } = {}) => {
      if (!files || files.length === 0) return;
      setProcessingInspo(true);
      try {
        const processed = [];
        for (const f of files) {
          const dataUrl = await processInspoImage(f);
          processed.push(dataUrl);
        }
        setInspoImages((prev) => [...prev, ...processed]);
        onNotify(
          fromPaste
            ? '✨ 已直接貼上真人實穿圖／實拍參考圖（原有單品主圖不受影響）'
            : `已加入 ${processed.length} 張買家上身實拍圖（保留原圖不去背）`
        );

        if (isSupabaseConfigured) {
          const batchTs = Date.now();
          processed.forEach((localDataUrl, idx) => {
            uploadDataUrlToSupabaseStorage(
              localDataUrl,
              `inspo-${item.id}-${batchTs}-${idx}`,
              profileId
            ).then((res) => {
              if (res.uploaded && res.url) {
                setInspoImages((prev) =>
                  prev.map((img) => (img === localDataUrl ? res.url : img))
                );
              }
            });
          });
        }
      } catch {
        onNotify(fromPaste ? '貼上實穿參考圖失敗' : '參考圖上載失敗', 'error');
      } finally {
        setProcessingInspo(false);
      }
    },
    [item.id, onNotify, profileId]
  );

  // Edit-Mode Clipboard Paste handler: protects existing mainImage by routing default Cmd+V/Ctrl+V to Inspo photos
  const handlePasteEvent = useCallback(
    (e) => {
      if (!isEditing || cropTarget || lightboxState) return;
      const activeEl = document.activeElement;
      const activeTag = activeEl?.tagName;
      if (
        activeTag === 'TEXTAREA' ||
        (activeTag === 'INPUT' && activeEl.type !== 'file')
      ) {
        return;
      }

      const nativeEvt = e?.nativeEvent || e;
      if (nativeEvt && handledPasteRef.current.has(nativeEvt)) return;
      const blob = extractImageBlobFromClipboard(e);
      if (!blob) return;

      if (nativeEvt) handledPasteRef.current.add(nativeEvt);
      e.preventDefault();

      if (pasteTarget === 'back') {
        handleProcessBackSource(blob);
      } else if (pasteTarget === 'main') {
        handleProcessMainBlob(blob);
      } else {
        handleAddInspoBlobs([blob], { fromPaste: true });
      }
    },
    [
      cropTarget,
      handleAddInspoBlobs,
      handleProcessBackSource,
      handleProcessMainBlob,
      isEditing,
      lightboxState,
      pasteTarget,
    ]
  );

  useEffect(() => {
    if (!isEditing) return undefined;
    window.addEventListener('paste', handlePasteEvent);
    return () => window.removeEventListener('paste', handlePasteEvent);
  }, [handlePasteEvent, isEditing]);

  const handleMainImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessMainBlob(file);
    e.target.value = '';
  };

  const handleBackImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessBackSource(file);
    e.target.value = '';
  };

  const handleInspoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    await handleAddInspoBlobs(files, { fromPaste: false });
    e.target.value = '';
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('單品名稱不可留空', 'error');
      return;
    }
    const tags = tagsText
      .split(/[,，、/#]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const resolvedSub = isValidSubCategory(category, subCategory)
      ? subCategory
      : inferSubCategoryForMain(category, { brand, name, fit, tags });

    const { wardrobeBin: _removedBin, ...baseItem } = item;
    const savedPayload = {
      ...baseItem,
      // Immutable short ID: always preserve existing item_code verbatim
      ...(item.item_code ? { item_code: item.item_code } : {}),
      brand: brand.trim(),
      name: name.trim(),
      category,
      sub_category: resolvedSub,
      color: color.trim() || '未指定',
      tempRange: tempRange.trim() || '全年',
      fit: fit.trim() || '標準',
      material: material.trim(),
      thickness: thickness.trim(),
      noBeltRequired:
        isPantsItem({ category, sub_category: resolvedSub }) && Boolean(noBeltRequired),
      reserved_note: reservedNote.trim(),
      reserved_date: reservedDate.trim(),
      tags,
      seasons,
      ...(wardrobeBin ? { wardrobeBin } : {}),
      productUrl: productUrl.trim(),
      mainImage,
      ...(originalImage || mainImage
        ? { originalImage: originalImage || mainImage }
        : { originalImage: '' }),
      backImage,
      ...(backOriginalImage || backImage
        ? { backOriginalImage: backOriginalImage || backImage }
        : { backOriginalImage: '' }),
      inspoImages,
      ...(collarAnchor ? { collarAnchor } : {}),
      ...(shoulderWidthRatio ? { shoulderWidthRatio } : {}),
    };

    onSaveItem(savedPayload);
    editSnapshotRef.current = null;
    setMainImageNote('');
    setMainImageError('');
    setConfirmDelete(false);
    // Save cleanly and return to Read-Only View Mode!
    setIsEditing(false);
    onEndEdit?.();
  };

  const parsedTags = tagsText
    .split(/[,，、/#]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const seasonLabels = formatItemSeasonLabels({ seasons });
  const effectiveWardrobeBin = getItemWardrobeBin({
    ...item,
    category,
    sub_category: subCategory,
    fit,
    tempRange,
    tags: parsedTags,
    wardrobeBin: wardrobeBin || undefined,
  });
  const isManualWardrobeBin = hasManualWardrobeBinOverride({ wardrobeBin });
  const effectiveWardrobeBinMeta = getWardrobeBinMeta(effectiveWardrobeBin);

  const musinsaSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `${brand.trim() ? `${brand.trim()} ` : ''}${name || item.name} Musinsa`
  )}`;
  const hasValidUrl = Boolean(productUrl.trim());
  const normalizedUrl = /^https?:\/\//i.test(productUrl.trim())
    ? productUrl.trim()
    : `https://${productUrl.trim()}`;

  const draftPreview = {
    ...item,
    brand,
    name,
    category,
    sub_category: subCategory,
    color,
    tags: parsedTags,
  };

  const hasDualImages = Boolean(mainImage && backImage);
  const displayedImage = hasDualImages
    ? activeImageIndex === 1
      ? backImage
      : mainImage
    : mainImage || backImage || '';

  const handleAddThisToCanvas = () => {
    onAddToCanvas({
      ...item,
      brand: brand.trim(),
      name: name.trim() || item.name,
      category,
      sub_category: subCategory,
      color: color.trim() || item.color,
      tempRange: tempRange.trim() || item.tempRange,
      fit: fit.trim() || item.fit,
      material: material.trim(),
      thickness: thickness.trim(),
      noBeltRequired:
        isPantsItem({ category, sub_category: subCategory }) && Boolean(noBeltRequired),
      tags: parsedTags,
      seasons,
      ...(wardrobeBin ? { wardrobeBin } : {}),
      productUrl: productUrl.trim(),
      mainImage,
      originalImage,
      backImage,
      backOriginalImage,
      inspoImages,
    });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto overflow-x-hidden"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? '編輯單品檔案' : '檢視單品檔案'}
        onClick={(e) => e.stopPropagation()}
        onPaste={handlePasteEvent}
        className="w-full max-w-full sm:max-w-3xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[90dvh] md:max-h-[92vh] flex flex-col animate-editorial-in overflow-hidden"
      >
        {/* ======================== READ-ONLY VIEW MODE (DEFAULT) ======================== */}
        {!isEditing ? (
          <>
            {/* DESKTOP (>= 768px) READ-ONLY VIEW */}
            <div className="hidden md:flex flex-col max-h-[92vh] overflow-hidden w-full max-w-full">
              {/* Desktop Header: + 加入畫布, ✏️ 編輯資料, ✕ */}
              <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {item.item_code && (
                      <span className="font-mono text-[10px] font-bold tracking-[0.06em] px-1.5 py-0.5 bg-[#18181B] text-[#F4EAE2]">
                        {item.item_code}
                      </span>
                    )}
                    <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32]">
                      單品檔案 // {category} · {subCategory}
                    </p>
                    {brand.trim() && (
                      <span className="font-mono text-[10px] font-semibold tracking-[0.08em] px-1.5 py-0.2 bg-[#F4EAE2] border border-[#9A5B32]/30 text-[#7C4421] uppercase truncate max-w-[200px]">
                        {brand.trim()}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#18181B] truncate mt-0.5">
                    {name || item.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleAddThisToCanvas}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>加入畫布</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleEnterEditMode}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-[#F4EAE2] text-[#18181B] border border-[#18181B]/30 hover:border-[#9A5B32] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>✏️ 編輯資料</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="關閉單品檔案"
                    className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Desktop Body: Spacious 2-column grid (Left Cutout + Single Search/Link CTA | Right Clean Vertical Metadata) */}
              <div className="overflow-y-auto overflow-x-hidden overscroll-contain w-full max-w-full p-5 space-y-5">
                <div className="grid grid-cols-12 gap-5">
                  {/* Left Image Column (Read-Only: Strict Single Photo at a Time + Switcher only when 2 images exist) */}
                  <div className="col-span-5 space-y-2.5">
                    <div
                      role={displayedImage ? 'button' : undefined}
                      tabIndex={displayedImage ? 0 : undefined}
                      aria-label={displayedImage ? '放大檢視主單品圖' : undefined}
                      data-testid="desktop-main-image-zoom-trigger"
                      onClick={() => displayedImage && openGarmentLightbox(activeImageIndex)}
                      onKeyDown={(e) => {
                        if (displayedImage && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          openGarmentLightbox(activeImageIndex);
                        }
                      }}
                      className={`group aspect-square border border-[#E2DFD7] relative flex items-center justify-center p-4 overflow-hidden ${
                        displayedImage ? 'cursor-zoom-in' : ''
                      }`}
                      style={displayedImage ? CHECKERBOARD_BG_STYLE : { backgroundColor: '#FFFFFF' }}
                    >
                      {displayedImage ? (
                        <>
                          <img
                            src={displayedImage}
                            alt={
                              hasDualImages
                                ? `${name || item.name}（${activeImageIndex === 1 ? '背面' : '正面'}）`
                                : name || item.name
                            }
                            className="max-w-full max-h-full object-contain drop-shadow-sm select-none transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 rounded-full bg-[#18181B]/65 text-white flex items-center justify-center opacity-70 group-hover:opacity-100 transition-opacity shadow-sm"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </span>
                        </>
                      ) : (
                        <GarmentIllustration item={draftPreview} className="w-4/5 h-4/5" />
                      )}

                      {hasDualImages && (
                        <>
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#18181B]/75 backdrop-blur-sm text-white font-mono text-[10px] font-semibold tracking-wide select-none">
                            {activeImageIndex === 1 ? '背面 (2/2)' : '正面 (1/2)'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveImageIndex((prev) => (prev === 0 ? 1 : 0));
                            }}
                            aria-label="上一張相片"
                            className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-[#18181B] text-[#18181B] hover:text-white border border-[#E2DFD7] shadow-sm flex items-center justify-center transition-colors"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveImageIndex((prev) => (prev === 0 ? 1 : 0));
                            }}
                            aria-label="下一張相片"
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-[#18181B] text-[#18181B] hover:text-white border border-[#E2DFD7] shadow-sm flex items-center justify-center transition-colors"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/85 border border-[#E2DFD7]/80">
                            {[0, 1].map((idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveImageIndex(idx);
                                }}
                                aria-label={idx === 0 ? '檢視正面相片' : '檢視背面相片'}
                                className={`h-1.5 rounded-full transition-all ${
                                  activeImageIndex === idx
                                    ? 'w-3.5 bg-[#9A5B32]'
                                    : 'w-1.5 bg-[#D8D4CB] hover:bg-[#71717A]'
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {hasValidUrl ? (
                      <a
                        href={normalizedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-3 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>🔗 查看原商品頁</span>
                      </a>
                    ) : (
                      <a
                        href={musinsaSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-3 bg-white hover:bg-[#18181B] text-[#18181B] hover:text-white border border-[#18181B] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>🔍 搜尋 Musinsa 實拍</span>
                      </a>
                    )}
                  </div>

                  {/* Right Metadata Column (Original Vertical "Label Above, Value Below" 2-Col Structure, Borderless Read-Only) */}
                  <div className="col-span-7 bg-white border border-[#E2DFD7] p-4 space-y-3.5">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">
                          品牌／公司
                        </p>
                        <p className="text-xs font-semibold text-[#18181B]">
                          {brand.trim() || '未填寫'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">
                          單品名稱
                        </p>
                        <p className="text-xs font-bold text-[#18181B] leading-snug">
                          {name || item.name}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">主分類</p>
                        <p className="text-xs font-medium text-[#18181B]">{category}</p>
                      </div>
                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">細分類</p>
                        <p className="text-xs font-medium text-[#18181B]">{subCategory}</p>
                      </div>

                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">顏色</p>
                        <p className="text-xs font-medium text-[#18181B]">
                          {color.trim() || '未指定'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">適溫</p>
                        <p className="text-xs font-mono font-medium text-[#18181B]">
                          {tempRange.trim() || '全年'}
                        </p>
                      </div>

                      <div className="col-span-2">
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">版型</p>
                        <p className="text-xs font-medium text-[#18181B]">
                          {fit.trim() || '標準'}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">物料</p>
                        <p className="text-xs font-medium text-[#18181B]">
                          {material.trim() || '未指定'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">厚薄</p>
                        <p className="text-xs font-medium text-[#18181B]">
                          {thickness.trim() || '未指定'}
                        </p>
                      </div>

                      {isNoBeltRequired({ category, sub_category: subCategory, noBeltRequired }) && (
                        <div className="col-span-2 pt-1 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
                          <p className="text-[10.5px] font-medium text-[#71717A]">皮帶需求</p>
                          <span className="px-2 py-0.5 bg-[#FAF4EE] border border-[#D8B296]/70 text-[10.5px] font-semibold text-[#7C4421]">
                            無須皮帶
                          </span>
                        </div>
                      )}

                      <div className="col-span-2 pt-1 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
                        <p className="text-[10.5px] font-medium text-[#71717A]">上次着過</p>
                        <p className="text-xs font-mono font-semibold text-[#18181B] tabular-nums inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#9A5B32] shrink-0" />
                          <span>{lastWornInfo ? lastWornInfo.detailLabel : '未有紀錄'}</span>
                        </p>
                      </div>

                      {hasItemReservedMarker({ reserved_note: reservedNote, reserved_date: reservedDate }) && (
                        <div className="col-span-2 pt-1 border-t border-[#F0EDE6]">
                          <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">預留標記</p>
                          <p className="text-xs font-semibold text-amber-800">
                            {reservedDate ? `${reservedDate} · ` : ''}
                            {reservedNote || '已預留'}
                          </p>
                        </div>
                      )}

                      <div className="col-span-2 pt-1 border-t border-[#F0EDE6]">
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-1.5">風格標籤</p>
                        {parsedTags.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {parsedTags.map((tag, idx) => (
                              <span
                                key={`${tag}-${idx}`}
                                className="px-2 py-0.5 bg-[#FAF9F6] border border-[#E2DFD7] text-[11px] font-medium text-[#52525B]"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#A1A1AA]">未設定標籤</p>
                        )}
                      </div>

                      <div className="col-span-2 pt-1 border-t border-[#F0EDE6]">
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-0.5">
                          所屬衣櫃
                        </p>
                        <p className="text-xs font-semibold text-[#18181B]">
                          {effectiveWardrobeBinMeta.label}
                          <span className="ml-1.5 font-mono text-[10px] font-normal text-[#71717A]">
                            （{isManualWardrobeBin ? '手動指定' : '系統預設'}）
                          </span>
                        </p>
                      </div>

                      <div className="col-span-2 pt-1 border-t border-[#F0EDE6]">
                        <p className="text-[10.5px] font-medium text-[#71717A] mb-1.5">適用季節</p>
                        <div className="flex flex-wrap gap-1.5">
                          {seasonLabels.map((label) => (
                            <span
                              key={label}
                              className="px-2.5 py-0.5 bg-[#18181B] text-[#F4EAE2] text-[11px] font-medium"
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Desktop Buyer Styling Inspo Gallery (Read-Only) */}
                {inspoImages.length > 0 && (
                  <div className="bg-white border border-[#E2DFD7] p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5">
                      <Images className="w-4 h-4 text-[#9A5B32]" />
                      <h4 className="text-xs font-bold text-[#18181B]">買家上身參考圖庫</h4>
                      <span className="font-mono text-[10px] text-[#71717A]">
                        ({inspoImages.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      {inspoImages.map((imgSrc, idx) => (
                        <div
                          key={idx}
                          className="group relative aspect-[3/4] bg-[#F6F5F2] border border-[#E2DFD7] overflow-hidden"
                        >
                          <img
                            src={imgSrc}
                            alt={`買家參考圖 ${idx + 1}`}
                            className="w-full h-full object-cover cursor-zoom-in group-hover:scale-105 transition-transform duration-300"
                            onClick={() => openInspoLightbox(idx)}
                          />
                          <button
                            type="button"
                            onClick={() => openInspoLightbox(idx)}
                            aria-label={`放大檢視買家上身實拍 ${idx + 1}`}
                            className="absolute bottom-1.5 right-1.5 p-1 rounded-full bg-[#18181B]/70 hover:bg-[#18181B] text-white opacity-80 group-hover:opacity-100 transition-opacity"
                            title="放大檢視"
                          >
                            <ZoomIn className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* MOBILE (< 768px) READ-ONLY VIEW — COMPACT ONE-SCREEN ("一版睇晒・免捲動") */}
            <div className="flex md:hidden flex-col w-full max-w-full max-h-[90dvh] overflow-hidden">
              {/* Compact Mobile Top Bar */}
              <div className="px-3.5 py-2 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {item.item_code && (
                    <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 bg-[#18181B] text-[#F4EAE2] shrink-0">
                      {item.item_code}
                    </span>
                  )}
                  <p className="font-mono text-[10px] tracking-[0.14em] text-[#9A5B32] font-semibold truncate">
                    單品檔案 // 檢視模式
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="關閉單品檔案"
                  className="p-1 text-[#71717A] hover:text-[#18181B] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Compact Mobile Content Body (Designed to fit 100% on iPhone screen without horizontal drift) */}
              <div className="flex-1 min-h-0 w-full max-w-full p-3.5 space-y-3 overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain">
                {/* 1. Top Left-Thumbnail (108×108, strict single photo + compact switcher if dual) + Right Summary */}
                <div className="flex items-start gap-3 min-w-0 w-full">
                  <div className="w-[108px] shrink-0 space-y-1">
                    <div
                      role={displayedImage ? 'button' : undefined}
                      tabIndex={displayedImage ? 0 : undefined}
                      aria-label={displayedImage ? '放大檢視主單品圖' : undefined}
                      data-testid="mobile-main-image-zoom-trigger"
                      onClick={() => displayedImage && openGarmentLightbox(activeImageIndex)}
                      onKeyDown={(e) => {
                        if (displayedImage && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          openGarmentLightbox(activeImageIndex);
                        }
                      }}
                      className={`w-[108px] h-[108px] relative rounded-lg border border-[#E2DFD7] flex items-center justify-center p-1.5 overflow-hidden ${
                        displayedImage ? 'cursor-zoom-in active:scale-[0.98] transition-transform' : ''
                      }`}
                      style={
                        displayedImage ? CHECKERBOARD_BG_STYLE : { backgroundColor: '#FFFFFF' }
                      }
                    >
                      {displayedImage ? (
                        <>
                          <img
                            src={displayedImage}
                            alt={
                              hasDualImages
                                ? `${name || item.name}（${activeImageIndex === 1 ? '背面' : '正面'}）`
                                : name || item.name
                            }
                            className="max-w-full max-h-full object-contain drop-shadow-sm select-none"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#18181B]/65 text-white flex items-center justify-center shadow-sm"
                          >
                            <ZoomIn className="w-2.5 h-2.5" />
                          </span>
                        </>
                      ) : (
                        <GarmentIllustration item={draftPreview} className="w-4/5 h-4/5" />
                      )}

                      {hasDualImages && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveImageIndex((prev) => (prev === 0 ? 1 : 0));
                            }}
                            aria-label="上一張相片"
                            className="absolute left-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white/90 text-[#18181B] border border-[#E2DFD7] flex items-center justify-center shadow-sm"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveImageIndex((prev) => (prev === 0 ? 1 : 0));
                            }}
                            aria-label="下一張相片"
                            className="absolute right-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white/90 text-[#18181B] border border-[#E2DFD7] flex items-center justify-center shadow-sm"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/85">
                            {[0, 1].map((idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveImageIndex(idx);
                                }}
                                aria-label={idx === 0 ? '檢視正面相片' : '檢視背面相片'}
                                className={`h-1 rounded-full transition-all ${
                                  activeImageIndex === idx
                                    ? 'w-2.5 bg-[#9A5B32]'
                                    : 'w-1 bg-[#D8D4CB]'
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    {hasDualImages && (
                      <p className="text-center font-mono text-[9.5px] font-semibold text-[#52525B]">
                        {activeImageIndex === 1 ? '背面 (2/2)' : '正面 (1/2)'}
                      </p>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[108px] py-0.5">
                    <div className="space-y-1 min-w-0">
                      {brand.trim() && (
                        <span className="inline-block font-mono text-[9.5px] font-semibold tracking-[0.06em] px-1.5 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/30 text-[#7C4421] uppercase max-w-full truncate">
                          {brand.trim()}
                        </span>
                      )}
                      <h3 className="text-[13.5px] font-bold text-[#18181B] leading-snug line-clamp-2 break-words">
                        {name || item.name}
                      </h3>
                      <p className="text-[11px] font-medium text-[#71717A] truncate">
                        {category} · {subCategory}
                      </p>
                    </div>

                    {hasValidUrl ? (
                      <a
                        href={normalizedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A5B32] hover:underline underline-offset-2 w-fit"
                      >
                        <span>🔗 查看原商品頁 ↗</span>
                      </a>
                    ) : (
                      <a
                        href={musinsaSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A5B32] hover:underline underline-offset-2 w-fit"
                      >
                        <span>🔍 搜尋 Musinsa 實拍 ↗</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* 2. Middle Compact 2-Column Spec Grid */}
                <div className="bg-white border border-[#E2DFD7] rounded-md p-2.5 grid grid-cols-2 gap-x-3 gap-y-2 min-w-0 w-full">
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#71717A]">顏色</p>
                    <p className="text-xs font-semibold text-[#18181B] truncate">
                      {color.trim() || '未指定'}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#71717A]">適溫</p>
                    <p className="text-xs font-mono font-semibold text-[#18181B] truncate">
                      {tempRange.trim() || '全年'}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#71717A]">版型</p>
                    <p className="text-xs font-semibold text-[#18181B] truncate">
                      {fit.trim() || '標準'}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#71717A]">季節</p>
                    <p className="text-[11px] font-semibold text-[#18181B] truncate">
                      {seasonLabels.join(' ')}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#71717A]">物料</p>
                    <p className="text-[11px] font-semibold text-[#18181B] truncate">
                      {material.trim() || '未指定'}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#71717A]">厚薄</p>
                    <p className="text-[11px] font-semibold text-[#18181B] truncate">
                      {thickness.trim() || '未指定'}
                    </p>
                  </div>
                  {isNoBeltRequired({ category, sub_category: subCategory, noBeltRequired }) && (
                    <div className="col-span-2 pt-1.5 border-t border-[#F0EDE6] flex items-center justify-between gap-2 min-w-0">
                      <span className="text-[10px] text-[#71717A] shrink-0">皮帶需求</span>
                      <span className="px-2 py-0.5 bg-[#FAF4EE] border border-[#D8B296]/70 text-[10.5px] font-semibold text-[#7C4421] shrink-0">
                        無須皮帶
                      </span>
                    </div>
                  )}
                  <div className="col-span-2 pt-1.5 border-t border-[#F0EDE6] flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10px] text-[#71717A] shrink-0">上次着過</span>
                    <span className="text-[11px] font-mono font-semibold text-[#18181B] tabular-nums inline-flex items-center gap-1 min-w-0 truncate">
                      <Clock className="w-3 h-3 text-[#9A5B32] shrink-0" />
                      <span className="truncate">{lastWornInfo ? lastWornInfo.detailLabel : '未有紀錄'}</span>
                    </span>
                  </div>
                  {hasItemReservedMarker({ reserved_note: reservedNote, reserved_date: reservedDate }) && (
                    <div className="col-span-2 pt-1 border-t border-[#F0EDE6] flex items-center justify-between gap-2 min-w-0">
                      <span className="text-[10px] text-[#71717A] shrink-0">預留標記</span>
                      <span className="text-[11px] font-semibold text-amber-800 truncate min-w-0">
                        {reservedDate ? `${reservedDate} · ` : ''}
                        {reservedNote || '已預留'}
                      </span>
                    </div>
                  )}

                  {/* Read-Only Static Wardrobe Bin Display (editable only inside "✏️ 編輯資料") */}
                  <div className="col-span-2 pt-1.5 border-t border-[#F0EDE6] flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10px] text-[#71717A] shrink-0">所屬衣櫃</span>
                    <span className="text-[11px] font-semibold text-[#18181B] truncate min-w-0">
                      {effectiveWardrobeBinMeta.label}
                      <span className="ml-1 font-mono text-[9.5px] font-normal text-[#71717A]">
                        （{isManualWardrobeBin ? '手動' : '預設'}）
                      </span>
                    </span>
                  </div>

                  {/* Full-width Style Tags Pills */}
                  <div className="col-span-2 pt-1.5 border-t border-[#F0EDE6] min-w-0">
                    <p className="text-[10px] text-[#71717A] mb-1">風格標籤</p>
                    {parsedTags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {parsedTags.map((tag, idx) => (
                          <span
                            key={`${tag}-${idx}`}
                            className="px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E2DFD7] text-[10.5px] font-medium text-[#52525B]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#A1A1AA]">未設定標籤</p>
                    )}
                  </div>
                </div>

                {/* 3. Conditional Compact Buyer Inspo Strip (Completely hidden when empty!) */}
                {inspoImages.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold text-[#71717A]">
                      買家上身實拍 ({inspoImages.length})
                    </p>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {inspoImages.map((imgSrc, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => openInspoLightbox(idx)}
                          aria-label={`放大檢視買家上身實拍 ${idx + 1}`}
                          data-testid={`mobile-inspo-thumb-${idx}`}
                          className="relative w-11 h-14 shrink-0 rounded border border-[#E2DFD7] overflow-hidden bg-white cursor-zoom-in active:scale-95 transition-transform"
                        >
                          <img
                            src={imgSrc}
                            alt={`買家參考圖 ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#18181B]/65 text-white flex items-center justify-center"
                          >
                            <ZoomIn className="w-2 h-2" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* Plan B: Collapsible One-Tap Add to Travel Closet (Collapsed by default) */}
                <div className="border-t border-[#E2DFD7] pt-2.5">
                  <button
                    type="button"
                    onClick={() => setTravelExpanded((v) => !v)}
                    aria-expanded={travelExpanded}
                    className={`w-full px-3 py-2 border text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                      existingTripEntry
                        ? 'bg-[#F4EAE2]/70 border-[#9A5B32]/50 text-[#7C4421]'
                        : 'bg-[#FAF9F6] border-[#E2DFD7] hover:border-[#18181B] text-[#18181B]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      {existingTripEntry ? (
                        <Check className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                      ) : (
                        <Luggage className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                      )}
                      <span className="truncate">
                        {existingTripEntry
                          ? `✓ 已在行程（${activeSelectedTrip?.name || '旅行'} · ${currentStatusLabel}）`
                          : '+ 加入旅行'}
                      </span>
                    </span>
                    {travelExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    )}
                  </button>

                  {travelExpanded && (
                    <div className="mt-2 p-3 bg-[#FAF9F6] border border-[#E2DFD7] space-y-2.5 min-w-0 w-full max-w-full">
                      {trips.length === 0 ? (
                        <div className="text-center space-y-2 py-1">
                          <p className="text-[11px] text-[#52525B]">
                            目前尚未建立任何行程，請先前往「旅行衣櫃」建立行程。
                          </p>
                          {onOpenTravelCloset && (
                            <button
                              type="button"
                              onClick={() => {
                                onOpenTravelCloset();
                              }}
                              className="px-3 py-1 bg-[#18181B] text-white text-[11px] font-semibold"
                            >
                              前往旅行衣櫃
                            </button>
                          )}
                        </div>
                      ) : (
                        <>
                          <div>
                            <label className="block text-[10px] font-mono text-[#71717A] mb-1">
                              選擇行程
                            </label>
                            <select
                              value={activeSelectedTrip?.id || ''}
                              onChange={(e) => {
                                const nextId = e.target.value;
                                setSelectedTripId(nextId);
                                try {
                                  localStorage.setItem(LAST_TRIP_STORAGE_KEY, nextId);
                                } catch {}
                              }}
                              className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#D8D4CB] text-xs font-medium text-[#18181B] focus:border-[#18181B] focus:outline-none"
                            >
                              {trips.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-mono text-[#71717A] mb-1">
                              行李狀態
                            </label>
                            <div className="grid grid-cols-3 gap-1">
                              {PACKING_STATUS_OPTIONS.map((st) => {
                                const isActive = existingTripEntry
                                  ? existingTripEntry.packing_status === st.id
                                  : pendingTripStatus === st.id;
                                return (
                                  <button
                                    key={st.id}
                                    type="button"
                                    onClick={() => {
                                      if (existingTripEntry && activeSelectedTrip) {
                                        onUpdateTripItemStatus?.(
                                          activeSelectedTrip.id,
                                          normalizedCode,
                                          st.id
                                        );
                                        onNotify?.(
                                          `已將「${item.name}」狀態更新為「${st.label}」`
                                        );
                                      } else {
                                        setPendingTripStatus(st.id);
                                      }
                                    }}
                                    className={`py-1.5 text-[11px] font-semibold border transition-colors ${
                                      isActive
                                        ? 'bg-[#18181B] text-white border-[#18181B]'
                                        : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="pt-0.5 flex items-center justify-end gap-2">
                            {existingTripEntry ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!activeSelectedTrip) return;
                                  onRemoveTripItem?.(activeSelectedTrip.id, normalizedCode);
                                  onNotify?.(
                                    `已將「${item.name}」移出「${activeSelectedTrip.name}」`
                                  );
                                }}
                                className="w-full py-1.5 bg-white border border-red-300 text-red-600 hover:bg-red-50 text-[11px] font-semibold transition-colors"
                              >
                                移出此行程
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!activeSelectedTrip) return;
                                  try {
                                    localStorage.setItem(
                                      LAST_TRIP_STORAGE_KEY,
                                      activeSelectedTrip.id
                                    );
                                  } catch {}
                                  onAddTripItem?.(
                                    activeSelectedTrip.id,
                                    normalizedCode,
                                    pendingTripStatus
                                  );
                                  const stLabel =
                                    PACKING_STATUS_OPTIONS.find((s) => s.id === pendingTripStatus)
                                      ?.label || '未執';
                                  onNotify?.(
                                    `已將「${item.name}」加入「${activeSelectedTrip.name}」（${stLabel}）`
                                  );
                                }}
                                className="w-full py-1.5 bg-[#9A5B32] hover:bg-[#7C4421] text-white text-[11px] font-semibold transition-colors"
                              >
                                確認加入
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Bottom Dual Action Bar: Solid Black "+ 加入畫布" & Outline "✏️ 編輯資料" */}
              <div className="w-full max-w-full px-3.5 py-2.5 bg-white border-t border-[#E2DFD7] grid grid-cols-2 gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleAddThisToCanvas}
                  className="py-2.5 px-3 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>加入畫布</span>
                </button>
                <button
                  type="button"
                  onClick={handleEnterEditMode}
                  className="py-2.5 px-3 bg-white hover:bg-[#F4EAE2] text-[#18181B] border border-[#18181B] text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <span>✏️ 編輯資料</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          /* ======================== FULL EDIT MODE (UNLOCKED) ======================== */
          <>
            {/* Edit Mode Header */}
            <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0 w-full max-w-full overflow-hidden">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  {item.item_code && (
                    <span
                      title="固定短 ID（修改單品名稱後仍保持不變）"
                      className="font-mono text-[10px] font-bold tracking-[0.06em] px-1.5 py-0.5 bg-[#18181B] text-[#F4EAE2] shrink-0"
                    >
                      {item.item_code} · 固定編號
                    </span>
                  )}
                  <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32] break-words">
                    編輯單品檔案 // {category} · {subCategory}
                  </p>
                  {brand.trim() && (
                    <span className="font-mono text-[10px] font-semibold tracking-[0.08em] px-1.5 py-0.2 bg-[#F4EAE2] border border-[#9A5B32]/30 text-[#7C4421] uppercase truncate max-w-[180px]">
                      {brand.trim()}
                    </span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-[#18181B] truncate mt-0.5">
                  {name || item.name}
                </h3>
                <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
                  新增或更新衣櫃單品資料
                </p>
              </div>
              <button
                type="button"
                onClick={handleCancelEdit}
                aria-label="取消編輯並返回檢視"
                className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Edit Form Shell with Fixed Footer + Vertically Locked Scroll Body */}
            <form onSubmit={handleSave} className="flex-1 min-h-0 flex flex-col w-full max-w-full overflow-hidden">
              <div className="flex-1 min-h-0 w-full max-w-full overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain p-4 sm:p-5 space-y-5">
              {/* Top Grid: Main Image Tools + Editable Metadata */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 min-w-0 w-full">
                {/* Left Image Column: Main Photo (Protected when populated) + Back Photo (2nd photo) */}
                <div className="md:col-span-5 space-y-2.5 min-w-0 w-full max-w-full">
                  <div
                    tabIndex={0}
                    onClick={() => setPasteTarget('main')}
                    onFocus={() => setPasteTarget('main')}
                    className={`aspect-square border relative flex items-center justify-center p-4 overflow-hidden cursor-pointer transition-all outline-none ${
                      pasteTarget === 'main'
                        ? 'border-[#9A5B32] ring-2 ring-[#9A5B32]/25'
                        : 'border-[#E2DFD7] hover:border-[#18181B]/40'
                    }`}
                    style={mainImage ? CHECKERBOARD_BG_STYLE : { backgroundColor: '#FFFFFF' }}
                  >
                    <span
                      className={`absolute top-2 left-2 z-10 px-1.5 py-0.5 text-[9.5px] font-mono border max-w-[85%] truncate ${
                        pasteTarget === 'main'
                          ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                          : 'bg-white/90 text-[#52525B] border-[#E2DFD7]'
                      }`}
                    >
                      正面主圖{pasteTarget === 'main' ? ' · 貼圖目標' : ' · 已鎖保護'}
                    </span>

                    {mainImage ? (
                      <>
                        <img
                          src={mainImage}
                          alt={name}
                          className="max-w-full max-h-full object-contain drop-shadow-sm"
                        />
                        {!processingMain && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              rawMainSourceRef.current = null;
                              setMainImage('');
                              setOriginalImage('');
                              setCollarAnchor(null);
                              setShoulderWidthRatio(null);
                              setMainImageNote('');
                              setMainImageError('');
                            }}
                            title="恢復為預設線條插畫"
                            className="absolute top-2 right-2 p-1.5 bg-white/95 border border-[#E2DFD7] text-[#52525B] hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!processingMain && (
                          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-white/90 border border-[#E2DFD7] text-[9px] font-mono text-[#52525B]">
                            {originalImage && mainImage !== originalImage ? '透明底 PNG' : '完整原圖'}
                          </span>
                        )}
                        {collarAnchor && !processingMain && (
                          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/90 border border-[#9A5B32]/40 text-[9.5px] font-mono text-[#9A5B32] max-w-[60%] truncate">
                            <Crosshair className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              領口座標 ({Math.round(collarAnchor.x * 100)}%, {Math.round(collarAnchor.y * 100)}%)
                            </span>
                          </span>
                        )}
                      </>
                    ) : (
                      <GarmentIllustration item={draftPreview} className="w-4/5 h-4/5" />
                    )}

                    {processingMain && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="absolute inset-0 z-20 bg-[#18181B]/78 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white p-4 text-center"
                      >
                        <Loader2 className="w-7 h-7 animate-spin text-[#D8B296]" />
                        <span className="text-xs font-bold tracking-wider">
                          {bgProgressText?.includes('去背') ? '✂️ 去背中...' : '🖼️ 處理圖片中...'}
                        </span>
                        <span className="text-[10.5px] text-[#E4E4E7] leading-snug max-w-[90%]">
                          {bgProgressText || '正在處理圖片...'}
                        </span>
                      </div>
                    )}

                    {visionLoading && !processingMain && (
                      <div className="absolute inset-0 z-20 bg-[#18181B]/70 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-white p-3 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-[#D8B296]" />
                        <span className="text-[11px] font-semibold">
                          Gemini Vision 辨識衣物與領口座標中...
                        </span>
                      </div>
                    )}
                  </div>

                  <input
                    ref={mainInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleMainImageChange}
                  />

                  {/* Studio Image Controls (Edit Mode ONLY) */}
                  <div className="space-y-1.5 min-w-0 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setPasteTarget('main');
                        mainInputRef.current?.click();
                      }}
                      disabled={processingMain || visionLoading}
                      className="w-full py-2 px-2.5 bg-white border border-[#18181B] hover:bg-[#18181B] hover:text-white disabled:opacity-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                      <span>{mainImage ? '更換主圖' : '上載主圖'}</span>
                    </button>

                    {mainImage && (
                      <>
                        <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                          <button
                            type="button"
                            onClick={() =>
                              runVisionAutoFill(originalImage || mainImage, { manualTrigger: true })
                            }
                            disabled={processingMain || visionLoading || isOffline}
                            title={
                              isOffline
                                ? '離線中暫不可用 AI 辨識填表'
                                : '由 Gemini Vision 看圖自動辨識並更新單品資料'
                            }
                            className="min-w-0 truncate py-1.5 px-2 bg-[#F4EAE2] hover:bg-[#9A5B32] disabled:opacity-50 text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-xs font-semibold transition-colors"
                          >
                            {isOffline ? '✨ 離線暫停' : '✨ AI 辨識填表'}
                          </button>

                          <button
                            type="button"
                            onClick={() => setCropTarget('main')}
                            disabled={processingMain || visionLoading}
                            title="基於最新原圖自由框選單件衣物、縮放微調位置並裁切"
                            className="min-w-0 truncate py-1.5 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-50 text-[#18181B] border border-[#18181B]/30 hover:border-[#9A5B32] text-xs font-semibold transition-colors"
                          >
                            📐 剪裁／放大
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                          <button
                            type="button"
                            onClick={handleManualRemoveBg}
                            disabled={processingMain || visionLoading}
                            title="基於完整原圖以瀏覽器 AI 去背並輸出透明底 PNG"
                            className="min-w-0 truncate py-1.5 px-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                          >
                            ✂️ 去背
                          </button>

                          <button
                            type="button"
                            onClick={handleRestoreOriginal}
                            disabled={
                              processingMain ||
                              visionLoading ||
                              !originalImage ||
                              mainImage === originalImage
                            }
                            title={
                              !originalImage || mainImage === originalImage
                                ? '目前顯示的已是未去背原圖'
                                : '一鍵恢復為未去背的完整原圖'
                            }
                            className="min-w-0 truncate py-1.5 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-40 text-[#18181B] border border-[#D8D4CB] hover:border-[#18181B] text-xs font-semibold transition-colors"
                          >
                            🖼️ 還原原圖
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {mainImageError && (
                    <div
                      role="alert"
                      className="flex items-start gap-1.5 px-2.5 py-2 bg-red-50 border border-red-200 text-[10.5px] text-red-700 leading-snug min-w-0"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span className="min-w-0 break-words">{mainImageError}</span>
                    </div>
                  )}

                  {mainImageNote && (
                    <p className="text-[10.5px] text-[#9A5B32] leading-snug break-words">{mainImageNote}</p>
                  )}

                  {/* Optional 2nd Photo / Back Image Section */}
                  <div
                    tabIndex={0}
                    onClick={() => setPasteTarget('back')}
                    onFocus={() => setPasteTarget('back')}
                    className={`bg-white border p-2.5 space-y-2 transition-all cursor-pointer outline-none min-w-0 w-full max-w-full overflow-hidden ${
                      pasteTarget === 'back'
                        ? 'border-[#9A5B32] ring-2 ring-[#9A5B32]/25'
                        : 'border-[#E2DFD7] hover:border-[#18181B]/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                      <span className="text-[11px] font-bold text-[#18181B] min-w-0">
                        第 2 張相／背面圖（選填）
                      </span>
                      <div className="flex items-center gap-1 flex-wrap shrink-0">
                        {pasteTarget === 'back' && (
                          <span className="px-1.5 py-0.5 bg-[#9A5B32] text-white font-mono text-[9px] whitespace-nowrap">
                            🎯 貼圖目標
                          </span>
                        )}
                        {(mainImage || backImage) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSwapFrontBack();
                            }}
                            disabled={processingMain || processingBack}
                            title="一鍵對調正面主圖與背面圖"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F6F5F2] hover:bg-[#18181B] hover:text-white border border-[#D8D4CB] text-[10px] font-semibold text-[#18181B] transition-colors whitespace-nowrap"
                          >
                            <ArrowLeftRight className="w-2.5 h-2.5 shrink-0" />
                            <span>前後對調</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      ref={backInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleBackImageChange}
                    />

                    {backImage ? (
                      <div className="space-y-1.5 min-w-0">
                        <div
                          className="relative aspect-[4/3] border border-[#E2DFD7] flex items-center justify-center p-2 overflow-hidden"
                          style={CHECKERBOARD_BG_STYLE}
                        >
                          <img
                            src={backImage}
                            alt={`${name || item.name} 背面圖`}
                            className="max-w-full max-h-full object-contain drop-shadow-sm"
                          />
                          {!processingBack && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                rawBackSourceRef.current = null;
                                setBackImage('');
                                setBackOriginalImage('');
                                setBackImageNote('');
                                setBackImageError('');
                              }}
                              title="刪除第 2 張相（背面圖）"
                              className="absolute top-1.5 right-1.5 p-1 bg-white/95 border border-[#E2DFD7] text-[#52525B] hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                          {!processingBack && (
                            <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-white/90 border border-[#E2DFD7] text-[9px] font-mono text-[#52525B]">
                              {backOriginalImage && backImage !== backOriginalImage
                                ? '透明底 PNG'
                                : '背面圖'}
                            </span>
                          )}

                          {processingBack && (
                            <div className="absolute inset-0 z-20 bg-[#18181B]/78 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 text-white p-2 text-center">
                              <Loader2 className="w-5 h-5 animate-spin text-[#D8B296]" />
                              <span className="text-[10px] font-semibold">
                                {backBgProgressText || '處理背面圖中...'}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPasteTarget('back');
                              backInputRef.current?.click();
                            }}
                            disabled={processingBack}
                            className="min-w-0 truncate py-1 px-2 bg-white hover:bg-[#18181B] hover:text-white border border-[#18181B]/30 text-[11px] font-medium transition-colors"
                          >
                            更換背面圖
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCropTarget('back');
                            }}
                            disabled={processingBack}
                            className="min-w-0 truncate py-1 px-2 bg-white hover:bg-[#F4EAE2] border border-[#18181B]/30 text-[11px] font-semibold transition-colors"
                          >
                            📐 剪裁／放大
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBackRemoveBg();
                            }}
                            disabled={processingBack}
                            className="min-w-0 truncate py-1 px-2 bg-[#18181B] hover:bg-[#9A5B32] text-white text-[11px] font-semibold transition-colors"
                          >
                            ✂️ 去背
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBackRestoreOriginal();
                            }}
                            disabled={
                              processingBack ||
                              !backOriginalImage ||
                              backImage === backOriginalImage
                            }
                            className="min-w-0 truncate py-1 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-40 border border-[#D8D4CB] text-[11px] font-semibold transition-colors"
                          >
                            🖼️ 還原原圖
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPasteTarget('back');
                          backInputRef.current?.click();
                        }}
                        disabled={processingBack}
                        className="w-full min-w-0 max-w-full py-2 px-2 bg-[#FAF9F6] hover:bg-[#18181B] hover:text-white border border-dashed border-[#D8D4CB] text-[11px] font-medium text-[#52525B] inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        {processingBack ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">上載／點此後 Ctrl+V 貼上背面圖</span>
                      </button>
                    )}

                    <div className="flex items-center gap-1 min-w-0 w-full" onClick={(e) => e.stopPropagation()}>
                      <div className="relative flex-1 min-w-0">
                        <Link2 className="w-3 h-3 text-[#71717A] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="url"
                          value={backUrlInput}
                          onChange={(e) => setBackUrlInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleBackUrlLoad();
                            }
                          }}
                          placeholder="貼上背面圖圖片連結 URL"
                          className="w-full min-w-0 max-w-full pl-6 pr-2 py-1 bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-[10.5px] font-mono"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleBackUrlLoad}
                        disabled={processingBack || !backUrlInput.trim()}
                        className="px-2 py-1 bg-white hover:bg-[#18181B] hover:text-white disabled:opacity-40 border border-[#D8D4CB] text-[10.5px] font-semibold shrink-0 transition-colors"
                      >
                        載入
                      </button>
                    </div>

                    {backImageError && (
                      <p className="text-[10px] text-red-600 leading-snug break-words">{backImageError}</p>
                    )}
                    {backImageNote && (
                      <p className="text-[10px] text-[#9A5B32] leading-snug break-words">{backImageNote}</p>
                    )}
                  </div>
                </div>

                {/* Right Metadata Form Column */}
                <div className="md:col-span-7 space-y-3 min-w-0 w-full max-w-full">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#E2DFD7] text-[11px] min-w-0">
                    <span className="text-[#71717A] shrink-0">上次着過</span>
                    <span className="font-mono font-semibold text-[#18181B] tabular-nums inline-flex items-center gap-1 min-w-0 truncate">
                      <Clock className="w-3 h-3 text-[#9A5B32] shrink-0" />
                      <span className="truncate">{lastWornInfo ? lastWornInfo.detailLabel : '未有紀錄'}</span>
                    </span>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                      品牌／公司（選填）
                    </label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="Adidas, Musinsa Standard, DRAW FIT..."
                      className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                      單品名稱
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                    />
                  </div>

                  {/* Linked 2-Tier Main & Sub Category */}
                  <div className="grid grid-cols-2 gap-2.5 min-w-0 w-full">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        主分類
                      </label>
                      <select
                        aria-label="主分類"
                        value={category}
                        onChange={(e) => handleCategoryChange(e.target.value)}
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                      >
                        {ITEM_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        細分類
                      </label>
                      <select
                        aria-label="細分類"
                        value={subCategory}
                        onChange={(e) => setSubCategory(e.target.value)}
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                      >
                        {subCategoryOptions.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 min-w-0 w-full">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        顏色
                      </label>
                      <input
                        type="text"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        適溫
                      </label>
                      <input
                        type="text"
                        value={tempRange}
                        onChange={(e) => setTempRange(e.target.value)}
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                      版型
                    </label>
                    <input
                      type="text"
                      value={fit}
                      onChange={(e) => setFit(e.target.value)}
                      className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                      風格標籤（以逗號分隔）
                    </label>
                    <input
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                    />
                  </div>

                  <div className="min-w-0 w-full">
                    <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                      <label className="block text-[11px] font-semibold text-[#18181B]">
                        換季衣櫃歸屬（手動覆寫）
                      </label>
                      {wardrobeBin && (
                        <button
                          type="button"
                          onClick={() => setWardrobeBin('')}
                          className="text-[10px] font-medium text-[#9A5B32] hover:underline shrink-0"
                        >
                          恢復預設規則
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {WARDROBE_BIN_OPTIONS.map((opt) => {
                        const active = effectiveWardrobeBin === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setWardrobeBin(opt.id);
                              setSeasons(syncSeasonsForWardrobeBin(opt.id));
                            }}
                            className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                              active
                                ? opt.id === 'summer'
                                  ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                                  : 'bg-[#18181B] text-white border-[#18181B]'
                                : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="min-w-0 w-full">
                    <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                      適用季節（可複選）
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {SEASON_OPTIONS.map((opt) => {
                        const active = seasons.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setSeasons((prev) => toggleSeasonSelection(prev, opt.id))
                            }
                            className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                              active
                                ? 'bg-[#18181B] text-white border-[#18181B]'
                                : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 min-w-0 w-full">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        物料（選填）
                      </label>
                      <input
                        type="text"
                        list="ewardrobe-detail-material-options"
                        value={material}
                        onChange={(e) => setMaterial(e.target.value)}
                        placeholder="純棉、尼龍、針織..."
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                      />
                      <datalist id="ewardrobe-detail-material-options">
                        {MATERIAL_OPTIONS.map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        厚薄（選填）
                      </label>
                      <select
                        aria-label="厚薄"
                        value={thickness}
                        onChange={(e) => setThickness(e.target.value)}
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                      >
                        <option value="">不指定</option>
                        {THICKNESS_OPTIONS.map((th) => (
                          <option key={th} value={th}>
                            {th}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {isPantsItem({ category, sub_category: subCategory }) && (
                    <div className="min-w-0 w-full flex items-center justify-between gap-3 px-3 py-2 bg-white border border-[#E2DFD7]">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#18181B]">無須皮帶</p>
                        <p className="text-[10.5px] text-[#71717A] leading-tight mt-0.5">
                          鬆緊腰／抽繩等毋須配皮帶褲款
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={noBeltRequired}
                        aria-label="無須皮帶"
                        onClick={() => setNoBeltRequired((prev) => !prev)}
                        className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
                          noBeltRequired ? 'bg-[#9A5B32] justify-end' : 'bg-[#D8D4CB] justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0 w-full">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        預留備註（選填）
                      </label>
                      <input
                        type="text"
                        value={reservedNote}
                        onChange={(e) => setReservedNote(e.target.value)}
                        placeholder="例：預留給福岡 Day 1"
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                        預留日期（選填）
                      </label>
                      <input
                        type="date"
                        value={reservedDate}
                        onChange={(e) => setReservedDate(e.target.value)}
                        className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                      商品購買連結
                    </label>
                    <input
                      type="text"
                      value={productUrl}
                      onChange={(e) => setProductUrl(e.target.value)}
                      placeholder="留空時自動提供「搜尋 Musinsa 實拍」按鈕"
                      className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Buyer Styling Inspo Gallery (Editable in Edit Mode + Direct Cmd+V / Ctrl+V Paste) */}
              <div
                tabIndex={0}
                onClick={() => setPasteTarget('inspo')}
                onFocus={() => setPasteTarget('inspo')}
                className={`bg-white border p-3.5 sm:p-4 space-y-3 transition-all outline-none min-w-0 w-full max-w-full overflow-hidden ${
                  pasteTarget === 'inspo'
                    ? 'border-[#9A5B32] ring-2 ring-[#9A5B32]/20'
                    : 'border-[#E2DFD7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <Images className="w-4 h-4 text-[#9A5B32] shrink-0" />
                      <h4 className="text-xs font-bold text-[#18181B]">
                        真人實穿圖／買家上身參考圖庫
                      </h4>
                      <span className="font-mono text-[10px] text-[#71717A]">
                        ({inspoImages.length})
                      </span>
                      {pasteTarget === 'inspo' && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/30 text-[#7C4421] font-mono text-[9.5px] font-semibold max-w-full break-words">
                          <ClipboardPaste className="w-2.5 h-2.5 shrink-0" />
                          <span className="break-words">
                            Cmd+V / Ctrl+V 直接貼上實穿圖{mainImage ? '（主圖已受保護）' : ''}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#71717A] mt-0.5 break-words">
                      可上載或按 Cmd+V / Ctrl+V 直接貼上真人實穿／素人上身截圖（原圖保存，不去背）
                    </p>
                  </div>

                  <input
                    ref={inspoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleInspoUpload}
                  />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPasteTarget('inspo');
                      inspoInputRef.current?.click();
                    }}
                    disabled={processingInspo}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F6F5F2] hover:bg-[#18181B] hover:text-white border border-[#18181B]/25 text-xs font-medium transition-colors shrink-0"
                  >
                    {processingInspo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>上載實拍圖（可多選）</span>
                  </button>
                </div>

                {inspoImages.length === 0 ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setPasteTarget('inspo');
                      inspoInputRef.current?.click();
                    }}
                    className="border border-dashed border-[#D8D4CB] bg-[#FAF9F6] py-6 px-3 text-center cursor-pointer hover:border-[#9A5B32] transition-colors"
                  >
                    <p className="text-xs text-[#71717A]">
                      尚未上載任何真人實穿圖／素人上身實拍圖
                    </p>
                    <p className="text-[10.5px] text-[#A1A1AA] mt-0.5">
                      點擊上載檔案，或直接按 Cmd+V / Ctrl+V 貼上複製的實穿圖片
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 min-w-0">
                    {inspoImages.map((imgSrc, idx) => (
                      <div
                        key={idx}
                        className="group relative aspect-[3/4] bg-[#F6F5F2] border border-[#E2DFD7] overflow-hidden min-w-0"
                      >
                        <img
                          src={imgSrc}
                          alt={`買家參考圖 ${idx + 1}`}
                          className="w-full h-full object-cover cursor-zoom-in group-hover:scale-105 transition-transform duration-300"
                          onClick={() => openInspoLightbox(idx)}
                        />
                        <button
                          type="button"
                          onClick={() => openInspoLightbox(idx)}
                          aria-label={`放大檢視買家上身實拍 ${idx + 1}`}
                          className="absolute bottom-1.5 left-1.5 p-1 rounded-full bg-[#18181B]/70 text-white opacity-80 group-hover:opacity-100 transition-opacity"
                          title="放大檢視"
                        >
                          <ZoomIn className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setInspoImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1.5 right-1.5 p-1 bg-white/90 text-[#52525B] hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="刪除此參考圖"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              </div>

              {/* Fixed Edit Mode Footer: 刪除單品 (left) | 取消 & 💾 儲存變更 (right) */}
              <div className="shrink-0 px-4 sm:px-5 py-3 bg-white border-t border-[#E2DFD7] flex items-center justify-between gap-2 flex-wrap">
                <div>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>刪除單品</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2 bg-red-50 border border-red-200 px-2.5 py-1 text-xs">
                      <span className="text-red-700 font-medium">確定刪除？</span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteItem(item.id);
                        }}
                        className="px-2 py-0.5 bg-red-600 text-white font-semibold"
                      >
                        確認刪除
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="text-[#52525B] hover:underline"
                      >
                        取消
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-4 py-2 bg-white border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:border-[#18181B]"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={processingMain || processingBack}
                    className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                  >
                    <span>
                      {processingMain || processingBack ? '圖片處理中，請稍候...' : '💾 儲存變更'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </div>

      {/* Interactive Crop & Zoom Modal (Edit Mode only, supports front & back images) */}
      {isEditing &&
        cropTarget &&
        (cropTarget === 'back' ? backOriginalImage || backImage : originalImage || mainImage) && (
          <ImageCropModal
            imageSource={
              cropTarget === 'back' ? backOriginalImage || backImage : originalImage || mainImage
            }
            itemName={`${name || item.name}${cropTarget === 'back' ? '（背面圖）' : ''}`}
            onCancel={() => setCropTarget(null)}
            onApplyCrop={handleApplyCrop}
          />
        )}

      {/* Full-Screen Image Lightbox (Portal above ItemDetailModal & Mobile Nav) */}
      {lightboxState && (
        <ImageLightboxModal
          slides={lightboxState.slides}
          initialIndex={lightboxState.initialIndex}
          onClose={() => setLightboxState(null)}
        />
      )}
    </div>
  );
}
