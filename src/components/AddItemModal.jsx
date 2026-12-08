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
} from 'lucide-react';
import { ITEM_CATEGORIES } from '../data/defaultWardrobe';
import { parseQuickImportText } from '../utils/textParser';
import {
  processMainGarmentImage,
  extractImageBlobFromClipboard,
} from '../utils/imageProcessing';
import {
  isSupabaseConfigured,
  uploadDataUrlToSupabaseStorage,
} from '../utils/supabaseClient';
import { MAIN_PROFILE_ID } from '../utils/profiles';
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
  const [productUrl, setProductUrl] = useState('');

  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [mainImage, setMainImage] = useState('');
  const [collarAnchor, setCollarAnchor] = useState(null);
  const [shoulderWidthRatio, setShoulderWidthRatio] = useState(null);

  const [imageProcessing, setImageProcessing] = useState(false);
  const [visionLoading, setVisionLoading] = useState(false);
  const [imageNote, setImageNote] = useState('');

  const fileInputRef = useRef(null);
  const autoRemoveBgRef = useRef(autoRemoveBg);

  useEffect(() => {
    autoRemoveBgRef.current = autoRemoveBg;
  }, [autoRemoveBg]);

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

  const handleProcessBlobOrFile = useCallback(
    async (fileOrBlob) => {
      if (!fileOrBlob) return;
      setImageProcessing(true);
      setImageNote('');
      try {
        const { dataUrl, bgRemoved, trimmed } = await processMainGarmentImage(fileOrBlob, {
          removeBackground: autoRemoveBgRef.current,
          autoTrim: true,
        });
        setMainImage(dataUrl);
        if (autoRemoveBgRef.current) {
          setImageNote(
            bgRemoved
              ? trimmed
                ? '已完成智能去背＋Auto-Trim 裁切白邊'
                : '已完成智能純色去背並壓縮儲存'
              : trimmed
              ? '已完成 Auto-Trim 裁切多餘白邊並壓縮'
              : '背景較複雜，已自動降級保留清晰原圖並壓縮'
          );
        } else {
          setImageNote(trimmed ? '已保留原圖並完成 Auto-Trim 裁切白邊' : '已保留原圖並壓縮');
        }

        // Automatically run Gemini Vision photo-to-form recognition if API Key is configured
        if (geminiApiKey?.trim()) {
          runVisionAutoFill(dataUrl);
        }

        // If Supabase is connected, upload cutout image in background to Storage bucket `wardrobe-images/${profileId}/`
        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(dataUrl, 'new-item', profileId).then((res) => {
            if (res.uploaded && res.url) {
              setMainImage(res.url);
            }
          });
        }
      } catch {
        setImageNote('圖片處理失敗，請重試其他格式圖片');
      } finally {
        setImageProcessing(false);
      }
    },
    [geminiApiKey, profileId, runVisionAutoFill]
  );

  // Support Ctrl + V screenshot paste directly inside AddItemModal!
  useEffect(() => {
    const handlePaste = (e) => {
      const blob = extractImageBlobFromClipboard(e);
      if (!blob) return;
      e.preventDefault();
      handleProcessBlobOrFile(blob);
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleProcessBlobOrFile]);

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
            {/* Left: Main Image Uploader + Ctrl+V + Gemini Vision Auto-Fill */}
            <div className="sm:col-span-5 flex flex-col gap-2.5">
              <div className="aspect-square bg-white border border-[#E2DFD7] relative flex items-center justify-center p-4 overflow-hidden">
                {imageProcessing ? (
                  <div className="flex flex-col items-center gap-2 text-xs text-[#71717A]">
                    <Loader2 className="w-6 h-6 animate-spin text-[#9A5B32]" />
                    <span>正在去背、Auto-Trim 裁邊...</span>
                  </div>
                ) : mainImage ? (
                  <>
                    <img
                      src={mainImage}
                      alt="主圖預覽"
                      className="max-w-full max-h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setMainImage('');
                        setCollarAnchor(null);
                        setShoulderWidthRatio(null);
                        setImageNote('');
                      }}
                      title="移除圖片，改用極簡插畫"
                      className="absolute top-2 right-2 p-1 bg-white/90 border border-[#E2DFD7] text-[#52525B] hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {collarAnchor && (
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
                      支援直接按 Ctrl + V 貼上截圖
                    </span>
                  </div>
                )}

                {visionLoading && (
                  <div className="absolute inset-0 bg-[#18181B]/70 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-white p-3 text-center">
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

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={imageProcessing || visionLoading}
                  className="flex-1 py-2 px-3 bg-white border border-[#18181B] hover:bg-[#18181B] hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{mainImage ? '更換主圖' : '上傳 / Ctrl+V'}</span>
                </button>

                {mainImage && (
                  <button
                    type="button"
                    onClick={() => runVisionAutoFill(mainImage)}
                    disabled={visionLoading}
                    title="由 Gemini Vision 再次看圖辨識並自動填入表單"
                    className="py-2 px-2.5 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    ✨ AI 填表
                  </button>
                )}
              </div>

              {/* Auto Remove Background + Auto-Trim Switch */}
              <label className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white border border-[#E2DFD7] cursor-pointer">
                <div>
                  <p className="text-[11px] font-semibold text-[#18181B]">自動去背 ＋ Auto-Trim 裁邊</p>
                  <p className="text-[10px] text-[#71717A]">
                    自動切除透明／白邊；有 API Key 自動看圖填表
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoRemoveBg}
                  onChange={(e) => setAutoRemoveBg(e.target.checked)}
                  className="accent-[#9A5B32] w-4 h-4 cursor-pointer"
                />
              </label>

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
              className="px-5 py-2 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold tracking-wide transition-colors"
            >
              確認加入衣櫃
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
