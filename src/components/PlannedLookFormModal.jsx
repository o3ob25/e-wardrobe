import React, { useState, useMemo } from 'react';
import { X, Check, Search, CalendarDays } from 'lucide-react';
import { CATEGORIES } from '../data/defaultWardrobe';
import { getSubCategoriesForMain } from '../utils/taxonomy';
import { findItemByCodeOrId, normalizeItemCode } from '../utils/itemMeta';
import { getLocalDateStr } from '../utils/plannedLooks';
import GarmentIllustration from './GarmentIllustration';

export default function PlannedLookFormModal({
  items = [],
  weather = null,
  initialEntry = null,
  initialItemCodes = [],
  fromCanvas = false,
  onSave,
  onClose,
}) {
  const todayStr = getLocalDateStr(0);
  const tomorrowStr = getLocalDateStr(1);
  const isEdit = Boolean(initialEntry && initialEntry.id);

  const [targetDate, setTargetDate] = useState(() =>
    isEdit ? initialEntry.targetDate || tomorrowStr : tomorrowStr
  );
  const [title, setTitle] = useState(() => (isEdit ? initialEntry.title || '' : ''));
  const [note, setNote] = useState(() => (isEdit ? initialEntry.note || '' : ''));
  const [selectedCodes, setSelectedCodes] = useState(() => {
    const raw = isEdit
      ? Array.isArray(initialEntry.itemCodes)
        ? initialEntry.itemCodes
        : []
      : Array.isArray(initialItemCodes)
      ? initialItemCodes
      : [];
    return [...raw];
  });
  const [showPicker, setShowPicker] = useState(isEdit || !fromCanvas);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCat, setActiveCat] = useState('全部');
  const [activeSubCat, setActiveSubCat] = useState('全部');

  const subCatOptions = useMemo(
    () => (activeCat === '全部' ? [] : getSubCategoriesForMain(activeCat)),
    [activeCat]
  );

  const memoPlaceholder =
    weather?.temp !== undefined
      ? `例如：同邊個出街／場合／${weather.cityName || '屯門'} ${weather.temp}°C 備註`
      : '例如：同邊個出街／場合／天氣備註';

  const modalTitle = isEdit
    ? '編輯預訂裝束'
    : fromCanvas
    ? '存為預訂裝束'
    : '新增預訂裝束';

  const toggleItemCode = (code) => {
    if (!code) return;
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (Array.isArray(items) ? items : []).filter((item) => {
      if (!item) return false;
      if (activeCat !== '全部' && item.category !== activeCat) return false;
      if (activeCat !== '全部' && activeSubCat !== '全部' && item.sub_category !== activeSubCat) {
        return false;
      }
      if (!q) return true;
      const hay = `${item.item_code || ''} ${item.brand || ''} ${item.name || ''} ${item.category || ''} ${item.sub_category || ''} ${item.color || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, activeCat, activeSubCat, searchQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedCodes.length === 0) return;
    onSave?.({
      targetDate: targetDate || tomorrowStr,
      title: title.trim(),
      itemCodes: selectedCodes,
      note: note.trim(),
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-x-hidden"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={modalTitle}
        className={`w-full max-w-full ${
          showPicker
            ? 'sm:max-w-3xl h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh]'
            : 'sm:max-w-lg max-h-[90dvh]'
        } bg-[#F6F5F2] border border-[#18181B] shadow-float flex flex-col overflow-hidden animate-editorial-in`}
      >
        {/* Fixed Header */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              {isEdit ? 'PLANNED LOOK // 編輯預訂裝束' : 'PLANNED LOOK // 預訂裝束'}
            </p>
            <h3 className="text-sm sm:text-base font-bold text-[#18181B]">
              {modalTitle}
            </h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              {isEdit
                ? '更新目標日期、單品或 Memo，並同步更新對應的穿搭歷史'
                : '為指定日期暫存配搭，新增後將自動同步攝入穿搭歷史'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 w-full max-w-full overflow-y-scroll overflow-x-hidden [scrollbar-gutter:stable] touch-pan-y overscroll-contain p-4 sm:p-5 space-y-4 min-h-0">
          {/* Date, Title & Memo */}
          <div className="bg-white border border-[#E2DFD7] p-3.5 space-y-3 min-w-0 w-full max-w-full">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5 text-[#9A5B32]" />
                  <span>目標日期</span>
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setTargetDate(todayStr)}
                    className={`px-2 py-0.5 border text-[10.5px] font-medium transition-colors ${
                      targetDate === todayStr
                        ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                        : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                    }`}
                  >
                    今日
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetDate(tomorrowStr)}
                    className={`px-2 py-0.5 border text-[10.5px] font-medium transition-colors ${
                      targetDate === tomorrowStr
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                    }`}
                  >
                    明日
                  </button>
                </div>
              </div>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-mono"
              />
            </div>

            <label className="block space-y-1 min-w-0">
              <span className="block text-[11px] font-semibold text-[#18181B]">
                標題
                <span className="text-[10px] font-normal text-[#71717A] ml-1">選填</span>
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：除夕聚餐、星期一見客"
                className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
              />
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="block text-[11px] font-semibold text-[#18181B]">
                Memo（備註）
                <span className="text-[10px] font-normal text-[#71717A] ml-1">選填</span>
              </span>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={memoPlaceholder}
                className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs resize-none"
              />
            </label>
          </div>

          {/* Selected Garments + Optional Picker */}
          <div className="bg-white border border-[#E2DFD7] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#18181B]">
                已選單品（
                <span className="font-mono text-[#9A5B32] tabular-nums">
                  {selectedCodes.length}
                </span>{' '}
                件）
              </span>
              <div className="flex items-center gap-2">
                {fromCanvas && (
                  <button
                    type="button"
                    onClick={() => setShowPicker((v) => !v)}
                    className="text-[10.5px] font-medium text-[#52525B] hover:text-[#18181B] underline underline-offset-2"
                  >
                    {showPicker ? '收起單品清單' : '增減單品'}
                  </button>
                )}
                {selectedCodes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCodes([])}
                    className="text-[10.5px] text-[#9A5B32] hover:text-[#18181B] underline underline-offset-2"
                  >
                    清除已選
                  </button>
                )}
              </div>
            </div>

            {selectedCodes.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedCodes.map((code) => {
                  const g = findItemByCodeOrId(items, code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleItemCode(code)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/40 text-[10.5px] text-[#7C4421]"
                    >
                      <span className="font-mono font-semibold">{code}</span>
                      {g && <span className="truncate max-w-[130px]">{g.name}</span>}
                      <X className="w-3 h-3 shrink-0" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-[#A1A1AA]">
                請於下方勾選至少一件單品。
              </p>
            )}

            {showPicker && (
              <div className="pt-2 border-t border-[#F0EDE6] space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜尋短 ID（如 OUT-004、TOP-027）或名稱..."
                    className="w-full pl-8 pr-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setActiveCat(cat);
                        setActiveSubCat('全部');
                      }}
                      className={`px-2 py-0.5 border text-[10.5px] font-medium whitespace-nowrap ${
                        activeCat === cat
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#52525B] border-[#E2DFD7] hover:border-[#18181B]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {activeCat !== '全部' && subCatOptions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {['全部', ...subCatOptions].map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setActiveSubCat(sub)}
                        className={`px-2 py-0.5 border text-[10px] font-medium whitespace-nowrap ${
                          activeSubCat === sub
                            ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                            : 'bg-[#FAF9F6] text-[#52525B] border-[#E2DFD7] hover:border-[#9A5B32]'
                        }`}
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
                  {filteredItems.map((item) => {
                    const code = normalizeItemCode(item.item_code) || item.id;
                    const isSelected = selectedCodes.includes(code);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItemCode(code)}
                        className={`text-left border p-1.5 transition-colors flex flex-col gap-1 ${
                          isSelected
                            ? 'border-[#9A5B32] bg-[#FFFDF9] ring-1 ring-[#9A5B32]/40'
                            : 'border-[#E2DFD7] bg-white hover:border-[#18181B]'
                        }`}
                      >
                        <div className="relative aspect-square bg-[#FAF9F6] flex items-center justify-center p-1.5 overflow-hidden">
                          {item.mainImage ? (
                            <img
                              src={item.mainImage}
                              alt={item.name}
                              loading="lazy"
                              className="max-w-full max-h-full object-contain"
                            />
                          ) : (
                            <GarmentIllustration item={item} className="w-4/5 h-4/5" />
                          )}
                          {isSelected && (
                            <span className="absolute top-1 right-1 w-4 h-4 bg-[#9A5B32] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[9.5px] font-semibold text-[#9A5B32] truncate">
                          {code}
                        </p>
                        <p className="text-[10.5px] font-medium text-[#18181B] line-clamp-1">
                          {item.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-[#E2DFD7] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:border-[#18181B]"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={selectedCodes.length === 0}
            className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
          >
            {isEdit ? '儲存變更' : '儲存預訂裝束'}
          </button>
        </div>
      </form>
    </div>
  );
}
