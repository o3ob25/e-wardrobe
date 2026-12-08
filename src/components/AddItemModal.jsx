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
  inferDefaultSeasons,
  toggleSeasonSelection,
} from '../utils/seasons';
import { recognizeGarmentMetadataWithGemini } from '../utils/stylistEngine';
import GarmentIllustration from './GarmentIllustration';

const SAMPLE_PASTE =
  '名稱：Musinsa Standard 深炭灰羊毛大衣 | 分類：外套 | 顏色：深炭灰 | 適溫：5-14°C | 版型：Oversize | 標籤：韓系極簡, 冬季, 顯瘦 | 連結：https://www.musinsa.com/';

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

  const [name, setName] = useState('');
  const [category, setCategory] = useState('上衣');
  const [color, setColor] = useState('');
  const [tempRange, setTempRange] = useState('15-24°C');
  const [fit, setFit] = useState('Oversize');
  const [tagsText, setTagsText] = useState('');
  const [seasons, setSeasons] = useState(['summer', 'spring_autumn']);
  const [productUrl, setProductUrl] = useState('');
  const seasonsManuallyEditedRef = useRef(false);

  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [mainImage, setMainImage] = useState('');
  const [collarAnchor, setCollarAnchor] = useState(null);
  const [shoulderWidthRatio, setShoulderWidthRatio] = useState(null);

  const [imageProcessing, setImageProcessing] = useState(false);
  const [bgProgressText, setBgProgressText] = useState('');
  const [visionLoading, setVisionLoading] = useState(false);
  const [imageNote, setImageNote] = useState('');
  const [imageError, setImageError] = useState('');

  const fileInputRef = useRef(null);
  const autoRemoveBgRef = useRef(autoRemoveBg);
  const rawImageSourceRef = useRef(null);
  const handledPasteRef = useRef(new WeakSet());
  const processingLockRef = useRef(false);

  useEffect(() => {
    autoRemoveBgRef.current = autoRemoveBg;
  }, [autoRemoveBg]);

  // Auto-suggest appropriate default seasons while user hasn't manually overridden them
  useEffect(() => {
    if (seasonsManuallyEditedRef.current) return;
    setSeasons(
      inferDefaultSeasons({
        name,
        category,
        fit,
        tempRange,
        tags: tagsText
          .split(/[,，、/#]+/)
          .map((t) => t.trim())
          .filter(Boolean),
      })
    );
  }, [name, category, fit, tempRange, tagsText]);

  const runVisionAutoFill = useCallback(
    async (imageDataUrl) => {
      if (!geminiApiKey?.trim() || !imageDataUrl) return;
      setVisionLoading(true);
      try {
        const meta = await recognizeGarmentMetadataWithGemini({
          apiKey: geminiApiKey,
          model: geminiModel,
          imageDataUrl,
        });
        if (meta.name) setName(meta.name);
        if (meta.category) setCategory(meta.category);
        if (meta.color) setColor(meta.color);
        if (meta.tempRange) setTempRange(meta.tempRange);
        if (meta.fit) setFit(meta.fit);
        if (meta.tags?.length) setTagsText(meta.tags.join(', '));
        if (meta.collarAnchor) setCollarAnchor(meta.collarAnchor);
        if (meta.shoulderWidthRatio) setShoulderWidthRatio(meta.shoulderWidthRatio);
        setImageNote('✨ Gemini Vision 已自動辨識並填滿單品資料與領口座標！');
        onNotify('✨ Gemini Vision 已自動看圖填表並標記領口座標！');
      } catch (err) {
        setImageNote(`已去背裁邊（AI 看圖辨識略過：${err?.message || '請檢查 API Key'}）`);
      } finally {
        setVisionLoading(false);
      }
    },
    [geminiApiKey, geminiModel, onNotify]
  );

  const uploadCutoutToCloudIfConfigured = useCallback(
    (dataUrl) => {
      if (!isSupabaseConfigured || !dataUrl) return;
      uploadDataUrlToSupabaseStorage(dataUrl, 'new-item', profileId).then((res) => {
        if (res.uploaded && res.url) {
          setMainImage(res.url);
        }
      });
    },
    [profileId]
  );

  // Unified processing flow for BOTH Paste (onPaste / Ctrl+V) and File Upload
  const handleProcessBlobOrFile = useCallback(
    async (fileOrBlob, { forceRemoveBg } = {}) => {
      if (!fileOrBlob || processingLockRef.current) return;
      processingLockRef.current = true;
      rawImageSourceRef.current = fileOrBlob;

      const shouldRemoveBg =
        typeof forceRemoveBg === 'boolean' ? forceRemoveBg : autoRemoveBgRef.current;

      setImageProcessing(true);
      setImageError('');
      setImageNote('');
      setBgProgressText(shouldRemoveBg ? '去背中... 準備圖片與 AI 去背引擎' : '處理圖片中...');

      // Immediately show instant raw preview while background removal runs
      if (fileOrBlob instanceof Blob) {
        try {
          const previewUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(fileOrBlob);
          });
          if (typeof previewUrl === 'string') {
            setMainImage(previewUrl);
          }
        } catch {
          // ignore preview error; main pipeline will report any real decode error
        }
      }

      try {
        const { dataUrl, bgRemoved, bgError, trimmed } = await processMainGarmentImage(
          fileOrBlob,
          {
            removeBackground: shouldRemoveBg,
            autoTrim: true,
            onProgress: (msg) => setBgProgressText(msg),
          }
        );

        setMainImage(dataUrl);

        if (bgError) {
          const errMsg = `自動去背失敗：${bgError}`;
          setImageError(errMsg);
          setImageNote('已暫時保留原圖預覽，可點擊下方「✂️ 重新去背」手動重試');
          onNotify(`⚠️ ${errMsg}`, 'error');
        } else if (shouldRemoveBg && bgRemoved) {
          setImageNote(
            trimmed
              ? '✅ AI 已自動去背並轉成透明底 PNG（已裁切透明邊界）'
              : '✅ AI 已自動去背並轉成透明底 PNG'
          );
          onNotify('✂️ 已自動完成 AI 去背並轉成透明底 PNG！');
        } else {
          setImageNote(trimmed ? '已保留原圖並完成裁邊' : '已保留原圖');
        }

        // Automatically run Gemini Vision photo-to-form recognition if API Key is configured
        if (geminiApiKey?.trim()) {
          runVisionAutoFill(dataUrl);
        }

        // Upload resulting PNG to Supabase Storage inside this profile's folder if connected
        uploadCutoutToCloudIfConfigured(dataUrl);
      } catch (err) {
        const errMsg = err?.message || '未知錯誤，請檢查圖片格式或網路連線';
        setImageError(`圖片處理／去背失敗：${errMsg}`);
        setImageNote('');
        onNotify(`⚠️ 圖片去背失敗：${errMsg}`, 'error');
      } finally {
        processingLockRef.current = false;
        setImageProcessing(false);
        setBgProgressText('');
      }
    },
    [geminiApiKey, onNotify, runVisionAutoFill, uploadCutoutToCloudIfConfigured]
  );

  // Manual retry button: "✂️ 重新去背"
  const handleManualRemoveBg = useCallback(async () => {
    const source = rawImageSourceRef.current || mainImage;
    if (!source || processingLockRef.current) return;
    processingLockRef.current = true;
    setImageProcessing(true);
    setImageError('');
    setBgProgressText('去背中... 重新執行 AI 透明去背');

    try {
      const { dataUrl, trimmed } = await removeBackgroundWithImgly(source, {
        autoTrim: true,
        onProgress: (msg) => setBgProgressText(msg),
      });
      setMainImage(dataUrl);
      setImageNote(
        trimmed
          ? '✅ 手動重新去背成功，已輸出透明底 PNG 並裁切白邊'
          : '✅ 手動重新去背成功，已輸出透明底 PNG'
      );
      onNotify('✂️ 重新去背成功，已轉換為透明底 PNG！');
      uploadCutoutToCloudIfConfigured(dataUrl);
    } catch (err) {
      const errMsg = err?.message || '瀏覽器端去背執行失敗，請稍後再試';
      setImageError(`重新去背失敗：${errMsg}`);
      onNotify(`⚠️ 重新去背失敗：${errMsg}`, 'error');
    } finally {
      processingLockRef.current = false;
      setImageProcessing(false);
      setBgProgressText('');
    }
  }, [mainImage, onNotify, uploadCutoutToCloudIfConfigured]);

  // Unified paste event handler (wired to BOTH dialog onPaste and window paste with deduplication)
  const handlePasteEvent = useCallback(
    (e) => {
      const nativeEvt = e?.nativeEvent || e;
      if (nativeEvt && handledPasteRef.current.has(nativeEvt)) return;

      const blob = extractImageBlobFromClipboard(e);
      if (!blob) return;

      if (nativeEvt) handledPasteRef.current.add(nativeEvt);
      e.preventDefault();
      handleProcessBlobOrFile(blob);
    },
    [handleProcessBlobOrFile]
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
    if (d.name) setName(d.name);
    if (d.category) setCategory(d.category);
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

    const newItem = {
      id: `item-${Date.now()}`,
      name: name.trim(),
      category,
      color: color.trim() || '未指定',
      tempRange: tempRange.trim() || '全年',
      fit: fit.trim() || '標準',
      tags: tags.length > 0 ? tags : ['韓系日常'],
      seasons: seasons.length > 0 ? seasons : inferDefaultSeasons({ name, category, fit, tempRange, tags }),
      productUrl: productUrl.trim(),
      mainImage,
      inspoImages: [],
      createdAt: Date.now(),
      ...(collarAnchor ? { collarAnchor } : {}),
      ...(shoulderWidthRatio ? { shoulderWidthRatio } : {}),
    };

    onAddItem(newItem);
    onClose();
  };

  const previewItem = {
    id: 'preview',
    name: name || '新單品',
    category,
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
            <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#9A5B32] uppercase">
              ADD TO ARCHIVE // CTRL+V IMAGE AUTO-FILL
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
              placeholder="名稱：xxx | 分類：外套 | 顏色：復古啡 | 適溫：10-18°C | 版型：Oversize | 標籤：韓系復古, 皮革 | 連結：https://..."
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
                      支援直接按 Ctrl + V 貼圖自動去背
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
                      ✂️ 去背中...
                    </span>
                    <span className="text-[10.5px] text-[#E4E4E7] leading-snug max-w-[90%]">
                      {bgProgressText || '正在轉換透明底 PNG，首次載入模型需數秒...'}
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

              {/* Primary Upload + Manual Retry Background Removal Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={imageProcessing || visionLoading}
                  className="flex-1 py-2 px-2.5 bg-white border border-[#18181B] hover:bg-[#18181B] hover:text-white disabled:opacity-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>{mainImage ? '更換主圖' : '上傳 / Ctrl+V'}</span>
                </button>

                {mainImage && (
                  <button
                    type="button"
                    onClick={handleManualRemoveBg}
                    disabled={imageProcessing || visionLoading}
                    title="強制使用瀏覽器 AI 引擎重新去背並轉成透明底 PNG"
                    className="py-2 px-2.5 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <span>✂️ 重新去背</span>
                  </button>
                )}

                {mainImage && (
                  <button
                    type="button"
                    onClick={() => runVisionAutoFill(mainImage)}
                    disabled={imageProcessing || visionLoading}
                    title="由 Gemini Vision 再次看圖辨識並自動填入表單"
                    className="py-2 px-2 bg-[#F4EAE2] hover:bg-[#9A5B32] disabled:opacity-50 text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    ✨ AI 填表
                  </button>
                )}
              </div>

              {/* Auto Remove Background + Auto-Trim Switch */}
              <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white border border-[#E2DFD7] cursor-pointer">
                <div>
                  <p className="text-[11px] font-semibold text-[#18181B]">
                    AI 自動去背（透明底 PNG）＋ 裁邊
                  </p>
                  <p className="text-[10px] text-[#71717A]">
                    免 API Key，貼上截圖或上傳檔案均會自動去背
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoRemoveBg}
                  onChange={(e) => setAutoRemoveBg(e.target.checked)}
                  className="accent-[#9A5B32] w-4 h-4 cursor-pointer"
                />
              </label>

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
                  單品名稱 *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例：Musinsa Standard 黑色 Oversize 西裝褸"
                  className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">分類</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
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
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">顏色</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="例：深炭灰、復古啡"
                    className="w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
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
                  商品購買連結 (Product Link，選填)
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
    </div>
  );
}
