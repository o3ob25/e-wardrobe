/**
 * Mobile Responsive Canvas Scaling Helpers (繁體中文・香港書面語)
 * - 電腦版（viewportWidth >= 768px）：100% 維持原有基準尺寸、座標與顯示效果，零縮放改動。
 * - 手機版（viewportWidth < 768px，含 iPhone Safari 及加至主畫面 Standalone Web App）：
 *   依 ResizeObserver 實測畫布闊度／高度與桌面基準畫布（640×560）之比例，
 *   等比例縮放「IG 平鋪」與「29CM 雜誌拼貼」內各單品尺寸與相對座標，保留適當邊距防止重疊與裁邊。
 */

export const MOBILE_BREAKPOINT_PX = 768;
export const DESKTOP_CANVAS_REF_WIDTH = 640;
export const DESKTOP_CANVAS_REF_HEIGHT = 560;

export function computeCanvasResponsiveMetrics({
  viewportWidth = 1280,
  canvasWidth = DESKTOP_CANVAS_REF_WIDTH,
  canvasHeight = DESKTOP_CANVAS_REF_HEIGHT,
  canvasMode = 'flatlay',
  itemCount = 0,
} = {}) {
  const isMobile = typeof viewportWidth === 'number' && viewportWidth < MOBILE_BREAKPOINT_PX;

  // Desktop (>= 768px): strictly preserve 100% original dimensions & coordinates
  if (!isMobile) {
    return {
      isMobile: false,
      scaleRatio: 1,
      coordScaleX: 1,
      coordScaleY: 1,
      coordCenterX: 50,
      coordCenterY: 50,
      maxItemHeightPx: null,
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
    scaleRatio,
    coordScaleX,
    coordScaleY,
    coordCenterX,
    coordCenterY,
    maxItemHeightPx,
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

  // Desktop (>= 768px): 100% identical to original rendering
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
  if (!metrics?.isMobile || !metrics.maxItemHeightPx) {
    return undefined;
  }
  const safeScale = scale || 1;
  // At default scale (~0.74–1.08), cap tall cutouts cleanly; when user pinches to zoom in (>1.1), allow proportional enlargement
  const multiplier = safeScale > 1.1 ? safeScale : Math.max(0.85, Math.min(1.08, safeScale));
  return `${Math.round(metrics.maxItemHeightPx * multiplier)}px`;
}
