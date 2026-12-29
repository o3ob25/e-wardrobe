import React, { Component, useState, useMemo, useEffect } from 'react';
import {
  X,
  Luggage,
  Trash2,
  ArrowUpRight,
  AlertTriangle,
  Layers,
  Plus,
  BookmarkCheck,
  CalendarDays,
  Clock,
  Search,
  Copy,
  Edit3,
  History,
  CloudSun,
  MapPin,
} from 'lucide-react';
import { findItemByCodeOrId, normalizeItemCode } from '../utils/itemMeta';
import {
  PLANNED_EXPIRY_OPTIONS,
  getPlannedDateBadge,
  sortPlannedLooks,
  countExpiredPlannedLooks,
} from '../utils/plannedLooks';
import {
  normalizeWearHistoryList,
  normalizePeopleTags,
  groupWearHistoryByDate,
  formatWearHistoryWeatherSummary,
  formatWearHistoryPlainText,
  collectKnownPeopleFromHistory,
} from '../utils/wearHistory';
import GarmentIllustration from './GarmentIllustration';
import LookbookCard from './LookbookCard';
import PlannedLookFormModal from './PlannedLookFormModal';
import WearHistoryMetaInputs from './WearHistoryMetaInputs';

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

function PlannedLookCard({
  entry,
  items = [],
  onPromoteToDaily,
  onLoadToCanvas,
  onLogToHistory,
  onEdit,
  onDelete,
}) {
  const resolvedSlots = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const code of Array.isArray(entry?.itemCodes) ? entry.itemCodes : []) {
      if (!code) continue;
      const found = findItemByCodeOrId(items, code);
      const key = found ? found.id : `missing:${String(code)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        key,
        code: found ? normalizeItemCode(found.item_code) || String(code) : String(code),
        garment: found || null,
      });
    }
    return list;
  }, [entry?.itemCodes, items]);

  const validGarments = useMemo(
    () => resolvedSlots.filter((s) => Boolean(s.garment)).map((s) => s.garment),
    [resolvedSlots]
  );

  if (!entry) return null;
  const badge = getPlannedDateBadge(entry.targetDate);
  const displayTitle = entry.title || `預訂裝束 · ${badge.md}`;

  return (
    <article
      className={`bg-white border transition-colors flex flex-col overflow-hidden ${
        badge.isExpired
          ? 'border-red-200 hover:border-red-400'
          : 'border-[#E2DFD7] hover:border-[#18181B]'
      }`}
    >
      {/* Header Strip with Target Date Badge */}
      <div className="px-3.5 py-2 border-b border-[#F0EDE6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 border font-mono text-[10px] font-bold tabular-nums shrink-0 ${badge.badgeClass}`}
          >
            <CalendarDays className="w-3 h-3 shrink-0" />
            <span>{badge.md}</span>
            <span>· {badge.statusLabel}</span>
          </span>
        </div>
        <span className="font-mono text-[10px] text-[#71717A] tabular-nums shrink-0">
          {entry.targetDate}
        </span>
      </div>

      {/* Garment Thumbnail Grid */}
      <div className="p-3 bg-[#FAF9F6] border-b border-[#F0EDE6] grid grid-cols-3 gap-1.5 min-h-[118px] items-center">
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
          <div className="col-span-3 text-center py-5 text-[11px] text-[#A1A1AA]">
            此預訂裝束內單品已從衣櫃移除
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-[#18181B] leading-snug break-words">
            {displayTitle}
          </h4>

          {entry.note && (
            <p className="text-[11px] text-[#52525B] bg-[#FAF9F6] border-l-2 border-[#9A5B32]/45 px-2 py-1 leading-relaxed mt-1.5 break-words">
              <span className="font-semibold text-[#7C4421] mr-1">Memo：</span>
              {entry.note}
            </p>
          )}

          <div className="mt-2 flex flex-wrap gap-1">
            {resolvedSlots.map(({ key, code, garment }) => (
              <span
                key={key}
                className={`text-[9.5px] px-1.5 py-0.5 border ${
                  garment
                    ? 'bg-[#F6F5F2] border-[#E2DFD7] text-[#52525B]'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <span className="font-mono font-semibold text-[#9A5B32] mr-0.5">
                  {code}
                </span>
                {garment
                  ? garment.name.length > 12
                    ? `${garment.name.slice(0, 12)}…`
                    : garment.name
                  : '（已移除）'}
              </span>
            ))}
          </div>
        </div>

        {/* Action Buttons: 轉存日常穿搭 / 編輯 / 記入歷史 / 載入畫布 / 刪除 */}
        <div className="pt-2 border-t border-[#F0EDE6] space-y-1.5">
          <button
            type="button"
            disabled={validGarments.length === 0}
            onClick={() => onPromoteToDaily?.(entry, validGarments)}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 bg-[#9A5B32] hover:bg-[#7C4421] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
          >
            <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
            <span>轉存日常穿搭</span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {onLogToHistory && (
              <button
                type="button"
                disabled={validGarments.length === 0}
                onClick={() => onLogToHistory?.(entry)}
                title="記入或更新對應的穿搭歷史紀錄"
                className="flex-1 min-w-[78px] inline-flex items-center justify-center gap-1 py-1.5 px-2 bg-[#FAF9F6] hover:bg-[#F4EAE2] disabled:opacity-40 border border-[#9A5B32]/40 hover:border-[#9A5B32] text-[#7C4421] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>記入歷史</span>
              </button>
            )}
            <button
              type="button"
              disabled={validGarments.length === 0}
              onClick={() => onLoadToCanvas?.(entry)}
              className="flex-1 min-w-[78px] inline-flex items-center justify-center gap-1 py-1.5 px-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-40 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <span>載入畫布</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit?.(entry)}
                title="編輯此預訂裝束與 Memo"
                className="inline-flex items-center justify-center gap-1 py-1.5 px-2 bg-white hover:bg-[#F6F5F2] text-[#52525B] hover:text-[#18181B] border border-[#E2DFD7] hover:border-[#18181B] text-xs font-medium transition-colors whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span>編輯</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete?.(entry.id)}
              title="刪除此預訂裝束"
              className="inline-flex items-center justify-center gap-1 py-1.5 px-2 bg-white hover:bg-red-50 text-[#71717A] hover:text-red-600 border border-[#E2DFD7] hover:border-red-300 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span className="sr-only sm:not-sr-only">刪除</span>
            </button>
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
  plannedLooks = [],
  wearHistory = [],
  plannedExpiryMode = '3',
  onChangePlannedExpiryMode,
  onCreatePlannedLook,
  onUpdatePlannedLook,
  onDeletePlannedLook,
  onPromotePlannedLook,
  onLoadPlannedLookToCanvas,
  onAutoPrunePlannedLooks,
  onClearExpiredPlannedLooks,
  onOpenNewWearHistory,
  onOpenEditWearHistory,
  onUpdateWearHistoryMeta,
  onDeleteWearHistory,
  onLoadHistoryToCanvas,
  onSaveHistoryToDaily,
  onLogPlannedToHistory,
  onLogDailyToHistory,
  onChangeActiveTab,
  initialTab = 'daily',
  weather = null,
  onClose,
  onLoadOotdToCanvas,
  onUpdateOotd,
  onDeleteOotd,
  onUpsertOotdLog,
  onDeleteOotdLog,
  onOpenTravelCloset,
  onCopyText,
  onNotify,
}) {
  const [filterTab, setFilterTab] = useState(
    initialTab === 'planned' ? 'planned' : initialTab === 'history' ? 'history' : 'daily'
  ); // 'daily' | 'planned' | 'history'
  const [showAddPlannedModal, setShowAddPlannedModal] = useState(false);
  const [editingPlannedEntry, setEditingPlannedEntry] = useState(null);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [editingMetaId, setEditingMetaId] = useState(null);
  const [draftMetaLocation, setDraftMetaLocation] = useState('');
  const [draftMetaPeople, setDraftMetaPeople] = useState([]);

  useEffect(() => {
    if (initialTab === 'planned' || initialTab === 'daily' || initialTab === 'history') {
      setFilterTab(initialTab);
    }
  }, [initialTab]);

  const handleSelectTab = (tabId) => {
    setFilterTab(tabId);
    onChangeActiveTab?.(tabId);
  };

  // Auto-prune expired planned looks whenever entering 預訂裝束 tab (unless manual mode)
  useEffect(() => {
    if (filterTab === 'planned') {
      onAutoPrunePlannedLooks?.();
    }
  }, [filterTab, onAutoPrunePlannedLooks]);

  const itemById = useMemo(() => {
    const map = {};
    for (const it of Array.isArray(items) ? items : []) {
      if (it?.id) map[it.id] = it;
    }
    return map;
  }, [items]);

  // Daily outfits only (strictly exclude trip_id != null; travel OOTDs now live inside Travel Closet)
  const dailyEntries = useMemo(() => {
    const list = [];

    for (const o of Array.isArray(savedOotds) ? savedOotds : []) {
      if (!o || typeof o !== 'object' || o.trip_id) continue;
      const derivedCodes =
        Array.isArray(o.item_codes) && o.item_codes.length > 0
          ? o.item_codes
          : (o.items || [])
              .map((ci) => {
                const found = ci?.itemId ? itemById[ci.itemId] : null;
                return found?.item_code || ci?.itemId || '';
              })
              .filter(Boolean);

      list.push({
        uid: `saved:${o.id}`,
        source: 'savedOotds',
        rawId: o.id,
        raw: o,
        isTrip: false,
        tripId: null,
        tripName: '',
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
      if (!log || typeof log !== 'object' || log.trip_id) continue;
      list.push({
        uid: `log:${log.id}`,
        source: 'ootdLogs',
        rawId: log.id,
        raw: log,
        isTrip: false,
        tripId: null,
        tripName: '',
        dayLabel: log.day_label || '',
        name: log.occasion || log.day_label || '日常穿搭記錄',
        occasion: log.occasion || '',
        tempNote: log.weather_note || '',
        note: log.note || '',
        dateLabel:
          log.date || (log.createdAt ? String(log.createdAt).slice(0, 10) : ''),
        canvasMode: log.canvasMode || null,
        coverImage: '',
        item_codes: Array.isArray(log.item_codes) ? log.item_codes : [],
        canvasItems: [],
      });
    }

    return list;
  }, [savedOotds, ootdLogs, itemById]);

  const sortedPlannedLooks = useMemo(
    () => sortPlannedLooks(plannedLooks),
    [plannedLooks]
  );

  const expiredPlannedCount = useMemo(
    () => countExpiredPlannedLooks(sortedPlannedLooks),
    [sortedPlannedLooks]
  );

  const normalizedHistory = useMemo(
    () => normalizeWearHistoryList(wearHistory),
    [wearHistory]
  );

  const knownPeople = useMemo(
    () => collectKnownPeopleFromHistory(normalizedHistory),
    [normalizedHistory]
  );

  const handleOpenMetaEditor = (entry) => {
    if (!entry) return;
    if (editingMetaId === entry.id) {
      setEditingMetaId(null);
      return;
    }
    setEditingMetaId(entry.id);
    setDraftMetaLocation(entry.location || '');
    setDraftMetaPeople(normalizePeopleTags(entry.people));
  };

  const handleSaveMetaEditor = (entryId) => {
    if (!entryId) return;
    onUpdateWearHistoryMeta?.(entryId, {
      location: draftMetaLocation.trim(),
      people: normalizePeopleTags(draftMetaPeople),
    });
    setEditingMetaId(null);
  };

  const filteredHistory = useMemo(() => {
    const q = historySearchQuery.trim().toLowerCase();
    if (!q) return normalizedHistory;
    const qClean = q.replace(/^#/, '');
    return normalizedHistory.filter((entry) => {
      if (!entry) return false;
      const peopleText = normalizePeopleTags(entry.people)
        .map((p) => `#${p} ${p}`)
        .join(' ');
      const metaHay = `${entry.wornDate || ''} ${entry.weatherText || ''} ${entry.location || ''} ${peopleText} ${entry.note || ''}`.toLowerCase();
      if (metaHay.includes(q) || (qClean && metaHay.includes(qClean))) return true;
      for (const code of Array.isArray(entry.itemCodes) ? entry.itemCodes : []) {
        if (String(code || '').toLowerCase().includes(q)) return true;
        const g = findItemByCodeOrId(items, code);
        if (g) {
          const itemHay = `${g.item_code || ''} ${g.brand || ''} ${g.name || ''} ${g.category || ''} ${g.sub_category || ''}`.toLowerCase();
          if (itemHay.includes(q)) return true;
        }
      }
      return false;
    });
  }, [normalizedHistory, historySearchQuery, items]);

  const historyGroups = useMemo(
    () => groupWearHistoryByDate(filteredHistory),
    [filteredHistory]
  );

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
    onNotify?.(`已將造型指派至「${tripName}」Day ${dayNumber}（可於旅行衣櫃檢視）`);
  };

  const handleSaveNewPlanned = (payload) => {
    onCreatePlannedLook?.(payload);
    setShowAddPlannedModal(false);
  };

  const handleLoadPlanned = (entry) => {
    onLoadPlannedLookToCanvas?.(entry);
    onClose?.();
  };

  const handleLoadHistory = (entry) => {
    onLoadHistoryToCanvas?.(entry);
    onClose?.();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto overflow-x-hidden"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="穿搭簿"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-[#F6F5F2] border border-[#18181B] shadow-float h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh] flex flex-col overflow-hidden animate-editorial-in"
      >
        <LookbookErrorBoundary onClose={onClose}>
          {/* Top Modal Header (Fixed shrink-0) */}
          <div className="px-4 sm:px-6 py-3 bg-white border-b border-[#E2DFD7] flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 sm:gap-3 shrink-0">
            {/* Row 1 on mobile / Left Title Block on desktop */}
            <div className="flex items-start justify-between gap-3 w-full md:w-auto min-w-0">
              <div className="min-w-0">
                <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32]">
                  OOTD LOOKBOOK // 日常穿搭 · 預訂裝束 · 穿搭歷史
                </p>
                <h3 className="text-base font-bold text-[#18181B]">穿搭簿</h3>
                <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
                  記錄你的喜愛裝束
                </p>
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

            {/* 3 Filter Tabs: 日常穿搭 -> 預訂裝束 -> 穿搭歷史 */}
            <div className="inline-flex border border-[#E2DFD7] bg-[#F6F5F2] p-0.5 w-full md:w-auto shrink-0 overflow-x-auto no-scrollbar whitespace-nowrap">
              {[
                { id: 'daily', label: '日常穿搭', count: dailyEntries.length },
                { id: 'planned', label: '預訂裝束', count: sortedPlannedLooks.length },
                { id: 'history', label: '穿搭歷史', count: normalizedHistory.length },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex-1 md:flex-initial shrink-0 px-3 sm:px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap text-center ${
                    filterTab === tab.id
                      ? tab.id === 'planned'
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
                  onClick={() => onOpenTravelCloset()}
                  title="前往旅行衣櫃查看行程清單與旅行 OOTD"
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#9A5B32]/40 hover:border-[#9A5B32] text-[#7C4421] text-xs font-medium whitespace-nowrap"
                >
                  <Luggage className="w-3.5 h-3.5 text-[#52525B]" />
                  <span>旅行衣櫃</span>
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

          {/* Independently Scrollable Content Body */}
          <div className="flex-1 overflow-y-scroll overflow-x-hidden [scrollbar-gutter:stable] touch-pan-y overscroll-contain p-4 sm:p-6 min-h-0">
            {filterTab === 'daily' ? (
              dailyEntries.length === 0 ? (
                <div className="py-14 px-6 text-center bg-white border border-dashed border-[#D8D4CB] space-y-3">
                  <Layers className="w-7 h-7 text-[#9A5B32] mx-auto opacity-80" />
                  <div>
                    <p className="text-sm font-bold text-[#18181B] mb-1">
                      尚未儲存任何日常穿搭
                    </p>
                    <p className="text-xs text-[#71717A] max-w-md mx-auto">
                      在主畫布排好穿搭後，點擊「存入穿搭簿」即可一鍵收藏日常套裝，隨時套用重穿。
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
                  {dailyEntries.map((entry, idx) => (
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
                      onLogToHistory={onLogDailyToHistory}
                      onCopyText={onCopyText}
                    />
                  ))}
                </div>
              )
            ) : filterTab === 'planned' ? (
              /* Tab 2: 預訂裝束 */
              <div className="space-y-4">
                {/* Planned Looks Control Bar */}
                <div className="bg-white border border-[#E2DFD7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setShowAddPlannedModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#9A5B32] hover:bg-[#7C4421] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>新增預訂裝束</span>
                    </button>

                    {expiredPlannedCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onClearExpiredPlannedLooks?.()}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-medium transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          清除已過期 (
                          <span className="tabular-nums">{expiredPlannedCount}</span>)
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Auto-Expiry Setting */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#71717A] whitespace-nowrap">
                      <Clock className="w-3 h-3 text-[#9A5B32]" />
                      <span>自動清理：</span>
                    </span>
                    <div className="inline-flex border border-[#E2DFD7] bg-[#F6F5F2] p-0.5">
                      {PLANNED_EXPIRY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangePlannedExpiryMode?.(opt.id)}
                          className={`px-2 py-0.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                            plannedExpiryMode === opt.id
                              ? 'bg-[#18181B] text-white'
                              : 'text-[#52525B] hover:text-[#18181B]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {sortedPlannedLooks.length === 0 ? (
                  <div className="py-14 px-6 text-center bg-white border border-dashed border-[#D8D4CB] space-y-3">
                    <CalendarDays className="w-7 h-7 text-[#9A5B32] mx-auto opacity-80" />
                    <div>
                      <p className="text-sm font-bold text-[#18181B] mb-1">
                        尚未有任何預訂裝束
                      </p>
                      <p className="text-xs text-[#71717A] max-w-md mx-auto">
                        可點擊上方「＋ 新增預訂裝束」揀選日期及衣物，或在主畫布點擊「存為預訂裝束」暫存日後造型。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddPlannedModal(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>新增第一套預訂裝束</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {sortedPlannedLooks.map((entry) => (
                      <PlannedLookCard
                        key={entry.id}
                        entry={entry}
                        items={items}
                        onPromoteToDaily={onPromotePlannedLook}
                        onLoadToCanvas={handleLoadPlanned}
                        onLogToHistory={onLogPlannedToHistory}
                        onEdit={setEditingPlannedEntry}
                        onDelete={onDeletePlannedLook}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Tab 3: 穿搭歷史 (Chrome History Style) */
              <div className="space-y-4">
                {/* Search + Backfill Toolbar */}
                <div className="bg-white border border-[#E2DFD7] px-3 sm:px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={historySearchQuery}
                      onChange={(e) => setHistorySearchQuery(e.target.value)}
                      placeholder="搜尋地點、人物、備註、單品短 ID（如 OUT-003）或名稱..."
                      className="w-full min-w-0 max-w-full pl-8 pr-7 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none text-xs"
                    />
                    {historySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setHistorySearchQuery('')}
                        aria-label="清除搜尋"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenNewWearHistory?.()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>補記歷史</span>
                  </button>
                </div>

                {normalizedHistory.length === 0 ? (
                  <div className="py-14 px-6 text-center bg-white border border-dashed border-[#D8D4CB] space-y-3">
                    <History className="w-7 h-7 text-[#9A5B32] mx-auto opacity-80" />
                    <div>
                      <p className="text-sm font-bold text-[#18181B] mb-1">
                        尚未有任何穿搭歷史
                      </p>
                      <p className="text-xs text-[#71717A] max-w-md mx-auto">
                        你可以在主畫布、預訂裝束或日常穿搭卡片點擊「記入歷史」，或點擊上方「＋ 補記歷史」記錄過往日期的實穿單品（只存短 ID，縮圖即時由衣櫃讀取）。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenNewWearHistory?.()}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>補記第一筆歷史</span>
                    </button>
                  </div>
                ) : historyGroups.length === 0 ? (
                  <div className="py-12 px-6 text-center bg-white border border-dashed border-[#D8D4CB] space-y-2.5">
                    <p className="text-xs text-[#52525B]">
                      找不到符合「<span className="font-semibold text-[#18181B]">{historySearchQuery}</span>」的穿搭歷史。
                    </p>
                    <button
                      type="button"
                      onClick={() => setHistorySearchQuery('')}
                      className="px-3 py-1 bg-[#18181B] text-white text-xs font-medium"
                    >
                      清除搜尋
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {historyGroups.map((group) => (
                      <section key={group.wornDate} className="space-y-2.5">
                        {/* Chrome History style Date Group Header */}
                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#D8D4CB]">
                          <div className="flex items-baseline gap-2 min-w-0">
                            <h4
                              className={`text-sm font-bold truncate ${
                                group.isFuture ? 'text-[#7C4421]' : 'text-[#18181B]'
                              }`}
                            >
                              {group.headerLabel}
                            </h4>
                            <span className="font-mono text-[10.5px] text-[#71717A] tabular-nums shrink-0">
                              {group.subLabel}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-[#71717A] tabular-nums shrink-0">
                            {group.entries.length} 筆
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {group.entries.map((entry) => {
                            const weatherSummary = formatWearHistoryWeatherSummary(entry);
                            const codes = Array.isArray(entry.itemCodes) ? entry.itemCodes : [];
                            const entryPeople = normalizePeopleTags(entry.people);
                            const entryLocation = String(entry.location || '').trim();
                            const isMetaOpen = editingMetaId === entry.id;
                            const resolvedList = codes.map((code) => ({
                              code,
                              garment: findItemByCodeOrId(items, code) || null,
                            }));
                            const validCount = resolvedList.filter((r) => Boolean(r.garment)).length;
                            const isPlannedBadge = Boolean(group.isFuture);

                            return (
                              <article
                                key={entry.id}
                                className="bg-white border border-[#E2DFD7] hover:border-[#18181B] transition-colors p-3 sm:p-3.5 space-y-2.5 min-w-0 w-full max-w-full overflow-x-hidden"
                              >
                                {/* Meta Row */}
                                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                    <span className="font-mono text-[10.5px] font-semibold text-[#18181B] tabular-nums">
                                      {entry.wornDate}
                                    </span>
                                    {isPlannedBadge && (
                                      <span className="px-1.5 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/40 text-[10px] font-semibold text-[#7C4421]">
                                        預訂
                                      </span>
                                    )}
                                    <span className="px-1.5 py-0.5 bg-[#F6F5F2] border border-[#E2DFD7] font-mono text-[10px] text-[#52525B] tabular-nums">
                                      {codes.length} 件
                                    </span>
                                    {entryLocation && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenMetaEditor(entry)}
                                        title="點擊編輯地點／人物標籤"
                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-[#FAF9F6] hover:bg-[#F4EAE2] border border-[#E2DFD7] hover:border-[#9A5B32]/45 text-[10px] font-medium text-[#52525B] hover:text-[#7C4421] max-w-full transition-colors"
                                      >
                                        <MapPin className="w-2.5 h-2.5 text-[#9A5B32] shrink-0" />
                                        <span className="truncate max-w-[140px]">{entryLocation}</span>
                                      </button>
                                    )}
                                    {entryPeople.map((person) => (
                                      <button
                                        key={person}
                                        type="button"
                                        onClick={() => handleOpenMetaEditor(entry)}
                                        title="點擊編輯地點／人物標籤"
                                        className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#F4EAE2]/85 hover:bg-[#F4EAE2] border border-[#9A5B32]/35 text-[10px] font-medium text-[#7C4421] max-w-full transition-colors"
                                      >
                                        <span className="truncate max-w-[120px]">#{person}</span>
                                      </button>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => handleOpenMetaEditor(entry)}
                                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 border text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                        isMetaOpen
                                          ? 'bg-[#18181B] text-white border-[#18181B]'
                                          : 'bg-white hover:bg-[#F6F5F2] text-[#71717A] hover:text-[#18181B] border-dashed border-[#D8D4CB]'
                                      }`}
                                    >
                                      {isMetaOpen ? (
                                        <span>收起</span>
                                      ) : (
                                        <span>+ 地點 / 人物</span>
                                      )}
                                    </button>
                                    {weatherSummary && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FAF9F6] border border-[#E2DFD7] text-[10.5px] text-[#52525B] max-w-full">
                                        <CloudSun className="w-3 h-3 text-[#9A5B32] shrink-0" />
                                        <span className="truncate">{weatherSummary}</span>
                                      </span>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      onCopyText?.(
                                        formatWearHistoryPlainText(entry, items),
                                        '已複製該筆穿搭歷史文字（含日期、天氣、地點、人物、短 ID 與備註）'
                                      )
                                    }
                                    title="複製此筆歷史文字（方便貼俾其他 AI）"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FAF9F6] hover:bg-[#EFECE5] border border-[#E2DFD7] text-[10.5px] font-medium text-[#52525B] hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <Copy className="w-3 h-3 text-[#9A5B32]" />
                                    <span>複製文字</span>
                                  </button>
                                </div>

                                {/* Inline Expandable Location & People Editor */}
                                {isMetaOpen && (
                                  <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-2.5 space-y-2 w-full max-w-full min-w-0 overflow-x-hidden animate-editorial-in">
                                    <WearHistoryMetaInputs
                                      compact
                                      location={draftMetaLocation}
                                      onChangeLocation={setDraftMetaLocation}
                                      people={draftMetaPeople}
                                      onChangePeople={setDraftMetaPeople}
                                      knownPeople={knownPeople}
                                    />
                                    <div className="flex items-center justify-end gap-1.5 pt-1">
                                      <button
                                        type="button"
                                        onClick={() => setEditingMetaId(null)}
                                        className="px-2.5 py-1 bg-white border border-[#D8D4CB] text-[11px] font-medium text-[#52525B] hover:text-[#18181B]"
                                      >
                                        取消
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSaveMetaEditor(entry.id)}
                                        className="px-3 py-1 bg-[#18181B] hover:bg-[#9A5B32] text-white text-[11px] font-semibold transition-colors"
                                      >
                                        儲存
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Optional Note */}
                                {entry.note && (
                                  <p className="text-xs text-[#18181B] bg-[#FAF9F6] border-l-2 border-[#9A5B32]/55 px-2.5 py-1.5 leading-relaxed break-words">
                                    {entry.note}
                                  </p>
                                )}

                                {/* Mini Thumbnails + Short IDs (responsive grid prevents right-edge clipping) */}
                                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 w-full min-w-0">
                                  {resolvedList.map(({ code, garment }) => (
                                    <div
                                      key={code}
                                      title={`${code}｜${
                                        garment
                                          ? `${garment.brand?.trim() ? `${garment.brand.trim()} ` : ''}${garment.name}`
                                          : '原單品已從衣櫃移除'
                                      }`}
                                      className="flex flex-col items-center min-w-0 w-full"
                                    >
                                      <div
                                        className={`w-11 h-11 rounded flex items-center justify-center p-1 overflow-hidden shrink-0 ${
                                          garment
                                            ? 'bg-white border border-[#E2DFD7]'
                                            : 'bg-[#ECEAE4] border border-dashed border-[#C8C3B8]'
                                        }`}
                                      >
                                        {garment?.mainImage ? (
                                          <img
                                            src={garment.mainImage}
                                            alt={garment.name}
                                            loading="lazy"
                                            decoding="async"
                                            className="max-w-full max-h-full object-contain"
                                          />
                                        ) : garment ? (
                                          <GarmentIllustration
                                            item={garment}
                                            className="w-full h-full"
                                          />
                                        ) : (
                                          <span className="text-[9px] font-medium text-[#71717A] select-none">
                                            已刪
                                          </span>
                                        )}
                                      </div>
                                      <span
                                        className={`mt-1 font-mono text-[9.5px] leading-tight tracking-tight text-center w-full whitespace-nowrap ${
                                          garment
                                            ? 'font-semibold text-[#18181B]'
                                            : 'font-medium text-[#71717A]'
                                        }`}
                                      >
                                        {code}
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                {/* Actions */}
                                <div className="pt-2 border-t border-[#F0EDE6] flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={validCount === 0}
                                    onClick={() => handleLoadHistory(entry)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-40 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                                  >
                                    <span>載入畫布</span>
                                    <ArrowUpRight className="w-3 h-3 shrink-0" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={validCount === 0}
                                    onClick={() => onSaveHistoryToDaily?.(entry)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F4EAE2] hover:bg-[#9A5B32] disabled:opacity-40 border border-[#9A5B32]/40 text-[#7C4421] hover:text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                                  >
                                    <BookmarkCheck className="w-3 h-3 shrink-0" />
                                    <span>收藏至日常穿搭</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onOpenEditWearHistory?.(entry)}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-[#F6F5F2] border border-[#E2DFD7] hover:border-[#18181B] text-[#52525B] hover:text-[#18181B] text-[11px] font-medium transition-colors whitespace-nowrap"
                                  >
                                    <Edit3 className="w-3 h-3 shrink-0" />
                                    <span>編輯</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteWearHistory?.(entry.id)}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-red-50 border border-[#E2DFD7] hover:border-red-300 text-[#71717A] hover:text-red-600 text-[11px] font-medium transition-colors whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3 h-3 shrink-0" />
                                    <span>刪除</span>
                                  </button>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </LookbookErrorBoundary>
      </div>

      {showAddPlannedModal && (
        <PlannedLookFormModal
          items={items}
          weather={weather}
          onSave={handleSaveNewPlanned}
          onClose={() => setShowAddPlannedModal(false)}
        />
      )}

      {editingPlannedEntry && (
        <PlannedLookFormModal
          items={items}
          weather={weather}
          initialEntry={editingPlannedEntry}
          onSave={(payload) => {
            onUpdatePlannedLook?.(editingPlannedEntry.id, payload);
            setEditingPlannedEntry(null);
          }}
          onClose={() => setEditingPlannedEntry(null)}
        />
      )}
    </div>
  );
}
