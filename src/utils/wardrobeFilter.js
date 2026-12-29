/**
 * Advanced multi-condition wardrobe filtering shared by WardrobePanel,
 * TravelClosetPanel picker, and CatalogView.
 */

import { hasItemReservedMarker, normalizeItemCode } from './itemMeta.js';
import { ensureItemSeasons } from './seasons.js';

export const TEMP_FILTER_OPTIONS = [
  { id: 'all', label: '全部溫度' },
  { id: 'cold', label: '寒涼 ≤14°C' },
  { id: 'cool', label: '清涼 15–20°C' },
  { id: 'mild', label: '舒適 21–26°C' },
  { id: 'hot', label: '炎熱 ≥27°C' },
  { id: 'all_year', label: '四季／全年' },
];

export const COLOR_FAMILY_OPTIONS = [
  { id: 'all', label: '全部顏色' },
  { id: 'black', label: '黑色' },
  { id: 'white', label: '白色／米白' },
  { id: 'gray', label: '灰色／炭灰' },
  { id: 'blue', label: '藍色／丹寧' },
  { id: 'brown', label: '啡色／卡其' },
  { id: 'green', label: '綠色／橄欖' },
  { id: 'red', label: '酒紅／紅色' },
  { id: 'other', label: '其他色系' },
];

export const WEAR_STATUS_OPTIONS = [
  { id: 'all', label: '全部' },
  { id: 'never', label: '從未着過' },
  { id: 'over_14', label: '14 日以上冇着' },
  { id: 'over_30', label: '30 日以上冇着' },
  { id: 'within_7', label: '近 7 日着過' },
];

export const THICKNESS_FILTER_PILLS = [
  { id: 'thin', label: '薄', matches: ['薄'] },
  { id: 'medium', label: '適中', matches: ['中', '適中'] },
  { id: 'thick', label: '厚', matches: ['厚'] },
];

export const SEASON_FILTER_PILLS = [
  { id: 'spring_autumn', label: '春秋' },
  { id: 'winter', label: '冬' },
  { id: 'summer', label: '夏' },
  { id: 'all_season', label: '四季' },
];

export const WEAR_SORT_OPTIONS = [
  { id: 'default', label: '預設編號' },
  { id: 'least_recent', label: '最耐冇着排最前' },
  { id: 'most_recent', label: '最近着過排最前' },
];

export const COLOR_DOT_OPTIONS = [
  { id: 'black', label: '黑', hex: '#18181B', border: '#18181B', pattern: /黑|墨黑|charcoal black|black/i },
  { id: 'white', label: '白', hex: '#FFFFFF', border: '#C8C3B8', pattern: /白|象牙|乳白|ivory|white/i },
  { id: 'gray', label: '灰', hex: '#9CA3AF', border: '#71717A', pattern: /灰|炭灰|銀|slate|grey|gray|charcoal|silver/i },
  { id: 'beige_khaki', label: '米/卡其', hex: '#D6C7AE', border: '#B6A282', pattern: /米|卡其|奶油|燕麥|駝|杏|沙色|米白|米色|beige|khaki|cream|oat|camel|tan|ecru|sand/i },
  { id: 'blue', label: '藍', hex: '#3B6EA5', border: '#2A517B', pattern: /藍|海軍藍|水洗藍|牛仔|丹寧|藏青|blue|navy|denim|indigo/i },
  { id: 'brown', label: '啡', hex: '#7C4D2B', border: '#5E381E', pattern: /啡|棕|咖啡|焦糖|朱古力|深棕|茶色|栗|brown|chocolate|espresso|coffee|caramel|chestnut/i },
  { id: 'green', label: '綠', hex: '#4B6B4F', border: '#38513B', pattern: /綠|橄欖|軍綠|墨綠|卡其綠|green|olive|sage|khaki green/i },
  { id: 'red', label: '紅', hex: '#9E3A3A', border: '#7A2B2B', pattern: /紅|酒紅|粉|burgundy|wine|red|maroon|pink/i },
];

const COLOR_DOT_MAP = new Map(COLOR_DOT_OPTIONS.map((opt) => [opt.id, opt]));
const THICKNESS_PILL_MAP = new Map(THICKNESS_FILTER_PILLS.map((opt) => [opt.id, opt]));

export const DEFAULT_ADVANCED_FILTERS = {
  // Legacy / shared fields (used by CatalogView, TravelClosetPanel, and WardrobePanel)
  tempBucket: 'all',
  colorFamily: 'all',
  material: 'all',
  thickness: 'all',
  tripMembership: 'all', // 'all' | 'in_trip' | 'not_in_trip'
  reservedState: 'all', // 'all' | 'reserved' | 'unreserved'
  // Enhanced WardrobePanel filter fields (v1.3.0)
  wearStatus: 'all', // 'all' | 'never' | 'over_14' | 'over_30' | 'within_7'
  matchTodayTemp: false,
  thicknesses: [], // array of 'thin' | 'medium' | 'thick'
  seasons: [], // array of 'spring_autumn' | 'winter' | 'summer' | 'all_season'
  colorDots: [], // array of COLOR_DOT_OPTIONS ids
  wearSort: 'default', // 'default' | 'least_recent' | 'most_recent'
};

export function countActiveAdvancedFilters(filters = {}) {
  let count = 0;
  if (filters.tempBucket && filters.tempBucket !== 'all') count++;
  if (filters.colorFamily && filters.colorFamily !== 'all') count++;
  if (filters.material && filters.material !== 'all') count++;
  if (filters.thickness && filters.thickness !== 'all') count++;
  if (filters.tripMembership && filters.tripMembership !== 'all') count++;
  if (filters.reservedState && filters.reservedState !== 'all') count++;
  if (filters.wearStatus && filters.wearStatus !== 'all') count++;
  if (filters.matchTodayTemp) count++;
  if (Array.isArray(filters.thicknesses) && filters.thicknesses.length > 0) count++;
  if (Array.isArray(filters.seasons) && filters.seasons.length > 0) count++;
  if (Array.isArray(filters.colorDots) && filters.colorDots.length > 0) count++;
  if (filters.wearSort && filters.wearSort !== 'default') count++;
  return count;
}

export function parseItemTempBounds(tempRange = '') {
  const raw = String(tempRange || '').trim();
  if (!raw || /全年|四季|all/i.test(raw)) {
    return { min: -5, max: 40, isAllYear: true };
  }
  const rangeMatch = raw.match(/(-?\d+)\s*(?:°?C)?\s*[-–~至到]\s*(-?\d+)/i);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    return { min: Math.min(a, b), max: Math.max(a, b), isAllYear: false };
  }
  const singleMatch = raw.match(/(-?\d+)/);
  if (singleMatch) {
    const v = Number(singleMatch[1]);
    return { min: v - 3, max: v + 3, isAllYear: false };
  }
  return { min: 10, max: 26, isAllYear: true };
}

export function itemMatchesTempValue(item, tempC) {
  if (tempC === null || tempC === undefined || !Number.isFinite(Number(tempC))) {
    return true;
  }
  const t = Number(tempC);
  const bounds = parseItemTempBounds(item?.tempRange);
  return t >= bounds.min && t <= bounds.max;
}

export function itemMatchesTempBucket(item, tempBucket = 'all') {
  if (!tempBucket || tempBucket === 'all') return true;
  const bounds = parseItemTempBounds(item?.tempRange);
  if (tempBucket === 'all_year') return bounds.isAllYear;
  if (tempBucket === 'cold') return bounds.min <= 14;
  if (tempBucket === 'cool') return bounds.min <= 20 && bounds.max >= 15;
  if (tempBucket === 'mild') return bounds.min <= 26 && bounds.max >= 21;
  if (tempBucket === 'hot') return bounds.max >= 27;
  return true;
}

export function getItemColorFamily(colorText = '') {
  const c = String(colorText || '').toLowerCase();
  if (/黑|black|墨黑/.test(c)) return 'black';
  if (/白|米白|奶油|燕麥|象牙|white|cream|ivory|oat/.test(c)) return 'white';
  if (/灰|炭灰|銀|gray|grey|charcoal|silver/.test(c)) return 'gray';
  if (/藍|海軍藍|水洗藍|牛仔|丹寧|藏青|blue|navy|denim|indigo/.test(c)) return 'blue';
  if (/啡|棕|卡其|駝|米色|咖啡|茶|brown|khaki|beige|camel|tan/.test(c)) return 'brown';
  if (/綠|橄欖|軍綠|墨綠|green|olive/.test(c)) return 'green';
  if (/紅|酒紅|粉|burgundy|wine|red|pink/.test(c)) return 'red';
  return 'other';
}

export function itemMatchesColorDot(item, dotId) {
  const opt = COLOR_DOT_MAP.get(dotId);
  if (!opt) return false;
  const colorText = String(item?.color || '').trim();
  if (!colorText) return false;
  // Prevent "米白" from falsely matching pure "白" unless white-only wording exists
  if (dotId === 'white') {
    const stripped = colorText.replace(/米白/g, '');
    return opt.pattern.test(stripped);
  }
  return opt.pattern.test(colorText);
}

function getValidLastWornInfo(item, lastWornMap) {
  if (!item || !lastWornMap || typeof lastWornMap !== 'object') return null;
  const code = normalizeItemCode(item.item_code) || String(item.item_code || '').trim().toUpperCase();
  if (!code) return null;
  const info = lastWornMap[code];
  if (!info || typeof info.diffDays !== 'number' || !Number.isFinite(info.diffDays)) {
    return null;
  }
  // Strictly ignore future dates in wear state calculation
  if (info.diffDays < 0) return null;
  return info;
}

export function itemMatchesWearStatus(item, wearStatus = 'all', lastWornMap = null) {
  if (!wearStatus || wearStatus === 'all') return true;
  const info = getValidLastWornInfo(item, lastWornMap);
  if (wearStatus === 'never') return !info;
  if (wearStatus === 'over_14') return !info || info.diffDays >= 14;
  if (wearStatus === 'over_30') return !info || info.diffDays >= 30;
  if (wearStatus === 'within_7') return Boolean(info && info.diffDays <= 7);
  return true;
}

export function sortItemsByWearOrder(items = [], wearSort = 'default', lastWornMap = null) {
  if (!Array.isArray(items) || !wearSort || wearSort === 'default') {
    return items;
  }
  return [...items].sort((a, b) => {
    const infoA = getValidLastWornInfo(a, lastWornMap);
    const infoB = getValidLastWornInfo(b, lastWornMap);
    if (wearSort === 'least_recent') {
      const scoreA = infoA ? infoA.diffDays : Number.POSITIVE_INFINITY;
      const scoreB = infoB ? infoB.diffDays : Number.POSITIVE_INFINITY;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return String(a?.item_code || '').localeCompare(String(b?.item_code || ''));
    }
    if (wearSort === 'most_recent') {
      const scoreA = infoA ? infoA.diffDays : Number.POSITIVE_INFINITY;
      const scoreB = infoB ? infoB.diffDays : Number.POSITIVE_INFINITY;
      if (scoreA !== scoreB) return scoreA - scoreB;
      return String(a?.item_code || '').localeCompare(String(b?.item_code || ''));
    }
    return 0;
  });
}

export function itemMatchesAdvancedFilters(
  item,
  filters = DEFAULT_ADVANCED_FILTERS,
  { activeTripCodeSet = null, lastWornMap = null, currentTemp = null } = {}
) {
  if (!item) return false;

  if (filters.matchTodayTemp && Number.isFinite(Number(currentTemp))) {
    if (!itemMatchesTempValue(item, Number(currentTemp))) {
      return false;
    }
  }

  if (!itemMatchesTempBucket(item, filters.tempBucket)) {
    return false;
  }

  if (filters.wearStatus && filters.wearStatus !== 'all') {
    if (!itemMatchesWearStatus(item, filters.wearStatus, lastWornMap)) {
      return false;
    }
  }

  if (filters.colorFamily && filters.colorFamily !== 'all') {
    if (getItemColorFamily(item.color) !== filters.colorFamily) {
      return false;
    }
  }

  if (Array.isArray(filters.colorDots) && filters.colorDots.length > 0) {
    const matched = filters.colorDots.some((dotId) => itemMatchesColorDot(item, dotId));
    if (!matched) return false;
  }

  if (filters.material && filters.material !== 'all') {
    if ((item.material || '') !== filters.material) {
      return false;
    }
  }

  if (filters.thickness && filters.thickness !== 'all') {
    const itemThickness = String(item.thickness || '').trim();
    if (filters.thickness === '適中' || filters.thickness === '中') {
      if (itemThickness !== '中' && itemThickness !== '適中') return false;
    } else if (itemThickness !== filters.thickness) {
      return false;
    }
  }

  if (Array.isArray(filters.thicknesses) && filters.thicknesses.length > 0) {
    const itemThickness = String(item.thickness || '').trim();
    const matched = filters.thicknesses.some((pillId) => {
      const def = THICKNESS_PILL_MAP.get(pillId);
      return def ? def.matches.includes(itemThickness) : false;
    });
    if (!matched) return false;
  }

  if (Array.isArray(filters.seasons) && filters.seasons.length > 0) {
    const withSeasons = ensureItemSeasons(item);
    const itemSeasons = Array.isArray(withSeasons?.seasons) ? withSeasons.seasons : [];
    const matched = filters.seasons.some((sid) => {
      if (sid === 'all_season') {
        return itemSeasons.includes('all_season');
      }
      return itemSeasons.includes(sid) || itemSeasons.includes('all_season');
    });
    if (!matched) return false;
  }

  if (filters.tripMembership && filters.tripMembership !== 'all' && activeTripCodeSet) {
    const code = normalizeItemCode(item.item_code);
    const inTrip = code && activeTripCodeSet.has(code);
    if (filters.tripMembership === 'in_trip' && !inTrip) return false;
    if (filters.tripMembership === 'not_in_trip' && inTrip) return false;
  }

  if (filters.reservedState && filters.reservedState !== 'all') {
    const reserved = hasItemReservedMarker(item);
    if (filters.reservedState === 'reserved' && !reserved) return false;
    if (filters.reservedState === 'unreserved' && reserved) return false;
  }

  return true;
}
