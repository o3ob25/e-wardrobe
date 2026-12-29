import { getLocalDateStr } from './plannedLooks';
import { findItemByCodeOrId, normalizeItemCode } from './itemMeta';

/**
 * Pure utilities for「穿搭歷史」(wearHistory) stored inside `wardrobe_sync.payload.wearHistory`.
 * - Permanently retained (no auto-expiry).
 * - Strictly NO rating / scoring field.
 * - Stores ONLY normalized `itemCodes` (never base64 or image URLs); thumbnails are resolved live from wardrobe `items`.
 * - All calendar dates use local time (`YYYY-MM-DD`), never UTC `toISOString().slice(0, 10)`.
 */

export function getLocalTodayDateStr() {
  return getLocalDateStr(0);
}

function parseYmdUtcMs(ymd) {
  const s = String(ymd || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return Date.UTC(year, month - 1, day);
}

export function normalizeWornDate(val, fallback = getLocalTodayDateStr()) {
  const s = String(val || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) && parseYmdUtcMs(s) !== null) {
    return s;
  }
  return fallback;
}

function normalizeOptionalNumber(val, { min = -40, max = 100 } = {}) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  if (num < min || num > max) return null;
  return Math.round(num * 10) / 10;
}

function normalizeItemCodesList(rawCodes) {
  if (!Array.isArray(rawCodes)) return [];
  const seen = new Set();
  const out = [];
  for (const c of rawCodes) {
    if (!c) continue;
    const rawStr = typeof c === 'string' ? c : c?.item_code || c?.itemId || '';
    const code = normalizeItemCode(rawStr) || String(rawStr || '').trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  return out;
}

export function normalizePeopleTags(raw) {
  let candidates = [];
  if (Array.isArray(raw)) {
    candidates = raw;
  } else if (typeof raw === 'string') {
    candidates = raw.split(/[,，;；]+/);
  } else {
    return [];
  }
  const seen = new Set();
  const out = [];
  for (const item of candidates) {
    if (item === null || item === undefined) continue;
    const cleaned = String(item)
      .trim()
      .replace(/^[#＃]+/, '')
      .trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

export function normalizeWearHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const wornDate = normalizeWornDate(raw.wornDate || raw.date, getLocalTodayDateStr());
  const itemCodes = normalizeItemCodesList(raw.itemCodes || raw.item_codes || []);
  const tempC = normalizeOptionalNumber(raw.tempC, { min: -40, max: 60 });
  const humidity = normalizeOptionalNumber(raw.humidity, { min: 0, max: 100 });
  const weatherText = String(raw.weatherText || '').trim();
  const note = String(raw.note || '').trim();
  const location = String(raw.location || '').trim();
  const people = normalizePeopleTags(raw.people);
  const linkedPlannedId =
    typeof raw.linkedPlannedId === 'string' ? raw.linkedPlannedId.trim() : '';

  let createdAt = '';
  if (typeof raw.createdAt === 'string' && raw.createdAt.trim()) {
    createdAt = raw.createdAt.trim();
  } else if (typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)) {
    createdAt = new Date(raw.createdAt).toISOString();
  } else {
    createdAt = new Date().toISOString();
  }

  const normalized = {
    id: String(
      raw.id || `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    ),
    wornDate,
    itemCodes,
    tempC,
    humidity,
    weatherText,
    note,
    location,
    people,
    createdAt,
  };
  if (linkedPlannedId) {
    normalized.linkedPlannedId = linkedPlannedId;
  }
  return normalized;
}

export function normalizeWearHistoryList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seenIds = new Set();
  const out = [];
  for (const item of rawList) {
    const norm = normalizeWearHistoryEntry(item);
    if (!norm || seenIds.has(norm.id)) continue;
    seenIds.add(norm.id);
    out.push(norm);
  }
  return out;
}

export function createWearHistoryEntry({
  wornDate,
  itemCodes = [],
  tempC = null,
  humidity = null,
  weatherText = '',
  note = '',
  location = '',
  people = [],
  linkedPlannedId = '',
} = {}) {
  return normalizeWearHistoryEntry({
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    wornDate: normalizeWornDate(wornDate, getLocalTodayDateStr()),
    itemCodes,
    tempC,
    humidity,
    weatherText,
    note,
    location,
    people,
    linkedPlannedId,
    createdAt: new Date().toISOString(),
  });
}

export function sortWearHistory(list = []) {
  const safe = normalizeWearHistoryList(list);
  return [...safe].sort((a, b) => {
    if (a.wornDate !== b.wornDate) {
      return a.wornDate < b.wornDate ? 1 : -1;
    }
    if (a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? 1 : -1;
    }
    return 0;
  });
}

/**
 * Whole calendar day diff: today - wornDate.
 * 0 = today, 1 = yesterday, > 1 = N days ago, < 0 = future date.
 */
export function getDaysAgoFromDate(wornDate, todayStr = getLocalTodayDateStr()) {
  const wornMs = parseYmdUtcMs(wornDate);
  const todayMs = parseYmdUtcMs(todayStr);
  if (wornMs === null || todayMs === null) return null;
  return Math.round((todayMs - wornMs) / 86400000);
}

export function formatHistoryDateGroupHeader(wornDate, todayStr = getLocalTodayDateStr()) {
  const m = String(wornDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    return { label: wornDate || '未知日期', subLabel: '', diffDays: null, isFuture: false };
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const todayYear = Number(String(todayStr || '').slice(0, 4)) || new Date().getFullYear();
  const yearPrefix = year !== todayYear ? `${year}年` : '';
  const mdText = `${yearPrefix}${month}月${day}日`;
  const diffDays = getDaysAgoFromDate(wornDate, todayStr);

  if (diffDays === 0) {
    return { label: '今日', subLabel: `${month}月${day}日`, diffDays, isFuture: false };
  }
  if (diffDays === 1) {
    return { label: '尋日', subLabel: `${month}月${day}日`, diffDays, isFuture: false };
  }
  if (typeof diffDays === 'number' && diffDays > 1) {
    return { label: `${mdText}（${diffDays} 日前）`, subLabel: wornDate, diffDays, isFuture: false };
  }
  const daysAhead = typeof diffDays === 'number' ? Math.abs(diffDays) : 0;
  return {
    label: daysAhead > 0 ? `${mdText}（${daysAhead} 日後 · 預訂）` : `${mdText}（預訂）`,
    subLabel: wornDate,
    diffDays,
    isFuture: true,
  };
}

export function groupWearHistoryByDate(list = [], todayStr = getLocalTodayDateStr()) {
  const sorted = sortWearHistory(list);
  const groups = [];
  for (const entry of sorted) {
    let lastGroup = groups[groups.length - 1];
    if (!lastGroup || lastGroup.wornDate !== entry.wornDate) {
      const header = formatHistoryDateGroupHeader(entry.wornDate, todayStr);
      lastGroup = {
        wornDate: entry.wornDate,
        headerLabel: header.label,
        subLabel: header.subLabel,
        diffDays: header.diffDays,
        isFuture: Boolean(header.isFuture),
        entries: [],
      };
      groups.push(lastGroup);
    }
    lastGroup.entries.push(entry);
  }
  return groups;
}

/**
 * Computes each normalized `item_code`'s most recent wornDate (ignoring future dates).
 */
export function buildLastWornMap(wearHistory = [], todayStr = getLocalTodayDateStr()) {
  const map = {};
  const list = Array.isArray(wearHistory) ? wearHistory : [];

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const wornDate = String(entry.wornDate || '').trim();
    const diffDays = getDaysAgoFromDate(wornDate, todayStr);
    if (diffDays === null || diffDays < 0) continue;

    const codes = Array.isArray(entry.itemCodes) ? entry.itemCodes : [];
    for (const rawCode of codes) {
      const code = normalizeItemCode(rawCode) || String(rawCode || '').trim().toUpperCase();
      if (!code) continue;
      const existing = map[code];
      if (!existing || wornDate > existing.wornDate) {
        const cardLabel =
          diffDays === 0
            ? '今日着過'
            : diffDays === 1
            ? '尋日着過'
            : `上次着過：${diffDays} 日前`;
        const detailLabel =
          diffDays === 0
            ? `${wornDate}（今日着過）`
            : diffDays === 1
            ? `${wornDate}（尋日着過）`
            : `${wornDate}（${diffDays} 日前）`;
        map[code] = {
          wornDate,
          diffDays,
          cardLabel,
          detailLabel,
        };
      }
    }
  }

  return map;
}

/**
 * Returns a non-blocking warning string if resolved garments are missing core slots
 * (`上衣`, `下身`, `鞋履`) or have fewer than 3 pieces. Returns '' when complete.
 */
export function getWearHistoryIncompleteWarning(garments = []) {
  const list = Array.isArray(garments) ? garments.filter(Boolean) : [];
  if (list.length === 0) return '';

  const hasTop = list.some((g) => g.category === '上衣');
  const hasBottom = list.some((g) => g.category === '下身');
  const hasShoes = list.some((g) => g.category === '鞋履');

  const missing = [];
  if (!hasTop) missing.push('上衣');
  if (!hasBottom) missing.push('下身');
  if (!hasShoes) missing.push('鞋履');

  if (missing.length > 0 && list.length < 3) {
    return `目前未齊上衣／下身／鞋（缺少：${missing.join('、')}，共 ${list.length} 件），確認照樣記入歷史？`;
  }
  if (missing.length > 0) {
    return `目前未齊上衣／下身／鞋（缺少：${missing.join('、')}），確認照樣記入歷史？`;
  }
  if (list.length < 3) {
    return `目前單品少於 3 件（共 ${list.length} 件），確認照樣記入歷史？`;
  }
  return '';
}

export function formatWearHistoryWeatherSummary(entry) {
  if (!entry || typeof entry !== 'object') return '';
  const metrics = [];
  if (entry.tempC !== null && entry.tempC !== undefined && Number.isFinite(Number(entry.tempC))) {
    metrics.push(`${entry.tempC}°C`);
  }
  if (
    entry.humidity !== null &&
    entry.humidity !== undefined &&
    Number.isFinite(Number(entry.humidity))
  ) {
    metrics.push(`${entry.humidity}%`);
  }
  const parts = [];
  if (metrics.length > 0) parts.push(metrics.join(' / '));
  if (entry.weatherText && String(entry.weatherText).trim()) {
    parts.push(String(entry.weatherText).trim());
  }
  return parts.join(' · ');
}

export function collectKnownPeopleFromHistory(wearHistory = []) {
  const sorted = sortWearHistory(wearHistory);
  const stats = new Map();
  let order = 0;
  for (const entry of sorted) {
    const tags = normalizePeopleTags(entry?.people);
    for (const tag of tags) {
      const key = tag.toLowerCase();
      const existing = stats.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        stats.set(key, { label: tag, count: 1, firstSeenOrder: order++ });
      }
    }
  }
  return Array.from(stats.values())
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.firstSeenOrder - b.firstSeenOrder;
    })
    .map((x) => x.label);
}

export function formatWearHistoryPlainText(entry, items = []) {
  if (!entry || typeof entry !== 'object') return '';
  const weatherSummary = formatWearHistoryWeatherSummary(entry);
  const headerParts = [`穿搭歷史｜${entry.wornDate || ''}`];
  if (weatherSummary) headerParts.push(weatherSummary);

  const lines = [headerParts.join(' · ')];
  const loc = String(entry.location || '').trim();
  if (loc) {
    lines.push(`地點：${loc}`);
  }
  const people = normalizePeopleTags(entry.people);
  if (people.length > 0) {
    lines.push(`人物：${people.map((p) => `#${p}`).join(' ')}`);
  }
  const codes = Array.isArray(entry.itemCodes) ? entry.itemCodes : [];
  for (const code of codes) {
    const g = findItemByCodeOrId(items, code);
    if (g) {
      const brandPrefix = g.brand?.trim() ? `${g.brand.trim()} ` : '';
      lines.push(`• ${code}｜${brandPrefix}${g.name || '未命名單品'}`);
    } else {
      lines.push(`• ${code}｜（已從衣櫃移除）`);
    }
  }
  if (entry.note && String(entry.note).trim()) {
    lines.push(`備註：${String(entry.note).trim()}`);
  }
  return lines.join('\n');
}
