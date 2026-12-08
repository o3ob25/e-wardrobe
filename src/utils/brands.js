/**
 * Brand / Company field helpers & one-time existing item name -> (brand, name) splitter.
 * - Extracts recognized brand names when `item.brand` is empty
 * - Leaves unidentifiable names (e.g. "Brooklyn 1898 復古做舊印花短袖 Tee") completely untouched
 */

// Ordered longest-first so compound brands match before shorter root names
const KNOWN_BRAND_ENTRIES = [
  { canonical: 'Musinsa Standard', pattern: 'musinsa\\s+standard', allowEmbedded: true },
  { canonical: 'Adidas Originals', pattern: 'adidas\\s+originals', allowEmbedded: true },
  { canonical: 'WORK ON BODY OFF', pattern: 'work\\s+on\\s+body\\s+off', allowEmbedded: false },
  { canonical: 'Polo Ralph Lauren', pattern: 'polo\\s+ralph\\s+lauren', allowEmbedded: true },
  { canonical: 'UNTAPPED STUDIO', pattern: 'untapped\\s+studio', allowEmbedded: false },
  { canonical: 'Maison Margiela', pattern: 'maison\\s+margiela', allowEmbedded: false },
  { canonical: 'Studio Nicholson', pattern: 'studio\\s+nicholson', allowEmbedded: false },
  { canonical: 'The North Face', pattern: 'the\\s+north\\s+face', allowEmbedded: true },
  { canonical: 'Standard Error', pattern: 'standard\\s*error', allowEmbedded: true },
  { canonical: 'Maison Kitsune', pattern: 'maison\\s+kitsun[eé]', allowEmbedded: false },
  { canonical: 'Tommy Hilfiger', pattern: 'tommy\\s+hilfiger', allowEmbedded: false },
  { canonical: 'Andersson Bell', pattern: 'andersson\\s+bell', allowEmbedded: false },
  { canonical: 'Mardi Mercredi', pattern: 'mardi\\s+mercredi', allowEmbedded: false },
  { canonical: 'Thisisneverthat', pattern: 'thisisneverthat', allowEmbedded: false },
  { canonical: 'DIMITRI BLACK', pattern: 'dimitri\\s+black', allowEmbedded: false },
  { canonical: 'Ralph Lauren', pattern: 'ralph\\s+lauren', allowEmbedded: true },
  { canonical: 'Acne Studios', pattern: 'acne\\s+studios', allowEmbedded: false },
  { canonical: 'Calvin Klein', pattern: 'calvin\\s+klein', allowEmbedded: false },
  { canonical: 'Carhartt WIP', pattern: 'carhartt\\s+wip', allowEmbedded: true },
  { canonical: 'Fear of God', pattern: 'fear\\s+of\\s+god', allowEmbedded: false },
  { canonical: 'Dr. Martens', pattern: 'dr\\.?\\s*martens', allowEmbedded: true },
  { canonical: 'New Balance', pattern: 'new\\s+balance', allowEmbedded: true },
  { canonical: 'Birkenstock', pattern: 'birkenstock', allowEmbedded: true },
  { canonical: 'Our Legacy', pattern: 'our\\s+legacy', allowEmbedded: false },
  { canonical: 'Ader Error', pattern: 'ader\\s*error', allowEmbedded: true },
  { canonical: 'Timberland', pattern: 'timberland', allowEmbedded: true },
  { canonical: 'Partimento', pattern: 'partimento', allowEmbedded: false },
  { canonical: 'Codegraphy', pattern: 'codegraphy', allowEmbedded: false },
  { canonical: 'Matin Kim', pattern: 'matin\\s+kim', allowEmbedded: false },
  { canonical: 'Ami Paris', pattern: 'ami\\s+paris', allowEmbedded: false },
  { canonical: 'INSILENCE', pattern: 'insilence', allowEmbedded: false },
  { canonical: 'Patagonia', pattern: 'patagonia', allowEmbedded: false },
  { canonical: 'Lululemon', pattern: 'lululemon', allowEmbedded: false },
  { canonical: 'NOMANUAL', pattern: 'no\\s*manual', allowEmbedded: false },
  { canonical: 'DRAW FIT', pattern: 'draw\\s*fit', allowEmbedded: true },
  { canonical: 'Carhartt', pattern: 'carhartt', allowEmbedded: true },
  { canonical: 'Champion', pattern: 'champion', allowEmbedded: false },
  { canonical: 'Converse', pattern: 'converse', allowEmbedded: true },
  { canonical: 'Covernat', pattern: 'covernat', allowEmbedded: false },
  { canonical: 'Mahagrid', pattern: 'mahagrid', allowEmbedded: false },
  { canonical: 'Arc\'teryx', pattern: "arc'?teryx", allowEmbedded: true },
  { canonical: 'Dickies', pattern: 'dickies', allowEmbedded: false },
  { canonical: 'Salomon', pattern: 'salomon', allowEmbedded: true },
  { canonical: 'Supreme', pattern: 'supreme', allowEmbedded: false },
  { canonical: 'KNITTED', pattern: 'knitted', allowEmbedded: false },
  { canonical: 'Adidas', pattern: 'adidas', allowEmbedded: true },
  { canonical: 'Uniqlo', pattern: 'uniqlo', allowEmbedded: true },
  { canonical: 'Stussy', pattern: 'st[uü]ssy', allowEmbedded: false },
  { canonical: 'Clarks', pattern: 'clarks', allowEmbedded: false },
  { canonical: 'Porter', pattern: 'porter', allowEmbedded: false },
  { canonical: "Levi's", pattern: "levi'?s", allowEmbedded: false },
  { canonical: 'Lewee', pattern: 'lewee', allowEmbedded: true },
  { canonical: 'Coach', pattern: 'coach', allowEmbedded: true },
  { canonical: 'Asics', pattern: 'asics', allowEmbedded: true },
  { canonical: 'ALYSS', pattern: 'alyss', allowEmbedded: false },
  { canonical: 'SATUR', pattern: 'satur', allowEmbedded: false },
  { canonical: 'HUET', pattern: 'huet', allowEmbedded: true },
  { canonical: 'Yale', pattern: 'yale', allowEmbedded: false },
  { canonical: 'Nike', pattern: 'nike', allowEmbedded: true },
  { canonical: 'Puma', pattern: 'puma', allowEmbedded: false },
  { canonical: 'Vans', pattern: 'vans', allowEmbedded: false },
  { canonical: 'Zara', pattern: 'zara', allowEmbedded: false },
  { canonical: 'MUJI', pattern: 'muji', allowEmbedded: false },
  { canonical: 'COOR', pattern: 'coor', allowEmbedded: false },
  { canonical: 'COS', pattern: 'cos', allowEmbedded: false },
  { canonical: 'LMC', pattern: 'lmc', allowEmbedded: false },
  { canonical: 'H&M', pattern: 'h&m', allowEmbedded: false },
  { canonical: 'GU', pattern: 'gu', allowEmbedded: false },
];

const PREFIX_BRAND_MATCHERS = KNOWN_BRAND_ENTRIES.map((entry) => ({
  ...entry,
  prefixRegex: new RegExp(
    `^(${entry.pattern})(?:[\\s\\-–—·/|:：]+|(?=[\\u4e00-\\u9fff\\[]))(.+)$`,
    'i'
  ),
  embeddedRegex: entry.allowEmbedded
    ? new RegExp(
        `(^|[\\s\\u4e00-\\u9fff])(${entry.pattern})(?=$|[\\s\\u4e00-\\u9fff])`,
        'i'
      )
    : null,
}));

function cleanTrimmedName(raw) {
  return String(raw || '')
    .replace(/^[\s\-–—·/|:：]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Attempts to split a known brand out of an item's name when `brand` is empty.
 * Returns `{ brand, name, changed }`.
 * Unknown prefixes (e.g. "Brooklyn 1898 復古做舊印花短袖 Tee") remain unchanged with `brand: ''`.
 */
export function splitBrandFromItemName(rawName, existingBrand = '') {
  const cleanBrand = String(existingBrand || '').trim();
  const originalName = String(rawName || '').trim();

  if (cleanBrand || !originalName) {
    return { brand: cleanBrand, name: originalName, changed: false };
  }

  // Pass 1: Match recognized brand cleanly at the start of `name`
  for (const matcher of PREFIX_BRAND_MATCHERS) {
    const match = originalName.match(matcher.prefixRegex);
    if (match && match[2]) {
      const remainder = cleanTrimmedName(match[2]);
      if (remainder.length > 0) {
        return {
          brand: matcher.canonical,
          name: remainder,
          changed: true,
        };
      }
    }
  }

  // Pass 2: For iconic unambiguous brands appearing right after a short Chinese color/descriptor
  // (e.g. "黑色 Adidas 運動外套" -> brand: "Adidas", name: "黑色 運動外套";
  //  "黑色黃線 Dr. Martens 皮鞋" -> brand: "Dr. Martens", name: "黑色黃線 皮鞋")
  for (const matcher of PREFIX_BRAND_MATCHERS) {
    if (!matcher.embeddedRegex) continue;
    const match = originalName.match(matcher.embeddedRegex);
    if (match) {
      const idx = match.index + match[1].length;
      const before = originalName.slice(0, idx).trim();
      const after = originalName.slice(idx + match[2].length).trim();
      // Only allow short prefix (<= 6 CJK/color chars) so we never mis-split long unrelated titles
      if (before.length <= 6 && (before.length > 0 || after.length > 0)) {
        const joiner =
          before &&
          after &&
          /[\u4e00-\u9fff]$/.test(before) &&
          /^[\u4e00-\u9fff]/.test(after)
            ? ''
            : ' ';
        const joined = cleanTrimmedName(`${before}${joiner}${after}`);
        if (joined.length > 0) {
          return {
            brand: matcher.canonical,
            name: joined,
            changed: true,
          };
        }
      }
    }
  }

  return { brand: '', name: originalName, changed: false };
}

/**
 * Normalizes brand field on an item without running destructive auto-split.
 */
export function ensureItemBrandField(item) {
  if (!item || typeof item !== 'object') return item;
  if (typeof item.brand === 'string') return item;
  return { ...item, brand: '' };
}

/**
 * One-time migration: splits recognized brands out of `name` for existing items whose `brand` is empty.
 */
export function migrateItemsBrandSplit(items) {
  if (!Array.isArray(items)) return { items: [], splitCount: 0 };
  let splitCount = 0;
  const migrated = items.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const currentBrand = typeof item.brand === 'string' ? item.brand.trim() : '';
    if (currentBrand) {
      return item.brand === currentBrand ? item : { ...item, brand: currentBrand };
    }
    const { brand, name, changed } = splitBrandFromItemName(item.name, '');
    if (changed) {
      splitCount++;
      return {
        ...item,
        brand,
        name,
      };
    }
    return typeof item.brand === 'string' ? item : { ...item, brand: '' };
  });
  return { items: migrated, splitCount };
}

/**
 * Returns full display label combining brand + name (avoids duplicating brand if already prefixed).
 */
export function formatItemFullLabel(item) {
  const brand = String(item?.brand || '').trim();
  const name = String(item?.name || '').trim();
  if (!brand) return name;
  if (name.toLowerCase().startsWith(brand.toLowerCase())) return name;
  return `${brand} ${name}`.trim();
}
