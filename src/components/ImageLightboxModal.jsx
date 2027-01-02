import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, ImageOff, ZoomIn } from 'lucide-react';

const LIGHTBOX_CHECKERBOARD_STYLE = {
  backgroundColor: '#FFFFFF',
  backgroundImage:
    'linear-gradient(45deg, #ECEAE4 25%, transparent 25%), linear-gradient(-45deg, #ECEAE4 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ECEAE4 75%), linear-gradient(-45deg, transparent 75%, #ECEAE4 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
};

const MIN_SCALE = 1;
const MAX_SCALE = 3.5;
const DOUBLE_TAP_SCALE = 2.2;
const SWIPE_THRESHOLD_PX = 48;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getPointerDistance(p1, p2) {
  return Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY);
}

/**
 * Full-screen image lightbox rendered via React Portal above ItemDetailModal & bottom nav.
 * Supports:
 * - Double-tap / double-click zoom (~2.2× ↔ 1×)
 * - Two-finger pinch-to-zoom (up to 3.5×)
 * - Single-finger / mouse pan when zoomed
 * - Horizontal swipe prev/next when at 1×
 * - Light checkerboard container for transparent cutout garments (`isCutout: true`)
 * - Full-bleed dark-backdrop presentation for buyer real-shot photos (`isCutout: false`)
 * - Escape / backdrop / close button strictly isolate & close ONLY the lightbox
 */
export default function ImageLightboxModal({ slides = [], initialIndex = 0, onClose }) {
  const safeSlides = Array.isArray(slides) ? slides.filter((s) => s && s.src) : [];
  const total = safeSlides.length;

  const [currentIndex, setCurrentIndex] = useState(() =>
    total > 0 ? clamp(initialIndex, 0, total - 1) : 0
  );
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState(() => new Set());

  const stageRef = useRef(null);
  const pointersRef = useRef(new Map());
  const pinchStartRef = useRef(null);
  const panStartRef = useRef(null);
  const swipeStartRef = useRef(null);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const movedDuringPointerRef = useRef(false);
  const pointerDownOnBackdropRef = useRef(false);

  const resetTransform = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
    setIsDragging(false);
  }, []);

  const clampTranslate = useCallback((x, y, nextScale) => {
    if (nextScale <= 1.01) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const maxX = rect ? (rect.width * (nextScale - 1)) / 2 : 300;
    const maxY = rect ? (rect.height * (nextScale - 1)) / 2 : 300;
    return {
      x: clamp(x, -maxX, maxX),
      y: clamp(y, -maxY, maxY),
    };
  }, []);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    resetTransform();
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [resetTransform, total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    resetTransform();
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [resetTransform, total]);

  // Keep index valid if slides list changes
  useEffect(() => {
    if (total === 0) {
      onClose?.();
      return;
    }
    setCurrentIndex((prev) => clamp(prev, 0, total - 1));
  }, [onClose, total]);

  // Lock background scroll cleanly while lightbox is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'contain';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, []);

  // Capture-phase keyboard handler: Escape/Arrows ONLY affect the lightbox, never underlying ItemDetailModal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        onClose?.();
      } else if (e.key === 'ArrowLeft' && total > 1) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        goPrev();
      } else if (e.key === 'ArrowRight' && total > 1) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        goNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [goNext, goPrev, onClose, total]);

  const toggleDoubleTapZoom = useCallback(
    (clientX, clientY) => {
      if (scale > 1.05) {
        resetTransform();
        return;
      }
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) {
        setScale(DOUBLE_TAP_SCALE);
        setTranslate({ x: 0, y: 0 });
        return;
      }
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (cx - clientX) * (DOUBLE_TAP_SCALE - 1) * 0.65;
      const dy = (cy - clientY) * (DOUBLE_TAP_SCALE - 1) * 0.65;
      setScale(DOUBLE_TAP_SCALE);
      setTranslate(clampTranslate(dx, dy, DOUBLE_TAP_SCALE));
    },
    [clampTranslate, resetTransform, scale]
  );

  const handlePointerDown = (e) => {
    e.stopPropagation();
    // Ignore button clicks
    if (e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Record whether the initial press was directly on the empty stage backdrop (before any pointer capture retargeting)
    pointerDownOnBackdropRef.current = e.target === stageRef.current;

    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    movedDuringPointerRef.current = false;

    if (pointersRef.current.size === 2) {
      pointerDownOnBackdropRef.current = false;
      const [p1, p2] = Array.from(pointersRef.current.values());
      pinchStartRef.current = {
        dist: Math.max(10, getPointerDistance(p1, p2)),
        scale,
        translateX: translate.x,
        translateY: translate.y,
      };
      panStartRef.current = null;
      swipeStartRef.current = null;
      setIsDragging(true);
    } else if (pointersRef.current.size === 1) {
      if (scale > 1.01) {
        panStartRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          originX: translate.x,
          originY: translate.y,
        };
        swipeStartRef.current = null;
        setIsDragging(true);
      } else {
        swipeStartRef.current = {
          startX: e.clientX,
          startY: e.clientY,
        };
        panStartRef.current = null;
      }
    }
  };

  const handlePointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = getPointerDistance(p1, p2);
      const nextScale = clamp(
        (dist / pinchStartRef.current.dist) * pinchStartRef.current.scale,
        MIN_SCALE,
        MAX_SCALE
      );
      movedDuringPointerRef.current = true;
      setScale(nextScale);
      setTranslate(
        clampTranslate(
          pinchStartRef.current.translateX,
          pinchStartRef.current.translateY,
          nextScale
        )
      );
      return;
    }

    if (pointersRef.current.size === 1 && panStartRef.current && scale > 1.01) {
      const dx = e.clientX - panStartRef.current.startX;
      const dy = e.clientY - panStartRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        movedDuringPointerRef.current = true;
        pointerDownOnBackdropRef.current = false;
      }
      setTranslate(
        clampTranslate(
          panStartRef.current.originX + dx,
          panStartRef.current.originY + dy,
          scale
        )
      );
      return;
    }

    if (pointersRef.current.size === 1 && swipeStartRef.current) {
      const dx = e.clientX - swipeStartRef.current.startX;
      const dy = e.clientY - swipeStartRef.current.startY;
      if (Math.hypot(dx, dy) > 10) {
        movedDuringPointerRef.current = true;
        pointerDownOnBackdropRef.current = false;
      }
    }
  };

  const handlePointerUp = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);

    const wasSwipe = Boolean(swipeStartRef.current && scale <= 1.01 && total > 1);
    const swipeData = swipeStartRef.current;

    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (wasSwipe && swipeData) {
      const dx = e.clientX - swipeData.startX;
      const dy = e.clientY - swipeData.startY;
      if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) goNext();
        else goPrev();
        swipeStartRef.current = null;
        panStartRef.current = null;
        pointerDownOnBackdropRef.current = false;
        setIsDragging(false);
        return;
      }
    }

    if (pointersRef.current.size === 0) {
      panStartRef.current = null;
      swipeStartRef.current = null;
      setIsDragging(false);

      // Handle touch double-tap detection (mouse uses native onDoubleClick cleanly)
      if (!movedDuringPointerRef.current && e.pointerType === 'touch') {
        const now = Date.now();
        const prevTap = lastTapRef.current;
        if (
          now - prevTap.time < 300 &&
          Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 32
        ) {
          lastTapRef.current = { time: 0, x: 0, y: 0 };
          pointerDownOnBackdropRef.current = false;
          toggleDoubleTapZoom(e.clientX, e.clientY);
        } else {
          lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        }
      }
    }
  };

  const handleDoubleClick = (e) => {
    e.stopPropagation();
    if (e.target.closest('button')) return;
    pointerDownOnBackdropRef.current = false;
    toggleDoubleTapZoom(e.clientX, e.clientY);
  };

  const handleBackdropClick = (e) => {
    e.stopPropagation();
    if (movedDuringPointerRef.current) return;
    if (
      e.target === e.currentTarget &&
      (e.currentTarget !== stageRef.current || pointerDownOnBackdropRef.current)
    ) {
      onClose?.();
    }
  };

  const activeSlide = safeSlides[currentIndex] || safeSlides[0];
  if (!activeSlide || typeof document === 'undefined') return null;

  const isFailed = failedSrcs.has(activeSlide.src);
  const isCutout = Boolean(activeSlide.isCutout);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="全螢幕圖片放大燈箱"
      data-testid="image-lightbox-modal"
      data-lightbox-scale={scale.toFixed(2)}
      data-lightbox-index={currentIndex}
      data-lightbox-cutout={isCutout ? 'true' : 'false'}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-[2px] flex flex-col select-none overflow-hidden touch-none"
    >
      {/* Top Bar with iPhone Safe Area Insets */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-3 px-3.5 pb-2.5 shrink-0 relative z-20"
        style={{
          paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))',
          paddingLeft: 'max(0.875rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.875rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="min-w-0 flex items-center gap-2">
          {activeSlide.label && (
            <span className="text-xs font-semibold text-white/95 truncate max-w-[65vw]">
              {activeSlide.label}
            </span>
          )}
          {scale > 1.05 && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white/90 tabular-nums shrink-0">
              {scale.toFixed(1)}×
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose?.();
          }}
          aria-label="關閉大圖燈箱"
          data-testid="lightbox-close-btn"
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 active:scale-95 text-white border border-white/25 flex items-center justify-center transition-all shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Zoom / Swipe Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onClick={handleBackdropClick}
        className="flex-1 min-h-0 w-full relative flex items-center justify-center px-3 sm:px-14 overflow-hidden touch-none"
      >
        {isFailed ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center justify-center gap-2 px-6 py-8 rounded-xl bg-white/10 border border-white/20 text-white/85"
          >
            <ImageOff className="w-7 h-7 text-white/60" />
            <p className="text-xs font-medium">圖片暫時無法顯示</p>
          </div>
        ) : isCutout ? (
          <div
            data-testid="lightbox-cutout-frame"
            onClick={(e) => e.stopPropagation()}
            className="max-w-[92vw] max-h-[76dvh] rounded-2xl p-4 sm:p-6 border border-white/40 shadow-2xl flex items-center justify-center overflow-hidden"
            style={{
              ...LIGHTBOX_CHECKERBOARD_STYLE,
              transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
              transition: isDragging ? 'none' : 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
              transformOrigin: 'center center',
            }}
          >
            <img
              src={activeSlide.src}
              alt={activeSlide.label || '單品大圖'}
              draggable={false}
              onError={() =>
                setFailedSrcs((prev) => {
                  const next = new Set(prev);
                  next.add(activeSlide.src);
                  return next;
                })
              }
              className="max-w-[82vw] max-h-[68dvh] object-contain pointer-events-none select-none"
            />
          </div>
        ) : (
          <img
            src={activeSlide.src}
            alt={activeSlide.label || '實拍大圖'}
            draggable={false}
            data-testid="lightbox-photo-img"
            onClick={(e) => e.stopPropagation()}
            onError={() =>
              setFailedSrcs((prev) => {
                const next = new Set(prev);
                next.add(activeSlide.src);
                return next;
              })
            }
            className="max-w-full max-h-full object-contain select-none"
            style={{
              transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
              transition: isDragging ? 'none' : 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
              transformOrigin: 'center center',
            }}
          />
        )}

        {/* Prev / Next Navigation Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label="上一張圖片"
              data-testid="lightbox-prev-btn"
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 active:scale-95 text-white border border-white/25 flex items-center justify-center transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label="下一張圖片"
              data-testid="lightbox-next-btn"
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 active:scale-95 text-white border border-white/25 flex items-center justify-center transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Indicator Bar with Safe Area Inset */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-4 pt-2.5 shrink-0 flex items-center justify-center gap-3 relative z-20"
        style={{
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        {total > 1 && (
          <span
            data-testid="lightbox-counter"
            className="font-mono text-xs font-semibold text-white bg-white/15 border border-white/20 px-3 py-1 rounded-full tabular-nums"
          >
            {currentIndex + 1} / {total}
          </span>
        )}
        <span className="inline-flex items-center gap-1 text-[11px] text-white/70">
          <ZoomIn className="w-3.5 h-3.5 shrink-0" />
          <span>{scale > 1.05 ? '雙擊還原 · 拖曳平移' : '雙擊或雙指放大'}</span>
        </span>
      </div>
    </div>,
    document.body
  );
}
