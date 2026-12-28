import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Luggage,
  Plus,
  Trash2,
  Lock,
  Unlock,
  Calendar,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Search,
  ArrowUpRight,
  Download,
  Edit3,
  PackageCheck,
  Layers,
} from 'lucide-react';
import { CATEGORIES } from '../data/defaultWardrobe';
import { getSubCategoriesForMain } from '../utils/taxonomy';
import { normalizeItemCode, hasItemReservedMarker } from '../utils/itemMeta';
import {
  PACKING_STATUS_OPTIONS,
  getTripItemsForTrip,
  getTripCodeSet,
  getPackingProgress,
  computeTripUsageStats,
  getTripDayCount,
  buildTripDayDate,
} from '../utils/travelCloset';
import {
  DEFAULT_ADVANCED_FILTERS,
  itemMatchesAdvancedFilters,
} from '../utils/wardrobeFilter';
import AdvancedFilterBar from './AdvancedFilterBar';
import GarmentIllustration from './GarmentIllustration';
import TravelItemPickerModal from './TravelItemPickerModal';
import LookbookCard from './LookbookCard';

const VALID_TRAVEL_SUBTABS = new Set(['checklist', 'ootd', 'travel-ootd', 'stats']);

export default function TravelClosetPanel({
  items = [],
  savedOotds = [],
  trips = [],
  tripItems = [],
  ootdLogs = [],
  activeTripId = null,
  initialSubTab = 'checklist',
  canvasGarments = [],
  isVisualPickerOpen,
  onOpenVisualPicker,
  onCloseVisualPicker,
  onLockTripMode,
  onUnlockTripMode,
  onCreateTrip,
  onUpdateTrip,
  onDeleteTrip,
  onAddTripItem,
  onRemoveTripItem,
  onUpdateTripItemStatus,
  onUpsertOotdLog,
  onDeleteOotdLog,
  onLoadOotdToCanvas,
  onUpdateOotd,
  onDeleteOotd,
  onCopyText,
  onLoadCodesToCanvas,
  onNotify,
  onClose,
}) {
  const [selectedTripId, setSelectedTripId] = useState(
    activeTripId || trips[0]?.id || ''
  );
  const [activeSubTab, setActiveSubTab] = useState(() =>
    VALID_TRAVEL_SUBTABS.has(initialSubTab) ? initialSubTab : 'checklist'
  ); // 'checklist' | 'ootd' | 'travel-ootd' | 'stats'
  const [travelOotdTripFilter, setTravelOotdTripFilter] = useState('all');
  const [showVisualPicker, setShowVisualPicker] = useState(Boolean(isVisualPickerOpen));

  useEffect(() => {
    if (VALID_TRAVEL_SUBTABS.has(initialSubTab)) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  useEffect(() => {
    if (typeof isVisualPickerOpen === 'boolean') {
      setShowVisualPicker(isVisualPickerOpen);
    }
  }, [isVisualPickerOpen]);
  const [showTripForm, setShowTripForm] = useState(null); // null | 'create' | 'edit'
  const [tripForm, setTripForm] = useState({
    name: '',
    startDate: '2027-01-15',
    endDate: '2027-01-19',
    location: '福岡',
    expectedTemp: '6–13°C',
    notes: '',
  });

  // Picker state inside Checklist tab
  const [showPicker, setShowPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCat, setPickerCat] = useState('全部');
  const [pickerSub, setPickerSub] = useState('全部');
  const [showPickerAdvFilter, setShowPickerAdvFilter] = useState(false);
  const [pickerFilters, setPickerFilters] = useState({ ...DEFAULT_ADVANCED_FILTERS });

  // OOTD editing state
  const [editingDayNum, setEditingDayNum] = useState(null);
  const [newLogDraft, setNewLogDraft] = useState(null);

  const selectedTrip = trips.find((t) => t.id === selectedTripId) || trips[0] || null;
  const isLockedToSelected = Boolean(selectedTrip && activeTripId === selectedTrip.id);

  const itemByCode = useMemo(() => {
    const map = {};
    for (const it of items) {
      const code = normalizeItemCode(it?.item_code);
      if (code) map[code] = it;
    }
    return map;
  }, [items]);

  const itemById = useMemo(() => {
    const map = {};
    for (const it of Array.isArray(items) ? items : []) {
      if (it?.id) map[it.id] = it;
    }
    return map;
  }, [items]);

  const tripNameMap = useMemo(() => {
    const map = {};
    for (const t of Array.isArray(trips) ? trips : []) {
      if (t?.id) map[t.id] = t.name || '旅行行程';
    }
    return map;
  }, [trips]);

  // All Travel OOTDs (moved from Lookbook into Travel Closet, lossless across both savedOotds & ootdLogs)
  const travelOotdEntries = useMemo(() => {
    const list = [];

    for (const o of Array.isArray(savedOotds) ? savedOotds : []) {
      if (!o || typeof o !== 'object' || !o.trip_id) continue;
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
        isTrip: true,
        tripId: o.trip_id,
        tripName: tripNameMap[o.trip_id] || '旅行行程',
        dayLabel: '',
        name: o.name || '旅行穿搭',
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
      if (!log || typeof log !== 'object' || !log.trip_id) continue;
      list.push({
        uid: `log:${log.id}`,
        source: 'ootdLogs',
        rawId: log.id,
        raw: log,
        isTrip: true,
        tripId: log.trip_id,
        tripName: tripNameMap[log.trip_id] || '旅行行程',
        dayLabel: log.day_label || '',
        name: log.occasion || log.day_label || '行程穿搭記錄',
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
  }, [savedOotds, ootdLogs, itemById, tripNameMap]);

  const filteredTravelOotdEntries = useMemo(() => {
    if (travelOotdTripFilter === 'all') return travelOotdEntries;
    return travelOotdEntries.filter((e) => e.tripId === travelOotdTripFilter);
  }, [travelOotdEntries, travelOotdTripFilter]);

  const handleApplyTravelOotdToCanvas = (entry) => {
    if (onLoadOotdToCanvas) {
      onLoadOotdToCanvas({
        ...entry.raw,
        name: entry.name,
        note: entry.note,
        canvasMode: entry.canvasMode,
        item_codes: entry.item_codes,
        items: entry.canvasItems,
      });
    } else if (entry?.item_codes?.length > 0) {
      onLoadCodesToCanvas?.(entry.item_codes);
    }
    onClose?.();
  };

  const handleUpdateTravelOotdEntry = (entry, patch) => {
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

  const handleDeleteTravelOotdEntry = (entry) => {
    if (entry.source === 'savedOotds') {
      onDeleteOotd?.(entry.rawId);
    } else {
      onDeleteOotdLog?.(entry.rawId);
      onNotify?.('已刪除該旅行 OOTD 記錄');
    }
  };

  const currentTripItems = useMemo(
    () => (selectedTrip ? getTripItemsForTrip(tripItems, selectedTrip.id) : []),
    [tripItems, selectedTrip]
  );

  const currentTripCodeSet = useMemo(
    () => (selectedTrip ? getTripCodeSet(tripItems, selectedTrip.id) : new Set()),
    [tripItems, selectedTrip]
  );

  const progress = useMemo(
    () => (selectedTrip ? getPackingProgress(tripItems, selectedTrip.id) : { total: 0, airport: 0, packed: 0, unpacked: 0, readyCount: 0, percent: 0 }),
    [tripItems, selectedTrip]
  );

  const usageStats = useMemo(
    () => (selectedTrip ? computeTripUsageStats(tripItems, ootdLogs, selectedTrip.id) : {}),
    [tripItems, ootdLogs, selectedTrip]
  );

  const currentTripLogs = useMemo(
    () => (selectedTrip ? ootdLogs.filter((l) => l.trip_id === selectedTrip.id) : []),
    [ootdLogs, selectedTrip]
  );

  const dayCount = useMemo(
    () => (selectedTrip ? getTripDayCount(selectedTrip, ootdLogs) : 1),
    [selectedTrip, ootdLogs]
  );

  const pickerSubOptions = useMemo(
    () => (pickerCat === '全部' ? [] : getSubCategoriesForMain(pickerCat)),
    [pickerCat]
  );

  const pickerFilteredItems = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return items.filter((it) => {
      if (pickerCat !== '全部' && it.category !== pickerCat) return false;
      if (pickerCat !== '全部' && pickerSub !== '全部' && it.sub_category !== pickerSub) {
        return false;
      }
      if (!itemMatchesAdvancedFilters(it, pickerFilters, { activeTripCodeSet: currentTripCodeSet })) {
        return false;
      }
      if (!q) return true;
      const hay = `${it.item_code || ''} ${it.brand || ''} ${it.name} ${it.category} ${it.sub_category || ''} ${it.color} ${it.material || ''} ${it.thickness || ''} ${(it.tags || []).join(' ')} ${it.reserved_note || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, pickerCat, pickerSub, pickerFilters, pickerSearch, currentTripCodeSet]);

  const groupedTripEntries = useMemo(() => {
    const groups = { airport: [], packed: [], unpacked: [] };
    for (const ti of currentTripItems) {
      const status = groups[ti.packing_status] ? ti.packing_status : 'unpacked';
      const garment = itemByCode[normalizeItemCode(ti.item_code)];
      if (garment) {
        groups[status].push({ entry: ti, garment });
      }
    }
    return groups;
  }, [currentTripItems, itemByCode]);

  const statsBuckets = useMemo(() => {
    const high = [];
    const single = [];
    const unused = [];
    for (const ti of currentTripItems) {
      const code = normalizeItemCode(ti.item_code);
      const garment = itemByCode[code];
      if (!garment) continue;
      const stat = usageStats[code] || { wearCount: 0, dayLabels: [] };
      const row = { entry: ti, garment, stat };
      if (stat.wearCount >= 2) high.push(row);
      else if (stat.wearCount === 1) single.push(row);
      else unused.push(row);
    }
    high.sort((a, b) => b.stat.wearCount - a.stat.wearCount);
    return { high, single, unused };
  }, [currentTripItems, itemByCode, usageStats]);

  const openCreateForm = () => {
    setTripForm({
      name: '',
      startDate: '2027-01-15',
      endDate: '2027-01-19',
      location: '福岡',
      expectedTemp: '6–13°C',
      notes: '',
    });
    setShowTripForm('create');
  };

  const openEditForm = () => {
    if (!selectedTrip) return;
    setTripForm({
      name: selectedTrip.name || '',
      startDate: selectedTrip.startDate || '',
      endDate: selectedTrip.endDate || selectedTrip.startDate || '',
      location: selectedTrip.location || '',
      expectedTemp: selectedTrip.expectedTemp || '',
      notes: selectedTrip.notes || '',
    });
    setShowTripForm('edit');
  };

  const handleSubmitTripForm = (e) => {
    e.preventDefault();
    const cleanedName = tripForm.name.trim();
    if (!cleanedName) return;
    if (showTripForm === 'create') {
      const createdId = onCreateTrip?.({
        name: cleanedName,
        startDate: tripForm.startDate,
        endDate: tripForm.endDate || tripForm.startDate,
        location: tripForm.location.trim(),
        expectedTemp: tripForm.expectedTemp.trim(),
        notes: tripForm.notes.trim(),
      });
      if (createdId) setSelectedTripId(createdId);
    } else if (showTripForm === 'edit' && selectedTrip) {
      onUpdateTrip?.(selectedTrip.id, {
        name: cleanedName,
        startDate: tripForm.startDate,
        endDate: tripForm.endDate || tripForm.startDate,
        location: tripForm.location.trim(),
        expectedTemp: tripForm.expectedTemp.trim(),
        notes: tripForm.notes.trim(),
      });
    }
    setShowTripForm(null);
  };

  const handleSaveCanvasToDay = (dayNum, existingLog) => {
    if (!selectedTrip || canvasGarments.length === 0) {
      onNotify?.('畫布目前空白，請先於畫布擺放單品', 'error');
      return;
    }
    const codes = [];
    let autoAdded = 0;
    for (const g of canvasGarments) {
      const code = normalizeItemCode(g?.item_code);
      if (!code) continue;
      if (!codes.includes(code)) codes.push(code);
      if (!currentTripCodeSet.has(code)) {
        onAddTripItem?.(selectedTrip.id, code, 'unpacked');
        autoAdded++;
      }
    }
    const logPayload = {
      id: existingLog?.id || `log-${selectedTrip.id}-d${dayNum}-${Date.now()}`,
      trip_id: selectedTrip.id,
      date: existingLog?.date || buildTripDayDate(selectedTrip, dayNum),
      day_label: `Day ${dayNum}`,
      weather_note: existingLog?.weather_note || selectedTrip.expectedTemp || '',
      occasion: existingLog?.occasion || `第 ${dayNum} 日行程穿搭`,
      status: existingLog?.status || 'planned',
      item_codes: codes,
      note: existingLog?.note || '',
    };
    onUpsertOotdLog?.(logPayload);
    onNotify?.(
      autoAdded > 0
        ? `📥 已存入 Day ${dayNum} OOTD（並自動將 ${autoAdded} 件新單品加入旅行衣櫃）`
        : `📥 已將目前畫布穿搭存入 Day ${dayNum} OOTD`
    );
  };

  const toggleItemInDayLog = (dayNum, existingLog, itemCode) => {
    if (!selectedTrip) return;
    const code = normalizeItemCode(itemCode);
    const currCodes = existingLog?.item_codes || [];
    const nextCodes = currCodes.includes(code)
      ? currCodes.filter((c) => c !== code)
      : [...currCodes, code];
    onUpsertOotdLog?.({
      id: existingLog?.id || `log-${selectedTrip.id}-d${dayNum}-${Date.now()}`,
      trip_id: selectedTrip.id,
      date: existingLog?.date || buildTripDayDate(selectedTrip, dayNum),
      day_label: `Day ${dayNum}`,
      weather_note: existingLog?.weather_note || selectedTrip.expectedTemp || '',
      occasion: existingLog?.occasion || `第 ${dayNum} 日行程穿搭`,
      status: existingLog?.status || 'planned',
      item_codes: nextCodes,
      note: existingLog?.note || '',
    });
  };

  const renderWearBadge = (code) => {
    const stat = usageStats[normalizeItemCode(code)];
    const count = stat?.wearCount || 0;
    if (count >= 2) {
      return (
        <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 bg-emerald-50 border border-emerald-300 text-emerald-800 whitespace-nowrap">
          ×{count} 次
        </span>
      );
    }
    if (count === 1) {
      return (
        <span className="font-mono text-[9.5px] font-semibold px-1.5 py-0.5 bg-amber-50 border border-amber-300 text-amber-800 whitespace-nowrap">
          ×1 次
        </span>
      );
    }
    return (
      <span className="font-mono text-[9.5px] font-medium px-1.5 py-0.5 bg-[#F6F5F2] border border-[#D8D4CB] text-[#71717A] whitespace-nowrap">
        未安排
      </span>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="旅行衣櫃工作室"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-[#F6F5F2] border border-[#18181B] shadow-float h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh] flex flex-col overflow-hidden animate-editorial-in"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-start justify-between gap-2.5 w-full md:w-auto min-w-0">
            <div className="flex items-start gap-2.5 min-w-0">
              <Luggage className="w-5 h-5 text-[#52525B] shrink-0 mt-1" />
              <div className="min-w-0">
                <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
                  TRAVEL CLOSET // 行程清單 × 旅行 OOTD × 減重分析
                </p>
                <h3 className="text-base font-bold text-[#18181B]">旅行衣櫃</h3>
                <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
                  規劃行程行李及旅行 OOTD
                </p>
              </div>
            </div>
            {/* Mobile-only Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉旅行衣櫃"
              className="md:hidden p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedTrip && (
              <button
                type="button"
                onClick={() => {
                  if (isLockedToSelected) {
                    onUnlockTripMode?.();
                  } else {
                    onLockTripMode?.(selectedTrip.id);
                    onClose?.();
                  }
                }}
                className={`w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isLockedToSelected
                    ? 'bg-[#9A5B32] text-white border-[#9A5B32] hover:bg-[#7C4421]'
                    : 'bg-[#18181B] text-white border-[#18181B] hover:bg-[#9A5B32]'
                }`}
              >
                {isLockedToSelected ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>解除鎖定（返回全衣櫃）</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>鎖定此旅行衣櫃襯衫</span>
                  </>
                )}
              </button>
            )}
            {/* Desktop-only Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉旅行衣櫃"
              className="hidden md:inline-flex p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Trip Selector Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] border-b border-[#E2DFD7] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {trips.map((t) => {
              const active = selectedTrip?.id === t.id;
              const locked = activeTripId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTripId(t.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3 text-[#D8B296]" />}
                  <span>{t.name}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/35 text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增行程</span>
            </button>
          </div>

          {selectedTrip && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openEditForm}
                className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[11px] font-medium text-[#18181B]"
              >
                <Edit3 className="w-3 h-3 text-[#9A5B32]" />
                <span>編輯行程</span>
              </button>
              {trips.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteTrip?.(selectedTrip.id);
                    const next = trips.find((t) => t.id !== selectedTrip.id);
                    if (next) setSelectedTripId(next.id);
                  }}
                  className="p-1.5 bg-white border border-[#D8D4CB] hover:border-red-400 text-[#71717A] hover:text-red-600"
                  title="刪除此行程"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Create / Edit Trip Inline Form */}
        {showTripForm && (
          <form
            onSubmit={handleSubmitTripForm}
            className="px-4 sm:px-5 py-3 bg-[#FFFDF9] border-b border-[#9A5B32] grid grid-cols-1 sm:grid-cols-6 gap-2.5 shrink-0"
          >
            <div className="sm:col-span-2">
              <label className="block text-[10.5px] font-semibold mb-0.5">行程名稱 *</label>
              <input
                type="text"
                required
                value={tripForm.name}
                onChange={(e) => setTripForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="例：福岡 1月"
                className="w-full px-2.5 py-1.5 border border-[#D8D4CB] text-xs bg-white focus:border-[#18181B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold mb-0.5">出發日期</label>
              <input
                type="date"
                value={tripForm.startDate}
                onChange={(e) => setTripForm((p) => ({ ...p, startDate: e.target.value }))}
                className="w-full px-2 py-1.5 border border-[#D8D4CB] text-xs font-mono bg-white focus:border-[#18181B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold mb-0.5">回程日期</label>
              <input
                type="date"
                value={tripForm.endDate}
                onChange={(e) => setTripForm((p) => ({ ...p, endDate: e.target.value }))}
                className="w-full px-2 py-1.5 border border-[#D8D4CB] text-xs font-mono bg-white focus:border-[#18181B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold mb-0.5">地點</label>
              <input
                type="text"
                value={tripForm.location}
                onChange={(e) => setTripForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="福岡"
                className="w-full px-2.5 py-1.5 border border-[#D8D4CB] text-xs bg-white focus:border-[#18181B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold mb-0.5">預計氣溫</label>
              <input
                type="text"
                value={tripForm.expectedTemp}
                onChange={(e) => setTripForm((p) => ({ ...p, expectedTemp: e.target.value }))}
                placeholder="6–13°C"
                className="w-full px-2.5 py-1.5 border border-[#D8D4CB] text-xs font-mono bg-white focus:border-[#18181B] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <input
                type="text"
                value={tripForm.notes}
                onChange={(e) => setTripForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="行程備註（例：行街多，需要輕便防水鞋款）"
                className="w-full px-2.5 py-1.5 border border-[#D8D4CB] text-xs bg-white focus:border-[#18181B] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTripForm(null)}
                className="px-3 py-1.5 bg-white border border-[#D8D4CB] text-xs"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold"
              >
                {showTripForm === 'create' ? '建立行程' : '儲存修改'}
              </button>
            </div>
          </form>
        )}

        {/* Sub-Tabs */}
        <div className="px-4 sm:px-5 bg-white border-b border-[#E2DFD7] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'checklist', icon: PackageCheck, label: '行程清單', count: progress.total },
            { id: 'ootd', icon: Calendar, label: '每日規劃', count: currentTripLogs.length },
            { id: 'travel-ootd', icon: Layers, label: '旅行 OOTD', count: travelOotdEntries.length },
            { id: 'stats', icon: BarChart3, label: '減重分析', count: null },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#9A5B32] text-[#18181B]'
                    : 'border-transparent text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span className="font-mono text-[10.5px] tabular-nums">({tab.count})</span>
                )}
              </button>
            );
          })}
          {selectedTrip && (
            <button
              type="button"
              onClick={() => {
                setShowVisualPicker(true);
                onOpenVisualPicker?.();
              }}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 my-1 bg-[#9A5B32] hover:bg-[#7C4421] text-white text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>從衣櫃加入單品</span>
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-scroll [scrollbar-gutter:stable] p-4 sm:p-5 space-y-4 min-h-0">
          {activeSubTab === 'travel-ootd' ? (
            /* Moved Travel OOTD Gallery (formerly inside Lookbook) */
            <div className="space-y-4">
              {trips.length > 0 && (
                <div className="bg-white border border-[#E2DFD7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setTravelOotdTripFilter('all')}
                      className={`px-2.5 py-1 border text-xs font-semibold transition-colors whitespace-nowrap ${
                        travelOotdTripFilter === 'all'
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                      }`}
                    >
                      <span>全部行程</span>
                      <span className="ml-1 font-mono text-[10px] tabular-nums">
                        ({travelOotdEntries.length})
                      </span>
                    </button>
                    {trips.map((t) => {
                      const count = travelOotdEntries.filter((e) => e.tripId === t.id).length;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTravelOotdTripFilter(t.id)}
                          className={`px-2.5 py-1 border text-xs font-semibold transition-colors whitespace-nowrap ${
                            travelOotdTripFilter === t.id
                              ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                              : 'bg-[#FAF9F6] text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32]'
                          }`}
                        >
                          <span>{t.name}</span>
                          <span className="ml-1 font-mono text-[10px] tabular-nums">
                            ({count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('ootd')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/35 text-[11px] font-semibold transition-colors whitespace-nowrap"
                  >
                    <Calendar className="w-3 h-3" />
                    <span>前往每日規劃 (Day 1–N)</span>
                  </button>
                </div>
              )}

              {filteredTravelOotdEntries.length === 0 ? (
                <div className="py-14 px-6 text-center bg-white border border-dashed border-[#D8D4CB] space-y-3">
                  <Layers className="w-7 h-7 text-[#9A5B32] mx-auto opacity-80" />
                  <div>
                    <p className="text-sm font-bold text-[#18181B] mb-1">
                      尚未建立旅行 OOTD 記錄
                    </p>
                    <p className="text-xs text-[#71717A] max-w-md mx-auto">
                      可於「每日規劃」分頁中為行程 Day 1 ~ Day N 指派或存入每日 OOTD，所有旅行穿搭記錄均會集中顯示於此。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('ootd')}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>開始規劃每日 OOTD</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredTravelOotdEntries.map((entry, idx) => (
                    <LookbookCard
                      key={entry.uid}
                      entry={entry}
                      index={idx}
                      items={items}
                      trips={trips}
                      onApplyToCanvas={handleApplyTravelOotdToCanvas}
                      onUpdateEntry={handleUpdateTravelOotdEntry}
                      onDeleteEntry={handleDeleteTravelOotdEntry}
                      onCopyText={onCopyText}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : !selectedTrip ? (
            <div className="bg-white border border-dashed border-[#D8D4CB] p-8 text-center">
              <p className="text-sm font-semibold text-[#18181B]">尚未建立旅行行程</p>
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-3 px-4 py-2 bg-[#18181B] text-white text-xs font-semibold"
              >
                ＋ 建立第一個旅行衣櫃
              </button>
            </div>
          ) : activeSubTab === 'checklist' ? (
            <>
              {/* Trip Summary & Packing Progress Bar */}
              <div className="bg-white border border-[#E2DFD7] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-[#52525B] flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#18181B]">{selectedTrip.name}</span>
                    {(selectedTrip.startDate || selectedTrip.endDate) && (
                      <span className="font-mono text-[10.5px] px-1.5 py-0.5 bg-[#FAF9F6] border border-[#E2DFD7]">
                        {selectedTrip.startDate || '?'} → {selectedTrip.endDate || '?'}
                      </span>
                    )}
                    {selectedTrip.location && (
                      <span className="text-[11px]">📍 {selectedTrip.location}</span>
                    )}
                    {selectedTrip.expectedTemp && (
                      <span className="font-mono text-[10.5px] text-[#9A5B32]">
                        {selectedTrip.expectedTemp}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPicker((v) => !v)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      showPicker
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-[#F4EAE2] text-[#7C4421] border-[#9A5B32]/40 hover:bg-[#9A5B32] hover:text-white'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showPicker ? '收起挑選清單' : '從衣櫃加入單品'}</span>
                  </button>
                </div>

                {selectedTrip.notes && (
                  <p className="text-[11px] text-[#71717A]">{selectedTrip.notes}</p>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#18181B]">
                      執箱進度：{progress.readyCount} / {progress.total} 件已就緒（含機場套裝 {progress.airport} 件、已執 {progress.packed} 件）
                    </span>
                    <span className="font-mono font-bold text-[#9A5B32]">{progress.percent}%</span>
                  </div>
                  <div className="h-2 bg-[#EFECE5] overflow-hidden">
                    <div
                      className="h-full bg-[#9A5B32] transition-all duration-300"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Collapsible Multi-Filter Garment Picker */}
              {showPicker && (
                <div className="bg-[#FFFDF9] border border-[#9A5B32]/50 p-3.5 space-y-2.5 animate-editorial-in">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#18181B]">
                      從全衣櫃挑選單品加入「{selectedTrip.name}」
                    </h4>
                    <span className="font-mono text-[10px] text-[#71717A]">
                      符合條件：{pickerFilteredItems.length} 件
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                        placeholder="搜尋短 ID（如 OUT-001）、品牌、名稱、物料..."
                        className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
                      />
                    </div>
                    <select
                      value={pickerCat}
                      onChange={(e) => {
                        setPickerCat(e.target.value);
                        setPickerSub('全部');
                      }}
                      className="px-2 py-1.5 bg-white border border-[#D8D4CB] text-xs"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {pickerSubOptions.length > 0 && (
                      <select
                        value={pickerSub}
                        onChange={(e) => setPickerSub(e.target.value)}
                        className="px-2 py-1.5 bg-white border border-[#D8D4CB] text-xs"
                      >
                        <option value="全部">全部細分類</option>
                        {pickerSubOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <AdvancedFilterBar
                    filters={pickerFilters}
                    onChangeFilters={setPickerFilters}
                    isOpen={showPickerAdvFilter}
                    onToggleOpen={() => setShowPickerAdvFilter((v) => !v)}
                    showTripMembershipFilter
                    tripName={selectedTrip.name}
                  />

                  <div className="max-h-60 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pt-1">
                    {pickerFilteredItems.map((it) => {
                      const code = normalizeItemCode(it.item_code);
                      const inTrip = currentTripCodeSet.has(code);
                      return (
                        <div
                          key={it.id}
                          className={`flex items-center justify-between gap-2 p-2 border bg-white ${
                            inTrip ? 'border-emerald-300 bg-emerald-50/40' : 'border-[#E2DFD7]'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <div className="w-9 h-9 bg-[#FAF9F6] border border-[#EFECE5] shrink-0 flex items-center justify-center p-0.5 overflow-hidden">
                              {it.mainImage ? (
                                <img
                                  src={it.mainImage}
                                  alt={it.name}
                                  loading="lazy"
                                  className="max-w-full max-h-full object-contain"
                                />
                              ) : (
                                <GarmentIllustration item={it} className="w-7 h-7" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 flex-wrap">
                                <span className="font-mono text-[9.5px] font-bold text-[#9A5B32]">
                                  {code}
                                </span>
                                {hasItemReservedMarker(it) && (
                                  <span className="text-[9px] px-1 bg-amber-100 text-amber-800">
                                    預留
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-[#18181B] truncate">
                                {it.name}
                              </p>
                              <p className="text-[9.5px] text-[#71717A] truncate">
                                {it.color} · {it.material || '—'} · {it.thickness || '—'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (inTrip) {
                                onRemoveTripItem?.(selectedTrip.id, code);
                              } else {
                                onAddTripItem?.(selectedTrip.id, code, 'unpacked');
                              }
                            }}
                            className={`px-2 py-1 text-[10.5px] font-semibold border shrink-0 transition-colors ${
                              inTrip
                                ? 'bg-white border-red-200 text-red-600 hover:bg-red-50'
                                : 'bg-[#18181B] border-[#18181B] text-white hover:bg-[#9A5B32]'
                            }`}
                          >
                            {inTrip ? '移出' : '加入'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Grouped Checklist Sections: Airport / Packed / Unpacked */}
              {[
                { key: 'airport', title: '✈️ 去程機場上身套裝', desc: '出發當日著上身，不計入寄艙重量' },
                { key: 'packed', title: '✅ 已執入箱', desc: '已完成執拾並放入行李箱' },
                { key: 'unpacked', title: '⬜ 未執', desc: '尚待執拾或準備中' },
              ].map((section) => {
                const rows = groupedTripEntries[section.key] || [];
                return (
                  <div key={section.key} className="bg-white border border-[#E2DFD7] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 border-b border-[#F0EDE6] pb-2">
                      <div>
                        <h4 className="text-xs font-bold text-[#18181B]">
                          {section.title}（{rows.length}）
                        </h4>
                        <p className="text-[10px] text-[#71717A]">{section.desc}</p>
                      </div>
                    </div>

                    {rows.length === 0 ? (
                      <p className="text-[11px] text-[#A1A1AA] py-1">目前未有單品在此分組。</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {rows.map(({ entry, garment }) => {
                          const code = normalizeItemCode(entry.item_code);
                          return (
                            <div
                              key={entry.id}
                              className="p-2.5 bg-[#FAF9F6] border border-[#E2DFD7] flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-11 h-11 bg-white border border-[#E2DFD7] shrink-0 flex items-center justify-center p-0.5 overflow-hidden">
                                  {garment.mainImage ? (
                                    <img
                                      src={garment.mainImage}
                                      alt={garment.name}
                                      loading="lazy"
                                      className="max-w-full max-h-full object-contain"
                                    />
                                  ) : (
                                    <GarmentIllustration item={garment} className="w-8 h-8" />
                                  )}
                                </div>
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono text-[9.5px] font-bold px-1 bg-white border border-[#D8D4CB] text-[#9A5B32]">
                                      {code}
                                    </span>
                                    {renderWearBadge(code)}
                                    {hasItemReservedMarker(garment) && (
                                      <span className="text-[9px] px-1 bg-amber-100 text-amber-800 border border-amber-200">
                                        預留：{garment.reserved_note || garment.reserved_date}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs font-semibold text-[#18181B] truncate">
                                    {garment.brand ? `${garment.brand} · ` : ''}
                                    {garment.name}
                                  </p>
                                  <p className="text-[10px] text-[#71717A] truncate">
                                    {garment.category}
                                    {garment.sub_category ? `／${garment.sub_category}` : ''} · {garment.color}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <div className="inline-flex border border-[#D8D4CB] bg-white">
                                  {PACKING_STATUS_OPTIONS.map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() =>
                                        onUpdateTripItemStatus?.(selectedTrip.id, code, opt.id)
                                      }
                                      title={opt.label}
                                      className={`px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors ${
                                        entry.packing_status === opt.id
                                          ? 'bg-[#18181B] text-white'
                                          : 'text-[#71717A] hover:text-[#18181B]'
                                      }`}
                                    >
                                      {opt.id === 'airport'
                                        ? '機場'
                                        : opt.id === 'packed'
                                        ? '已執'
                                        : '未執'}
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onRemoveTripItem?.(selectedTrip.id, code)}
                                  className="text-[10px] text-[#71717A] hover:text-red-600"
                                >
                                  移出旅行櫃
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          ) : activeSubTab === 'ootd' ? (
            /* Daily OOTD Slots inside Travel Closet */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E2DFD7] p-3">
                <p className="text-xs text-[#52525B]">
                  從「{selectedTrip.name}」內現有 {progress.total} 件單品為每日安排 OOTD，系統會自動統計每件單品穿著次數。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const nextDay = dayCount + 1;
                    setNewLogDraft({
                      trip_id: selectedTrip.id,
                      date: buildTripDayDate(selectedTrip, nextDay),
                      day_label: `Day ${nextDay}`,
                      weather_note: selectedTrip.expectedTemp || '',
                      occasion: '',
                      status: 'planned',
                      item_codes: [],
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#18181B] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增一日</span>
                </button>
              </div>

              {newLogDraft && (
                <div className="bg-[#FFFDF9] border border-[#9A5B32] p-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newLogDraft.day_label}
                    onChange={(e) => setNewLogDraft((d) => ({ ...d, day_label: e.target.value }))}
                    className="w-20 px-2 py-1 border border-[#D8D4CB] text-xs font-mono bg-white"
                  />
                  <input
                    type="date"
                    value={newLogDraft.date}
                    onChange={(e) => setNewLogDraft((d) => ({ ...d, date: e.target.value }))}
                    className="px-2 py-1 border border-[#D8D4CB] text-xs font-mono bg-white"
                  />
                  <input
                    type="text"
                    placeholder="場合（例：天神行街）"
                    value={newLogDraft.occasion}
                    onChange={(e) => setNewLogDraft((d) => ({ ...d, occasion: e.target.value }))}
                    className="flex-1 min-w-[160px] px-2 py-1 border border-[#D8D4CB] text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpsertOotdLog?.({
                        ...newLogDraft,
                        id: `log-${selectedTrip.id}-${Date.now()}`,
                      });
                      setNewLogDraft(null);
                    }}
                    className="px-3 py-1 bg-[#18181B] text-white text-xs font-semibold"
                  >
                    建立
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewLogDraft(null)}
                    className="px-2 py-1 border border-[#D8D4CB] text-xs bg-white"
                  >
                    取消
                  </button>
                </div>
              )}

              {Array.from({ length: dayCount }, (_, i) => i + 1).map((dayNum) => {
                const dayLabel = `Day ${dayNum}`;
                const existingLog = currentTripLogs.find(
                  (l) => String(l.day_label || '').toLowerCase() === dayLabel.toLowerCase()
                );
                const codes = existingLog?.item_codes || [];
                const isEditing = editingDayNum === dayNum;
                const dateDisplay = existingLog?.date || buildTripDayDate(selectedTrip, dayNum);

                return (
                  <div
                    key={dayLabel}
                    className="bg-white border border-[#E2DFD7] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 bg-[#18181B] text-white">
                          {dayLabel}
                        </span>
                        {dateDisplay && (
                          <span className="font-mono text-[10.5px] text-[#71717A]">
                            {dateDisplay}
                          </span>
                        )}
                        <input
                          type="text"
                          value={existingLog?.occasion || ''}
                          onChange={(e) =>
                            onUpsertOotdLog?.({
                              id: existingLog?.id || `log-${selectedTrip.id}-d${dayNum}-${Date.now()}`,
                              trip_id: selectedTrip.id,
                              date: dateDisplay,
                              day_label: dayLabel,
                              weather_note: existingLog?.weather_note || selectedTrip.expectedTemp || '',
                              occasion: e.target.value,
                              status: existingLog?.status || 'planned',
                              item_codes: codes,
                              note: existingLog?.note || '',
                            })
                          }
                          placeholder="輸入當日場合（例：大濠公園／晚餐）"
                          className="px-2 py-0.5 text-xs bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none min-w-[160px]"
                        />
                        <input
                          type="text"
                          value={existingLog?.weather_note || ''}
                          onChange={(e) =>
                            onUpsertOotdLog?.({
                              id: existingLog?.id || `log-${selectedTrip.id}-d${dayNum}-${Date.now()}`,
                              trip_id: selectedTrip.id,
                              date: dateDisplay,
                              day_label: dayLabel,
                              weather_note: e.target.value,
                              occasion: existingLog?.occasion || '',
                              status: existingLog?.status || 'planned',
                              item_codes: codes,
                              note: existingLog?.note || '',
                            })
                          }
                          placeholder="天氣備註"
                          className="w-24 px-2 py-0.5 text-[11px] font-mono bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpsertOotdLog?.({
                              id: existingLog?.id || `log-${selectedTrip.id}-d${dayNum}-${Date.now()}`,
                              trip_id: selectedTrip.id,
                              date: dateDisplay,
                              day_label: dayLabel,
                              weather_note: existingLog?.weather_note || selectedTrip.expectedTemp || '',
                              occasion: existingLog?.occasion || '',
                              status: existingLog?.status === 'worn' ? 'planned' : 'worn',
                              item_codes: codes,
                              note: existingLog?.note || '',
                            })
                          }
                          className={`px-2 py-0.5 text-[10px] font-semibold border ${
                            existingLog?.status === 'worn'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-white border-[#D8D4CB] text-[#52525B]'
                          }`}
                        >
                          {existingLog?.status === 'worn' ? '✓ 已着' : '📌 預留'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleSaveCanvasToDay(dayNum, existingLog)}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/35 text-[10.5px] font-semibold"
                        >
                          <Download className="w-3 h-3" />
                          <span>存入畫布</span>
                        </button>
                        {codes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onLoadCodesToCanvas?.(codes);
                              onClose?.();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-[#18181B] hover:text-white border border-[#18181B]/30 text-[10.5px] font-semibold"
                          >
                            <ArrowUpRight className="w-3 h-3" />
                            <span>載入畫布</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingDayNum(isEditing ? null : dayNum)}
                          className="px-2 py-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[10.5px] font-semibold"
                        >
                          {isEditing ? '完成揀衫' : '從旅行櫃揀衫'}
                        </button>
                        {existingLog && (
                          <button
                            type="button"
                            onClick={() => onDeleteOotdLog?.(existingLog.id)}
                            className="p-1 text-[#71717A] hover:text-red-600"
                            title="清空此日紀錄"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Assigned Garment Chips */}
                    {codes.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {codes.map((c) => {
                          const g = itemByCode[c];
                          if (!g) return null;
                          const stat = usageStats[c];
                          return (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FAF9F6] border border-[#D8D4CB] text-[11px]"
                            >
                              <span className="font-mono text-[9.5px] font-bold text-[#9A5B32]">
                                {c}
                              </span>
                              <span className="max-w-[140px] truncate">{g.name}</span>
                              {stat?.wearCount >= 2 && (
                                <span className="text-[9px] text-emerald-700 font-mono">
                                  ×{stat.wearCount}
                                </span>
                              )}
                              {hasItemReservedMarker(g) && (
                                <span className="text-[9px] text-amber-700" title={g.reserved_note}>
                                  (預留)
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#A1A1AA]">尚未安排當日 OOTD。</p>
                    )}

                    {/* Inline Trip-Only Garment Selector */}
                    {isEditing && (
                      <div className="pt-2 border-t border-[#F0EDE6] flex flex-wrap gap-1.5">
                        {currentTripItems.length === 0 ? (
                          <p className="text-[11px] text-[#9A5B32]">
                            此旅行衣櫃目前空白，請先於「執箱 Checklist」加入單品。
                          </p>
                        ) : (
                          currentTripItems.map((ti) => {
                            const code = normalizeItemCode(ti.item_code);
                            const g = itemByCode[code];
                            if (!g) return null;
                            const picked = codes.includes(code);
                            return (
                              <button
                                key={code}
                                type="button"
                                onClick={() => toggleItemInDayLog(dayNum, existingLog, code)}
                                className={`inline-flex items-center gap-1 px-2 py-1 text-[10.5px] border transition-colors ${
                                  picked
                                    ? 'bg-[#18181B] text-white border-[#18181B]'
                                    : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32]'
                                }`}
                              >
                                <span className={`font-mono text-[9.5px] ${picked ? 'text-[#D8B296]' : 'text-[#9A5B32]'}`}>
                                  {code}
                                </span>
                                <span className="max-w-[140px] truncate">{g.name}</span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* Tab 3: Wear Count & Luggage Weight-Trimming Analytics */
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-emerald-50/70 border border-emerald-200 p-3">
                  <p className="text-[10.5px] font-semibold text-emerald-800">高利用率（≥2 次）</p>
                  <p className="text-2xl font-mono font-bold text-emerald-900 mt-0.5">
                    {statsBuckets.high.length}
                  </p>
                </div>
                <div className="bg-amber-50/70 border border-amber-200 p-3">
                  <p className="text-[10.5px] font-semibold text-amber-800">僅著 1 次（可考慮精簡）</p>
                  <p className="text-2xl font-mono font-bold text-amber-900 mt-0.5">
                    {statsBuckets.single.length}
                  </p>
                </div>
                <div className="bg-[#FAF9F6] border border-[#D8D4CB] p-3">
                  <p className="text-[10.5px] font-semibold text-[#52525B]">未安排穿著（建議減重）</p>
                  <p className="text-2xl font-mono font-bold text-[#18181B] mt-0.5">
                    {statsBuckets.unused.length}
                  </p>
                </div>
              </div>

              {[
                {
                  title: '⚠️ 未安排穿著單品（出發前可考慮拎走減重）',
                  rows: statsBuckets.unused,
                  icon: AlertTriangle,
                  tone: 'border-[#D8D4CB] bg-white',
                },
                {
                  title: '💡 僅著 1 次單品（可評估能否改用高利用率單品替代）',
                  rows: statsBuckets.single,
                  icon: AlertTriangle,
                  tone: 'border-amber-200 bg-[#FFFDF7]',
                },
                {
                  title: '✅ 高利用率主力單品（穿著 2 次或以上）',
                  rows: statsBuckets.high,
                  icon: CheckCircle2,
                  tone: 'border-emerald-200 bg-white',
                },
              ].map((group) => (
                <div key={group.title} className={`border p-3.5 space-y-2 ${group.tone}`}>
                  <h4 className="text-xs font-bold text-[#18181B]">
                    {group.title}（{group.rows.length} 件）
                  </h4>
                  {group.rows.length === 0 ? (
                    <p className="text-[11px] text-[#A1A1AA]">目前沒有符合條件的單品。</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {group.rows.map(({ entry, garment, stat }) => {
                        const code = normalizeItemCode(entry.item_code);
                        return (
                          <div
                            key={entry.id}
                            className="p-2 bg-white border border-[#E2DFD7] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[9.5px] font-bold text-[#9A5B32]">
                                  {code}
                                </span>
                                {renderWearBadge(code)}
                                {stat.dayLabels?.length > 0 && (
                                  <span className="text-[9.5px] font-mono text-[#71717A]">
                                    {stat.dayLabels.join('、')}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-[#18181B] truncate mt-0.5">
                                {garment.brand ? `${garment.brand} · ` : ''}
                                {garment.name}
                              </p>
                            </div>
                            {stat.wearCount === 0 && (
                              <button
                                type="button"
                                onClick={() => onRemoveTripItem?.(selectedTrip.id, code)}
                                className="px-2 py-1 text-[10px] text-red-600 border border-red-200 hover:bg-red-50 shrink-0"
                              >
                                移出減重
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showVisualPicker && selectedTrip && (
        <TravelItemPickerModal
          trip={selectedTrip}
          items={items}
          tripItems={tripItems}
          onClose={() => {
            setShowVisualPicker(false);
            onCloseVisualPicker?.();
          }}
          onBatchAdd={(codes, targetStatus) => {
            codes.forEach((code) => {
              onAddTripItem?.(selectedTrip.id, code, targetStatus || 'unpacked');
            });
            const statusLabel =
              PACKING_STATUS_OPTIONS.find((s) => s.id === targetStatus)?.label || '未執';
            onNotify?.(
              `已將 ${codes.length} 件單品加入「${selectedTrip.name}」（${statusLabel}）`
            );
          }}
        />
      )}
    </div>
  );
}
