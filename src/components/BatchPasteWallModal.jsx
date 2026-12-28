import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  X,
  Upload,
  Loader2,
  CheckCircle2,
  ClipboardPaste,
  Crosshair,
  Sparkles,
  ArrowUpDown,
  GripVertical,
} from 'lucide-react';
import { CATEGORIES } from '../data/defaultWardrobe';
import { getSubCategoriesForMain } from '../utils/taxonomy';
import { WARDROBE_SORT_OPTIONS, sortWardrobeItems } from '../utils/wardrobeSort';
import GarmentIllustration from './GarmentIllustration';
import {
  processMainGarmentImage,
  extractImageBlobFromClipboard,
} from '../utils/imageProcessing';
import {
  isSupabaseConfigured,
  uploadDataUrlToSupabaseStorage,
} from '../utils/supabaseClient';
import { MAIN_PROFILE_ID } from '../utils/profiles';
import { analyzeGarmentAnchorsWithGemini } from '../utils/stylistEngine';

export default function BatchPasteWallModal({
  profileId = MAIN_PROFILE_ID,
  items,
  sortBy = 'custom',
  onChangeSortBy,
  onReorderItems,
  geminiApiKey,
  geminiModel,
  geminiLiteModel = '',
  geminiThinkingLevel = 'default',
  onPatchItem,
  onClose,
  onNotify,
}) {
  const [activeCategory, setActiveCategory] = useState('全部');
  const [activeSubCategory, setActiveSubCategory] = useState('全部');
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [hoveredId, setHoveredId] = useState(null);
  const [pinnedId, setPinnedId] = useState(items[0]?.id || null);
  const [dragOverId, setDragOverId] = useState(null);
  const [draggingCardId, setDraggingCardId] = useState(null);
  const [cardStatus, setCardStatus] = useState({});

  const targetIdRef = useRef(items[0]?.id || null);
  const draggingCardIdRef = useRef(null);
  const autoRemoveBgRef = useRef(autoRemoveBg);
  const itemsRef = useRef(items);
  const fileInputRef = useRef(null);
  const uploadTargetIdRef = useRef(null);
  const handledPasteRef = useRef(new WeakSet());

  const canDragReorder = sortBy === 'custom';
  const effectiveTargetId = hoveredId || pinnedId;

  useEffect(() => {
    targetIdRef.current = effectiveTargetId;
  }, [effectiveTargetId]);

  useEffect(() => {
    autoRemoveBgRef.current = autoRemoveBg;
  }, [autoRemoveBg]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const applyImageToItem = useCallback(
    async (itemId, fileOrBlob) => {
      const targetItem = itemsRef.current.find((i) => i.id === itemId);
      if (!targetItem || !fileOrBlob) return;

      setCardStatus((prev) => ({
        ...prev,
        [itemId]: {
          loading: true,
          stage: autoRemoveBgRef.current ? '✂️ 去背中...' : '處理圖片中...',
          done: false,
          error: false,
        },
      }));

      try {
        const processed = await processMainGarmentImage(fileOrBlob, {
          removeBackground: autoRemoveBgRef.current,
          autoTrim: true,
          onProgress: (msg) => {
            setCardStatus((prev) => ({
              ...prev,
              [itemId]: { loading: true, stage: msg, done: false, error: false },
            }));
          },
        });

        // Instant local preview first
        let finalImageUrl = processed.dataUrl;
        onPatchItem(itemId, { mainImage: finalImageUrl });

        if (processed.bgError) {
          onNotify(`⚠️ 「${targetItem.name}」自動去背失敗：${processed.bgError}`, 'error');
        }

        // Upload cutout to Supabase Storage `wardrobe-images/${profileId}/` if connected
        if (isSupabaseConfigured) {
          setCardStatus((prev) => ({
            ...prev,
            [itemId]: { loading: true, stage: '上傳雲端圖片中...', done: false, error: false },
          }));
          const uploaded = await uploadDataUrlToSupabaseStorage(
            processed.dataUrl,
            `main-${itemId}`,
            profileId
          );
          if (uploaded.uploaded && uploaded.url) {
            finalImageUrl = uploaded.url;
            onPatchItem(itemId, { mainImage: finalImageUrl });
          }
        }

        if (geminiApiKey?.trim()) {
          setCardStatus((prev) => ({
            ...prev,
            [itemId]: { loading: true, stage: 'Vision 認領口中...', done: false, error: false },
          }));
          try {
            const anchors = await analyzeGarmentAnchorsWithGemini({
              apiKey: geminiApiKey,
              model: geminiModel,
              liteModel: geminiLiteModel,
              thinkingLevel: geminiThinkingLevel,
              imageDataUrl: processed.dataUrl,
              category: targetItem.category,
            });
            if (anchors) {
              onPatchItem(itemId, {
                mainImage: finalImageUrl,
                collarAnchor: anchors.collarAnchor,
                shoulderWidthRatio: anchors.shoulderWidthRatio,
              });
              setCardStatus((prev) => ({
                ...prev,
                [itemId]: {
                  loading: false,
                  stage: processed.bgError
                    ? '⚠️ 去背失敗(留原圖)'
                    : isSupabaseConfigured
                    ? '☁️ 已去背存雲端＋認領口'
                    : '✅ 已去背 PNG＋認領口',
                  done: !processed.bgError,
                  error: Boolean(processed.bgError),
                  hasAnchor: true,
                },
              }));
              if (!processed.bgError) {
                onNotify(`⚡ 已去背更新「${targetItem.name}」並完成領口座標辨識！`);
              }
              return;
            }
          } catch (visionErr) {
            console.warn('[BatchPaste] Vision anchor skipped:', visionErr?.message);
          }
        }

        setCardStatus((prev) => ({
          ...prev,
          [itemId]: {
            loading: false,
            stage: processed.bgError
              ? '⚠️ 去背失敗(留原圖)'
              : isSupabaseConfigured
              ? '☁️ 已去背 PNG 存雲端'
              : processed.bgRemoved
              ? '✅ 已去背透明 PNG'
              : '已換圖',
            done: !processed.bgError,
            error: Boolean(processed.bgError),
            hasAnchor: Boolean(targetItem.collarAnchor),
          },
        }));
        if (!processed.bgError) {
          onNotify(
            isSupabaseConfigured
              ? `☁️ 已完成透明去背並上傳「${targetItem.name}」至 Supabase Storage！`
              : processed.bgRemoved
              ? `✂️ 已完成 AI 透明去背「${targetItem.name}」（PNG）！`
              : `⚡ 已秒速替換「${targetItem.name}」主圖！`
          );
        }
      } catch (err) {
        const errMsg = err?.message || '請重試';
        setCardStatus((prev) => ({
          ...prev,
          [itemId]: { loading: false, stage: '⚠️ 處理失敗', done: false, error: true },
        }));
        onNotify(`⚠️ 「${targetItem.name}」圖片去背失敗：${errMsg}`, 'error');
      }
    },
    [geminiApiKey, geminiModel, onPatchItem, onNotify, profileId]
  );

  const handlePasteEvent = useCallback(
    (e) => {
      const nativeEvt = e?.nativeEvent || e;
      if (nativeEvt && handledPasteRef.current.has(nativeEvt)) return;
      const blob = extractImageBlobFromClipboard(e);
      if (!blob) return;
      const targetId = targetIdRef.current;
      if (!targetId) {
        onNotify('請先將滑鼠移到或點選要換圖的單品格子再按 Ctrl + V', 'error');
        return;
      }
      if (nativeEvt) handledPasteRef.current.add(nativeEvt);
      e.preventDefault();
      applyImageToItem(targetId, blob);
    },
    [applyImageToItem, onNotify]
  );

  // Global Ctrl+V listener while Batch Paste Wall is open
  useEffect(() => {
    window.addEventListener('paste', handlePasteEvent);
    return () => window.removeEventListener('paste', handlePasteEvent);
  }, [handlePasteEvent]);

  // Uses exact same sort logic synced with WardrobePanel
  const sortedItems = useMemo(
    () => sortWardrobeItems(items, sortBy),
    [items, sortBy]
  );

  const activeSubCategories = useMemo(
    () => (activeCategory === '全部' ? [] : getSubCategoriesForMain(activeCategory)),
    [activeCategory]
  );

  const filteredItems = useMemo(
    () =>
      sortedItems.filter((i) => {
        if (activeCategory !== '全部' && i.category !== activeCategory) return false;
        if (
          activeCategory !== '全部' &&
          activeSubCategory !== '全部' &&
          i.sub_category !== activeSubCategory
        ) {
          return false;
        }
        return true;
      }),
    [sortedItems, activeCategory, activeSubCategory]
  );

  const handleCardDragStart = (e, itemId) => {
    if (!canDragReorder) return;
    draggingCardIdRef.current = itemId;
    setDraggingCardId(itemId);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('application/x-ewardrobe-item-id', itemId);
    } catch {
      // ignore
    }
  };

  const handleCardDragEnd = () => {
    draggingCardIdRef.current = null;
    setDraggingCardId(null);
    setDragOverId(null);
  };

  // Supports BOTH external OS image drop (replace photo) AND internal card drag-and-drop (reorder)
  const handleCardDrop = (e, targetItemId) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverId(null);

    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      setPinnedId(targetItemId);
      applyImageToItem(targetItemId, droppedFile);
      return;
    }

    if (canDragReorder) {
      const srcId =
        draggingCardIdRef.current ||
        e.dataTransfer?.getData('application/x-ewardrobe-item-id');
      if (srcId && targetItemId && srcId !== targetItemId) {
        onReorderItems?.(srcId, targetItemId);
      }
    }
    draggingCardIdRef.current = null;
    setDraggingCardId(null);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/65 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const tid = uploadTargetIdRef.current;
          if (f && tid) applyImageToItem(tid, f);
          e.target.value = '';
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="批量極速貼圖牆"
        onClick={(e) => e.stopPropagation()}
        onPaste={handlePasteEvent}
        className="w-full max-w-6xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[92vh] flex flex-col animate-editorial-in"
      >
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-[#E2DFD7] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              極速批量貼圖工作室 // CTRL + V 秒速換圖
            </p>
            <h3 className="text-base font-bold text-[#18181B]">
              ⚡ 批量極速貼圖牆（滑鼠懸停格子 → 按 Ctrl + V 秒速換圖）
            </h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              懸停單品格並貼上圖片，快速更新衣櫃縮圖
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF9F6] border border-[#E2DFD7] text-[11px] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={autoRemoveBg}
                onChange={(e) => setAutoRemoveBg(e.target.checked)}
                className="accent-[#9A5B32]"
              />
              <span>自動去背 ＋ 自動裁切白邊</span>
            </label>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-mono border ${
                geminiApiKey?.trim()
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-[#FAF9F6] border-[#E2DFD7] text-[#71717A]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {geminiApiKey?.trim() ? 'Gemini Vision 認領口已啟用' : '未設 API Key（僅去背裁邊）'}
            </span>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Bar + Dynamic Sub-Category Bar + Synced Sort Dropdown */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#FAF9F6] border-b border-[#E2DFD7] space-y-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat);
                    setActiveSubCategory('全部');
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium border whitespace-nowrap transition-colors ${
                    activeCategory === cat
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-white text-[#52525B] border-[#E2DFD7] hover:border-[#18181B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 ml-auto">
              <p className="text-[11px] text-[#52525B] hidden lg:inline-flex items-center gap-1.5">
                <ClipboardPaste className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                <span>
                  懸停格子按 <kbd className="px-1 py-0.5 bg-white border border-[#D8D4CB] font-mono text-[10px]">Ctrl+V</kbd> 換圖
                  {canDragReorder ? ' · 拖拉卡片可調位' : ''}
                </span>
              </p>

              {/* Synced Sort Dropdown */}
              <div className="relative flex items-center shrink-0">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#9A5B32] absolute left-2.5 pointer-events-none" />
                <select
                  aria-label="批量貼圖牆排序"
                  value={sortBy}
                  onChange={(e) => onChangeSortBy?.(e.target.value)}
                  className="pl-7 pr-2.5 py-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] focus:border-[#18181B] focus:outline-none text-xs font-medium text-[#18181B] cursor-pointer"
                >
                  {WARDROBE_SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      排序：{opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {activeCategory !== '全部' && activeSubCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#E2DFD7]/70">
              <button
                type="button"
                onClick={() => setActiveSubCategory('全部')}
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium border whitespace-nowrap transition-colors ${
                  activeSubCategory === '全部'
                    ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                    : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32]'
                }`}
              >
                全部{activeCategory}
              </button>
              {activeSubCategories.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setActiveSubCategory(sub)}
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium border whitespace-nowrap transition-colors ${
                    activeSubCategory === sub
                      ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                      : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Big Batch Paste Card Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 min-h-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {filteredItems.map((item, idx) => {
              const isTarget = effectiveTargetId === item.id;
              const isDragOver = dragOverId === item.id && draggingCardId !== item.id;
              const isDraggingSelf = draggingCardId === item.id;
              const isPendingDelivery = (item.tags || []).includes('待收貨');
              const st = cardStatus[item.id];

              return (
                <div
                  key={item.id}
                  draggable={canDragReorder}
                  onDragStart={(e) => handleCardDragStart(e, item.id)}
                  onDragEnd={handleCardDragEnd}
                  onMouseEnter={() => {
                    setHoveredId(item.id);
                    setPinnedId(item.id);
                  }}
                  onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                  onClick={() => setPinnedId(item.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(item.id);
                    setPinnedId(item.id);
                  }}
                  onDragLeave={() => setDragOverId((prev) => (prev === item.id ? null : prev))}
                  onDrop={(e) => handleCardDrop(e, item.id)}
                  className={`relative bg-white border-2 transition-all flex flex-col overflow-hidden cursor-pointer ${
                    isDraggingSelf
                      ? 'opacity-45 scale-[0.97] border-[#9A5B32]'
                      : isDragOver
                      ? 'border-[#9A5B32] bg-[#F4EAE2]/40 scale-[1.01] shadow-float'
                      : isTarget
                      ? 'border-[#18181B] shadow-editorial ring-2 ring-[#9A5B32]/30'
                      : 'border-[#E2DFD7] hover:border-[#18181B]/60'
                  }`}
                >
                  {/* Active Target Banner */}
                  <div
                    className={`px-2 py-1 text-[10px] font-mono flex items-center justify-between gap-1 ${
                      isTarget
                        ? 'bg-[#18181B] text-[#F4EAE2]'
                        : 'bg-[#FAF9F6] text-[#71717A] border-b border-[#EFECE5]'
                    }`}
                  >
                    <span className="whitespace-nowrap font-semibold inline-flex items-center gap-0.5 truncate">
                      {canDragReorder && (
                        <GripVertical className="w-3 h-3 opacity-70 shrink-0 cursor-grab" />
                      )}
                      {isTarget
                        ? '⚡ Ctrl+V 換圖目標'
                        : `NO.${String(idx + 1).padStart(2, '0')} · ${item.category}`}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        uploadTargetIdRef.current = item.id;
                        fileInputRef.current?.click();
                      }}
                      title="手動選檔上傳"
                      className={`p-0.5 hover:opacity-80 shrink-0 ${
                        isTarget ? 'text-[#D8B296]' : 'text-[#71717A]'
                      }`}
                    >
                      <Upload className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Image Preview Box */}
                  <div className="relative aspect-square bg-[#FAF9F6] p-3 flex items-center justify-center overflow-hidden">
                    {item.mainImage ? (
                      <img
                        src={item.mainImage}
                        alt={item.name}
                        draggable={false}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <GarmentIllustration item={item} className="w-4/5 h-4/5 opacity-85" />
                    )}

                    {/* Pending Delivery Badge */}
                    {isPendingDelivery && !st?.done && !st?.loading && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-[#9A5B32] text-white text-[8.5px] font-semibold whitespace-nowrap">
                        待收貨
                      </span>
                    )}

                    {/* Collar Anchor Badge */}
                    {item.collarAnchor && !st?.loading && (
                      <span
                        title="已透過 Gemini Vision 標記領口座標"
                        className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-white/90 border border-[#9A5B32]/40 text-[9px] font-mono text-[#9A5B32]"
                      >
                        <Crosshair className="w-2.5 h-2.5" />
                        領口已認
                      </span>
                    )}

                    {/* Processing Overlay */}
                    {st?.loading && (
                      <div className="absolute inset-0 bg-white/85 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-[#9A5B32]" />
                        <span className="text-[10.5px] font-semibold text-[#18181B]">
                          {st.stage}
                        </span>
                      </div>
                    )}

                    {/* Success / Error Badge */}
                    {st?.done && !st?.loading && (
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-700 text-white text-[9.5px] font-semibold">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        {st.stage}
                      </span>
                    )}
                    {st?.error && !st?.loading && (
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 bg-red-600 text-white text-[9.5px] font-semibold">
                        {st.stage}
                      </span>
                    )}
                  </div>

                  {/* Garment Info */}
                  <div className="p-2.5 border-t border-[#F0EDE6]">
                    <p className="text-[11px] font-semibold text-[#18181B] line-clamp-2 leading-snug">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-[#71717A] mt-0.5 whitespace-nowrap truncate">
                      {item.color} · {item.fit}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
