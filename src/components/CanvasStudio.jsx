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
  Copy,
  Link2,
  Lock,
  CalendarDays,
  History,
} from 'lucide-react';
import GarmentIllustration from './GarmentIllustration';
import {
  getStandardWidthForCategory,
  getProportionSlotForGarment,
} from '../utils/stylistEngine';
import {
  MOBILE_BREAKPOINT_PX,
  computeCanvasResponsiveMetrics,
  computeRenderedGarmentStyle,
  computeMobileImageMaxHeight,
  computeProportionCompactMaxHeightPx,
} from '../utils/responsiveCanvas';
import { CANVAS_DRAG_ITEM_MIME } from '../utils/wardrobeSort';
import { isNoBeltRequired, isBeltAccessoryItem } from '../utils/itemMeta';

function ProportionGuideOverlay() {
  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
      {/* Unified 3:4 175cm measurement hairlines (identical on Desktop & Mobile) */}
      {[
        { top: '1.5%', cm: '175cm', label: '頭頂' },
        { top: '18%', cm: '145cm', label: '肩線' },
        { top: '45%', cm: '105cm', label: '腰線', accent: true },
        { top: '55%', cm: '82cm', label: '胯部下擺' },
        { top: '72%', cm: '50cm', label: '膝線' },
        { top: '92%', cm: '10cm', label: '腳踝線' },
        { top: '98.5%', cm: '0cm', label: '落地線' },
      ].map((line) => (
        <div
          key={line.cm}
          style={{ top: line.top }}
          className="absolute inset-x-1.5 sm:inset-x-2.5 flex items-center -translate-y-1/2"
        >
          <span
            className={`font-mono text-[8px] sm:text-[9px] pr-1 shrink-0 bg-white/80 ${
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
            className={`font-mono text-[8px] pl-1 shrink-0 hidden sm:inline bg-white/80 ${
              line.accent ? 'text-[#9A5B32] font-medium' : 'text-[#A1A1AA]'
            }`}
          >
            {line.label}
          </span>
        </div>
      ))}

      {/* Native 1:1 (400x400) 175cm Male Silhouette centered at x=200 (29%..71% width)
          with dedicated Left (0%..27%) & Right (73%..100%) accessory flank zones:
          Head top y=6 (1.5%), Shoulders y=72 (18%, span x=116..284),
          Waist y=180 (45%, span x=140..260), Hip y=220 (55%, span x=131..269),
          Ankles y=368 (92%), Floor y=392 (98%) */}
      <svg
        viewBox="0 0 400 400"
        fill="none"
        className="w-full h-full opacity-90"
        aria-hidden="true"
      >
        {/* Left & Right Accessory Flank Dividers */}
        <line
          x1="108"
          y1="10"
          x2="108"
          y2="390"
          stroke="#18181B"
          strokeOpacity="0.06"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        <line
          x1="292"
          y1="10"
          x2="292"
          y2="390"
          stroke="#18181B"
          strokeOpacity="0.06"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        {/* Center Axis */}
        <line
          x1="200"
          y1="4"
          x2="200"
          y2="394"
          stroke="#18181B"
          strokeOpacity="0.08"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        {/* Head */}
        <ellipse
          cx="200"
          cy="30"
          rx="18"
          ry="22"
          fill="#18181B"
          fillOpacity="0.036"
          stroke="#18181B"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
        {/* Neck */}
        <path
          d="M190 51 L188 68 M210 51 L212 68"
          stroke="#18181B"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
        {/* Relaxed Shoulder / Wide-Leg Silhouette */}
        <path
          d="M188 68 L132 74 C120 77 115 88 112 104 L98 206 C96 216 105 220 112 216 L127 162 L137 118 L140 180 L131 220 L120 368 L112 392 L160 392 L166 368 L193 228 L200 220 L207 228 L234 368 L240 392 L288 392 L280 368 L269 220 L260 180 L263 118 L273 162 L288 216 C295 220 304 216 302 206 L288 104 C285 88 280 77 268 74 L212 68"
          fill="#18181B"
          fillOpacity="0.032"
          stroke="#18181B"
          strokeOpacity="0.22"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Shoulder Span Calibration Marker at y=72 (18%) */}
        <path
          d="M116 67 L116 77 M284 67 L284 77 M116 72 L284 72"
          stroke="#9A5B32"
          strokeOpacity="0.35"
          strokeWidth="1.15"
          strokeDasharray="3 3"
        />
        {/* Waist Calibration Marker at y=180 (45%) */}
        <path
          d="M140 180 L260 180"
          stroke="#9A5B32"
          strokeOpacity="0.52"
          strokeWidth="1.35"
          strokeDasharray="3 3"
        />
        {/* Ankle Hem Calibration Marker at y=368 (92%) */}
        <path
          d="M120 368 L166 368 M234 368 L280 368"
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
  onClearCanvas,
  onAutoOutfit,
  autoOutfitLoading,
  autoOutfitNote,
  isOutfitNoteOpen = false,
  onToggleOutfitNote,
  onCloseOutfitNote,
  isSmartCasual = false,
  onToggleSmartCasual,
  onOpenSaveOotd,
  onSnapToProportion,
  onOpenItemDetail,
  weather,
  activeTrip = null,
  onCopyOutfitList,
  onCopyShareUrl,
  onOpenSavePlannedLook,
  onOpenLogWearHistory,
  allowCanvasDrop = false,
  onDropItemToCanvas,
  isOffline = false,
}) {
  const canvasRef = useRef(null);
  const proportionStageRef = useRef(null);
  const flatlayStageRef = useRef(null);
  const dragStateRef = useRef(null);
  const pinchStateRef = useRef(null);
  const canvasDragDepthRef = useRef(0);
  const hoveredUidRef = useRef(null);
  const selectedUidRef = useRef(null);
  const lastTouchedUidRef = useRef(null);
  const canvasItemsRef = useRef(canvasItems);
  const onUpdateRef = useRef(onUpdateCanvasItem);

  const [selectedUid, setSelectedUid] = useState(null);
  const [hoveredUid, setHoveredUid] = useState(null);
  const [draggingUid, setDraggingUid] = useState(null);
  const [pinchingUid, setPinchingUid] = useState(null);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);
  const [failedImgIds, setFailedImgIds] = useState(() => new Set());

  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    canvasItemsRef.current = canvasItems;
  }, [canvasItems]);

  useEffect(() => {
    selectedUidRef.current = selectedUid;
  }, [selectedUid]);

  useEffect(() => {
    onUpdateRef.current = onUpdateCanvasItem;
  }, [onUpdateCanvasItem]);

  // Track viewport width + canvas container dimensions via ResizeObserver (supports iPhone Safari & Standalone Web App)
  useEffect(() => {
    const updateViewport = () => {
      if (typeof window !== 'undefined') {
        setViewportWidth(window.innerWidth);
      }
    };
    const measureCanvas = () => {
      const el = canvasRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        setCanvasSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    updateViewport();
    measureCanvas();

    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && canvasRef.current) {
      ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width > 0 && height > 0) {
            const w = Math.round(width);
            const h = Math.round(height);
            setCanvasSize((prev) =>
              prev.width === w && prev.height === h ? prev : { width: w, height: h }
            );
          }
        }
      });
      ro.observe(canvasRef.current);
    }

    const handleResize = () => {
      updateViewport();
      measureCanvas();
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, []);

  // Re-measure canvas whenever layout mode or item count changes (e.g. IG 平鋪 <-> 29CM or 一鍵搭配)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      setCanvasSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    }
  }, [canvasMode, canvasItems.length, pinnedItemIds.length]);

  const isMobileViewport = viewportWidth < MOBILE_BREAKPOINT_PX;

  const responsiveMetrics = React.useMemo(
    () =>
      computeCanvasResponsiveMetrics({
        viewportWidth,
        canvasWidth: canvasSize.width,
        canvasHeight: canvasSize.height,
        canvasMode,
        itemCount: canvasItems.length,
      }),
    [viewportWidth, canvasSize.width, canvasSize.height, canvasMode, canvasItems.length]
  );

  // Non-passive wheel listener on desktop (hover + scroll to scale 40%–300%)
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

  // Non-passive touch listeners for mobile Pinch-to-Zoom & preventing accidental iOS Safari page scrolling/zooming
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const getUidFromNode = (node) => {
      if (!node || typeof node.closest !== 'function') return null;
      return node.closest('[data-canvas-uid]')?.getAttribute('data-canvas-uid') || null;
    };

    const isInsideUiOverlay = (node) =>
      Boolean(node && typeof node.closest === 'function' && node.closest('[data-canvas-ui="true"]'));

    const handleTouchStart = (e) => {
      if (isInsideUiOverlay(e.target)) return;

      if (e.touches.length === 1) {
        const touchedUid = getUidFromNode(e.touches[0].target);
        if (touchedUid) {
          lastTouchedUidRef.current = touchedUid;
        }
        return;
      }

      if (e.touches.length === 2) {
        e.preventDefault();
        // Cancel single-finger drag cleanly before entering 2-finger pinch-to-zoom
        dragStateRef.current = null;
        setDraggingUid(null);

        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const startDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        if (startDist < 8) return;

        const targetUid =
          getUidFromNode(t0.target) ||
          getUidFromNode(t1.target) ||
          selectedUidRef.current ||
          lastTouchedUidRef.current;
        if (!targetUid) return;

        const entry = canvasItemsRef.current.find((ci) => ci.uid === targetUid);
        if (!entry) return;

        setSelectedUid(entry.uid);
        setPinchingUid(entry.uid);
        pinchStateRef.current = {
          uid: entry.uid,
          startDist,
          startScale: entry.scale || 1,
        };
      }
    };

    const handleTouchMove = (e) => {
      if (isInsideUiOverlay(e.target) && !pinchStateRef.current && !dragStateRef.current) return;

      if (e.touches.length >= 2 && pinchStateRef.current) {
        e.preventDefault();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const currDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        if (currDist <= 0 || pinchStateRef.current.startDist <= 0) return;

        const ratio = currDist / pinchStateRef.current.startDist;
        const nextScale = Math.max(
          0.4,
          Math.min(3.0, Number((pinchStateRef.current.startScale * ratio).toFixed(2)))
        );
        onUpdateRef.current(pinchStateRef.current.uid, { scale: nextScale });
        return;
      }

      // Prevent vertical page scroll / iOS rubber-band bounce while dragging a garment inside the canvas
      if (dragStateRef.current || e.touches.length >= 2) {
        e.preventDefault();
      }
    };

    const handleTouchEndOrCancel = (e) => {
      if (e.touches.length < 2 && pinchStateRef.current) {
        pinchStateRef.current = null;
        setPinchingUid(null);
        // Prevent remaining finger from snapping the garment unexpectedly after pinch ends
        dragStateRef.current = null;
        setDraggingUid(null);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEndOrCancel, { passive: true });
    el.addEventListener('touchcancel', handleTouchEndOrCancel, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEndOrCancel);
      el.removeEventListener('touchcancel', handleTouchEndOrCancel);
    };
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

  const [dismissedBeltHintKey, setDismissedBeltHintKey] = useState('');
  const beltConflictKey = React.useMemo(() => {
    const resolved = canvasItems.map((ci) => itemMap[ci.itemId]).filter(Boolean);
    const noBeltPants = resolved.filter((g) => isNoBeltRequired(g));
    const belts = resolved.filter((g) => isBeltAccessoryItem(g));
    if (noBeltPants.length === 0 || belts.length === 0) return '';
    return `${noBeltPants.map((g) => g.id).sort().join(',')}|${belts.map((g) => g.id).sort().join(',')}`;
  }, [canvasItems, itemMap]);
  const showNoBeltHint = Boolean(beltConflictKey && dismissedBeltHintKey !== beltConflictKey);

  const handlePointerDown = (e, ci) => {
    e.stopPropagation();
    if (pinchStateRef.current) return;
    if (e.pointerType === 'touch' && !e.isPrimary) return;

    setSelectedUid(ci.uid);
    lastTouchedUidRef.current = ci.uid;
    setDraggingUid(ci.uid);

    const activeContainer =
      canvasMode === 'proportion' && proportionStageRef.current
        ? proportionStageRef.current
        : responsiveMetrics.isCompactDesktop && flatlayStageRef.current
        ? flatlayStageRef.current
        : canvasRef.current;
    const rect = activeContainer?.getBoundingClientRect();
    if (!rect) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);
    const useMobileProjection = canvasMode !== 'proportion' && responsiveMetrics.isMobile;
    dragStateRef.current = {
      uid: ci.uid,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: ci.x,
      originY: ci.y,
      width: rect.width,
      height: rect.height,
      coordScaleX: useMobileProjection ? responsiveMetrics.coordScaleX : 1,
      coordScaleY: useMobileProjection ? responsiveMetrics.coordScaleY : 1,
    };
  };

  const handlePointerMove = (e) => {
    if (pinchStateRef.current) return;
    const drag = dragStateRef.current;
    if (!drag) return;
    if (drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return;

    const dxPct = (((e.clientX - drag.startX) / drag.width) * 100) / (drag.coordScaleX || 1);
    const dyPct = (((e.clientY - drag.startY) / drag.height) * 100) / (drag.coordScaleY || 1);
    const minY = canvasMode === 'proportion' ? 0 : 5;
    const nextX = Math.max(5, Math.min(95, drag.originX + dxPct));
    const nextY = Math.max(minY, Math.min(95, drag.originY + dyPct));
    onUpdateCanvasItem(drag.uid, { x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
    setDraggingUid(null);
  };

  useEffect(() => {
    if (!allowCanvasDrop) {
      canvasDragDepthRef.current = 0;
      setIsDragOverCanvas(false);
    }
  }, [allowCanvasDrop]);

  const hasCanvasDragMime = (e) => {
    const types = e.dataTransfer?.types;
    if (!types) return false;
    return Array.from(types).includes(CANVAS_DRAG_ITEM_MIME);
  };

  const handleCanvasDragEnter = (e) => {
    if (!allowCanvasDrop || !hasCanvasDragMime(e)) return;
    e.preventDefault();
    canvasDragDepthRef.current += 1;
    setIsDragOverCanvas(true);
  };

  const handleCanvasDragOver = (e) => {
    if (!allowCanvasDrop || !hasCanvasDragMime(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOverCanvas) {
      setIsDragOverCanvas(true);
    }
  };

  const handleCanvasDragLeave = (e) => {
    if (!allowCanvasDrop || !hasCanvasDragMime(e)) return;
    canvasDragDepthRef.current = Math.max(0, canvasDragDepthRef.current - 1);
    if (canvasDragDepthRef.current === 0) {
      setIsDragOverCanvas(false);
    }
  };

  const handleCanvasDrop = (e) => {
    canvasDragDepthRef.current = 0;
    setIsDragOverCanvas(false);
    if (!allowCanvasDrop || !hasCanvasDragMime(e)) return;
    e.preventDefault();

    const itemId = e.dataTransfer.getData(CANVAS_DRAG_ITEM_MIME);
    if (!itemId) return;
    const garment = items.find((i) => i.id === itemId);
    if (!garment || !onDropItemToCanvas) return;

    const activeContainer =
      canvasMode === 'proportion' && proportionStageRef.current
        ? proportionStageRef.current
        : responsiveMetrics.isCompactDesktop && flatlayStageRef.current
        ? flatlayStageRef.current
        : canvasRef.current;
    const rect = activeContainer?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const minY = canvasMode === 'proportion' ? 0 : 5;
    const x = Math.max(5, Math.min(95, rawX));
    const y = Math.max(minY, Math.min(95, rawY));

    const targetUid = onDropItemToCanvas(garment, { x, y });
    if (targetUid) {
      setSelectedUid(targetUid);
      lastTouchedUidRef.current = targetUid;
    }
  };

  const modeLabelMap = {
    flatlay: 'IG 整齊平鋪',
    editorialOffset: '29CM 雜誌拼貼',
    proportion: '175cm 比例參考線',
  };

  return (
    <section className="h-full flex flex-col bg-[#F6F5F2] overflow-hidden border-x border-[#E2DFD7]">
      {/* Studio Top Bar with 3-Mode Switcher + Smart Casual Style Toggle */}
      <div className="px-3 sm:px-4 py-2 bg-[#F6F5F2] border-b border-[#E2DFD7] flex flex-col gap-2 shrink-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-2 w-full md:w-auto pt-0.5 min-w-0">
            <div className="min-w-0">
              <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#71717A]">
                02 // 穿搭畫布工作室
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold tracking-wide text-[#18181B]">視覺穿搭畫布</h2>
                <span className="font-mono text-[10px] text-[#71717A]">
                  ({canvasItems.length} 件)
                </span>
                {activeTrip && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/40 text-[9.5px] font-semibold text-[#7C4421] whitespace-nowrap">
                    <Lock className="w-2.5 h-2.5 shrink-0" />
                    <span>旅行櫃鎖定：{activeTrip.name}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
                自由配搭單品，預覽整體造型
              </p>
            </div>

            {/* Mobile Dedicated Action Row (Method A): 存入穿搭簿 — 預訂裝束 — 記入歷史 — Trash */}
            <div className="flex md:hidden items-center gap-1.5 w-full min-w-0">
              <button
                type="button"
                onClick={onOpenSaveOotd}
                disabled={canvasItems.length === 0}
                title="一鍵將目前畫布穿搭存入穿搭簿"
                className="flex-1 min-w-0 h-8 px-1.5 inline-flex items-center justify-center gap-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] disabled:opacity-40 text-[#18181B] text-[11px] font-semibold whitespace-nowrap transition-colors"
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                <span>存入穿搭簿</span>
              </button>

              {onOpenSavePlannedLook && (
                <button
                  type="button"
                  onClick={onOpenSavePlannedLook}
                  disabled={canvasItems.length === 0}
                  title="存為預訂裝束（選擇目標日期與 Memo）"
                  aria-label="預訂裝束"
                  className="flex-1 min-w-0 h-8 px-1.5 inline-flex items-center justify-center gap-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] disabled:opacity-40 text-[#18181B] text-[11px] font-semibold whitespace-nowrap transition-colors"
                >
                  <CalendarDays className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                  <span>預訂裝束</span>
                </button>
              )}

              {onOpenLogWearHistory && (
                <button
                  type="button"
                  onClick={onOpenLogWearHistory}
                  disabled={canvasItems.length === 0}
                  title="記入穿搭歷史（可選日期、天氣與備註）"
                  aria-label="記入歷史"
                  className="flex-1 min-w-0 h-8 px-1.5 inline-flex items-center justify-center gap-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] disabled:opacity-40 text-[#18181B] text-[11px] font-semibold whitespace-nowrap transition-colors"
                >
                  <History className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                  <span>記入歷史</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClearCanvas();
                  setSelectedUid(null);
                }}
                disabled={canvasItems.length === 0}
                aria-label="清空畫布"
                title="清空畫布"
                className="w-8 h-8 shrink-0 inline-flex items-center justify-center bg-white border border-[#D8D4CB] hover:border-red-400 hover:text-red-600 disabled:opacity-40 text-[#52525B] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3-Mode Capsule Switcher + Smart Casual Toggle Pill (Right-aligned on md+ laptop & desktop) */}
          <div className="flex flex-col items-start md:items-end md:ml-auto gap-1.5 max-w-full">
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
                <span>IG 平鋪</span>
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
                <span>29CM 雜誌拼貼</span>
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

            {/* Sleek Japanese Editorial Capsule Toggle Pill directly below switcher (right-aligned on md+) */}
            <div className="flex items-center md:justify-end gap-2 w-full md:w-auto">
              <span className="hidden md:inline text-[10px] text-[#71717A] whitespace-nowrap">
                {isSmartCasual ? '已解鎖斯文／領呔層次' : '日常街頭混搭・去返工感'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isSmartCasual}
                onClick={onToggleSmartCasual}
                title={
                  isSmartCasual
                    ? 'Smart Casual 模式已開啟：解鎖西裝外套搭裇衫、領呔及西褲配皮鞋／靴款等斯文層次'
                    : '目前為日常出街模式（點擊開啟 Smart Casual）：選用西裝外套／西褲時將強制以衛衣、T 裇、牛仔褲及運動鞋混搭去返工感，並停用領呔'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold tracking-wide transition-all whitespace-nowrap ${
                  isSmartCasual
                    ? 'bg-[#18181B] text-[#F4EAE2] border-[#18181B] shadow-sm hover:bg-[#9A5B32] hover:border-[#9A5B32]'
                    : 'bg-transparent text-[#52525B] border-[#C9C4B8] hover:border-[#18181B] hover:text-[#18181B] hover:bg-white/70'
                }`}
              >
                <span>👔 Smart Casual</span>
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    isSmartCasual ? 'bg-[#D8B296]' : 'border border-[#A1A1AA] bg-transparent'
                  }`}
                />
              </button>
              <span className="md:hidden text-[10px] text-[#71717A] whitespace-nowrap">
                {isSmartCasual ? '已解鎖斯文／領呔層次' : '日常街頭混搭・去返工感'}
              </span>
            </div>
          </div>
        </div>

        {/* Canvas Hint, Share List / URL & Proportion Align Strip */}
        {canvasItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
            <span className="font-mono text-[9.5px] text-[#71717A] hidden md:inline">
              提示：懸停衣物捲動滾輪可縮放 40%–300%
            </span>
            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={onCopyOutfitList}
                title="一鍵複製成套穿搭文字清單（含 item_code、品牌與名稱）"
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[#18181B] text-[10.5px] font-medium transition-colors whitespace-nowrap"
              >
                <Copy className="w-3 h-3 text-[#9A5B32]" />
                <span>複製成套清單</span>
              </button>
              <button
                type="button"
                onClick={onCopyShareUrl}
                title="產生並複製帶單品短 ID 與畫布模式的分享連結"
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[#18181B] text-[10.5px] font-medium transition-colors whitespace-nowrap"
              >
                <Link2 className="w-3 h-3 text-[#9A5B32]" />
                <span>複製分享連結</span>
              </button>
              {canvasMode === 'proportion' && (
                <button
                  type="button"
                  onClick={onSnapToProportion}
                  title="自動將畫布單品對齊至 175cm 肩線／腰線／褲長位置"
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
          onDragEnter={handleCanvasDragEnter}
          onDragOver={handleCanvasDragOver}
          onDragLeave={handleCanvasDragLeave}
          onDrop={handleCanvasDrop}
          style={{
            ...(canvasMode === 'proportion' ? { containerType: 'size' } : {}),
            WebkitTouchCallout: 'none',
          }}
          className={`relative flex-1 w-full border shadow-editorial overflow-hidden select-none touch-none transition-all ${
            isDragOverCanvas && allowCanvasDrop
              ? 'border-2 border-dashed border-[#9A5B32]'
              : 'border-[#DCD8CF]'
          } ${
            canvasMode === 'proportion'
              ? 'studio-proportion-grid flex items-center justify-center'
              : responsiveMetrics.isCompactDesktop
              ? 'studio-flatlay-grid flex items-center justify-center'
              : 'studio-flatlay-grid'
          }`}
        >
          {/* Cross-Panel Drag-to-Canvas Highlight Overlay */}
          {isDragOverCanvas && allowCanvasDrop && (
            <div className="pointer-events-none absolute inset-0 z-40 bg-[#9A5B32]/10 flex items-center justify-center">
              <div className="px-4 py-2 bg-white/95 border border-dashed border-[#9A5B32] shadow-sm text-xs font-semibold text-[#9A5B32] tracking-wide">
                放開以加入畫布
              </div>
            </div>
          )}
          {/* Magazine Registration Marks & Editorial Colophon */}
          <div className="pointer-events-none absolute top-2.5 left-3 z-20 flex items-center gap-2 font-mono text-[9px] tracking-[0.14em] text-[#A1A1AA]">
            <span>+ E-WARDROBE // {modeLabelMap[canvasMode] || '自由平鋪'}</span>
          </div>
          <div className="pointer-events-none absolute top-2.5 right-3 z-20 font-mono text-[9px] tracking-[0.14em] text-[#A1A1AA]">
            {weather?.cityName || '香港'} · {weather?.temp ?? 18}°C / {weather?.humidity ?? 70}%
          </div>
          <div className="pointer-events-none absolute bottom-2 left-3 z-20 font-mono text-[9px] tracking-[0.14em] text-[#C2BEB5]">
            {isMobileViewport
              ? '29CM 造型畫布 · 觸控拖拉或雙指縮放'
              : '29CM 造型畫布 · 拖拉移位或滾輪縮放'}
          </div>

          {/* Empty Canvas Editorial Prompt */}
          {canvasItems.length === 0 && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
              <div className="border border-dashed border-[#D4CFC5] bg-white/85 px-6 py-5 max-w-xs">
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#9A5B32] mb-1.5">
                  空白穿搭畫布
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

          {/* Render Stage:
              - In `proportion` (175cm) mode: centered fixed 3:4 aspect-ratio container holding BOTH
                the 175cm ruler + mannequin SVG AND all garment layers (width-driven, height: auto)
                so Desktop & Mobile share 100% identical coordinates!
              - In `flatlay` / `editorialOffset` mode: full canvas with standardized category pixel widths */}
          {canvasMode === 'proportion' ? (
            <div
              ref={proportionStageRef}
              data-proportion-stage="1/1"
              style={
                responsiveMetrics.isCompactDesktop && responsiveMetrics.proportionStagePx
                  ? {
                      aspectRatio: '1 / 1',
                      width: `${responsiveMetrics.proportionStagePx}px`,
                      height: `${responsiveMetrics.proportionStagePx}px`,
                      maxWidth: '100%',
                      maxHeight: '100%',
                    }
                  : {
                      aspectRatio: '1 / 1',
                      width: 'min(100cqw, 100cqh)',
                      height: 'min(100cqh, 100cqw)',
                    }
              }
              className="relative shrink-0 bg-white/55 border-x border-[#E2DFD7]/70 overflow-hidden"
            >
              <ProportionGuideOverlay />

              {canvasItems.map((ci) => {
                const garment = itemMap[ci.itemId];
                if (!garment) return null;
                const isSelected = selectedUid === ci.uid;
                const isHovered = hoveredUid === ci.uid;
                const isPinned = pinnedItemIds.includes(garment.id);
                const scale = ci.scale || 1;
                const slot = getProportionSlotForGarment(garment);
                const isShortsSlot = Boolean(slot.isShorts && slot.maxHeightPct);
                const compactPropMaxHeight = computeProportionCompactMaxHeightPx(
                  garment.category,
                  isShortsSlot,
                  scale,
                  responsiveMetrics
                );

                return (
                  <div
                    key={ci.uid}
                    data-canvas-uid={ci.uid}
                    data-category={garment.category}
                    data-shorts={isShortsSlot ? 'true' : undefined}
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
                    style={{
                      left: `${ci.x}%`,
                      top: `${ci.y}%`,
                      width: `${Number((slot.widthPct * scale).toFixed(2))}%`,
                      height: isShortsSlot
                        ? `${Number((slot.maxHeightPct * scale).toFixed(2))}%`
                        : 'auto',
                      zIndex: ci.zIndex || slot.zIndex,
                      transform: 'translateX(-50%)',
                    }}
                    className={`absolute touch-none cursor-grab active:cursor-grabbing group transition-[box-shadow] ${
                      isSelected
                        ? 'ring-2 ring-[#18181B] ring-offset-2 ring-offset-transparent bg-white/30'
                        : isPinned
                        ? 'ring-2 ring-[#9A5B32]/85 ring-offset-1 ring-offset-transparent'
                        : isHovered
                        ? 'ring-1 ring-[#9A5B32]/55'
                        : ''
                    }`}
                  >
                    {isPinned && (
                      <span className="pointer-events-none absolute -top-2.5 left-0 z-10 px-1.5 py-0.5 bg-[#9A5B32] text-white text-[9px] font-semibold whitespace-nowrap shadow-sm">
                        📌 必穿
                      </span>
                    )}
                    <div
                      style={
                        compactPropMaxHeight
                          ? { '--compact-prop-max-h': compactPropMaxHeight }
                          : undefined
                      }
                      className={`${
                        isShortsSlot
                          ? 'w-full h-full flex items-start justify-center overflow-hidden'
                          : 'w-full h-auto flex items-start justify-center'
                      } ${compactPropMaxHeight ? '[&>svg]:max-h-[var(--compact-prop-max-h)]' : ''}`}
                    >
                      {garment.mainImage ? (
                        <img
                          src={garment.mainImage}
                          alt={garment.name}
                          draggable={false}
                          style={
                            compactPropMaxHeight
                              ? { maxHeight: compactPropMaxHeight }
                              : undefined
                          }
                          className={
                            isShortsSlot
                              ? 'w-full h-full object-contain object-top drop-shadow-[0_8px_14px_rgba(24,24,27,0.12)] pointer-events-none select-none block'
                              : 'w-full h-auto object-contain drop-shadow-[0_8px_14px_rgba(24,24,27,0.12)] pointer-events-none select-none block'
                          }
                        />
                      ) : (
                        <GarmentIllustration
                          item={garment}
                          className={
                            isShortsSlot
                              ? 'w-full h-full drop-shadow-[0_6px_12px_rgba(24,24,27,0.08)] pointer-events-none block'
                              : 'w-full h-auto drop-shadow-[0_6px_12px_rgba(24,24,27,0.08)] pointer-events-none block'
                          }
                        />
                      )}
                    </div>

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

                    <button
                      type="button"
                      data-canvas-ui="true"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenItemDetail?.(garment);
                      }}
                      title={`點擊檢視「${garment.name}」單品檔案詳情`}
                      className={`absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 text-[9.5px] font-medium bg-[#18181B] hover:bg-[#9A5B32] text-white hover:underline underline-offset-2 cursor-pointer transition-all inline-flex items-center gap-1 ${
                        isSelected
                          ? 'opacity-100 pointer-events-auto shadow-sm'
                          : 'opacity-0 pointer-events-none group-hover:opacity-95 group-hover:pointer-events-auto'
                      }`}
                    >
                      <span>
                        {garment.name.length > 16 ? `${garment.name.slice(0, 16)}…` : garment.name}
                      </span>
                      <span className="font-mono text-[#D8B296]">{Math.round(scale * 100)}%</span>
                      <span aria-hidden="true" className="text-[9px] text-[#F4EAE2]">
                        ↗
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (() => {
            const flatlayElements = canvasItems.map((ci) => {
              const garment = itemMap[ci.itemId];
              if (!garment) return null;
              const isSelected = selectedUid === ci.uid;
              const isHovered = hoveredUid === ci.uid;
              const isPinned = pinnedItemIds.includes(garment.id);
              const scale = ci.scale || 1;
              const stdWidth = getStandardWidthForCategory(garment.category);
              const garmentStyle = computeRenderedGarmentStyle({
                stdWidth,
                scale,
                x: ci.x,
                y: ci.y,
                rotation: ci.rotation,
                zIndex: ci.zIndex,
                metrics: responsiveMetrics,
              });
              const mobileImgMaxHeight = computeMobileImageMaxHeight(scale, responsiveMetrics);

              return (
                <div
                  key={ci.uid}
                  data-canvas-uid={ci.uid}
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
                  style={garmentStyle}
                  className={`absolute touch-none cursor-grab active:cursor-grabbing group ${
                    draggingUid === ci.uid || pinchingUid === ci.uid
                      ? 'transition-none'
                      : 'transition-[left,top,width,transform,box-shadow] duration-300 ease-out'
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#18181B] ring-offset-2 ring-offset-transparent bg-white/30'
                      : isPinned
                      ? 'ring-2 ring-[#9A5B32]/85 ring-offset-1 ring-offset-transparent'
                      : isHovered
                      ? 'ring-1 ring-[#9A5B32]/55'
                      : ''
                  }`}
                >
                  {isPinned && (
                    <span className="pointer-events-none absolute -top-2.5 left-0 z-10 px-1.5 py-0.5 bg-[#9A5B32] text-white text-[9px] font-semibold whitespace-nowrap shadow-sm">
                      📌 必穿
                    </span>
                  )}
                  <div
                    style={
                      mobileImgMaxHeight
                        ? { '--mobile-item-max-h': mobileImgMaxHeight }
                        : undefined
                    }
                    className={`w-full h-auto flex items-center justify-center ${
                      mobileImgMaxHeight ? '[&>svg]:max-h-[var(--mobile-item-max-h)]' : ''
                    }`}
                  >
                    {garment.mainImage && !failedImgIds.has(garment.id) ? (
                      <img
                        src={garment.mainImage}
                        alt={garment.name}
                        draggable={false}
                        onError={() =>
                          setFailedImgIds((prev) => {
                            if (prev.has(garment.id)) return prev;
                            const next = new Set(prev);
                            next.add(garment.id);
                            return next;
                          })
                        }
                        style={mobileImgMaxHeight ? { maxHeight: mobileImgMaxHeight } : undefined}
                        className="w-full h-auto object-contain drop-shadow-[0_8px_14px_rgba(24,24,27,0.12)] pointer-events-none select-none"
                      />
                    ) : (
                      <GarmentIllustration
                        item={garment}
                        className="w-full h-auto drop-shadow-[0_6px_12px_rgba(24,24,27,0.08)] pointer-events-none"
                      />
                    )}
                  </div>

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

                  <button
                    type="button"
                    data-canvas-ui="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenItemDetail?.(garment);
                    }}
                    title={`點擊檢視「${garment.name}」單品檔案詳情`}
                    className={`absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 text-[9.5px] font-medium bg-[#18181B] hover:bg-[#9A5B32] text-white hover:underline underline-offset-2 cursor-pointer transition-all inline-flex items-center gap-1 ${
                      isSelected
                        ? 'opacity-100 pointer-events-auto shadow-sm'
                        : 'opacity-0 pointer-events-none group-hover:opacity-95 group-hover:pointer-events-auto'
                    }`}
                  >
                    <span>
                      {garment.name.length > 16 ? `${garment.name.slice(0, 16)}…` : garment.name}
                    </span>
                    <span className="font-mono text-[#D8B296]">{Math.round(scale * 100)}%</span>
                    <span aria-hidden="true" className="text-[9px] text-[#F4EAE2]">
                      ↗
                    </span>
                  </button>
                </div>
              );
            });

            if (
              responsiveMetrics.isCompactDesktop &&
              responsiveMetrics.stageWidth &&
              responsiveMetrics.stageHeight
            ) {
              return (
                <div
                  ref={flatlayStageRef}
                  data-compact-stage="13/12"
                  style={{
                    width: `${responsiveMetrics.stageWidth}px`,
                    height: `${responsiveMetrics.stageHeight}px`,
                    aspectRatio: '13 / 12',
                  }}
                  className="relative shrink-0 overflow-visible"
                >
                  {flatlayElements}
                </div>
              );
            }
            return flatlayElements;
          })()}

          {/* Selected Item Floating Control Bar */}
          {selectedEntry && selectedGarment && (
            <div
              data-canvas-ui="true"
              onClick={(e) => e.stopPropagation()}
              className="absolute top-9 inset-x-3 mx-auto w-fit max-w-[95%] z-40 bg-[#18181B] text-white px-2.5 py-1.5 shadow-float flex flex-wrap items-center justify-center gap-1 animate-editorial-in"
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenItemDetail?.(selectedGarment);
                }}
                title={`點擊開啟「${selectedGarment.name}」單品檔案`}
                className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#E5E2DC] hover:text-white hover:underline underline-offset-2 cursor-pointer max-w-[130px] sm:max-w-[165px] pr-1.5 border-r border-white/15 shrink-0 transition-colors"
              >
                <span className="truncate">{selectedGarment.name}</span>
                <span aria-hidden="true" className="text-[9.5px] text-[#D8B296] shrink-0">
                  ↗
                </span>
              </button>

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

          {/* Auto-Outfit Curated Styling Reason & Tips Floating Overlay Card */}
          {autoOutfitNote && isOutfitNoteOpen && (
            <div
              data-canvas-ui="true"
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-3 inset-x-3 sm:inset-x-4 z-30 bg-[#18181B]/95 backdrop-blur-sm text-white p-3 border border-[#9A5B32]/50 shadow-float animate-editorial-in"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#D8B296] shrink-0" />
                    <span className="font-mono text-[10px] tracking-[0.14em] text-[#D8B296] uppercase">
                      {autoOutfitNote.source === 'openai'
                        ? `${(autoOutfitNote.modelName || 'GPT-4O-MINI').toUpperCase()} 造型推薦`
                        : autoOutfitNote.source === 'gemini'
                        ? `${(autoOutfitNote.modelName || 'GEMINI 3.8 FLASH').toUpperCase()} 造型推薦`
                        : 'E-WARDROBE 本地智能引擎'}
                    </span>
                    {autoOutfitNote.fallbackNotice && (
                      <span
                        title={autoOutfitNote.fallbackNotice}
                        className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-300/45 text-amber-100 text-[9.5px] font-semibold"
                      >
                        已自動切換備援
                      </span>
                    )}
                    {autoOutfitNote.themeLabel && (
                      <span className="px-1.5 py-0.5 bg-[#9A5B32]/30 border border-[#D8B296]/40 text-[#F4EAE2] text-[9.5px] font-semibold">
                        {autoOutfitNote.themeLabel}
                      </span>
                    )}
                    {autoOutfitNote.isSmartCasual && (
                      <span className="px-1.5 py-0.5 bg-white/15 border border-[#D8B296]/50 text-[#F4EAE2] text-[9.5px] font-semibold">
                        👔 Smart Casual
                      </span>
                    )}
                    {autoOutfitNote.isSummerMode && (
                      <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-300/40 text-amber-100 text-[9.5px] font-semibold">
                        {autoOutfitNote.isAcIndoorMode ? '☀️❄️ 夏日冷氣房薄外搭' : '☀️ 夏日單穿模式'}
                      </span>
                    )}
                    {autoOutfitNote.isSoloLayer && !autoOutfitNote.isSummerMode && (
                      <span className="px-1.5 py-0.5 bg-white/10 border border-white/20 text-[#E4E4E7] text-[9.5px] font-medium">
                        無外套／單穿層次
                      </span>
                    )}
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
                  onClick={onCloseOutfitNote}
                  className="p-1 text-[#A1A1AA] hover:text-white shrink-0"
                  aria-label="收起造型師點評"
                  title="收起點評框（可隨時按下方「✨ 造型師點評」重新展開）"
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

      {/* Non-blocking hint when pants marked noBeltRequired is paired with a belt */}
      {showNoBeltHint && (
        <div
          role="status"
          data-testid="canvas-nobelt-hint"
          className="px-3 sm:px-4 py-1.5 bg-[#FAF4EE] border-t border-[#D8B296]/60 flex items-center justify-between gap-2 shrink-0"
        >
          <span className="text-[11px] font-medium text-[#7C4421] min-w-0 truncate">
            此褲標記為無須皮帶
          </span>
          <button
            type="button"
            onClick={() => setDismissedBeltHintKey(beltConflictKey)}
            aria-label="忽略提示"
            title="忽略提示"
            className="p-0.5 text-[#9A5B32]/80 hover:text-[#7C4421] shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Studio Action Bar */}
      <div className="px-3 sm:px-4 py-2.5 pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-2.5 bg-[#F6F5F2] border-t border-[#E2DFD7] flex flex-wrap items-center justify-between gap-2 shrink-0">
          {/* Left AI Action Capsule Buttons + Collapsible Stylist Note Pill */}
        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-none">
          <button
            type="button"
            onClick={onAutoOutfit}
            disabled={autoOutfitLoading || isOffline}
            title={isOffline ? '離線中暫不可用 AI 一鍵搭配' : '根據氣溫與風格一鍵生成搭配'}
            data-testid="canvas-auto-outfit-btn"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold tracking-wide shadow-sm transition-all whitespace-nowrap"
          >
            {autoOutfitLoading && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D8B296]" />
            )}
            <span>
              {autoOutfitLoading
                ? '造型搭配中...'
                : isOffline
                ? '✨ 一鍵搭配（離線）'
                : '✨ 一鍵為我搭配'}
            </span>
          </button>

          <button
            type="button"
            disabled={!autoOutfitNote || isOffline}
            aria-expanded={Boolean(autoOutfitNote && isOutfitNoteOpen)}
            onClick={onToggleOutfitNote}
            title={
              isOffline
                ? '離線中暫不可用'
                : !autoOutfitNote
                ? '點擊左側「✨ 一鍵為我搭配」生成造型後即可查看或收起造型師點評'
                : isOutfitNoteOpen
                ? '收起畫布底部的造型師推薦點評框，還原完整無遮擋畫布'
                : '重新展開畫布底部的造型師推薦點評框'
            }
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-[11px] font-semibold tracking-wide transition-all whitespace-nowrap ${
              !autoOutfitNote || isOffline
                ? 'bg-[#EFECE5] text-[#A1A1AA] border-[#E2DFD7] cursor-not-allowed opacity-65'
                : isOutfitNoteOpen
                ? 'bg-[#F4EAE2] text-[#7C4421] border-[#9A5B32] hover:bg-[#EAD7C7] shadow-sm'
                : 'bg-white text-[#18181B] border-[#18181B]/30 hover:border-[#9A5B32] hover:text-[#9A5B32]'
            }`}
          >
            <span>
              {isOffline
                ? '離線中暫不可用'
                : autoOutfitNote && isOutfitNoteOpen
                ? '✨ 收起點評 ▴'
                : '✨ 造型師點評 ▾'}
            </span>
          </button>
        </div>

        {/* Save OOTD & Clear Canvas (Desktop bottom bar; Mobile moved to dedicated row below title) */}
        <div className="hidden md:flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSaveOotd}
            disabled={canvasItems.length === 0}
            title="一鍵將目前畫布穿搭存入穿搭簿"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#18181B]/25 hover:border-[#18181B] disabled:opacity-40 text-[#18181B] text-xs font-medium transition-colors whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5 text-[#9A5B32]" />
            <span>存入穿搭簿</span>
          </button>

          {onOpenSavePlannedLook && (
            <button
              type="button"
              onClick={onOpenSavePlannedLook}
              disabled={canvasItems.length === 0}
              title="存為預訂裝束（選擇目標日期與 Memo）"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#18181B]/25 hover:border-[#18181B] disabled:opacity-40 text-[#18181B] text-xs font-medium transition-colors whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#9A5B32]" />
              <span>預訂裝束</span>
            </button>
          )}

          {onOpenLogWearHistory && (
            <button
              type="button"
              onClick={onOpenLogWearHistory}
              disabled={canvasItems.length === 0}
              title="將目前畫布單品記入穿搭歷史（可選日期、天氣與備註）"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#18181B]/25 hover:border-[#18181B] disabled:opacity-40 text-[#18181B] text-xs font-medium transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5 text-[#9A5B32]" />
              <span>記入歷史</span>
            </button>
          )}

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
