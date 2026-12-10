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
  { id: 'summer', label: '☀️ 夏天衣櫃' },
  { id: 'autumn_winter', label: '❄️ 秋冬衣櫃' },
];

export const VALID_SEASON_MODES = new Set(WARDROBE_SEASON_MODES.map((m) => m.id));

export const WARDROBE_BIN_OPTIONS = [
  { id: 'summer', label: '☀️ 夏天衣櫃', shortLabel: '☀️ 夏天' },
  { id: 'autumn_winter', label: '❄️ 秋冬衣櫃', shortLabel: '❄️ 秋冬' },
  { id: 'both', label: '♾️ 四季通用', shortLabel: '∞ 四季' },
];

export const VALID_WARDROBE_BINS = new Set(WARDROBE_BIN_OPTIONS.map((b) => b.id));

const SHORTS_PATTERN = /短褲|shorts|五分褲|及膝褲|半褲|bermuda|七分褲/i;
const BASIC_TEE_PATTERN = /(^|\s)(tee|t-shirt|t恤|t裇|短袖tee|素tee|圓領tee|白tee|黑tee)(\s|$)|t恤|t裇|t-shirt|短袖上衣|短袖/i;
const SHORT_SLEEVE_TEE_PATTERN =
  /(^|[\s/／\-\u4e00-\u9fff])(tee|t-shirt|t恤|t裇)(?=$|[\s/／\-\u4e00-\u9fff])|短袖\s*tee|短袖\s*t\s*裇|圓領短袖|印花短袖|短袖上衣|素色打底|打底衣/i;
const LONG_SLEEVE_PATTERN = /長袖|long\s*sleeve|l\/s/i;
const BUTTON_SHIRT_EXCLUDE_PATTERN = /裇衫|襯衫|oxford|牛津|overshirt|polo|開襟|開衫|cardigan/i;
const HEAVY_FALL_WINTER_PATTERN =
  /皮褸|皮革|leather|西裝外套|西裝褸|suit jacket|blazer|大衣|羽絨|棉服|風衣|毛衣|針織|冷衫|knit|sweater|cardigan|pullover|衛衣|hoodie|長袖連帽|運動外套|track jacket/i;
const ULTRA_LIGHT_OUTER_PATTERN =
  /防曬|亞麻|linen|薄裇衫外套|薄襯衫外套|薄外搭|薄風褸|輕薄外套|mesh|網眼|夏/i;

export const AUTUMN_WINTER_ACCESSORY_PATTERN =
  /beanie|冷帽|毛帽|針織帽|毛線帽|毛冷帽|羊毛帽|保暖帽|knit\s*(cap|hat)|wool\s*(cap|hat)|頸巾|圍巾|scarf|muffler|手套|gloves?|mittens?|耳罩|earmuffs?|balaclava|脖套|snood/i;

/**
 * Checks whether an accessory item is made of autumn/winter or cold-weather material
 * (e.g. Beanie, knit hat, scarf, gloves) so it defaults to ❄️ 秋冬衣櫃 and stays out
 * of summer recommendations unless manually overridden by the user.
 */
export function isAutumnWinterAccessoryItem(item) {
  if (!item || (item.category !== '配飾' && item.category !== '配件')) {
    return false;
  }
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${item.tempRange || ''} ${(item.tags || []).join(' ')}`;
  return AUTUMN_WINTER_ACCESSORY_PATTERN.test(text);
}

/**
 * Checks whether a bottom garment is shorts (for 175cm mannequin knee-length proportion
 * and 18–26°C transitional "上長下短" candidate inclusion).
 */
export function isShortsItem(item) {
  if (!item || item.category !== '下身') return false;
  if (item.sub_category === '短褲／及膝褲') return true;
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  return SHORTS_PATTERN.test(text);
}

/**
 * Checks whether a top garment is a short-sleeve Tee / base Tee (allowed in 14–24°C
 * base-layer candidate pool even when its nominal tempRange is 23–33°C / summer).
 */
export function isShortSleeveTeeItem(item) {
  if (!item || item.category !== '上衣') return false;
  if (
    item.sub_category === '素色／打底 T 裇' ||
    item.sub_category === '印花／造型短袖 T 裇' ||
    item.sub_category === '短袖 T 裇'
  ) {
    return true;
  }
  if (
    item.sub_category &&
    [
      '長袖／七分袖 T 裇',
      '長袖 T 裇',
      '休閒短袖裇衫',
      '休閒長袖裇衫',
      '商務／正裝裇衫',
      '短袖裇衫',
      '長袖裇衫',
      'Polo 裇',
      '衛衣／連帽衛衣',
      '連帽衛衣／衛衣',
      '冷衫／針織衫',
      '針織衫／毛衣',
    ].includes(item.sub_category)
  ) {
    return false;
  }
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
 * Checks whether a top garment qualifies as an inner Base Layer (素色／打底 T 裇、長袖／七分袖 T 裇).
 */
export function isBaseLayerTopItem(item) {
  if (!item || item.category !== '上衣') return false;
  if (
    item.sub_category === '素色／打底 T 裇' ||
    item.sub_category === '長袖／七分袖 T 裇' ||
    item.sub_category === '短袖 T 裇' ||
    item.sub_category === '長袖 T 裇'
  ) {
    return true;
  }
  if (item.sub_category === '印花／造型短袖 T 裇') {
    const text = `${item.name || ''} ${item.fit || ''}`;
    return !/半拉鍊|翻領/i.test(text);
  }
  if (
    item.sub_category &&
    [
      '休閒短袖裇衫',
      '休閒長袖裇衫',
      '商務／正裝裇衫',
      '短袖裇衫',
      '長袖裇衫',
      'Polo 裇',
      '衛衣／連帽衛衣',
      '連帽衛衣／衛衣',
      '冷衫／針織衫',
      '針織衫／毛衣',
    ].includes(item.sub_category)
  ) {
    return false;
  }
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  if (HEAVY_FALL_WINTER_PATTERN.test(text) || BUTTON_SHIRT_EXCLUDE_PATTERN.test(text)) {
    return false;
  }
  return /打底|薄長袖|長袖\s*(tee|t\s*裇|t\s*恤)|long\s*sleeve\s*tee|l\/s\s*tee/i.test(text);
}

/**
 * Checks whether an item works as a breathable thin outer / shirt layer for HK summer AC indoors.
 */
export function isLightSummerLayerItem(item) {
  if (!item) return false;
  if (
    item.category === '上衣' &&
    (item.sub_category === '休閒長袖裇衫' || item.sub_category === '長袖裇衫')
  ) {
    const text = `${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
    return !/厚|絨|法蘭絨|flannel|燈芯絨|corduroy/i.test(text);
  }
  const text = `${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  if (/皮褸|皮革|leather|羽絨|大衣|羊毛|wool|冷衫|針織|麻花|knit|sweater|衛衣|西裝外套|suit jacket|blazer/i.test(text)) {
    return false;
  }
  if (item.category === '外套') {
    return /overshirt|裇衫外套|襯衫外套|薄|防曬|亞麻|linen|輕薄|風褸|尼龍|nylon|夏/i.test(text);
  }
  if (item.category === '上衣') {
    return /oxford|裇衫|襯衫|shirt|overshirt|格仔/i.test(text) && !/短袖|tee|t恤|t裇|背心/i.test(text);
  }
  return false;
}

/**
 * Infers sensible default seasons for existing or newly created items:
 * - 鞋履（拖鞋／涼鞋除外）、袋款、配飾、基本款 T 裇 -> ♾️ 四季
 * - 短褲／及膝褲、短袖裇衫、拖鞋／涼鞋、背心 -> ☀️ 夏
 * - 厚外套、西裝、皮褸、針織／毛衣、連帽衛衣 -> 🍂 春秋 + ❄️ 冬
 * - 長袖裇衫、Polo 裇與一般長褲 -> ☀️ 夏 + 🍂 春秋
 */
export function inferDefaultSeasons(item) {
  if (!item) return ['all_season'];

  const category = item.category || '';
  const sub = item.sub_category || '';
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${item.tempRange || ''} ${(item.tags || []).join(' ')}`;

  // Shoes: sandals/slippers -> summer; others -> all_season
  if (category === '鞋履') {
    if (sub === '拖鞋／涼鞋' || /拖鞋|涼鞋|sandal|slipper/i.test(text)) {
      return ['summer'];
    }
    return ['all_season'];
  }

  // Bags & Accessories -> cold-weather accessories (Beanie/scarf/gloves) -> autumn_winter; others -> all_season
  if (category === '袋款') {
    return ['all_season'];
  }
  if (category === '配飾' || category === '配件') {
    return isAutumnWinterAccessoryItem(item) ? ['spring_autumn', 'winter'] : ['all_season'];
  }

  // Shorts -> summer
  if (isShortsItem(item)) {
    return ['summer'];
  }

  // Short-sleeve shirt or sleeveless tank -> summer
  if (
    category === '上衣' &&
    (sub === '休閒短袖裇衫' || sub === '短袖裇衫' || /背心|tank|無袖/i.test(text))
  ) {
    return ['summer'];
  }

  // Basic Tees -> all_season (as requested)
  if (
    category === '上衣' &&
    (sub === '素色／打底 T 裇' ||
      sub === '印花／造型短袖 T 裇' ||
      sub === '長袖／七分袖 T 裇' ||
      sub === '短袖 T 裇' ||
      sub === '長袖 T 裇' ||
      (BASIC_TEE_PATTERN.test(text) && !/針織|冷衫|knit|毛衣|衛衣/i.test(text)))
  ) {
    return ['all_season'];
  }

  // Heavy outerwear, suit jackets, leather jackets, knits/sweaters, hoodies -> spring_autumn + winter
  if (category === '外套') {
    if (ULTRA_LIGHT_OUTER_PATTERN.test(text) && !/皮褸|西裝|羽絨|大衣/i.test(text)) {
      return ['summer', 'spring_autumn'];
    }
    return ['spring_autumn', 'winter'];
  }

  if (
    sub === '冷衫／針織衫' ||
    sub === '針織衫／毛衣' ||
    sub === '衛衣／連帽衛衣' ||
    sub === '連帽衛衣／衛衣' ||
    HEAVY_FALL_WINTER_PATTERN.test(text)
  ) {
    return ['spring_autumn', 'winter'];
  }

  // Light shirts, Polo, & everyday trousers -> summer + spring_autumn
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
 * Checks whether an item is a short-sleeve top (短袖 T 裇、短袖裇衫、短袖 Polo、背心)
 * for default ☀️ 夏天衣櫃 physical wardrobe binning.
 */
export function isShortSleeveTopItem(item) {
  if (!item || item.category !== '上衣') return false;
  if (
    item.sub_category === '素色／打底 T 裇' ||
    item.sub_category === '印花／造型短袖 T 裇' ||
    item.sub_category === '休閒短袖裇衫' ||
    item.sub_category === '短袖 T 裇' ||
    item.sub_category === '短袖裇衫'
  ) {
    return true;
  }
  if (
    item.sub_category &&
    [
      '長袖／七分袖 T 裇',
      '長袖 T 裇',
      '休閒長袖裇衫',
      '商務／正裝裇衫',
      '長袖裇衫',
      '衛衣／連帽衛衣',
      '連帽衛衣／衛衣',
      '冷衫／針織衫',
      '針織衫／毛衣',
    ].includes(item.sub_category)
  ) {
    return false;
  }
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  if (LONG_SLEEVE_PATTERN.test(text) || HEAVY_FALL_WINTER_PATTERN.test(text)) {
    return false;
  }
  if (item.sub_category === 'Polo 裇') {
    return true;
  }
  if (isShortSleeveTeeItem(item)) return true;
  return /背心|tank|無袖/i.test(text);
}

/**
 * Infers the default physical seasonal closet bin for an item when no manual override is set:
 * - 短袖上衣、短褲、拖鞋／涼鞋 -> 'summer' (☀️ 夏天衣櫃)
 * - 外套、長袖上衣、衛衣、針織／毛衣、冬季配飾／刷毛長褲 -> 'autumn_winter' (❄️ 秋冬衣櫃)
 * - 一般長褲、鞋履、袋款及常用配飾 -> 'both' (♾️ 四季通用)
 */
export function inferDefaultWardrobeBin(item) {
  if (!item) return 'both';
  const category = item.category || '';
  const sub = item.sub_category || '';
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${item.tempRange || ''} ${(item.tags || []).join(' ')}`;

  if (category === '外套') {
    return 'autumn_winter';
  }
  if (category === '上衣') {
    if (sub === '素色／打底 T 裇') return 'both';
    return isShortSleeveTopItem(item) ? 'summer' : 'autumn_winter';
  }
  if (category === '下身') {
    if (isShortsItem(item)) return 'summer';
    return /刷毛|加絨|燈芯絨|羊絨|corduroy|fleece|厚絨/i.test(text) ? 'autumn_winter' : 'both';
  }
  if (category === '鞋履') {
    if (sub === '拖鞋／涼鞋' || /拖鞋|涼鞋|sandal|slipper/i.test(text)) {
      return 'summer';
    }
    return 'both';
  }
  if (category === '袋款') {
    return 'both';
  }
  if (category === '配飾' || category === '配件') {
    return isAutumnWinterAccessoryItem(item) ? 'autumn_winter' : 'both';
  }
  return 'both';
}

/**
 * Clears all manual `wardrobeBin` overrides and recalculates `seasons` from the latest
 * default seasonal binning rules so the entire closet is cleanly re-organized.
 */
export function resetItemsToDefaultWardrobeBins(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const { wardrobeBin: _removed, ...rest } = item;
    const defaultBin = inferDefaultWardrobeBin(rest);
    return {
      ...rest,
      seasons: syncSeasonsForWardrobeBin(defaultBin),
    };
  });
}

export function hasManualWardrobeBinOverride(item) {
  return Boolean(item?.wardrobeBin && VALID_WARDROBE_BINS.has(item.wardrobeBin));
}

export function getItemWardrobeBin(item) {
  if (hasManualWardrobeBinOverride(item)) {
    return item.wardrobeBin;
  }
  return inferDefaultWardrobeBin(item);
}

export function getWardrobeBinMeta(binId) {
  return (
    WARDROBE_BIN_OPTIONS.find((opt) => opt.id === binId) ||
    WARDROBE_BIN_OPTIONS[2]
  );
}

export function getNextToggledWardrobeBin(item, activeSeasonMode = 'all') {
  const curr = getItemWardrobeBin(item);
  if (curr === 'summer') return 'autumn_winter';
  if (curr === 'autumn_winter') return 'summer';
  return activeSeasonMode === 'summer' ? 'autumn_winter' : 'summer';
}

export function syncSeasonsForWardrobeBin(binId) {
  if (binId === 'summer') return ['summer'];
  if (binId === 'autumn_winter') return ['spring_autumn', 'winter'];
  return ['all_season'];
}

/**
 * Checks whether an item should appear under the active Wardrobe Season Mode:
 * - 'all': show everything
 * - 'summer' (☀️ 夏天衣櫃): show items belonging to `summer` or `both`
 * - 'autumn_winter' (❄️ 秋冬衣櫃): show items belonging to `autumn_winter` or `both`
 */
export function itemMatchesSeasonMode(item, seasonMode = 'all') {
  if (!seasonMode || seasonMode === 'all') return true;
  const bin = getItemWardrobeBin(item);
  if (bin === 'both') return true;
  if (seasonMode === 'summer') {
    return bin === 'summer';
  }
  if (seasonMode === 'autumn_winter') {
    return bin === 'autumn_winter';
  }
  return true;
}

export function filterItemsByStrictSeasonMode(
  items = [],
  seasonMode = 'all',
  pinnedItemIds = []
) {
  if (!Array.isArray(items)) return [];
  if (!seasonMode || seasonMode === 'all') return items.filter(Boolean);
  const pinnedSet = new Set(pinnedItemIds || []);
  return items.filter(
    (item) => Boolean(item) && (pinnedSet.has(item.id) || itemMatchesSeasonMode(item, seasonMode))
  );
}

export function formatItemSeasonLabels(item) {
  const seasons = ensureItemSeasons(item)?.seasons || ['all_season'];
  return SEASON_OPTIONS.filter((opt) => seasons.includes(opt.id)).map((opt) => opt.shortLabel);
}
