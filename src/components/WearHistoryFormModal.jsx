import React, { useState, useMemo } from 'react';
import {
  X,
  Check,
  Search,
  History,
  AlertTriangle,
  CloudSun,
  Trash2,
} from 'lucide-react';
import { CATEGORIES } from '../data/defaultWardrobe';
import { getSubCategoriesForMain } from '../utils/taxonomy';
import { findItemByCodeOrId, normalizeItemCode } from '../utils/itemMeta';
import { getLocalDateStr } from '../utils/plannedLooks';
import {
  getLocalTodayDateStr,
  getWearHistoryIncompleteWarning,
  normalizePeopleTags,
} from '../utils/wearHistory';
import GarmentIllustration from './GarmentIllustration';
import WearHistoryMetaInputs from './WearHistoryMetaInputs';

const MODE_META = {
  canvas: {
    eyebrow: 'WEAR HISTORY // 畫布記入歷史',
    title: '記入穿搭歷史',
    subtitle: '記錄今天或過往實穿單品、天氣與備註（不設評分）',
    submitLabel: '確認記入歷史',
  },
  planned: {
    eyebrow: 'WEAR HISTORY // 預訂裝束記入歷史',
    title: '將預訂裝束記入歷史',
    subtitle: '記錄實穿日期、天氣與備註，可選擇保留或移走原卡片',
    submitLabel: '確認記入歷史',
  },
  daily: {
    eyebrow: 'WEAR HISTORY // 日常穿搭記入歷史',
    title: '將日常穿搭記入歷史',
    subtitle: '複製此套裝至穿搭歷史（不會移除原日常穿搭）',
    submitLabel: '確認記入歷史',
  },
  backfill: {
    eyebrow: 'WEAR HISTORY // 補記歷史',
    title: '補記穿搭歷史',
    subtitle: '選擇過往或今日日期與單品，直接新增歷史紀錄',
    submitLabel: '新增歷史紀錄',
  },
  edit: {
    eyebrow: 'WEAR HISTORY // 編輯紀錄',
    title: '編輯穿搭歷史',
    subtitle: '更新此筆紀錄的日期、天氣、單品或備註',
    submitLabel: '儲存變更',
  },
};

function buildLiveWeatherPrefill(weather) {
  if (!weather || typeof weather !== 'object') {
    return { tempC: '', humidity: '', weatherText: '' };
  }
  const tempC =
    weather.temp !== undefined && weather.temp !== null && Number.isFinite(Number(weather.temp))
      ? String(weather.temp)
      : '';
  const humidity =
    weather.humidity !== undefined &&
    weather.humidity !== null &&
    Number.isFinite(Number(weather.humidity))
      ? String(weather.humidity)
      : '';
  const weatherText = [weather.cityName, weather.condition].filter(Boolean).join(' ').trim();
  return { tempC, humidity, weatherText };
}

export default function WearHistoryFormModal({
  mode = 'backfill',
  items = [],
  weather = null,
  knownPeople = [],
  initialEntry = null,
  initialItemCodes = [],
  initialNote = '',
  plannedLookTitle = '',
  onSave,
  onClose,
}) {
  const meta = MODE_META[mode] || MODE_META.backfill;
  const todayStr = getLocalTodayDateStr();
  const yesterdayStr = getLocalDateStr(-1);
  const twoDaysAgoStr = getLocalDateStr(-2);

  const isEdit = mode === 'edit' && initialEntry;
  const livePrefill = useMemo(() => buildLiveWeatherPrefill(weather), [weather]);

  const [wornDate, setWornDate] = useState(() =>
    isEdit ? initialEntry.wornDate || todayStr : todayStr
  );
  const [tempC, setTempC] = useState(() => {
    if (isEdit) {
      return initialEntry.tempC !== null && initialEntry.tempC !== undefined
        ? String(initialEntry.tempC)
        : '';
    }
    return livePrefill.tempC;
  });
  const [humidity, setHumidity] = useState(() => {
    if (isEdit) {
      return initialEntry.humidity !== null && initialEntry.humidity !== undefined
        ? String(initialEntry.humidity)
        : '';
    }
    return livePrefill.humidity;
  });
  const [weatherText, setWeatherText] = useState(() => {
    if (isEdit) return initialEntry.weatherText || '';
    return livePrefill.weatherText;
  });
  const [location, setLocation] = useState(() =>
    isEdit ? initialEntry.location || '' : ''
  );
  const [people, setPeople] = useState(() =>
    isEdit ? normalizePeopleTags(initialEntry.people) : []
  );
  const [note, setNote] = useState(() =>
    isEdit ? initialEntry.note || '' : String(initialNote || '')
  );
  const [selectedCodes, setSelectedCodes] = useState(() => {
    const raw = isEdit
      ? Array.isArray(initialEntry.itemCodes)
        ? initialEntry.itemCodes
        : []
      : Array.isArray(initialItemCodes)
      ? initialItemCodes
      : [];
    const seen = new Set();
    const out = [];
    for (const c of raw) {
      const norm = normalizeItemCode(c) || String(c || '').trim().toUpperCase();
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        out.push(norm);
      }
    }
    return out;
  });
  const [removePlannedLook, setRemovePlannedLook] = useState(false);

  const [showPicker, setShowPicker] = useState(mode === 'backfill' || mode === 'edit');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCat, setActiveCat] = useState('全部');
  const [activeSubCat, setActiveSubCat] = useState('全部');

  const subCatOptions = useMemo(
    () => (activeCat === '全部' ? [] : getSubCategoriesForMain(activeCat)),
    [activeCat]
  );

  const resolvedSelected = useMemo(
    () =>
      selectedCodes.map((code) => ({
        code,
        garment: findItemByCodeOrId(items, code) || null,
      })),
    [selectedCodes, items]
  );

  const incompleteWarning = useMemo(() => {
    const validGarments = resolvedSelected.map((r) => r.garment).filter(Boolean);
    return getWearHistoryIncompleteWarning(validGarments);
  }, [resolvedSelected]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (Array.isArray(items) ? items : []).filter((item) => {
      if (!item) return false;
      if (activeCat !== '全部' && item.category !== activeCat) return false;
      if (activeCat !== '全部' && activeSubCat !== '全部' && item.sub_category !== activeSubCat) {
        return false;
      }
      if (!q) return true;
      const tagsText = Array.isArray(item.tags) ? item.tags.join(' ') : '';
      const hay = `${item.item_code || ''} ${item.brand || ''} ${item.name || ''} ${item.category || ''} ${item.sub_category || ''} ${item.color || ''} ${tagsText}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, activeCat, activeSubCat, searchQuery]);

  const toggleItemCode = (code) => {
    const norm = normalizeItemCode(code) || String(code || '').trim().toUpperCase();
    if (!norm) return;
    setSelectedCodes((prev) =>
      prev.includes(norm) ? prev.filter((c) => c !== norm) : [...prev, norm]
    );
  };

  const handleApplyLiveWeather = () => {
    setTempC(livePrefill.tempC);
    setHumidity(livePrefill.humidity);
    setWeatherText(livePrefill.weatherText);
  };

  const handleClearWeather = () => {
    setTempC('');
    setHumidity('');
    setWeatherText('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedCodes.length === 0) return;
    onSave?.(
      {
        wornDate: wornDate || todayStr,
        itemCodes: selectedCodes,
        tempC: tempC.trim() === '' ? null : Number(tempC),
        humidity: humidity.trim() === '' ? null : Number(humidity),
        weatherText: weatherText.trim(),
        location: location.trim(),
        people: normalizePeopleTags(people),
        note: note.trim(),
      },
      { removePlannedLook: Boolean(plannedLookTitle) && removePlannedLook }
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[65] bg-[#18181B]/65 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-x-hidden"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={meta.title}
        className={`w-full max-w-full ${
          showPicker
            ? 'sm:max-w-3xl h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh]'
            : 'sm:max-w-lg max-h-[90dvh]'
        } bg-[#F6F5F2] border border-[#18181B] shadow-float flex flex-col overflow-hidden animate-editorial-in`}
      >
        {/* Fixed Header */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex items-start justify-between gap-2 shrink-0 min-w-0">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32] break-words">
              {meta.eyebrow}
            </p>
            <h3 className="text-sm sm:text-base font-bold text-[#18181B] truncate">
              {meta.title}
            </h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              {meta.subtitle}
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

        {/* Independently Scrollable Body */}
        <div className="flex-1 min-h-0 w-full max-w-full overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain p-4 sm:p-5 space-y-4">
          {/* Non-blocking incomplete core-slot warning */}
          {incompleteWarning && (
            <div className="flex items-start gap-2 px-3 py-2 bg-amber-50 border border-amber-300 text-amber-900 text-xs leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="min-w-0 break-words">{incompleteWarning}</span>
            </div>
          )}

          {/* Date, Weather & Note */}
          <div className="bg-white border border-[#E2DFD7] p-3.5 space-y-3 min-w-0 w-full">
            {/* Worn Date */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                  <History className="w-3.5 h-3.5 text-[#9A5B32]" />
                  <span>實穿日期</span>
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  {[
                    { label: '今日', value: todayStr },
                    { label: '尋日', value: yesterdayStr },
                    { label: '前日', value: twoDaysAgoStr },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setWornDate(opt.value)}
                      className={`px-2 py-0.5 border text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                        wornDate === opt.value
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="date"
                required
                value={wornDate}
                onChange={(e) => setWornDate(e.target.value)}
                className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-mono"
              />
            </div>

            {/* Weather Row (optional & editable) */}
            <div className="space-y-1.5 pt-1 border-t border-[#F0EDE6] min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                  <CloudSun className="w-3.5 h-3.5 text-[#9A5B32]" />
                  <span>當日天氣（選填）</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleApplyLiveWeather}
                    className="text-[10.5px] text-[#9A5B32] hover:text-[#18181B] underline underline-offset-2 whitespace-nowrap"
                  >
                    帶入目前天氣
                  </button>
                  {(tempC !== '' || humidity !== '' || weatherText !== '') && (
                    <button
                      type="button"
                      onClick={handleClearWeather}
                      className="text-[10.5px] text-[#71717A] hover:text-red-600 inline-flex items-center gap-0.5 whitespace-nowrap"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                      <span>清空</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 min-w-0 w-full">
                <div className="min-w-0">
                  <label className="block text-[10px] text-[#71717A] mb-0.5">氣溫 (°C)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="-40"
                    max="60"
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    placeholder="例如：18"
                    className="w-full min-w-0 max-w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[10px] text-[#71717A] mb-0.5">濕度 (%)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={humidity}
                    onChange={(e) => setHumidity(e.target.value)}
                    placeholder="例如：70"
                    className="w-full min-w-0 max-w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 min-w-0">
                  <label className="block text-[10px] text-[#71717A] mb-0.5">天氣／地區</label>
                  <input
                    type="text"
                    value={weatherText}
                    onChange={(e) => setWeatherText(e.target.value)}
                    placeholder="例如：屯門 多雲"
                    className="w-full min-w-0 max-w-full px-2 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                </div>
              </div>
              {wornDate !== todayStr && (
                <p className="text-[10px] text-[#71717A] leading-snug">
                  補記或編輯過往日期時，可自行修改或清空天氣資料。
                </p>
              )}
            </div>

            {/* Location & People Hashtag Tags */}
            <div className="pt-2 border-t border-[#F0EDE6] min-w-0">
              <WearHistoryMetaInputs
                location={location}
                onChangeLocation={setLocation}
                people={people}
                onChangePeople={setPeople}
                knownPeople={knownPeople}
              />
            </div>

            {/* Note (no rating!) */}
            <label className="block space-y-1 pt-1 border-t border-[#F0EDE6] min-w-0">
              <span className="block text-[11px] font-semibold text-[#18181B]">
                備註（選填）
              </span>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如：同阿明食晚飯、行足全日、冷氣商場剛剛好..."
                className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs resize-none"
              />
            </label>
          </div>

          {/* Selected Garments + Optional Picker */}
          <div className="bg-white border border-[#E2DFD7] p-3.5 space-y-2.5 min-w-0 w-full">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <span className="text-xs font-bold text-[#18181B]">
                已選單品（
                <span className="font-mono text-[#9A5B32] tabular-nums">
                  {selectedCodes.length}
                </span>{' '}
                件）
              </span>
              <div className="flex items-center gap-2">
                {mode !== 'backfill' && (
                  <button
                    type="button"
                    onClick={() => setShowPicker((v) => !v)}
                    className="text-[10.5px] font-medium text-[#52525B] hover:text-[#18181B] underline underline-offset-2 whitespace-nowrap"
                  >
                    {showPicker ? '收起單品清單' : '增減單品'}
                  </button>
                )}
                {selectedCodes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCodes([])}
                    className="text-[10.5px] text-[#9A5B32] hover:text-[#18181B] underline underline-offset-2 whitespace-nowrap"
                  >
                    清除已選
                  </button>
                )}
              </div>
            </div>

            {resolvedSelected.length > 0 ? (
              <div className="flex flex-wrap gap-2 min-w-0">
                {resolvedSelected.map(({ code, garment }) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleItemCode(code)}
                    title="點擊移除此單品"
                    className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-1 border text-left transition-colors max-w-full ${
                      garment
                        ? 'bg-[#FAF9F6] border-[#9A5B32]/40 hover:border-red-300'
                        : 'bg-[#ECEAE4] border-dashed border-[#C8C3B8]'
                    }`}
                  >
                    <span className="w-8 h-8 rounded bg-white border border-[#E2DFD7] flex items-center justify-center p-0.5 shrink-0 overflow-hidden">
                      {garment?.mainImage ? (
                        <img
                          src={garment.mainImage}
                          alt={garment.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : garment ? (
                        <GarmentIllustration item={garment} className="w-full h-full" />
                      ) : (
                        <span className="text-[8px] text-[#71717A]">已刪</span>
                      )}
                    </span>
                    <span className="min-w-0 flex flex-col">
                      <span className="font-mono text-[9.5px] font-bold text-[#9A5B32] leading-tight">
                        {code}
                      </span>
                      <span className="text-[10.5px] text-[#18181B] truncate max-w-[120px] leading-tight">
                        {garment ? garment.name : '（已移除）'}
                      </span>
                    </span>
                    <X className="w-3 h-3 text-[#71717A] shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[#A1A1AA]">
                請於下方勾選至少一件單品。
              </p>
            )}

            {showPicker && (
              <div className="pt-2 border-t border-[#F0EDE6] space-y-2.5 min-w-0">
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜尋短 ID（如 OUT-003、ACC-001）或名稱／細分類..."
                    className="w-full min-w-0 max-w-full pl-8 pr-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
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

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1 min-w-0">
                  {filteredItems.map((item) => {
                    const code = normalizeItemCode(item.item_code) || item.id;
                    const isSelected = selectedCodes.includes(code);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItemCode(code)}
                        className={`text-left border p-1.5 transition-colors flex flex-col gap-1 min-w-0 ${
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

        {/* Fixed Footer */}
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-[#E2DFD7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          {plannedLookTitle ? (
            <div className="space-y-1 min-w-0">
              {isEdit && (
                <p className="text-[10.5px] text-[#7C4421] leading-snug">
                  已偵測此預訂裝束的對應歷史紀錄，儲存將直接更新原紀錄而不重複新增
                </p>
              )}
              <label className="inline-flex items-center gap-2 text-[11px] text-[#52525B] cursor-pointer select-none min-w-0">
                <input
                  type="checkbox"
                  checked={removePlannedLook}
                  onChange={(e) => setRemovePlannedLook(e.target.checked)}
                  className="accent-[#9A5B32] shrink-0"
                />
                <span className="leading-snug">
                  {isEdit ? '更新歷史後' : '記入歷史後'}同時從「預訂裝束」移除「{plannedLookTitle}」
                </span>
              </label>
            </div>
          ) : (
            <span className="hidden sm:inline text-[10.5px] text-[#71717A]">
              僅儲存短 ID，縮圖即時由衣櫃讀取
            </span>
          )}

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:border-[#18181B]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={selectedCodes.length === 0}
              className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-40 text-white text-xs font-semibold tracking-wide transition-colors whitespace-nowrap"
            >
              {meta.submitLabel}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
