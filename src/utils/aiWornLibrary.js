import { normalizeItemCode, findItemByCodeOrId } from './itemMeta';

export const AI_WORN_OCCASION_OPTIONS = ['返工', '見客', '出街', '旅行', '聚會'];

export const AI_WORN_RATING_OPTIONS = [
  {
    id: 'favorite',
    label: '推薦再着',
    shortLabel: '推薦再着',
    badgeClass: 'bg-[#F4EAE2] border-[#9A5B32]/45 text-[#7C4421]',
    activeBtnClass: 'bg-[#9A5B32] text-white border-[#9A5B32]',
  },
  {
    id: 'normal',
    label: '普通',
    shortLabel: '普通',
    badgeClass: 'bg-[#F6F5F2] border-[#D8D4CB] text-[#52525B]',
    activeBtnClass: 'bg-[#18181B] text-white border-[#18181B]',
  },
  {
    id: 'avoid',
    label: '唔太啱',
    shortLabel: '唔太啱',
    badgeClass: 'bg-red-50 border-red-200 text-red-700',
    activeBtnClass: 'bg-red-600 text-white border-red-600',
  },
];

const RATING_MAP = Object.fromEntries(AI_WORN_RATING_OPTIONS.map((r) => [r.id, r]));

export function getAiWornRatingMeta(rating) {
  return RATING_MAP[rating] || RATING_MAP.normal;
}

export function getTodayDateStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function normalizeDateStr(val) {
  const s = String(val || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return getTodayDateStr();
}

function normalizeCodesList(rawCodes) {
  if (!Array.isArray(rawCodes)) return [];
  const seen = new Set();
  const out = [];
  for (const c of rawCodes) {
    const code = normalizeItemCode(c) || String(c || '').trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  return out;
}

export function normalizeAiWornEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rating = RATING_MAP[raw.rating] ? raw.rating : 'favorite';
  const wornDate = normalizeDateStr(raw.wornDate || raw.lastWornDate);
  const rawDates = Array.isArray(raw.wornDates) ? raw.wornDates : [];
  const dateSet = new Set(
    rawDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '').trim()))
  );
  dateSet.add(wornDate);
  if (raw.lastWornDate && /^\d{4}-\d{2}-\d{2}$/.test(String(raw.lastWornDate).trim())) {
    dateSet.add(String(raw.lastWornDate).trim());
  }
  const wornDates = Array.from(dateSet).sort();
  const lastWornDate = wornDates[wornDates.length - 1] || wornDate;
  const parsedCount = Number(raw.wearCount);
  const wearCount = Math.max(
    wornDates.length,
    Number.isFinite(parsedCount) && parsedCount >= 1 ? Math.floor(parsedCount) : 1
  );

  const itemCodes = normalizeCodesList(raw.itemCodes || raw.item_codes || []);
  const tempRaw = raw.tempC;
  const tempC =
    tempRaw === '' || tempRaw === null || tempRaw === undefined
      ? null
      : Number.isFinite(Number(tempRaw))
      ? Number(tempRaw)
      : null;
  const humRaw = raw.humidity;
  const humidity =
    humRaw === '' || humRaw === null || humRaw === undefined
      ? null
      : Number.isFinite(Number(humRaw))
      ? Number(humRaw)
      : null;

  const aiSuggestable =
    typeof raw.aiSuggestable === 'boolean' ? raw.aiSuggestable : rating !== 'avoid';

  return {
    id: String(raw.id || `aw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    itemCodes,
    wornDate,
    wornDates,
    wearCount,
    lastWornDate,
    tempC,
    humidity,
    weatherText: String(raw.weatherText || '').trim(),
    occasion: String(raw.occasion || '').trim(),
    rating,
    note: String(raw.note || '').trim(),
    aiSuggestable,
    createdAt: Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now(),
    updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : Date.now(),
  };
}

export function normalizeAiWornLibrary(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  for (const item of rawList) {
    const normalized = normalizeAiWornEntry(item);
    if (normalized) out.push(normalized);
  }
  return out;
}

export function createAiWornEntry({
  itemCodes = [],
  wornDate,
  tempC = null,
  humidity = null,
  weatherText = '',
  occasion = '',
  rating = 'favorite',
  note = '',
  aiSuggestable,
} = {}) {
  const safeRating = RATING_MAP[rating] ? rating : 'favorite';
  const date = normalizeDateStr(wornDate);
  const now = Date.now();
  return normalizeAiWornEntry({
    id: `aw-${now}-${Math.random().toString(36).slice(2, 6)}`,
    itemCodes,
    wornDate: date,
    wornDates: [date],
    wearCount: 1,
    lastWornDate: date,
    tempC,
    humidity,
    weatherText,
    occasion,
    rating: safeRating,
    note,
    aiSuggestable:
      typeof aiSuggestable === 'boolean' ? aiSuggestable : safeRating !== 'avoid',
    createdAt: now,
    updatedAt: now,
  });
}

export function markEntryWornToday(entry, todayStr = getTodayDateStr()) {
  const normalized = normalizeAiWornEntry(entry);
  if (!normalized) return entry;
  const date = normalizeDateStr(todayStr);
  const alreadyLogged = normalized.wornDates.includes(date);
  const nextDates = alreadyLogged
    ? normalized.wornDates
    : [...normalized.wornDates, date].sort();
  return {
    ...normalized,
    wornDates: nextDates,
    wearCount: alreadyLogged ? normalized.wearCount : normalized.wearCount + 1,
    lastWornDate: nextDates[nextDates.length - 1] || date,
    updatedAt: Date.now(),
    _alreadyLoggedToday: alreadyLogged,
  };
}

export function sortAiWornEntries(entries = []) {
  return [...entries].sort((a, b) => {
    const da = String(a?.lastWornDate || a?.wornDate || '');
    const db = String(b?.lastWornDate || b?.wornDate || '');
    if (da !== db) return db.localeCompare(da);
    return (b?.updatedAt || 0) - (a?.updatedAt || 0);
  });
}

export function formatEntryWeather(entry) {
  const parts = [];
  if (entry?.tempC !== null && entry?.tempC !== undefined && entry?.tempC !== '') {
    parts.push(`${entry.tempC}°C`);
  }
  if (
    entry?.humidity !== null &&
    entry?.humidity !== undefined &&
    entry?.humidity !== ''
  ) {
    parts.push(`${entry.humidity}%`);
  }
  const numStr = parts.join('/');
  const text = String(entry?.weatherText || '').trim();
  if (numStr && text) return `${text} ${numStr}`;
  return numStr || text || '未記錄天氣';
}

function formatItemSummary(codes = [], items = []) {
  return codes
    .map((code) => {
      const g = findItemByCodeOrId(items, code);
      if (g) {
        const displayCode = normalizeItemCode(g.item_code) || code;
        return `${displayCode} ${g.name}`;
      }
      return code;
    })
    .join(' + ');
}

function formatMarkdownLine(entry, items) {
  const ratingMeta = getAiWornRatingMeta(entry.rating);
  const datePart = `[${entry.wornDate} / 已着${entry.wearCount}次 / 最後實穿 ${entry.lastWornDate}]`;
  const weatherPart = formatEntryWeather(entry);
  const occasionPart = entry.occasion || '日常';
  const itemsPart = formatItemSummary(entry.itemCodes, items) || '（無單品）';
  const notePart = entry.note || '—';
  return `- ${datePart}｜${weatherPart}｜${occasionPart}｜${ratingMeta.label}｜${itemsPart}｜${notePart}`;
}

export function buildAiWornMarkdown(entries = [], items = []) {
  const sorted = sortAiWornEntries(normalizeAiWornLibrary(entries));
  const suggestable = sorted.filter((e) => e.aiSuggestable && e.rating !== 'avoid');
  const avoidList = sorted.filter((e) => e.rating === 'avoid');

  const lines = [
    '# AI 實穿庫（AI Muse 專屬實穿參考）',
    '> 以下係用戶親自實穿並驗證過嘅獨立紀錄庫（與「穿搭簿」完全分離）。',
    '> 建議穿搭時，請按目前氣溫優先參考或重用「推薦再着」且天氣相近嘅組合，避開下方「唔太啱」避雷組合。',
    '> 請同時留意每筆紀錄嘅「最後實穿（lastWornDate）」，盡量避免連續幾日重複推薦同一套配搭。',
    '',
    '格式：`[日期 / 已着N次 / 最後實穿]｜天氣(°C/%)｜場合｜狀態｜單品短 ID + 名稱｜備註`',
    '',
  ];

  if (suggestable.length === 0) {
    lines.push('（目前暫無開啟「AI 可參考」嘅實穿紀錄）');
  } else {
    for (const entry of suggestable) {
      lines.push(formatMarkdownLine(entry, items));
    }
  }

  if (avoidList.length > 0) {
    lines.push('');
    lines.push('## 避雷組合（唔太啱）');
    for (const entry of avoidList) {
      lines.push(formatMarkdownLine(entry, items));
    }
  }

  return lines.join('\n');
}

export function buildAiWornSafeJson(entries = [], items = []) {
  const sorted = sortAiWornEntries(normalizeAiWornLibrary(entries));
  const safeRecords = sorted.map((entry) => ({
    id: entry.id,
    wornDate: entry.wornDate,
    wornDates: entry.wornDates,
    wearCount: entry.wearCount,
    lastWornDate: entry.lastWornDate,
    tempC: entry.tempC,
    humidity: entry.humidity,
    weatherText: entry.weatherText,
    occasion: entry.occasion,
    rating: entry.rating,
    ratingLabel: getAiWornRatingMeta(entry.rating).label,
    aiSuggestable: entry.aiSuggestable,
    note: entry.note,
    items: entry.itemCodes.map((code) => {
      const g = findItemByCodeOrId(items, code);
      return g
        ? { item_code: normalizeItemCode(g.item_code) || code, name: g.name }
        : { item_code: code, name: '' };
    }),
  }));

  return JSON.stringify(
    {
      app: 'E-WARDROBE',
      section: 'AI_WORN_LIBRARY',
      exportedAt: new Date().toISOString(),
      totalRecords: safeRecords.length,
      records: safeRecords,
    },
    null,
    2
  );
}
