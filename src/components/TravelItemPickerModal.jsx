import React, { useState, useMemo } from 'react';
import { X, Search, Check, RotateCcw } from 'lucide-react';
import { ITEM_CATEGORIES } from '../data/defaultWardrobe';
import {
  MATERIAL_OPTIONS,
  THICKNESS_OPTIONS,
  normalizeItemCode,
} from '../utils/itemMeta';
import { getItemWardrobeBin } from '../utils/seasons';
import GarmentIllustration from './GarmentIllustration';

const STATUS_LABEL_MAP = {
  unpacked: '未執',
  packed: '已執',
  airport: '去程機場',
};

export default function TravelItemPickerModal({
  trip,
  items = [],
  tripItems = [],
  onClose,
  onBatchAdd,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [materialFilter, setMaterialFilter] = useState('ALL');
  const [thicknessFilter, setThicknessFilter] = useState('ALL');
  const [seasonFilter, setSeasonFilter] = useState('ALL');
  const [hideInTrip, setHideInTrip] = useState(false);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [targetStatus, setTargetStatus] = useState('unpacked');

  const inTripStatusByCode = useMemo(() => {
    const map = new Map();
    if (!trip?.id) return map;
    for (const ti of tripItems) {
      if (ti.trip_id !== trip.id) continue;
      const code = normalizeItemCode(ti.item_code) || String(ti.item_code || '').toUpperCase();
      if (code) map.set(code, ti.packing_status || 'unpacked');
    }
    return map;
  }, [trip?.id, tripItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const code = normalizeItemCode(item.item_code) || String(item.item_code || '').toUpperCase();
      const inTripStatus = inTripStatusByCode.get(code);
      if (hideInTrip && inTripStatus) return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (materialFilter !== 'ALL' && (item.material || '') !== materialFilter) return false;
      if (thicknessFilter !== 'ALL' && (item.thickness || '') !== thicknessFilter) return false;
      if (seasonFilter !== 'ALL') {
        const bin = getItemWardrobeBin(item);
        if (seasonFilter === 'summer' && bin !== 'summer' && bin !== 'all') return false;
        if (seasonFilter === 'autumn_winter' && bin !== 'autumn_winter' && bin !== 'all') {
          return false;
        }
      }
      if (q) {
        const hay = `${code} ${item.name || ''} ${item.brand || ''} ${item.sub_category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    items,
    inTripStatusByCode,
    hideInTrip,
    categoryFilter,
    materialFilter,
    thicknessFilter,
    seasonFilter,
    searchQuery,
  ]);

  const toggleSelect = (code) => {
    if (!code || inTripStatusByCode.has(code)) return;
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleConfirm = () => {
    if (selectedCodes.length === 0) return;
    onBatchAdd?.(selectedCodes, targetStatus);
    onClose?.();
  };

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setMaterialFilter('ALL');
    setThicknessFilter('ALL');
    setSeasonFilter('ALL');
    setHideInTrip(false);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-[#18181B]/65 backdrop-blur-[2px] flex items-center justify-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="從衣櫃加入單品"
        onClick={(e) => e.stopPropagation()}
        className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-5xl bg-[#F6F5F2] sm:border sm:border-[#18181B] shadow-float flex flex-col animate-editorial-in"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32] truncate">
              TRAVEL CLOSET PICKER // {trip?.name || '旅行衣櫃'}
            </p>
            <h3 className="text-sm sm:text-base font-bold text-[#18181B]">
              從衣櫃加入單品
            </h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              勾選要帶去行程的衣物單品
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉選擇器"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="px-4 sm:px-5 py-2.5 bg-white border-b border-[#E2DFD7] space-y-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋單品名稱、品牌或編號（如 OUT-001）..."
                className="w-full pl-8 pr-3 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
              />
            </div>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] text-xs font-medium text-[#18181B] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={hideInTrip}
                onChange={(e) => setHideInTrip(e.target.checked)}
                className="accent-[#9A5B32]"
              />
              <span>隱藏已在行程</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="主分類篩選"
              className="px-2 py-1 bg-white border border-[#D8D4CB] text-[11px] text-[#18181B]"
            >
              <option value="ALL">全部分類</option>
              {ITEM_CATEGORIES.filter((c) => c !== '全部').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={thicknessFilter}
              onChange={(e) => setThicknessFilter(e.target.value)}
              aria-label="厚薄篩選"
              className="px-2 py-1 bg-white border border-[#D8D4CB] text-[11px] text-[#18181B]"
            >
              <option value="ALL">全部厚薄</option>
              {THICKNESS_OPTIONS.map((th) => (
                <option key={th} value={th}>
                  {th}
                </option>
              ))}
            </select>

            <select
              value={materialFilter}
              onChange={(e) => setMaterialFilter(e.target.value)}
              aria-label="物料篩選"
              className="px-2 py-1 bg-white border border-[#D8D4CB] text-[11px] text-[#18181B]"
            >
              <option value="ALL">全部物料</option>
              {MATERIAL_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value)}
              aria-label="季節溫區篩選"
              className="px-2 py-1 bg-white border border-[#D8D4CB] text-[11px] text-[#18181B]"
            >
              <option value="ALL">全部季節</option>
              <option value="summer">☀️ 夏天衣櫃</option>
              <option value="autumn_winter">❄️ 秋冬衣櫃</option>
            </select>

            {(searchQuery ||
              categoryFilter !== 'ALL' ||
              materialFilter !== 'ALL' ||
              thicknessFilter !== 'ALL' ||
              seasonFilter !== 'ALL' ||
              hideInTrip) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#71717A] hover:text-[#18181B]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>重設</span>
              </button>
            )}

            <span className="ml-auto font-mono text-[10px] text-[#71717A]">
              顯示 {filteredItems.length} 件
            </span>
          </div>
        </div>

        {/* Grid Body: 2 cols mobile, 4 cols desktop */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 min-h-0">
          {filteredItems.length === 0 ? (
            <div className="py-14 text-center bg-white border border-dashed border-[#D8D4CB] text-xs text-[#71717A]">
              沒有符合條件的單品，請調整搜尋或篩選條件。
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
              {filteredItems.map((item) => {
                const code =
                  normalizeItemCode(item.item_code) ||
                  String(item.item_code || '').toUpperCase();
                const inTripStatus = inTripStatusByCode.get(code);
                const isInTrip = Boolean(inTripStatus);
                const isSelected = selectedCodes.includes(code);

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isInTrip}
                    onClick={() => toggleSelect(code)}
                    className={`text-left bg-white border transition-all flex flex-col overflow-hidden ${
                      isInTrip
                        ? 'opacity-55 border-[#E2DFD7] cursor-not-allowed'
                        : isSelected
                        ? 'border-[#9A5B32] ring-1 ring-[#9A5B32] shadow-sm'
                        : 'border-[#E2DFD7] hover:border-[#18181B]'
                    }`}
                  >
                    <div className="relative aspect-[4/3] bg-[#FAF9F6] border-b border-[#F0EDE6] flex items-center justify-center p-2">
                      {item.mainImage ? (
                        <img
                          src={item.mainImage}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <GarmentIllustration item={item} className="w-12 h-12" />
                      )}

                      {isInTrip ? (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-[#18181B]/80 text-white text-[9.5px] font-semibold">
                          已在行程 · {STATUS_LABEL_MAP[inTripStatus] || '未執'}
                        </span>
                      ) : (
                        <span
                          className={`absolute top-1.5 right-1.5 w-5 h-5 border flex items-center justify-center ${
                            isSelected
                              ? 'bg-[#9A5B32] border-[#9A5B32] text-white'
                              : 'bg-white/90 border-[#D8D4CB]'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </span>
                      )}
                    </div>

                    <div className="p-2 sm:p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="font-mono text-[9.5px] text-[#9A5B32] font-semibold">
                          {code}
                        </p>
                        <p className="text-[11px] sm:text-xs font-semibold text-[#18181B] line-clamp-2 leading-snug">
                          {item.name}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {item.thickness && (
                          <span className="px-1 py-0.2 bg-[#F6F5F2] border border-[#E2DFD7] text-[9.5px] text-[#52525B]">
                            {item.thickness}
                          </span>
                        )}
                        {item.material && (
                          <span className="px-1 py-0.2 bg-[#F6F5F2] border border-[#E2DFD7] text-[9.5px] text-[#52525B] truncate max-w-[110px]">
                            {item.material}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Bottom Confirmation Bar */}
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-[#E2DFD7] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#18181B]">
              已揀選 <span className="font-mono text-[#9A5B32]">{selectedCodes.length}</span> 件
            </span>
            <select
              value={targetStatus}
              onChange={(e) => setTargetStatus(e.target.value)}
              aria-label="目標行李狀態"
              className="px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] text-xs font-medium text-[#18181B]"
            >
              <option value="unpacked">狀態：未執</option>
              <option value="packed">狀態：已執</option>
              <option value="airport">狀態：去程機場</option>
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:text-[#18181B]"
            >
              取消
            </button>
            <button
              type="button"
              disabled={selectedCodes.length === 0}
              onClick={handleConfirm}
              className="px-4 py-1.5 bg-[#9A5B32] hover:bg-[#7C4421] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
            >
              加入行程
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
