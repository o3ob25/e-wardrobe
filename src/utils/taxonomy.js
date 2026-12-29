/**
 * E-WARDROBE 2-Tier E-Commerce Wardrobe Taxonomy (繁體中文・香港書面語)
 * - 6 Main Categories + dedicated Sub-Categories
 * - Non-destructive auto-migration from legacy 5-category items (including splitting `配件` -> `袋款` / `配飾`)
 */

export const TAXONOMY_MAP = {
  外套: [
    '短外套／皮褸',
    '運動／機能外套',
    '西裝外套',
    '大衣／風衣',
    '開胸針織外套',
    '連帽／拉鍊衛衣外套',
  ],
  上衣: [
    '素色／打底 T 裇',
    '印花／造型短袖 T 裇',
    '長袖／七分袖 T 裇',
    '休閒長袖裇衫',
    '休閒短袖裇衫',
    '商務／正裝裇衫',
    'Polo 裇',
    '衛衣／連帽衛衣',
    '冷衫／針織衫',
  ],
  下身: [
    '西褲／風琴褲',
    '休閒長褲／氣球褲',
    '牛仔褲',
    '短褲／及膝褲',
    '運動棉褲',
    '工裝褲',
  ],
  鞋履: [
    '運動鞋',
    '皮鞋／靴款',
    '拖鞋／涼鞋',
  ],
  袋款: [
    '背囊',
    '斜孭袋／側孭袋',
    '手提袋／Tote Bag',
  ],
  配飾: [
    '耳機／數碼裝備',
    '眼鏡／太陽眼鏡',
    '首飾／其他配飾',
    '帽款',
    '領呔／頸巾',
    '皮帶',
    '襪款',
  ],
};

export const ITEM_CATEGORIES = Object.keys(TAXONOMY_MAP);
export const CATEGORIES = ['全部', ...ITEM_CATEGORIES];

export const SUB_CATEGORY_TO_MAIN = Object.entries(TAXONOMY_MAP).reduce(
  (acc, [main, subs]) => {
    for (const sub of subs) {
      acc[sub] = main;
    }
    return acc;
  },
  {}
);

export function getSubCategoriesForMain(mainCategory) {
  return TAXONOMY_MAP[mainCategory] || TAXONOMY_MAP['上衣'];
}

export function getDefaultSubCategory(mainCategory) {
  const subs = getSubCategoriesForMain(mainCategory);
  return subs[0] || '素色／打底 T 裇';
}

export function isValidMainCategory(category) {
  return typeof category === 'string' && Object.prototype.hasOwnProperty.call(TAXONOMY_MAP, category);
}

export function isValidSubCategory(mainCategory, subCategory) {
  if (!isValidMainCategory(mainCategory) || typeof subCategory !== 'string') return false;
  return TAXONOMY_MAP[mainCategory].includes(subCategory);
}

const BAG_KEYWORD_PATTERN =
  /背囊|背包|雙肩包|雙肩袋|書包|斜孭|斜揹|斜挎|側孭|單肩包|單肩袋|郵差袋|郵差包|胸包|腰包|手提袋|手提包|托特|帆布袋|環保袋|公事包|袋款|銀包|clutch|tote|backpack|rucksack|crossbody|messenger|sling\s*bag|shoulder\s*bag|duffel|satchel|bag\b/i;

const ACCESSORY_KEYWORD_PATTERN =
  /帽|冷帽|漁夫帽|鴨舌帽|棒球帽|cap|beanie|bucket\s*hat|領呔|領帶|頸巾|圍巾|絲巾|tie|scarf|耳機|airpods|headphone|earphone|earbud|手錶|錶|眼鏡|太陽眼鏡|墨鏡|飾物|頸鏈|項鍊|戒指|手鏈|手鍊|皮帶|腰帶|襪|長襪|短襪|中筒襪|船襪|掛飾|鑰匙扣|鎖匙扣|watch|glasses|sunglasses|belt|socks?|jewelry|necklace|ring|bracelet/i;

/**
 * Normalizes a raw main category string (handling legacy `配件` and common aliases).
 */
export function normalizeMainCategory(rawCategory, textHint = '') {
  const trimmed = String(rawCategory || '').trim();
  const hint = `${trimmed} ${textHint || ''}`.toLowerCase();

  if (isValidMainCategory(trimmed)) {
    return trimmed;
  }

  // Legacy `配件` -> intelligently split into `袋款` vs `配飾`
  if (/^(配件|accessories|accessory)$/.test(trimmed.toLowerCase())) {
    if (BAG_KEYWORD_PATTERN.test(hint) && !/耳機|airpods|headphone|領呔|領帶|帽|眼鏡/.test(hint)) {
      return '袋款';
    }
    return '配飾';
  }

  // Direct sub-category string passed in category slot
  if (SUB_CATEGORY_TO_MAIN[trimmed]) {
    return SUB_CATEGORY_TO_MAIN[trimmed];
  }

  const lower = trimmed.toLowerCase();
  if (/外套|大衣|風衣|夾克|皮褸|西裝外套|西裝褸|機能外套|衝鋒衣|風褸|羽絨|開襟衫|cardigan|jacket|coat|outer|blazer|parka|trench/.test(lower)) {
    return '外套';
  }
  if (/袋款|背囊|背包|雙肩|斜孭|斜揹|斜挎|側孭|手提袋|托特|包包|袋|bag|backpack|tote|crossbody/.test(lower)) {
    return '袋款';
  }
  if (/配飾|飾物|帽|冷帽|耳機|領呔|領帶|頸巾|圍巾|眼鏡|手錶|皮帶|腰帶|襪|長襪|短襪|中筒襪|船襪|accessory|hat|cap|beanie|tie|scarf|headphone|glasses|watch|belt|socks?/.test(lower)) {
    return '配飾';
  }
  if (/鞋履|鞋|波鞋|運動鞋|皮鞋|靴|拖鞋|涼鞋|shoe|boot|sneaker|loafer|sandal|slipper|footwear/.test(lower)) {
    return '鞋履';
  }
  if (/下身|褲|牛仔|西褲|短褲|工裝褲|棉褲|裙|trouser|pant|jean|short|slacks|denim|bottom/.test(lower)) {
    return '下身';
  }
  if (/上衣|裇衫|襯衫|t\s*裇|t\s*恤|tee|polo|衛衣|針織|冷衫|毛衣|top|shirt|knit|sweater|hoodie|sweatshirt/.test(lower)) {
    return '上衣';
  }

  // Fallback: infer from item name/hint text
  return inferMainCategoryFromText(textHint);
}

export function inferMainCategoryFromText(text = '') {
  const lower = String(text || '').toLowerCase();
  if (!lower.trim()) return '上衣';

  if (BAG_KEYWORD_PATTERN.test(lower) && !/耳機|airpods|headphone|領呔|領帶|帽/.test(lower)) {
    return '袋款';
  }
  if (ACCESSORY_KEYWORD_PATTERN.test(lower) && !/外套|裇衫|襯衫|褲|鞋|皮褸|連帽/.test(lower)) {
    return '配飾';
  }
  if (/拖鞋|涼鞋|波鞋|運動鞋|球鞋|皮鞋|馬丁|dr\.?\s*martens|靴|樂福|loafer|derby|sneaker|trainer|boot|sandal|slipper|birkenstock|salomon|new\s*balance|converse|vans/.test(lower)) {
    return '鞋履';
  }
  if (/短褲|五分褲|及膝褲|牛仔褲|工裝褲|運動棉褲|棉褲|風琴褲|西裝褲|西褲|闊腳褲|長褲|打褶褲|trouser|pants|jeans|slacks|shorts|cargo|sweatpant|jogger|denim\s*pant/.test(lower)) {
    return '下身';
  }
  if (/皮褸|皮衣|大衣|風衣|羽絨|衝鋒衣|機能外套|運動外套|track\s*jacket|西裝外套|西裝褸|suit\s*jacket|blazer|夾克|棒球褸|飛行員外套|牛仔外套|針織開襟衫|開襟衫|cardigan|coat|trench|parka|outerwear|外套/.test(lower)) {
    return '外套';
  }
  return '上衣';
}

/**
 * Normalizes a user/parser-supplied sub-category string to one of the canonical sub-categories.
 */
export function normalizeSubCategory(rawSub, mainCategory = '') {
  const trimmed = String(rawSub || '').trim();
  if (!trimmed) return '';

  // Exact match (normalizing slash style)
  const normalizedSlash = trimmed.replace(/\s*[/／]\s*/g, '／');
  if (SUB_CATEGORY_TO_MAIN[normalizedSlash]) {
    if (!mainCategory || SUB_CATEGORY_TO_MAIN[normalizedSlash] === mainCategory) {
      return normalizedSlash;
    }
  }

  const lower = normalizedSlash.toLowerCase();

  // Outer aliases
  if (/西裝外套|西裝褸|西裝|suit\s*jacket|blazer/.test(lower)) return '西裝外套';
  if (/大衣|風衣|乾濕褸|長外套|overcoat|trench|coat/.test(lower)) return '大衣／風衣';
  if (/運動.*外套|機能|衝鋒|防風|風褸|track\s*jacket|shell|anorak|windbreaker/.test(lower)) return '運動／機能外套';
  if (/開胸|開襟|開衫|cardigan/.test(lower)) return '開胸針織外套';
  if (/連帽.*拉鍊|拉鍊衛衣|衛衣外套|zip\s*hoodie/.test(lower)) return '連帽／拉鍊衛衣外套';
  if (/夾克|短外套|皮褸|皮衣|牛仔外套|棒球褸|飛行員|bomber|blouson|jacket/.test(lower)) return '短外套／皮褸';

  // Top aliases
  if (/polo/.test(lower)) return 'Polo 裇';
  if (/連帽衛衣|衛衣|帽\s*t|大學\s*t|hoodie|sweatshirt|crewneck/.test(lower)) return '衛衣／連帽衛衣';
  if (/冷衫|針織衫|針織|毛衣|麻花|knit|sweater|pullover/.test(lower)) return '冷衫／針織衫';
  if (/商務|正裝.*(裇衫|襯衫|shirt)|dress\s*shirt|formal\s*shirt/.test(lower)) return '商務／正裝裇衫';
  if (/短袖.*(裇衫|襯衫|恤衫|shirt)|short\s*sleeve\s*shirt/.test(lower)) return '休閒短袖裇衫';
  if (/長袖.*(裇衫|襯衫|恤衫|shirt)|牛津裇|牛津襯|格仔裇|oxford|裇衫|襯衫|overshirt/.test(lower)) return '休閒長袖裇衫';
  if (/七分袖|長袖.*(t\s*裇|t\s*恤|tee|t-shirt)|薄長袖|long\s*sleeve\s*tee|l\/s\s*tee/.test(lower)) return '長袖／七分袖 T 裇';
  if (/印花|造型|口袋/.test(lower) && /(t\s*裇|t\s*恤|tee|t-shirt|短袖)/.test(lower)) return '印花／造型短袖 T 裇';
  if (/素色|打底|內搭|內膽|疊穿/.test(lower) && /(t\s*裇|t\s*恤|tee|t-shirt|短袖)/.test(lower)) return '素色／打底 T 裇';

  // Bottom aliases
  if (/短褲|及膝褲|五分褲|七分褲|半褲|shorts|bermuda/.test(lower)) return '短褲／及膝褲';
  if (/牛仔|丹寧|jeans|denim/.test(lower)) return '牛仔褲';
  if (/工裝|多袋|工作褲|cargo|carpenter|work\s*pant/.test(lower)) return '工裝褲';
  if (/運動.*褲|棉褲|衛褲|縮腳褲|sweatpant|track\s*pant|jogger/.test(lower)) return '運動棉褲';
  if (/氣球褲|燈芯絨|休閒長褲|皺褶|棉質長褲|balloon|corduroy|chino/.test(lower)) return '休閒長褲／氣球褲';
  if (/西褲|西裝褲|風琴褲|雙褶|slacks|suit\s*pant|trouser/.test(lower)) return '西褲／風琴褲';

  // Shoes aliases
  if (/拖鞋|涼鞋|勃肯|sandal|slipper|slide|mule|clog|birkenstock/.test(lower)) return '拖鞋／涼鞋';
  if (/皮鞋|靴|馬丁|樂福|德比|牛津鞋|loafer|derby|boot|dr\.?\s*martens|clarks/.test(lower)) return '皮鞋／靴款';
  if (/運動鞋|波鞋|球鞋|跑鞋|帆布鞋|板鞋|sneaker|trainer|runner/.test(lower)) return '運動鞋';

  // Bags aliases
  if (/背囊|背包|雙肩|書包|backpack|rucksack/.test(lower)) return '背囊';
  if (/斜孭|斜揹|斜挎|側孭|單肩|郵差|胸包|腰包|crossbody|messenger|sling|shoulder\s*bag/.test(lower)) return '斜孭袋／側孭袋';
  if (/手提袋|手提包|托特|帆布袋|其他袋|公事包|tote|handbag|duffel|bag/.test(lower)) return '手提袋／Tote Bag';

  // Accessories aliases
  if (/帽|冷帽|漁夫帽|鴨舌帽|棒球帽|cap|beanie|hat/.test(lower)) return '帽款';
  if (/領呔|領帶|頸巾|圍巾|絲巾|tie|scarf/.test(lower)) return '領呔／頸巾';
  if (/耳機|數碼|airpods|headphone|earphone|earbud/.test(lower)) return '耳機／數碼裝備';
  if (/眼鏡|太陽眼鏡|墨鏡|鏡框|glasses|sunglasses|eyewear/.test(lower)) return '眼鏡／太陽眼鏡';
  if (/皮帶|腰帶|belt/.test(lower)) return '皮帶';
  if (/襪|長襪|短襪|中筒襪|船襪|socks?/.test(lower)) return '襪款';
  if (/首飾|飾物|戒指|頸鏈|項鍊|手錶|錶|jewelry|ring|watch/.test(lower)) return '首飾／其他配飾';

  return '';
}

/**
 * Infers the best matching `sub_category` for a given valid `mainCategory` and item metadata.
 */
export function inferSubCategoryForMain(mainCategory, item = {}) {
  const text = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;
  const lower = text.toLowerCase();

  if (mainCategory === '外套') {
    if (/西裝外套|西裝褸|suit\s*jacket|blazer|office.*jacket/.test(lower)) return '西裝外套';
    if (/開胸|針織開襟|開襟衫|開衫|cardigan/.test(lower)) return '開胸針織外套';
    if (/連帽拉鍊外套|拉鍊衛衣|衛衣外套|zip\s*hoodie/.test(lower)) return '連帽／拉鍊衛衣外套';
    if (/大衣|風衣|乾濕褸|長褸|overcoat|trench|mac\s*coat|balmacaan|wool\s*coat/.test(lower)) return '大衣／風衣';
    if (/運動外套|運動拉鍊|拉鍊運動|track\s*jacket|track\s*top|機能|衝鋒|防風|風褸|shell|anorak|windbreaker|gore-?tex|arc'?teryx|salomon|adidas.*外套/.test(lower)) {
      return '運動／機能外套';
    }
    return '短外套／皮褸';
  }

  if (mainCategory === '上衣') {
    if (/\bpolo\b|polo\s*裇|polo\s*衫|保羅衫/.test(lower)) return 'Polo 裇';
    if (/針織|冷衫|毛衣|麻花|knit|sweater|pullover|cardigan/.test(lower)) return '冷衫／針織衫';
    if (/連帽衛衣|衛衣|帽\s*t|大學\s*t|hoodie|sweatshirt|crewneck\s*sweat/.test(lower) && !/裇衫|襯衫|shirt/.test(lower)) {
      return '衛衣／連帽衛衣';
    }
    // Check button-down shirts before Tees (strip `t-shirt` first)
    const noTshirt = lower.replace(/t-shirt/gi, '');
    if (/裇衫|襯衫|恤衫|oxford|牛津|overshirt|cpo|\bshirt\b/.test(noTshirt)) {
      if (/正裝裇|商務裇|西裝裇|dress\s*shirt|formal\s*shirt/.test(noTshirt) && !/格仔|格紋|牛津|oxford|牛仔|oversize|寬鬆|連帽|工裝|機能|休閒/.test(noTshirt)) {
        return '商務／正裝裇衫';
      }
      if (/短袖|short\s*sleeve|s\/s\s*shirt|古巴領|camp\s*collar/.test(noTshirt)) {
        return '休閒短袖裇衫';
      }
      return '休閒長袖裇衫';
    }
    if (/七分袖|長袖|long\s*sleeve|l\/s/.test(lower)) {
      return '長袖／七分袖 T 裇';
    }
    if (/半拉鍊|翻領|印花|圖案|口袋|學院風|brooklyn|iab|ny\s*印花|貓/.test(lower)) {
      return '印花／造型短袖 T 裇';
    }
    if (/純棉圓領|疊穿圓領|華夫格|素色|打底|內搭|內膽|基本款|撞色反摺袖/.test(lower)) {
      return '素色／打底 T 裇';
    }
    if (/(^|[\s/／\-\u4e00-\u9fff])(tee|t-shirt|t恤|t裇)(?=$|[\s/／\-\u4e00-\u9fff])|短袖|背心/.test(lower)) {
      return '印花／造型短袖 T 裇';
    }
    return '休閒長袖裇衫';
  }

  if (mainCategory === '下身') {
    if (/短褲|及膝褲|五分褲|七分褲|半褲|shorts|bermuda/.test(lower)) return '短褲／及膝褲';
    if (/牛仔|丹寧|jeans|denim/.test(lower)) return '牛仔褲';
    if (/工裝|工作褲|多袋|cargo|carpenter|fatigue|work\s*pant|dickies|carhartt/.test(lower)) return '工裝褲';
    if (/運動.*褲|衛褲|縮腳|sweatpant|track\s*pant|jogger|fleece\s*pant/.test(lower)) return '運動棉褲';
    if (/slacks|suit|西褲|西裝褲|風琴褲|雙褶|plaid check elastic-waist pants/.test(lower)) {
      return '西褲／風琴褲';
    }
    return '休閒長褲／氣球褲';
  }

  if (mainCategory === '鞋履') {
    if (/拖鞋|涼鞋|勃肯|sandal|slipper|slide|mule|clog|birkenstock|crocs/.test(lower)) return '拖鞋／涼鞋';
    if (/皮鞋|靴|馬丁|樂福|德比|牛津鞋|loafer|derby|boot|dr\.?\s*martens|clarks|chelsea|timberland/.test(lower)) {
      return '皮鞋／靴款';
    }
    return '運動鞋';
  }

  if (mainCategory === '袋款') {
    if (/背囊|背包|雙肩|書包|backpack|rucksack/.test(lower)) return '背囊';
    if (/斜孭|斜揹|斜挎|側孭|單肩|郵差|胸包|腰包|crossbody|messenger|sling|shoulder\s*bag|satchel/.test(lower)) {
      return '斜孭袋／側孭袋';
    }
    return '手提袋／Tote Bag';
  }

  if (mainCategory === '配飾') {
    if (/帽|冷帽|漁夫帽|鴨舌帽|棒球帽|cap|beanie|bucket\s*hat|hat/.test(lower)) return '帽款';
    if (/領呔|領帶|頸巾|圍巾|絲巾|tie|scarf/.test(lower)) return '領呔／頸巾';
    if (/耳機|數碼|airpods|earpods|headphone|earphone|earbud|相機|camera/.test(lower)) return '耳機／數碼裝備';
    if (/眼鏡|太陽眼鏡|墨鏡|鏡框|glasses|sunglasses|eyewear/.test(lower)) return '眼鏡／太陽眼鏡';
    if (/皮帶|腰帶|belt/.test(lower)) return '皮帶';
    if (/襪|長襪|短襪|中筒襪|船襪|socks?/.test(lower)) return '襪款';
    return '首飾／其他配飾';
  }

  return getDefaultSubCategory(mainCategory);
}

/**
 * Computes canonical `{ category, sub_category }` for any item (new or legacy).
 * Preserves valid existing 2-tier assignments; heals legacy `配件` or missing `sub_category`.
 */
export function inferTaxonomyForItem(item = {}) {
  const hint = `${item.brand || ''} ${item.name || ''} ${item.fit || ''} ${(item.tags || []).join(' ')}`;

  // If item already has valid main + valid matching sub_category, preserve untouched!
  if (isValidMainCategory(item.category) && isValidSubCategory(item.category, item.sub_category)) {
    return {
      category: item.category,
      sub_category: item.sub_category,
    };
  }

  // Otherwise determine canonical main category first
  let mainCategory = normalizeMainCategory(item.category, hint);

  // If an explicit sub_category was provided, try normalizing it
  // Note: legacy ambiguous categories (`短袖 T 裇`, `西褲／休閒長褲`, `眼鏡／飾物`) fall through
  // to `inferSubCategoryForMain` so they split accurately into v1.0.0 sub-categories!
  const rawSub = item.sub_category || item.subCategory || '';
  const AMBIGUOUS_LEGACY_SUBS = new Set(['短袖 T 裇', '西褲／休閒長褲', '眼鏡／飾物']);
  if (rawSub && !AMBIGUOUS_LEGACY_SUBS.has(String(rawSub).trim())) {
    const normalizedSub = normalizeSubCategory(rawSub, mainCategory);
    if (normalizedSub && SUB_CATEGORY_TO_MAIN[normalizedSub]) {
      // If legacy item had `配件` (or invalid main) and sub maps cleanly to `袋款` or `配飾`, align main!
      if (!isValidMainCategory(item.category)) {
        mainCategory = SUB_CATEGORY_TO_MAIN[normalizedSub];
      }
      if (isValidSubCategory(mainCategory, normalizedSub)) {
        return {
          category: mainCategory,
          sub_category: normalizedSub,
        };
      }
    }
  }

  // Infer sub_category from keywords within the resolved mainCategory
  const subCategory = inferSubCategoryForMain(mainCategory, item);
  return {
    category: mainCategory,
    sub_category: subCategory,
  };
}

/**
 * Ensures a single item has valid 2-tier `{ category, sub_category }`.
 */
export function ensureItemTaxonomy(item) {
  if (!item || typeof item !== 'object') return item;
  const { category, sub_category } = inferTaxonomyForItem(item);
  if (item.category === category && item.sub_category === sub_category) {
    return item;
  }
  return {
    ...item,
    category,
    sub_category,
  };
}

/**
 * Migrates an array of existing wardrobe items to the 2-tier taxonomy.
 * Non-destructive: only updates items missing a valid `category` (e.g. legacy `配件`) or `sub_category`.
 */
export function migrateItemsTaxonomy(items) {
  if (!Array.isArray(items)) return { items: [], migratedCount: 0 };
  let migratedCount = 0;
  const migrated = items.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const next = ensureItemTaxonomy(item);
    if (next !== item) {
      migratedCount++;
    }
    return next;
  });
  return { items: migrated, migratedCount };
}
