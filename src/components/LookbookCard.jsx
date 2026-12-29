import React, { useState, useMemo } from 'react';
import {
  Luggage,
  Trash2,
  ArrowUpRight,
  Copy,
  Link2,
  Edit3,
  Check,
  CalendarPlus,
  History,
} from 'lucide-react';
import { findItemByCodeOrId, normalizeItemCode } from '../utils/itemMeta';
import {
  buildCanvasShareUrl,
  formatOutfitPlainText,
  canvasModeToUrlParam,
} from '../utils/canvasShare';
import { getTripDayCount, buildTripDayDate } from '../utils/travelCloset';
import GarmentIllustration from './GarmentIllustration';

const MODE_LABEL_MAP = {
  flatlay: 'IG 平鋪',
  editorialOffset: '29CM 雜誌拼貼',
  proportion: '175cm 比例參考線',
};

export default function LookbookCard({
  entry,
  index,
  items = [],
  trips = [],
  onApplyToCanvas,
  onUpdateEntry,
  onDeleteEntry,
  onAddToTripDay,
  onLogToHistory,
  onCopyText,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(entry?.name || '');
  const [draftOccasion, setDraftOccasion] = useState(entry?.occasion || '');
  const [draftTempNote, setDraftTempNote] = useState(entry?.tempNote || '');
  const [draftNote, setDraftNote] = useState(entry?.note || '');
  const [showTripAssign, setShowTripAssign] = useState(false);
  const [assignTripId, setAssignTripId] = useState(trips[0]?.id || '');
  const [assignDayNum, setAssignDayNum] = useState(1);

  const resolvedSlots = useMemo(() => {
    const seen = new Set();
    const list = [];

    const tokens = [];
    for (const code of entry?.item_codes || []) {
      if (code) tokens.push(code);
    }
    for (const ci of entry?.canvasItems || []) {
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
  }, [entry?.item_codes, entry?.canvasItems, items]);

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
    onUpdateEntry?.(entry, {
      name: draftName.trim() || entry?.name || '未命名套裝',
      occasion: entry?.isTrip ? draftOccasion.trim() : entry?.occasion || '',
      tempNote: entry?.isTrip ? draftTempNote.trim() : entry?.tempNote || '',
      note: draftNote.trim(),
    });
    setIsEditing(false);
  };

  const handleCopyList = () => {
    const text = formatOutfitPlainText({
      garments: validGarments,
      dateLabel: entry?.dateLabel || '',
      occasion: entry?.occasion || entry?.name || '',
      tripName: entry?.tripName || '',
      canvasMode: entry?.canvasMode || 'flatlay',
    });
    onCopyText?.(text, `已複製「${entry?.name || '套裝'}」成套清單！`);
  };

  const handleCopyShareUrl = () => {
    const url = buildCanvasShareUrl({
      garments: validGarments,
      canvasMode: entry?.canvasMode || 'flatlay',
    });
    onCopyText?.(
      url,
      `已複製「${entry?.name || '套裝'}」分享連結（?canvas=...&mode=${canvasModeToUrlParam(
        entry?.canvasMode || 'flatlay'
      )}）！`
    );
  };

  const handleConfirmAddToTrip = () => {
    if (!selectedAssignTrip || validGarments.length === 0) return;
    const itemCodes = validGarments
      .map((g) => normalizeItemCode(g.item_code) || g.id)
      .filter(Boolean);
    onAddToTripDay?.({
      tripId: selectedAssignTrip.id,
      tripName: selectedAssignTrip.name,
      dayNumber: Math.max(1, Math.min(assignDayCount, Number(assignDayNum) || 1)),
      date: buildTripDayDate(selectedAssignTrip, Number(assignDayNum) || 1),
      occasion: entry?.occasion || entry?.name || '',
      weatherNote: entry?.tempNote || selectedAssignTrip.expectedTemp || '',
      note: entry?.note || '',
      itemCodes,
    });
    setShowTripAssign(false);
  };

  if (!entry) return null;

  return (
    <article className="bg-white border border-[#E2DFD7] hover:border-[#18181B] transition-colors flex flex-col overflow-hidden">
      {/* Header strip */}
      <div className="px-3.5 py-2 border-b border-[#F0EDE6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono text-[10px] tracking-[0.12em] text-[#9A5B32] shrink-0">
            LOOK {String(index + 1).padStart(2, '0')}
          </span>
          {entry.isTrip && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/40 text-[9.5px] font-semibold text-[#7C4421] truncate">
              <Luggage className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">
                {entry.tripName || '旅行 OOTD'}
                {entry.dayLabel ? ` · ${entry.dayLabel}` : ''}
              </span>
            </span>
          )}
        </div>
        {entry.isTrip && (
          <span className="font-mono text-[10px] text-[#71717A] shrink-0 tabular-nums">
            {entry.dateLabel || ''}
          </span>
        )}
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
            {entry.isTrip && (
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
            )}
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

            {entry.isTrip && (entry.tempNote || entry.occasion) && (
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
        {showTripAssign && trips.length > 0 && onAddToTripDay && (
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
              onClick={() => onApplyToCanvas?.(entry)}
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
              onClick={() => onDeleteEntry?.(entry)}
              title="刪除套裝"
              className="p-1.5 text-[#71717A] hover:text-red-600 border border-[#E2DFD7] hover:border-red-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {entry.isTrip ? (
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
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={validGarments.length === 0 || !onLogToHistory}
                onClick={() => onLogToHistory?.(entry, validGarments)}
                title="記入穿搭歷史（保留此日常穿搭卡片）"
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 bg-[#FAF9F6] hover:bg-[#F4EAE2] hover:border-[#9A5B32] disabled:opacity-40 border border-[#E2DFD7] text-[10.5px] font-medium text-[#52525B] hover:text-[#7C4421] whitespace-nowrap transition-colors"
              >
                <History className="w-3 h-3 text-[#9A5B32] shrink-0" />
                <span>記入歷史</span>
              </button>
              <button
                type="button"
                disabled={trips.length === 0 || !onAddToTripDay}
                onClick={() => setShowTripAssign((v) => !v)}
                title={trips.length === 0 ? '請先於「旅行衣櫃」建立行程' : '加入旅行衣櫃 Day N'}
                className={`w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 border text-[10.5px] font-medium whitespace-nowrap disabled:opacity-40 transition-colors ${
                  showTripAssign
                    ? 'bg-[#F4EAE2] border-[#9A5B32] text-[#7C4421]'
                    : 'bg-[#FAF9F6] hover:bg-[#EFECE5] border-[#E2DFD7] text-[#52525B]'
                }`}
              >
                <CalendarPlus className="w-3 h-3 text-[#9A5B32] shrink-0" />
                <span>指派旅行</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
