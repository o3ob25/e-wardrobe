/**
 * Immutable human-readable short codes (`item_code`) & extended garment metadata
 * (`material`, `thickness`, `reserved_note`, `reserved_date`).
 * Existing database primary key `id` is NEVER modified.
 */

export const ITEM_CODE_PREFIX_BY_CATEGORY = {
  外套: 'OUT',
  上衣: 'TOP',
  下身: 'BTM',
  鞋履: 'SHO',
  袋款: 'BAG',
  配飾: 'ACC',
  配件: 'ACC',
};

export const VALID_ITEM_CODE_REGEX = /^(OUT|TOP|BTM|SHO|BAG|ACC)-(\d{3,})$/i;

export const MATERIAL_OPTIONS = [
  '純棉',
  '尼龍／機能',
  '牛仔丹寧',
  '針織／羊毛',
  '燈芯絨',
  '皮革',
  '羽絨／鋪棉',
  '混紡／西裝布',
  '亞麻／透氣',
  '帆布／其他',
];

export const THICKNESS_OPTIONS = ['薄', '中', '厚'];

export function getPrefixForCategory(category = '') {
  return ITEM_CODE_PREFIX_BY_CATEGORY[category] || 'TOP';
}

export function formatItemCode(prefix, num) {
  return `${String(prefix || 'TOP').toUpperCase()}-${String(num).padStart(3, '0')}`;
}

export function normalizeItemCode(code) {
  const raw = String(code || '').trim().toUpperCase();
  const match = raw.match(VALID_ITEM_CODE_REGEX);
  if (!match) return '';
  return formatItemCode(match[1], Number(match[2]));
}

export function isValidItemCode(code) {
  return Boolean(normalizeItemCode(code));
}

function getItemTextForMeta(item) {
  if (!item) return '';
  return `${item.brand || ''} ${item.name || ''} ${item.category || ''} ${item.sub_category || ''} ${item.fit || ''} ${item.tempRange || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
}

/**
 * Non-destructively infers a sensible default material from existing garment text.
 * Returns '' if no clear match is found so users can fill it in manually.
 */
export function inferDefaultMaterial(item) {
  if (!item) return '';
  const text = getItemTextForMeta(item);
  const sub = item.sub_category || '';
  const cat = item.category || '';

  if (/羽絨|棉服|鋪棉|puffer|down/i.test(text)) return '羽絨／鋪棉';
  if (/皮褸|皮革|真皮|仿皮|leather|suede|麖皮/i.test(text)) return '皮革';
  if (/燈芯絨|corduroy/i.test(text)) return '燈芯絨';
  if (/牛仔|丹寧|denim|jeans/i.test(text)) return '牛仔丹寧';
  if (/亞麻|linen|涼感|冰絲|透氣網眼/i.test(text)) return '亞麻／透氣';
  if (
    sub === '冷衫／針織衫' ||
    sub === '開胸針織外套' ||
    /針織|冷衫|羊毛|羊絨|麻花|毛帽|羅紋|knit|wool|cashmere|sweater|cardigan|beanie/i.test(text)
  ) {
    return '針織／羊毛';
  }
  if (
    sub === '西裝外套' ||
    sub === '西褲／風琴褲' ||
    sub === '商務／正裝裇衫' ||
    /西裝|西褲|風琴褲|slacks|blazer|suit|trouser|大衣|毛呢/i.test(text)
  ) {
    return '混紡／西裝布';
  }
  if (
    sub === '運動／機能外套' ||
    /尼龍|機能|衝鋒|風褸|防風|防水|nylon|gore-?tex|tech|track|shell|poly/i.test(text)
  ) {
    return '尼龍／機能';
  }
  if (
    sub === '衛衣／連帽衛衣' ||
    sub === '連帽／拉鍊衛衣外套' ||
    sub === '素色／打底 T 裇' ||
    sub === '印花／造型短袖 T 裇' ||
    sub === '長袖／七分袖 T 裇' ||
    sub === '運動棉褲' ||
    /純棉|棉|重磅|華夫格|牛津|oxford|tee|t裇|t恤|衛衣|hoodie|cotton|polo/i.test(text)
  ) {
    return '純棉';
  }
  if (cat === '袋款' || /帆布|canvas|tote/i.test(text)) return '帆布／其他';
  if (cat === '鞋履' || sub === '耳機／數碼裝備' || sub === '眼鏡／太陽眼鏡') return '';
  return '';
}

/**
 * Non-destructively infers garment thickness (`薄` / `中` / `厚`) from existing text & category.
 */
export function inferDefaultThickness(item) {
  if (!item) return '';
  const text = getItemTextForMeta(item);
  const sub = item.sub_category || '';
  const cat = item.category || '';

  if (
    cat === '鞋履' ||
    sub === '耳機／數碼裝備' ||
    sub === '眼鏡／太陽眼鏡' ||
    sub === '首飾／其他配飾' ||
    sub === '皮帶'
  ) {
    return '';
  }

  if (sub === '襪款') {
    if (/厚|羊毛|毛巾底|重磅|wool|thick|heavy/i.test(text)) return '厚';
    if (/薄|船襪|隱形襪|透氣|thin/i.test(text)) return '薄';
    return '';
  }

  if (
    /羽絨|棉服|厚|刷毛|加絨|重磅|皮褸|大衣|毛呢|puffer|down|fleece|heavy|thick/i.test(text)
  ) {
    return '厚';
  }
  if (
    sub === '素色／打底 T 裇' ||
    sub === '印花／造型短袖 T 裇' ||
    sub === '休閒短袖裇衫' ||
    sub === '短褲／及膝褲' ||
    /薄|透氣|亞麻|linen|防曬|涼感|輕薄|輕量|夏/i.test(text)
  ) {
    return '薄';
  }
  if (
    sub === '冷衫／針織衫' ||
    sub === '衛衣／連帽衛衣' ||
    sub === '開胸針織外套' ||
    sub === '連帽／拉鍊衛衣外套' ||
    sub === '短外套／皮褸' ||
    sub === '大衣／風衣'
  ) {
    return /輕量|薄/.test(text) ? '薄' : /皮褸|大衣|羽絨/.test(text) ? '厚' : '中';
  }
  if (cat === '上衣' || cat === '下身' || cat === '外套') {
    return '中';
  }
  return '';
}

/**
 * Computes the next unused sequential `item_code` for a given category.
 */
export function generateNextItemCode(items = [], category = '上衣') {
  const prefix = getPrefixForCategory(category);
  let maxNum = 0;
  for (const it of items || []) {
    const normalized = normalizeItemCode(it?.item_code);
    if (!normalized) continue;
    const [p, numStr] = normalized.split('-');
    if (p === prefix) {
      const n = Number(numStr);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return formatItemCode(prefix, maxNum + 1);
}

/**
 * Non-destructively ensures every item has an immutable, unique `item_code`,
 * preserves existing codes verbatim even if item name or category changes,
 * and fills missing `material` / `thickness` defaults without overwriting user edits.
 */
export function ensureItemsHaveCodes(items = []) {
  if (!Array.isArray(items)) return [];

  const usedCodes = new Set();
  const maxByPrefix = {};

  // First pass: register all valid existing `item_code` values (never mutate valid codes!)
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const norm = normalizeItemCode(item.item_code);
    if (norm && !usedCodes.has(norm)) {
      usedCodes.add(norm);
      const [prefix, numStr] = norm.split('-');
      const n = Number(numStr);
      if (Number.isFinite(n) && n > (maxByPrefix[prefix] || 0)) {
        maxByPrefix[prefix] = n;
      }
    }
  }

  // Second pass: assign sequential codes for missing/duplicate entries & backfill meta defaults
  return items.map((item) => {
    if (!item || typeof item !== 'object') return item;

    let code = normalizeItemCode(item.item_code);
    if (!code) {
      const prefix = getPrefixForCategory(item.category);
      const next = (maxByPrefix[prefix] || 0) + 1;
      maxByPrefix[prefix] = next;
      code = formatItemCode(prefix, next);
      usedCodes.add(code);
    }

    const material =
      typeof item.material === 'string' && item.material.trim()
        ? item.material.trim()
        : inferDefaultMaterial(item);
    const thickness =
      typeof item.thickness === 'string' && THICKNESS_OPTIONS.includes(item.thickness.trim())
        ? item.thickness.trim()
        : inferDefaultThickness(item);
    const reserved_note =
      typeof item.reserved_note === 'string' ? item.reserved_note.trim() : '';
    const reserved_date =
      typeof item.reserved_date === 'string' ? item.reserved_date.trim() : '';

    const noBeltRequired = isPantsItem(item) && item.noBeltRequired === true;

    return {
      ...item,
      item_code: code,
      material,
      thickness,
      reserved_note,
      reserved_date,
      ...(noBeltRequired ? { noBeltRequired: true } : { noBeltRequired: false }),
    };
  });
}

/**
 * Finds an item by `item_code` (case-insensitive) with fallback to legacy primary key `id`.
 */
export function findItemByCodeOrId(items = [], token = '') {
  const raw = String(token || '').trim();
  if (!raw || !Array.isArray(items)) return null;
  const upper = raw.toUpperCase();
  const normalizedCode = normalizeItemCode(upper);
  if (normalizedCode) {
    const byCode = items.find(
      (i) => normalizeItemCode(i?.item_code) === normalizedCode
    );
    if (byCode) return byCode;
  }
  return (
    items.find((i) => String(i?.item_code || '').toUpperCase() === upper) ||
    items.find((i) => i?.id === raw) ||
    null
  );
}

/**
 * Checks whether an item currently carries a lightweight reservation note/date marker.
 */
export function hasItemReservedMarker(item) {
  return Boolean(
    item &&
      ((typeof item.reserved_note === 'string' && item.reserved_note.trim()) ||
        (typeof item.reserved_date === 'string' && item.reserved_date.trim()))
  );
}

/**
 * Strict pants-only check: main category must be `下身` and sub-category must not be skirt-type (`裙`).
 */
export function isPantsItem(item) {
  if (!item || item.category !== '下身') return false;
  return !/裙/.test(String(item.sub_category || ''));
}

/**
 * True only when the item is a pants item with `noBeltRequired === true`.
 */
export function isNoBeltRequired(item) {
  return isPantsItem(item) && item?.noBeltRequired === true;
}

/**
 * Checks whether an item is a belt accessory (`配飾 → 皮帶` or belt naming).
 */
export function isBeltAccessoryItem(item) {
  if (!item) return false;
  const isAcc = item.category === '配飾' || item.category === '配件';
  if (!isAcc) return false;
  return (
    item.sub_category === '皮帶' ||
    /皮帶|腰帶|\bbelt\b/i.test(`${item.name || ''} ${item.sub_category || ''}`)
  );
}
