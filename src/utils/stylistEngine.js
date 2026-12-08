/**
 * Dual-mode AI Stylist Engine:
 * 1. Local deterministic/smart outfit recommendation engine (works instantly offline)
 * 2. Gemini 2.5 Flash API integration (when API key is provided)
 * 3. Structured Traditional Chinese prompt generator for one-click clipboard copy
 */

export const CATEGORY_STANDARD_WIDTHS = {
  外套: 240,
  上衣: 240,
  下身: 250,
  鞋履: 130,
  配件: 110,
};

export function getStandardWidthForCategory(category) {
  return CATEGORY_STANDARD_WIDTHS[category] || 220;
}

/**
 * Unified 175cm Proportion Reference Line coordinates inside the fixed 3:4 stage container.
 * Shared identically across Desktop & Mobile (zero viewport branching) using width% + height: auto.
 * Layering Z-Index: 下身 (2) -> 鞋履 (3) -> 上衣 (4) -> 外套 (5) -> 配件 (6).
 */
export const PROPORTION_CATEGORY_SLOTS = {
  下身: { x: 50, y: 45, widthPct: 46, zIndex: 2 },
  鞋履: { x: 50, y: 84, widthPct: 30, zIndex: 3 },
  上衣: { x: 50, y: 18, widthPct: 56, zIndex: 4 },
  外套: { x: 50, y: 18, widthPct: 56, zIndex: 5 },
  配件: { x: 78, y: 44, widthPct: 22, zIndex: 6 },
};

export function getProportionSlotForCategory(category) {
  return PROPORTION_CATEGORY_SLOTS[category] || PROPORTION_CATEGORY_SLOTS['上衣'];
}

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_MODEL = DEFAULT_GEMINI_MODEL;

export const NO_OUTER_SLOT_ID = '__NO_OUTER__';
export const MAX_RECENT_RECOMMENDATIONS = 3;

const SUIT_JACKET_PATTERN = /西裝外套|西裝褸|suit jacket|blazer|office.*jacket/i;
const FORMAL_SCENARIO_PATTERN = /見工|面試|smart casual|smartcasual|返工|正式|斯文|正裝|西裝/i;

export const OUTFIT_STYLE_THEMES = [
  {
    id: 'cityboy',
    label: 'City Boy 休閒',
    promptGuide:
      'City Boy 韓系鬆弛休閒風（優先考慮寬鬆 Oversize 裇衫、Overshirt 襯衫外套、格仔衫、針織層次、闊腳褲與 AirPods Max，切勿選用正式西裝外套）',
    boostPattern:
      /city boy|cityboy|oversize|寬鬆|闊腳|格仔|oxford|裇衫|shirt|overshirt|襯衫外套|針織|冷衫|airpods|雙褶|層次|假兩件/i,
    penalizePattern: /西裝外套|西裝褸|suit jacket|blazer|office|見工|面試|領帶|tie|正裝/i,
    noOuterBonus: 8,
  },
  {
    id: 'sporty',
    label: '運動混搭',
    promptGuide:
      '韓系運動混搭 Athleisure / Sporty Street（優先運用運動外套、連帽格仔衫、寬鬆闊腳褲或牛仔褲與耳機配件混搭出街頭感，切勿選用西裝外套）',
    boostPattern:
      /運動|adidas|track|連帽|hood|街頭|闊腳|牛仔|denim|airpods|寬鬆|休閒|層次|overshirt/i,
    penalizePattern: /西裝|suit|office|領帶|tie|見工|面試|正裝|blazer/i,
    noOuterBonus: 4,
  },
  {
    id: 'vintage',
    label: '復古街頭',
    promptGuide:
      '復古街頭 Vintage Street（優先考慮皮褸、丹寧牛仔、格仔褲／格仔裇衫、麻花或亨利領針織、厚底皮鞋與有線耳機，避免呆板正裝西裝）',
    boostPattern:
      /復古|vintage|皮褸|皮革|leather|牛仔|denim|格仔|check|麻花|亨利|dr\. martens|有線耳機|古著|短版|overshirt/i,
    penalizePattern: /西裝外套|西裝褸|suit jacket|blazer|office|見工|面試|領帶|tie|正裝/i,
    noOuterBonus: 5,
  },
  {
    id: 'smart_casual',
    label: 'Smart Casual',
    promptGuide:
      '韓系都會 Smart Casual（可選俐落外套、Overshirt、牛津裇衫、半高領針織、垂墜西褲或風琴褲，呈現 29CM 簡約都會線條）',
    boostPattern:
      /smart casual|smartcasual|西裝|suit|oxford|風琴|slacks|極簡|簡約|垂墜|領帶|半高領|dr\. martens|overshirt/i,
    penalizePattern: /運動|連帽|hood/i,
    noOuterBonus: 4,
  },
];

function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function weightedPickTopK(scoredList, k = 3) {
  if (!scoredList.length) return null;
  const top = scoredList.slice(0, Math.min(k, scoredList.length));
  if (top.length === 1) return top[0];
  const minScore = top[top.length - 1].score;
  const weights = top.map((entry) => Math.max(1, Math.exp((entry.score - minScore) / 14)));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < top.length; i++) {
    r -= weights[i];
    if (r <= 0) return top[i];
  }
  return top[0];
}

export function pickRotatingStyleTheme({ scenarioText = '', recentHistory = [] } = {}) {
  if (scenarioText && scenarioText.trim().length > 0) {
    return null;
  }
  const recentThemeIds = (recentHistory || [])
    .slice(0, 2)
    .map((h) => h?.themeId)
    .filter(Boolean);
  const freshThemes = OUTFIT_STYLE_THEMES.filter((t) => !recentThemeIds.includes(t.id));
  const pool = freshThemes.length > 0 ? freshThemes : OUTFIT_STYLE_THEMES;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function recordRecommendationHistory(
  prevHistory = [],
  { selectedItems = [], pinnedItemIds = [], themeId = null } = {}
) {
  const pinnedSet = new Set(pinnedItemIds || []);
  const outerItem = selectedItems.find((i) => i.category === '外套') || null;
  const outerKey = outerItem ? outerItem.id : NO_OUTER_SLOT_ID;
  const mainItemIds = selectedItems
    .filter(
      (i) =>
        ['外套', '上衣', '下身', '配件'].includes(i.category) && !pinnedSet.has(i.id)
    )
    .map((i) => i.id);

  const entry = {
    outerKey,
    outerId: outerItem?.id || null,
    mainItemIds,
    themeId: themeId || null,
    at: Date.now(),
  };

  return [entry, ...(Array.isArray(prevHistory) ? prevHistory : [])].slice(
    0,
    MAX_RECENT_RECOMMENDATIONS
  );
}

export const PRESET_GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash（預設）' },
  { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro' },
  { id: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview' },
];

export const DEFAULT_IMAGE_GEN_MODELS = [
  'gemini-2.5-flash-image',
  'gemini-2.0-flash-exp-image-generation',
  'gemini-2.5-flash-image-preview',
  'gemini-3.1-flash-image-preview',
];

function extractInlineImagePart(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return {
    inline_data: {
      mime_type: match[1],
      data: match[2],
    },
  };
}

function clamp01(val, fallback) {
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.max(0.02, Math.min(0.98, Number(n.toFixed(3))));
}

/**
 * Fetches all models supported for `generateContent` from Google Gemini API.
 */
export async function fetchAvailableGeminiModels(apiKey) {
  const cleanedKey = (apiKey || '').trim();
  if (!cleanedKey) {
    throw new Error('請先輸入 Gemini API Key 再載入可用模型。');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
    cleanedKey
  )}`;

  const res = await fetch(endpoint);
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const msg = errData?.error?.message || `讀取模型清單失敗 (HTTP ${res.status})`;
    throw new Error(msg);
  }

  const json = await res.json();
  const rawModels = Array.isArray(json?.models) ? json.models : [];

  const supported = rawModels
    .filter(
      (m) =>
        Array.isArray(m?.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent') &&
        typeof m?.name === 'string'
    )
    .map((m) => {
      const id = m.name.replace(/^models\//, '').trim();
      return {
        id,
        displayName: m.displayName ? `${id} — ${m.displayName}` : id,
      };
    })
    .filter((m) => m.id);

  // Deduplicate & sort so gemini models appear cleanly at top (newer versions first)
  const seen = new Set();
  const unique = [];
  for (const m of supported) {
    if (!seen.has(m.id)) {
      seen.add(m.id);
      unique.push(m);
    }
  }

  unique.sort((a, b) => {
    const aGemini = a.id.startsWith('gemini-') ? 0 : 1;
    const bGemini = b.id.startsWith('gemini-') ? 0 : 1;
    if (aGemini !== bGemini) return aGemini - bGemini;
    return b.id.localeCompare(a.id);
  });

  if (unique.length === 0) {
    throw new Error('此 API Key 未回傳支援 generateContent 的可用模型。');
  }

  return unique;
}

export function parseTempRange(tempRange) {
  if (!tempRange || /全年|四季|all/i.test(tempRange)) {
    return { min: -5, max: 40, isAllYear: true };
  }
  const nums = tempRange.match(/-?\d+/g);
  if (!nums || nums.length === 0) return { min: 10, max: 25, isAllYear: true };
  if (nums.length === 1) {
    const val = Number(nums[0]);
    return { min: val - 4, max: val + 4, isAllYear: false };
  }
  const a = Number(nums[0]);
  const b = Number(nums[1]);
  return { min: Math.min(a, b), max: Math.max(a, b), isAllYear: false };
}

function scoreItemForContext(
  item,
  temp,
  humidity,
  scenarioLower,
  pinnedItems = [],
  { styleTheme = null, isSoloLayer = false } = {}
) {
  let score = 50;
  const { min, max, isAllYear } = parseTempRange(item.tempRange);

  // Gentle temperature fit so slightly narrower-range jackets (e.g. leather/track) stay competitive
  if (!isAllYear) {
    if (temp >= min && temp <= max) {
      const center = (min + max) / 2;
      score += 24 - Math.abs(temp - center) * 0.7;
    } else {
      const dist = temp < min ? min - temp : temp - max;
      score -= Math.min(26, dist * 3.2);
    }
  } else {
    score += 10;
  }

  const blob = `${item.name} ${item.color} ${item.fit} ${(item.tags || []).join(' ')}`.toLowerCase();

  // Mild humidity adjustment (kept gentle so leather/knits still rotate naturally)
  if (humidity >= 80 && temp >= 20) {
    if (/皮|針織|冷衫|knit/.test(blob)) score -= 8;
    if (/oxford|裇衫|風琴|清爽/.test(blob)) score += 6;
  }

  // Active rotating style theme weights (when user did not lock a specific scenario)
  if (styleTheme) {
    if (styleTheme.boostPattern?.test(blob)) {
      score += 24;
    }
    if (styleTheme.penalizePattern?.test(blob)) {
      score -= 30;
    }
  } else if (!FORMAL_SCENARIO_PATTERN.test(scenarioLower)) {
    // Even with a non-formal custom scenario, avoid defaulting to suit jacket unless asked
    if (SUIT_JACKET_PATTERN.test(blob)) {
      score -= 12;
    }
  }

  // Solo layering (no outerwear) preferences: elevate expressive overshirts, check shirts, layered knits
  if (isSoloLayer) {
    if (item.category === '上衣') {
      if (/overshirt|襯衫外套|格仔|check|連帽|hood|假兩件|layered|麻花|cable|亨利|henry|針織|冷衫|oxford|短版/i.test(blob)) {
        score += 14;
      }
      if (/打底|內搭/i.test(blob) && !/格仔|假兩件|麻花|亨利|oxford/i.test(blob)) {
        score -= 8;
      }
    }
    if (item.category === '配件' && !FORMAL_SCENARIO_PATTERN.test(scenarioLower)) {
      if (/領帶|tie/i.test(blob)) {
        score -= 26;
      }
    }
  }

  // Style & color harmony bonus with pinned must-wear items
  if (pinnedItems.length > 0) {
    const pinnedBlob = pinnedItems
      .map((p) => `${p.name} ${p.color} ${p.fit} ${(p.tags || []).join(' ')}`)
      .join(' ')
      .toLowerCase();

    if (/smart casual|smartcasual|西裝|領帶|suit|tie|見工|正裝/.test(pinnedBlob)) {
      if (/smart casual|smartcasual|西裝|領帶|oxford|slacks|風琴|dr\. martens|皮鞋|顯瘦/.test(blob)) {
        score += 26;
      }
      if (/運動|格仔連帽/.test(blob)) score -= 18;
    }
    if (/復古|皮革|vintage|牛仔|丹寧|格仔/.test(pinnedBlob)) {
      if (/復古|闊腳|打褶|oxford|有線耳機|dr\. martens|city boy|cityboy|冷衫/.test(blob)) {
        score += 20;
      }
    }
    if (/city boy|cityboy|街頭|闊腳|oversize/.test(pinnedBlob)) {
      if (/city boy|cityboy|oversize|寬鬆|闊腳|airpods|層次|格仔|針織/.test(blob)) {
        score += 18;
      }
    }
    if (/黑|炭灰|灰|白|淺藍/.test(item.color || '')) {
      score += 5;
    }
  }

  // Explicit scenario intent matching
  if (FORMAL_SCENARIO_PATTERN.test(scenarioLower)) {
    if (/smart casual|smartcasual|見工|面試|西裝|領帶|suit|tie|slacks|顯瘦|oxford|風琴|皮鞋|dr\. martens|黑色/.test(blob)) score += 32;
    if (/運動|格仔連帽|牛仔/.test(blob)) score -= 22;
  }

  if (/福岡|旅行|行街|日本|冬|冷|寒/.test(scenarioLower)) {
    if (/皮褸|冷衫|打褶|闊腳|復古|有線耳機|厚底|運動外套|overshirt/.test(blob)) score += 20;
  }

  if (/約會|溫柔|咖啡|cafe|文青|清爽/.test(scenarioLower)) {
    if (/粉紅|淺藍|溫柔|針織|復古|有線耳機|格仔/.test(blob)) score += 24;
  }

  if (/街頭|city boy|潮流|型格|休閒|運動/.test(scenarioLower)) {
    if (/city boy|cityboy|街頭|闊腳|運動|格仔|airpods|oversize|皮褸|overshirt/.test(blob)) score += 26;
    if (SUIT_JACKET_PATTERN.test(blob)) score -= 22;
  }

  if (/復古|古著|vintage|皮革/.test(scenarioLower)) {
    if (/復古|皮革|皮褸|牛仔|dr\. martens|有線耳機|格仔/.test(blob)) score += 28;
    if (SUIT_JACKET_PATTERN.test(blob)) score -= 20;
  }

  // True randomized jitter so repeated clicks explore the wardrobe widely
  score += Math.random() * 22 - 11;

  return score;
}

/**
 * Generates clean coordinates for canvas placement in Flat-Lay, Editorial Offset (29CM 錯位平鋪),
 * or unified 3:4 175cm Proportion mode (100% identical across Desktop & Mobile).
 */
export function layoutOutfitItemsOnCanvas(selectedItems, canvasMode = 'flatlay') {
  const byCategory = {
    外套: selectedItems.filter((i) => i.category === '外套'),
    上衣: selectedItems.filter((i) => i.category === '上衣'),
    下身: selectedItems.filter((i) => i.category === '下身'),
    鞋履: selectedItems.filter((i) => i.category === '鞋履'),
    配件: selectedItems.filter((i) => i.category === '配件'),
  };

  const placed = [];
  const now = Date.now();

  if (canvasMode === 'editorialOffset') {
    // 29CM Editorial Offset: inner top upper-left revealing collar & cuff,
    // outerwear offset ~35% down-right overlapping cleanly even if jacket is zipped!
    const hasOuter = byCategory['外套'].length > 0;
    const hasTop = byCategory['上衣'].length > 0;

    byCategory['上衣'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-top-${idx}`,
        itemId: item.id,
        x: hasOuter ? 30 + idx * 4 : 34 + idx * 5,
        y: hasOuter ? 24 + idx * 4 : 28 + idx * 4,
        scale: 1.0,
        zIndex: 2 + idx,
        translucent: false,
      });
    });
    byCategory['外套'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-out-${idx}`,
        itemId: item.id,
        x: hasTop ? 45 + idx * 4 : 34,
        y: hasTop ? 36 + idx * 4 : 30,
        scale: 1.05,
        zIndex: 4 + idx,
        translucent: false,
      });
    });
    byCategory['下身'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-bot-${idx}`,
        itemId: item.id,
        x: 68 + idx * 3,
        y: 62,
        scale: 1.04,
        zIndex: 3,
        translucent: false,
      });
    });
    byCategory['鞋履'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-shoe-${idx}`,
        itemId: item.id,
        x: 27 + idx * 8,
        y: 77,
        scale: 1.0,
        zIndex: 5,
        translucent: false,
      });
    });
    byCategory['配件'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-acc-${idx}`,
        itemId: item.id,
        x: 78,
        y: 22 + idx * 17,
        scale: 1.0,
        zIndex: 6 + idx,
        translucent: false,
      });
    });
  } else if (canvasMode === 'proportion') {
    // Unified 3:4 175cm Proportion Stage (width-driven, height: auto, identical on Desktop & Mobile)
    const slots = PROPORTION_CATEGORY_SLOTS;

    byCategory['下身'].forEach((item, idx) => {
      const slot = slots['下身'];
      placed.push({
        uid: `auto-${now}-bot-${idx}`,
        itemId: item.id,
        x: slot.x + idx * 3,
        y: slot.y,
        scale: 1.0,
        zIndex: slot.zIndex,
        translucent: false,
      });
    });
    byCategory['鞋履'].forEach((item, idx) => {
      const slot = slots['鞋履'];
      placed.push({
        uid: `auto-${now}-shoe-${idx}`,
        itemId: item.id,
        x: slot.x + idx * 6,
        y: slot.y,
        scale: 1.0,
        zIndex: slot.zIndex,
        translucent: false,
      });
    });
    byCategory['上衣'].forEach((item, idx) => {
      const slot = slots['上衣'];
      placed.push({
        uid: `auto-${now}-top-${idx}`,
        itemId: item.id,
        x: slot.x + idx * 3,
        y: slot.y,
        scale: 1.0,
        zIndex: slot.zIndex,
        translucent: false,
      });
    });
    byCategory['外套'].forEach((item, idx) => {
      const slot = slots['外套'];
      placed.push({
        uid: `auto-${now}-out-${idx}`,
        itemId: item.id,
        x: slot.x + idx * 3,
        y: slot.y,
        scale: 1.0,
        zIndex: slot.zIndex,
        translucent: false,
      });
    });
    byCategory['配件'].forEach((item, idx) => {
      const slot = slots['配件'];
      placed.push({
        uid: `auto-${now}-acc-${idx}`,
        itemId: item.id,
        x: slot.x,
        y: Math.min(72, slot.y + idx * 20),
        scale: 1.0,
        zIndex: slot.zIndex,
        translucent: false,
      });
    });
  } else {
    // Editorial IG flat-lay balanced asymmetrical collage
    const hasOuter = byCategory['外套'].length > 0;
    byCategory['上衣'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-top-${idx}`,
        itemId: item.id,
        x: hasOuter ? 42 : 34,
        y: 27 + idx * 6,
        scale: 1.0,
        zIndex: 2 + idx,
        translucent: false,
      });
    });
    byCategory['外套'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-out-${idx}`,
        itemId: item.id,
        x: 24,
        y: 30,
        scale: 1.04,
        zIndex: 4 + idx,
        translucent: false,
      });
    });
    byCategory['下身'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-bot-${idx}`,
        itemId: item.id,
        x: 67,
        y: 56,
        scale: 1.04,
        zIndex: 3,
        translucent: false,
      });
    });
    byCategory['鞋履'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-shoe-${idx}`,
        itemId: item.id,
        x: 30,
        y: 78,
        scale: 1.0,
        zIndex: 5,
        translucent: false,
      });
    });
    byCategory['配件'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-acc-${idx}`,
        itemId: item.id,
        x: 76,
        y: 21 + idx * 17,
        scale: 1.0,
        zIndex: 6 + idx,
        translucent: false,
      });
    });
  }

  return placed;
}

export function generateLocalOutfitRecommendation({
  items,
  weather,
  scenarioText = '',
  canvasMode = 'flatlay',
  pinnedItemIds = [],
  recentHistory = [],
  forcedTheme = null,
}) {
  const temp = weather?.temp ?? 18;
  const humidity = weather?.humidity ?? 70;
  const scenarioLower = scenarioText.toLowerCase();
  const hasExplicitScenario = Boolean(scenarioText && scenarioText.trim());
  const isFormalScenario = FORMAL_SCENARIO_PATTERN.test(scenarioLower);

  const pinnedIdSet = new Set(pinnedItemIds || []);
  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCategories = new Set(pinnedItems.map((i) => i.category));

  // Rotate style theme randomly when user has not typed a specific occasion
  const activeTheme =
    forcedTheme || pickRotatingStyleTheme({ scenarioText, recentHistory });

  // Build anti-repeat lookup maps from the last 3 recommendations
  const lastThree = (recentHistory || []).slice(0, MAX_RECENT_RECOMMENDATIONS);
  const recentOuterRecency = new Map(); // outerKey -> 0 (most recent), 1, 2
  const recentMainRecency = new Map(); // itemId -> 0 (most recent), 1, 2

  lastThree.forEach((entry, idx) => {
    if (entry?.outerKey && !recentOuterRecency.has(entry.outerKey)) {
      recentOuterRecency.set(entry.outerKey, idx);
    }
    (entry?.mainItemIds || []).forEach((id) => {
      if (!recentMainRecency.has(id)) {
        recentMainRecency.set(id, idx);
      }
    });
  });

  // Always retain ALL pinned must-wear items and only fill missing categories
  const selected = [...pinnedItems];
  const filledCategories = [];

  // 1. Outerwear vs. "無外套／單穿層次" anti-repeat fair rotation
  let chosenOuter = null;
  let choseNoOuterLayer = false;

  if (!coveredCategories.has('外套')) {
    const outerCandidates = items.filter(
      (i) => i.category === '外套' && !pinnedIdSet.has(i.id)
    );
    const hasAnyTop = items.some((i) => i.category === '上衣');

    const pinnedSuggestsOuter = pinnedItems.some((p) =>
      /領帶|tie|正裝|西裝褲|suit slacks/i.test(`${p.name} ${(p.tags || []).join(' ')}`)
    );
    const scenarioRequestsOuter = /外套|皮褸|西裝|大衣|羽絨|overshirt|冷|寒|冬/.test(
      scenarioLower
    );
    const tooHotForOuter =
      temp >= 27 && !scenarioRequestsOuter && !pinnedSuggestsOuter;
    const mustWearOuter =
      temp <= 11 || scenarioRequestsOuter || pinnedSuggestsOuter;

    if (!tooHotForOuter && outerCandidates.length > 0) {
      const optionPool = outerCandidates.map((item) => ({
        type: 'item',
        key: item.id,
        item,
      }));
      const allowNoOuter = !mustWearOuter && hasAnyTop;
      if (allowNoOuter) {
        optionPool.push({
          type: 'no_outer',
          key: NO_OUTER_SLOT_ID,
          item: null,
        });
      }

      // Strictly prefer options NOT used in the last 3 recommendations
      const freshOptions = optionPool.filter((opt) => !recentOuterRecency.has(opt.key));
      let eligiblePool = freshOptions;

      if (eligiblePool.length === 0) {
        // Every option appeared in the last 3 runs -> exclude the most recent run's choice if possible
        const notLastRun = optionPool.filter(
          (opt) => recentOuterRecency.get(opt.key) !== 0
        );
        eligiblePool = notLastRun.length > 0 ? notLastRun : optionPool;
      }

      const scoredOptions = eligiblePool
        .map((opt) => {
          let score;
          if (opt.type === 'no_outer') {
            score =
              58 +
              (temp >= 21 ? 14 : temp >= 16 ? 7 : -8) +
              (activeTheme?.noOuterBonus || 4) +
              (Math.random() * 20 - 10);
          } else {
            score = scoreItemForContext(
              opt.item,
              temp,
              humidity,
              scenarioLower,
              pinnedItems,
              { styleTheme: activeTheme, isSoloLayer: false }
            );
            // Extra guard: outside Smart Casual & non-formal scenarios, never let blazer beat casual outerwear
            if (
              SUIT_JACKET_PATTERN.test(
                `${opt.item.name} ${(opt.item.tags || []).join(' ')}`
              ) &&
              !isFormalScenario &&
              activeTheme?.id !== 'smart_casual'
            ) {
              score -= 14;
            }
          }

          // When falling back to recently-used options, strongly prefer the stalest one
          if (recentOuterRecency.has(opt.key)) {
            const age = recentOuterRecency.get(opt.key); // 0=last, 1=2 ago, 2=3 ago
            score -= age === 0 ? 45 : age === 1 ? 24 : 10;
          }

          return { opt, score };
        })
        .sort((a, b) => b.score - a.score);

      const picked = weightedPickTopK(scoredOptions, 2)?.opt;
      if (picked?.type === 'item' && picked.item) {
        chosenOuter = picked.item;
        selected.push(chosenOuter);
        filledCategories.push('外套');
      } else {
        choseNoOuterLayer = true;
      }
    } else if (tooHotForOuter) {
      choseNoOuterLayer = true;
    }
  }

  const isSoloLayer = !selected.some((i) => i.category === '外套');

  // 2. Pick remaining main categories with anti-repeat exclusion + weighted top-K randomness
  const pickBest = (category) => {
    const candidates = items.filter(
      (i) => i.category === category && !pinnedIdSet.has(i.id)
    );
    if (!candidates.length) return null;
    if (candidates.length === 1) return candidates[0];

    const freshCandidates = candidates.filter((i) => !recentMainRecency.has(i.id));
    let pool = freshCandidates;
    if (pool.length === 0) {
      const notLast = candidates.filter((i) => recentMainRecency.get(i.id) !== 0);
      pool = notLast.length > 0 ? notLast : candidates;
    }

    const scored = pool
      .map((item) => {
        let score = scoreItemForContext(
          item,
          temp,
          humidity,
          scenarioLower,
          pinnedItems,
          { styleTheme: activeTheme, isSoloLayer }
        );
        if (recentMainRecency.has(item.id)) {
          const age = recentMainRecency.get(item.id);
          score -= age === 0 ? 40 : age === 1 ? 22 : 10;
        }
        return { item, score };
      })
      .sort((a, b) => b.score - a.score);

    return weightedPickTopK(scored, 3)?.item || scored[0].item;
  };

  if (!coveredCategories.has('上衣')) {
    const top = pickBest('上衣');
    if (top) {
      selected.push(top);
      filledCategories.push('上衣');
    }
  }
  if (!coveredCategories.has('下身')) {
    const bottom = pickBest('下身');
    if (bottom) {
      selected.push(bottom);
      filledCategories.push('下身');
    }
  }
  if (!coveredCategories.has('鞋履')) {
    const shoes = pickBest('鞋履');
    if (shoes) {
      selected.push(shoes);
      filledCategories.push('鞋履');
    }
  }
  if (!coveredCategories.has('配件')) {
    const acc = pickBest('配件');
    if (acc) {
      selected.push(acc);
      filledCategories.push('配件');
    }
  }

  const outerItem = selected.find((i) => i.category === '外套');
  const topItem = selected.find((i) => i.category === '上衣');
  const bottomItem = selected.find((i) => i.category === '下身');

  // Build curated editorial reason & styling tip in Traditional Chinese
  const isFukuoka = /福岡|日本|旅行/.test(scenarioLower) || weather?.cityId === 'fukuoka';
  const themeTag = activeTheme ? `【${activeTheme.label}】` : '';

  let reason = '';
  let tip = '';

  if (pinnedItems.length > 0) {
    const pinnedSummary = pinnedItems
      .slice(0, 2)
      .map((p) => `「${p.name}」`)
      .join('、');
    const moreLabel = pinnedItems.length > 2 ? ` 等 ${pinnedItems.length} 件必穿單品` : '';
    const filledLabel = filledCategories.length
      ? `並智能補齊${filledCategories.join('、')}`
      : '已完整覆蓋全套部位';
    reason = `📌 ${themeTag}已鎖定必穿${pinnedSummary}${moreLabel}，依 ${temp}°C（濕度 ${humidity}%）避開近期重複單品${filledLabel}。`;
    tip =
      outerItem && topItem
        ? '穿法貼士：以鎖定單品為視覺重心，外套敞開微露內搭領口與下擺，配厚底皮鞋拉長 175cm 比例。'
        : '穿法貼士：圍繞必穿單品保持其餘單品色系簡潔，微攝前擺或捲起兩摺袖口更顯俐落。';
  } else if (hasExplicitScenario && isFormalScenario) {
    reason = `針對 ${temp}°C（濕度 ${humidity}%）與 Smart Casual 需求，以俐落線條配合垂墜感褲型打造 175cm 顯瘦 3:7 比例。`;
    tip = '穿法貼士：裇衫解開第一粒鈕扣並微攝前擺露出褲頭打褶，捲起兩摺袖口露出手腕更顯清爽俐落。';
  } else if (choseNoOuterLayer || !outerItem) {
    reason = `${themeTag}${temp}°C 採用「無外套／單穿層次」方案，以「${topItem?.name || '上衣'}」配「${bottomItem?.name || '闊腳褲'}」，輕鬆切換俐落 29CM 單穿比例。`;
    tip = '穿法貼士：單穿上衣時可捲起兩摺袖口或微攝前擺露出褲腰打褶，再配耳機等配件即有完整造型感。';
  } else if (activeTheme?.id === 'sporty') {
    reason = `${themeTag}以「${outerItem.name}」混搭「${topItem?.name || '上衣'}」與「${bottomItem?.name || '寬鬆下身'}」，在 ${temp}°C 展現輕鬆韓系街頭動感。`;
    tip = '穿法貼士：運動外套拉鍊拉至胸口以下或敞開穿，微露內搭衣領與寬褲垂墜感，營造 Athleisure 鬆弛比例。';
  } else if (activeTheme?.id === 'vintage') {
    reason = `${themeTag}以「${outerItem.name}」疊穿「${topItem?.name || '上衣'}」配「${bottomItem?.name || '下身'}」，呼應 ${temp}°C 復古街頭質感。`;
    tip = '穿法貼士：外套敞開讓內搭衣領與下擺露出 2–3cm 形成視覺分層，搭配厚底皮鞋拉高 175cm 重心。';
  } else if (activeTheme?.id === 'cityboy') {
    reason = `${themeTag}以「${outerItem.name}」配「${topItem?.name || '寬鬆上衣'}」與「${bottomItem?.name || '闊腳褲'}」，${isFukuoka ? '應對福岡溫差同時' : ''}保留鬆弛寬鬆剪裁。`;
    tip = '穿法貼士：上寬下闊時可將內搭半攝或拉高腰線，捲起袖口露出手腕讓整體寬鬆不顯累贅。';
  } else {
    reason = `${themeTag}${temp}°C（濕度 ${humidity}%）以「${outerItem.name}」配合「${topItem?.name || '上衣'}」與垂墜下身，打造俐落都會輪廓。`;
    tip = '穿法貼士：保持色彩層次簡潔，微調袖口與褲腳垂墜線條，突顯 175cm 修長 3:7 比例。';
  }

  return {
    selectedItems: selected,
    canvasItems: layoutOutfitItemsOnCanvas(selected, canvasMode),
    reason,
    tip,
    themeId: activeTheme?.id || null,
    themeLabel: activeTheme?.label || null,
    isSoloLayer,
    source: 'local',
  };
}

export function buildStylingPrompt({
  items,
  weather,
  scenarioText,
  canvasItems,
  pinnedItemIds = [],
  recentHistory = [],
  userQuestion = '',
}) {
  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCats = Array.from(new Set(pinnedItems.map((i) => i.category)));
  const missingCats = ['外套', '上衣', '下身', '鞋履', '配件'].filter(
    (c) => !coveredCats.includes(c)
  );

  const byCat = ['外套', '上衣', '下身', '鞋履', '配件'].map((cat) => {
    const list = items.filter((i) => i.category === cat);
    if (!list.length) return `【${cat}】無`;
    const rows = list
      .map(
        (i) =>
          `  - [${i.id}]${pinnedItemIds.includes(i.id) ? ' [📌必穿鎖定]' : ''} ${i.name}（顏色：${i.color}｜適溫：${i.tempRange}｜版型：${i.fit}｜標籤：${(i.tags || []).join('、')}）`
      )
      .join('\n');
    return `【${cat}】\n${rows}`;
  });

  const currentCanvasNames = canvasItems
    .map((ci) => items.find((i) => i.id === ci.itemId))
    .filter(Boolean)
    .map((i) => `${i.name}（${i.category}／${i.color}）`);

  const cityLabel = weather?.cityName || '香港';
  const tempLabel = `${weather?.temp ?? 18}°C`;
  const humidityLabel = `${weather?.humidity ?? 70}%`;
  const condLabel = weather?.condition || '多雲';

  const pinnedBlock =
    pinnedItems.length > 0
      ? [
          '📌 用戶指定必穿單品（固定不可更換、不可移除）：',
          ...pinnedItems.map(
            (p) =>
              `  - [${p.id}] ${p.name}（分類：${p.category}｜顏色：${p.color}｜版型：${p.fit}｜標籤：${(p.tags || []).join('、')}）`
          ),
          `  → 請務必以以上必穿單品為核心，依據其顏色、版型風格與當日氣溫，從衣櫃中只補齊其餘空缺部位（${missingCats.join('、') || '層次細節'}）完成整套配搭！`,
        ].join('\n')
      : '';

  const recentAvoidIds = Array.from(
    new Set(
      (recentHistory || [])
        .slice(0, MAX_RECENT_RECOMMENDATIONS)
        .flatMap((h) => h?.mainItemIds || [])
    )
  ).filter((id) => !pinnedItemIds.includes(id));

  const recentAvoidNames = recentAvoidIds
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean)
    .map((i) => `${i.name}（${i.category}）`);

  const recentAvoidBlock =
    recentAvoidNames.length > 0
      ? `🔁 防重複輪換（最近 3 次已推薦過，請優先避開改搭其他單品）：${recentAvoidNames.join('、')}`
      : '';

  return [
    '你是一位熟悉韓國 29CM、Musinsa 與 Ader Error 美學的專業男裝造型師（目標身形參考：175cm）。請根據以下我的個人電子衣櫃與即時情境，以繁體中文提供具體、實用且有雜誌質感的穿搭建議：',
    '',
    `📍 當前地點與天氣：${cityLabel}｜氣溫 ${tempLabel}｜濕度 ${humidityLabel}｜${condLabel}`,
    `🎯 穿搭情境需求：${scenarioText?.trim() || '未指定場合（請自由探索 City Boy 休閒、運動混搭、復古街頭或 Smart Casual 等多元風格）'}`,
    pinnedBlock,
    recentAvoidBlock,
    '⚖️ 多元選衫原則：請平均探索衣櫃內各種風格單品（包括運動外套、皮褸、overshirt 襯衫外套、不同上衣／褲款及無外套單穿層次），切勿重複優先選擇西裝外套（除非情境明確指定正式／見工場合或用戶已鎖定必穿）。',
    `🖼️ 目前畫布已選單品：${currentCanvasNames.length ? currentCanvasNames.join(' ＋ ') : '（畫布目前空白）'}`,
    userQuestion?.trim() ? `💬 我的提問：${userQuestion.trim()}` : '',
    '',
    '🧥 我的完整電子衣櫃單品清單：',
    ...byCat,
    '',
    '請從以上衣櫃單品中挑選配搭，並回覆：',
    pinnedItems.length > 0
      ? '1. 保留所有「用戶指定必穿單品」並補齊其餘空缺部位的完整穿搭組合（明確列出單品名稱）與配色／風格理由'
      : '1. 推薦完整穿搭組合（請明確列出單品名稱）與色彩／風格搭配理由',
    '2. 進階層次穿法細節（例如：內搭露邊、捲袖、攝衫比例、拉鏈/鈕扣開合方式）',
    '3. 175cm 顯瘦增高比例要點與因應當前溫濕度的實穿貼士',
  ]
    .filter((line) => line !== '' && line !== null && line !== undefined)
    .join('\n');
}

export async function callGeminiStylistChat({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  items,
  weather,
  scenarioText,
  canvasItems,
  pinnedItemIds = [],
  recentHistory = [],
  userMessage,
  chatHistory = [],
}) {
  if (!apiKey?.trim()) {
    throw new Error('尚未設定 Gemini API Key。');
  }

  const activeModel = model?.trim() || DEFAULT_GEMINI_MODEL;

  const contextPrompt = buildStylingPrompt({
    items,
    weather,
    scenarioText,
    canvasItems,
    pinnedItemIds,
    recentHistory,
    userQuestion: userMessage,
  });

  const recentHistoryMsgs = chatHistory.slice(-6).map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    activeModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        ...recentHistoryMsgs,
        {
          role: 'user',
          parts: [{ text: contextPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 1024,
      },
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const msg = errData?.error?.message || `API 錯誤 (${res.status})`;
    throw new Error(msg);
  }

  const json = await res.json();
  const reply = json?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text)
    .filter(Boolean)
    .join('\n');

  if (!reply) {
    throw new Error('Gemini 未返回有效內容，請稍後再試。');
  }

  return reply;
}

export async function callGeminiAutoOutfit({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  items,
  weather,
  scenarioText,
  canvasMode = 'flatlay',
  pinnedItemIds = [],
  recentHistory = [],
}) {
  if (!apiKey?.trim()) {
    throw new Error('No API key');
  }

  const activeModel = model?.trim() || DEFAULT_GEMINI_MODEL;
  const temp = weather?.temp ?? 18;
  const scenarioLower = (scenarioText || '').toLowerCase();
  const isFormalScenario = FORMAL_SCENARIO_PATTERN.test(scenarioLower);

  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCats = new Set(pinnedItems.map((i) => i.category));
  const missingCats = ['外套', '上衣', '下身', '鞋履', '配件'].filter(
    (c) => !coveredCats.includes(c)
  );

  // Pick rotating random theme when user didn't specify a scenario
  const activeTheme = pickRotatingStyleTheme({ scenarioText, recentHistory });

  // Collect anti-repeat history from the last 3 runs
  const lastThree = (recentHistory || []).slice(0, MAX_RECENT_RECOMMENDATIONS);
  const recentOuterKeys = lastThree.map((h) => h?.outerKey).filter(Boolean);
  const recentOuterIdSet = new Set(lastThree.map((h) => h?.outerId).filter(Boolean));
  const recentMainIdSet = new Set(
    lastThree.flatMap((h) => h?.mainItemIds || []).filter((id) => !pinnedItemIds.includes(id))
  );

  // Decide outerwear guidance for this round so no-outerwear solo layering also gets fair turns
  const allOuters = items.filter((i) => i.category === '外套' && !pinnedItemIds.includes(i.id));
  const freshOuters = allOuters.filter((i) => !recentOuterIdSet.has(i.id));
  const noOuterWasRecent = recentOuterKeys.includes(NO_OUTER_SLOT_ID);
  const allowSoloThisRound =
    !coveredCats.has('外套') &&
    !isFormalScenario &&
    temp >= 13 &&
    !/外套|皮褸|西裝|大衣|羽絨|冷|寒|冬/.test(scenarioLower);
  const preferSoloThisRound =
    allowSoloThisRound &&
    !noOuterWasRecent &&
    (freshOuters.length === 0 || Math.random() < 1 / (freshOuters.length + 1));

  // Shuffle inventory order to remove LLM positional bias toward first/last items
  const shuffledItems = shuffleArray(items);
  const inventoryText = shuffledItems
    .map((i) => {
      const flags = [];
      if (pinnedItemIds.includes(i.id)) flags.push('📌用戶指定必穿');
      else if (recentMainIdSet.has(i.id)) flags.push('近期已推薦-請避開');
      const flagStr = flags.length ? ` [${flags.join(' / ')}]` : '';
      return `ID:${i.id}${flagStr} | 名稱:${i.name} | 分類:${i.category} | 顏色:${i.color} | 適溫:${i.tempRange} | 版型:${i.fit} | 標籤:${(i.tags || []).join(',')}`;
    })
    .join('\n');

  const pinnedInstruction =
    pinnedItems.length > 0
      ? `\n📌 用戶指定必穿單品（固定不可更換、不可移除）：\n${pinnedItems
          .map(
            (p) =>
              `- ID:${p.id} | ${p.name}（分類:${p.category} / 顏色:${p.color} / 版型:${p.fit}）`
          )
          .join('\n')}\n規則：回傳的 itemIds「必須完整包含」上述所有必穿單品 ID，並依據它們的顏色、版型風格與當日氣溫，只補齊其餘尚未涵蓋的部位（${missingCats.join('、') || '可微調層次'}），絕不可替換已鎖定部位。\n`
      : '';

  const recentAvoidNames = Array.from(recentMainIdSet)
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean)
    .map((i) => `${i.id}(${i.name})`);

  const antiRepeatInstruction =
    recentAvoidNames.length > 0 || noOuterWasRecent
      ? `\n🔁 防重複輪換規則（最近 3 次已推薦過，本次請優先排除改選衣櫃內其他單品）：\n${
          recentAvoidNames.length > 0
            ? `- 近期已用單品（請盡量避開）：${recentAvoidNames.join('、')}\n`
            : ''
        }${
          preferSoloThisRound
            ? '- 本次請優先嘗試「無外套／單穿層次」造型（不選外套，改以有層次感的裇衫、Overshirt、格仔衫或針織單穿作為主角）。\n'
            : freshOuters.length > 0 && !coveredCats.has('外套')
            ? `- 若需搭配外套，優先從近期未穿過的外套挑選：${freshOuters.map((o) => `${o.id}(${o.name})`).join('、')}。\n`
            : ''
        }`
      : preferSoloThisRound
      ? '\n🔁 本次可採用「無外套／單穿層次」造型（不加外套，改以有設計感的上衣／襯衫／針織單穿搭配下身與配件）。\n'
      : '';

  const themeInstruction = activeTheme
    ? `\n🎨 本次指定風格主題：【${activeTheme.label}】— ${activeTheme.promptGuide}\n`
    : '';

  const prompt = `你是 29CM 韓系雜誌造型師。請根據當前天氣（${weather?.cityName || '香港'} ${temp}°C，濕度 ${weather?.humidity ?? 70}%）及情境（「${scenarioText?.trim() || '未指定場合，依本次風格主題自由發揮'}」），從下方衣櫃挑出一套完整穿搭（1件上衣、視風格與輪換可選0或1件外套、1件下身、1雙鞋履、可選1件配件）。
${themeInstruction}${pinnedInstruction}${antiRepeatInstruction}
⚖️ 重要多樣化要求：請平均探索衣櫃內各種風格單品（運動外套、皮褸、overshirt 襯衫外套、不同上衣／褲款與「無外套／單穿層次」），切勿重複優先選擇西裝外套（Suit Jacket / Blazer），除非用戶明確指定見工、面試、正式場合或已鎖定必穿。

衣櫃清單：
${inventoryText}

請嚴格只回傳 JSON（不要包含 markdown code fence），格式如下：
{
  "itemIds": ["item-xx", "..."],
  "reason": "一句繁體中文搭配理由（50字內）",
  "tip": "一句具體穿法貼士如捲袖/攝衫/露邊（50字內）"
}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    activeModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.9,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned);

  const aiChosenItems = (parsed.itemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);

  // Strictly guarantee ALL pinned items stay intact and only missing categories are filled from AI suggestions
  const finalItems = [];
  const usedIds = new Set();
  for (const p of pinnedItems) {
    if (!usedIds.has(p.id)) {
      finalItems.push(p);
      usedIds.add(p.id);
    }
  }
  for (const g of aiChosenItems) {
    if (usedIds.has(g.id)) continue;
    if (pinnedItems.length > 0 && coveredCats.has(g.category)) continue;
    finalItems.push(g);
    usedIds.add(g.id);
  }

  // Anti-repeat guard on AI outerwear choice: if AI still repeated a recent jacket (or forced a blazer
  // outside formal/smart_casual) when fresh alternatives exist, swap cleanly to a fresh jacket or solo layer.
  if (!coveredCats.has('外套') && !isFormalScenario) {
    const outerIdx = finalItems.findIndex((i) => i.category === '外套');
    if (outerIdx !== -1) {
      const pickedOuter = finalItems[outerIdx];
      const repeatedOuter = recentOuterIdSet.has(pickedOuter.id);
      const offThemeBlazer =
        activeTheme &&
        activeTheme.id !== 'smart_casual' &&
        SUIT_JACKET_PATTERN.test(`${pickedOuter.name} ${(pickedOuter.tags || []).join(' ')}`);

      if (repeatedOuter || offThemeBlazer) {
        if (preferSoloThisRound && finalItems.some((i) => i.category === '上衣')) {
          finalItems.splice(outerIdx, 1);
        } else if (freshOuters.length > 0) {
          const nonBlazerFresh = freshOuters.filter(
            (o) => !SUIT_JACKET_PATTERN.test(`${o.name} ${(o.tags || []).join(' ')}`)
          );
          const swapPool =
            activeTheme && activeTheme.id !== 'smart_casual' && nonBlazerFresh.length > 0
              ? nonBlazerFresh
              : freshOuters;
          finalItems[outerIdx] = swapPool[Math.floor(Math.random() * swapPool.length)];
        } else if (allowSoloThisRound && !noOuterWasRecent) {
          finalItems.splice(outerIdx, 1);
        }
      }
    }
  }

  if (finalItems.length < 2) {
    throw new Error('Gemini returned insufficient valid item IDs');
  }

  const isSoloLayer = !finalItems.some((i) => i.category === '外套');
  const reasonPrefix = activeTheme ? `【${activeTheme.label}】` : '';
  const rawReason = parsed.reason || '已由 Gemini AI 圍繞當前溫濕度與風格主題完成精選搭配。';
  const formattedReason =
    reasonPrefix && !rawReason.includes(activeTheme.label)
      ? `${reasonPrefix}${rawReason}`
      : rawReason;

  return {
    selectedItems: finalItems,
    canvasItems: layoutOutfitItemsOnCanvas(finalItems, canvasMode),
    reason: formattedReason,
    tip: parsed.tip || '穿法貼士：透過微調衣領與下擺層次，凸顯 175cm 俐落比例。',
    themeId: activeTheme?.id || null,
    themeLabel: activeTheme?.label || null,
    isSoloLayer,
    source: 'gemini',
    modelName: activeModel,
  };
}

/**
 * Gemini Vision: Automatically detects garment collar center (`collarAnchor`)
 * and shoulder width ratio (`shoulderWidthRatio`) for smart canvas alignment.
 */
export async function analyzeGarmentAnchorsWithGemini({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  imageDataUrl,
  category = '上衣',
}) {
  if (!apiKey?.trim()) return null;
  const imgPart = extractInlineImagePart(imageDataUrl);
  if (!imgPart) return null;

  const activeModel = model?.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    activeModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const prompt = `Analyze this trimmed clothing item image (category: ${category}).
Return ONLY a strict JSON object with normalized coordinates (0.0 to 1.0 relative to the image width and height):
{
  "collarAnchor": { "x": 0.5, "y": 0.14 },
  "shoulderWidthRatio": 0.72
}
Where:
- collarAnchor.x is the horizontal center of the collar/neckline opening (or top center for bottoms/shoes/accessories).
- collarAnchor.y is the vertical position of the collar opening center from top (0.0) to bottom (1.0).
- shoulderWidthRatio is the ratio of shoulder-to-shoulder width (or waistband width for bottoms) divided by full image width (0.2 to 0.98).`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [imgPart, { text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) return null;
  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned);

  return {
    collarAnchor: {
      x: clamp01(parsed?.collarAnchor?.x, 0.5),
      y: clamp01(parsed?.collarAnchor?.y, 0.14),
    },
    shoulderWidthRatio: clamp01(parsed?.shoulderWidthRatio, 0.72),
  };
}

/**
 * Gemini Vision: Automatically recognizes garment metadata + collar/shoulder anchors
 * from an uploaded or Ctrl+V pasted image to auto-fill the Add Item form.
 */
export async function recognizeGarmentMetadataWithGemini({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  imageDataUrl,
}) {
  if (!apiKey?.trim()) {
    throw new Error('請先於右側 AI 造型師「API 設定」填寫 Gemini API Key。');
  }
  const imgPart = extractInlineImagePart(imageDataUrl);
  if (!imgPart) {
    throw new Error('圖片格式無法解析，請重新貼上或上傳圖片。');
  }

  const activeModel = model?.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    activeModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const prompt = `你是一位熟悉韓國 29CM、Musinsa 與 Ader Error 風格的男裝電子衣櫃管理師。
請仔細辨識這張衣物圖片，並嚴格只回傳 JSON（不可包含 markdown 標記），格式如下：
{
  "name": "簡潔具時尚感的繁體中文單品名稱（若可見品牌或風格特徵可帶入，例如：復古深啡皮革短身外套）",
  "category": "必須嚴格為以下五選一：外套 | 上衣 | 下身 | 鞋履 | 配件",
  "color": "簡潔顏色名稱（例如：復古啡、深炭灰、淺藍、黑色、丹寧藍）",
  "tempRange": "建議適溫範圍（例如：10-18°C、15-24°C 或 全年）",
  "fit": "版型判斷（例如：Oversize、XL 寬鬆、闊腳打褶、標準寬鬆、厚底皮鞋、配件）",
  "tags": ["2至3個繁體中文或英文風格標籤，如 韓系復古, City Boy, Smart Casual"],
  "collarAnchor": { "x": 0.5, "y": 0.14 },
  "shoulderWidthRatio": 0.74
}
collarAnchor 為領口正中央相對圖片寬高的比例座標（0~1），shoulderWidthRatio 為肩寬佔圖片寬度比例（0.2~0.98）。`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [imgPart, { text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData?.error?.message || `Gemini Vision 辨識失敗 (HTTP ${res.status})`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned);

  const validCats = ['外套', '上衣', '下身', '鞋履', '配件'];
  const category = validCats.includes(parsed.category) ? parsed.category : '上衣';

  return {
    name: String(parsed.name || '').trim(),
    category,
    color: String(parsed.color || '').trim(),
    tempRange: String(parsed.tempRange || '15-24°C').trim(),
    fit: String(parsed.fit || '寬鬆').trim(),
    tags: Array.isArray(parsed.tags)
      ? parsed.tags.map((t) => String(t).trim()).filter(Boolean)
      : [],
    collarAnchor: {
      x: clamp01(parsed?.collarAnchor?.x, 0.5),
      y: clamp01(parsed?.collarAnchor?.y, 0.14),
    },
    shoulderWidthRatio: clamp01(parsed?.shoulderWidthRatio, 0.74),
  };
}

/**
 * Gemini Image Generation: Synthesizes a 29CM Korean Editorial flat-lay outfit image
 * with the outerwear jacket UNZIPPED halfway to naturally reveal the inner top & collar layering.
 */
export async function generateUnzippedFlatlayWithGemini({
  apiKey,
  preferredModel = '',
  fetchedModels = [],
  canvasGarments = [],
}) {
  if (!apiKey?.trim()) {
    throw new Error('請先於右側 AI 造型師「API 設定」輸入 Gemini API Key。');
  }
  if (!canvasGarments.length) {
    throw new Error('畫布上目前沒有任何單品，請先加入衣物再合成。');
  }

  // Build ordered candidate list of image-capable models
  const apiImageModels = (fetchedModels || [])
    .map((m) => m.id)
    .filter((id) => /image|banana|imagen/i.test(id));

  const candidateModels = Array.from(
    new Set(
      [
        preferredModel?.trim(),
        ...apiImageModels,
        ...DEFAULT_IMAGE_GEN_MODELS,
      ].filter(Boolean)
    )
  );

  const garmentDescriptions = canvasGarments
    .map(
      (g, idx) =>
        `${idx + 1}. 【${g.category}】${g.name}（顏色：${g.color}、版型：${g.fit}、風格：${(g.tags || []).join(' / ')}）${
          g.mainImage ? ' [附實物圖片]' : ' [無原圖，請依名稱與顏色忠實呈現]'
        }`
    )
    .join('\n');

  const prompt = `將以下這些單品組合成一張韓系雜誌 29CM / Ader Error 風格的高質感平鋪穿搭攝影圖（Editorial Flat-lay Outfit Photo）：

包含單品清單：
${garmentDescriptions}

關鍵構圖與細節要求：
1. 外套拉鍊必須「拉開一半」（或鈕扣敞開），自然露出裡面的內搭上衣、領口與下擺層次細節，呈現真實立體布料垂墜感。
2. 整體背景為乾淨柔和的暖米白／燕麥奶色（#F6F5F2），搭配自然漫射攝影棚柔光與細膩地面陰影。
3. 嚴格忠於所提供各單品圖片的顏色、材質、剪裁與細節（如皮質紋理、格紋、褲子打褶、黃色車線等），整齊錯落擺放成雜誌 Lookbook 單頁視覺比例（直向或微方構圖），不要在畫面中加入任何多餘文字或浮水印。`;

  const parts = [];
  for (const g of canvasGarments) {
    const imgPart = extractInlineImagePart(g.mainImage);
    if (imgPart) {
      parts.push({ text: `參考單品實拍圖：${g.name}（${g.category}，${g.color}）` });
      parts.push(imgPart);
    }
  }
  parts.push({ text: prompt });

  let lastError = null;

  for (const modelId of candidateModels) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelId
      )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
          },
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        lastError = new Error(
          `${modelId}: ${errData?.error?.message || `HTTP ${res.status}`}`
        );
        continue;
      }

      const json = await res.json();
      const respParts = json?.candidates?.[0]?.content?.parts || [];
      let imageDataUrl = '';
      let captionText = '';

      for (const p of respParts) {
        const inline = p.inlineData || p.inline_data;
        if (inline?.data) {
          const mime = inline.mimeType || inline.mime_type || 'image/png';
          imageDataUrl = `data:${mime};base64,${inline.data}`;
        } else if (p.text) {
          captionText += `${p.text}\n`;
        }
      }

      if (imageDataUrl) {
        return {
          imageDataUrl,
          caption: captionText.trim(),
          modelUsed: modelId,
        };
      }

      lastError = new Error(`${modelId} 僅回傳文字未回傳圖像，正在嘗試下一個圖像生成模型。`);
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error(
    `無法產生合成圖像（已嘗試：${candidateModels.join(', ')}）。${
      lastError?.message || '請確認你的 API Key 已開啟 Gemini 圖像生成模型權限，或在下方輸入支援圖像生成的模型代號。'
    }`
  );
}
