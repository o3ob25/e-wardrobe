/**
 * Seasonal Wardrobe Management & Hong Kong Summer Styling Helpers
 * - Multi-select item seasons: ☀️ 夏, 🍂 春秋, ❄️ 冬, ♾️ 四季
 * - Non-destructive auto-backfill for all existing wardrobe items
 * - Shorts detection for 175cm mannequin knee-length scaling
 * - Breathable summer light-layer detection for HK AC indoor mode
 */

export const SEASON_OPTIONS = [
  { id: 'summer', label: '☀️ 夏', shortLabel: '☀️夏' },
  { id: 'spring_autumn', label: '🍂 春秋', shortLabel: '🍂春秋' },
  { id: 'winter', label: '❄️ 冬', shortLabel: '❄️冬' },
  { id: 'all_season', label: '♾️ 四季', shortLabel: '♾️四季' },
];

export const VALID_SEASON_IDS = new Set(SEASON_OPTIONS.map((s) => s.id));

export const WARDROBE_SEASON_MODES = [
  { id: 'all', label: '全部' },
  { id: 'summer', label: '☀️ 夏天模式' },
  { id: 'autumn_winter', label: '🍂 秋冬模式' },
];

export const VALID_SEASON_MODES = new Set(WARDROBE_SEASON_MODES.map((m) => m.id));

const SHORTS_PATTERN = /短褲|shorts|五分褲|半褲|bermuda|七分褲/i;
const BASIC_TEE_PATTERN = /(^|\s)(tee|t-shirt|t恤|短袖tee|素tee|圓領tee|白tee|黑tee)(\s|$)|t恤|t-shirt|短袖上衣|短袖/i;
const SHORT_SLEEVE_TEE_PATTERN =
  /(^|[\s/／\-\u4e00-\u9fff])(tee|t-shirt|t恤)(?=$|[\s/／\-\u4e00-\u9fff])|短袖\s*tee|圓領短袖|印花短袖|短袖上衣|素色打底|打底衣/i;
const LONG_SLEEVE_PATTERN = /長袖|long\s*sleeve|l\/s/i;
const BUTTON_SHIRT_EXCLUDE_PATTERN = /裇衫|襯衫|oxford|牛津|overshirt|polo|開衫|cardigan/i;
const HEAVY_FALL_WINTER_PATTERN =
  /皮褸|皮革|leather|西裝外套|西裝褸|suit jacket|blazer|大衣|羽絨|棉服|風衣|毛衣|針織|冷衫|knit|sweater|cardigan|pullover|衛衣|hoodie|長袖連帽|運動外套|track jacket/i;
const ULTRA_LIGHT_OUTER_PATTERN =
  /防曬|亞麻|linen|薄襯衫外套|薄外搭|薄風褸|輕薄外套|mesh|網眼|夏/i;

/**
 * Checks whether a bottom garment is shorts (for 175cm mannequin knee-length proportion
 * and 18–26°C transitional "上長下短" candidate inclusion).
 */
export function isShortsItem(item) {
  if (!item || item.category !== '下身') return false;
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  return SHORTS_PATTERN.test(text);
}

/**
 * Checks whether a top garment is a short-sleeve Tee / base Tee (allowed in 14–24°C
 * base-layer candidate pool even when its nominal tempRange is 23–33°C / summer).
 */
export function isShortSleeveTeeItem(item) {
  if (!item || item.category !== '上衣') return false;
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  if (HEAVY_FALL_WINTER_PATTERN.test(text)) return false;
  if (BUTTON_SHIRT_EXCLUDE_PATTERN.test(text)) return false;
  if (LONG_SLEEVE_PATTERN.test(text)) return false;
  if (/背心|tank|無袖/i.test(text)) return false;
  // Strip `t-shirt` before checking generic `shirt` so button-down shirts are excluded
  const stripped = text.replace(/t-shirt/gi, '');
  if (/\bshirt\b/i.test(stripped)) return false;
  return SHORT_SLEEVE_TEE_PATTERN.test(text);
}

/**
 * Checks whether a top garment qualifies as an inner Base Layer (短袖 Tee、素色打底衣、薄長袖 Tee).
 */
export function isBaseLayerTopItem(item) {
  if (!item || item.category !== '上衣') return false;
  if (isShortSleeveTeeItem(item)) return true;
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  if (HEAVY_FALL_WINTER_PATTERN.test(text) || BUTTON_SHIRT_EXCLUDE_PATTERN.test(text)) {
    return false;
  }
  return /打底|薄長袖|長袖\s*tee|long\s*sleeve\s*tee|l\/s\s*tee/i.test(text);
}

/**
 * Checks whether an item works as a breathable thin outer / shirt layer for HK summer AC indoors.
 */
export function isLightSummerLayerItem(item) {
  if (!item) return false;
  const text = `${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  if (/皮褸|皮革|leather|羽絨|大衣|羊毛|wool|冷衫|針織|麻花|knit|sweater|衛衣|西裝外套|suit jacket|blazer/i.test(text)) {
    return false;
  }
  if (item.category === '外套') {
    return /overshirt|襯衫外套|薄|防曬|亞麻|linen|輕薄|風褸|尼龍|nylon|夏/i.test(text);
  }
  if (item.category === '上衣') {
    return /oxford|裇衫|襯衫|shirt|overshirt|格仔/i.test(text) && !/短袖|tee|t恤|背心/i.test(text);
  }
  return false;
}

/**
 * Infers sensible default seasons for existing or newly created items:
 * - 鞋履、袋/配件、基本款 Tee -> ♾️ 四季
 * - 短褲 / 背心 -> ☀️ 夏
 * - 厚外套、西裝、皮褸、針織 / 冷衫 -> 🍂 春秋 + ❄️ 冬
 * - 薄裇衫與一般長褲 -> ☀️ 夏 + 🍂 春秋
 */
export function inferDefaultSeasons(item) {
  if (!item) return ['all_season'];

  const category = item.category || '';
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${item.tempRange || ''} ${(item.tags || []).join(' ')}`;

  // Shoes & accessories / bags -> all_season
  if (category === '鞋履' || category === '配件') {
    return ['all_season'];
  }

  // Shorts -> summer
  if (isShortsItem(item)) {
    return ['summer'];
  }

  // Sleeveless tank tops -> summer
  if (category === '上衣' && /背心|tank|無袖/i.test(text)) {
    return ['summer'];
  }

  // Basic Tees -> all_season (as requested)
  if (category === '上衣' && BASIC_TEE_PATTERN.test(text) && !/針織|冷衫|knit|毛衣/i.test(text)) {
    return ['all_season'];
  }

  // Heavy outerwear, suit jackets, leather jackets, knits/sweaters -> spring_autumn + winter
  if (category === '外套') {
    if (ULTRA_LIGHT_OUTER_PATTERN.test(text) && !/皮褸|西裝|羽絨|大衣/i.test(text)) {
      return ['summer', 'spring_autumn'];
    }
    return ['spring_autumn', 'winter'];
  }

  if (HEAVY_FALL_WINTER_PATTERN.test(text)) {
    return ['spring_autumn', 'winter'];
  }

  // Light shirts & everyday trousers -> summer + spring_autumn
  if (category === '上衣' || category === '下身') {
    return ['summer', 'spring_autumn'];
  }

  return ['all_season'];
}

/**
 * Non-destructively ensures an item has a valid non-empty `seasons` array.
 * Existing user-configured `seasons` are always preserved.
 */
export function ensureItemSeasons(item) {
  if (!item || typeof item !== 'object') return item;
  if (Array.isArray(item.seasons)) {
    const cleaned = Array.from(new Set(item.seasons.filter((s) => VALID_SEASON_IDS.has(s))));
    if (cleaned.length > 0) {
      return cleaned.length === item.seasons.length ? item : { ...item, seasons: cleaned };
    }
  }
  return {
    ...item,
    seasons: inferDefaultSeasons(item),
  };
}

export function ensureItemsHaveSeasons(items) {
  if (!Array.isArray(items)) return [];
  return items.map(ensureItemSeasons);
}

/**
 * Multi-select pill toggle helper:
 * - Selecting `all_season` sets `['all_season']` (or falls back if clicked while sole selection)
 * - Selecting a specific season removes `all_season` and toggles that season (never empty)
 */
export function toggleSeasonSelection(currentSeasons, clickedId) {
  const curr = Array.isArray(currentSeasons)
    ? currentSeasons.filter((s) => VALID_SEASON_IDS.has(s))
    : [];

  if (clickedId === 'all_season') {
    return ['all_season'];
  }

  const withoutAll = curr.filter((s) => s !== 'all_season');
  if (withoutAll.includes(clickedId)) {
    const next = withoutAll.filter((s) => s !== clickedId);
    return next.length > 0 ? next : [clickedId];
  }
  return [...withoutAll, clickedId];
}

/**
 * Checks whether an item should appear under the active Wardrobe Season Mode:
 * - 'all': show everything
 * - 'summer' (☀️ 夏天模式): show only `summer` & `all_season` items (hides heavy winter gear)
 * - 'autumn_winter' (🍂 秋冬模式): show `spring_autumn`, `winter`, and `all_season` items
 */
export function itemMatchesSeasonMode(item, seasonMode = 'all') {
  if (!seasonMode || seasonMode === 'all') return true;
  const seasons = ensureItemSeasons(item)?.seasons || ['all_season'];
  if (seasons.includes('all_season')) return true;
  if (seasonMode === 'summer') {
    return seasons.includes('summer');
  }
  if (seasonMode === 'autumn_winter') {
    return seasons.includes('spring_autumn') || seasons.includes('winter');
  }
  return true;
}

export function formatItemSeasonLabels(item) {
  const seasons = ensureItemSeasons(item)?.seasons || ['all_season'];
  return SEASON_OPTIONS.filter((opt) => seasons.includes(opt.id)).map((opt) => opt.shortLabel);
}
