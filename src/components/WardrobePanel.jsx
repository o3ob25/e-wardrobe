import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  Plus,
  Check,
  Images,
  X,
  Crosshair,
  GripVertical,
  ArrowUpDown,
  Lock,
  Unlock,
  Luggage,
  Clock,
} from 'lucide-react';
import { CATEGORIES } from '../data/defaultWardrobe';
import { getSubCategoriesForMain } from '../utils/taxonomy';
import {
  WARDROBE_SORT_OPTIONS,
  CANVAS_DRAG_ITEM_MIME,
  WARDROBE_REORDER_MIME,
  sortWardrobeItems,
} from '../utils/wardrobeSort';
import {
  WARDROBE_SEASON_MODES,
  itemMatchesSeasonMode,
  formatItemSeasonLabels,
  getItemWardrobeBin,
  getWardrobeBinMeta,
} from '../utils/seasons';
import { normalizeItemCode, hasItemReservedMarker } from '../utils/itemMeta';
import {
  getTripItemsForTrip,
  getTripCodeSet,
  getPackingStatusMeta,
} from '../utils/travelCloset';
import {
  DEFAULT_ADVANCED_FILTERS,
  countActiveAdvancedFilters,
  itemMatchesAdvancedFilters,
  sortItemsByWearOrder,
} from '../utils/wardrobeFilter';
import AdvancedFilterBar from './AdvancedFilterBar';
import GarmentIllustration, { getColorSwatchHex } from './GarmentIllustration';

export default function WardrobePanel({
  items,
  canvasItems,
  pinnedItemIds = [],
  onTogglePinItem,
  sortBy = 'custom',
  onChangeSortBy,
  seasonMode = 'all',
  onChangeSeasonMode,
  activeTrip = null,
  tripItems = [],
  tripUsageMap = {},
  lastWornMap = {},
  currentTemp = null,
  onOpenTravelCloset,
  onUnlockTripMode,
  onReorderItems,
  onSelectItemDetail,
  onAddToCanvas,
  onOpenAddItem,
}) {
  const [activeCategory, setActiveCategory] = useState('全部');
  const [activeSubCategory, setActiveSubCategory] = useState('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [advancedFilters, setAdvancedFilters] = useState({ ...DEFAULT_ADVANCED_FILTERS });
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const [failedImgIds, setFailedImgIds] = useState(() => new Set());
  const draggingIdRef = useRef(null);

  const hasWearSort = Boolean(advancedFilters.wearSort && advancedFilters.wearSort !== 'default');
  const isCustomSort = sortBy === 'custom' && !hasWearSort;
  const canDragReorder = isCustomSort && !activeTrip;
  const canDragToCanvas = !isCustomSort;

  const activeTripCodeSet = useMemo(
    () => (activeTrip ? getTripCodeSet(tripItems, activeTrip.id) : null),
    [activeTrip, tripItems]
  );

  const activeTripItemByCode = useMemo(() => {
    const map = {};
    if (!activeTrip) return map;
    for (const ti of getTripItemsForTrip(tripItems, activeTrip.id)) {
      map[normalizeItemCode(ti.item_code)] = ti;
    }
    return map;
  }, [activeTrip, tripItems]);

  const activeAdvFilterCount = useMemo(
    () => countActiveAdvancedFilters(advancedFilters),
    [advancedFilters]
  );

  const canvasCountMap = useMemo(() => {
    const map = {};
    for (const ci of canvasItems) {
      map[ci.itemId] = (map[ci.itemId] || 0) + 1;
    }
    return map;
  }, [canvasItems]);

  const baseScopedItems = useMemo(() => {
    if (!activeTrip || !activeTripCodeSet) return items;
    return items.filter((i) => {
      const code = normalizeItemCode(i?.item_code);
      return code && activeTripCodeSet.has(code);
    });
  }, [items, activeTrip, activeTripCodeSet]);

  const seasonModeCounts = useMemo(
    () => ({
      all: baseScopedItems.length,
      summer: baseScopedItems.filter((i) => itemMatchesSeasonMode(i, 'summer')).length,
      autumn_winter: baseScopedItems.filter((i) => itemMatchesSeasonMode(i, 'autumn_winter')).length,
    }),
    [baseScopedItems]
  );

  const seasonScopedItems = useMemo(
    () =>
      activeTrip
        ? baseScopedItems
        : baseScopedItems.filter((i) => itemMatchesSeasonMode(i, seasonMode)),
    [baseScopedItems, activeTrip, seasonMode]
  );

  const categoryCounts = useMemo(() => {
    const counts = { 全部: seasonScopedItems.length };
    for (const item of seasonScopedItems) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [seasonScopedItems]);

  const activeSubCategories = useMemo(
    () => (activeCategory === '全部' ? [] : getSubCategoriesForMain(activeCategory)),
    [activeCategory]
  );

  const subCategoryCounts = useMemo(() => {
    if (activeCategory === '全部') return {};
    const inMain = seasonScopedItems.filter((i) => i.category === activeCategory);
    const counts = { 全部: inMain.length };
    for (const item of inMain) {
      if (item.sub_category) {
        counts[item.sub_category] = (counts[item.sub_category] || 0) + 1;
      }
    }
    return counts;
  }, [seasonScopedItems, activeCategory]);

  const handleSelectMainCategory = (cat) => {
    setActiveCategory(cat);
    setActiveSubCategory('全部');
  };

  const sortedItems = useMemo(
    () => sortWardrobeItems(seasonScopedItems, sortBy),
    [seasonScopedItems, sortBy]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    const matched = sortedItems.filter((item) => {
      const catMatch = activeCategory === '全部' || item.category === activeCategory;
      if (!catMatch) return false;
      const subMatch =
        activeCategory === '全部' ||
        activeSubCategory === '全部' ||
        item.sub_category === activeSubCategory;
      if (!subMatch) return false;
      if (
        !itemMatchesAdvancedFilters(item, advancedFilters, {
          activeTripCodeSet,
          lastWornMap,
          currentTemp,
        })
      ) {
        return false;
      }
      if (!q) return true;
      const tagsJoined = (item.tags || []).map((t) => `${t} #${t}`).join(' ');
      const seasonJoined = formatItemSeasonLabels(item).join(' ');
      const haystack = `${item.item_code || ''} ${item.brand || ''} ${item.name} ${item.category} ${item.sub_category || ''} ${item.color} ${item.material || ''} ${item.thickness || ''} ${item.fit} ${item.tempRange} ${item.reserved_note || ''} ${tagsJoined} ${seasonJoined}`.toLowerCase();
      return haystack.includes(q);
    });
    return sortItemsByWearOrder(matched, advancedFilters.wearSort, lastWornMap);
  }, [
    sortedItems,
    activeCategory,
    activeSubCategory,
    advancedFilters,
    activeTripCodeSet,
    lastWornMap,
    currentTemp,
    searchQuery,
  ]);

  const handleDragStart = (e, itemId) => {
    if (canDragReorder) {
      draggingIdRef.current = itemId;
      setDraggingId(itemId);
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData(WARDROBE_REORDER_MIME, itemId);
        e.dataTransfer.setData('text/plain', itemId);
      } catch {
        // ignore sandbox dataTransfer restriction
      }
      return;
    }

    if (canDragToCanvas) {
      draggingIdRef.current = itemId;
      setDraggingId(itemId);
      e.dataTransfer.effectAllowed = 'copy';
      try {
        e.dataTransfer.setData(CANVAS_DRAG_ITEM_MIME, itemId);
        e.dataTransfer.setData('text/plain', itemId);
      } catch {
        // ignore sandbox dataTransfer restriction
      }
    }
  };

  const handleDragOver = (e, targetId) => {
    if (!canDragReorder) return;
    const srcId = draggingIdRef.current;
    if (!srcId || srcId === targetId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== targetId) {
      setDragOverId(targetId);
    }
  };

  const handleDrop = (e, targetId) => {
    if (!canDragReorder) return;
    e.preventDefault();
    const srcId =
      draggingIdRef.current ||
      e.dataTransfer.getData(WARDROBE_REORDER_MIME);
    if (srcId && targetId && srcId !== targetId) {
      onReorderItems?.(srcId, targetId);
    }
    draggingIdRef.current = null;
    setDraggingId(null);
    setDragOverId(null);
  };

  const handleDragEnd = () => {
    draggingIdRef.current = null;
    setDraggingId(null);
    setDragOverId(null);
  };

  return (
    <section className="h-full flex flex-col bg-[#F6F5F2] overflow-hidden">
      {/* Section Editorial Header */}
      <div className="px-3.5 pt-3 pb-2.5 border-b border-[#E2DFD7] bg-[#F6F5F2] shrink-0">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.16em] text-[#71717A]">
              01 // 個人電子衣櫃
            </p>
            <h2 className="text-sm font-bold tracking-wide text-[#18181B]">視覺衣櫃牆</h2>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              管理及篩選你的所有衣物單品
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddItem}
            className="text-[11px] font-medium text-[#9A5B32] hover:text-[#18181B] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>快速入庫</span>
          </button>
        </div>

        {/* Active Travel Closet Lock Banner */}
        {activeTrip ? (
          <div className="mb-2 px-2.5 py-2 bg-[#F4EAE2] border border-[#9A5B32]/50 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Lock className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                <span className="text-[11px] font-bold text-[#7C4421] truncate">
                  旅行衣櫃模式：{activeTrip.name}（{baseScopedItems.length} 件）
                </span>
              </div>
              {activeTrip.expectedTemp && (
                <span className="font-mono text-[9.5px] text-[#9A5B32] shrink-0">
                  {activeTrip.expectedTemp}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenTravelCloset}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#9A5B32] hover:bg-[#7C4421] text-white text-[10px] font-semibold transition-colors whitespace-nowrap"
              >
                <Luggage className="w-3 h-3" />
                <span>管理執箱＆OOTD</span>
              </button>
              <button
                type="button"
                onClick={onUnlockTripMode}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-[#18181B] hover:text-white border border-[#9A5B32]/40 text-[#7C4421] text-[10px] font-semibold transition-colors whitespace-nowrap"
              >
                <Unlock className="w-3 h-3" />
                <span>返回全衣櫃</span>
              </button>
            </div>
          </div>
        ) : (
          /* Seasonal Quick-Switch Bar (全部 / ☀️ 夏天衣櫃 / ❄️ 秋冬衣櫃) */
          <div
            role="group"
            aria-label="衣櫃換季分類切換"
            className="grid grid-cols-3 gap-1 mb-2 bg-[#EFECE5] p-0.5 border border-[#E2DFD7]"
          >
            {WARDROBE_SEASON_MODES.map((m) => {
              const isActive = seasonMode === m.id;
              const count = seasonModeCounts[m.id] ?? 0;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeSeasonMode?.(m.id)}
                  className={`px-1 py-1 text-[10px] font-semibold transition-all whitespace-nowrap flex items-center justify-center gap-0.5 ${
                    isActive
                      ? m.id === 'summer'
                        ? 'bg-[#9A5B32] text-white shadow-sm'
                        : 'bg-[#18181B] text-white shadow-sm'
                      : 'bg-transparent text-[#52525B] hover:bg-white/80 hover:text-[#18181B]'
                  }`}
                >
                  <span>{m.label}</span>
                  <span
                    className={`font-mono text-[9px] ${
                      isActive ? 'text-[#F4EAE2]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Search Bar */}
        <div className="relative mb-2">
          <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜尋短 ID（如 OUT-001）、品牌、單品、物料、標籤..."
            className="w-full pl-8 pr-7 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs text-[#18181B] placeholder:text-[#A1A1AA] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Multi-Condition Advanced Filter Bar + Sort Dropdown on the same row */}
        <div className="mb-2">
          <AdvancedFilterBar
            filters={advancedFilters}
            onChangeFilters={setAdvancedFilters}
            isOpen={showAdvancedFilters}
            onToggleOpen={() => setShowAdvancedFilters((v) => !v)}
            showTripMembershipFilter={Boolean(activeTrip)}
            tripName={activeTrip?.name || ''}
            compact
            enableWardrobeMode
            currentTemp={currentTemp}
            rightSlot={
              <div className="relative shrink-0 flex items-center">
                <ArrowUpDown className="w-3 h-3 text-[#9A5B32] absolute left-2 pointer-events-none" />
                <select
                  aria-label="衣櫃單品排序"
                  value={sortBy}
                  onChange={(e) => onChangeSortBy?.(e.target.value)}
                  title="切換衣櫃單品排序方式（自訂順序下可直接拖拉卡片調位）"
                  className="pl-6 pr-2 py-0.5 bg-white border border-[#D8D4CB] hover:border-[#18181B] focus:border-[#18181B] focus:outline-none text-[10.5px] font-medium text-[#18181B] cursor-pointer"
                >
                  {WARDROBE_SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            }
          />
        </div>

        {/* Tier 1: Main Category Filter Strip (full width) */}
        <div className="flex flex-wrap items-center gap-1">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat;
            const count = categoryCounts[cat] || 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectMainCategory(cat)}
                className={`shrink-0 px-2 py-0.5 text-[10.5px] font-medium border whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#52525B] border-[#E2DFD7] hover:border-[#18181B] hover:text-[#18181B]'
                }`}
              >
                {cat}
                <span
                  className={`ml-1 font-mono text-[9.5px] ${
                    isActive ? 'text-[#D8B296]' : 'text-[#A1A1AA]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tier 2: Dynamic Sub-Category Pill Bar (expands when a main category is chosen) */}
        {activeCategory !== '全部' && activeSubCategories.length > 0 && (
          <div
            role="group"
            aria-label={`${activeCategory}細分類篩選`}
            className="mt-2 pt-2 border-t border-[#E2DFD7]/80 flex flex-wrap items-center gap-1"
          >
            <button
              type="button"
              onClick={() => setActiveSubCategory('全部')}
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap transition-colors ${
                activeSubCategory === '全部'
                  ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                  : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32] hover:text-[#9A5B32]'
              }`}
            >
              全部{activeCategory}
              <span
                className={`ml-1 font-mono text-[9px] ${
                  activeSubCategory === '全部' ? 'text-[#F4EAE2]' : 'text-[#A1A1AA]'
                }`}
              >
                {subCategoryCounts['全部'] || 0}
              </span>
            </button>
            {activeSubCategories.map((sub) => {
              const isSubActive = activeSubCategory === sub;
              const subCount = subCategoryCounts[sub] || 0;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setActiveSubCategory(sub)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap transition-colors ${
                    isSubActive
                      ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                      : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32] hover:text-[#9A5B32]'
                  }`}
                >
                  {sub}
                  <span
                    className={`ml-1 font-mono text-[9px] ${
                      isSubActive ? 'text-[#F4EAE2]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {subCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Drag Mode Hint Micro-Strip */}
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#71717A]">
          <span className="inline-flex items-center gap-1">
            <GripVertical className="w-3 h-3 text-[#9A5B32] shrink-0" />
            {isCustomSort
              ? '提示：目前為「自訂順序」，可拖拉卡片調整左邊排列（如需拖拉加入畫布請切回其他排序）'
              : '提示：可直接拖拉卡片至右側畫布加入；切換至「自訂順序」可拖拉調位'}
          </span>
        </div>
      </div>

      {/* 2-Column Garment Card Grid */}
      <div className="flex-1 overflow-y-auto p-3.5 pb-[calc(6.25rem+env(safe-area-inset-bottom))] md:pb-5">
        {items.length === 0 ? (
          <div className="h-52 flex flex-col items-center justify-center text-center border border-dashed border-[#D8D4CB] bg-white/70 px-5">
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32] mb-1">
              全新衣櫃
            </p>
            <p className="text-xs font-bold text-[#18181B] mb-1">這個獨立衣櫃目前未有任何單品</p>
            <p className="text-[11px] text-[#71717A] mb-3.5 leading-relaxed">
              支援 Ctrl + V 貼圖、AI 視覺辨識填表，或使用文字格式快速入庫
            </p>
            <button
              type="button"
              onClick={onOpenAddItem}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增第一件單品</span>
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center text-center border border-dashed border-[#D8D4CB] bg-white/60 px-4">
            <p className="text-xs font-medium text-[#52525B] mb-1">
              {seasonMode === 'summer'
                ? '目前「☀️ 夏天衣櫃」下找不到符合條件的單品'
                : seasonMode === 'autumn_winter'
                ? '目前「❄️ 秋冬衣櫃」下找不到符合條件的單品'
                : '找不到符合條件的衣櫃單品'}
            </p>
            <p className="text-[11px] text-[#71717A] mb-3">
              試試切換季節模式、分類或新增單品
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('全部');
                setActiveSubCategory('全部');
                setSearchQuery('');
                if (activeAdvFilterCount > 0) {
                  setAdvancedFilters({ ...DEFAULT_ADVANCED_FILTERS });
                }
                if (!activeTrip && seasonMode !== 'all') onChangeSeasonMode?.('all');
              }}
              className="px-3 py-1 bg-[#18181B] text-white text-[11px]"
            >
              顯示全部單品
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredItems.map((item) => {
              const onCanvasCount = canvasCountMap[item.id] || 0;
              const isPinned = pinnedItemIds.includes(item.id);
              const swatchHex = getColorSwatchHex(item.color);
              const isDragging = draggingId === item.id;
              const isDragTarget =
                canDragReorder && dragOverId === item.id && draggingId !== item.id;
              const isPendingDelivery = (item.tags || []).includes('待收貨');
              const binId = getItemWardrobeBin(item);
              const binMeta = getWardrobeBinMeta(binId);
              const itemCode = normalizeItemCode(item.item_code) || item.item_code || '';
              const lastWorn = itemCode ? lastWornMap?.[itemCode] || null : null;
              const isReserved = hasItemReservedMarker(item);
              const tripItemEntry = activeTrip && itemCode ? activeTripItemByCode[itemCode] : null;
              const packingMeta = tripItemEntry
                ? getPackingStatusMeta(tripItemEntry.packing_status)
                : null;
              const usageCount =
                activeTrip && itemCode ? tripUsageMap[itemCode]?.wearCount ?? 0 : null;

              return (
                <article
                  key={item.id}
                  draggable={canDragReorder || canDragToCanvas}
                  onDragStart={(e) => handleDragStart(e, item.id)}
                  onDragOver={(e) => handleDragOver(e, item.id)}
                  onDragLeave={() => {
                    if (canDragReorder) {
                      setDragOverId((prev) => (prev === item.id ? null : prev));
                    }
                  }}
                  onDrop={(e) => handleDrop(e, item.id)}
                  onDragEnd={handleDragEnd}
                  onClick={() => onSelectItemDetail(item)}
                  className={`group bg-white border transition-all cursor-pointer flex flex-col overflow-hidden shadow-[0_1px_0_rgba(24,24,27,0.03)] hover:shadow-editorial ${
                    isDragging
                      ? 'opacity-45 scale-[0.98] border-[#9A5B32]'
                      : isDragTarget
                      ? 'border-2 border-[#9A5B32] ring-2 ring-[#9A5B32]/25 -translate-y-0.5'
                      : isPinned
                      ? 'border-[#9A5B32] ring-1 ring-[#9A5B32]/50 bg-[#FFFDF9]'
                      : 'border-[#E2DFD7] hover:border-[#18181B]'
                  }`}
                >
                  {/* Top Editorial Strip: item_code + Category + Pure Static Non-Clickable Seasonal Label */}
                  <div className="px-2 pt-2 pb-1 flex items-center justify-between gap-1 min-w-0">
                    <span
                      className={`font-mono text-[9px] tracking-[0.04em] text-[#52525B] uppercase whitespace-nowrap shrink-0 inline-flex items-center gap-0.5 ${
                        canDragReorder || canDragToCanvas
                          ? 'md:cursor-grab md:active:cursor-grabbing'
                          : ''
                      }`}
                      title={
                        canDragReorder
                          ? '按住拖拉調整順序'
                          : canDragToCanvas
                          ? '拖拉至右側畫布加入'
                          : undefined
                      }
                    >
                      {canDragReorder && (
                        <GripVertical className="w-2.5 h-2.5 text-[#A1A1AA] group-hover:text-[#9A5B32] -ml-0.5 shrink-0" />
                      )}
                      {itemCode && (
                        <span className="font-semibold text-[#18181B] mr-0.5">{itemCode}</span>
                      )}
                      <span className="text-[#A1A1AA]">{item.category}</span>
                    </span>
                    <span
                      className={`pointer-events-none select-none px-1.5 py-0.5 border text-[9px] font-medium whitespace-nowrap shrink-0 ${
                        binId === 'summer'
                          ? 'bg-[#FDF5ED] border-[#9A5B32]/30 text-[#9A5B32]'
                          : binId === 'autumn_winter'
                          ? 'bg-[#F1F5F9] border-[#94A3B8]/35 text-[#475569]'
                          : 'bg-[#F6F5F2] border-[#E2DFD7] text-[#71717A]'
                      }`}
                    >
                      {binMeta.shortLabel}
                    </span>
                  </div>

                  {/* Garment Preview Frame */}
                  <div className="relative mx-2 my-1 aspect-[4/4.1] bg-[#FAF9F6] border border-[#F0EDE6] flex items-center justify-center p-2.5 overflow-hidden">
                    {item.mainImage && !failedImgIds.has(item.id) ? (
                      <img
                        src={item.mainImage}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        onError={() =>
                          setFailedImgIds((prev) => {
                            if (prev.has(item.id)) return prev;
                            const next = new Set(prev);
                            next.add(item.id);
                            return next;
                          })
                        }
                        className="max-w-full max-h-full object-contain group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    ) : item.mainImage ? (
                      <div className="w-full h-full bg-[#EFECE5] border border-[#E2DFD7] flex flex-col items-center justify-center gap-1 px-2 text-center select-none">
                        <span className="font-mono text-[11px] font-bold text-[#52525B] tracking-wider">
                          {itemCode || item.category}
                        </span>
                        <span className="text-[9.5px] text-[#71717A] leading-tight">
                          縮圖未快取
                        </span>
                      </div>
                    ) : (
                      <GarmentIllustration
                        item={item}
                        className="w-[86%] h-[86%] group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    )}

                    {/* Top-Left Status Badges: 📌 必穿 + 待收貨 + 預留 */}
                    {(isPinned || isPendingDelivery || isReserved) && (
                      <div className="absolute top-1.5 left-1.5 flex flex-col items-start gap-1">
                        {isPinned && (
                          <span className="px-1.5 py-0.5 bg-[#18181B] text-[#F4EAE2] text-[8.5px] font-semibold tracking-wide whitespace-nowrap shadow-sm">
                            📌 必穿
                          </span>
                        )}
                        {isPendingDelivery && (
                          <span className="px-1.5 py-0.5 bg-[#9A5B32] text-white text-[8.5px] font-semibold tracking-wide whitespace-nowrap">
                            待收貨
                          </span>
                        )}
                        {isReserved && (
                          <span
                            title={item.reserved_note || item.reserved_date || '已預留'}
                            className="px-1.5 py-0.5 bg-amber-600/90 text-white text-[8.5px] font-semibold tracking-wide whitespace-nowrap max-w-[110px] truncate"
                          >
                            已預留
                          </span>
                        )}
                      </div>
                    )}

                    {/* Inspo count / Collar Anchor micro badges */}
                    <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                      {item.collarAnchor && (
                        <span
                          title="已標記領口座標"
                          className="inline-flex items-center p-0.5 bg-white/90 border border-[#9A5B32]/35 text-[#9A5B32]"
                        >
                          <Crosshair className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {item.inspoImages?.length > 0 && (
                        <span
                          title={`已有 ${item.inspoImages.length} 張買家上身參考圖`}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-white/90 border border-[#E2DFD7] text-[9px] font-mono text-[#18181B] whitespace-nowrap"
                        >
                          <Images className="w-2.5 h-2.5 text-[#9A5B32]" />
                          {item.inspoImages.length}
                        </span>
                      )}
                    </div>

                    {/* Color indicator */}
                    <span
                      className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/90 border border-[#E2DFD7] text-[9px] text-[#52525B] whitespace-nowrap max-w-[88%]"
                      title={`顏色：${item.color}`}
                    >
                      <span
                        className="w-2 h-2 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: swatchHex }}
                      />
                      <span className="truncate">{item.color}</span>
                    </span>
                  </div>

                  {/* Title & Fit Metadata */}
                  <div className="px-2.5 pt-1.5 pb-2 flex-1 flex flex-col justify-between">
                    <div>
                      {item.brand?.trim() && (
                        <p className="font-mono text-[9.5px] font-semibold tracking-[0.06em] text-[#9A5B32] uppercase truncate leading-tight mb-0.5">
                          {item.brand.trim()}
                        </p>
                      )}
                      <h3 className="text-[11.5px] font-semibold leading-snug text-[#18181B] line-clamp-2 group-hover:text-[#9A5B32] transition-colors">
                        {item.name}
                      </h3>
                      <div className="mt-1 flex items-center gap-1 flex-wrap">
                        {item.sub_category && (
                          <span className="text-[9.5px] font-medium text-[#52525B] bg-[#EFECE5] px-1.5 py-0.2 whitespace-nowrap">
                            {item.sub_category}
                          </span>
                        )}
                        <span className="text-[10px] text-[#71717A] whitespace-nowrap">
                          {item.fit}
                        </span>
                        {item.tags?.[0] && (
                          <span className="text-[9.5px] text-[#9A5B32] bg-[#F4EAE2]/70 px-1 py-0.2 whitespace-nowrap">
                            #{item.tags[0]}
                          </span>
                        )}
                      </div>
                      {lastWorn && (
                        <p
                          title={`上次着過：${lastWorn.detailLabel}`}
                          className="mt-1 inline-flex items-center gap-1 text-[9.5px] text-[#71717A] font-mono tabular-nums max-w-full"
                        >
                          <Clock className="w-2.5 h-2.5 text-[#9A5B32]/80 shrink-0" />
                          <span className="truncate">{lastWorn.cardLabel}</span>
                        </p>
                      )}
                      {activeTrip && packingMeta && (
                        <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                          <span
                            className={`px-1.5 py-0.2 border text-[9px] font-semibold whitespace-nowrap ${packingMeta.badgeClass}`}
                          >
                            {packingMeta.shortLabel}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 border text-[9px] font-mono font-semibold whitespace-nowrap ${
                              usageCount === 0
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : usageCount === 1
                                ? 'bg-amber-50 border-amber-300 text-amber-800'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            }`}
                          >
                            {usageCount === 0 ? '未安排' : `×${usageCount} 次`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Direct Pin-Lock & Add-to-Canvas Dual Action Footer */}
                  <div className="grid grid-cols-2 border-t border-[#E2DFD7] divide-x divide-[#E2DFD7]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePinItem?.(item.id);
                      }}
                      title={
                        isPinned
                          ? '點擊取消必穿鎖定'
                          : '鎖定為必穿單品：一鍵搭配與 AI 顧問將強制保留此單品並補齊其餘部位'
                      }
                      className={`py-1.5 px-1.5 text-[10.5px] font-semibold flex items-center justify-center gap-0.5 transition-colors whitespace-nowrap ${
                        isPinned
                          ? 'bg-[#9A5B32] text-white hover:bg-[#7C4421]'
                          : 'bg-white text-[#52525B] hover:bg-[#F4EAE2] hover:text-[#7C4421]'
                      }`}
                    >
                      <span>{isPinned ? '📌 已鎖定' : '📌 鎖定必穿'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToCanvas(item);
                      }}
                      className={`py-1.5 px-1.5 text-[10.5px] font-medium flex items-center justify-center gap-0.5 transition-colors whitespace-nowrap ${
                        onCanvasCount > 0
                          ? 'bg-[#F4EAE2]/60 text-[#7C4421] hover:bg-[#18181B] hover:text-white'
                          : 'bg-[#FAF9F6] text-[#18181B] hover:bg-[#18181B] hover:text-white'
                      }`}
                    >
                      {onCanvasCount > 0 ? (
                        <>
                          <Check className="w-3 h-3 shrink-0" />
                          <span>在畫布({onCanvasCount})</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3 shrink-0" />
                          <span>加入畫布</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
