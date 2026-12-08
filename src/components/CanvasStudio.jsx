import React, { useRef, useState, useEffect } from 'react';
import {
  Sparkles,
  BookmarkPlus,
  Trash2,
  ZoomIn,
  ZoomOut,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  X,
  LayoutGrid,
  Ruler,
  AlignCenterVertical,
  Loader2,
  RotateCcw,
  Layers,
  Eye,
} from 'lucide-react';
import GarmentIllustration from './GarmentIllustration';
import {
  getStandardWidthForCategory,
  getProportionSlotForCategory,
} from '../utils/stylistEngine';

function ProportionGuideOverlay() {
  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
      {/* Exact linear 175cm (0%) -> 0cm (100%) measurement hairlines */}
      {[
        { top: '0.8%', cm: '175cm', label: '頭頂基準 0%' },
        { top: '17%', cm: '145cm', label: '肩線 SHOULDER · 上衣/外套頂端' },
        { top: '40%', cm: '105cm', label: '腰線 WAIST · 下身褲頭對齊線', accent: true },
        { top: '53%', cm: '82cm', label: '胯部 / 上衣下擺參考 HEM' },
        { top: '93%', cm: '10cm', label: '腳踝 / 褲腳停靠線 ANKLE' },
        { top: '98.5%', cm: '0cm', label: '鞋底落地線 FLOOR' },
      ].map((line) => (
        <div
          key={line.cm}
          style={{ top: line.top }}
          className="absolute inset-x-2.5 sm:inset-x-4 flex items-center -translate-y-1/2"
        >
          <span
            className={`font-mono text-[8.5px] sm:text-[9.5px] pr-1.5 shrink-0 bg-white/75 ${
              line.accent ? 'text-[#9A5B32] font-semibold' : 'text-[#A1A1AA]'
            }`}
          >
            {line.cm}
          </span>
          <div
            className={`flex-1 border-t border-dashed ${
              line.accent ? 'border-[#9A5B32]/50' : 'border-[#18181B]/15'
            }`}
          />
          <span
            className={`font-mono text-[8.5px] pl-1.5 shrink-0 hidden sm:inline bg-white/75 ${
              line.accent ? 'text-[#9A5B32] font-medium' : 'text-[#A1A1AA]'
            }`}
          >
            {line.label}
          </span>
        </div>
      ))}

      {/* 175cm Male Silhouette locked mathematically to 0% (175cm) -> 100% (0cm):
          Head top y=5 (1%), Shoulders y=85 (17%), Waist y=200 (40%),
          Hip/Crotch y=265 (53%), Ankles y=465 (93%), Floor y=492 (98.4%) */}
      <svg
        viewBox="0 0 320 500"
        fill="none"
        className="absolute inset-y-0 left-1/2 -translate-x-1/2 h-full w-auto max-w-[92%] opacity-85"
        aria-hidden="true"
      >
        {/* Center Axis */}
        <line
          x1="160"
          y1="4"
          x2="160"
          y2="494"
          stroke="#18181B"
          strokeOpacity="0.08"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        {/* Head (y = 6..62) */}
        <ellipse
          cx="160"
          cy="34"
          rx="20"
          ry="26"
          fill="#18181B"
          fillOpacity="0.036"
          stroke="#18181B"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
        {/* Neck (y = 60..80) */}
        <path
          d="M149 59 L147 80 M171 59 L173 80"
          stroke="#18181B"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
        {/* Relaxed XL Shoulders (y=85 = 17%), Waist (y=200 = 40%), Hip (y=265 = 53%), Ankle (y=465 = 93%), Sole (y=492 = 98.4%) */}
        <path
          d="M147 80 L88 86 C75 89 70 100 67 118 L52 246 C50 258 59 263 66 258 L83 190 L93 136 L96 200 L86 265 L72 465 L64 492 L114 492 L120 465 L152 276 L160 265 L168 276 L200 465 L206 492 L256 492 L248 465 L234 265 L224 200 L227 136 L237 190 L254 258 C261 263 270 258 268 246 L253 118 C250 100 245 89 232 86 L173 80"
          fill="#18181B"
          fillOpacity="0.032"
          stroke="#18181B"
          strokeOpacity="0.22"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Shoulder Calibration Marker at y=85 (17% = 145cm) */}
        <path
          d="M72 80 L72 90 M248 80 L248 90 M72 85 L248 85"
          stroke="#9A5B32"
          strokeOpacity="0.34"
          strokeWidth="1.15"
          strokeDasharray="3 3"
        />
        {/* Waist Calibration Marker at y=200 (40% = 105cm) */}
        <path
          d="M96 200 L224 200"
          stroke="#9A5B32"
          strokeOpacity="0.52"
          strokeWidth="1.35"
          strokeDasharray="3 3"
        />
        {/* Ankle Hem Calibration Marker at y=465 (93% = 10cm) */}
        <path
          d="M72 465 L120 465 M200 465 L248 465"
          stroke="#18181B"
          strokeOpacity="0.25"
          strokeWidth="1.15"
          strokeDasharray="2 3"
        />
      </svg>
    </div>
  );
}

export default function CanvasStudio({
  items,
  canvasItems,
  pinnedItemIds = [],
  onTogglePinItem,
  onClearPinnedItems,
  canvasMode,
  onChangeCanvasMode,
  onUpdateCanvasItem,
  onRemoveCanvasItem,
  onBringToFront,
  onAdjustZIndex,
  onResetCanvasItem,
  onToggleTranslucentOuterwear,
  onAlignCollar,
  onClearCanvas,
  onAutoOutfit,
  autoOutfitLoading,
  autoOutfitNote,
  onDismissOutfitNote,
  onOpenSaveOotd,
  onOpenAiComposite,
  onSnapToProportion,
  weather,
}) {
  const canvasRef = useRef(null);
  const dragStateRef = useRef(null);
  const hoveredUidRef = useRef(null);
  const canvasItemsRef = useRef(canvasItems);
  const onUpdateRef = useRef(onUpdateCanvasItem);

  const [selectedUid, setSelectedUid] = useState(null);
  const [hoveredUid, setHoveredUid] = useState(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    canvasItemsRef.current = canvasItems;
  }, [canvasItems]);

  useEffect(() => {
    onUpdateRef.current = onUpdateCanvasItem;
  }, [onUpdateCanvasItem]);

  // Non-passive wheel listener on the canvas so hovering over any garment + scrolling smoothly scales 0.4x - 3.0x
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const handleNativeWheel = (e) => {
      const targetUid = hoveredUidRef.current;
      if (!targetUid) return;
      const entry = canvasItemsRef.current.find((ci) => ci.uid === targetUid);
      if (!entry) return;

      e.preventDefault();
      const step = e.deltaY < 0 ? 0.08 : -0.08;
      const nextScale = Math.max(
        0.4,
        Math.min(3.0, Number(((entry.scale || 1) + step).toFixed(2)))
      );
      setSelectedUid(targetUid);
      onUpdateRef.current(targetUid, { scale: nextScale });
    };

    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleNativeWheel);
  }, []);

  const itemMap = React.useMemo(() => {
    const m = {};
    for (const item of items) m[item.id] = item;
    return m;
  }, [items]);

  const selectedEntry = canvasItems.find((ci) => ci.uid === selectedUid) || null;
  const selectedGarment = selectedEntry ? itemMap[selectedEntry.itemId] : null;
  const selectedIsPinned = selectedGarment
    ? pinnedItemIds.includes(selectedGarment.id)
    : false;

  const pinnedItems = React.useMemo(
    () => pinnedItemIds.map((id) => itemMap[id]).filter(Boolean),
    [pinnedItemIds, itemMap]
  );

  const hasLayerPair = React.useMemo(() => {
    const cats = canvasItems.map((ci) => itemMap[ci.itemId]?.category);
    return cats.includes('外套') && cats.includes('上衣');
  }, [canvasItems, itemMap]);

  const anyOuterTranslucent = React.useMemo(
    () =>
      canvasItems.some(
        (ci) => itemMap[ci.itemId]?.category === '外套' && Boolean(ci.translucent)
      ),
    [canvasItems, itemMap]
  );

  const handlePointerDown = (e, ci) => {
    e.stopPropagation();
    setSelectedUid(ci.uid);

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      uid: ci.uid,
      startX: e.clientX,
      startY: e.clientY,
      originX: ci.x,
      originY: ci.y,
      width: rect.width,
      height: rect.height,
    };
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const dxPct = ((e.clientX - drag.startX) / drag.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / drag.height) * 100;
    const minY = canvasMode === 'proportion' ? 0 : 5;
    const nextX = Math.max(5, Math.min(95, drag.originX + dxPct));
    const nextY = Math.max(minY, Math.min(95, drag.originY + dyPct));
    onUpdateCanvasItem(drag.uid, { x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  const modeLabelMap = {
    flatlay: 'FLAT-LAY',
    editorialOffset: '29CM OFFSET',
    proportion: '175CM RATIO',
  };

  return (
    <section className="h-full flex flex-col bg-[#F6F5F2] overflow-hidden border-x border-[#E2DFD7]">
      {/* Studio Top Bar with 3-Mode Switcher + Layering Quick Helpers */}
      <div className="px-3 sm:px-4 py-2 bg-[#F6F5F2] border-b border-[#E2DFD7] flex flex-col gap-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div>
              <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#71717A] uppercase">
                02 // STYLING CANVAS
              </p>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-wide text-[#18181B]">視覺穿搭畫布</h2>
                <span className="font-mono text-[10px] text-[#71717A]">
                  ({canvasItems.length} 件)
                </span>
              </div>
            </div>
          </div>

          {/* 3-Mode Capsule Switcher */}
          <div className="inline-flex items-center p-0.5 rounded-full bg-[#E9E6DF] border border-[#D8D4CB] max-w-full overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => onChangeCanvasMode('flatlay')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-all ${
                canvasMode === 'flatlay'
                  ? 'bg-[#18181B] text-white shadow-sm'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <LayoutGrid className="w-3 h-3 shrink-0" />
              <span>IG 平鋪拼貼</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeCanvasMode('editorialOffset')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-all ${
                canvasMode === 'editorialOffset'
                  ? 'bg-[#18181B] text-[#F4EAE2] shadow-sm'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Layers className="w-3 h-3 shrink-0 text-[#D8B296]" />
              <span>29CM 錯位平鋪</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeCanvasMode('proportion')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-all ${
                canvasMode === 'proportion'
                  ? 'bg-[#9A5B32] text-white shadow-sm'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Ruler className="w-3 h-3 shrink-0" />
              <span>175cm 比例參考線</span>
            </button>
          </div>
        </div>

        {/* Smart Layering & Alignment Strip */}
        {canvasItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
            <span className="font-mono text-[9.5px] text-[#71717A] hidden sm:inline">
              提示：懸停衣物捲動滾輪可縮放 40%–300%
            </span>
            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              {hasLayerPair && (
                <>
                  <button
                    type="button"
                    onClick={onAlignCollar}
                    title="依據領口座標（collarAnchor）自動將內搭精準對齊外套領口上方"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-white hover:bg-[#18181B] text-[#18181B] hover:text-white border border-[#18181B]/25 text-[11px] font-medium transition-colors whitespace-nowrap"
                  >
                    <span>🎯 自動對齊領口</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleTranslucentOuterwear}
                    title="將外套設為 75% 微透明透視預覽，直接看清內搭領口與配色"
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 border text-[11px] font-medium transition-colors whitespace-nowrap ${
                      anyOuterTranslucent
                        ? 'bg-[#F4EAE2] border-[#9A5B32] text-[#7C4421]'
                        : 'bg-white border-[#E2DFD7] text-[#52525B] hover:border-[#18181B] hover:text-[#18181B]'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>外套 75% 透視</span>
                  </button>
                </>
              )}

              {canvasMode === 'proportion' && (
                <button
                  type="button"
                  onClick={onSnapToProportion}
                  title="自動將畫布單品對齊至 175cm 肩線 / 腰線 / 褲長位置"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-white border border-[#9A5B32]/40 text-[#9A5B32] hover:bg-[#F4EAE2] text-[11px] font-medium transition-colors whitespace-nowrap"
                >
                  <AlignCenterVertical className="w-3 h-3" />
                  <span>對齊人台</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main White Lookbook Canvas */}
      <div className="flex-1 p-2.5 sm:p-4 overflow-hidden flex flex-col min-h-0">
        <div
          ref={canvasRef}
          onClick={() => setSelectedUid(null)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative flex-1 w-full border border-[#DCD8CF] shadow-editorial overflow-hidden select-none transition-all ${
            canvasMode === 'proportion' ? 'studio-proportion-grid' : 'studio-flatlay-grid'
          }`}
        >
          {/* Magazine Registration Marks & Editorial Colophon */}
          <div className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-2 font-mono text-[9px] tracking-[0.18em] text-[#A1A1AA] uppercase">
            <span>+ E-WARDROBE // {modeLabelMap[canvasMode] || 'FLAT-LAY'}</span>
          </div>
          <div className="pointer-events-none absolute top-2.5 right-3 font-mono text-[9px] tracking-[0.16em] text-[#A1A1AA] uppercase">
            {weather?.cityName || 'HK'} · {weather?.temp ?? 18}°C / {weather?.humidity ?? 70}%
          </div>
          <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[9px] tracking-[0.2em] text-[#C2BEB5] uppercase">
            29CM EDITORIAL STUDIO · DRAG OR SCROLL TO SCALE
          </div>

          {/* 175cm Male Proportion Guide Silhouette (82% Height) */}
          {canvasMode === 'proportion' && <ProportionGuideOverlay />}

          {/* Empty Canvas Editorial Prompt */}
          {canvasItems.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
              <div className="border border-dashed border-[#D4CFC5] bg-white/85 px-6 py-5 max-w-xs">
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#9A5B32] uppercase mb-1.5">
                  EMPTY LOOKBOOK CANVAS
                </p>
                <p className="text-xs font-medium text-[#18181B] mb-1">
                  從左側衣櫃點擊「加入畫布」開始拼貼
                </p>
                <p className="text-[11px] text-[#71717A]">
                  或直接點擊下方「✨ 一鍵為我搭配」，根據今日天氣自動組合造型
                </p>
              </div>
            </div>
          )}

          {/* Placed Draggable Garment Items:
              - In `proportion` (175cm) mode:
                * Desktop (>= 768px): unchanged percentage height locked to 175cm->0cm scale
                * Mobile (< 768px): tailored width% + height% aligned to narrow portrait mannequin
              - In `flatlay` / `editorialOffset` mode: standardized category widths (240/250/130/110px) */}
          {canvasItems.map((ci) => {
            const garment = itemMap[ci.itemId];
            if (!garment) return null;
            const isSelected = selectedUid === ci.uid;
            const isHovered = hoveredUid === ci.uid;
            const isPinned = pinnedItemIds.includes(garment.id);
            const isProportion = canvasMode === 'proportion';

            const scale = ci.scale || 1;
            const proportionSlot = getProportionSlotForCategory(
              garment.category,
              isMobileViewport
            );
            const hasMobileBoxWidth =
              isProportion && isMobileViewport && typeof proportionSlot.widthPct === 'number';
            const stdWidth = getStandardWidthForCategory(garment.category);

            const itemStyle = isProportion
              ? {
                  left: `${ci.x}%`,
                  top: `${ci.y}%`,
                  ...(hasMobileBoxWidth
                    ? {
                        width: `${Number((proportionSlot.widthPct * scale).toFixed(2))}%`,
                        height: `${Number((proportionSlot.heightPct * scale).toFixed(2))}%`,
                        maxWidth: '94%',
                      }
                    : {
                        height: `${Number((proportionSlot.heightPct * scale).toFixed(2))}%`,
                        maxWidth: '90%',
                      }),
                  zIndex: ci.zIndex || proportionSlot.zIndex,
                  transform: 'translateX(-50%)',
                }
              : {
                  left: `${ci.x}%`,
                  top: `${ci.y}%`,
                  width: `${Math.round(stdWidth * scale)}px`,
                  zIndex: ci.zIndex || 1,
                  transform: 'translate(-50%, -50%)',
                };

            return (
              <div
                key={ci.uid}
                data-category={garment.category}
                onPointerEnter={() => {
                  hoveredUidRef.current = ci.uid;
                  setHoveredUid(ci.uid);
                }}
                onPointerLeave={() => {
                  if (hoveredUidRef.current === ci.uid) {
                    hoveredUidRef.current = null;
                  }
                  setHoveredUid((prev) => (prev === ci.uid ? null : prev));
                }}
                onPointerDown={(e) => handlePointerDown(e, ci)}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedUid(ci.uid);
                }}
                style={itemStyle}
                className={`absolute touch-none cursor-grab active:cursor-grabbing group transition-[box-shadow,opacity] ${
                  isProportion ? 'flex items-start justify-center' : ''
                } ${ci.translucent ? 'opacity-75' : 'opacity-100'} ${
                  isSelected
                    ? 'ring-2 ring-[#18181B] ring-offset-2 ring-offset-transparent bg-white/30'
                    : isPinned
                    ? 'ring-2 ring-[#9A5B32]/85 ring-offset-1 ring-offset-transparent'
                    : isHovered
                    ? 'ring-1 ring-[#9A5B32]/55'
                    : ''
                }`}
              >
                {/* Pinned Must-Wear Corner Tag */}
                {isPinned && (
                  <span className="pointer-events-none absolute -top-2.5 left-0 z-10 px-1.5 py-0.5 bg-[#9A5B32] text-white text-[9px] font-semibold whitespace-nowrap shadow-sm">
                    📌 必穿
                  </span>
                )}
                {isProportion ? (
                  garment.mainImage ? (
                    <img
                      src={garment.mainImage}
                      alt={garment.name}
                      draggable={false}
                      className={`${
                        hasMobileBoxWidth ? 'w-full h-full' : 'h-full w-auto max-w-full'
                      } object-contain object-top drop-shadow-[0_8px_14px_rgba(24,24,27,0.12)] pointer-events-none select-none block`}
                    />
                  ) : (
                    <GarmentIllustration
                      item={garment}
                      className={`${
                        hasMobileBoxWidth ? 'w-full h-full' : 'h-full w-auto max-w-full'
                      } drop-shadow-[0_6px_12px_rgba(24,24,27,0.08)] pointer-events-none block`}
                    />
                  )
                ) : (
                  <div className="w-full h-auto flex items-center justify-center">
                    {garment.mainImage ? (
                      <img
                        src={garment.mainImage}
                        alt={garment.name}
                        draggable={false}
                        className="w-full h-auto object-contain drop-shadow-[0_8px_14px_rgba(24,24,27,0.12)] pointer-events-none select-none"
                      />
                    ) : (
                      <GarmentIllustration
                        item={garment}
                        className="w-full h-auto drop-shadow-[0_6px_12px_rgba(24,24,27,0.08)] pointer-events-none"
                      />
                    )}
                  </div>
                )}

                {/* Optional collarAnchor target dot shown only when selected */}
                {isSelected && garment.collarAnchor && (
                  <span
                    title={`領口錨點 (${Math.round(garment.collarAnchor.x * 100)}%, ${Math.round(
                      garment.collarAnchor.y * 100
                    )}%)`}
                    style={{
                      left: `${garment.collarAnchor.x * 100}%`,
                      top: `${garment.collarAnchor.y * 100}%`,
                    }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#9A5B32] ring-2 ring-white shadow"
                  />
                )}

                {/* Subtle editorial item caption shown on hover or selection */}
                <div
                  className={`absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 text-[9.5px] font-medium bg-[#18181B] text-white transition-opacity pointer-events-none ${
                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
                  }`}
                >
                  {garment.name.length > 18 ? `${garment.name.slice(0, 18)}…` : garment.name}
                  <span className="ml-1 font-mono text-[#D8B296]">
                    {Math.round((ci.scale || 1) * 100)}%
                  </span>
                </div>
              </div>
            );
          })}

          {/* Selected Item Floating Control Bar */}
          {selectedEntry && selectedGarment && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-9 inset-x-3 mx-auto w-fit max-w-[95%] z-40 bg-[#18181B] text-white px-2.5 py-1.5 shadow-float flex flex-wrap items-center justify-center gap-1 animate-editorial-in"
            >
              <span className="text-[10.5px] font-medium text-[#E5E2DC] truncate max-w-[110px] sm:max-w-[140px] pr-1.5 border-r border-white/15 shrink-0">
                {selectedGarment.name}
              </span>

              <button
                type="button"
                title="縮小（最低 40%）"
                onClick={() =>
                  onUpdateCanvasItem(selectedEntry.uid, {
                    scale: Math.max(0.4, Number(((selectedEntry.scale || 1) - 0.1).toFixed(2))),
                  })
                }
                className="p-1 hover:bg-white/15 transition-colors shrink-0"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[10px] text-[#D8B296] min-w-[36px] text-center shrink-0">
                {Math.round((selectedEntry.scale || 1) * 100)}%
              </span>
              <button
                type="button"
                title="放大（最高 300%）"
                onClick={() =>
                  onUpdateCanvasItem(selectedEntry.uid, {
                    scale: Math.min(3.0, Number(((selectedEntry.scale || 1) + 0.1).toFixed(2))),
                  })
                }
                className="p-1 hover:bg-white/15 transition-colors shrink-0"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                title="重設為該分類標準寬度 (1.0x) 與畫布中央"
                onClick={() => onResetCanvasItem(selectedEntry.uid)}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] text-[#F4EAE2] hover:bg-white/15 transition-colors shrink-0 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 text-[#D8B296]" />
                <span>重設</span>
              </button>

              <div className="h-3.5 w-px bg-white/15 mx-0.5 shrink-0" />

              {/* Pin/Lock Must-Wear Toggle */}
              <button
                type="button"
                title={
                  selectedIsPinned
                    ? '取消必穿鎖定'
                    : '鎖定為必穿單品（一鍵搭配與 AI 推薦強制保留）'
                }
                onClick={() => onTogglePinItem?.(selectedGarment.id)}
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold transition-colors shrink-0 whitespace-nowrap ${
                  selectedIsPinned
                    ? 'bg-[#9A5B32] text-white'
                    : 'text-[#F4EAE2] hover:bg-white/15'
                }`}
              >
                <span>{selectedIsPinned ? '📌 已鎖定必穿' : '📌 鎖定必穿'}</span>
              </button>

              {/* 75% Translucent Preview Toggle */}
              <button
                type="button"
                title="切換 75% 微透明透視預覽"
                onClick={() =>
                  onUpdateCanvasItem(selectedEntry.uid, {
                    translucent: !selectedEntry.translucent,
                  })
                }
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] transition-colors shrink-0 whitespace-nowrap ${
                  selectedEntry.translucent
                    ? 'bg-[#9A5B32] text-white'
                    : 'text-[#E5E2DC] hover:bg-white/15'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>75% 透視</span>
              </button>

              <div className="h-3.5 w-px bg-white/15 mx-0.5 shrink-0" />

              <button
                type="button"
                title="置頂（外套疊在裇衫上方）"
                onClick={() => onBringToFront(selectedEntry.uid)}
                className="inline-flex items-center gap-0.5 px-1 py-0.5 text-[10px] hover:bg-white/15 transition-colors shrink-0 whitespace-nowrap"
              >
                <ChevronsUp className="w-3.5 h-3.5 text-[#D8B296]" />
                <span className="hidden xl:inline">置頂</span>
              </button>
              <button
                type="button"
                title="上移一層"
                onClick={() => onAdjustZIndex(selectedEntry.uid, 1)}
                className="p-1 hover:bg-white/15 transition-colors shrink-0"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="下移一層"
                onClick={() => onAdjustZIndex(selectedEntry.uid, -1)}
                className="p-1 hover:bg-white/15 transition-colors shrink-0"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>

              <div className="h-3.5 w-px bg-white/15 mx-0.5 shrink-0" />

              <button
                type="button"
                title="從畫布移除"
                onClick={() => {
                  onRemoveCanvasItem(selectedEntry.uid);
                  setSelectedUid(null);
                }}
                className="p-1 text-red-300 hover:bg-red-500/20 hover:text-red-200 transition-colors shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Auto-Outfit Curated Styling Reason & Tips Banner */}
          {autoOutfitNote && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-3 inset-x-3 sm:inset-x-4 z-30 bg-[#18181B]/95 backdrop-blur-sm text-white p-3 border border-[#9A5B32]/50 shadow-float animate-editorial-in"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#D8B296] shrink-0" />
                    <span className="font-mono text-[10px] tracking-[0.14em] text-[#D8B296] uppercase">
                      {autoOutfitNote.source === 'gemini'
                        ? `${(autoOutfitNote.modelName || 'GEMINI 2.5 FLASH').toUpperCase()} 造型推薦`
                        : 'E-WARDROBE 智能溫濕搭配'}
                    </span>
                  </div>
                  <p className="text-xs font-medium leading-relaxed text-white">
                    {autoOutfitNote.reason}
                  </p>
                  {autoOutfitNote.tip && (
                    <p className="text-[11px] leading-relaxed text-[#D4D4D8]">
                      {autoOutfitNote.tip}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onDismissOutfitNote}
                  className="p-1 text-[#A1A1AA] hover:text-white shrink-0"
                  aria-label="關閉搭配理由"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pinned Must-Wear Strip above ✨ 一鍵為我搭配 */}
      {pinnedItems.length > 0 && (
        <div className="px-3 sm:px-4 py-1.5 bg-[#F4EAE2]/85 border-t border-[#9A5B32]/30 flex flex-wrap items-center justify-between gap-1.5 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[10.5px] font-bold text-[#7C4421] whitespace-nowrap">
              📌 已鎖定必穿 ({pinnedItems.length})：
            </span>
            {pinnedItems.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#9A5B32]/40 text-[10.5px] font-medium text-[#18181B] max-w-[175px]"
              >
                <span className="font-mono text-[9px] text-[#9A5B32] shrink-0">
                  {p.category}
                </span>
                <span className="truncate">{p.name}</span>
                <button
                  type="button"
                  onClick={() => onTogglePinItem?.(p.id)}
                  title={`解除鎖定 ${p.name}`}
                  className="text-[#71717A] hover:text-red-600 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={onClearPinnedItems}
            className="text-[10.5px] font-semibold text-[#7C4421] hover:text-red-700 underline underline-offset-2 whitespace-nowrap shrink-0"
          >
            清除鎖定
          </button>
        </div>
      )}

      {/* Bottom Studio Action Bar */}
      <div className="px-3 sm:px-4 py-2.5 pb-[calc(4.4rem+env(safe-area-inset-bottom))] md:pb-2.5 bg-[#F6F5F2] border-t border-[#E2DFD7] flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Left AI Action Capsule Buttons */}
        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-none">
          <button
            type="button"
            onClick={onAutoOutfit}
            disabled={autoOutfitLoading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-60 text-white text-xs font-semibold tracking-wide shadow-sm transition-all whitespace-nowrap"
          >
            {autoOutfitLoading && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D8B296]" />
            )}
            <span>{autoOutfitLoading ? '造型搭配中...' : '✨ 一鍵為我搭配'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAiComposite}
            disabled={canvasItems.length === 0}
            title="將目前畫布單品送至 Gemini 圖像生成模型，合成外套拉鍊拉開一半的 29CM 雜誌層次平鋪效果圖"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F4EAE2] hover:bg-[#9A5B32] disabled:opacity-40 text-[#7C4421] hover:text-white border border-[#9A5B32]/45 text-xs font-semibold tracking-wide transition-all whitespace-nowrap"
          >
            <span>🪄 AI 合成拉開拉鍊層次效果圖</span>
          </button>
        </div>

        {/* Save OOTD & Clear Canvas */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSaveOotd}
            disabled={canvasItems.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#18181B]/25 hover:border-[#18181B] disabled:opacity-40 text-[#18181B] text-xs font-medium transition-colors whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5 text-[#9A5B32]" />
            <span>儲存為常用 OOTD</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClearCanvas();
              setSelectedUid(null);
            }}
            disabled={canvasItems.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-[#E2DFD7] hover:border-red-400 hover:text-red-600 disabled:opacity-40 text-[#52525B] text-xs transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">清空畫布</span>
          </button>
        </div>
      </div>
    </section>
  );
}
