/**
 * Advanced multi-condition wardrobe filtering shared by WardrobePanel,
 * TravelClosetPanel picker, and CatalogView.
 */

import { hasItemReservedMarker, normalizeItemCode } from './itemMeta.js';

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

export const DEFAULT_ADVANCED_FILTERS = {
  tempBucket: 'all',
  colorFamily: 'all',
  material: 'all',
  thickness: 'all',
  tripMembership: 'all', // 'all' | 'in_trip' | 'not_in_trip'
  reservedState: 'all', // 'all' | 'reserved' | 'unreserved'
};

export function countActiveAdvancedFilters(filters = {}) {
  let count = 0;
  if (filters.tempBucket && filters.tempBucket !== 'all') count++;
  if (filters.colorFamily && filters.colorFamily !== 'all') count++;
  if (filters.material && filters.material !== 'all') count++;
  if (filters.thickness && filters.thickness !== 'all') count++;
  if (filters.tripMembership && filters.tripMembership !== 'all') count++;
  if (filters.reservedState && filters.reservedState !== 'all') count++;
  return count;
}

function parseItemTempBounds(tempRange = '') {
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

export function itemMatchesAdvancedFilters(
  item,
  filters = DEFAULT_ADVANCED_FILTERS,
  { activeTripCodeSet = null } = {}
) {
  if (!item) return false;

  if (!itemMatchesTempBucket(item, filters.tempBucket)) {
    return false;
  }

  if (filters.colorFamily && filters.colorFamily !== 'all') {
    if (getItemColorFamily(item.color) !== filters.colorFamily) {
      return false;
    }
  }

  if (filters.material && filters.material !== 'all') {
    if ((item.material || '') !== filters.material) {
      return false;
    }
  }

  if (filters.thickness && filters.thickness !== 'all') {
    if ((item.thickness || '') !== filters.thickness) {
      return false;
    }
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
