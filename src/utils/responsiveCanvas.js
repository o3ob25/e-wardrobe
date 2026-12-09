/**
 * Responsive Canvas Scaling Helpers (繁體中文・香港書面語)
 * - 手機版（viewportWidth < 768px）：依實測容器比例等比例縮放並保留安全邊距，完整維持原有手機版行為。
 * - 筆電／中等桌面版（768px <= viewportWidth < 1536px，如 13–14 吋 MacBook Air）：
 *   依 ResizeObserver 實測畫布可用闊度與高度，結合固定長寬比動態縮放整個舞台（Stage）與百分比單品尺寸，確保一屏完整顯示不裁邊。
 * - 大螢幕桌面版（viewportWidth >= 1536px / 27 吋顯示器）：100% 維持原有基準尺寸與佈局，零縮放改動。
 */

export const MOBILE_BREAKPOINT_PX = 768;
export const LARGE_DESKTOP_BREAKPOINT_PX = 1536;
export const DESKTOP_CANVAS_REF_WIDTH = 640;
export const DESKTOP_CANVAS_REF_HEIGHT = 560;
export const LARGE_DESKTOP_CANVAS_REF_WIDTH = 780;
export const LARGE_DESKTOP_CANVAS_REF_HEIGHT = 720;

export function computeCanvasResponsiveMetrics({
  viewportWidth = 1280,
  canvasWidth = DESKTOP_CANVAS_REF_WIDTH,
  canvasHeight = DESKTOP_CANVAS_REF_HEIGHT,
  canvasMode = 'flatlay',
  itemCount = 0,
} = {}) {
  const isMobile = typeof viewportWidth === 'number' && viewportWidth < MOBILE_BREAKPOINT_PX;
  const isLargeDesktop =
    typeof viewportWidth === 'number' && viewportWidth >= LARGE_DESKTOP_BREAKPOINT_PX;

  // Large Desktop (>= 1536px / 27" monitor): strictly preserve 100% original dimensions & coordinates
  if (isLargeDesktop) {
    return {
      isMobile: false,
      isCompactDesktop: false,
      scaleRatio: 1,
      coordScaleX: 1,
      coordScaleY: 1,
      coordCenterX: 50,
      coordCenterY: 50,
      maxItemHeightPx: null,
      stageWidth: null,
      stageHeight: null,
      proportionStagePx: null,
    };
  }

  // Laptop / Compact Desktop (768px <= viewportWidth < 1536px, e.g. 13–14" MacBook Air)
  if (!isMobile) {
    const safeWidth = canvasWidth > 0 ? canvasWidth : Math.max(360, Math.round(viewportWidth * 0.42));
    const safeHeight = canvasHeight > 0 ? canvasHeight : 520;
    const availW = Math.max(260, safeWidth - 16);
    const availH = Math.max(240, safeHeight - 36);

    const proportionStagePx = Math.floor(Math.min(availW, availH));
    const rawRatio = Math.min(
      availW / LARGE_DESKTOP_CANVAS_REF_WIDTH,
      availH / LARGE_DESKTOP_CANVAS_REF_HEIGHT
    );
    const scaleRatio = Number(Math.max(0.45, Math.min(1, rawRatio)).toFixed(4));
    const stageWidth = Math.round(LARGE_DESKTOP_CANVAS_REF_WIDTH * scaleRatio);
    const stageHeight = Math.round(LARGE_DESKTOP_CANVAS_REF_HEIGHT * scaleRatio);

    const flatlayFraction = itemCount >= 7 ? 0.34 : 0.41;
    const maxHeightFraction = canvasMode === 'flatlay' ? flatlayFraction : 0.48;
    const maxItemHeightPx = Math.max(105, Math.round(stageHeight * maxHeightFraction));

    return {
      isMobile: false,
      isCompactDesktop: true,
      scaleRatio,
      coordScaleX: 1,
      coordScaleY: 1,
      coordCenterX: 50,
      coordCenterY: 50,
      maxItemHeightPx,
      stageWidth,
      stageHeight,
      proportionStagePx,
    };
  }

  const safeWidth = canvasWidth > 0 ? canvasWidth : Math.max(280, viewportWidth - 24);
  const safeHeight = canvasHeight > 0 ? canvasHeight : 440;

  const widthRatio = safeWidth / DESKTOP_CANVAS_REF_WIDTH;
  const heightRatio = safeHeight / DESKTOP_CANVAS_REF_HEIGHT;
  const rawRatio = Math.min(widthRatio, heightRatio * 0.92);

  // Proportional mobile scaling ratio (e.g., ~0.55–0.64 on iPhone SE/15/Pro Max)
  const scaleRatio = Number(Math.max(0.42, Math.min(0.82, rawRatio)).toFixed(3));

  // Safe-inset relative coordinate projection so edge items (hat, bag, trousers, shoes, audio) stay well inside canvas margins
  const coordScaleX = canvasMode === 'editorialOffset' ? 0.9 : 0.94;
  const coordScaleY = canvasMode === 'editorialOffset' ? 0.86 : 0.88;
  const coordCenterX = 50;
  const coordCenterY = 51;

  // Responsive max height per garment on mobile so tall trousers/coats never clip vertically
  const flatlayFraction = itemCount >= 7 ? 0.3 : 0.38;
  const maxHeightFraction = canvasMode === 'flatlay' ? flatlayFraction : 0.46;
  const maxItemHeightPx = Math.max(88, Math.round(safeHeight * maxHeightFraction));

  return {
    isMobile: true,
    isCompactDesktop: false,
    scaleRatio,
    coordScaleX,
    coordScaleY,
    coordCenterX,
    coordCenterY,
    maxItemHeightPx,
    stageWidth: null,
    stageHeight: null,
    proportionStagePx: null,
  };
}

export function projectCanvasPoint(x, y, metrics) {
  if (!metrics?.isMobile) {
    return { x, y };
  }
  const px = metrics.coordCenterX + (x - 50) * metrics.coordScaleX;
  const py = metrics.coordCenterY + (y - 50) * metrics.coordScaleY;
  return {
    x: Number(Math.max(8, Math.min(92, px)).toFixed(2)),
    y: Number(Math.max(10, Math.min(90, py)).toFixed(2)),
  };
}

export function computeRenderedGarmentStyle({
  stdWidth,
  scale = 1,
  x = 50,
  y = 50,
  rotation = 0,
  zIndex = 1,
  metrics,
}) {
  const safeScale = scale || 1;

  // Laptop / Compact Desktop (768px–1535px): 100% percentage-based width & coordinates inside fitted 13:12 stage
  if (metrics?.isCompactDesktop) {
    const widthPct = Number(
      (((stdWidth * safeScale) / LARGE_DESKTOP_CANVAS_REF_WIDTH) * 100).toFixed(3)
    );
    return {
      left: `${x}%`,
      top: `${y}%`,
      width: `${widthPct}%`,
      zIndex: zIndex || 1,
      transform: `translate(-50%, -50%) rotate(${rotation || 0}deg)`,
    };
  }

  // Large Desktop (>= 1536px): 100% identical to original rendering
  if (!metrics?.isMobile) {
    return {
      left: `${x}%`,
      top: `${y}%`,
      width: `${Math.round(stdWidth * safeScale)}px`,
      zIndex: zIndex || 1,
      transform: `translate(-50%, -50%) rotate(${rotation || 0}deg)`,
    };
  }

  const projected = projectCanvasPoint(x, y, metrics);
  const scaledWidth = Math.max(36, Math.round(stdWidth * safeScale * metrics.scaleRatio));

  return {
    left: `${projected.x}%`,
    top: `${projected.y}%`,
    width: `${scaledWidth}px`,
    zIndex: zIndex || 1,
    transform: `translate(-50%, -50%) rotate(${rotation || 0}deg)`,
  };
}

export function computeMobileImageMaxHeight(scale = 1, metrics) {
  if ((!metrics?.isMobile && !metrics?.isCompactDesktop) || !metrics.maxItemHeightPx) {
    return undefined;
  }
  const safeScale = scale || 1;
  // At default scale (~0.74–1.08), cap tall cutouts cleanly; when user zooms in (>1.1), allow proportional enlargement
  const multiplier = safeScale > 1.1 ? safeScale : Math.max(0.85, Math.min(1.08, safeScale));
  return `${Math.round(metrics.maxItemHeightPx * multiplier)}px`;
}

export function computeProportionCompactMaxHeightPx(
  category,
  isShortsSlot = false,
  scale = 1,
  metrics
) {
  if (!metrics?.isCompactDesktop || !metrics?.proportionStagePx || isShortsSlot) {
    return undefined;
  }
  const safeScale = scale || 1;
  const ratioByCategory =
    category === '下身'
      ? 0.5
      : category === '上衣' || category === '外套'
      ? 0.42
      : 0.25;
  return `${Math.round(metrics.proportionStagePx * ratioByCategory * safeScale)}px`;
}
