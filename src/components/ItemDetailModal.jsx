import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  ExternalLink,
  Search,
  Upload,
  Trash2,
  Plus,
  Images,
  Save,
  Loader2,
  ZoomIn,
  Crosshair,
  AlertTriangle,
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
  ensureItemSeasons,
  toggleSeasonSelection,
} from '../utils/seasons';
import {
  analyzeGarmentAnchorsWithGemini,
  recognizeGarmentMetadataWithGemini,
} from '../utils/stylistEngine';
import GarmentIllustration from './GarmentIllustration';
import ImageCropModal from './ImageCropModal';

export default function ItemDetailModal({
  profileId = MAIN_PROFILE_ID,
  item,
  geminiApiKey,
  geminiModel,
  onClose,
  onSaveItem,
  onPatchItem,
  onDeleteItem,
  onAddToCanvas,
  onNotify,
}) {
  const initialTaxonomy = inferTaxonomyForItem(item);
  const [brand, setBrand] = useState(item.brand || '');
  const [name, setName] = useState(item.name || '');
  const [category, setCategory] = useState(initialTaxonomy.category);
  const [subCategory, setSubCategory] = useState(initialTaxonomy.sub_category);
  const [color, setColor] = useState(item.color || '');

  const subCategoryOptions = getSubCategoriesForMain(category);

  const handleCategoryChange = (nextMain) => {
    setCategory(nextMain);
    if (!isValidSubCategory(nextMain, subCategory)) {
      const inferred = name.trim()
        ? inferSubCategoryForMain(nextMain, { brand, name, fit })
        : getDefaultSubCategory(nextMain);
      setSubCategory(inferred);
    }
  };
  const [tempRange, setTempRange] = useState(item.tempRange || '');
  const [fit, setFit] = useState(item.fit || '');
  const [tagsText, setTagsText] = useState((item.tags || []).join(', '));
  const [seasons, setSeasons] = useState(() => ensureItemSeasons(item).seasons);
  const [productUrl, setProductUrl] = useState(item.productUrl || '');
  const [mainImage, setMainImage] = useState(item.mainImage || '');
  const [originalImage, setOriginalImage] = useState(
    item.originalImage || item.mainImage || ''
  );
  const [inspoImages, setInspoImages] = useState(item.inspoImages || []);
  const [collarAnchor, setCollarAnchor] = useState(item.collarAnchor || null);
  const [shoulderWidthRatio, setShoulderWidthRatio] = useState(item.shoulderWidthRatio || null);

  const [processingMain, setProcessingMain] = useState(false);
  const [visionLoading, setVisionLoading] = useState(false);
  const [bgProgressText, setBgProgressText] = useState('');
  const [mainImageNote, setMainImageNote] = useState('');
  const [mainImageError, setMainImageError] = useState('');
  const [processingInspo, setProcessingInspo] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const mainInputRef = useRef(null);
  const inspoInputRef = useRef(null);
  const categoryRef = useRef(category);
  const rawMainSourceRef = useRef(null);
  const handledPasteRef = useRef(new WeakSet());
  const processingLockRef = useRef(false);

  useEffect(() => {
    categoryRef.current = category;
  }, [category]);

  // "✨ AI 辨識填表" inside Edit Modal (same Gemini Vision metadata auto-fill as Add Modal!)
  const runVisionAutoFill = useCallback(
    async (imageSource, { manualTrigger = true } = {}) => {
      if (!imageSource) return;
      if (!geminiApiKey?.trim()) {
        if (manualTrigger) {
          onNotify('請先於右側「AI 造型師 → API 設定」填寫 Gemini API Key', 'error');
        }
        return;
      }
      setVisionLoading(true);
      setMainImageError('');
      try {
        const meta = await recognizeGarmentMetadataWithGemini({
          apiKey: geminiApiKey,
          model: geminiModel,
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

  // Unified upload/paste handler: preserves intact `originalImage` first (manual on-demand "✂️ 去背")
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
        setMainImageNote('🖼️ 已更新為完整原圖；如需透明底可點下方「✂️ 去背」或「📐 剪裁 / 放大」');
        onNotify('🖼️ 已更新為主圖（保留完整原圖）');
        onPatchItem?.(item.id, { mainImage: dataUrl, originalImage: dataUrl });

        // Upload intact original to Supabase Storage inside profile's own folder if connected
        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(dataUrl, `orig-${item.id}`, profileId).then((res) => {
            if (res.uploaded && res.url) {
              setOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
              setMainImage((prev) => (prev === dataUrl ? res.url : prev));
              onPatchItem?.(item.id, { mainImage: res.url, originalImage: res.url });
            }
          });
        }

        // Background Gemini Vision collar/shoulder anchor recognition
        if (geminiApiKey?.trim()) {
          analyzeGarmentAnchorsWithGemini({
            apiKey: geminiApiKey,
            model: geminiModel,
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
  // Always operates on `originalImage` (or latest cropped original) so repeated clicks never over-cut!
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

  // One-click restore button: "🖼️ 還原原圖" (restores intact un-cutout original and persists!)
  const handleRestoreOriginal = useCallback(() => {
    if (!originalImage || processingLockRef.current) return;
    setMainImage(originalImage);
    setMainImageError('');
    setMainImageNote('🖼️ 已還原為未去背的完整原圖並即時儲存');
    onPatchItem?.(item.id, { mainImage: originalImage, originalImage });
    onNotify('🖼️ 已還原為未去背的完整原圖並儲存！');
  }, [item.id, onNotify, onPatchItem, originalImage]);

  // Apply crop (always updates `originalImage` to the cropped original so restore & re-bg use it!)
  const handleApplyCrop = useCallback(
    async ({ mode, dataUrl: croppedDataUrl, blob: croppedBlob, trimmed }) => {
      setShowCropModal(false);
      rawMainSourceRef.current = croppedBlob;
      setOriginalImage(croppedDataUrl);
      setMainImage(croppedDataUrl);
      setMainImageError('');

      if (mode === 'cropOnly') {
        onPatchItem?.(item.id, { mainImage: croppedDataUrl, originalImage: croppedDataUrl });

        if (isSupabaseConfigured) {
          setProcessingMain(true);
          setBgProgressText('正在上傳剪裁後主圖至雲端...');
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

      // mode === 'cropAndRemoveBg' -> save cropped image as `originalImage`, then remove bg into `mainImage`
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
          setBgProgressText('正在上傳透明底 PNG 至 Supabase 雲端...');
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

        if (geminiApiKey?.trim()) {
          analyzeGarmentAnchorsWithGemini({
            apiKey: geminiApiKey,
            model: geminiModel,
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
    [geminiApiKey, geminiModel, item.id, onNotify, onPatchItem, profileId]
  );

  const handlePasteEvent = useCallback(
    (e) => {
      if (showCropModal) return;
      const nativeEvt = e?.nativeEvent || e;
      if (nativeEvt && handledPasteRef.current.has(nativeEvt)) return;
      const blob = extractImageBlobFromClipboard(e);
      if (!blob) return;
      if (nativeEvt) handledPasteRef.current.add(nativeEvt);
      e.preventDefault();
      handleProcessMainBlob(blob);
    },
    [handleProcessMainBlob, showCropModal]
  );

  // Allow Ctrl+V directly inside ItemDetailModal to replace main garment photo
  useEffect(() => {
    window.addEventListener('paste', handlePasteEvent);
    return () => window.removeEventListener('paste', handlePasteEvent);
  }, [handlePasteEvent]);

  const handleMainImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessMainBlob(file);
    e.target.value = '';
  };

  const handleInspoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setProcessingInspo(true);
    try {
      const processed = [];
      for (const f of files) {
        const dataUrl = await processInspoImage(f);
        processed.push(dataUrl);
      }
      setInspoImages((prev) => [...prev, ...processed]);
      onNotify(`已加入 ${processed.length} 張買家上身實拍圖（保留原圖不去背）`);
    } catch {
      onNotify('參考圖上傳失敗', 'error');
    } finally {
      setProcessingInspo(false);
      e.target.value = '';
    }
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

    onSaveItem({
      ...item,
      brand: brand.trim(),
      name: name.trim(),
      category,
      sub_category: resolvedSub,
      color: color.trim() || '未指定',
      tempRange: tempRange.trim() || '全年',
      fit: fit.trim() || '標準',
      tags,
      seasons,
      productUrl: productUrl.trim(),
      mainImage,
      ...(originalImage || mainImage ? { originalImage: originalImage || mainImage } : { originalImage: '' }),
      inspoImages,
      ...(collarAnchor ? { collarAnchor } : {}),
      ...(shoulderWidthRatio ? { shoulderWidthRatio } : {}),
    });
    onClose();
  };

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
    tags: [],
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="單品詳情編輯"
        onClick={(e) => e.stopPropagation()}
        onPaste={handlePasteEvent}
        className="w-full max-w-3xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[92vh] flex flex-col animate-editorial-in"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32]">
                單品檔案 // {category} · {subCategory}
              </p>
              {brand.trim() && (
                <span className="font-mono text-[10px] font-semibold tracking-[0.08em] px-1.5 py-0.2 bg-[#F4EAE2] border border-[#9A5B32]/30 text-[#7C4421] uppercase truncate max-w-[180px]">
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
              onClick={() => {
                onAddToCanvas(item);
                onClose();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-medium transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>加入畫布</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="overflow-y-auto p-5 space-y-5">
          {/* Top Grid: Main Image + Editable Details */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Left Image Column */}
            <div className="md:col-span-5 space-y-2.5">
              <div
                className="aspect-square border border-[#E2DFD7] relative flex items-center justify-center p-4 overflow-hidden"
                style={
                  mainImage
                    ? {
                        backgroundColor: '#FFFFFF',
                        backgroundImage:
                          'linear-gradient(45deg, #F0EDE6 25%, transparent 25%), linear-gradient(-45deg, #F0EDE6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F0EDE6 75%), linear-gradient(-45deg, transparent 75%, #F0EDE6 75%)',
                        backgroundSize: '16px 16px',
                        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      }
                    : { backgroundColor: '#FFFFFF' }
                }
              >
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
                        onClick={() => {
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
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/90 border border-[#9A5B32]/40 text-[9.5px] font-mono text-[#9A5B32]">
                        <Crosshair className="w-3 h-3" />
                        領口座標 ({Math.round(collarAnchor.x * 100)}%, {Math.round(collarAnchor.y * 100)}%)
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

              {/* Unified Studio Image Controls (Identical across Add & Edit Modals) */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => mainInputRef.current?.click()}
                  disabled={processingMain || visionLoading}
                  className="w-full py-2 px-2.5 bg-white border border-[#18181B] hover:bg-[#18181B] hover:text-white disabled:opacity-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>{mainImage ? '更換主圖' : '上傳 / Ctrl+V'}</span>
                </button>

                {mainImage && (
                  <>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          runVisionAutoFill(originalImage || mainImage, { manualTrigger: true })
                        }
                        disabled={processingMain || visionLoading}
                        title="由 Gemini Vision 看圖自動辨識並更新單品資料"
                        className="py-1.5 px-2 bg-[#F4EAE2] hover:bg-[#9A5B32] disabled:opacity-50 text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        ✨ AI 辨識填表
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowCropModal(true)}
                        disabled={processingMain || visionLoading}
                        title="基於最新原圖自由框選單件衣物、縮放微調位置並裁切"
                        className="py-1.5 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-50 text-[#18181B] border border-[#18181B]/30 hover:border-[#9A5B32] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        📐 剪裁 / 放大
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={handleManualRemoveBg}
                        disabled={processingMain || visionLoading}
                        title="基於完整原圖以瀏覽器 AI 去背並輸出透明底 PNG"
                        className="py-1.5 px-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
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
                            : '一鍵恢復為未去背的完整原圖並儲存'
                        }
                        className="py-1.5 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-40 text-[#18181B] border border-[#D8D4CB] hover:border-[#18181B] text-xs font-semibold transition-colors whitespace-nowrap"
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
                  className="flex items-start gap-1.5 px-2.5 py-2 bg-red-50 border border-red-200 text-[10.5px] text-red-700 leading-snug"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{mainImageError}</span>
                </div>
              )}

              {mainImageNote && (
                <p className="text-[10.5px] text-[#9A5B32] leading-snug">{mainImageNote}</p>
              )}

              {/* Dynamic Product Link / Musinsa Search CTA */}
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

            {/* Right Metadata Form Column */}
            <div className="md:col-span-7 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  品牌 / 公司（選填）
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Adidas, Musinsa Standard, DRAW FIT..."
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  單品名稱
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              {/* Linked 2-Tier Main & Sub Category */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    主分類
                  </label>
                  <select
                    aria-label="主分類"
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  >
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    細分類
                  </label>
                  <select
                    aria-label="細分類"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  >
                    {subCategoryOptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    顏色
                  </label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    適溫
                  </label>
                  <input
                    type="text"
                    value={tempRange}
                    onChange={(e) => setTempRange(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  版型
                </label>
                <input
                  type="text"
                  value={fit}
                  onChange={(e) => setFit(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  風格標籤（以逗號分隔）
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div>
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

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  商品購買連結
                </label>
                <input
                  type="text"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  placeholder="留空時自動提供「搜尋 Musinsa 實拍」按鈕"
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Buyer Styling Inspo Gallery (Original images, NO background removal) */}
          <div className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="flex items-center gap-1.5">
                  <Images className="w-4 h-4 text-[#9A5B32]" />
                  <h4 className="text-xs font-bold text-[#18181B]">
                    買家上身參考圖庫
                  </h4>
                  <span className="font-mono text-[10px] text-[#71717A]">
                    ({inspoImages.length})
                  </span>
                </div>
                <p className="text-[11px] text-[#71717A] mt-0.5">
                  可上傳多張 Musinsa 買家實拍／素人上身穿搭截圖作參考（原圖保存，不去背）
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
                onClick={() => inspoInputRef.current?.click()}
                disabled={processingInspo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F6F5F2] hover:bg-[#18181B] hover:text-white border border-[#18181B]/25 text-xs font-medium transition-colors"
              >
                {processingInspo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>上傳實拍圖（可多選）</span>
              </button>
            </div>

            {inspoImages.length === 0 ? (
              <div
                onClick={() => inspoInputRef.current?.click()}
                className="border border-dashed border-[#D8D4CB] bg-[#FAF9F6] py-6 text-center cursor-pointer hover:border-[#9A5B32] transition-colors"
              >
                <p className="text-xs text-[#71717A]">尚未上傳任何素人上身實拍圖</p>
                <p className="text-[10.5px] text-[#A1A1AA] mt-0.5">
                  點擊此處匯入 Musinsa / 29CM 實拍參考照
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {inspoImages.map((imgSrc, idx) => (
                  <div
                    key={idx}
                    className="group relative aspect-[3/4] bg-[#F6F5F2] border border-[#E2DFD7] overflow-hidden"
                  >
                    <img
                      src={imgSrc}
                      alt={`買家參考圖 ${idx + 1}`}
                      className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                      onClick={() => setLightboxImg(imgSrc)}
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxImg(imgSrc)}
                      className="absolute bottom-1.5 left-1.5 p-1 bg-[#18181B]/75 text-white opacity-0 group-hover:opacity-100 transition-opacity"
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

          {/* Modal Action Footer */}
          <div className="pt-3 border-t border-[#E2DFD7] flex items-center justify-between gap-2 flex-wrap">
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
                      onClose();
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
                onClick={onClose}
                className="px-4 py-2 bg-white border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:border-[#18181B]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={processingMain}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{processingMain ? '去背中，請稍候...' : '儲存變更'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Interactive Crop & Zoom Modal (always opens originalImage / latest cropped original) */}
      {showCropModal && (originalImage || mainImage) && (
        <ImageCropModal
          imageSource={originalImage || mainImage}
          itemName={name || item.name}
          onCancel={() => setShowCropModal(false)}
          onApplyCrop={handleApplyCrop}
        />
      )}

      {/* Lightbox Preview for Inspo Photo */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxImg(null)}
            className="absolute top-4 right-4 p-2 bg-white/15 hover:bg-white/30 text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImg}
            alt="實拍大圖"
            className="max-w-full max-h-[88vh] object-contain border border-white/20"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
