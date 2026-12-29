import React from 'react';
import { SlidersHorizontal, RotateCcw, Thermometer } from 'lucide-react';
import { MATERIAL_OPTIONS, THICKNESS_OPTIONS } from '../utils/itemMeta';
import {
  TEMP_FILTER_OPTIONS,
  COLOR_FAMILY_OPTIONS,
  WEAR_STATUS_OPTIONS,
  THICKNESS_FILTER_PILLS,
  SEASON_FILTER_PILLS,
  WEAR_SORT_OPTIONS,
  COLOR_DOT_OPTIONS,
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
  enableWardrobeMode = false,
  currentTemp = null,
  rightSlot = null,
}) {
  const activeCount = countActiveAdvancedFilters(filters);
  const hasLiveTemp =
    currentTemp !== null &&
    currentTemp !== undefined &&
    Number.isFinite(Number(currentTemp));

  const handleFieldChange = (field, value) => {
    onChangeFilters?.({ ...filters, [field]: value });
  };

  const handleToggleArrayValue = (field, value) => {
    const curr = Array.isArray(filters[field]) ? filters[field] : [];
    const next = curr.includes(value)
      ? curr.filter((v) => v !== value)
      : [...curr, value];
    onChangeFilters?.({ ...filters, [field]: next });
  };

  const handleReset = () => {
    onChangeFilters?.({ ...DEFAULT_ADVANCED_FILTERS });
  };

  return (
    <div className={`w-full max-w-full min-w-0 overflow-x-hidden ${compact ? 'space-y-1.5' : 'space-y-2'}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <button
            type="button"
            onClick={onToggleOpen}
            className={`inline-flex items-center gap-1 px-2 py-0.5 border text-[10.5px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              isOpen || activeCount > 0
                ? 'bg-[#F4EAE2] border-[#9A5B32]/50 text-[#7C4421]'
                : 'bg-white border-[#E2DFD7] text-[#52525B] hover:border-[#18181B] hover:text-[#18181B]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3 shrink-0" />
            <span>
              進階篩選{activeCount > 0 ? ` (${activeCount})` : ''}
            </span>
          </button>

          {activeCount > 0 && !isOpen && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#9A5B32] hover:text-[#18181B] underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>一鍵重設</span>
            </button>
          )}
        </div>

        {rightSlot && (
          <div className="shrink-0 flex items-center ml-auto">{rightSlot}</div>
        )}
      </div>

      {isOpen && enableWardrobeMode && (
        <div className="w-full max-w-full min-w-0 overflow-x-hidden bg-white border border-[#E2DFD7] p-2.5 sm:p-3 space-y-2.5 animate-editorial-in">
          {/* Header + Reset */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F0EDE6] min-w-0">
            <span className="text-[10.5px] font-bold text-[#18181B] tracking-wide">
              篩選條件{activeCount > 0 ? `（已啟用 ${activeCount} 項）` : ''}
            </span>
            <button
              type="button"
              onClick={handleReset}
              disabled={activeCount === 0}
              className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#D8D4CB] hover:border-[#18181B] disabled:opacity-40 bg-[#FAF9F6] text-[10.5px] font-semibold text-[#9A5B32] hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>一鍵重設</span>
            </button>
          </div>

          {/* 1) Match Today Temp + 4) Wear Sort */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
            <div className="space-y-1 min-w-0">
              <span className="block text-[9.5px] font-semibold text-[#71717A]">今日氣溫快選</span>
              <button
                type="button"
                disabled={!hasLiveTemp}
                onClick={() => handleFieldChange('matchTodayTemp', !filters.matchTodayTemp)}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 border text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed ${
                  filters.matchTodayTemp && hasLiveTemp
                    ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                    : 'bg-[#FAF9F6] text-[#18181B] border-[#D8D4CB] hover:border-[#9A5B32]'
                }`}
              >
                <Thermometer
                  className={`w-3.5 h-3.5 shrink-0 ${
                    filters.matchTodayTemp && hasLiveTemp ? 'text-[#F4EAE2]' : 'text-[#9A5B32]'
                  }`}
                />
                <span className="truncate">
                  {hasLiveTemp
                    ? `符合今日氣溫 (${Math.round(Number(currentTemp))}°C)`
                    : '暫無氣溫資料'}
                </span>
              </button>
            </div>

            <label className="space-y-1 min-w-0 block">
              <span className="block text-[9.5px] font-semibold text-[#71717A]">穿着排序切換</span>
              <select
                aria-label="穿着紀錄排序"
                value={filters.wearSort || 'default'}
                onChange={(e) => handleFieldChange('wearSort', e.target.value)}
                className="w-full min-w-0 max-w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px] font-medium text-[#18181B]"
              >
                {WEAR_SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* 2) Wear Status Pills */}
          <div className="space-y-1 min-w-0">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">穿着狀態</span>
            <div className="flex flex-wrap gap-1 min-w-0">
              {WEAR_STATUS_OPTIONS.map((opt) => {
                const isActive = (filters.wearStatus || 'all') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleFieldChange('wearStatus', opt.id)}
                    className={`px-2 py-0.5 border text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#18181B] hover:text-[#18181B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3) Thickness & Season Multi-select Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
            <div className="space-y-1 min-w-0">
              <span className="block text-[9.5px] font-semibold text-[#71717A]">厚薄（可複選）</span>
              <div className="flex flex-wrap gap-1 min-w-0">
                {THICKNESS_FILTER_PILLS.map((pill) => {
                  const selected = Array.isArray(filters.thicknesses) && filters.thicknesses.includes(pill.id);
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => handleToggleArrayValue('thicknesses', pill.id)}
                      className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                          : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32] hover:text-[#7C4421]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <span className="block text-[9.5px] font-semibold text-[#71717A]">季節（可複選）</span>
              <div className="flex flex-wrap gap-1 min-w-0">
                {SEASON_FILTER_PILLS.map((pill) => {
                  const selected = Array.isArray(filters.seasons) && filters.seasons.includes(pill.id);
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => handleToggleArrayValue('seasons', pill.id)}
                      className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                          : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32] hover:text-[#7C4421]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 5) Color Dot Multi-select Swatches */}
          <div className="space-y-1 min-w-0">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">色系圓點（可複選）</span>
            <div className="flex flex-wrap gap-1.5 min-w-0">
              {COLOR_DOT_OPTIONS.map((dot) => {
                const selected = Array.isArray(filters.colorDots) && filters.colorDots.includes(dot.id);
                return (
                  <button
                    key={dot.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleToggleArrayValue('colorDots', dot.id)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-medium transition-all whitespace-nowrap ${
                      selected
                        ? 'bg-[#F4EAE2] border-[#18181B] text-[#18181B] ring-1 ring-[#9A5B32]/40'
                        : 'bg-[#FAF9F6] border-[#D8D4CB] text-[#52525B] hover:border-[#18181B]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: dot.hex,
                        border: `1px solid ${dot.border}`,
                      }}
                    />
                    <span>{dot.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Secondary Attribute Selects */}
          <div className="pt-2 border-t border-[#F0EDE6] grid grid-cols-2 sm:grid-cols-3 gap-2 min-w-0">
            <label className="space-y-0.5 min-w-0 block">
              <span className="block text-[9.5px] font-semibold text-[#71717A]">物料</span>
              <select
                value={filters.material || 'all'}
                onChange={(e) => handleFieldChange('material', e.target.value)}
                className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
              >
                <option value="all">全部物料</option>
                {MATERIAL_OPTIONS.map((mat) => (
                  <option key={mat} value={mat}>
                    {mat}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-0.5 min-w-0 block">
              <span className="block text-[9.5px] font-semibold text-[#71717A]">預留標記</span>
              <select
                value={filters.reservedState || 'all'}
                onChange={(e) => handleFieldChange('reservedState', e.target.value)}
                className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
              >
                <option value="all">全部單品</option>
                <option value="reserved">已設預留標記</option>
                <option value="unreserved">未設預留標記</option>
              </select>
            </label>

            {showTripMembershipFilter && (
              <label className="space-y-0.5 min-w-0 block col-span-2 sm:col-span-1">
                <span className="block text-[9.5px] font-semibold text-[#71717A] truncate">
                  {tripName ? `旅行櫃：${tripName}` : '旅行衣櫃狀態'}
                </span>
                <select
                  value={filters.tripMembership || 'all'}
                  onChange={(e) => handleFieldChange('tripMembership', e.target.value)}
                  className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
                >
                  <option value="all">全部單品</option>
                  <option value="in_trip">已加入當前旅行櫃</option>
                  <option value="not_in_trip">未加入當前旅行櫃</option>
                </select>
              </label>
            )}
          </div>
        </div>
      )}

      {isOpen && !enableWardrobeMode && (
        <div
          className={`w-full max-w-full min-w-0 overflow-x-hidden bg-white border border-[#E2DFD7] grid gap-2 animate-editorial-in ${
            compact ? 'p-2 grid-cols-2' : 'p-2.5 grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {/* Temperature Bucket */}
          <label className="space-y-0.5 min-w-0 block">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">溫度區間</span>
            <select
              value={filters.tempBucket || 'all'}
              onChange={(e) => handleFieldChange('tempBucket', e.target.value)}
              className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              {TEMP_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Color Family */}
          <label className="space-y-0.5 min-w-0 block">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">顏色</span>
            <select
              value={filters.colorFamily || 'all'}
              onChange={(e) => handleFieldChange('colorFamily', e.target.value)}
              className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              {COLOR_FAMILY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Material */}
          <label className="space-y-0.5 min-w-0 block">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">物料</span>
            <select
              value={filters.material || 'all'}
              onChange={(e) => handleFieldChange('material', e.target.value)}
              className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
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
          <label className="space-y-0.5 min-w-0 block">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">厚薄</span>
            <select
              value={filters.thickness || 'all'}
              onChange={(e) => handleFieldChange('thickness', e.target.value)}
              className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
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
          <label className="space-y-0.5 min-w-0 block">
            <span className="block text-[9.5px] font-semibold text-[#71717A]">預留標記</span>
            <select
              value={filters.reservedState || 'all'}
              onChange={(e) => handleFieldChange('reservedState', e.target.value)}
              className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
            >
              <option value="all">全部單品</option>
              <option value="reserved">已設預留標記</option>
              <option value="unreserved">未設預留標記</option>
            </select>
          </label>

          {/* Trip Membership */}
          {showTripMembershipFilter && (
            <label className="space-y-0.5 min-w-0 block">
              <span className="block text-[9.5px] font-semibold text-[#71717A] truncate">
                {tripName ? `旅行櫃：${tripName}` : '旅行衣櫃狀態'}
              </span>
              <select
                value={filters.tripMembership || 'all'}
                onChange={(e) => handleFieldChange('tripMembership', e.target.value)}
                className="w-full min-w-0 max-w-full px-1.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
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
