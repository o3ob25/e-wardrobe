import { normalizeItemCode } from './itemMeta';

export const PLANNED_EXPIRY_STORAGE_KEY = 'e_wardrobe_planned_looks_expiry_v1';

export const PLANNED_EXPIRY_OPTIONS = [
  { id: '3', label: '過期 3 日', days: 3 },
  { id: '7', label: '過期 7 日', days: 7 },
  { id: 'manual', label: '手動', days: null },
];

const VALID_EXPIRY_IDS = new Set(PLANNED_EXPIRY_OPTIONS.map((o) => o.id));

export function loadPlannedExpiryMode() {
  if (typeof window === 'undefined') return '3';
  try {
    const saved = window.localStorage.getItem(PLANNED_EXPIRY_STORAGE_KEY);
    if (saved && VALID_EXPIRY_IDS.has(saved)) return saved;
  } catch {
    // ignore storage read error
  }
  return '3';
}

export function savePlannedExpiryMode(mode) {
  const safe = VALID_EXPIRY_IDS.has(mode) ? mode : '3';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PLANNED_EXPIRY_STORAGE_KEY, safe);
    } catch {
      // ignore storage write error
    }
  }
  return safe;
}

export function getLocalDateStr(offsetDays = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseYmdUtcMs(ymd) {
  const s = String(ymd || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function normalizeTargetDate(val, fallbackOffsetDays = 1) {
  const s = String(val || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return getLocalDateStr(fallbackOffsetDays);
}

/**
 * Returns (targetDate - today) in whole calendar days.
 * 0 = today, 1 = tomorrow, < 0 = past/expired, > 1 = future.
 */
export function getTargetDateDiffDays(targetDate, todayStr = getLocalDateStr(0)) {
  const targetMs = parseYmdUtcMs(targetDate);
  const todayMs = parseYmdUtcMs(todayStr);
  if (targetMs === null || todayMs === null) return 0;
  return Math.round((targetMs - todayMs) / 86400000);
}

export function formatMonthDay(ymd) {
  const s = String(ymd || '').trim();
  const m = s.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (!m) return s || '--/--';
  return `${m[1]}/${m[2]}`;
}

export function getPlannedDateBadge(targetDate, todayStr = getLocalDateStr(0)) {
  const diff = getTargetDateDiffDays(targetDate, todayStr);
  const md = formatMonthDay(targetDate);
  if (diff === 0) {
    return {
      md,
      statusLabel: '今日',
      isExpired: false,
      badgeClass: 'bg-[#9A5B32] text-white border-[#9A5B32]',
    };
  }
  if (diff === 1) {
    return {
      md,
      statusLabel: '明日',
      isExpired: false,
      badgeClass: 'bg-[#18181B] text-white border-[#18181B]',
    };
  }
  if (diff < 0) {
    return {
      md,
      statusLabel: '已過期',
      isExpired: true,
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  return {
    md,
    statusLabel: `${diff} 日後`,
    isExpired: false,
    badgeClass: 'bg-[#F4EAE2] text-[#7C4421] border-[#9A5B32]/35',
  };
}

function normalizeCodesList(rawCodes) {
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

export function normalizePlannedLook(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const targetDate = normalizeTargetDate(
    raw.targetDate || raw.target_date || raw.date || raw.wornDate,
    0
  );
  const itemCodes = normalizeCodesList(
    raw.itemCodes || raw.item_codes || raw.items || []
  );
  let createdAtIso = '';
  if (typeof raw.createdAt === 'string' && raw.createdAt.trim()) {
    createdAtIso = raw.createdAt.trim();
  } else if (typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)) {
    createdAtIso = new Date(raw.createdAt).toISOString();
  } else {
    createdAtIso = new Date().toISOString();
  }

  return {
    id: String(
      raw.id || `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    ),
    targetDate,
    title: String(raw.title || raw.name || '').trim(),
    itemCodes,
    note: String(raw.note || '').trim(),
    createdAt: createdAtIso,
  };
}

export function normalizePlannedLooksList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seenIds = new Set();
  const out = [];
  for (const item of rawList) {
    const norm = normalizePlannedLook(item);
    if (!norm || seenIds.has(norm.id)) continue;
    seenIds.add(norm.id);
    out.push(norm);
  }
  return out;
}

/**
 * Reads `plannedLooks` with silent lossless fallback to legacy `museTempLooks` if present.
 */
export function resolvePlannedLooksFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return [];
  const primary = normalizePlannedLooksList(payload.plannedLooks);
  const legacy = normalizePlannedLooksList(payload.museTempLooks);
  if (primary.length > 0) return primary;
  if (legacy.length > 0) return legacy;
  return [];
}

export function createPlannedLook({
  targetDate,
  title = '',
  itemCodes = [],
  note = '',
} = {}) {
  return normalizePlannedLook({
    id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    targetDate: normalizeTargetDate(targetDate, 1),
    title: String(title || '').trim(),
    itemCodes,
    note: String(note || '').trim(),
    createdAt: new Date().toISOString(),
  });
}

/**
 * Automatically prunes planned looks whose targetDate is strictly more than N days past today.
 */
export function pruneExpiredPlannedLooks(
  list = [],
  expiryMode = '3',
  todayStr = getLocalDateStr(0)
) {
  const safeList = normalizePlannedLooksList(list);
  if (expiryMode === 'manual') {
    return { list: safeList, removedCount: 0 };
  }
  const maxPastDays = expiryMode === '7' ? 7 : 3;
  const kept = safeList.filter((entry) => {
    const diff = getTargetDateDiffDays(entry.targetDate, todayStr);
    const daysPast = -diff;
    return daysPast <= maxPastDays;
  });
  return {
    list: kept,
    removedCount: safeList.length - kept.length,
  };
}

export function removeAllExpiredPlannedLooks(
  list = [],
  todayStr = getLocalDateStr(0)
) {
  const safeList = normalizePlannedLooksList(list);
  const kept = safeList.filter(
    (entry) => getTargetDateDiffDays(entry.targetDate, todayStr) >= 0
  );
  return {
    list: kept,
    removedCount: safeList.length - kept.length,
  };
}

export function countExpiredPlannedLooks(
  list = [],
  todayStr = getLocalDateStr(0)
) {
  const safeList = Array.isArray(list) ? list : [];
  let count = 0;
  for (const entry of safeList) {
    if (entry && getTargetDateDiffDays(entry.targetDate, todayStr) < 0) {
      count += 1;
    }
  }
  return count;
}

export function sortPlannedLooks(list = []) {
  return [...(Array.isArray(list) ? list : [])].sort((a, b) => {
    const da = String(a?.targetDate || '9999-12-31');
    const db = String(b?.targetDate || '9999-12-31');
    if (da !== db) return da.localeCompare(db);
    return String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''));
  });
}
