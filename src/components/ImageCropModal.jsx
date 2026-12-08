import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Move,
  Crop,
  Loader2,
  AlertTriangle,
  Check,
} from 'lucide-react';
import { loadSafeImageForCrop, cropImageToDataUrl } from '../utils/imageProcessing';

const MIN_CROP_PX = 42;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

const ASPECT_PRESETS = [
  { id: 'free', label: '自由框選', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
];

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export default function ImageCropModal({
  imageSource,
  itemName = '',
  onCancel,
  onApplyCrop,
}) {
  const stageRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [imgMeta, setImgMeta] = useState(null); // { img, previewUrl, naturalWidth, naturalHeight }
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [crop, setCrop] = useState(null); // { x, y, w, h } in stage px
  const [aspectId, setAspectId] = useState('free');
  const [dragMode, setDragMode] = useState('box'); // 'box' | 'image'
  const [applyingMode, setApplyingMode] = useState(null); // 'cropOnly' | 'cropAndRemoveBg' | null

  const activeAspectRatio = useMemo(
    () => ASPECT_PRESETS.find((p) => p.id === aspectId)?.ratio ?? null,
    [aspectId]
  );

  // Load image safely (CORS-clean for Supabase Storage URLs, Base64 DataURLs, or Blobs)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setImgMeta(null);

    loadSafeImageForCrop(imageSource)
      .then((meta) => {
        if (!cancelled) {
          setImgMeta(meta);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err?.message || '載入圖片失敗，請確認圖片是否有效');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [imageSource]);

  // Measure interactive stage responsively (Desktop & Mobile)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    update();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Compute base fitted image geometry at zoom = 1
  const baseGeom = useMemo(() => {
    if (!imgMeta || stageSize.width <= 0 || stageSize.height <= 0) return null;
    const fitScale = Math.min(
      (stageSize.width * 0.9) / imgMeta.naturalWidth,
      (stageSize.height * 0.9) / imgMeta.naturalHeight
    );
    const baseW = imgMeta.naturalWidth * fitScale;
    const baseH = imgMeta.naturalHeight * fitScale;
    return { baseW, baseH, fitScale };
  }, [imgMeta, stageSize]);

  // Current displayed image rect inside stage
  const imgRect = useMemo(() => {
    if (!baseGeom || stageSize.width <= 0 || stageSize.height <= 0) return null;
    const w = baseGeom.baseW * zoom;
    const h = baseGeom.baseH * zoom;
    const left = (stageSize.width - w) / 2 + pan.x;
    const top = (stageSize.height - h) / 2 + pan.y;
    return { left, top, w, h };
  }, [baseGeom, stageSize, zoom, pan]);

  // Initialize crop box cleanly around the fitted image once both image & stage are ready
  useEffect(() => {
    if (!baseGeom || stageSize.width <= 0 || stageSize.height <= 0) return;
    setCrop((prev) => {
      if (prev) {
        // Keep existing box clamped within resized stage
        const w = clamp(prev.w, MIN_CROP_PX, stageSize.width - 8);
        const h = clamp(prev.h, MIN_CROP_PX, stageSize.height - 8);
        return {
          x: clamp(prev.x, 4, Math.max(4, stageSize.width - w - 4)),
          y: clamp(prev.y, 4, Math.max(4, stageSize.height - h - 4)),
          w,
          h,
        };
      }
      const w = clamp(baseGeom.baseW, MIN_CROP_PX, stageSize.width - 12);
      const h = clamp(baseGeom.baseH, MIN_CROP_PX, stageSize.height - 12);
      return {
        x: (stageSize.width - w) / 2,
        y: (stageSize.height - h) / 2,
        w,
        h,
      };
    });
  }, [baseGeom, stageSize]);

  // Apply aspect ratio preset immediately when user clicks 1:1 / 3:4 / 4:3
  const handleSelectAspect = (preset) => {
    setAspectId(preset.id);
    if (!preset.ratio || !crop || stageSize.width <= 0 || stageSize.height <= 0) return;

    const cx = crop.x + crop.w / 2;
    const cy = crop.y + crop.h / 2;
    let nextW = crop.w;
    let nextH = nextW / preset.ratio;

    if (nextH > stageSize.height - 16) {
      nextH = stageSize.height - 16;
      nextW = nextH * preset.ratio;
    }
    if (nextW > stageSize.width - 16) {
      nextW = stageSize.width - 16;
      nextH = nextW / preset.ratio;
    }
    nextW = Math.max(MIN_CROP_PX, nextW);
    nextH = Math.max(MIN_CROP_PX, nextH);

    setCrop({
      x: clamp(cx - nextW / 2, 4, Math.max(4, stageSize.width - nextW - 4)),
      y: clamp(cy - nextH / 2, 4, Math.max(4, stageSize.height - nextH - 4)),
      w: nextW,
      h: nextH,
    });
  };

  const clampPanForZoom = useCallback(
    (nextPan, targetZoom) => {
      if (!baseGeom || stageSize.width <= 0 || stageSize.height <= 0) return nextPan;
      const imgW = baseGeom.baseW * targetZoom;
      const imgH = baseGeom.baseH * targetZoom;
      const limitX = Math.max(stageSize.width * 0.42, imgW * 0.48);
      const limitY = Math.max(stageSize.height * 0.42, imgH * 0.48);
      return {
        x: clamp(nextPan.x, -limitX, limitX),
        y: clamp(nextPan.y, -limitY, limitY),
      };
    },
    [baseGeom, stageSize]
  );

  const handleChangeZoom = useCallback(
    (nextZoomVal) => {
      const clampedZ = clamp(Number(nextZoomVal.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
      setZoom((prevZoom) => {
        if (prevZoom <= 1.02 && clampedZ > 1.08) {
          // Helpful UX: when zooming in, switch default interior drag to panning image
          setDragMode('image');
        }
        return clampedZ;
      });
      setPan((prevPan) => clampPanForZoom(prevPan, clampedZ));
    },
    [clampPanForZoom]
  );

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setAspectId('free');
    setDragMode('box');
    if (baseGeom && stageSize.width > 0 && stageSize.height > 0) {
      const w = clamp(baseGeom.baseW, MIN_CROP_PX, stageSize.width - 12);
      const h = clamp(baseGeom.baseH, MIN_CROP_PX, stageSize.height - 12);
      setCrop({
        x: (stageSize.width - w) / 2,
        y: (stageSize.height - h) / 2,
        w,
        h,
      });
    }
  };

  // Unified pointer interaction state (mouse + iPhone touch)
  const interactionRef = useRef(null);

  const beginInteraction = (e, action) => {
    if (!crop || !imgRect || applyingMode) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic pointer
    }
    interactionRef.current = {
      pointerId: e.pointerId,
      action, // 'pan' | 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w'
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
      startPan: { ...pan },
    };
  };

  const handlePointerMove = (e) => {
    const st = interactionRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.preventDefault();

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const maxW = stageSize.width;
    const maxH = stageSize.height;

    if (st.action === 'pan') {
      setPan(
        clampPanForZoom(
          { x: st.startPan.x + dx, y: st.startPan.y + dy },
          zoom
        )
      );
      return;
    }

    if (st.action === 'move') {
      setCrop({
        x: clamp(st.startCrop.x + dx, 4, Math.max(4, maxW - st.startCrop.w - 4)),
        y: clamp(st.startCrop.y + dy, 4, Math.max(4, maxH - st.startCrop.h - 4)),
        w: st.startCrop.w,
        h: st.startCrop.h,
      });
      return;
    }

    // Resizing via one of the 8 handles
    let { x, y, w, h } = st.startCrop;
    const right = x + w;
    const bottom = y + h;
    const act = st.action;

    if (act.includes('e')) {
      w = clamp(w + dx, MIN_CROP_PX, maxW - x - 4);
    }
    if (act.includes('s')) {
      h = clamp(h + dy, MIN_CROP_PX, maxH - y - 4);
    }
    if (act.includes('w')) {
      const nextX = clamp(x + dx, 4, right - MIN_CROP_PX);
      w = right - nextX;
      x = nextX;
    }
    if (act.includes('n')) {
      const nextY = clamp(y + dy, 4, bottom - MIN_CROP_PX);
      h = bottom - nextY;
      y = nextY;
    }

    // Lock aspect ratio smoothly if user chose 1:1 / 3:4 / 4:3
    if (activeAspectRatio) {
      if (act === 'n' || act === 's') {
        const targetW = clamp(h * activeAspectRatio, MIN_CROP_PX, maxW - 8);
        const cx = st.startCrop.x + st.startCrop.w / 2;
        x = clamp(cx - targetW / 2, 4, maxW - targetW - 4);
        w = targetW;
        h = w / activeAspectRatio;
      } else {
        const targetH = w / activeAspectRatio;
        if (act.includes('n')) {
          const clampedH = clamp(targetH, MIN_CROP_PX, bottom - 4);
          h = clampedH;
          y = bottom - clampedH;
          w = h * activeAspectRatio;
          if (act.includes('w')) x = right - w;
        } else {
          const clampedH = clamp(targetH, MIN_CROP_PX, maxH - y - 4);
          h = clampedH;
          w = h * activeAspectRatio;
          if (act.includes('w')) x = right - w;
        }
      }
    }

    setCrop({
      x: clamp(x, 4, Math.max(4, maxW - MIN_CROP_PX - 4)),
      y: clamp(y, 4, Math.max(4, maxH - MIN_CROP_PX - 4)),
      w: clamp(w, MIN_CROP_PX, maxW - 8),
      h: clamp(h, MIN_CROP_PX, maxH - 8),
    });
  };

  const handlePointerEnd = (e) => {
    const st = interactionRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    interactionRef.current = null;
  };

  // Compute natural-pixel crop rectangle from current stage crop box & zoomed/panned image rect
  const naturalCropRect = useMemo(() => {
    if (!imgMeta || !imgRect || !crop) return null;
    const ix1 = Math.max(crop.x, imgRect.left);
    const iy1 = Math.max(crop.y, imgRect.top);
    const ix2 = Math.min(crop.x + crop.w, imgRect.left + imgRect.w);
    const iy2 = Math.min(crop.y + crop.h, imgRect.top + imgRect.h);

    if (ix2 - ix1 < 2 || iy2 - iy1 < 2) return null;

    const scaleX = imgMeta.naturalWidth / imgRect.w;
    const scaleY = imgMeta.naturalHeight / imgRect.h;

    const sx = Math.max(0, Math.round((ix1 - imgRect.left) * scaleX));
    const sy = Math.max(0, Math.round((iy1 - imgRect.top) * scaleY));
    const sw = Math.max(1, Math.min(imgMeta.naturalWidth - sx, Math.round((ix2 - ix1) * scaleX)));
    const sh = Math.max(1, Math.min(imgMeta.naturalHeight - sy, Math.round((iy2 - iy1) * scaleY)));

    return { sx, sy, sw, sh };
  }, [imgMeta, imgRect, crop]);

  const handleConfirm = async (mode) => {
    if (!imgMeta || !naturalCropRect || applyingMode) return;
    setApplyingMode(mode);
    try {
      const cropped = await cropImageToDataUrl(imgMeta.img, naturalCropRect, {
        autoTrim: mode === 'cropOnly',
        maxSize: 960,
      });
      await onApplyCrop({
        mode, // 'cropOnly' | 'cropAndRemoveBg'
        ...cropped,
      });
    } catch (err) {
      setLoadError(err?.message || '剪裁輸出失敗，請調整裁切範圍後重試');
      setApplyingMode(null);
    }
  };

  const handleStageWheel = (e) => {
    if (!imgMeta || applyingMode) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    handleChangeZoom(zoom + delta);
  };

  return (
    <div
      onClick={applyingMode ? undefined : onCancel}
      className="fixed inset-0 z-[65] bg-[#18181B]/75 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="互動剪裁與放大單品主圖"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[94dvh] flex flex-col animate-editorial-in"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#9A5B32] uppercase">
              INTERACTIVE CROP &amp; ZOOM STUDIO
            </p>
            <h3 className="text-sm sm:text-base font-bold text-[#18181B] truncate">
              📐 剪裁 / 放大單品主圖{itemName ? ` — ${itemName}` : ''}
            </h3>
          </div>
          <button
            type="button"
            disabled={Boolean(applyingMode)}
            onClick={onCancel}
            aria-label="關閉剪裁視窗"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top Tool Strip: Aspect Ratio Presets + Box/Image Drag Mode */}
        <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E2DFD7] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 flex-wrap">
            {ASPECT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectAspect(preset)}
                className={`px-2 py-1 text-[11px] font-medium border transition-colors ${
                  aspectId === preset.id
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-white border border-[#D8D4CB] p-0.5">
            <button
              type="button"
              onClick={() => setDragMode('box')}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                dragMode === 'box'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Crop className="w-3 h-3" />
              <span>移動框</span>
            </button>
            <button
              type="button"
              onClick={() => setDragMode('image')}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                dragMode === 'image'
                  ? 'bg-[#9A5B32] text-white'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              <Move className="w-3 h-3" />
              <span>移圖片</span>
            </button>
          </div>
        </div>

        {/* Interactive Crop & Pan Stage */}
        <div className="p-3 sm:p-4 flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto">
          <div
            ref={stageRef}
            onWheel={handleStageWheel}
            onPointerDown={(e) => beginInteraction(e, 'pan')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className="relative w-full h-[300px] sm:h-[370px] border border-[#18181B]/25 overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing"
            style={{
              backgroundColor: '#27272A',
              backgroundImage:
                'linear-gradient(45deg, #323236 25%, transparent 25%), linear-gradient(-45deg, #323236 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #323236 75%), linear-gradient(-45deg, transparent 75%, #323236 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            }}
          >
            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white bg-[#18181B]/60 z-30">
                <Loader2 className="w-6 h-6 animate-spin text-[#D8B296]" />
                <span className="text-xs">正在載入原圖進行剪裁...</span>
              </div>
            )}

            {loadError && !loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-4 bg-[#18181B]/80 text-white z-30">
                <AlertTriangle className="w-6 h-6 text-amber-400" />
                <p className="text-xs text-red-200 max-w-sm">{loadError}</p>
              </div>
            )}

            {/* Zoomed & Panned Image Layer */}
            {imgMeta && imgRect && (
              <img
                src={imgMeta.previewUrl}
                alt="待剪裁主圖"
                draggable={false}
                className="pointer-events-none select-none absolute max-w-none"
                style={{
                  left: `${imgRect.left}px`,
                  top: `${imgRect.top}px`,
                  width: `${imgRect.w}px`,
                  height: `${imgRect.h}px`,
                }}
              />
            )}

            {/* Interactive Free-Form Resizable Crop Window */}
            {imgMeta && crop && (
              <div
                onPointerDown={(e) =>
                  beginInteraction(e, dragMode === 'image' ? 'pan' : 'move')
                }
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                className={`absolute border-2 border-white z-20 ${
                  dragMode === 'image' ? 'cursor-grab active:cursor-grabbing' : 'cursor-move'
                }`}
                style={{
                  left: `${crop.x}px`,
                  top: `${crop.y}px`,
                  width: `${crop.w}px`,
                  height: `${crop.h}px`,
                  boxShadow: '0 0 0 9999px rgba(24, 24, 27, 0.58)',
                }}
              >
                {/* Rule-of-thirds editorial guide grid */}
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute top-1/3 inset-x-0 border-t border-white/35" />
                  <div className="absolute top-2/3 inset-x-0 border-t border-white/35" />
                  <div className="absolute left-1/3 inset-y-0 border-l border-white/35" />
                  <div className="absolute left-2/3 inset-y-0 border-l border-white/35" />
                </div>

                {/* Top Center Move-Box Handle Pill (lets user drag box even in Pan-Image mode) */}
                <div
                  onPointerDown={(e) => beginInteraction(e, 'move')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  title="拖曳此把手移動裁切框"
                  className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#18181B]/90 border border-white/80 text-white text-[9px] font-mono tracking-wider cursor-move flex items-center gap-1 whitespace-nowrap"
                >
                  <span>✥ 拖曳框</span>
                </div>

                {/* 4 Corner Handles (large touch-friendly hit zones for iPhone Safari) */}
                {[
                  { id: 'nw', pos: '-top-3 -left-3 cursor-nwse-resize', bar: 'border-t-[3px] border-l-[3px] top-2.5 left-2.5' },
                  { id: 'ne', pos: '-top-3 -right-3 cursor-nesw-resize', bar: 'border-t-[3px] border-r-[3px] top-2.5 right-2.5' },
                  { id: 'sw', pos: '-bottom-3 -left-3 cursor-nesw-resize', bar: 'border-b-[3px] border-l-[3px] bottom-2.5 left-2.5' },
                  { id: 'se', pos: '-bottom-3 -right-3 cursor-nwse-resize', bar: 'border-b-[3px] border-r-[3px] bottom-2.5 right-2.5' },
                ].map((h) => (
                  <div
                    key={h.id}
                    aria-label={`調整裁切框 ${h.id}`}
                    onPointerDown={(e) => beginInteraction(e, h.id)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerEnd}
                    onPointerCancel={handlePointerEnd}
                    className={`absolute w-8 h-8 z-30 ${h.pos}`}
                  >
                    <span
                      className={`pointer-events-none absolute w-3.5 h-3.5 border-[#F4EAE2] shadow-sm ${h.bar}`}
                    />
                  </div>
                ))}

                {/* 4 Edge Midpoint Handles */}
                <div
                  onPointerDown={(e) => beginInteraction(e, 'n')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  className="absolute -top-2 left-8 right-8 h-4 cursor-ns-resize z-20"
                />
                <div
                  onPointerDown={(e) => beginInteraction(e, 's')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  className="absolute -bottom-2 left-8 right-8 h-4 cursor-ns-resize z-20 flex items-center justify-center"
                >
                  <span className="pointer-events-none w-7 h-1 bg-white/90 rounded-full shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginInteraction(e, 'w')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  className="absolute -left-2 top-8 bottom-8 w-4 cursor-ew-resize z-20 flex items-center justify-center"
                >
                  <span className="pointer-events-none h-7 w-1 bg-white/90 rounded-full shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginInteraction(e, 'e')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  className="absolute -right-2 top-8 bottom-8 w-4 cursor-ew-resize z-20 flex items-center justify-center"
                >
                  <span className="pointer-events-none h-7 w-1 bg-white/90 rounded-full shadow" />
                </div>
              </div>
            )}

            {/* Crop Pixel Readout Badge */}
            {naturalCropRect && (
              <div className="pointer-events-none absolute bottom-2 left-2 z-30 px-2 py-0.5 bg-[#18181B]/80 text-white font-mono text-[10px] border border-white/15">
                選取：{naturalCropRect.sw} × {naturalCropRect.sh} px · {zoom.toFixed(2)}x
              </div>
            )}
          </div>

          {/* Zoom Slider & Quick Reset Row */}
          <div className="bg-white border border-[#E2DFD7] px-3.5 py-2.5 flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-semibold text-[#18181B] whitespace-nowrap">
              縮放 Zoom
            </span>
            <button
              type="button"
              onClick={() => handleChangeZoom(zoom - 0.2)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="縮小"
              className="w-7 h-7 flex items-center justify-center border border-[#D8D4CB] hover:border-[#18181B] disabled:opacity-35 bg-[#FAF9F6]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              aria-label="縮放倍率"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => handleChangeZoom(Number(e.target.value))}
              className="editorial-range flex-1 min-w-[120px]"
            />
            <button
              type="button"
              onClick={() => handleChangeZoom(zoom + 0.2)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="放大"
              className="w-7 h-7 flex items-center justify-center border border-[#D8D4CB] hover:border-[#18181B] disabled:opacity-35 bg-[#FAF9F6]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-xs font-semibold text-[#9A5B32] w-11 text-right">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF9F6] hover:bg-[#18181B] hover:text-white border border-[#D8D4CB] text-[11px] font-medium transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>重設</span>
            </button>
          </div>

          <p className="text-[11px] text-[#71717A] leading-relaxed">
            操作提示：拖拉四個角落或邊線可自由框選單件衣物；拉動縮放拉桿並在框外（或切換「移圖片」）拖曳可放大對焦。套用後會自動裁走多餘透明／白邊並同步雲端。
          </p>
        </div>

        {/* Footer Action Buttons: 套用剪裁 & 套用剪裁並重新去背 */}
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-[#E2DFD7] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={Boolean(applyingMode)}
            onClick={onCancel}
            className="px-3.5 py-2 bg-white border border-[#D8D4CB] hover:border-[#18181B] disabled:opacity-40 text-xs font-medium text-[#52525B]"
          >
            取消
          </button>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={!naturalCropRect || Boolean(applyingMode)}
              onClick={() => handleConfirm('cropOnly')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-45 text-[#18181B] border border-[#18181B] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {applyingMode === 'cropOnly' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A5B32]" />
              ) : (
                <Check className="w-3.5 h-3.5 text-[#9A5B32]" />
              )}
              <span>套用剪裁</span>
            </button>

            <button
              type="button"
              disabled={!naturalCropRect || Boolean(applyingMode)}
              onClick={() => handleConfirm('cropAndRemoveBg')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-45 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {applyingMode === 'cropAndRemoveBg' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D8B296]" />
              ) : null}
              <span>✂️ 套用剪裁並去背</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
