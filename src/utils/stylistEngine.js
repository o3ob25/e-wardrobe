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
 * Exact 175cm Proportion Reference Line coordinates (canvas-relative percentages):
 * Canvas top = 175cm (0%), bottom = 0cm (100%).
 * Desktop (>= 768px): 鞋履 (1) -> 下身 (2) -> 上衣 (3) -> 外套 (4) -> 配件 (5).
 */
export const PROPORTION_CATEGORY_SLOTS = {
  鞋履: { x: 50, y: 86, widthPct: null, heightPct: 12, zIndex: 1 },
  下身: { x: 50, y: 40, widthPct: null, heightPct: 53, zIndex: 2 },
  上衣: { x: 50, y: 17, widthPct: null, heightPct: 36, zIndex: 3 },
  外套: { x: 50, y: 17, widthPct: null, heightPct: 36, zIndex: 4 },
  配件: { x: 72, y: 42, widthPct: null, heightPct: 18, zIndex: 5 },
};

/**
 * Mobile portrait (< 768px) 175cm mannequin alignment:
 * Matches narrow portrait silhouette width & elevates shoes (z-index: 3) above bottoms (z-index: 2).
 */
export const MOBILE_PROPORTION_CATEGORY_SLOTS = {
  下身: { x: 50, y: 41, widthPct: 40, heightPct: 46, zIndex: 2 },
  鞋履: { x: 50, y: 85, widthPct: null, heightPct: 11, zIndex: 3 },
  上衣: { x: 50, y: 17.5, widthPct: 50, heightPct: 35, zIndex: 4 },
  外套: { x: 50, y: 17.5, widthPct: 52, heightPct: 35, zIndex: 5 },
  配件: { x: 72, y: 42, widthPct: null, heightPct: 18, zIndex: 6 },
};

export function getProportionSlotForCategory(category, isMobile = false) {
  const table = isMobile ? MOBILE_PROPORTION_CATEGORY_SLOTS : PROPORTION_CATEGORY_SLOTS;
  return table[category] || table['上衣'];
}

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_MODEL = DEFAULT_GEMINI_MODEL;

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
  variationSeed,
  pinnedItems = []
) {
  let score = 50;
  const { min, max, isAllYear } = parseTempRange(item.tempRange);

  // Temperature fit
  if (!isAllYear) {
    if (temp >= min && temp <= max) {
      const center = (min + max) / 2;
      score += 34 - Math.abs(temp - center) * 1.1;
    } else {
      const dist = temp < min ? min - temp : temp - max;
      score -= dist * 5;
    }
  } else {
    score += 12;
  }

  const blob = `${item.name} ${item.color} ${item.fit} ${(item.tags || []).join(' ')}`.toLowerCase();

  // Humidity consideration: high humidity prefers breathable shirts/draped pants over heavy leather/knit
  if (humidity >= 75 && temp >= 18) {
    if (/皮|針織|冷衫|knit/.test(blob)) score -= 18;
    if (/oxford|裇衫|風琴|清爽/.test(blob)) score += 10;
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
    // Avoid monochromatic overload on bright colors; neutral black/charcoal/grey/white pair effortlessly
    if (/黑|炭灰|灰|白|淺藍/.test(item.color || '')) {
      score += 6;
    }
  }

  // Scenario intent matching
  if (/見工|面試|smart casual|smartcasual|返工|正式|斯文|顯瘦|俐落|正裝|西裝/.test(scenarioLower)) {
    if (/smart casual|smartcasual|見工|面試|西裝|領帶|suit|tie|slacks|顯瘦|oxford|風琴|皮鞋|dr\. martens|黑色/.test(blob)) score += 32;
    if (/運動|格仔連帽|牛仔/.test(blob)) score -= 22;
  }

  if (/福岡|旅行|行街|日本|冬|冷|寒/.test(scenarioLower)) {
    if (/皮褸|冷衫|打褶|闊腳|復古|有線耳機|厚底/.test(blob)) score += 20;
  }

  if (/約會|溫柔|咖啡|cafe|文青|清爽/.test(scenarioLower)) {
    if (/粉紅|淺藍|溫柔|針織|復古|有線耳機/.test(blob)) score += 26;
  }

  if (/街頭|city boy|潮流|型格|休閒|運動/.test(scenarioLower)) {
    if (/city boy|街頭|闊腳|運動|格仔|airpods|oversize/.test(blob)) score += 25;
  }

  if (/復古|古著|vintage|皮革/.test(scenarioLower)) {
    if (/復古|皮革|牛仔|dr\. martens|有線耳機/.test(blob)) score += 28;
  }

  // Deterministic subtle rotation so repeated clicks cycle nicely
  const hash =
    item.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + variationSeed * 17;
  score += (hash % 13) - 6;

  return score;
}

/**
 * Generates clean coordinates for canvas placement in Flat-Lay, Editorial Offset (29CM 錯位平鋪),
 * or 175cm Proportion mode (supports separate mobile <768px tuning while keeping desktop unchanged).
 */
export function layoutOutfitItemsOnCanvas(
  selectedItems,
  canvasMode = 'flatlay',
  { isMobile = false } = {}
) {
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
    // 175cm Proportion Reference Line (desktop unchanged; mobile <768px uses tailored slots & shoe z-index 3 > bottom 2)
    const slots = isMobile ? MOBILE_PROPORTION_CATEGORY_SLOTS : PROPORTION_CATEGORY_SLOTS;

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
        y: Math.min(74, slot.y + idx * 20),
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
  variationSeed = 0,
  pinnedItemIds = [],
}) {
  const temp = weather?.temp ?? 18;
  const humidity = weather?.humidity ?? 70;
  const scenarioLower = scenarioText.toLowerCase();

  const pinnedIdSet = new Set(pinnedItemIds || []);
  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCategories = new Set(pinnedItems.map((i) => i.category));

  const pickBest = (category) => {
    const candidates = items.filter(
      (i) => i.category === category && !pinnedIdSet.has(i.id)
    );
    if (!candidates.length) return null;
    const scored = candidates
      .map((item) => ({
        item,
        score: scoreItemForContext(
          item,
          temp,
          humidity,
          scenarioLower,
          variationSeed,
          pinnedItems
        ),
      }))
      .sort((a, b) => b.score - a.score);
    return scored[0].item;
  };

  // Always retain ALL pinned must-wear items and only fill missing categories
  const selected = [...pinnedItems];
  const filledCategories = [];

  const pinnedSuggestsOuter = pinnedItems.some((p) =>
    /領帶|tie|正裝|西裝褲|suit slacks/i.test(`${p.name} ${(p.tags || []).join(' ')}`)
  );
  const needOuter =
    !coveredCategories.has('外套') &&
    (temp <= 20 ||
      pinnedSuggestsOuter ||
      /外套|皮褸|西裝|冷|寒|福岡|日本|冬/.test(scenarioLower));

  if (needOuter) {
    const outer = pickBest('外套');
    if (outer) {
      selected.push(outer);
      filledCategories.push('外套');
    }
  }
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

  // Build curated editorial reason & styling tip in Traditional Chinese
  const isFormal = /見工|面試|smart casual|返工|正式/.test(scenarioLower);
  const isFukuoka = /福岡|日本|旅行/.test(scenarioLower) || weather?.cityId === 'fukuoka';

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
    reason = `📌 已鎖定必穿${pinnedSummary}${moreLabel}，依 ${temp}°C（濕度 ${humidity}%）與色系版型協調度${filledLabel}。`;
    tip =
      outerItem && topItem
        ? '穿法貼士：以鎖定單品為視覺重心，外套敞開微露內搭領口與下擺，配厚底皮鞋拉長 175cm 比例。'
        : '穿法貼士：圍繞必穿單品保持其餘單品色系簡潔，微攝前擺或捲起兩摺袖口更顯俐落。';
  } else if (isFormal) {
    reason = `針對 ${temp}°C（濕度 ${humidity}%）與 Smart Casual 需求，以俐落線條配合垂墜感褲型打造 175cm 顯瘦 3:7 比例。`;
    tip = '穿法貼士：裇衫解開第一粒鈕扣並微攝前擺露出褲頭打褶，捲起兩摺袖口露出手腕更顯清爽俐落。';
  } else if (temp <= 15) {
    reason = `${weather?.cityName || ''}氣溫偏涼（${temp}°C），以「${outerItem?.name || '外套'}」疊穿「${topItem?.name || '上衣'}」兼顧保暖與韓系輪廓層次。`;
    tip = '穿法貼士：外套敞開穿並讓內搭衣領及下擺微露 2–3cm 形成視覺分層，下配闊腳褲與厚底皮鞋拉高重心。';
  } else if (temp <= 21) {
    reason = `${temp}°C 微涼天氣最適合韓系寬鬆層次，${isFukuoka ? '輕鬆應對福岡室內外溫差，' : ''}兼顧街頭鬆弛感與修長比例。`;
    tip = '穿法貼士：上寬下闊時可將內搭半攝或拉高腰線，搭配耳機配件點亮 29CM Editorial 造型感。';
  } else {
    reason = `${temp}°C 偏暖潮濕（濕度 ${humidity}%），精簡為透氣單層上衣配寬鬆下身，保持清爽 City Boy 輪廓。`;
    tip = '穿法貼士：Oversize 裇衫可捲起袖口至前臂中段，搭配厚底皮鞋平衡寬褲垂墜感而不顯矮。';
  }

  const isMobileViewport =
    typeof window !== 'undefined' && window.innerWidth < 768;

  return {
    selectedItems: selected,
    canvasItems: layoutOutfitItemsOnCanvas(selected, canvasMode, {
      isMobile: isMobileViewport,
    }),
    reason,
    tip,
    source: 'local',
  };
}

export function buildStylingPrompt({
  items,
  weather,
  scenarioText,
  canvasItems,
  pinnedItemIds = [],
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

  return [
    '你是一位熟悉韓國 29CM、Musinsa 與 Ader Error 美學的專業男裝造型師（目標身形參考：175cm）。請根據以下我的個人電子衣櫃與即時情境，以繁體中文提供具體、實用且有雜誌質感的穿搭建議：',
    '',
    `📍 當前地點與天氣：${cityLabel}｜氣溫 ${tempLabel}｜濕度 ${humidityLabel}｜${condLabel}`,
    `🎯 穿搭情境需求：${scenarioText?.trim() || '日常韓系都會穿搭，追求俐落比例與層次感'}`,
    pinnedBlock,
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
    userQuestion: userMessage,
  });

  const recentHistory = chatHistory.slice(-6).map((msg) => ({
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
        ...recentHistory,
        {
          role: 'user',
          parts: [{ text: contextPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.75,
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
}) {
  if (!apiKey?.trim()) {
    throw new Error('No API key');
  }

  const activeModel = model?.trim() || DEFAULT_GEMINI_MODEL;
  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCats = new Set(pinnedItems.map((i) => i.category));
  const missingCats = ['外套', '上衣', '下身', '鞋履', '配件'].filter(
    (c) => !coveredCats.includes(c)
  );

  const inventoryText = items
    .map(
      (i) =>
        `ID:${i.id}${pinnedItemIds.includes(i.id) ? ' [📌用戶指定必穿]' : ''} | 名稱:${i.name} | 分類:${i.category} | 顏色:${i.color} | 適溫:${i.tempRange} | 版型:${i.fit} | 標籤:${(i.tags || []).join(',')}`
    )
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

  const prompt = `你是 29CM 韓系雜誌造型師。請根據當前天氣（${weather?.cityName || '香港'} ${weather?.temp ?? 18}°C，濕度 ${weather?.humidity ?? 70}%）及情境（「${scenarioText || '日常韓系高比例穿搭'}」），從下方衣櫃挑出一套最適合的完整穿搭（1件上衣、氣溫合適可加1件外套、1件下身、1雙鞋履、可選1件配件）。
${pinnedInstruction}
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
        temperature: 0.65,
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

  if (finalItems.length < 2) {
    throw new Error('Gemini returned insufficient valid item IDs');
  }

  const isMobileViewport =
    typeof window !== 'undefined' && window.innerWidth < 768;

  return {
    selectedItems: finalItems,
    canvasItems: layoutOutfitItemsOnCanvas(finalItems, canvasMode, {
      isMobile: isMobileViewport,
    }),
    reason: parsed.reason || '已由 Gemini AI 圍繞必穿單品與當前溫濕度完成精選搭配。',
    tip: parsed.tip || '穿法貼士：透過微調衣領與下擺層次，凸顯 175cm 俐落比例。',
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
