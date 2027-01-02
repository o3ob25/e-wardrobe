/**
 * Canvas outfit plain-text copy, shareable URL generation/parsing,
 * and safe AI Catalog exports (Markdown & JSON with ZERO secrets/API keys).
 */

import { normalizeItemCode, isNoBeltRequired } from './itemMeta.js';
import { getPackingStatusMeta } from './travelCloset.js';

export function canvasModeToUrlParam(canvasMode = 'flatlay') {
  if (canvasMode === 'proportion') return 'proportion';
  if (canvasMode === 'editorialOffset') return '29cm';
  return 'ig';
}

export function urlParamToCanvasMode(param = '') {
  const lower = String(param || '').trim().toLowerCase();
  if (lower === 'proportion' || lower === '175' || lower === '175cm') return 'proportion';
  if (lower === '29cm' || lower === 'editorial' || lower === 'editorialoffset') {
    return 'editorialOffset';
  }
  if (lower === 'ig' || lower === 'flatlay') return 'flatlay';
  return null;
}

export const VALID_STUDIO_VIEWS = ['catalog', 'trips', 'lookbook', 'settings'];

/**
 * Parses URL search parameters for `?view=catalog|trips|lookbook|settings`, optional `&tab=daily|planned|history|travel-ootd`, `?canvas=OUT-001,TOP-002&mode=ig`.
 * Legacy `?view=lookbook&tab=travel` automatically redirects to Travel Closet's Travel OOTD tab.
 */
export function parseStudioUrlParams(searchString = '') {
  const params = new URLSearchParams(searchString || '');
  const rawView = (params.get('view') || '').trim().toLowerCase();
  const rawTab = (params.get('tab') || '').trim().toLowerCase();

  let view = VALID_STUDIO_VIEWS.includes(rawView) ? rawView : null;
  let tab = rawTab || null;

  if (view === 'lookbook' && (tab === 'travel' || tab === 'trip' || tab === 'ootd')) {
    view = 'trips';
    tab = 'travel-ootd';
  } else if (view === 'trips' && (tab === 'travel' || tab === 'travel-ootd')) {
    tab = 'travel-ootd';
  }

  const rawCanvas = (params.get('canvas') || '').trim();
  const canvasCodes = rawCanvas
    ? Array.from(
        new Set(
          rawCanvas
            .split(/[,，\s]+/)
            .map((t) => normalizeItemCode(t) || t.trim().toUpperCase())
            .filter(Boolean)
        )
      )
    : [];

  const canvasMode = urlParamToCanvasMode(params.get('mode') || '');
  return { view, tab, canvasCodes, canvasMode };
}

/**
 * Builds a shareable URL referencing fixed `item_code` tokens and canvas mode.
 */
export function buildCanvasShareUrl({
  garments = [],
  canvasMode = 'flatlay',
  baseUrl = '',
} = {}) {
  const originAndPath =
    baseUrl ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://e-wardrobe.local/');

  const codes = [];
  for (const g of garments || []) {
    const token = normalizeItemCode(g?.item_code) || g?.id;
    if (token && !codes.includes(token)) codes.push(token);
  }

  const params = new URLSearchParams();
  if (codes.length > 0) {
    params.set('canvas', codes.join(','));
  }
  params.set('mode', canvasModeToUrlParam(canvasMode));
  return `${originAndPath}?${params.toString()}`;
}

/**
 * Formats a concise, readable outfit summary for clipboard sharing.
 */
export function formatOutfitPlainText({
  garments = [],
  dateLabel = '',
  occasion = '',
  weather = null,
  tripName = '',
  canvasMode = 'flatlay',
} = {}) {
  const headerBits = [];
  if (dateLabel) headerBits.push(dateLabel);
  if (tripName) headerBits.push(`🧳 ${tripName}`);
  if (occasion) headerBits.push(occasion);
  if (weather?.temp !== undefined) {
    headerBits.push(`${weather.cityName || '屯門'} ${weather.temp}°C / ${weather.humidity ?? '--'}%`);
  }

  const lines = [
    `E-WARDROBE 穿搭清單${headerBits.length ? `｜${headerBits.join(' · ')}` : ''}`,
    '---',
  ];

  (garments || []).forEach((g) => {
    const code = g?.item_code || g?.id || '—';
    const brand = g?.brand?.trim() ? `${g.brand.trim()} ` : '';
    const sub = g?.sub_category ? `／${g.sub_category}` : '';
    lines.push(`• ${code}｜${brand}${g?.name || '未命名單品'}（${g?.category || ''}${sub}｜${g?.color || '未指定'}）`);
  });

  if (garments.length > 0) {
    lines.push('---');
    lines.push(`分享連結：${buildCanvasShareUrl({ garments, canvasMode })}`);
  }
  return lines.join('\n');
}

function escapeMdCell(val) {
  return String(val ?? '')
    .replace(/\|/g, '／')
    .replace(/\r?\n/g, ' ')
    .trim();
}

/**
 * Builds a clean plain-text Markdown table of wardrobe items for external AI (e.g. Muse).
 * Strictly contains NO API keys, passwords, or secrets.
 */
export function buildCatalogMarkdown(
  items = [],
  { tripName = '', tripItemMap = null, usageMap = null } = {}
) {
  const header = [
    `# E-WARDROBE 衣櫃清單總覽（共 ${items.length} 件）`,
    tripName ? `> 參考旅行衣櫃：${tripName}` : '',
    '',
    '| item_code | 品牌 | 名稱 | 主／細分類 | 顏色 | 物料 | 厚薄 | 版型 | 適溫 | 標籤 | 旅行／預留狀態 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
  ].filter((line) => line !== '');

  const rows = (items || []).map((item) => {
    const code = normalizeItemCode(item?.item_code) || item?.item_code || '';
    const statusParts = [];
    if (tripItemMap && tripItemMap[code]) {
      const pMeta = getPackingStatusMeta(tripItemMap[code].packing_status);
      statusParts.push(pMeta.label);
    }
    if (usageMap && usageMap[code]) {
      const u = usageMap[code];
      statusParts.push(u.wearCount > 0 ? `行程×${u.wearCount}次` : '未安排穿著');
    }
    if (isNoBeltRequired(item)) {
      statusParts.push('無須皮帶');
    }
    if (item?.reserved_note || item?.reserved_date) {
      statusParts.push(
        `預留:${[item.reserved_date, item.reserved_note].filter(Boolean).join(' ')}`
      );
    }

    const catText = `${item?.category || ''}${item?.sub_category ? `／${item.sub_category}` : ''}`;
    const tagsText = Array.isArray(item?.tags) ? item.tags.join(', ') : '';

    return `| ${escapeMdCell(code)} | ${escapeMdCell(item?.brand)} | ${escapeMdCell(
      item?.name
    )} | ${escapeMdCell(catText)} | ${escapeMdCell(item?.color)} | ${escapeMdCell(
      item?.material
    )} | ${escapeMdCell(item?.thickness)} | ${escapeMdCell(item?.fit)} | ${escapeMdCell(
      item?.tempRange
    )} | ${escapeMdCell(tagsText)} | ${escapeMdCell(statusParts.join(' · ') || '—')} |`;
  });

  return [...header, ...rows].join('\n');
}

/**
 * Builds a sanitized JSON snapshot suitable for external AI parsing.
 * Strictly strips all API keys, passwords, auth tokens, and base64 image payloads.
 */
export function buildCatalogSafeJson(
  items = [],
  { trip = null, tripItems = [], usageMap = null } = {}
) {
  const tripItemMap = {};
  for (const ti of tripItems || []) {
    tripItemMap[normalizeItemCode(ti.item_code)] = ti.packing_status;
  }

  const safeItems = (items || []).map((item) => {
    const code = normalizeItemCode(item?.item_code) || item?.item_code || '';
    const record = {
      item_code: code,
      brand: item?.brand || '',
      name: item?.name || '',
      category: item?.category || '',
      sub_category: item?.sub_category || '',
      color: item?.color || '',
      material: item?.material || '',
      thickness: item?.thickness || '',
      fit: item?.fit || '',
      tempRange: item?.tempRange || '',
      tags: Array.isArray(item?.tags) ? item.tags : [],
      reserved_note: item?.reserved_note || '',
      reserved_date: item?.reserved_date || '',
    };
    if (isNoBeltRequired(item)) {
      record.noBeltRequired = true;
    }
    if (trip && tripItemMap[code]) {
      record.trip_packing_status = tripItemMap[code];
    }
    if (usageMap && usageMap[code]) {
      record.trip_wear_count = usageMap[code].wearCount;
    }
    return record;
  });

  return JSON.stringify(
    {
      app: 'E-WARDROBE',
      exportedAt: new Date().toISOString(),
      totalItems: safeItems.length,
      ...(trip
        ? {
            activeTrip: {
              name: trip.name,
              startDate: trip.startDate || '',
              endDate: trip.endDate || '',
              location: trip.location || '',
              expectedTemp: trip.expectedTemp || '',
            },
          }
        : {}),
      items: safeItems,
    },
    null,
    2
  );
}
