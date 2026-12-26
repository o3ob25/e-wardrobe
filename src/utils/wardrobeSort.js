import { getSubCategoriesForMain } from './taxonomy.js';

export const CANVAS_DRAG_ITEM_MIME = 'application/x-ewardrobe-item';
export const WARDROBE_REORDER_MIME = 'application/x-ewardrobe-item-id';

export const WARDROBE_SORT_OPTIONS = [
  { id: 'custom', label: '自訂順序（可拖拉）' },
  { id: 'layer', label: '按穿搭層次（外套→配飾）' },
  { id: 'newest', label: '最新入庫優先' },
  { id: 'oldest', label: '最早入庫優先' },
  { id: 'color', label: '按顏色（A–Z）' },
  { id: 'brand', label: '按品牌名稱（A–Z）' },
];

const LAYER_ORDER = {
  外套: 0,
  上衣: 1,
  下身: 2,
  鞋履: 3,
  袋款: 4,
  配飾: 5,
  配件: 5,
};

function getItemTimestampRank(item, fallbackIndex) {
  if (typeof item.createdAt === 'number' && !Number.isNaN(item.createdAt)) {
    return item.createdAt;
  }
  if (typeof item.createdAt === 'string') {
    const parsed = Date.parse(item.createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  // Extract timestamp from `item-173...` IDs created by AddItemModal
  const tsMatch = String(item.id || '').match(/^item-(\d{10,})$/);
  if (tsMatch) return Number(tsMatch[1]);

  // Extract numeric seed index from `item-01` .. `item-19`
  const numMatch = String(item.id || '').match(/^item-(\d{1,3})$/);
  if (numMatch) return Number(numMatch[1]);

  return fallbackIndex;
}

/**
 * Returns a sorted shallow copy of `items` without mutating the source array.
 * Preserves relative custom order as a stable tie-breaker.
 */
export function sortWardrobeItems(items, sortBy = 'custom') {
  if (!Array.isArray(items) || sortBy === 'custom') {
    return items || [];
  }

  const indexed = items.map((item, idx) => ({ item, idx }));

  if (sortBy === 'layer') {
    indexed.sort((a, b) => {
      const la = LAYER_ORDER[a.item.category] ?? 99;
      const lb = LAYER_ORDER[b.item.category] ?? 99;
      if (la !== lb) return la - lb;
      const subs = getSubCategoriesForMain(a.item.category);
      const sa = subs.indexOf(a.item.sub_category);
      const sb = subs.indexOf(b.item.sub_category);
      const rankA = sa === -1 ? 99 : sa;
      const rankB = sb === -1 ? 99 : sb;
      if (rankA !== rankB) return rankA - rankB;
      return a.idx - b.idx;
    });
  } else if (sortBy === 'newest') {
    indexed.sort((a, b) => {
      const ta = getItemTimestampRank(a.item, a.idx);
      const tb = getItemTimestampRank(b.item, b.idx);
      if (ta !== tb) return tb - ta;
      return b.idx - a.idx;
    });
  } else if (sortBy === 'oldest') {
    indexed.sort((a, b) => {
      const ta = getItemTimestampRank(a.item, a.idx);
      const tb = getItemTimestampRank(b.item, b.idx);
      if (ta !== tb) return ta - tb;
      return a.idx - b.idx;
    });
  } else if (sortBy === 'color') {
    indexed.sort((a, b) => {
      const cmp = String(a.item.color || '').localeCompare(
        String(b.item.color || ''),
        'zh-Hant',
        { sensitivity: 'base' }
      );
      if (cmp !== 0) return cmp;
      return String(a.item.name || '').localeCompare(String(b.item.name || ''), 'en', {
        sensitivity: 'base',
      });
    });
  } else if (sortBy === 'brand') {
    indexed.sort((a, b) => {
      const aBrand = String(a.item.brand || '').trim();
      const bBrand = String(b.item.brand || '').trim();
      if (aBrand && !bBrand) return -1;
      if (!aBrand && bBrand) return 1;
      if (aBrand && bBrand) {
        const bCmp = aBrand.localeCompare(bBrand, 'en', { sensitivity: 'base' });
        if (bCmp !== 0) return bCmp;
      }
      const aName = String(a.item.name || '');
      const bName = String(b.item.name || '');
      const aAscii = /^[A-Za-z0-9]/.test(aName) ? 0 : 1;
      const bAscii = /^[A-Za-z0-9]/.test(bName) ? 0 : 1;
      if (aAscii !== bAscii) return aAscii - bAscii;
      return aName.localeCompare(bName, aAscii === 0 ? 'en' : 'zh-Hant', {
        sensitivity: 'base',
      });
    });
  }

  return indexed.map((entry) => entry.item);
}

/**
 * Moves item `sourceId` to the position of `targetId` inside the master `items` array.
 */
export function reorderItemsById(items, sourceId, targetId) {
  if (!sourceId || !targetId || sourceId === targetId) return items;
  const fromIdx = items.findIndex((i) => i.id === sourceId);
  const toIdx = items.findIndex((i) => i.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return items;

  const next = [...items];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}
