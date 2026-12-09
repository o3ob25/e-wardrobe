import React, { useState, useMemo } from 'react';
import {
  X,
  Luggage,
  Bookmark,
  Trash2,
  ArrowUpRight,
  Plus,
  CheckSquare,
  Square,
  Calendar,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { ITEM_CATEGORIES } from '../data/defaultWardrobe';
import GarmentIllustration from './GarmentIllustration';

export default function LookbookTravelModal({
  items,
  savedOotds,
  trips,
  onClose,
  onLoadOotdToCanvas,
  onDeleteOotd,
  onUpdateTrips,
  onNotify,
}) {
  const [activeTab, setActiveTab] = useState('travel'); // 'lookbook' | 'travel'
  const [selectedTripId, setSelectedTripId] = useState(trips[0]?.id || '');
  const [showNewTripForm, setShowNewTripForm] = useState(false);
  const [newTripName, setNewTripName] = useState('');
  const [newTripStart, setNewTripStart] = useState('2027-02-14');
  const [newTripDaysCount, setNewTripDaysCount] = useState(4);
  const [editingExtraDayId, setEditingExtraDayId] = useState(null);

  const itemMap = useMemo(() => {
    const m = {};
    for (const i of items) m[i.id] = i;
    return m;
  }, [items]);

  const ootdMap = useMemo(() => {
    const m = {};
    for (const o of savedOotds) m[o.id] = o;
    return m;
  }, [savedOotds]);

  const activeTrip = trips.find((t) => t.id === selectedTripId) || trips[0] || null;

  // Deduplicated packing inventory for activeTrip
  const packingSummary = useMemo(() => {
    if (!activeTrip) return [];
    const map = new Map(); // itemId -> { item, days: number[] }

    for (const day of activeTrip.days || []) {
      const dayItemIds = new Set();
      if (day.ootdId && ootdMap[day.ootdId]) {
        for (const ci of ootdMap[day.ootdId].items || []) {
          dayItemIds.add(ci.itemId);
        }
      }
      for (const extraId of day.extraItemIds || []) {
        dayItemIds.add(extraId);
      }

      for (const itemId of dayItemIds) {
        const garment = itemMap[itemId];
        if (!garment) continue;
        if (!map.has(itemId)) {
          map.set(itemId, { item: garment, days: [] });
        }
        map.get(itemId).days.push(day.dayNumber);
      }
    }

    const categoryOrder = ITEM_CATEGORIES.reduce((acc, c, i) => {
      acc[c] = i;
      return acc;
    }, {});

    return Array.from(map.values()).sort(
      (a, b) =>
        (categoryOrder[a.item.category] ?? 99) - (categoryOrder[b.item.category] ?? 99)
    );
  }, [activeTrip, ootdMap, itemMap]);

  const packedSet = useMemo(
    () => new Set(activeTrip?.packedItemIds || []),
    [activeTrip]
  );

  const packedCount = packingSummary.filter((entry) =>
    packedSet.has(entry.item.id)
  ).length;

  const updateCurrentTrip = (updater) => {
    if (!activeTrip) return;
    const nextTrips = trips.map((t) => (t.id === activeTrip.id ? updater(t) : t));
    onUpdateTrips(nextTrips);
  };

  const handleAssignOotdToDay = (dayId, ootdId) => {
    updateCurrentTrip((trip) => ({
      ...trip,
      days: trip.days.map((d) => (d.id === dayId ? { ...d, ootdId } : d)),
    }));
  };

  const handleUpdateDayTitle = (dayId, title) => {
    updateCurrentTrip((trip) => ({
      ...trip,
      days: trip.days.map((d) => (d.id === dayId ? { ...d, title } : d)),
    }));
  };

  const handleToggleExtraItemOnDay = (dayId, itemId) => {
    updateCurrentTrip((trip) => ({
      ...trip,
      days: trip.days.map((d) => {
        if (d.id !== dayId) return d;
        const curr = d.extraItemIds || [];
        const exists = curr.includes(itemId);
        return {
          ...d,
          extraItemIds: exists ? curr.filter((x) => x !== itemId) : [...curr, itemId],
        };
      }),
    }));
  };

  const handleTogglePackedItem = (itemId) => {
    updateCurrentTrip((trip) => {
      const curr = trip.packedItemIds || [];
      const exists = curr.includes(itemId);
      return {
        ...trip,
        packedItemIds: exists ? curr.filter((x) => x !== itemId) : [...curr, itemId],
      };
    });
  };

  const handleAddDayToTrip = () => {
    updateCurrentTrip((trip) => {
      const nextNum = (trip.days?.length || 0) + 1;
      return {
        ...trip,
        days: [
          ...(trip.days || []),
          {
            id: `day-${Date.now()}`,
            dayNumber: nextNum,
            dateLabel: `Day ${nextNum}`,
            title: `第 ${nextNum} 日自由行程`,
            ootdId: '',
            extraItemIds: [],
          },
        ],
      };
    });
  };

  const handleRemoveDay = (dayId) => {
    updateCurrentTrip((trip) => {
      const remaining = trip.days
        .filter((d) => d.id !== dayId)
        .map((d, idx) => ({ ...d, dayNumber: idx + 1 }));
      return { ...trip, days: remaining };
    });
  };

  const handleCreateNewTrip = (e) => {
    e.preventDefault();
    if (!newTripName.trim()) return;
    const count = Math.max(1, Math.min(14, Number(newTripDaysCount) || 3));
    const startObj = newTripStart ? new Date(newTripStart) : new Date();
    const weekNames = ['日', '一', '二', '三', '四', '五', '六'];

    const days = Array.from({ length: count }, (_, idx) => {
      const d = new Date(startObj);
      d.setDate(startObj.getDate() + idx);
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const wk = weekNames[d.getDay()];
      return {
        id: `day-${Date.now()}-${idx}`,
        dayNumber: idx + 1,
        dateLabel: Number.isNaN(d.getTime()) ? `Day ${idx + 1}` : `${mm}/${dd} (${wk})`,
        title: `第 ${idx + 1} 日行程穿搭`,
        ootdId: '',
        extraItemIds: [],
      };
    });

    const created = {
      id: `trip-${Date.now()}`,
      name: newTripName.trim(),
      startDate: newTripStart,
      days,
      packedItemIds: [],
    };
    onUpdateTrips([...trips, created]);
    setSelectedTripId(created.id);
    setNewTripName('');
    setShowNewTripForm(false);
    onNotify(`已建立旅程「${created.name}」`);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="旅行執篋與造型庫"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[92vh] flex flex-col animate-editorial-in"
      >
        {/* Top Modal Header with Tabs */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-[#E2DFD7] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-4">
            <div>
              <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
                造型庫與行程執篋管理
              </p>
              <h3 className="text-base font-bold text-[#18181B]">旅行執篋與造型庫</h3>
            </div>

            <div className="inline-flex border border-[#E2DFD7] bg-[#F6F5F2] p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('lookbook')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'lookbook'
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>已儲存 OOTD ({savedOotds.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('travel')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'travel'
                    ? 'bg-[#9A5B32] text-white'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                <Luggage className="w-3.5 h-3.5" />
                <span>多日旅行執篋規劃</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-0">
          {activeTab === 'lookbook' ? (
            /* TAB 1: SAVED OOTD LOOKBOOK */
            savedOotds.length === 0 ? (
              <div className="py-16 text-center bg-white border border-dashed border-[#D8D4CB]">
                <p className="text-sm font-medium text-[#18181B] mb-1">尚未儲存任何 OOTD 造型</p>
                <p className="text-xs text-[#71717A]">
                  在中間穿搭畫布排好造型後，點擊「儲存為常用 OOTD」即可建立你的雜誌 Lookbook。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedOotds.map((ootd, idx) => {
                  const uniqueGarments = Array.from(
                    new Set((ootd.items || []).map((ci) => ci.itemId))
                  )
                    .map((id) => itemMap[id])
                    .filter(Boolean);

                  return (
                    <article
                      key={ootd.id}
                      className="bg-white border border-[#E2DFD7] hover:border-[#18181B] transition-colors flex flex-col overflow-hidden"
                    >
                      <div className="px-3.5 py-2 border-b border-[#F0EDE6] flex items-center justify-between">
                        <span className="font-mono text-[10px] tracking-[0.14em] text-[#9A5B32]">
                          LOOK {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-mono text-[10px] text-[#71717A]">
                          {ootd.tempNote || ootd.createdAt}
                        </span>
                      </div>

                      {/* AI Synthesized Editorial Cover OR Mini Collage Preview */}
                      {ootd.coverImage ? (
                        <div className="relative bg-[#F6F5F2] border-b border-[#F0EDE6] aspect-[4/3] overflow-hidden flex items-center justify-center">
                          <img
                            src={ootd.coverImage}
                            alt={`${ootd.name} AI 封面圖`}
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
                          {uniqueGarments.slice(0, 6).map((g) => (
                            <div
                              key={g.id}
                              className="aspect-square bg-white border border-[#EEEAE2] p-1 flex items-center justify-center"
                              title={g.name}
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
                        </div>
                      )}

                      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                        <div>
                          <h4 className="text-sm font-bold text-[#18181B]">{ootd.name}</h4>
                          {ootd.note && (
                            <p className="text-[11px] text-[#52525B] leading-relaxed mt-1 line-clamp-3">
                              {ootd.note}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap gap-1">
                            {uniqueGarments.map((g) => (
                              <span
                                key={g.id}
                                className="text-[9.5px] px-1.5 py-0.5 bg-[#F6F5F2] border border-[#E2DFD7] text-[#52525B]"
                              >
                                {g.name.length > 14 ? `${g.name.slice(0, 14)}…` : g.name}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onLoadOotdToCanvas(ootd);
                              onClose();
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-3 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-medium transition-colors"
                          >
                            <span>載入到畫布</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteOotd(ootd.id)}
                            className="p-1.5 text-[#71717A] hover:text-red-600 border border-[#E2DFD7] hover:border-red-300"
                            title="刪除 OOTD"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : (
            /* TAB 2: MULTI-DAY TRAVEL PACKING PLANNER */
            <div className="space-y-4">
              {/* Trip Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E2DFD7] p-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Calendar className="w-4 h-4 text-[#9A5B32]" />
                  {trips.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTripId(t.id)}
                      className={`px-3 py-1 text-xs font-semibold border transition-colors ${
                        activeTrip?.id === t.id
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-[#FAF9F6] text-[#52525B] border-[#E2DFD7] hover:border-[#18181B]'
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowNewTripForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white text-xs font-semibold border border-[#9A5B32]/30 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增旅行行程</span>
                </button>
              </div>

              {/* New Trip Form */}
              {showNewTripForm && (
                <form
                  onSubmit={handleCreateNewTrip}
                  className="bg-white border border-[#9A5B32] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end animate-editorial-in"
                >
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold mb-1">旅程名稱</label>
                    <input
                      type="text"
                      required
                      value={newTripName}
                      onChange={(e) => setNewTripName(e.target.value)}
                      placeholder="例：2027-03 首爾聖水洞 4日遊"
                      className="w-full px-2.5 py-1.5 border border-[#E2DFD7] text-xs focus:border-[#18181B] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold mb-1">出發日期</label>
                    <input
                      type="date"
                      value={newTripStart}
                      onChange={(e) => setNewTripStart(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#E2DFD7] text-xs font-mono focus:border-[#18181B] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">天數</label>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={newTripDaysCount}
                      onChange={(e) => setNewTripDaysCount(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-[#E2DFD7] text-xs font-mono focus:border-[#18181B] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold"
                    >
                      建立旅程
                    </button>
                  </div>
                </form>
              )}

              {/* Split Layout: Left = Daily Itinerary OOTD Assignment | Right = Auto Deduplicated Packing Checklist */}
              {activeTrip && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  {/* Left 7 cols: Daily Schedule */}
                  <div className="lg:col-span-7 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold tracking-wide text-[#18181B] uppercase">
                        每日行程 OOTD 指派（{activeTrip.days.length} 天）
                      </h4>
                      <button
                        type="button"
                        onClick={handleAddDayToTrip}
                        className="text-[11px] font-medium text-[#9A5B32] hover:text-[#18181B] inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>增加一天</span>
                      </button>
                    </div>

                    {activeTrip.days.map((day) => {
                      const assignedOotd = day.ootdId ? ootdMap[day.ootdId] : null;
                      const combinedIds = Array.from(
                        new Set([
                          ...(assignedOotd?.items || []).map((ci) => ci.itemId),
                          ...(day.extraItemIds || []),
                        ])
                      );
                      const isEditingExtras = editingExtraDayId === day.id;

                      return (
                        <div
                          key={day.id}
                          className="bg-white border border-[#E2DFD7] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <span className="font-mono text-[10.5px] font-semibold px-2 py-0.5 bg-[#18181B] text-white shrink-0">
                                DAY {day.dayNumber} · {day.dateLabel}
                              </span>
                              <input
                                type="text"
                                value={day.title}
                                onChange={(e) => handleUpdateDayTitle(day.id, e.target.value)}
                                className="flex-1 min-w-0 text-xs font-semibold text-[#18181B] bg-transparent border-b border-transparent hover:border-[#E2DFD7] focus:border-[#18181B] focus:outline-none py-0.5"
                              />
                            </div>
                            {activeTrip.days.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveDay(day.id)}
                                className="text-[#A1A1AA] hover:text-red-600 p-1"
                                title="刪除此日"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Assign OOTD Dropdown + Extra Items Toggle */}
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={day.ootdId || ''}
                              onChange={(e) => handleAssignOotdToDay(day.id, e.target.value)}
                              className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] text-xs focus:outline-none"
                            >
                              <option value="">— 未指派 OOTD（可選下方自訂單品）—</option>
                              {savedOotds.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.name}（{Array.from(new Set(o.items.map((x) => x.itemId))).length} 件）
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                setEditingExtraDayId(isEditingExtras ? null : day.id)
                              }
                              className={`px-2.5 py-1.5 text-[11px] font-medium border transition-colors ${
                                isEditingExtras
                                  ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                                  : 'bg-white text-[#52525B] border-[#E2DFD7] hover:border-[#18181B]'
                              }`}
                            >
                              {isEditingExtras ? '完成單品微調' : '+ 加選 / 單品微調'}
                            </button>
                          </div>

                          {/* Assigned Garment Chips */}
                          {combinedIds.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {combinedIds.map((id) => {
                                const g = itemMap[id];
                                if (!g) return null;
                                return (
                                  <span
                                    key={id}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F6F5F2] border border-[#E2DFD7] text-[10.5px] text-[#18181B]"
                                  >
                                    <span className="text-[9.5px] text-[#9A5B32] font-mono">
                                      {g.category}
                                    </span>
                                    <span>{g.name}</span>
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          {/* Expandable Per-Day Individual Item Picker */}
                          {isEditingExtras && (
                            <div className="pt-2 border-t border-[#F0EDE6] grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto">
                              {items.map((g) => {
                                const inExtra = (day.extraItemIds || []).includes(g.id);
                                return (
                                  <button
                                    key={g.id}
                                    type="button"
                                    onClick={() => handleToggleExtraItemOnDay(day.id, g.id)}
                                    className={`flex items-center gap-2 px-2 py-1 text-left text-[11px] border transition-colors ${
                                      inExtra
                                        ? 'bg-[#F4EAE2] border-[#9A5B32] text-[#7C4421] font-medium'
                                        : 'bg-[#FAF9F6] border-[#E2DFD7] text-[#52525B] hover:border-[#18181B]'
                                    }`}
                                  >
                                    {inExtra ? (
                                      <CheckSquare className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                                    ) : (
                                      <Square className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                                    )}
                                    <span className="truncate">{g.name}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Right 5 cols: Auto-Computed Deduplicated Packing List */}
                  <div className="lg:col-span-5 bg-white border border-[#18181B] p-4 space-y-3 lg:sticky lg:top-0">
                    <div className="border-b border-[#E2DFD7] pb-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#9A5B32]" />
                          <h4 className="text-sm font-bold text-[#18181B]">
                            不重複執篋總清單
                          </h4>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#9A5B32]">
                          {packedCount} / {packingSummary.length} 件
                        </span>
                      </div>
                      <p className="text-[11px] text-[#71717A] mt-0.5">
                        系統已自動合併 {activeTrip.days.length} 天行程穿搭並去除重複單品
                      </p>

                      {/* Progress Bar */}
                      <div className="mt-2 h-1.5 w-full bg-[#EFECE5] overflow-hidden">
                        <div
                          className="h-full bg-[#9A5B32] transition-all duration-300"
                          style={{
                            width: `${
                              packingSummary.length > 0
                                ? Math.round((packedCount / packingSummary.length) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    {packingSummary.length === 0 ? (
                      <p className="text-xs text-[#71717A] py-8 text-center">
                        請在左側為每日行程指派 OOTD 或單品，系統會自動彙整執篋清單。
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                        {packingSummary.map(({ item: g, days }) => {
                          const isChecked = packedSet.has(g.id);
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => handleTogglePackedItem(g.id)}
                              className={`w-full flex items-center gap-2.5 p-2 border text-left transition-all ${
                                isChecked
                                  ? 'bg-[#FAF9F6] border-[#E2DFD7] opacity-65'
                                  : 'bg-white border-[#E2DFD7] hover:border-[#18181B]'
                              }`}
                            >
                              {isChecked ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              ) : (
                                <Square className="w-4 h-4 text-[#A1A1AA] shrink-0" />
                              )}

                              <div className="w-9 h-9 bg-[#FAF9F6] border border-[#EFECE5] p-1 flex items-center justify-center shrink-0">
                                {g.mainImage ? (
                                  <img
                                    src={g.mainImage}
                                    alt={g.name}
                                    className="max-w-full max-h-full object-contain"
                                  />
                                ) : (
                                  <GarmentIllustration item={g} className="w-full h-full" />
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-xs font-semibold truncate ${
                                    isChecked
                                      ? 'line-through text-[#71717A]'
                                      : 'text-[#18181B]'
                                  }`}
                                >
                                  {g.name}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                  <span className="font-mono text-[9.5px] px-1 bg-[#F6F5F2] text-[#52525B]">
                                    {g.category}
                                  </span>
                                  <span className="font-mono text-[9.5px] text-[#9A5B32]">
                                    著用：{days.map((d) => `D${d}`).join(', ')}
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
