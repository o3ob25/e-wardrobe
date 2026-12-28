import React, { useState, useMemo } from 'react';
import {
  X,
  Plus,
  Check,
  Search,
  Edit3,
  Trash2,
  FileText,
  FileJson,
  CalendarCheck2,
  ClipboardCheck,
  Sparkles,
} from 'lucide-react';
import { CATEGORIES } from '../data/defaultWardrobe';
import { findItemByCodeOrId, normalizeItemCode } from '../utils/itemMeta';
import {
  AI_WORN_OCCASION_OPTIONS,
  AI_WORN_RATING_OPTIONS,
  getAiWornRatingMeta,
  getTodayDateStr,
  sortAiWornEntries,
  formatEntryWeather,
  buildAiWornMarkdown,
  buildAiWornSafeJson,
} from '../utils/aiWornLibrary';
import GarmentIllustration from './GarmentIllustration';

function AiWornFormModal({
  items = [],
  weather = null,
  initialEntry = null,
  onSave,
  onClose,
}) {
  const isEditing = Boolean(initialEntry?.id);
  const [selectedCodes, setSelectedCodes] = useState(
    () => initialEntry?.itemCodes || []
  );
  const [wornDate, setWornDate] = useState(
    () => initialEntry?.wornDate || getTodayDateStr()
  );
  const [tempC, setTempC] = useState(() =>
    initialEntry?.tempC !== null && initialEntry?.tempC !== undefined
      ? String(initialEntry.tempC)
      : weather?.temp !== undefined && weather?.temp !== null
      ? String(weather.temp)
      : ''
  );
  const [humidity, setHumidity] = useState(() =>
    initialEntry?.humidity !== null && initialEntry?.humidity !== undefined
      ? String(initialEntry.humidity)
      : weather?.humidity !== undefined && weather?.humidity !== null
      ? String(weather.humidity)
      : ''
  );
  const [weatherText, setWeatherText] = useState(
    () => initialEntry?.weatherText || weather?.cityName || ''
  );
  const [occasion, setOccasion] = useState(() => initialEntry?.occasion || '');
  const [rating, setRating] = useState(() => initialEntry?.rating || 'favorite');
  const [note, setNote] = useState(() => initialEntry?.note || '');
  const [aiSuggestable, setAiSuggestable] = useState(() =>
    typeof initialEntry?.aiSuggestable === 'boolean'
      ? initialEntry.aiSuggestable
      : (initialEntry?.rating || 'favorite') !== 'avoid'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCat, setActiveCat] = useState('全部');

  const handleRatingChange = (nextRating) => {
    setRating(nextRating);
    if (nextRating === 'avoid') {
      setAiSuggestable(false);
    } else if (rating === 'avoid') {
      setAiSuggestable(true);
    }
  };

  const toggleItemCode = (code) => {
    if (!code) return;
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCat !== '全部' && item.category !== activeCat) return false;
      if (!q) return true;
      const hay = `${item.item_code || ''} ${item.brand || ''} ${item.name} ${item.category} ${item.color || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, activeCat, searchQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedCodes.length === 0) return;
    onSave({
      ...(initialEntry || {}),
      itemCodes: selectedCodes,
      wornDate: wornDate || getTodayDateStr(),
      tempC: tempC.trim() === '' ? null : Number(tempC),
      humidity: humidity.trim() === '' ? null : Number(humidity),
      weatherText: weatherText.trim(),
      occasion: occasion.trim(),
      rating,
      note: note.trim(),
      aiSuggestable,
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? '編輯實穿紀錄' : '記錄實穿'}
        className="w-full max-w-3xl bg-[#F6F5F2] border border-[#18181B] shadow-float h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              AI WORN ENTRY // {isEditing ? 'EDIT' : 'QUICK LOG'}
            </p>
            <h4 className="text-sm sm:text-base font-bold text-[#18181B]">
              {isEditing ? '編輯實穿紀錄' : '＋ 記錄實穿'}
            </h4>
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

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-scroll [scrollbar-gutter:stable] p-4 sm:p-5 space-y-4 min-h-0">
          {/* Meta Fields */}
          <div className="bg-white border border-[#E2DFD7] p-3.5 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="block text-[10.5px] font-semibold text-[#52525B]">
                  實穿日期
                </span>
                <input
                  type="date"
                  value={wornDate}
                  onChange={(e) => setWornDate(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[10.5px] font-semibold text-[#52525B]">
                  氣溫 (°C)
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={tempC}
                  onChange={(e) => setTempC(e.target.value)}
                  placeholder="例：18"
                  className="w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[10.5px] font-semibold text-[#52525B]">
                  濕度 (%)
                </span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={humidity}
                  onChange={(e) => setHumidity(e.target.value)}
                  placeholder="例：65"
                  className="w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[10.5px] font-semibold text-[#52525B]">
                  地點／天氣簡述
                </span>
                <input
                  type="text"
                  value={weatherText}
                  onChange={(e) => setWeatherText(e.target.value)}
                  placeholder="例：屯門／陰天"
                  className="w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </label>
            </div>

            {/* Occasion */}
            <div className="space-y-1">
              <span className="block text-[10.5px] font-semibold text-[#52525B]">
                場合（可選）
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {AI_WORN_OCCASION_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setOccasion((prev) => (prev === opt ? '' : opt))}
                    className={`px-2.5 py-1 border text-[11px] font-medium transition-colors ${
                      occasion === opt
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Rating + AI Suggestable */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <span className="block text-[10.5px] font-semibold text-[#52525B]">
                  評價標籤
                </span>
                <div className="inline-flex border border-[#E2DFD7] bg-[#F6F5F2] p-0.5 gap-0.5">
                  {AI_WORN_RATING_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleRatingChange(opt.id)}
                      className={`px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                        rating === opt.id
                          ? opt.activeBtnClass
                          : 'bg-transparent border-transparent text-[#52525B] hover:text-[#18181B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={aiSuggestable}
                  onChange={(e) => setAiSuggestable(e.target.checked)}
                  className="accent-[#9A5B32] w-3.5 h-3.5"
                />
                <span className="text-[11px] font-semibold text-[#18181B]">
                  AI 可參考
                </span>
              </label>
            </div>

            {/* Note */}
            <label className="block space-y-1">
              <span className="block text-[10.5px] font-semibold text-[#52525B]">
                實穿備註（可選）
              </span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例：12°C 剛好、對鞋行全日都好行"
                className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
              />
            </label>
          </div>

          {/* Garment Selector */}
          <div className="bg-white border border-[#E2DFD7] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#18181B]">
                勾選實穿單品（已選{' '}
                <span className="font-mono text-[#9A5B32] tabular-nums">
                  {selectedCodes.length}
                </span>{' '}
                件）
              </span>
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

            {selectedCodes.length > 0 && (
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
                      {g && <span className="truncate max-w-[120px]">{g.name}</span>}
                      <X className="w-3 h-3 shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋短 ID（如 OUT-004、TOP-027）或名稱..."
                  className="w-full pl-8 pr-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCat(cat)}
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
            {isEditing ? '儲存修改' : '儲存實穿紀錄'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AiWornLibraryModal({
  entries = [],
  items = [],
  weather = null,
  onSaveEntry,
  onDeleteEntry,
  onToggleAiSuggestable,
  onMarkWornToday,
  onNotify,
  onClose,
}) {
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'favorite' | 'suggestable'
  const [editingEntry, setEditingEntry] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [copiedMode, setCopiedMode] = useState(''); // '' | 'md' | 'json'

  const sortedEntries = useMemo(() => sortAiWornEntries(entries), [entries]);

  const counts = useMemo(
    () => ({
      all: sortedEntries.length,
      favorite: sortedEntries.filter((e) => e.rating === 'favorite').length,
      suggestable: sortedEntries.filter(
        (e) => e.aiSuggestable && e.rating !== 'avoid'
      ).length,
    }),
    [sortedEntries]
  );

  const visibleEntries = useMemo(() => {
    if (filterTab === 'favorite') {
      return sortedEntries.filter((e) => e.rating === 'favorite');
    }
    if (filterTab === 'suggestable') {
      return sortedEntries.filter((e) => e.aiSuggestable && e.rating !== 'avoid');
    }
    return sortedEntries;
  }, [sortedEntries, filterTab]);

  const copyText = async (text, mode, label) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedMode(mode);
      onNotify?.(`已複製「AI 實穿庫」${label}給 AI Muse`);
      setTimeout(() => setCopiedMode(''), 2000);
    } catch {
      onNotify?.('複製失敗，請檢查瀏覽器剪貼簿權限', 'error');
    }
  };

  const handleCopyMarkdown = () => {
    const md = buildAiWornMarkdown(sortedEntries, items);
    copyText(md, 'md', 'Markdown 清單');
  };

  const handleCopyJson = () => {
    const jsonText = buildAiWornSafeJson(sortedEntries, items);
    copyText(jsonText, 'json', 'JSON 資料');
  };

  const handleFormSave = (data) => {
    onSaveEntry?.(data);
    setShowForm(false);
    setEditingEntry(null);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 實穿庫"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-[#F6F5F2] border border-[#18181B] shadow-float h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh] flex flex-col overflow-hidden animate-editorial-in"
      >
        {/* Fixed Header */}
        <div className="px-4 sm:px-6 py-3 bg-white border-b border-[#E2DFD7] flex flex-col gap-2.5 shrink-0">
          {/* Row 1: Title + Mobile Close */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
                AI WORN LIBRARY // 實穿參考庫 × AI Muse 匯出
              </p>
              <h3 className="text-base font-bold text-[#18181B]">AI 實穿庫</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉 AI 實穿庫"
              className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Row 2: Filter Tabs + Primary Actions */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            <div className="inline-flex border border-[#E2DFD7] bg-[#F6F5F2] p-0.5 w-full md:w-auto overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: '全部', count: counts.all },
                { id: 'favorite', label: '推薦再着', count: counts.favorite },
                { id: 'suggestable', label: 'AI 可參考', count: counts.suggestable },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`flex-1 md:flex-initial px-2.5 sm:px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap text-center ${
                    filterTab === tab.id
                      ? tab.id === 'favorite'
                        ? 'bg-[#9A5B32] text-white'
                        : 'bg-[#18181B] text-white'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="ml-1 tabular-nums">({tab.count})</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setShowForm(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#9A5B32] hover:bg-[#7C4421] text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>記錄實穿</span>
              </button>

              <button
                type="button"
                onClick={handleCopyMarkdown}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 border text-xs font-semibold transition-colors whitespace-nowrap ${
                  copiedMode === 'md'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-[#18181B] text-white border-[#18181B] hover:bg-[#9A5B32]'
                }`}
              >
                {copiedMode === 'md' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>一鍵複製給 AI Muse (Markdown)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyJson}
                className={`inline-flex items-center gap-1 px-2 py-1.5 border text-xs font-semibold transition-colors whitespace-nowrap ${
                  copiedMode === 'json'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-[#F4EAE2] text-[#7C4421] border-[#9A5B32]/40 hover:bg-[#9A5B32] hover:text-white'
                }`}
              >
                {copiedMode === 'json' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <FileJson className="w-3.5 h-3.5" />
                )}
                <span>JSON</span>
              </button>
            </div>
          </div>
        </div>

        {/* Independently Scrolling Body */}
        <div className="flex-1 overflow-y-scroll [scrollbar-gutter:stable] p-4 sm:p-6 min-h-0">
          {visibleEntries.length === 0 ? (
            <div className="py-14 px-6 text-center bg-white border border-dashed border-[#D8D4CB] space-y-3">
              <ClipboardCheck className="w-7 h-7 text-[#9A5B32] mx-auto opacity-80" />
              <div>
                <p className="text-sm font-bold text-[#18181B] mb-1">
                  {filterTab === 'favorite'
                    ? '尚未有標記為「推薦再着」的實穿紀錄'
                    : filterTab === 'suggestable'
                    ? '尚未有開啟「AI 可參考」的實穿紀錄'
                    : 'AI 實穿庫目前未有任何紀錄'}
                </p>
                <p className="text-xs text-[#71717A] max-w-md mx-auto">
                  點擊上方「＋ 記錄實穿」快速勾選今日着過嘅單品，或由「視覺穿搭畫布」／「穿搭簿」直接存入。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setShowForm(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>記錄第一套實穿</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleEntries.map((entry) => {
                const ratingMeta = getAiWornRatingMeta(entry.rating);
                const resolvedItems = (entry.itemCodes || []).map((code) => ({
                  code,
                  garment: findItemByCodeOrId(items, code),
                }));
                return (
                  <article
                    key={entry.id}
                    className="bg-white border border-[#E2DFD7] flex flex-col overflow-hidden shadow-[0_1px_0_rgba(24,24,27,0.03)]"
                  >
                    {/* Card Header */}
                    <div className="px-3 pt-3 pb-2 border-b border-[#F0EDE6] flex items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-[#18181B] tabular-nums">
                            {entry.wornDate}
                          </span>
                          <span className="px-1.5 py-0.2 bg-[#F6F5F2] border border-[#E2DFD7] text-[10px] font-mono text-[#52525B] tabular-nums">
                            已着 {entry.wearCount} 次
                          </span>
                        </div>
                        <p className="text-[10px] text-[#71717A] font-mono tabular-nums">
                          最後實穿：{entry.lastWornDate}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 border text-[10px] font-semibold whitespace-nowrap shrink-0 ${ratingMeta.badgeClass}`}
                      >
                        {ratingMeta.label}
                      </span>
                    </div>

                    {/* Weather & Occasion */}
                    <div className="px-3 pt-2 flex items-center gap-1.5 flex-wrap text-[10.5px]">
                      <span className="px-1.5 py-0.5 bg-[#FAF9F6] border border-[#E2DFD7] font-mono text-[#52525B]">
                        {formatEntryWeather(entry)}
                      </span>
                      {entry.occasion && (
                        <span className="px-1.5 py-0.5 bg-[#EFECE5] text-[#18181B] font-medium">
                          {entry.occasion}
                        </span>
                      )}
                    </div>

                    {/* Garment List */}
                    <div className="p-3 space-y-1.5 flex-1">
                      <div className="space-y-1.5">
                        {resolvedItems.map(({ code, garment }) => (
                          <div
                            key={code}
                            className="flex items-center gap-2 p-1 bg-[#FAF9F6] border border-[#F0EDE6]"
                          >
                            <div className="w-8 h-8 bg-white border border-[#E2DFD7] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                              {garment?.mainImage ? (
                                <img
                                  src={garment.mainImage}
                                  alt={garment.name}
                                  loading="lazy"
                                  className="max-w-full max-h-full object-contain"
                                />
                              ) : garment ? (
                                <GarmentIllustration
                                  item={garment}
                                  className="w-full h-full"
                                />
                              ) : (
                                <span className="text-[9px] text-[#A1A1AA]">?</span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-mono text-[9.5px] font-semibold text-[#9A5B32] leading-tight">
                                {code}
                              </p>
                              <p className="text-[11px] text-[#18181B] truncate">
                                {garment ? garment.name : '（已刪除單品）'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      {entry.note && (
                        <p className="text-[11px] text-[#52525B] bg-[#F6F5F2] px-2 py-1.5 leading-relaxed">
                          {entry.note}
                        </p>
                      )}
                    </div>

                    {/* Card Footer Actions */}
                    <div className="px-3 pb-3 pt-2 border-t border-[#F0EDE6] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleAiSuggestable?.(entry.id)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 border text-[10.5px] font-semibold transition-colors ${
                            entry.aiSuggestable
                              ? 'bg-[#F4EAE2] border-[#9A5B32]/45 text-[#7C4421]'
                              : 'bg-[#FAF9F6] border-[#D8D4CB] text-[#71717A]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{entry.aiSuggestable ? 'AI 可參考' : '暫不參考'}</span>
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry(entry);
                              setShowForm(true);
                            }}
                            title="編輯紀錄"
                            className="p-1 text-[#52525B] hover:text-[#18181B] border border-[#E2DFD7] hover:border-[#18181B]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry?.(entry.id)}
                            title="刪除紀錄"
                            className="p-1 text-[#71717A] hover:text-red-600 border border-[#E2DFD7] hover:border-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onMarkWornToday?.(entry.id)}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                      >
                        <CalendarCheck2 className="w-3.5 h-3.5" />
                        <span>今日又着咗</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showForm && (
        <AiWornFormModal
          items={items}
          weather={weather}
          initialEntry={editingEntry}
          onSave={handleFormSave}
          onClose={() => {
            setShowForm(false);
            setEditingEntry(null);
          }}
        />
      )}
    </div>
  );
}
