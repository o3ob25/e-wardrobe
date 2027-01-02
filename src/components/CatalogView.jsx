import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Check,
  Search,
  FileJson,
  FileText,
} from 'lucide-react';
import { CATEGORIES } from '../data/defaultWardrobe';
import { getSubCategoriesForMain } from '../utils/taxonomy';
import { normalizeItemCode, isNoBeltRequired } from '../utils/itemMeta';
import {
  getTripItemsForTrip,
  getTripCodeSet,
  computeTripUsageStats,
  getPackingStatusMeta,
} from '../utils/travelCloset';
import {
  DEFAULT_ADVANCED_FILTERS,
  itemMatchesAdvancedFilters,
} from '../utils/wardrobeFilter';
import {
  buildCatalogMarkdown,
  buildCatalogSafeJson,
} from '../utils/canvasShare';
import AdvancedFilterBar from './AdvancedFilterBar';

export default function CatalogView({
  items = [],
  activeTrip = null,
  tripItems = [],
  ootdLogs = [],
  onBackToStudio,
  onSelectItemDetail,
  onNotify,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCat, setActiveCat] = useState('全部');
  const [activeSub, setActiveSub] = useState('全部');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ ...DEFAULT_ADVANCED_FILTERS });
  const [copiedMode, setCopiedMode] = useState(''); // '' | 'md' | 'json'

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onBackToStudio?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBackToStudio]);

  const tripItemMap = useMemo(() => {
    const map = {};
    if (!activeTrip) return map;
    for (const ti of getTripItemsForTrip(tripItems, activeTrip.id)) {
      map[normalizeItemCode(ti.item_code)] = ti;
    }
    return map;
  }, [activeTrip, tripItems]);

  const activeTripCodeSet = useMemo(
    () => (activeTrip ? getTripCodeSet(tripItems, activeTrip.id) : null),
    [activeTrip, tripItems]
  );

  const usageMap = useMemo(
    () => (activeTrip ? computeTripUsageStats(tripItems, ootdLogs, activeTrip.id) : null),
    [activeTrip, tripItems, ootdLogs]
  );

  const subOptions = useMemo(
    () => (activeCat === '全部' ? [] : getSubCategoriesForMain(activeCat)),
    [activeCat]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    return items.filter((it) => {
      if (activeCat !== '全部' && it.category !== activeCat) return false;
      if (activeCat !== '全部' && activeSub !== '全部' && it.sub_category !== activeSub) {
        return false;
      }
      if (!itemMatchesAdvancedFilters(it, filters, { activeTripCodeSet })) return false;
      if (!q) return true;
      const tagsText = (it.tags || []).join(' ');
      const noBeltText = isNoBeltRequired(it) ? '無須皮帶' : '';
      const hay = `${it.item_code || ''} ${it.brand || ''} ${it.name} ${it.category} ${it.sub_category || ''} ${it.color} ${it.material || ''} ${it.thickness || ''} ${it.fit} ${it.tempRange} ${tagsText} ${noBeltText} ${it.reserved_note || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, activeCat, activeSub, filters, activeTripCodeSet, searchQuery]);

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
      onNotify?.(`已複製 ${filteredItems.length} 件單品 ${label}（不含任何 API Key 或密鑰）`);
      setTimeout(() => setCopiedMode(''), 2000);
    } catch {
      onNotify?.('複製失敗，請檢查瀏覽器剪貼簿權限', 'error');
    }
  };

  const handleCopyMarkdown = () => {
    const md = buildCatalogMarkdown(filteredItems, {
      tripName: activeTrip?.name || '',
      tripItemMap: activeTrip ? tripItemMap : null,
      usageMap: activeTrip ? usageMap : null,
    });
    copyText(md, 'md', 'Markdown 清單');
  };

  const handleCopyJson = () => {
    const jsonText = buildCatalogSafeJson(filteredItems, {
      trip: activeTrip,
      tripItems: activeTrip ? getTripItemsForTrip(tripItems, activeTrip.id) : [],
      usageMap: activeTrip ? usageMap : null,
    });
    copyText(jsonText, 'json', 'JSON 資料');
  };

  return (
    <div
      onClick={onBackToStudio}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto overflow-x-hidden"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 清單總覽"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-[#F6F5F2] border border-[#18181B] shadow-float h-[90dvh] max-h-[90dvh] md:h-[85vh] md:max-h-[85vh] flex flex-col overflow-hidden animate-editorial-in"
      >
        {/* Fixed Header matching Lookbook style */}
        <div className="px-4 sm:px-6 py-3 bg-white border-b border-[#E2DFD7] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32]">
              AI CATALOG // 衣物資料總覽
            </p>
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className="text-base font-bold text-[#18181B]">AI 清單總覽</h3>
              <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                ({filteredItems.length} / {items.length} 件)
              </span>
            </div>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              總覽衣物資料並一鍵複製給 AI
            </p>
          </div>

          <button
            type="button"
            onClick={onBackToStudio}
            aria-label="關閉 AI 清單總覽"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action & Filter Toolbar */}
        <div className="px-3 sm:px-6 py-2.5 bg-[#FAF9F6] border-b border-[#E2DFD7] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto min-w-0">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className={`flex-1 sm:flex-initial min-w-0 inline-flex items-center justify-center gap-1 sm:gap-1.5 h-8 px-2 sm:px-3 border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                  copiedMode === 'md'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-[#18181B] text-white border-[#18181B] hover:bg-[#9A5B32] hover:border-[#9A5B32]'
                }`}
              >
                {copiedMode === 'md' ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="sm:hidden">一鍵複製 Markdown</span>
                <span className="hidden sm:inline">一鍵複製給 AI (Markdown)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyJson}
                className={`flex-1 sm:flex-initial min-w-0 inline-flex items-center justify-center gap-1 sm:gap-1.5 h-8 px-2 sm:px-3 border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                  copiedMode === 'json'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-[#18181B] border-[#D8D4CB] hover:bg-[#18181B] hover:text-white hover:border-[#18181B]'
                }`}
              >
                {copiedMode === 'json' ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <FileJson className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="sm:hidden">一鍵複製 JSON</span>
                <span className="hidden sm:inline">一鍵複製給 AI (JSON)</span>
              </button>
            </div>

            <span className="font-mono text-[10px] text-[#71717A] whitespace-nowrap">
              🔒 已自動隔離 API Key 及密鑰
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="relative flex-1 min-w-[180px] max-w-full">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋 item_code、品牌、名稱、物料、顏色、標籤..."
                className="w-full min-w-0 max-w-full pl-8 pr-3 py-1.5 bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
              />
            </div>

            <select
              value={activeCat}
              onChange={(e) => {
                setActiveCat(e.target.value);
                setActiveSub('全部');
              }}
              className="px-2.5 py-1.5 bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs min-w-0 max-w-full"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {subOptions.length > 0 && (
              <select
                value={activeSub}
                onChange={(e) => setActiveSub(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs min-w-0 max-w-full"
              >
                <option value="全部">全部細分類</option>
                {subOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </div>

          <AdvancedFilterBar
            filters={filters}
            onChangeFilters={setFilters}
            isOpen={showFilters}
            onToggleOpen={() => setShowFilters((v) => !v)}
            showTripMembershipFilter={Boolean(activeTrip)}
            tripName={activeTrip?.name || ''}
          />
        </div>

        {/* Scrollable Content Body with Isolated Horizontal Table Scroll */}
        <div className="flex-1 min-h-0 overflow-y-scroll overflow-x-hidden [scrollbar-gutter:stable] touch-pan-y overscroll-contain p-3 sm:p-5">
          <div className="bg-white border border-[#E2DFD7] min-w-0 w-full max-w-full overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[980px]">
              <thead className="bg-[#FAF9F6] border-b border-[#18181B]/20 sticky top-0 z-10">
                <tr>
                  {[
                    'item_code',
                    '品牌',
                    '名稱',
                    '主／細分類',
                    '顏色',
                    '物料',
                    '厚薄',
                    '版型',
                    '適溫',
                    '標籤',
                    '旅行／預留狀態',
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-3 py-2 text-[10.5px] font-bold tracking-wide text-[#52525B] whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6]">
                {filteredItems.map((item) => {
                  const code = normalizeItemCode(item.item_code) || item.item_code || '—';
                  const tEntry = tripItemMap[code];
                  const uStat = usageMap?.[code];
                  const statusBits = [];
                  if (tEntry) statusBits.push(getPackingStatusMeta(tEntry.packing_status).shortLabel);
                  if (uStat) statusBits.push(uStat.wearCount > 0 ? `×${uStat.wearCount}次` : '未安排');
                  if (isNoBeltRequired(item)) statusBits.push('無須皮帶');
                  if (item.reserved_note || item.reserved_date) {
                    statusBits.push(
                      `預留:${[item.reserved_date, item.reserved_note].filter(Boolean).join(' ')}`
                    );
                  }

                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectItemDetail?.(item)}
                      className="hover:bg-[#FFFDF9] cursor-pointer transition-colors"
                    >
                      <td className="px-3 py-2 font-mono font-bold text-[#9A5B32] whitespace-nowrap">
                        {code}
                      </td>
                      <td className="px-3 py-2 text-[#52525B] whitespace-nowrap">
                        {item.brand || '—'}
                      </td>
                      <td className="px-3 py-2 font-medium text-[#18181B]">
                        {item.name}
                      </td>
                      <td className="px-3 py-2 text-[#52525B] whitespace-nowrap">
                        {item.category}
                        {item.sub_category ? `／${item.sub_category}` : ''}
                      </td>
                      <td className="px-3 py-2 text-[#52525B] whitespace-nowrap">
                        {item.color || '—'}
                      </td>
                      <td className="px-3 py-2 text-[#52525B] whitespace-nowrap">
                        {item.material || '—'}
                      </td>
                      <td className="px-3 py-2 text-[#52525B] whitespace-nowrap">
                        {item.thickness || '—'}
                      </td>
                      <td className="px-3 py-2 text-[#52525B] whitespace-nowrap">
                        {item.fit || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#52525B] whitespace-nowrap">
                        {item.tempRange || '—'}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-[#71717A]">
                        {(item.tags || []).join(', ') || '—'}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-[#52525B] whitespace-nowrap">
                        {statusBits.length > 0 ? statusBits.join(' · ') : '—'}
                      </td>
                    </tr>
                  );
                })}
                {filteredItems.length === 0 && (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-4 py-10 text-center text-xs text-[#71717A]"
                    >
                      找不到符合條件的單品
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
