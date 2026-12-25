import React from 'react';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';
import { MATERIAL_OPTIONS, THICKNESS_OPTIONS } from '../utils/itemMeta';
import {
  TEMP_FILTER_OPTIONS,
  COLOR_FAMILY_OPTIONS,
  DEFAULT_ADVANCED_FILTERS,
  countActiveAdvancedFilters,
} from '../utils/wardrobeFilter';

export default function AdvancedFilterBar({
  filters = DEFAULT_ADVANCED_FILTERS,
  onChangeFilters,
  isOpen = false,
  onToggleOpen,
  showTripMembershipFilter = false,
  tripName = '',
  compact = false,
  rightSlot = null,
}) {
  const activeCount = countActiveAdvancedFilters(filters);

  const handleFieldChange = (field, value) => {
    onChangeFilters?.({ ...filters, [field]: value });
  };

  const handleReset = () => {
    onChangeFilters?.({ ...DEFAULT_ADVANCED_FILTERS });
  };

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onToggleOpen}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 border text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
              isOpen || activeCount > 0
                ? 'bg-[#F4EAE2] border-[#9A5B32]/50 text-[#7C4421]'
                : 'bg-white border-[#E2DFD7] text-[#52525B] hover:border-[#18181B] hover:text-[#18181B]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3 shrink-0" />
            <span>進階篩選</span>
            {activeCount > 0 && (
              <span className="font-mono text-[9.5px] px-1 bg-[#9A5B32] text-white leading-tight">
                {activeCount}
              </span>
            )}
          </button>

          {activeCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#9A5B32] hover:text-[#18181B] underline underline-offset-2 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>一鍵清除篩選</span>
            </button>
          )}
        </div>

        {rightSlot && (
          <div className="shrink-0 flex items-center ml-auto">{rightSlot}</div>
        )}
      </div>

      {isOpen && (
        <div
          className={`bg-white border border-[#E2DFD7] grid gap-2 animate-editorial-in ${
            compact ? 'p-2 grid-cols-2' : 'p-2.5 grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {/* Temperature Bucket */}
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">溫度區間</span>
            <select
              value={filters.tempBucket || 'all'}
              onChange={(e) => handleFieldChange('tempBucket', e.target.value)}
              className="w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              {TEMP_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Color Family */}
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">顏色</span>
            <select
              value={filters.colorFamily || 'all'}
              onChange={(e) => handleFieldChange('colorFamily', e.target.value)}
              className="w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              {COLOR_FAMILY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Material */}
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">物料</span>
            <select
              value={filters.material || 'all'}
              onChange={(e) => handleFieldChange('material', e.target.value)}
              className="w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              <option value="all">全部物料</option>
              {MATERIAL_OPTIONS.map((mat) => (
                <option key={mat} value={mat}>
                  {mat}
                </option>
              ))}
            </select>
          </label>

          {/* Thickness */}
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">厚薄</span>
            <select
              value={filters.thickness || 'all'}
              onChange={(e) => handleFieldChange('thickness', e.target.value)}
              className="w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              <option value="all">全部厚薄</option>
              {THICKNESS_OPTIONS.map((th) => (
                <option key={th} value={th}>
                  {th}
                </option>
              ))}
            </select>
          </label>

          {/* Reserved State */}
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">預留標記</span>
            <select
              value={filters.reservedState || 'all'}
              onChange={(e) => handleFieldChange('reservedState', e.target.value)}
              className="w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              <option value="all">全部單品</option>
              <option value="reserved">已設預留標記</option>
              <option value="unreserved">未設預留標記</option>
            </select>
          </label>

          {/* Trip Membership */}
          {showTripMembershipFilter && (
            <label className="space-y-0.5">
              <span className="block text-[9.5px] font-semibold text-[#71717A]">
                {tripName ? `旅行櫃：${tripName}` : '旅行衣櫃狀態'}
              </span>
              <select
                value={filters.tripMembership || 'all'}
                onChange={(e) => handleFieldChange('tripMembership', e.target.value)}
                className="w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
              >
                <option value="all">全部單品</option>
                <option value="in_trip">已加入當前旅行櫃</option>
                <option value="not_in_trip">未加入當前旅行櫃</option>
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
