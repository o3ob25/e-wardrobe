import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Sparkles,
  Upload,
  Wand2,
  Loader2,
  Trash2,
  CheckCircle2,
  ClipboardPaste,
  Crosshair,
  AlertTriangle,
} from 'lucide-react';
import { ITEM_CATEGORIES } from '../data/defaultWardrobe';
import {
  getSubCategoriesForMain,
  getDefaultSubCategory,
  inferSubCategoryForMain,
  isValidSubCategory,
} from '../utils/taxonomy';
import { parseQuickImportText } from '../utils/textParser';
import {
  processMainGarmentImage,
  removeBackgroundWithImgly,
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
  inferDefaultSeasons,
  inferDefaultWardrobeBin,
  syncSeasonsForWardrobeBin,
  toggleSeasonSelection,
} from '../utils/seasons';
import { recognizeGarmentMetadataWithGemini } from '../utils/stylistEngine';
import GarmentIllustration from './GarmentIllustration';
import ImageCropModal from './ImageCropModal';

const SAMPLE_PASTE =
  '品牌：Musinsa Standard | 名稱：深炭灰羊毛大衣 | 主分類：外套 | 細分類：大衣／風衣 | 顏色：深炭灰 | 適溫：5-14°C | 版型：寬鬆剪裁 | 標籤：韓系極簡, 冬季, 顯瘦 | 連結：https://www.musinsa.com/';

export default function AddItemModal({
  profileId = MAIN_PROFILE_ID,
  geminiApiKey,
  geminiModel,
  onClose,
  onAddItem,
  onNotify,
}) {
  const [quickText, setQuickText] = useState('');
  const [parseMsg, setParseMsg] = useState(null);

  const [brand, setBrand] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('上衣');
  const [subCategory, setSubCategory] = useState(getDefaultSubCategory('上衣'));
  const [color, setColor] = useState('');
  const [tempRange, setTempRange] = useState('15-24°C');
  const [fit, setFit] = useState('寬鬆剪裁');
  const [tagsText, setTagsText] = useState('');
  const [seasons, setSeasons] = useState(['summer', 'spring_autumn']);
  const [wardrobeBin, setWardrobeBin] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const seasonsManuallyEditedRef = useRef(false);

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

  const [mainImage, setMainImage] = useState('');
  const [originalImage, setOriginalImage] = useState('');
  const [collarAnchor, setCollarAnchor] = useState(null);
  const [shoulderWidthRatio, setShoulderWidthRatio] = useState(null);

  const [imageProcessing, setImageProcessing] = useState(false);
  const [bgProgressText, setBgProgressText] = useState('');
  const [visionLoading, setVisionLoading] = useState(false);
  const [imageNote, setImageNote] = useState('');
  const [imageError, setImageError] = useState('');
  const [showCropModal, setShowCropModal] = useState(false);

  const fileInputRef = useRef(null);
  const rawImageSourceRef = useRef(null);
  const handledPasteRef = useRef(new WeakSet());
  const processingLockRef = useRef(false);

  // Auto-suggest appropriate default seasons while user hasn't manually overridden them
  useEffect(() => {
    if (seasonsManuallyEditedRef.current) return;
    setSeasons(
      inferDefaultSeasons({
        brand,
        name,
        category,
        sub_category: subCategory,
        fit,
        tempRange,
        tags: tagsText
          .split(/[,，、/#]+/)
          .map((t) => t.trim())
          .filter(Boolean),
      })
    );
  }, [brand, name, category, subCategory, fit, tempRange, tagsText]);

  const runVisionAutoFill = useCallback(
    async (imageSource, { manualTrigger = false } = {}) => {
      if (!imageSource) return;
      if (!geminiApiKey?.trim()) {
        if (manualTrigger) {
          onNotify('請先於右側「AI 造型師 → API 設定」填寫 Gemini API Key', 'error');
        }
        return;
      }
      setVisionLoading(true);
      setImageError('');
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
        setImageNote('✨ Gemini Vision 已自動辨識並填滿單品資料與領口座標！');
        onNotify('✨ Gemini Vision 已自動看圖填表並標記領口座標！');
      } catch (err) {
        const errMsg = err?.message || '請檢查 Gemini API Key 或網絡連線';
        if (manualTrigger) {
          setImageError(`AI 辨識填表失敗：${errMsg}`);
          onNotify(`⚠️ AI 辨識填表失敗：${errMsg}`, 'error');
        } else {
          setImageNote(`已保留完整原圖（AI 辨識略過：${errMsg}）`);
        }
      } finally {
        setVisionLoading(false);
      }
    },
    [geminiApiKey, geminiModel, onNotify, productUrl]
  );

  // Unified upload/paste flow: always keeps full intact `originalImage` first (no forced auto-cutout)
  const handleProcessBlobOrFile = useCallback(
    async (fileOrBlob) => {
      if (!fileOrBlob || processingLockRef.current) return;
      processingLockRef.current = true;
      rawImageSourceRef.current = fileOrBlob;

      setImageProcessing(true);
      setImageError('');
      setImageNote('');
      setBgProgressText('正在載入完整原圖...');

      try {
        const { dataUrl } = await processMainGarmentImage(fileOrBlob, {
          removeBackground: false,
          autoTrim: false,
          maxSize: 960,
        });

        setOriginalImage(dataUrl);
        setMainImage(dataUrl);
        setImageNote('🖼️ 已載入完整原圖；如需透明底可點擊下方「✂️ 去背」或「📐 剪裁 / 放大」');

        // Upload intact original to Supabase Storage in background if connected
        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(dataUrl, 'orig-new-item', profileId).then((res) => {
            if (res.uploaded && res.url) {
              setOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
              setMainImage((prev) => (prev === dataUrl ? res.url : prev));
            }
          });
        }

        // Automatically run Gemini Vision photo-to-form recognition if API Key is configured
        if (geminiApiKey?.trim()) {
          runVisionAutoFill(dataUrl, { manualTrigger: false });
        }
      } catch (err) {
        const errMsg = err?.message || '未知錯誤，請檢查圖片格式';
        setImageError(`載入圖片失敗：${errMsg}`);
        setImageNote('');
        onNotify(`⚠️ 載入圖片失敗：${errMsg}`, 'error');
      } finally {
        processingLockRef.current = false;
        setImageProcessing(false);
        setBgProgressText('');
      }
    },
    [geminiApiKey, onNotify, profileId, runVisionAutoFill]
  );

  // On-demand manual background removal button: "✂️ 去背"
  // Always operates on `originalImage` (or latest cropped original) to avoid cumulative over-cutting
  const handleManualRemoveBg = useCallback(async () => {
    const source = rawImageSourceRef.current || originalImage || mainImage;
    if (!source || processingLockRef.current) return;
    processingLockRef.current = true;
    setImageProcessing(true);
    setImageError('');
    setBgProgressText('去背中... 準備圖片與 AI 去背引擎');

    try {
      const { dataUrl, trimmed } = await removeBackgroundWithImgly(source, {
        autoTrim: true,
        onProgress: (msg) => setBgProgressText(msg),
      });
      setMainImage(dataUrl);
      setImageNote(
        trimmed
          ? '✅ 去背成功，已輸出透明底 PNG（若細節被切走可點「🖼️ 還原原圖」）'
          : '✅ 去背成功，已輸出透明底 PNG'
      );
      onNotify('✂️ 去背完成，已轉換為透明底 PNG！');

      if (isSupabaseConfigured) {
        uploadDataUrlToSupabaseStorage(dataUrl, 'cutout-new-item', profileId).then((res) => {
          if (res.uploaded && res.url) {
            setMainImage((prev) => (prev === dataUrl ? res.url : prev));
          }
        });
      }
    } catch (err) {
      const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗，請稍後再試';
      setImageError(`去背失敗：${errMsg}`);
      onNotify(`⚠️ 去背失敗：${errMsg}`, 'error');
    } finally {
      processingLockRef.current = false;
      setImageProcessing(false);
      setBgProgressText('');
    }
  }, [mainImage, onNotify, originalImage, profileId]);

  // One-click restore button: "🖼️ 還原原圖"
  const handleRestoreOriginal = useCallback(() => {
    if (!originalImage || processingLockRef.current) return;
    setMainImage(originalImage);
    setImageError('');
    setImageNote('🖼️ 已還原為未去背的完整原圖');
    onNotify('🖼️ 已還原為未去背的完整原圖！');
  }, [onNotify, originalImage]);

  // Apply crop from ImageCropModal (always updates `originalImage` to the latest cropped original)
  const handleApplyCrop = useCallback(
    async ({ mode, dataUrl: croppedDataUrl, blob: croppedBlob, trimmed }) => {
      setShowCropModal(false);
      rawImageSourceRef.current = croppedBlob;
      setOriginalImage(croppedDataUrl);
      setMainImage(croppedDataUrl);
      setImageError('');

      if (mode === 'cropOnly') {
        setImageNote(
          trimmed
            ? '📐 已套用剪裁並更新為最新原圖（已自動裁切多餘白邊）'
            : '📐 已套用剪裁並更新為最新原圖'
        );
        onNotify('📐 已套用剪裁並更新為主圖！');

        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(croppedDataUrl, 'orig-cropped-new', profileId).then(
            (res) => {
              if (res.uploaded && res.url) {
                setOriginalImage((prev) => (prev === croppedDataUrl ? res.url : prev));
                setMainImage((prev) => (prev === croppedDataUrl ? res.url : prev));
              }
            }
          );
        }
        return;
      }

      // mode === 'cropAndRemoveBg' -> keep cropped image as `originalImage`, then remove background
      if (processingLockRef.current) return;
      processingLockRef.current = true;
      setImageProcessing(true);
      setBgProgressText('去背中... 對剪裁後的圖片執行 AI 透明去背');

      if (isSupabaseConfigured) {
        uploadDataUrlToSupabaseStorage(croppedDataUrl, 'orig-cropped-new', profileId).then(
          (res) => {
            if (res.uploaded && res.url) {
              setOriginalImage((prev) => (prev === croppedDataUrl ? res.url : prev));
            }
          }
        );
      }

      try {
        const bgRes = await removeBackgroundWithImgly(croppedBlob, {
          autoTrim: true,
          onProgress: (msg) => setBgProgressText(msg),
        });
        setMainImage(bgRes.dataUrl);
        setImageNote('✅ 已完成剪裁與 AI 去背（透明底 PNG，可隨時按「🖼️ 還原原圖」）');
        onNotify('✂️ 已完成剪裁並去背為透明底 PNG！');

        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(bgRes.dataUrl, 'cutout-cropped-new', profileId).then(
            (res) => {
              if (res.uploaded && res.url) {
                setMainImage((prev) => (prev === bgRes.dataUrl ? res.url : prev));
              }
            }
          );
        }
      } catch (err) {
        const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗';
        setImageError(`已套用剪裁，但去背失敗：${errMsg}`);
        onNotify(`⚠️ 剪裁已套用，但去背失敗：${errMsg}`, 'error');
      } finally {
        processingLockRef.current = false;
        setImageProcessing(false);
        setBgProgressText('');
      }
    },
    [onNotify, profileId]
  );

  // Unified paste event handler (wired to BOTH dialog onPaste and window paste with deduplication)
  const handlePasteEvent = useCallback(
    (e) => {
      if (showCropModal) return;
      const nativeEvt = e?.nativeEvent || e;
      if (nativeEvt && handledPasteRef.current.has(nativeEvt)) return;

      const blob = extractImageBlobFromClipboard(e);
      if (!blob) return;

      if (nativeEvt) handledPasteRef.current.add(nativeEvt);
      e.preventDefault();
      handleProcessBlobOrFile(blob);
    },
    [handleProcessBlobOrFile, showCropModal]
  );

  // Support Ctrl + V / Cmd + V screenshot paste anywhere while AddItemModal is open
  useEffect(() => {
    window.addEventListener('paste', handlePasteEvent);
    return () => window.removeEventListener('paste', handlePasteEvent);
  }, [handlePasteEvent]);

  const handleParseText = () => {
    const res = parseQuickImportText(quickText);
    if (!res.ok) {
      setParseMsg({ type: 'error', text: res.error });
      return;
    }
    const d = res.data;
    if (d.brand) setBrand(d.brand);
    if (d.name) setName(d.name);
    if (d.category) {
      setCategory(d.category);
      if (d.sub_category && isValidSubCategory(d.category, d.sub_category)) {
        setSubCategory(d.sub_category);
      } else {
        setSubCategory(inferSubCategoryForMain(d.category, d));
      }
    }
    if (d.color) setColor(d.color);
    if (d.tempRange) setTempRange(d.tempRange);
    if (d.fit) setFit(d.fit);
    if (d.tags.length > 0) setTagsText(d.tags.join(', '));
    if (d.productUrl) setProductUrl(d.productUrl);

    setParseMsg({
      type: 'success',
      text: `已成功解析並自動填入 ${res.matchedFields} 個欄位！`,
    });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessBlobOrFile(file);
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('請輸入單品名稱', 'error');
      return;
    }

    const tags = tagsText
      .split(/[,，、/#]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const resolvedSub = isValidSubCategory(category, subCategory)
      ? subCategory
      : inferSubCategoryForMain(category, { brand, name, fit, tags });

    const newItem = {
      id: `item-${Date.now()}`,
      brand: brand.trim(),
      name: name.trim(),
      category,
      sub_category: resolvedSub,
      color: color.trim() || '未指定',
      tempRange: tempRange.trim() || '全年',
      fit: fit.trim() || '標準',
      tags: tags.length > 0 ? tags : ['韓系日常'],
      seasons:
        seasons.length > 0
          ? seasons
          : inferDefaultSeasons({
              brand,
              name,
              category,
              sub_category: resolvedSub,
              fit,
              tempRange,
              tags,
            }),
      ...(wardrobeBin ? { wardrobeBin } : {}),
      productUrl: productUrl.trim(),
      mainImage,
      ...(originalImage || mainImage ? { originalImage: originalImage || mainImage } : {}),
      inspoImages: [],
      createdAt: Date.now(),
      ...(collarAnchor ? { collarAnchor } : {}),
      ...(shoulderWidthRatio ? { shoulderWidthRatio } : {}),
    };

    onAddItem(newItem);
    onClose();
  };

  const effectiveWardrobeBin =
    wardrobeBin ||
    inferDefaultWardrobeBin({
      brand,
      name,
      category,
      sub_category: subCategory,
      fit,
      tempRange,
      tags: tagsText
        .split(/[,，、/#]+/)
        .map((t) => t.trim())
        .filter(Boolean),
    });

  const previewItem = {
    id: 'preview',
    brand,
    name: name || '新單品',
    category,
    sub_category: subCategory,
    color: color || '米白',
    tags: [],
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="新增衣櫃單品"
        onClick={(e) => e.stopPropagation()}
        onPaste={handlePasteEvent}
        className="w-full max-w-2xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[92vh] flex flex-col animate-editorial-in"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between shrink-0">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              單品入庫 // 支援 CTRL + V 貼圖及 AI 自動填表
            </p>
            <h3 className="text-base font-bold text-[#18181B]">新增衣櫃單品</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5">
          {/* AI Quick Text Import Box */}
          <div className="bg-white border border-[#9A5B32]/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#9A5B32]" />
                <span className="text-xs font-bold text-[#18181B]">
                  AI 快速匯入文字框（或直接按 Ctrl + V 貼圖由 Gemini Vision 自動填表）
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQuickText(SAMPLE_PASTE)}
                className="text-[10.5px] font-mono text-[#9A5B32] hover:underline"
              >
                填入範例格式
              </button>
            </div>
            <textarea
              rows={2}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="品牌：Musinsa Standard | 名稱：深炭灰羊毛大衣 | 主分類：外套 | 細分類：大衣／風衣 | 顏色：深炭灰 | 適溫：5-14°C | 版型：寬鬆剪裁 | 標籤：韓系極簡, 冬季, 顯瘦 | 連結：https://www.musinsa.com/"
              className="w-full p-2 text-xs bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono leading-relaxed"
            />
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[11px]">
                {parseMsg && (
                  <span
                    className={`inline-flex items-center gap-1 ${
                      parseMsg.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {parseMsg.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {parseMsg.text}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleParseText}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#9A5B32] hover:bg-[#18181B] text-white text-xs font-semibold transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>一鍵解析填入</span>
              </button>
            </div>
          </div>

          {/* Image Upload + Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* Left: Main Image Uploader + Ctrl+V + Browser AI BG Removal + Gemini Vision Auto-Fill */}
            <div className="sm:col-span-5 flex flex-col gap-2.5">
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
                      alt="主圖預覽"
                      className="max-w-full max-h-full object-contain drop-shadow-sm"
                    />
                    {!imageProcessing && (
                      <button
                        type="button"
                        onClick={() => {
                          rawImageSourceRef.current = null;
                          setMainImage('');
                          setOriginalImage('');
                          setCollarAnchor(null);
                          setShoulderWidthRatio(null);
                          setImageNote('');
                          setImageError('');
                        }}
                        title="移除圖片，改用極簡插畫"
                        className="absolute top-2 right-2 p-1 bg-white/95 border border-[#E2DFD7] text-[#52525B] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!imageProcessing && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-white/90 border border-[#E2DFD7] text-[9px] font-mono text-[#52525B]">
                        {originalImage && mainImage !== originalImage ? '透明底 PNG' : '完整原圖'}
                      </span>
                    )}
                    {collarAnchor && !imageProcessing && (
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/90 border border-[#9A5B32]/40 text-[9.5px] font-mono text-[#9A5B32]">
                        <Crosshair className="w-3 h-3" />
                        已認領口座標
                      </span>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-center">
                    <GarmentIllustration item={previewItem} className="w-3/4 h-3/4 opacity-90" />
                    <span className="font-mono text-[9.5px] text-[#9A5B32] mt-1 inline-flex items-center gap-1">
                      <ClipboardPaste className="w-3 h-3" />
                      支援直接按 Ctrl + V 貼圖（保留完整原圖）
                    </span>
                  </div>
                )}

                {/* Prominent "去背中..." Overlay */}
                {imageProcessing && (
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

                {visionLoading && !imageProcessing && (
                  <div className="absolute inset-0 z-20 bg-[#18181B]/70 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-white p-3 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#D8B296]" />
                    <span className="text-[11px] font-semibold">
                      Gemini Vision 辨識衣物與領口座標中...
                    </span>
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
              />

              {/* Unified Studio Image Controls (Identical across Add & Edit Modals) */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={imageProcessing || visionLoading}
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
                        disabled={imageProcessing || visionLoading}
                        title="由 Gemini Vision 看圖自動辨識並填入單品資料"
                        className="py-1.5 px-2 bg-[#F4EAE2] hover:bg-[#9A5B32] disabled:opacity-50 text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        ✨ AI 辨識填表
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowCropModal(true)}
                        disabled={imageProcessing || visionLoading}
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
                        disabled={imageProcessing || visionLoading}
                        title="基於完整原圖以瀏覽器 AI 去背並輸出透明底 PNG"
                        className="py-1.5 px-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        ✂️ 去背
                      </button>

                      <button
                        type="button"
                        onClick={handleRestoreOriginal}
                        disabled={
                          imageProcessing ||
                          visionLoading ||
                          !originalImage ||
                          mainImage === originalImage
                        }
                        title={
                          !originalImage || mainImage === originalImage
                            ? '目前顯示的已是未去背原圖'
                            : '一鍵恢復為未去背的完整原圖'
                        }
                        className="py-1.5 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-40 text-[#18181B] border border-[#D8D4CB] hover:border-[#18181B] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        🖼️ 還原原圖
                      </button>
                    </div>
                  </>
                )}
              </div>

              {imageError && (
                <div
                  role="alert"
                  className="flex items-start gap-1.5 px-2.5 py-2 bg-red-50 border border-red-200 text-[10.5px] text-red-700 leading-snug"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{imageError}</span>
                </div>
              )}

              {imageNote && (
                <p className="text-[10.5px] text-[#9A5B32] leading-snug">{imageNote}</p>
              )}
            </div>

            {/* Right: Metadata Fields */}
            <div className="sm:col-span-7 space-y-3">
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
                  單品名稱 *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例：黑色 Oversize 西裝褸"
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              {/* Linked 2-Tier Category Dropdowns */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    主分類 *
                  </label>
                  <select
                    aria-label="主分類"
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  >
                    {ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    細分類 *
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
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">顏色</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="例：深炭灰、復古啡"
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">適溫範圍</label>
                  <input
                    type="text"
                    value={tempRange}
                    onChange={(e) => setTempRange(e.target.value)}
                    placeholder="例：10-18°C 或 全年"
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">版型剪裁</label>
                <input
                  type="text"
                  value={fit}
                  onChange={(e) => setFit(e.target.value)}
                  placeholder="例：XL 寬鬆、闊腳打褶"
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  風格標籤（逗號分隔）
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="例：Smart Casual, City Boy, 顯瘦"
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-semibold text-[#18181B]">
                    換季衣櫃歸屬
                  </label>
                  <span className="font-mono text-[9.5px] text-[#9A5B32]">
                    {wardrobeBin ? '已手動指定' : '自動預設'}
                  </span>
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
                          seasonsManuallyEditedRef.current = true;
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
                        onClick={() => {
                          seasonsManuallyEditedRef.current = true;
                          setSeasons((prev) => toggleSeasonSelection(prev, opt.id));
                        }}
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
                  商品購買連結（選填）
                </label>
                <input
                  type="url"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  placeholder="https://www.musinsa.com/..."
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Submit Footer */}
          <div className="pt-3 border-t border-[#E2DFD7] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:border-[#18181B]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={imageProcessing}
              className="px-5 py-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold tracking-wide transition-colors"
            >
              {imageProcessing ? '去背中，請稍候...' : '確認加入衣櫃'}
            </button>
          </div>
        </form>
      </div>

      {/* Interactive Crop & Zoom Modal (based on originalImage to avoid cumulative over-cutting) */}
      {showCropModal && (originalImage || mainImage) && (
        <ImageCropModal
          imageSource={originalImage || mainImage}
          itemName={name || '新增單品'}
          onCancel={() => setShowCropModal(false)}
          onApplyCrop={handleApplyCrop}
        />
      )}
    </div>
  );
}
