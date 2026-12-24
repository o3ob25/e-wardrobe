/**
 * Strictly separated Travel Closet & OOTD Log data layer:
 * - `trips`: itinerary metadata (name, startDate, endDate, location, expectedTemp, notes)
 * - `trip_items`: what is actually packed in a trip (`item_code`, `packing_status`: 'unpacked' | 'packed' | 'airport')
 * - `ootd_logs`: daily styling logs (`trip_id` nullable for future daily calendar, `date`, `day_label`,
 *   `weather_note`, `occasion`, `status`: 'planned' | 'worn', `item_codes[]`)
 */

import { normalizeItemCode } from './itemMeta.js';

export const PACKING_STATUS_OPTIONS = [
  { id: 'airport', label: '去程機場上身套裝', shortLabel: '✈️ 機場套裝', badgeClass: 'bg-sky-50 border-sky-300 text-sky-800' },
  { id: 'packed', label: '已執', shortLabel: '✅ 已執', badgeClass: 'bg-emerald-50 border-emerald-300 text-emerald-800' },
  { id: 'unpacked', label: '未執', shortLabel: '⬜ 未執', badgeClass: 'bg-[#FAF9F6] border-[#D8D4CB] text-[#52525B]' },
];

export const VALID_PACKING_STATUSES = new Set(['unpacked', 'packed', 'airport']);

export const OOTD_LOG_STATUS_OPTIONS = [
  { id: 'planned', label: '預留', shortLabel: '📌 預留' },
  { id: 'worn', label: '已着', shortLabel: '✓ 已着' },
];

export const VALID_OOTD_LOG_STATUSES = new Set(['planned', 'worn']);

export function getPackingStatusMeta(status) {
  return (
    PACKING_STATUS_OPTIONS.find((opt) => opt.id === status) ||
    PACKING_STATUS_OPTIONS[2]
  );
}

function addDaysToIsoDate(isoDate, offsetDays) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return '';
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

function diffDaysInclusive(startDate, endDate) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate || '') ||
    !/^\d{4}-\d{2}-\d{2}$/.test(endDate || '')
  ) {
    return 0;
  }
  const s = new Date(`${startDate}T00:00:00Z`).getTime();
  const e = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.min(30, Math.round((e - s) / 86400000) + 1);
}

/**
 * Normalizes and seamlessly migrates legacy `trips` (`days` / `packedItemIds`)
 * into strictly separated `{ trips, trip_items, ootd_logs }` collections.
 */
export function normalizeTravelData({
  trips = [],
  trip_items = null,
  ootd_logs = null,
  items = [],
  savedOotds = [],
} = {}) {
  const idToCode = new Map();
  for (const it of items || []) {
    if (it?.id && it?.item_code) {
      idToCode.set(it.id, normalizeItemCode(it.item_code));
    }
  }
  const ootdById = new Map((savedOotds || []).map((o) => [o.id, o]));

  const normalizedTrips = [];
  const nextTripItems = Array.isArray(trip_items)
    ? trip_items
        .filter((ti) => ti && ti.trip_id && ti.item_code)
        .map((ti, idx) => ({
          id: ti.id || `ti-${ti.trip_id}-${idx}`,
          trip_id: String(ti.trip_id),
          item_code: normalizeItemCode(ti.item_code) || String(ti.item_code).toUpperCase(),
          packing_status: VALID_PACKING_STATUSES.has(ti.packing_status)
            ? ti.packing_status
            : 'unpacked',
          addedAt: ti.addedAt || new Date().toISOString(),
        }))
    : [];

  const nextOotdLogs = Array.isArray(ootd_logs)
    ? ootd_logs
        .filter((log) => log && typeof log === 'object')
        .map((log, idx) => ({
          id: log.id || `log-${Date.now()}-${idx}`,
          trip_id: log.trip_id ? String(log.trip_id) : null,
          date: typeof log.date === 'string' ? log.date : '',
          day_label: typeof log.day_label === 'string' ? log.day_label : '',
          weather_note: typeof log.weather_note === 'string' ? log.weather_note : '',
          occasion: typeof log.occasion === 'string' ? log.occasion : '',
          status: VALID_OOTD_LOG_STATUSES.has(log.status) ? log.status : 'planned',
          item_codes: Array.isArray(log.item_codes)
            ? Array.from(
                new Set(
                  log.item_codes
                    .map((c) => normalizeItemCode(c) || String(c || '').toUpperCase())
                    .filter(Boolean)
                )
              )
            : [],
          note: typeof log.note === 'string' ? log.note : '',
          createdAt: log.createdAt || new Date().toISOString(),
        }))
    : [];

  const shouldMigrateLegacyTripItems = !Array.isArray(trip_items);
  const shouldMigrateLegacyLogs = !Array.isArray(ootd_logs);
  const seenTripItemPairs = new Set(
    nextTripItems.map((ti) => `${ti.trip_id}::${ti.item_code}`)
  );

  for (const t of Array.isArray(trips) ? trips : []) {
    if (!t || !t.id) continue;
    const legacyDays = Array.isArray(t.days) ? t.days : [];
    const startDate = t.startDate || '';
    const inferredEnd =
      t.endDate ||
      (startDate && legacyDays.length > 0
        ? addDaysToIsoDate(startDate, Math.max(0, legacyDays.length - 1))
        : startDate);

    normalizedTrips.push({
      id: String(t.id),
      name: String(t.name || '未命名行程'),
      startDate,
      endDate: inferredEnd,
      location:
        typeof t.location === 'string'
          ? t.location
          : /福岡|fukuoka/i.test(t.name || '')
          ? '福岡'
          : /東京|tokyo/i.test(t.name || '')
          ? '東京'
          : /首爾|seoul/i.test(t.name || '')
          ? '首爾'
          : '',
      expectedTemp: typeof t.expectedTemp === 'string' ? t.expectedTemp : '',
      notes: typeof t.notes === 'string' ? t.notes : '',
      createdAt: t.createdAt || new Date().toISOString(),
    });

    if (shouldMigrateLegacyTripItems || shouldMigrateLegacyLogs) {
      const legacyPackedIds = new Set(Array.isArray(t.packedItemIds) ? t.packedItemIds : []);
      legacyDays.forEach((day, dIdx) => {
        const dayCodes = [];
        const assignedOotd = day?.ootdId ? ootdById.get(day.ootdId) : null;
        const candidateIds = [
          ...(assignedOotd?.items || []).map((ci) => ci.itemId),
          ...(Array.isArray(day?.extraItemIds) ? day.extraItemIds : []),
        ];
        for (const itemId of candidateIds) {
          const code = idToCode.get(itemId);
          if (!code) continue;
          if (!dayCodes.includes(code)) dayCodes.push(code);
          if (shouldMigrateLegacyTripItems) {
            const pairKey = `${t.id}::${code}`;
            if (!seenTripItemPairs.has(pairKey)) {
              seenTripItemPairs.add(pairKey);
              nextTripItems.push({
                id: `ti-${t.id}-${code}`,
                trip_id: String(t.id),
                item_code: code,
                packing_status: legacyPackedIds.has(itemId) ? 'packed' : 'unpacked',
                addedAt: new Date().toISOString(),
              });
            }
          }
        }
        if (shouldMigrateLegacyLogs && (dayCodes.length > 0 || day?.title)) {
          const dayNum = day?.dayNumber || dIdx + 1;
          nextOotdLogs.push({
            id: `log-${t.id}-d${dayNum}`,
            trip_id: String(t.id),
            date: startDate ? addDaysToIsoDate(startDate, dayNum - 1) : '',
            day_label: `Day ${dayNum}`,
            weather_note: t.expectedTemp || '',
            occasion: day?.title || `第 ${dayNum} 日行程穿搭`,
            status: 'planned',
            item_codes: dayCodes,
            note: assignedOotd?.note || '',
            createdAt: new Date().toISOString(),
          });
        }
      });
    }
  }

  return {
    trips: normalizedTrips,
    trip_items: nextTripItems,
    ootd_logs: nextOotdLogs,
  };
}

export function getTripItemsForTrip(trip_items = [], tripId) {
  if (!tripId || !Array.isArray(trip_items)) return [];
  return trip_items.filter((ti) => ti.trip_id === tripId);
}

export function getTripCodeSet(trip_items = [], tripId) {
  return new Set(getTripItemsForTrip(trip_items, tripId).map((ti) => normalizeItemCode(ti.item_code)));
}

/**
 * Returns all full garment objects included in a trip (including `airport`, `packed`, `unpacked`).
 * Used to strictly lock manual picking & AI Stylist recommendations inside the Travel Closet.
 */
export function getTripGarments(items = [], trip_items = [], tripId) {
  if (!tripId) return [];
  const codeSet = getTripCodeSet(trip_items, tripId);
  return (items || []).filter((it) => codeSet.has(normalizeItemCode(it?.item_code)));
}

export function getPackingProgress(trip_items = [], tripId) {
  const entries = getTripItemsForTrip(trip_items, tripId);
  let airport = 0;
  let packed = 0;
  let unpacked = 0;
  for (const e of entries) {
    if (e.packing_status === 'airport') airport++;
    else if (e.packing_status === 'packed') packed++;
    else unpacked++;
  }
  const total = entries.length;
  const readyCount = airport + packed;
  const percent = total > 0 ? Math.round((readyCount / total) * 100) : 0;
  return { total, airport, packed, unpacked, readyCount, percent };
}

/**
 * Computes per-`item_code` wear counts across a trip's `ootd_logs`.
 * Flags single-use (`×1 次`) and unused (`未安排`) items so users can lighten luggage.
 */
export function computeTripUsageStats(trip_items = [], ootd_logs = [], tripId) {
  const entries = getTripItemsForTrip(trip_items, tripId);
  const logs = (ootd_logs || []).filter((l) => l && l.trip_id === tripId);

  const map = {};
  for (const e of entries) {
    const code = normalizeItemCode(e.item_code);
    map[code] = {
      item_code: code,
      packing_status: e.packing_status || 'unpacked',
      wearCount: 0,
      plannedCount: 0,
      wornCount: 0,
      dayLabels: [],
      isUnused: true,
      isSingleUse: false,
    };
  }

  for (const log of logs) {
    const label = log.day_label || log.date || '某日';
    for (const rawCode of log.item_codes || []) {
      const code = normalizeItemCode(rawCode);
      if (!code) continue;
      if (!map[code]) {
        map[code] = {
          item_code: code,
          packing_status: 'unpacked',
          wearCount: 0,
          plannedCount: 0,
          wornCount: 0,
          dayLabels: [],
          isUnused: true,
          isSingleUse: false,
        };
      }
      map[code].wearCount += 1;
      if (log.status === 'worn') map[code].wornCount += 1;
      else map[code].plannedCount += 1;
      if (!map[code].dayLabels.includes(label)) {
        map[code].dayLabels.push(label);
      }
    }
  }

  for (const stat of Object.values(map)) {
    stat.isUnused = stat.wearCount === 0;
    stat.isSingleUse = stat.wearCount === 1;
  }

  return map;
}

/**
 * Generates ordered `Day 1 ~ Day N` slot templates based on trip dates & existing logs.
 */
export function getTripDayCount(trip, ootd_logs = []) {
  const fromDates = diffDaysInclusive(trip?.startDate, trip?.endDate);
  let maxDayFromLogs = 0;
  for (const log of ootd_logs || []) {
    if (log.trip_id !== trip?.id) continue;
    const m = String(log.day_label || '').match(/day\s*(\d+)/i);
    if (m) maxDayFromLogs = Math.max(maxDayFromLogs, Number(m[1]));
  }
  return Math.max(fromDates, maxDayFromLogs, 1);
}

export function buildTripDayDate(trip, dayNumber) {
  if (!trip?.startDate) return '';
  return addDaysToIsoDate(trip.startDate, Math.max(0, dayNumber - 1));
}
