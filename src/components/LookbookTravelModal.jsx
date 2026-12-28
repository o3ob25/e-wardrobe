import React, { Component, useState, useMemo } from 'react';
import {
  X,
  Luggage,
  Bookmark,
  Trash2,
  ArrowUpRight,
  Copy,
  Link2,
  Edit3,
  Check,
  AlertTriangle,
  Layers,
  CalendarPlus,
  ClipboardCheck,
} from 'lucide-react';
import { findItemByCodeOrId, normalizeItemCode } from '../utils/itemMeta';
import {
  buildCanvasShareUrl,
  formatOutfitPlainText,
  canvasModeToUrlParam,
} from '../utils/canvasShare';
import { getTripDayCount, buildTripDayDate } from '../utils/travelCloset';
import GarmentIllustration from './GarmentIllustration';

class LookbookErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMsg: error?.message || '穿搭簿載入時發生未預期錯誤',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center bg-white border border-red-200 space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
          <h4 className="text-sm font-bold text-[#18181B]">穿搭簿顯示異常</h4>
          <p className="text-xs text-[#52525B] max-w-md mx-auto">
            {this.state.errorMsg}
          </p>
          <button
            type="button"
            onClick={this.props.onClose}
            className="px-4 py-1.5 bg-[#18181B] text-white text-xs font-semibold"
          >
            返回畫布
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const MODE_LABEL_MAP = {
  flatlay: 'IG 平鋪',
  editorialOffset: '29CM 雜誌拼貼',
  proportion: '175cm 比例參考線',
};

function LookbookCard({
  entry,
  index,
  items,
  trips,
  onApplyToCanvas,
  onUpdateEntry,
  onDeleteEntry,
  onAddToTripDay,
  onCopyToAiWorn,
  onCopyText,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(entry.name || '');
  const [draftOccasion, setDraftOccasion] = useState(entry.occasion || '');
  const [draftTempNote, setDraftTempNote] = useState(entry.tempNote || '');
  const [draftNote, setDraftNote] = useState(entry.note || '');
  const [showTripAssign, setShowTripAssign] = useState(false);
  const [assignTripId, setAssignTripId] = useState(trips[0]?.id || '');
  const [assignDayNum, setAssignDayNum] = useState(1);

  const resolvedSlots = useMemo(() => {
    const seen = new Set();
    const list = [];

    const tokens = [];
    for (const code of entry.item_codes || []) {
      if (code) tokens.push(code);
    }
    for (const ci of entry.canvasItems || []) {
      if (ci?.itemId) tokens.push(ci.itemId);
    }

    for (const token of tokens) {
      const found = findItemByCodeOrId(items, token);
      const key = found ? found.id : `missing:${String(token)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        key,
        token: String(token),
        garment: found || null,
      });
    }
    return list;
  }, [entry.item_codes, entry.canvasItems, items]);

  const validGarments = useMemo(
    () => resolvedSlots.filter((s) => Boolean(s.garment)).map((s) => s.garment),
    [resolvedSlots]
  );

  const missingCount = resolvedSlots.length - validGarments.length;

  const selectedAssignTrip =
    trips.find((t) => t.id === assignTripId) || trips[0] || null;
  const assignDayCount = selectedAssignTrip
    ? getTripDayCount(selectedAssignTrip)
    : 1;

  const handleSaveEdit = (e) => {
    e.preventDefault();
    onUpdateEntry(entry, {
      name: draftName.trim() || entry.name || '未命名套裝',
      occasion: draftOccasion.trim(),
      tempNote: draftTempNote.trim(),
      note: draftNote.trim(),
    });
    setIsEditing(false);
  };

  const handleCopyList = () => {
    const text = formatOutfitPlainText({
      garments: validGarments,
      dateLabel: entry.dateLabel || '',
      occasion: entry.occasion || entry.name || '',
      tripName: entry.tripName || '',
      canvasMode: entry.canvasMode || 'flatlay',
    });
    onCopyText(text, `已複製「${entry.name}」成套清單！`);
  };

  const handleCopyShareUrl = () => {
    const url = buildCanvasShareUrl({
      garments: validGarments,
      canvasMode: entry.canvasMode || 'flatlay',
    });
    onCopyText(url, `已複製「${entry.name}」分享連結（?canvas=...&mode=${canvasModeToUrlParam(entry.canvasMode || 'flatlay')}）！`);
  };

  const handleConfirmAddToTrip = () => {
    if (!selectedAssignTrip || validGarments.length === 0) return;
    const itemCodes = validGarments
      .map((g) => normalizeItemCode(g.item_code) || g.id)
      .filter(Boolean);
    onAddToTripDay({
      tripId: selectedAssignTrip.id,
      tripName: selectedAssignTrip.name,
      dayNumber: Math.max(1, Math.min(assignDayCount, Number(assignDayNum) || 1)),
      date: buildTripDayDate(selectedAssignTrip, Number(assignDayNum) || 1),
      occasion: entry.occasion || entry.name || '',
      weatherNote: entry.tempNote || selectedAssignTrip.expectedTemp || '',
      note: entry.note || '',
      itemCodes,
    });
    setShowTripAssign(false);
  };

  return (
    <article className="bg-white border border-[#E2DFD7] hover:border-[#18181B] transition-colors flex flex-col overflow-hidden">
      {/* Header strip */}
      <div className="px-3.5 py-2 border-b border-[#F0EDE6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-[10px] tracking-[0.12em] text-[#9A5B32] shrink-0">
            LOOK {String(index + 1).padStart(2, '0')}
          </span>
          {entry.isTrip ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/40 text-[9.5px] font-semibold text-[#7C4421] truncate">
              <Luggage className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">
                {entry.tripName || '旅行 OOTD'}
                {entry.dayLabel ? ` · ${entry.dayLabel}` : ''}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F6F5F2] border border-[#E2DFD7] text-[9.5px] font-semibold text-[#52525B] shrink-0">
              <Bookmark className="w-2.5 h-2.5 text-[#9A5B32]" />
              <span>日常穿搭</span>
            </span>
          )}
        </div>
        <span className="font-mono text-[10px] text-[#71717A] shrink-0">
          {entry.dateLabel || ''}
        </span>
      </div>

      {/* Cover OR Collage Grid */}
      {entry.coverImage ? (
        <div className="relative bg-[#F6F5F2] border-b border-[#F0EDE6] aspect-[4/3] overflow-hidden flex items-center justify-center">
          <img
            src={entry.coverImage}
            alt={`${entry.name} 封面`}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
          <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-[#18181B]/80 text-[#F4EAE2] font-mono text-[9px] tracking-wider">
            AI COVER
          </span>
        </div>
      ) : (
        <div className="p-3 bg-[#FAF9F6] border-b border-[#F0EDE6] grid grid-cols-3 gap-1.5 min-h-[126px] items-center">
          {validGarments.slice(0, 6).map((g) => (
            <div
              key={g.id}
              className="aspect-square bg-white border border-[#EEEAE2] p-1 flex items-center justify-center relative"
              title={`${g.item_code ? `${g.item_code} ` : ''}${g.name}`}
            >
              {g.mainImage ? (
                <img
                  src={g.mainImage}
                  alt={g.name}
                  loading="lazy"
                  decoding="async"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <GarmentIllustration item={g} className="w-full h-full" />
              )}
            </div>
          ))}
          {validGarments.length === 0 && (
            <div className="col-span-3 text-center py-6 text-[11px] text-[#A1A1AA]">
              此套裝內單品已從衣櫃移除
            </div>
          )}
        </div>
      )}

      {/* Body */}
      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="space-y-2">
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="套裝名稱"
              className="w-full px-2 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs font-semibold"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={draftOccasion}
                onChange={(e) => setDraftOccasion(e.target.value)}
                placeholder="場合（例：見工）"
                className="w-full px-2 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px]"
              />
              <input
                type="text"
                value={draftTempNote}
                onChange={(e) => setDraftTempNote(e.target.value)}
                placeholder="天氣（例：25°C）"
                className="w-full px-2 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px] font-mono"
              />
            </div>
            <textarea
              rows={2}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="搭配心得與備註..."
              className="w-full px-2 py-1 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-[11px] resize-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-2.5 py-1 bg-white border border-[#D8D4CB] text-[11px] text-[#52525B]"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#18181B] text-white text-[11px] font-semibold"
              >
                <Check className="w-3 h-3" />
                <span>儲存</span>
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-sm font-bold text-[#18181B] leading-snug">
                {entry.name || '未命名套裝'}
              </h4>
              {entry.canvasMode && (
                <span className="font-mono text-[9px] px-1.5 py-0.5 bg-[#FAF9F6] border border-[#E2DFD7] text-[#71717A] shrink-0">
                  {MODE_LABEL_MAP[entry.canvasMode] || '畫布'}
                </span>
              )}
            </div>

            {(entry.tempNote || entry.occasion) && (
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {entry.tempNote && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#FAF9F6] border border-[#E2DFD7] text-[#52525B]">
                    {entry.tempNote}
                  </span>
                )}
                {entry.occasion && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-[#F4EAE2]/70 border border-[#9A5B32]/25 text-[#7C4421] font-medium">
                    {entry.occasion}
                  </span>
                )}
              </div>
            )}

            {entry.note && (
              <p className="text-[11px] text-[#52525B] leading-relaxed mt-1.5 line-clamp-2">
                {entry.note}
              </p>
            )}

            <div className="mt-2 flex flex-wrap gap-1">
              {validGarments.map((g) => (
                <span
                  key={g.id}
                  className="text-[9.5px] px-1.5 py-0.5 bg-[#F6F5F2] border border-[#E2DFD7] text-[#52525B]"
                >
                  {g.item_code ? `${g.item_code} ` : ''}
                  {g.name.length > 12 ? `${g.name.slice(0, 12)}…` : g.name}
                </span>
              ))}
              {missingCount > 0 && (
                <span className="text-[9.5px] px-1.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-800">
                  已移除單品 ×{missingCount}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Optional Assign to Travel Day Popover */}
        {showTripAssign && trips.length > 0 && (
          <div className="p-2 bg-[#FAF9F6] border border-[#9A5B32]/40 space-y-1.5 text-[11px]">
            <p className="font-semibold text-[#7C4421]">加入旅行衣櫃 Day N（不改動執箱清單）</p>
            <div className="flex items-center gap-1.5">
              <select
                value={selectedAssignTrip?.id || ''}
                onChange={(e) => {
                  setAssignTripId(e.target.value);
                  setAssignDayNum(1);
                }}
                className="flex-1 min-w-0 px-1.5 py-1 bg-white border border-[#D8D4CB] text-[11px]"
              >
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                value={assignDayNum}
                onChange={(e) => setAssignDayNum(Number(e.target.value))}
                className="w-20 px-1.5 py-1 bg-white border border-[#D8D4CB] text-[11px] font-mono"
              >
                {Array.from({ length: assignDayCount }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Day {d}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleConfirmAddToTrip}
                className="px-2 py-1 bg-[#9A5B32] text-white font-semibold shrink-0"
              >
                加入
              </button>
            </div>
          </div>
        )}

        {/* Card Action Footer */}
        <div className="pt-2 border-t border-[#F0EDE6] space-y-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={validGarments.length === 0}
              onClick={() => onApplyToCanvas(entry)}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-3 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
            >
              <span>套用至畫布</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              title="編輯備註／改名"
              className="p-1.5 text-[#52525B] hover:text-[#18181B] border border-[#E2DFD7] hover:border-[#18181B]"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteEntry(entry)}
              title="刪除套裝"
              className="p-1.5 text-[#71717A] hover:text-red-600 border border-[#E2DFD7] hover:border-red-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={validGarments.length === 0}
              onClick={handleCopyList}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 bg-[#FAF9F6] hover:bg-[#EFECE5] disabled:opacity-40 border border-[#E2DFD7] text-[10.5px] font-medium text-[#18181B]"
            >
              <Copy className="w-3 h-3 text-[#9A5B32]" />
              <span>複製清單</span>
            </button>
            <button
              type="button"
              disabled={validGarments.length === 0}
              onClick={handleCopyShareUrl}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 bg-[#FAF9F6] hover:bg-[#EFECE5] disabled:opacity-40 border border-[#E2DFD7] text-[10.5px] font-medium text-[#18181B]"
            >
              <Link2 className="w-3 h-3 text-[#9A5B32]" />
              <span>分享連結</span>
            </button>
            {!entry.isTrip && trips.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTripAssign((v) => !v)}
                title="加入旅行衣櫃 Day N"
                className={`inline-flex items-center justify-center gap-1 py-1 px-2 border text-[10.5px] font-medium ${
                  showTripAssign
                    ? 'bg-[#F4EAE2] border-[#9A5B32] text-[#7C4421]'
                    : 'bg-[#FAF9F6] hover:bg-[#EFECE5] border-[#E2DFD7] text-[#52525B]'
                }`}
              >
                <CalendarPlus className="w-3 h-3 text-[#9A5B32]" />
                <span>指派旅行</span>
              </button>
            )}
            {onCopyToAiWorn && (
              <button
                type="button"
                disabled={validGarments.length === 0}
                onClick={() => onCopyToAiWorn(entry, validGarments)}
                title="複製此套單品到「AI 實穿庫」（不會移動或刪除原卡）"
                className="inline-flex items-center justify-center gap-1 py-1 px-2 bg-[#FAF9F6] hover:bg-[#F4EAE2] disabled:opacity-40 border border-[#E2DFD7] hover:border-[#9A5B32]/40 text-[10.5px] font-medium text-[#71717A] hover:text-[#7C4421] transition-colors"
              >
                <ClipboardCheck className="w-3 h-3 text-[#9A5B32]" />
                <span>抄去 AI 實穿庫</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function LookbookTravelModal({
  items = [],
  savedOotds = [],
  trips = [],
  ootdLogs = [],
  onClose,
  onLoadOotdToCanvas,
  onUpdateOotd,
  onDeleteOotd,
  onUpsertOotdLog,
  onDeleteOotdLog,
  onOpenTravelCloset,
  onCopyToAiWorn,
  onCopyText,
  onNotify,
}) {
  // Default to 'daily' so everyday saved outfits are immediately front and center
  const [filterTab, setFilterTab] = useState('daily'); // 'all' | 'daily' | 'trip'

  const tripNameMap = useMemo(() => {
    const map = {};
    for (const t of trips || []) {
      if (t?.id) map[t.id] = t.name || '旅行行程';
    }
    return map;
  }, [trips]);

  const itemById = useMemo(() => {
    const map = {};
    for (const it of items || []) {
      if (it?.id) map[it.id] = it;
    }
    return map;
  }, [items]);

  // Combine legacy/daily `savedOotds` (trip_id == null) and `ootd_logs` (both daily & trip OOTDs) safely
  const unifiedEntries = useMemo(() => {
    const list = [];

    for (const o of Array.isArray(savedOotds) ? savedOotds : []) {
      if (!o || typeof o !== 'object') continue;
      const derivedCodes = Array.isArray(o.item_codes) && o.item_codes.length > 0
        ? o.item_codes
        : (o.items || [])
            .map((ci) => {
              const found = ci?.itemId ? itemById[ci.itemId] : null;
              return found?.item_code || ci?.itemId || '';
            })
            .filter(Boolean);

      const tripId = o.trip_id || null;
      list.push({
        uid: `saved:${o.id}`,
        source: 'savedOotds',
        rawId: o.id,
        raw: o,
        isTrip: Boolean(tripId),
        tripId,
        tripName: tripId ? tripNameMap[tripId] || '' : '',
        dayLabel: '',
        name: o.name || '未命名造型',
        occasion: o.occasion || '',
        tempNote: o.weatherNote || o.tempNote || '',
        note: o.note || '',
        dateLabel: o.createdAt || '',
        canvasMode: o.canvasMode || null,
        coverImage: o.coverImage || '',
        item_codes: derivedCodes,
        canvasItems: Array.isArray(o.items) ? o.items : [],
      });
    }

    for (const log of Array.isArray(ootdLogs) ? ootdLogs : []) {
      if (!log || typeof log !== 'object') continue;
      const tripId = log.trip_id || null;
      list.push({
        uid: `log:${log.id}`,
        source: 'ootdLogs',
        rawId: log.id,
        raw: log,
        isTrip: Boolean(tripId),
        tripId,
        tripName: tripId ? tripNameMap[tripId] || '旅行行程' : '',
        dayLabel: log.day_label || '',
        name: log.occasion || log.day_label || '行程穿搭記錄',
        occasion: log.occasion || '',
        tempNote: log.weather_note || '',
        note: log.note || '',
        dateLabel: log.date || (log.createdAt ? String(log.createdAt).slice(0, 10) : ''),
        canvasMode: log.canvasMode || null,
        coverImage: '',
        item_codes: Array.isArray(log.item_codes) ? log.item_codes : [],
        canvasItems: [],
      });
    }

    return list;
  }, [savedOotds, ootdLogs, itemById, tripNameMap]);

  const counts = useMemo(() => {
    const daily = unifiedEntries.filter((e) => !e.isTrip).length;
    const trip = unifiedEntries.filter((e) => e.isTrip).length;
    return { all: unifiedEntries.length, daily, trip };
  }, [unifiedEntries]);

  const visibleEntries = useMemo(() => {
    if (filterTab === 'daily') return unifiedEntries.filter((e) => !e.isTrip);
    if (filterTab === 'trip') return unifiedEntries.filter((e) => e.isTrip);
    return unifiedEntries;
  }, [unifiedEntries, filterTab]);

  const handleApplyToCanvas = (entry) => {
    onLoadOotdToCanvas?.({
      ...entry.raw,
      name: entry.name,
      note: entry.note,
      canvasMode: entry.canvasMode,
      item_codes: entry.item_codes,
      items: entry.canvasItems,
    });
    onClose?.();
  };

  const handleUpdateEntry = (entry, patch) => {
    if (entry.source === 'savedOotds') {
      onUpdateOotd?.(entry.rawId, {
        name: patch.name,
        occasion: patch.occasion,
        tempNote: patch.tempNote,
        weatherNote: patch.tempNote,
        note: patch.note,
      });
    } else {
      onUpsertOotdLog?.({
        ...entry.raw,
        id: entry.rawId,
        occasion: patch.name || patch.occasion,
        weather_note: patch.tempNote,
        note: patch.note,
      });
      onNotify?.(`已更新「${patch.name}」備註`);
    }
  };

  const handleDeleteEntry = (entry) => {
    if (entry.source === 'savedOotds') {
      onDeleteOotd?.(entry.rawId);
    } else {
      onDeleteOotdLog?.(entry.rawId);
      onNotify?.('已刪除該 OOTD 記錄');
    }
  };

  const handleAddToTripDay = ({
    tripId,
    tripName,
    dayNumber,
    date,
    occasion,
    weatherNote,
    note,
    itemCodes,
  }) => {
    onUpsertOotdLog?.({
      trip_id: tripId,
      date,
      day_label: `Day ${dayNumber}`,
      occasion,
      weather_note: weatherNote,
      status: 'planned',
      item_codes: itemCodes,
      note,
    });
    onNotify?.(`已將造型指派至「${tripName}」Day ${dayNumber}（不影響原有執箱清單）`);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="穿搭簿"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-[#F6F5F2] border border-[#18181B] shadow-float h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh] flex flex-col overflow-hidden animate-editorial-in"
      >
        <LookbookErrorBoundary onClose={onClose}>
          {/* Top Modal Header */}
          <div className="px-4 sm:px-6 py-3 bg-white border-b border-[#E2DFD7] flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 sm:gap-3 shrink-0">
            {/* Row 1 on mobile / Left Title Block on desktop */}
            <div className="flex items-start justify-between gap-3 w-full md:w-auto">
              <div>
                <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
                  OOTD LOOKBOOK // 日常穿搭 × 旅行紀錄
                </p>
                <h3 className="text-base font-bold text-[#18181B]">穿搭簿</h3>
              </div>
              {/* Mobile-only Close Button: Locked strictly at top-right row 1 */}
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉穿搭簿"
                className="md:hidden p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Tabs: Row 2 on mobile, Center on desktop */}
            <div className="inline-flex border border-[#E2DFD7] bg-[#F6F5F2] p-0.5 w-full md:w-auto overflow-x-auto no-scrollbar">
              {[
                { id: 'daily', label: '日常穿搭', count: counts.daily },
                { id: 'trip', label: '旅行 OOTD', count: counts.trip },
                { id: 'all', label: '全部', count: counts.all },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`flex-1 md:flex-initial px-2.5 sm:px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap text-center ${
                    filterTab === tab.id
                      ? tab.id === 'trip'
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

            {/* Desktop-only Right Action Bar */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              {onOpenTravelCloset && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenTravelCloset();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#9A5B32]/40 hover:border-[#9A5B32] text-[#7C4421] text-xs font-medium"
                >
                  <Luggage className="w-3.5 h-3.5 text-[#52525B]" />
                  <span>管理旅行衣櫃</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉穿搭簿"
                className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Content Body */}
          <div className="flex-1 overflow-y-scroll [scrollbar-gutter:stable] p-4 sm:p-6 min-h-0">
            {visibleEntries.length === 0 ? (
              <div className="py-14 px-6 text-center bg-white border border-dashed border-[#D8D4CB] space-y-3">
                <Layers className="w-7 h-7 text-[#9A5B32] mx-auto opacity-80" />
                <div>
                  <p className="text-sm font-bold text-[#18181B] mb-1">
                    {filterTab === 'daily'
                      ? '尚未儲存任何日常穿搭'
                      : filterTab === 'trip'
                      ? '尚未建立旅行 OOTD 記錄'
                      : '穿搭簿目前尚未有儲存套裝'}
                  </p>
                  <p className="text-xs text-[#71717A] max-w-md mx-auto">
                    {filterTab === 'trip'
                      ? '可於「旅行衣櫃」中為行程 Day 1 ~ Day N 指派或儲存每日 OOTD。'
                      : '在主畫布排好穿搭後，點擊「存入穿搭簿」即可一鍵收藏日常套裝，隨時套用重穿。'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                >
                  <span>返回畫布</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleEntries.map((entry, idx) => (
                  <LookbookCard
                    key={entry.uid}
                    entry={entry}
                    index={idx}
                    items={items}
                    trips={trips}
                    onApplyToCanvas={handleApplyToCanvas}
                    onUpdateEntry={handleUpdateEntry}
                    onDeleteEntry={handleDeleteEntry}
                    onAddToTripDay={handleAddToTripDay}
                    onCopyToAiWorn={onCopyToAiWorn}
                    onCopyText={onCopyText}
                  />
                ))}
              </div>
            )}
          </div>
        </LookbookErrorBoundary>
      </div>
    </div>
  );
}
