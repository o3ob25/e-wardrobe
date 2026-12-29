/**
 * Dual-mode AI Stylist Engine:
 * 1. Local deterministic/smart outfit recommendation engine (works instantly offline)
 * 2. Gemini 2.5 Flash API integration (when API key is provided)
 * 3. Structured Traditional Chinese prompt generator for one-click clipboard copy
 */

import {
  isShortsItem,
  isShortSleeveTeeItem,
  isBaseLayerTopItem,
  isLightSummerLayerItem,
  isAutumnWinterAccessoryItem,
  itemMatchesSeasonMode,
  filterItemsByStrictSeasonMode,
  formatItemSeasonLabels,
} from './seasons.js';
import {
  ITEM_CATEGORIES,
  TAXONOMY_MAP,
  inferTaxonomyForItem,
} from './taxonomy.js';

/**
 * 專業男裝穿搭憲法（System Prompt・繁體中文香港書面語）
 * 完整寫入所有 Gemini AI 穿搭請求（自動搭配＋造型顧問對話）與「一鍵複製配搭 Prompt」。
 */
export const MENSWEAR_STYLING_CONSTITUTION = `你是一位精通韓系簡約、日系 City Boy 與復古街頭風格的專業男裝造型師，專門針對香港潮濕多變氣候與 175cm 偏寬鬆（Oversize / Wide）身形比例進行實戰配搭。你的目標是搭出『有層次、乾淨、自然有型，但絕不怪異破格』的日常造型，並全程使用道地繁體中文（香港）書面語（如裇衫、T 裇、背囊、斜孭袋、波鞋／運動鞋、冷帽、領呔）。你必須嚴格遵守以下六大規則：

【一、衣物物理層級與絕對禁區（最高優先級，絕不可違反）】
1. 嚴格按「主分類／細分類」區分三層結構：
   - 內層（Base / 內膽）：素色／打底 T 裇、印花／造型短袖 T 裇、長袖／七分袖 T 裇、薄冷衫。
   - 中／外搭裇衫層（Casual Overshirt）：所有「休閒扣鈕裇衫」（包括休閒長袖裇衫、休閒短袖裇衫、格仔／牛津寬鬆／牛仔／燈芯絨裇衫、Oversize 版型）一律視為輕薄外搭層（與「商務／正裝裇衫」區分）。
   - 厚中層（Mid）：衛衣／連帽衛衣、冷衫／針織衫。
   - 外層（Outer）：短外套／皮褸、大衣／風衣、運動／機能外套（Track Jacket）、連帽／拉鍊衛衣外套、西裝外套、開胸針織外套。
2. 嚴禁真空着外套（強制內膽規定）：只要穿搭揀選了任何「外套」（短外套／皮褸、運動／機能外套、連帽／拉鍊衛衣外套、開胸針織外套、西裝外套、大衣／風衣等），必須同時從衣櫃揀選一件合適的「內搭上衣（Base Layer）」（優先選「素色／打底 T 裇」，寒涼天氣可選「長袖／七分袖 T 裇」或薄冷衫），絕對不可只單穿外套配下身。
3. 休閒扣鈕裇衫強制配內膽＋嚴禁攝衫：
   - 凡揀選「休閒長袖裇衫」或「休閒短袖裇衫」（格仔、牛津寬鬆、牛仔／燈芯絨、Oversize 等非商務正裝裇衫），必須同時揀選一件「素色／打底 T 裇」作為「內膽（Inner Tee）」配在裡面，絕不可當作單穿無內膽。
   - 除非「商務／正裝裇衫」（Smart Casual 正裝需求），所有休閒扣鈕裇衫一律預設為「自然放衫尾（Untucked）」或「打開鈕扣當薄外套著」；嚴禁在造型評語或建議中叫用戶將休閒裇衫攝入／枕入褲頭！
4. 絕對禁止錯誤疊穿：絕不可將任何『外套類（短外套／皮褸、運動／機能外套、連帽／拉鍊衛衣外套、開胸針織外套、西裝外套等）』或『衛衣／連帽衛衣』穿在『裇衫』裡面；運動／機能外套只限打開或拉至胸口，內搭圓領短袖 T 裇或素色／打底 T 裇（嚴禁內襯裇衫或衛衣）。

【二、香港氣候實戰與分層公式】
1. 27°C 以上（炎熱夏日）：採『短袖主導』，短袖 T 裇（或休閒短袖裇衫打開內襯素色／打底 T 裇）配短褲／及膝褲或透氣寬鬆長褲。除非使用者開啟『冷氣房模式』，否則嚴禁硬加外套；若開啟冷氣房模式，額外配搭一件薄休閒長袖裇衫敞開外搭（內襯短袖 T 裇）。
2. 21–26°C（微暖／換季期）：極力推薦兩大黃金公式——（a）短袖 T 裇＋寬鬆長褲；（b）經典 City Boy『上長下短』：寬鬆休閒長袖裇衫（自然放衫尾打開不扣，內搭素色／打底 T 裇）／輕薄運動外套（內搭圓領 T 裇）＋及膝短褲，營造清爽層次感。
3. 15–20°C（香港標準涼爽秋冬）：首選『素色／打底 T 裇內膽＋長袖外套／打開或微扣的寬鬆休閒長袖裇衫＋長褲』，方便進出室內外隨時穿脫；避免在 17–20°C 硬將長袖牛津裇衫塞進拉鍊外套或皮褸內。
4. 14°C 以下（寒冷天氣）：採用三明治穿法（內搭素色／打底 T 裇或長袖／七分袖 T 裇＋休閒裇衫／冷衫／針織衫中層＋皮褸或大衣外層＋長褲）。

【三、三大核心穿搭常識鐵律（最高原則）】
1. 季節與材質一致性：嚴禁將厚重／保暖材質（如 Beanie 冷帽、毛帽、冷衫／針織、厚皮革、毛呢、頸巾、手套）配搭明顯夏季單品（如短袖 T 裇配短褲／及膝褲），除非氣溫低於 18°C 或整體為明確秋冬層次穿搭。
2. 寧缺勿濫原則：配飾（帽款、袋款、領呔／頸巾、首飾等）並非必須項；若候選清單中沒有與風格、顏色或季節相符的單品，應直接留空不配，絕不為填滿欄位而夾硬塞入不搭調的配飾。
3. 風格與比例審美：優先以韓系簡約、City Boy 或復古（Vintage）寬鬆比例為基準，確保全身主色不超過 3 種並維持上下身輪廓平衡（上短下長、上寬下寬支點、上長下短）。

【四、風格統一與安全混搭邊界（有型但不破格）】
1. 鼓勵高質感跨風格混搭（High-Low 街頭 × City Boy × 運動）：
   - 日常出街（未開啟 Smart Casual）允許選用西裝外套與西褲／風琴褲，但必須徹底去除返工感：西裝外套配衛衣／連帽衛衣／T 裇＋牛仔／休閒長褲／氣球褲／工裝褲／運動棉褲＋運動鞋（嚴禁搭商務正裝裇衫、領呔或皮鞋）；西褲／風琴褲配街頭上衣（Oversize T 裇、衛衣、運動／機能外套、皮褸或開胸休閒裇衫）＋運動鞋營造 City Boy 鬆弛感；嚴禁選用領呔。
   - 開啟 Smart Casual 時，解鎖西裝外套內搭裇衫、領呔及西褲／風琴褲配皮鞋／靴款等斯文與半正式層次配搭。
   - 復古啡色皮褸＋黑色或炭灰西褲／風琴褲；運動／機能外套＋素色垂墜闊褲或牛仔褲。
2. 避雷準則：避免將強烈運動感單品與斯文扣領牛津裇衫混穿；日常應優先拆開混搭素色基本款，免得像穿體育服。

【五、色彩配搭與鞋袋數量規範】
1. 全身三色原則：整體主色不超過 3 種（黑、白、灰、炭灰屬無彩色系，可自由疊加）。
2. 零失誤配色：黑白炭灰韓系極簡、復古深啡配水洗藍牛或白黑內搭、白色運動外套配炭灰或黑長褲。
3. 數量規則（配飾三層級管理）：
   - **耳機／數碼裝備（每次穿搭必選 1 款，不可留空）**：用戶每次外出必定攜帶耳機（如「AirPods Max」或「Apple 有線耳機／EarPods」等）。夏季炎熱、韓系極簡、日系復古、Smart Casual 或清爽造型優先選用「Apple 有線耳機／EarPods」；秋冬層次、街頭感、City Boy 或較具份量感外套造型優先選用「AirPods Max」，並於造型說明簡述選用原因。
   - **眼鏡／太陽眼鏡（近視佩戴邏輯，不與首飾衝突）**：用戶有近視，日常非戴眼鏡即戴隱形眼鏡。若穿搭選入「眼鏡／太陽眼鏡」單品代表建議佩戴該副鏡框；若穿搭沒有顯示任何眼鏡單品，代表「佩戴隱形眼鏡」（適合運動感、清爽造型或無需鏡框時），請於造型說明中自然註明以隱形眼鏡配搭，切勿寫成漏空配飾。
   - **其餘配飾（帽款、領呔／頸巾、首飾、袋款）寧缺勿濫**：袋款（背囊、斜孭袋／側孭袋、手提袋／Tote Bag）最多 1 個；帽款、領呔與袋款皆非必須項，若候選清單中沒有季節、顏色或風格相符的單品，應直接留空不配（夏季／≥18°C 單穿嚴禁冷帽／Beanie；僅於 Smart Casual 開啟時才配搭領呔）。

【六、輸出細節與多樣性要求】
1. 每次搭配必須主動輪換衣櫃單品，避免反覆只挑選同一兩件安全牌。
2. 在造型說明中，必須具體交代『實穿動作細節』（例如：外搭休閒裇衫全開不扣或自然放衫尾、內襯素色／打底 T 裇微露領口、外套拉鍊拉至胸口露出內搭 T 裇、袖口向上反摺兩摺等），嚴禁建議將休閒裇衫攝入／枕入褲頭。`;

export const CATEGORY_STANDARD_WIDTHS = {
  外套: 240,
  上衣: 240,
  下身: 250,
  鞋履: 130,
  袋款: 135,
  配飾: 105,
  配件: 110,
};

export function getStandardWidthForCategory(category) {
  return CATEGORY_STANDARD_WIDTHS[category] || 220;
}

/**
 * Unified 175cm Proportion Reference Line coordinates inside the fixed 3:4 stage container.
 * Shared identically across Desktop & Mobile (zero viewport branching) using width% + height: auto.
 * Layering Z-Index: 下身 (2) -> 鞋履 (3) -> 上衣 (4) -> 外套 (5) -> 袋款 (6) -> 配飾 (7).
 */
export const PROPORTION_CATEGORY_SLOTS = {
  下身: { x: 50, y: 45, widthPct: 35, zIndex: 2 },
  短褲: { x: 50, y: 45, widthPct: 32, maxHeightPct: 26.5, isShorts: true, zIndex: 2 },
  上衣: { x: 50, y: 18, widthPct: 40, zIndex: 4 },
  外套: { x: 50, y: 18, widthPct: 42, zIndex: 5 },
  袋款: { x: 14, y: 46, widthPct: 21, zIndex: 6 },
  左配飾: { x: 14, y: 18, widthPct: 18, zIndex: 7 },
  帽款: { x: 86, y: 12, widthPct: 18, zIndex: 7 },
  配飾: { x: 86, y: 40, widthPct: 18, zIndex: 7 },
  鞋履: { x: 86, y: 74, widthPct: 21, zIndex: 6 },
  配件: { x: 86, y: 40, widthPct: 18, zIndex: 7 },
};

export function getProportionSlotForCategory(category) {
  return PROPORTION_CATEGORY_SLOTS[category] || PROPORTION_CATEGORY_SLOTS['上衣'];
}

export function getProportionSlotForGarment(garment) {
  if (isShortsItem(garment)) {
    return PROPORTION_CATEGORY_SLOTS['短褲'];
  }
  if (garment?.sub_category === '帽款' || isHatItem(garment)) {
    return PROPORTION_CATEGORY_SLOTS['帽款'];
  }
  if (
    garment?.sub_category === '領呔／頸巾' ||
    garment?.sub_category === '眼鏡／太陽眼鏡' ||
    garment?.sub_category === '首飾／其他配飾' ||
    garment?.sub_category === '眼鏡／飾物' ||
    garment?.sub_category === '皮帶' ||
    garment?.sub_category === '襪款'
  ) {
    return PROPORTION_CATEGORY_SLOTS['左配飾'];
  }
  return getProportionSlotForCategory(garment?.category);
}

export const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';
export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

export const PRESET_OPENAI_MODELS = [
  { id: 'gpt-4o-mini', label: 'gpt-4o-mini（OpenAI 預設｜快速均衡）' },
  { id: 'gpt-4o', label: 'gpt-4o（OpenAI 旗艦造型解析）' },
  { id: 'gpt-4.1-mini', label: 'gpt-4.1-mini（OpenAI 高性價比）' },
  { id: 'deepseek-chat', label: 'deepseek-chat（DeepSeek API 兼容）' },
  { id: 'openai/gpt-4o-mini', label: 'openai/gpt-4o-mini（OpenRouter 兼容）' },
  { id: 'google/gemini-3.8-flash', label: 'google/gemini-3.8-flash（OpenRouter 兼容）' },
];

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const FALLBACK_GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_MODEL = DEFAULT_GEMINI_MODEL;

export const GEMINI_QUICK_PRESETS = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite' },
];

export const GEMINI_LITE_PRESETS = [
  { id: '', label: '跟隨主力模型' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite' },
  { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite' },
];

export const GEMINI_THINKING_LEVEL_OPTIONS = [
  { id: 'default', label: '預設' },
  { id: 'medium', label: '中等' },
  { id: 'low', label: '低' },
];

export const GEMINI_USAGE_EVENT = 'e-wardrobe:gemini-usage';
const LAST_GEMINI_USAGE_KEY = 'e_wardrobe_last_gemini_usage_v1';
const OUTFIT_CACHE_KEY = 'e_wardrobe_outfit_cache_v1';
const OUTFIT_CACHE_MAX_ENTRIES = 12;

let lastGeminiUsageMemory = null;

export function getLastGeminiUsage() {
  if (lastGeminiUsageMemory) return lastGeminiUsageMemory;
  try {
    const raw = localStorage.getItem(LAST_GEMINI_USAGE_KEY);
    if (!raw) return null;
    lastGeminiUsageMemory = JSON.parse(raw);
    return lastGeminiUsageMemory;
  } catch {
    return null;
  }
}

function recordGeminiUsage({ model, task = 'core', usageMetadata, latencyMs }) {
  const inputTokens = usageMetadata?.promptTokenCount ?? null;
  const outputTokens = usageMetadata?.candidatesTokenCount ?? null;
  const thinkingTokens = usageMetadata?.thoughtsTokenCount ?? 0;
  const totalTokens = usageMetadata?.totalTokenCount ?? null;

  const entry = {
    model,
    task,
    inputTokens,
    outputTokens,
    thinkingTokens,
    totalTokens,
    latencyMs: typeof latencyMs === 'number' ? Math.round(latencyMs) : null,
    at: new Date().toISOString(),
  };
  lastGeminiUsageMemory = entry;

  console.info(
    `[Gemini Usage] task=${task} model=${model} latency=${entry.latencyMs ?? '-'}ms | in=${
      inputTokens ?? '-'
    } out=${outputTokens ?? '-'} think=${thinkingTokens ?? 0} total=${totalTokens ?? '-'}`
  );

  try {
    localStorage.setItem(LAST_GEMINI_USAGE_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(GEMINI_USAGE_EVENT, { detail: entry }));
    }
  } catch {
    // ignore
  }
  return entry;
}

export function normalizeGeminiModelId(model) {
  const raw = String(model || '').trim();
  if (!raw) return DEFAULT_GEMINI_MODEL;
  if (/^gemini-(?:1\.[05].*|2\.0-flash(?:-exp|-lite)?|pro)$/i.test(raw)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return raw;
}

export function resolveGeminiModelForTask({
  task = 'core',
  primaryModel = DEFAULT_GEMINI_MODEL,
  liteModel = '',
} = {}) {
  if (task === 'lite' && String(liteModel || '').trim()) {
    return normalizeGeminiModelId(liteModel);
  }
  return normalizeGeminiModelId(primaryModel);
}

export function modelSupportsThinkingConfig(modelId = '') {
  const lower = String(modelId || '').toLowerCase();
  if (!lower) return false;
  if (/lite|image|imagen|embedding|tts|audio|1\.[05]|2\.0-flash/i.test(lower)) {
    return false;
  }
  return /gemini-(?:2\.5|3\.|4\.)/i.test(lower);
}

export function buildThinkingConfig(modelId = '', thinkingLevel = 'default') {
  const level = String(thinkingLevel || 'default').trim().toLowerCase();
  if (level !== 'low' && level !== 'medium') return null;
  if (!modelSupportsThinkingConfig(modelId)) return null;
  if (/gemini-2\.5/i.test(modelId)) {
    return { thinkingBudget: level === 'low' ? 512 : 2048 };
  }
  return { thinkingLevel: level };
}

const GEMINI_FRIENDLY_ERROR_HINT = (status, rawMsg = '') => {
  const lower = String(rawMsg || '').toLowerCase();
  if (status === 400 && /api[_ ]?key|invalid/i.test(lower)) {
    return '❌ API Key 無效（請檢查有否多餘空格或未啟用 Generative Language API）';
  }
  if (status === 401 || status === 403) {
    return '❌ API Key 無效或權限不足（403）';
  }
  if (status === 404) {
    return `❌ 找不到指定模型（404）：${rawMsg || '請轉用 gemini-2.5-flash 或點擊「讀取可用模型」'}`;
  }
  if (status === 429 || /quota|rate|exhausted/i.test(lower)) {
    return '❌ 額度已滿或請求過頻（429 Quota Exceeded）';
  }
  return `❌ 連線失敗（HTTP ${status || 'Network'}）：${rawMsg || '請檢查網絡連線'}`;
};

async function fetchGeminiGenerateContent({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  body,
  thinkingLevel = 'default',
  task = 'core',
  allowDowngrade = true,
}) {
  const cleanedKey = String(apiKey || '').trim();
  if (!cleanedKey) {
    throw new Error('請先填寫 Gemini API Key');
  }

  const primaryModel = normalizeGeminiModelId(model);
  const candidates =
    allowDowngrade && primaryModel !== FALLBACK_GEMINI_MODEL
      ? [primaryModel, FALLBACK_GEMINI_MODEL]
      : [primaryModel];

  let lastError = null;
  for (let idx = 0; idx < candidates.length; idx++) {
    const candidateModel = candidates[idx];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      candidateModel
    )}:generateContent?key=${encodeURIComponent(cleanedKey)}`;

    const buildRequestBody = (includeThinking) => {
      const nextBody = {
        ...body,
        generationConfig: { ...(body?.generationConfig || {}) },
      };
      if (includeThinking) {
        const tc = buildThinkingConfig(candidateModel, thinkingLevel);
        if (tc) {
          nextBody.generationConfig.thinkingConfig = tc;
        }
      } else {
        delete nextBody.generationConfig.thinkingConfig;
      }
      return nextBody;
    };

    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildRequestBody(true)),
    });

    // If model rejects thinkingConfig with HTTP 400, retry once without thinkingConfig
    if (!res.ok && res.status === 400) {
      const firstErr = await res.json().catch(() => ({}));
      const firstMsg = firstErr?.error?.message || '';
      if (/thinking/i.test(firstMsg)) {
        console.warn(`[Gemini] ${candidateModel} rejected thinkingConfig, retrying without it.`);
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildRequestBody(false)),
        });
      } else {
        const latencyMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime;
        lastError = new Error(`Gemini HTTP 400: ${firstMsg || 'Bad Request'}`);
        lastError.httpStatus = 400;
        lastError.rawMessage = firstMsg || 'Bad Request';
        lastError.latencyMs = Math.round(latencyMs);
        break;
      }
    }

    const latencyMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime;

    if (res.ok) {
      const json = await res.json();
      const usage = recordGeminiUsage({
        model: candidateModel,
        task,
        usageMetadata: json?.usageMetadata,
        latencyMs,
      });
      return {
        json,
        usedModel: candidateModel,
        downgraded: idx > 0,
        latencyMs: Math.round(latencyMs),
        usage,
      };
    }

    const errData = await res.json().catch(() => ({}));
    const rawMsg = errData?.error?.message || `HTTP ${res.status}`;
    lastError = new Error(`Gemini HTTP ${res.status}: ${rawMsg}`);
    lastError.httpStatus = res.status;
    lastError.rawMessage = rawMsg;
    lastError.latencyMs = Math.round(latencyMs);

    // Auto fallback to FALLBACK_GEMINI_MODEL (gemini-2.5-flash) when a model returns 404 or 429
    if (idx === 0 && candidates.length > 1 && (res.status === 404 || res.status === 429)) {
      console.warn(
        `[Gemini] ${candidateModel} returned ${res.status}, auto-downgrading to ${candidates[1]}`
      );
      continue;
    }
    break;
  }

  throw lastError || new Error('Gemini API 請求失敗');
}

export async function testGeminiConnection({
  apiKey = '',
  envApiKey = '',
  model = DEFAULT_GEMINI_MODEL,
  thinkingLevel = 'default',
} = {}) {
  const effectiveKey = resolveEffectiveApiKey(apiKey, envApiKey);
  if (!effectiveKey) {
    return {
      ok: false,
      model: normalizeGeminiModelId(model),
      latencyMs: null,
      message: '❌ 請先填寫 Gemini API Key',
    };
  }
  try {
    const { usedModel, downgraded, latencyMs } = await fetchGeminiGenerateContent({
      apiKey: effectiveKey,
      model,
      thinkingLevel,
      task: 'test',
      body: {
        contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }],
        generationConfig: { maxOutputTokens: 16, temperature: 0 },
      },
      allowDowngrade: true,
    });
    return {
      ok: true,
      model: usedModel,
      downgraded,
      latencyMs,
      message: downgraded
        ? `✅ 連線成功（已自動降級至 ${usedModel} · ${latencyMs}ms）`
        : `✅ 連線成功（${usedModel} · ${latencyMs}ms）`,
    };
  } catch (err) {
    const msTag = typeof err?.latencyMs === 'number' ? ` · ${err.latencyMs}ms` : '';
    return {
      ok: false,
      model: normalizeGeminiModelId(model),
      latencyMs: err?.latencyMs ?? null,
      message: `${GEMINI_FRIENDLY_ERROR_HINT(err?.httpStatus || 0, err?.rawMessage || err?.message)}${msTag}`,
    };
  }
}

export async function testOpenAiConnection({
  apiKey = '',
  envApiKey = '',
  baseUrl = DEFAULT_OPENAI_BASE_URL,
  model = DEFAULT_OPENAI_MODEL,
} = {}) {
  const effectiveKey = resolveEffectiveApiKey(apiKey, envApiKey);
  if (!effectiveKey) {
    return { ok: false, model: model || DEFAULT_OPENAI_MODEL, message: '❌ 請先填寫 OpenAI API Key' };
  }
  const activeModel = String(model || '').trim() || DEFAULT_OPENAI_MODEL;
  const endpoint = `${normalizeOpenAiBaseUrl(baseUrl)}/chat/completions`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveKey}`,
      },
      body: JSON.stringify({
        model: activeModel,
        max_tokens: 8,
        temperature: 0,
        messages: [{ role: 'user', content: 'Reply OK' }],
      }),
    });
    if (res.ok) {
      return {
        ok: true,
        model: activeModel,
        message: `✅ 連線成功（${activeModel}）`,
      };
    }
    const errData = await res.json().catch(() => ({}));
    const rawMsg = errData?.error?.message || `HTTP ${res.status}`;
    if (res.status === 401 || res.status === 403) {
      return { ok: false, model: activeModel, message: `❌ API Key 無效（${res.status}）` };
    }
    if (res.status === 429 || /quota|insufficient|rate/i.test(rawMsg)) {
      return { ok: false, model: activeModel, message: '❌ 額度已滿（429 Quota Exceeded）' };
    }
    return { ok: false, model: activeModel, message: `❌ 連線失敗（HTTP ${res.status}）：${rawMsg}` };
  } catch (err) {
    return {
      ok: false,
      model: activeModel,
      message: `❌ 網絡異常：${err?.message || '無法連線至端點'}`,
    };
  }
}

export const NO_OUTER_SLOT_ID = '__NO_OUTER__';
export const MAX_RECENT_RECOMMENDATIONS = 3;

const SUIT_JACKET_PATTERN = /西裝外套|西裝褸|suit jacket|blazer|office.*jacket/i;
const FORMAL_SCENARIO_PATTERN = /見工|面試|smart casual|smartcasual|返工|正式|斯文|正裝|西裝/i;

export const OUTFIT_STYLE_THEMES = [
  {
    id: 'cityboy',
    label: 'City Boy 休閒',
    promptGuide:
      'City Boy 韓系鬆弛休閒風（優先運用寬鬆 Oversize 裇衫開胸外搭、T 裇、衛衣、西褲／風琴褲配街頭上衣與運動鞋，或以西裝外套內搭衛衣／T 裇配牛仔／工裝褲作 High-Low 混搭，配背囊／斜孭袋與耳機／冷帽，徹底去返工感且嚴禁領呔）',
    boostPattern:
      /city boy|cityboy|oversize|寬鬆|闊腳|格仔|oxford|裇衫|shirt|overshirt|衛衣|hoodie|針織|冷衫|airpods|雙褶|風琴|層次|假兩件|背囊|斜孭|冷帽|帽款|運動鞋|波鞋/i,
    penalizePattern: /office|見工|面試|領呔|領帶|\btie\b|正裝/i,
    noOuterBonus: 8,
  },
  {
    id: 'sporty',
    label: '運動混搭',
    promptGuide:
      '韓系運動混搭（優先運用運動／機能外套、連帽衛衣、西裝外套內搭衛衣作 High-Low 混搭、牛仔褲／工裝褲／西褲配波鞋／運動鞋與背囊／耳機／帽款，嚴禁領呔與正裝皮鞋返工感）',
    boostPattern:
      /運動|adidas|track|機能|連帽|衛衣|hood|街頭|闊腳|牛仔|denim|工裝|airpods|寬鬆|休閒|層次|波鞋|運動鞋|背囊|斜孭|帽款/i,
    penalizePattern: /office|領呔|領帶|\btie\b|見工|面試|正裝/i,
    noOuterBonus: 4,
  },
  {
    id: 'vintage',
    label: '復古街頭',
    promptGuide:
      '復古街頭風（優先考慮夾克／皮褸、牛仔褲、工裝褲、格仔裇衫、衛衣／針織衫、或西裝外套混搭 T 裇與牛仔褲，配運動鞋或復古靴款、斜孭袋與有線耳機／冷帽，絕不配領呔與呆板正裝）',
    boostPattern:
      /復古|vintage|皮褸|皮革|leather|牛仔|denim|格仔|check|麻花|亨利|dr\. martens|有線耳機|古著|短版|工裝|斜孭|冷帽/i,
    penalizePattern: /office|見工|面試|領呔|領帶|\btie\b|正裝/i,
    noOuterBonus: 5,
  },
  {
    id: 'smart_casual',
    label: 'Smart Casual',
    promptGuide:
      '韓系都會 Smart Casual（已解鎖西裝外套內搭休閒／商務裇衫、領呔、垂墜西褲／風琴褲配皮鞋／靴款、冷衫與手提袋／Tote Bag，呈現 29CM 斯文俐落都會線條）',
    boostPattern:
      /smart casual|smartcasual|西裝|suit|blazer|oxford|裇衫|風琴|slacks|極簡|簡約|垂墜|領呔|領帶|\btie\b|半高領|dr\. martens|手提袋|皮鞋/i,
    penalizePattern: /運動棉褲|連帽衛衣|hoodie|拖鞋|涼鞋/i,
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

export function pickRotatingStyleTheme({
  scenarioText = '',
  recentHistory = [],
  isSmartCasual = false,
} = {}) {
  if (isSmartCasual) {
    return OUTFIT_STYLE_THEMES.find((t) => t.id === 'smart_casual') || null;
  }
  if (scenarioText && scenarioText.trim().length > 0) {
    return null;
  }
  const casualThemes = OUTFIT_STYLE_THEMES.filter((t) => t.id !== 'smart_casual');
  const recentThemeIds = (recentHistory || [])
    .slice(0, 2)
    .map((h) => h?.themeId)
    .filter(Boolean);
  const freshThemes = casualThemes.filter((t) => !recentThemeIds.includes(t.id));
  const pool = freshThemes.length > 0 ? freshThemes : casualThemes;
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
        ['外套', '上衣', '下身', '袋款', '配飾', '配件'].includes(i.category) && !pinnedSet.has(i.id)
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
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash（主力預設）' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash（組內備援／快速）' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite（輕量省額）' },
  { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite（輕量備選）' },
  { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro（旗艦解析）' },
];

export const IMAGE_GEN_AUTO_MODEL = 'auto';

export const DEFAULT_GEMINI_IMAGE_MODELS = [
  'gemini-2.5-flash-image',
  'gemini-2.0-flash-exp-image-generation',
];

export const DEFAULT_IMAGEN_MODELS = [
  'imagen-3.0-generate-002',
];

export const DEFAULT_IMAGE_GEN_MODELS = [
  ...DEFAULT_GEMINI_IMAGE_MODELS,
  ...DEFAULT_IMAGEN_MODELS,
];

export const IMAGE_GEN_MODEL_OPTIONS = [
  { id: IMAGE_GEN_AUTO_MODEL, label: '自動偵測可用生圖模型（推薦）' },
  { id: 'gemini-2.5-flash-image', label: 'gemini-2.5-flash-image' },
  { id: 'gemini-2.0-flash-exp-image-generation', label: 'gemini-2.0-flash-exp-image-generation' },
  { id: 'imagen-3.0-generate-002', label: 'imagen-3.0-generate-002' },
];

const INVALID_IMAGE_MODEL_PATTERN = /nano-banana|banana|gemini-3\.1/i;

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

async function resolveInlineImagePart(imageSource) {
  const direct = extractInlineImagePart(imageSource);
  if (direct) return direct;

  if (typeof imageSource === 'string' && /^https?:\/\//i.test(imageSource)) {
    try {
      const res = await fetch(imageSource, { mode: 'cors' });
      if (!res.ok) return null;
      const blob = await res.blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      return extractInlineImagePart(dataUrl);
    } catch {
      return null;
    }
  }
  return null;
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
  const str = String(tempRange).trim();
  // Match explicit range like "10-18°C", "-2~8°C", "15–24" without treating separator "-" as a negative sign
  const rangeMatch = str.match(/(-?\d+)\s*(?:[-–—~～至到])\s*(-?\d+)/);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    return { min: Math.min(a, b), max: Math.max(a, b), isAllYear: false };
  }
  const singleMatch = str.match(/-?\d+/);
  if (!singleMatch) return { min: 10, max: 25, isAllYear: true };
  const val = Number(singleMatch[0]);
  return { min: val - 4, max: val + 4, isAllYear: false };
}

function getItemTextBlob(item) {
  if (!item) return '';
  return `${item.brand || ''} ${item.name || ''} ${item.sub_category || ''} ${item.color || ''} ${item.fit || ''} ${(
    item.tags || []
  ).join(' ')}`.toLowerCase();
}

export function isTrackJacketItem(item) {
  if (!item || item.category !== '外套') return false;
  if (item.sub_category === '運動／機能外套') return true;
  const blob = getItemTextBlob(item);
  return /運動外套|運動拉鍊|拉鍊運動|機能外套|track\s*jacket|track\s*top|adidas.*外套|運動夾克/i.test(blob);
}

export function isLeatherJacketItem(item) {
  if (!item || item.category !== '外套') return false;
  const blob = getItemTextBlob(item);
  return /皮褸|皮革|leather/i.test(blob);
}

export function isButtonShirtItem(item) {
  if (!item || item.category !== '上衣') return false;
  if (
    ['休閒長袖裇衫', '休閒短袖裇衫', '商務／正裝裇衫', '長袖裇衫', '短袖裇衫'].includes(
      item.sub_category
    )
  ) {
    return true;
  }
  if (
    item.sub_category &&
    [
      '素色／打底 T 裇',
      '印花／造型短袖 T 裇',
      '長袖／七分袖 T 裇',
      'Polo 裇',
      '衛衣／連帽衛衣',
      '冷衫／針織衫',
      '短袖 T 裇',
      '長袖 T 裇',
      '連帽衛衣／衛衣',
      '針織衫／毛衣',
    ].includes(item.sub_category)
  ) {
    return false;
  }
  if (isShortSleeveTeeItem(item)) return false;
  const blob = getItemTextBlob(item).replace(/t-shirt/gi, '');
  return /oxford|牛津|裇衫|襯衫|overshirt|\bshirt\b/i.test(blob);
}

export function isLongSleeveButtonShirtItem(item) {
  if (!isButtonShirtItem(item)) return false;
  if (item.sub_category === '休閒短袖裇衫' || item.sub_category === '短袖裇衫') return false;
  const blob = getItemTextBlob(item);
  if (/短袖|short\s*sleeve/i.test(blob)) return false;
  if (/連帽|hood/i.test(blob)) return false;
  return true;
}

export function isHoodedThickShirtItem(item) {
  if (!item) return false;
  const blob = getItemTextBlob(item);
  return /連帽裇|連帽厚裇|hooded\s*shirt|格仔連帽/i.test(blob);
}

const FORMAL_DRESS_SHIRT_PATTERN =
  /正裝裇|商務裇|西裝裇|dress\s*shirt|formal\s*shirt|返工裇|見工|面試/i;
const CASUAL_SHIRT_MARKER_PATTERN =
  /格仔|check|plaid|牛津|oxford|牛仔|丹寧|denim|燈芯絨|corduroy|oversize|寬鬆|落肩|連帽|hood|overshirt|襯衫外套|裇衫外套|法蘭絨|flannel|亞麻|linen|工裝|workwear|休閒|city\s*boy|短袖/i;

export function isFormalBusinessShirtItem(item) {
  if (!isButtonShirtItem(item)) return false;
  if (item.sub_category === '商務／正裝裇衫') return true;
  if (
    item.sub_category === '休閒長袖裇衫' ||
    item.sub_category === '休閒短袖裇衫' ||
    item.sub_category === '短袖裇衫'
  ) {
    return false;
  }
  const blob = getItemTextBlob(item);
  if (CASUAL_SHIRT_MARKER_PATTERN.test(blob)) return false;
  return FORMAL_DRESS_SHIRT_PATTERN.test(blob);
}

export function isCasualButtonShirtItem(item) {
  if (!item) return false;
  if (item.category === '上衣' && isHoodedThickShirtItem(item)) return true;
  if (!isButtonShirtItem(item)) return false;
  return !isFormalBusinessShirtItem(item);
}

export function pickBestInnerBaseLayer({
  candidatePool = [],
  allItems = [],
  excludeIds = new Set(),
  outerItem = null,
  temp = 18,
  isSmartCasual = false,
  requireBasicTee = false,
  seasonMode = 'all',
  pinnedItemIds = [],
} = {}) {
  const seasonSafePool = filterItemsByStrictSeasonMode(candidatePool, seasonMode, pinnedItemIds);
  const seasonSafeAll = filterItemsByStrictSeasonMode(allItems, seasonMode, pinnedItemIds);

  const filterEligible = (list, { preferBasicTee = false, allowAnyTop = false } = {}) =>
    (list || []).filter((t) => {
      if (!t || t.category !== '上衣' || excludeIds.has(t.id)) return false;
      if (outerItem && hasInvalidLayerCollision(outerItem, t, temp, { isSmartCasual })) {
        return false;
      }
      if (isCasualButtonShirtItem(t) || isHoodedThickShirtItem(t)) return false;
      if (preferBasicTee) {
        return isShortSleeveTeeItem(t);
      }
      if (allowAnyTop) {
        return !isButtonShirtItem(t);
      }
      return isBaseLayerTopItem(t);
    });

  let pool = [];
  if (requireBasicTee) {
    pool = filterEligible(seasonSafePool, { preferBasicTee: true });
    if (!pool.length) pool = filterEligible(seasonSafeAll, { preferBasicTee: true });
  }
  if (!pool.length) {
    pool = filterEligible(seasonSafePool);
  }
  if (!pool.length) {
    pool = filterEligible(seasonSafeAll);
  }
  if (!pool.length) {
    pool = filterEligible(seasonSafePool, { allowAnyTop: true });
  }
  if (!pool.length) {
    pool = filterEligible(seasonSafeAll, { allowAnyTop: true });
  }
  if (!pool.length) return null;

  const scored = pool
    .map((item) => {
      const blob = getItemTextBlob(item);
      let score = 50;
      if (item.sub_category === '素色／打底 T 裇') score += 32;
      if (isShortSleeveTeeItem(item)) score += temp >= 16 ? 24 : 14;
      if (/素色|素\s*tee|白|黑|灰|米白|燕麥|打底|基本|圓領/i.test(blob)) score += 18;
      if (/重磅|印花/i.test(blob) || item.sub_category === '印花／造型短袖 T 裇') score -= 8;
      if (
        temp <= 15 &&
        (item.sub_category === '長袖／七分袖 T 裇' || /長袖|打底|半高領|針織|冷衫/.test(blob))
      ) {
        score += 16;
      }
      score += Math.random() * 10 - 5;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.item || null;
}

/**
 * Enforces mandatory upper-body layering & no-tuck guarantees for BOTH local & Gemini outfits:
 * 1) Never leave outerwear (`外套` / hooded overshirt) bare without an inner Base Layer top
 * 2) Never leave any casual button-up shirt (`休閒扣鈕裇衫`) solo without a basic Inner Tee
 */
export function enforceUpperLayeringRules({
  selectedItems = [],
  candidatePool = [],
  allItems = [],
  temp = 18,
  isSmartCasual = false,
  seasonMode = 'all',
  pinnedItemIds = [],
} = {}) {
  const result = [...(selectedItems || [])];
  const addedNotes = [];
  const usedIds = new Set(result.map((i) => i.id));
  const pinnedSet = new Set(pinnedItemIds || []);
  const seasonSafeAll = filterItemsByStrictSeasonMode(allItems, seasonMode, pinnedItemIds);
  const seasonSafePool = filterItemsByStrictSeasonMode(candidatePool, seasonMode, pinnedItemIds);

  const outerItem = result.find((i) => i.category === '外套') || null;
  const casualShirt = result.find((i) => isCasualButtonShirtItem(i)) || null;

  // Rule 2: Casual button-up shirt MUST wear a plain basic Inner Tee underneath (strictly inside active seasonMode)
  if (casualShirt) {
    const hasInnerBaseTee = result.some(
      (t) =>
        t.category === '上衣' &&
        t.id !== casualShirt.id &&
        (isShortSleeveTeeItem(t) || isBaseLayerTopItem(t))
    );
    if (!hasInnerBaseTee) {
      const innerTee = pickBestInnerBaseLayer({
        candidatePool: seasonSafePool,
        allItems: seasonSafeAll,
        excludeIds: usedIds,
        outerItem,
        temp,
        isSmartCasual,
        requireBasicTee: true,
        seasonMode,
        pinnedItemIds,
      });
      if (innerTee) {
        const shirtIdx = result.findIndex((i) => i.id === casualShirt.id);
        result.splice(Math.max(0, shirtIdx), 0, innerTee);
        usedIds.add(innerTee.id);
        addedNotes.push('innerTeeForShirt');
      } else if (!pinnedSet.has(casualShirt.id) && seasonMode && seasonMode !== 'all') {
        // Strict Season Box Isolation: never cross-season for an inner tee; swap casual shirt to standalone hoodie/knit/top
        const shirtIdx = result.findIndex((i) => i.id === casualShirt.id);
        const standaloneTop = seasonSafePool
          .concat(seasonSafeAll)
          .find(
            (t) =>
              t.category === '上衣' &&
              !usedIds.has(t.id) &&
              !isCasualButtonShirtItem(t) &&
              !isHoodedThickShirtItem(t) &&
              (!outerItem || !hasInvalidLayerCollision(outerItem, t, temp, { isSmartCasual }))
          );
        if (standaloneTop && shirtIdx !== -1) {
          result[shirtIdx] = standaloneTop;
          usedIds.add(standaloneTop.id);
        }
      }
    }
  }

  // Rule 1: Outerwear MUST have an inner Base Layer top (嚴禁真空着外套 & strictly inside active seasonMode)
  const activeOuter = result.find((i) => i.category === '外套') || null;
  const hasAnyOuter = result.some(
    (i) => i.category === '外套' || isHoodedThickShirtItem(i)
  );
  const hasInnerTopForOuter = result.some(
    (i) => i.category === '上衣' && i.id !== activeOuter?.id && !isHoodedThickShirtItem(i)
  );
  if (hasAnyOuter && !hasInnerTopForOuter) {
    const baseTop = pickBestInnerBaseLayer({
      candidatePool: seasonSafePool,
      allItems: seasonSafeAll,
      excludeIds: usedIds,
      outerItem: activeOuter,
      temp,
      isSmartCasual,
      requireBasicTee: Boolean(activeOuter && isTrackJacketItem(activeOuter)),
      seasonMode,
      pinnedItemIds,
    });
    if (baseTop) {
      const outerIdx = result.findIndex((i) => i.category === '外套');
      if (outerIdx !== -1) {
        result.splice(outerIdx, 0, baseTop);
      } else {
        result.unshift(baseTop);
      }
      usedIds.add(baseTop.id);
      addedNotes.push('baseForOuter');
    } else if (activeOuter && !pinnedSet.has(activeOuter.id) && seasonMode && seasonMode !== 'all') {
      // No season-safe base top found for unpinned outerwear -> remove outer and use standalone sweatshirt/knit
      const outerIdx = result.findIndex((i) => i.id === activeOuter.id);
      if (outerIdx !== -1) result.splice(outerIdx, 1);
      if (!result.some((t) => t.category === '上衣')) {
        const standaloneTop = seasonSafePool
          .concat(seasonSafeAll)
          .find(
            (t) =>
              t.category === '上衣' &&
              !usedIds.has(t.id) &&
              (isHoodieItem(t) || isHeavyMidLayerItem(t) || !isCasualButtonShirtItem(t))
          );
        if (standaloneTop) {
          result.unshift(standaloneTop);
          usedIds.add(standaloneTop.id);
        }
      }
    }
  }

  return { items: result, addedNotes };
}

/**
 * Strips any accidental tuck-in suggestion when wearing casual shirts / daily casual tops.
 */
export function sanitizeNoTuckText(text = '', { hasCasualShirt = false, hasFormalShirt = false } = {}) {
  if (!text || hasFormalShirt) return text;
  if (!hasCasualShirt && !/裇衫|襯衫|shirt|t\s*裇|t恤|上衣/i.test(text)) {
    return text;
  }
  return text
    .replace(/或前擺微攝/g, '')
    .replace(/或微攝前擺/g, '')
    .replace(/前擺微攝[^，。；\s]*/g, '自然放衫尾（不攝衫）')
    .replace(/微攝前擺[^，。；\s]*/g, '自然放衫尾（不攝衫）')
    .replace(/輕微前攝/g, '自然放衫尾')
    .replace(/(?<![不勿無禁別免])(?:建議|可|將[^，。]*?)?[攝枕紮塞][入進]?褲頭/g, '自然放衫尾不攝衫')
    .replace(/(?<![不勿無禁別免])(?:攝衫|枕着|紮衫)/g, '自然放衫尾');
}

export function isHoodieItem(item) {
  if (!item || item.category !== '上衣') return false;
  if (item.sub_category === '衛衣／連帽衛衣' || item.sub_category === '連帽衛衣／衛衣') return true;
  const blob = getItemTextBlob(item);
  return /連帽衛衣|衛衣|帽\s*t|hoodie|sweatshirt/i.test(blob) && !/裇衫|襯衫|shirt/i.test(blob);
}

export function isHeavyMidLayerItem(item) {
  if (!item || item.category !== '上衣') return false;
  if (
    [
      '衛衣／連帽衛衣',
      '冷衫／針織衫',
      '連帽衛衣／衛衣',
      '針織衫／毛衣',
    ].includes(item.sub_category)
  ) {
    return true;
  }
  const blob = getItemTextBlob(item);
  return /針織|冷衫|麻花|knit|sweater|cardigan|pullover|衛衣|hoodie|毛衣/i.test(blob);
}

export function isSneakerItem(item) {
  if (!item || item.category !== '鞋履') return false;
  if (item.sub_category === '運動鞋') return true;
  const blob = getItemTextBlob(item);
  return /波鞋|運動鞋|球鞋|sneaker|trainer|runner|new balance|nike|adidas|asics|salomon|vans|converse/i.test(
    blob
  );
}

export function isLeatherShoeItem(item) {
  if (!item || item.category !== '鞋履') return false;
  if (item.sub_category === '皮鞋／靴款') return true;
  const blob = getItemTextBlob(item);
  return /皮鞋|樂福|loafer|derby|oxford|dr\.?\s*martens|靴|boot|clarks/i.test(blob);
}

export function isHatItem(item) {
  if (!item || (item.category !== '配飾' && item.category !== '配件')) return false;
  if (item.sub_category === '帽款') return true;
  return /帽|冷帽|漁夫帽|鴨舌帽|cap|beanie|hat/i.test(getItemTextBlob(item));
}

export function isAudioGearItem(item) {
  if (!item || (item.category !== '配飾' && item.category !== '配件')) return false;
  if (item.sub_category === '耳機／數碼裝備') return true;
  return /耳機|airpods|earpods|headphone|earphone|earbud|數碼/i.test(getItemTextBlob(item));
}

export function isOverEarHeadphoneItem(item) {
  if (!isAudioGearItem(item)) return false;
  return /airpods\s*max|頭戴|over-?ear|headphone|耳罩/i.test(getItemTextBlob(item));
}

export function isWiredOrInEarAudioItem(item) {
  if (!isAudioGearItem(item)) return false;
  return (
    /有線|earpods|wired|in-?ear|入耳|earphone|earbud/i.test(getItemTextBlob(item)) ||
    !isOverEarHeadphoneItem(item)
  );
}

export function isEyewearItem(item) {
  if (!item || (item.category !== '配飾' && item.category !== '配件')) return false;
  if (item.sub_category === '眼鏡／太陽眼鏡') return true;
  return /眼鏡|墨鏡|太陽眼鏡|平光鏡|鏡框|glasses|sunglasses|eyewear|frames/i.test(
    getItemTextBlob(item)
  );
}

/**
 * Mandatory Audio Selection Helper:
 * - Prefers wired / in-ear (`Apple 有線耳機` / `EarPods`) for summer heat, minimal, vintage, Smart Casual, or clean solo tops.
 * - Prefers over-ear (`AirPods Max`) for autumn/winter layering, outerwear, streetwear, or City Boy looks.
 */
export function pickMandatoryAudioItem({
  audioPool = [],
  allItems = [],
  temp = 18,
  isSummerContext = false,
  isSmartCasual = false,
  activeTheme = null,
  hasOuter = false,
  recentMainRecency = new Map(),
} = {}) {
  const pool =
    audioPool.length > 0 ? audioPool : (allItems || []).filter((i) => isAudioGearItem(i));
  if (!pool.length) {
    return { item: null, reasonText: '' };
  }

  const overEarList = pool.filter((a) => isOverEarHeadphoneItem(a));
  const wiredList = pool.filter((a) => !isOverEarHeadphoneItem(a));

  const preferWired =
    isSummerContext ||
    temp >= 25 ||
    isSmartCasual ||
    activeTheme?.id === 'vintage' ||
    (!hasOuter && temp >= 20);
  const preferOverEar =
    !preferWired &&
    (hasOuter ||
      temp <= 20 ||
      activeTheme?.id === 'cityboy' ||
      activeTheme?.id === 'sporty');

  let candidates = pool;
  if (preferWired && wiredList.length > 0) {
    candidates = wiredList;
  } else if (preferOverEar && overEarList.length > 0) {
    candidates = overEarList;
  }

  const fresh = candidates.filter((c) => !recentMainRecency.has(c.id));
  const pickSource = fresh.length > 0 ? fresh : candidates;
  const picked = pickSource[0];

  const isOverEar = isOverEarHeadphoneItem(picked);
  const reasonText = isOverEar
    ? `🎧 必配耳機選用「${picked.name}」，強化${
        hasOuter ? '外套層次與' : '秋冬／'
      }City Boy 街頭份量感`
    : `🎧 必配耳機選用「${picked.name}」，配合${
        isSummerContext || temp >= 25 ? '炎熱天氣清爽穿感' : '韓系極簡／日系復古質感'
      }且俐落不悶熱`;

  return { item: picked, reasonText };
}

export function isTieOrScarfItem(item) {
  if (!item || (item.category !== '配飾' && item.category !== '配件')) return false;
  if (item.sub_category === '領呔／頸巾') return true;
  return /領呔|領帶|頸巾|圍巾|tie|scarf/i.test(getItemTextBlob(item));
}

export function isTieItem(item) {
  if (!item || (item.category !== '配飾' && item.category !== '配件')) return false;
  const blob = getItemTextBlob(item);
  if (/領呔|領帶|\btie\b|necktie|bow\s*tie/i.test(blob)) return true;
  if (item.sub_category === '領呔／頸巾' && !/頸巾|圍巾|scarf/i.test(blob)) return true;
  return false;
}

export function isSuitJacketItem(item) {
  if (!item || item.category !== '外套') return false;
  if (item.sub_category === '西裝外套') return true;
  return SUIT_JACKET_PATTERN.test(getItemTextBlob(item));
}

export function isCasualBottomItem(item) {
  if (!item || item.category !== '下身') return false;
  if (['牛仔褲', '工裝褲', '運動棉褲', '休閒長褲／氣球褲'].includes(item.sub_category)) {
    return true;
  }
  return /牛仔|丹寧|denim|jeans|工裝|cargo|運動褲|棉褲|衛褲|氣球褲|sweatpant|jogger/i.test(
    getItemTextBlob(item)
  );
}

export function isTailoredTrouserItem(item) {
  if (!item || item.category !== '下身') return false;
  if (isShortsItem(item) || isCasualBottomItem(item)) return false;
  if (item.sub_category === '西褲／風琴褲' || item.sub_category === '西褲／休閒長褲') return true;
  return /西褲|西裝褲|風琴褲|slacks|打褶|trouser|chino/i.test(getItemTextBlob(item));
}

export function isCasualTopForBlazer(item) {
  if (!item || item.category !== '上衣') return false;
  if (isButtonShirtItem(item)) return false;
  if (
    [
      '素色／打底 T 裇',
      '印花／造型短袖 T 裇',
      '長袖／七分袖 T 裇',
      '衛衣／連帽衛衣',
      '短袖 T 裇',
      '長袖 T 裇',
      '連帽衛衣／衛衣',
    ].includes(item.sub_category)
  ) {
    return true;
  }
  return isBaseLayerTopItem(item) || isHoodieItem(item);
}

/**
 * Generates the mandatory Smart Casual vs. Daily High-Low Streetwear rule block
 * injected into AI Stylist Auto-Outfit, Chat, and One-Click Copy Prompt.
 */
export function buildSmartCasualRuleBlock(isSmartCasual = false) {
  if (isSmartCasual) {
    return [
      '👔 當前風格模式：【Smart Casual 模式（已開啟）】',
      '- 已全面解鎖「西裝外套內搭休閒／商務裇衫」、「領呔（配搭裇衫時）」以及「西褲／風琴褲配皮鞋／靴款」等斯文、商務休閒與半正式層次配搭。',
      '- 請優先呈現乾淨俐落的 29CM 韓系都會 Smart Casual 輪廓，同時嚴格遵守物理三層禁區與 175cm 比例。',
    ].join('\n');
  }
  return [
    '🧢 當前風格模式：【日常出街模式（Smart Casual：關閉）】— 強制執行「High-Low 街頭混搭法則」以徹底消除返工感：',
    '- 允許選用「西裝外套」與「西褲／風琴褲」，但必須遵守以下三條鐵則：',
    '  1. 若選用【西裝外套】：內搭必須是休閒單品（如衛衣／連帽衛衣、素色／打底 T 裇、印花短袖 T 裇），下身建議配搭牛仔褲、休閒長褲／氣球褲、工裝褲、運動棉褲與運動鞋（可配帽款或耳機）；嚴禁將西裝外套與商務正裝裇衫、領呔或皮鞋同時組合！',
    '  2. 若選用【西褲／風琴褲】：上身必須配搭街頭或休閒單品（如 Oversize T 裇、衛衣、運動／機能外套、皮褸，或解開鈕扣當薄外套穿的休閒裇衫）並配運動鞋，營造日系 City Boy 鬆弛感。',
    '  3. 日常模式下【嚴禁選用任何「領呔」】。',
  ].join('\n');
}

/**
 * Classifies garment into the physical top/outer layers by sub-category (Rule 1.1):
 * - 'base': 素色／打底 T 裇、印花／造型短袖 T 裇、長袖／七分袖 T 裇
 * - 'shirt': 休閒長袖裇衫、休閒短袖裇衫、商務／正裝裇衫、Polo 裇
 * - 'heavyMid': 衛衣／連帽衛衣、冷衫／針織衫
 * - 'outer': 外套類（短外套／皮褸、大衣／風衣、運動／機能外套、連帽／拉鍊衛衣外套、西裝外套、開胸針織外套）
 */
export function classifyGarmentLayer(item) {
  if (!item) return 'mid';
  if (item.category === '外套') return 'outer';
  if (item.category === '下身') return 'bottom';
  if (item.category === '鞋履') return 'shoes';
  if (item.category === '袋款') return 'bag';
  if (item.category === '配飾' || item.category === '配件') return 'accessory';
  if (isHoodedThickShirtItem(item)) return 'outer';
  if (isBaseLayerTopItem(item)) return 'base';
  if (isHoodieItem(item) || isHeavyMidLayerItem(item)) return 'heavyMid';
  return 'mid';
}

/**
 * Enforces physical layering & sub-category safety rules (Rule 1.2, 1.3, 2.3, 4.2):
 * - Outerwear & Hoodies/Sweatshirts (`連帽衛衣／衛衣`) can NEVER be worn inside a button-down shirt (`長袖裇衫`/`短袖裇衫`)
 * - Track/Tech Jacket (`運動／機能外套`) NEVER pairs over shirts or heavy mid layers (only solo or over Base T 裇)
 * - Hooded thick shirt NEVER stacks under another outer jacket
 * - At 17–20°C, avoid stuffing long-sleeve Oxford shirts inside leather or zip track jackets
 */
export function hasInvalidLayerCollision(
  outerItem,
  innerTopItem,
  temp = 18,
  { isSmartCasual = false } = {}
) {
  if (!outerItem || !innerTopItem) return false;

  // Hard Prohibition: NEVER wear an outer jacket or hoodie/sweatshirt UNDER a button-down shirt!
  if (
    isButtonShirtItem(outerItem) &&
    (innerTopItem.category === '外套' ||
      isHoodieItem(innerTopItem) ||
      isHeavyMidLayerItem(innerTopItem))
  ) {
    return true;
  }

  if (isHoodedThickShirtItem(innerTopItem)) return true;

  if (isTrackJacketItem(outerItem)) {
    return !isBaseLayerTopItem(innerTopItem);
  }

  // Suit jacket / Blazer layering depends on Smart Casual mode:
  // - Casual mode (OFF): High-Low streetwear mix -> ALLOWS Hoodie / Crewneck / Tee; FORBIDS dress/button shirt!
  // - Smart Casual (ON): Unlocks Blazer + Button Shirt / Knit / Tee; avoids bulky hoodie under formal blazer.
  if (isSuitJacketItem(outerItem)) {
    if (!isSmartCasual) {
      if (isButtonShirtItem(innerTopItem)) return true;
    } else {
      if (isHoodieItem(innerTopItem)) return true;
    }
  }

  if (
    temp >= 17 &&
    temp <= 20 &&
    (isLeatherJacketItem(outerItem) || /拉鍊|zip/i.test(getItemTextBlob(outerItem))) &&
    isLongSleeveButtonShirtItem(innerTopItem)
  ) {
    return true;
  }

  return false;
}

/**
 * Candidate Pool Expansion Rule 1:
 * At 14–24°C, allow short-sleeve Tees (even with nominal tempRange 23–33°C / summer tag)
 * into the base-layer candidate pool for wearing under outerwear or unbuttoned shirts.
 */
export function isRelaxedBaseTeeCandidate(item, temp) {
  return typeof temp === 'number' && temp >= 14 && temp <= 24 && isShortSleeveTeeItem(item);
}

/**
 * Candidate Pool Expansion Rule 2:
 * At 18–26°C, do NOT filter out shorts — retain BOTH long trousers and shorts so the
 * stylist can flexibly build "上長下短" transitional outfits.
 */
export function isRelaxedTransitionalShortsCandidate(item, temp) {
  return typeof temp === 'number' && temp >= 18 && temp <= 26 && isShortsItem(item);
}

/**
 * Unified candidate pool builder used by local engine, Gemini auto-outfit, and prompt builder.
 */
export function getStylistCandidatePool({
  items = [],
  temp = 18,
  seasonMode = 'all',
  pinnedItemIds = [],
  isSmartCasual = false,
} = {}) {
  const pinnedSet = new Set(pinnedItemIds || []);
  const isSummerContext = seasonMode === 'summer' || temp >= 27;
  return (items || []).filter((item) => {
    if (!item) return false;
    if (pinnedSet.has(item.id)) return true;
    // STRICT Season Box Isolation FIRST: never leak summer-only items into ❄️ 秋冬衣櫃 or vice versa!
    if (seasonMode && seasonMode !== 'all' && !itemMatchesSeasonMode(item, seasonMode)) {
      return false;
    }
    // Daily casual mode (Smart Casual OFF): strictly forbid ties (`領呔`)!
    if (!isSmartCasual && isTieItem(item)) return false;
    // Summer rule (`夏日規矩`): exclude autumn/winter accessories (Beanie, knit cap, scarf, gloves)
    // unless manually overridden to `summer` in Item Detail Modal
    if (isSummerContext && isAutumnWinterAccessoryItem(item) && item.wardrobeBin !== 'summer') {
      return false;
    }
    // Relaxed Rules inside allowed season (or when seasonMode === 'all')
    if (isRelaxedBaseTeeCandidate(item, temp)) return true;
    if (isRelaxedTransitionalShortsCandidate(item, temp)) return true;
    return true;
  });
}

function scoreItemForContext(
  item,
  temp,
  humidity,
  scenarioLower,
  pinnedItems = [],
  {
    styleTheme = null,
    isSoloLayer = false,
    chosenOuter = null,
    selectedTops = [],
    selectedBottom = null,
    isBaseLayerSlot = false,
    isSmartCasual = false,
  } = {}
) {
  let score = 50;
  const { min, max, isAllYear } = parseTempRange(item.tempRange);
  const blob = getItemTextBlob(item);
  const isFormal = isSmartCasual || FORMAL_SCENARIO_PATTERN.test(scenarioLower);

  // Hard guard in casual mode: never score ties positively
  if (!isSmartCasual && isTieItem(item)) {
    return -200;
  }

  const isRelaxedTee = isRelaxedBaseTeeCandidate(item, temp);
  const isRelaxedShorts = isRelaxedTransitionalShortsCandidate(item, temp);

  // Relaxed temperature fit:
  // - 14–24°C short-sleeve Tees (e.g. 23–33°C) are NEVER penalized when acting as base layer / transitional inner
  // - 18–26°C shorts are NEVER penalized so both long trousers and shorts stay competitive for "上長下短"
  if (isRelaxedTee && (!isSoloLayer || isBaseLayerSlot || temp >= 20)) {
    score += !isSoloLayer || isBaseLayerSlot ? 24 : 18;
  } else if (isRelaxedShorts) {
    score += 18;
  } else if (!isAllYear) {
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

  // Hong Kong climate practical layering adjustments (Rule 2)
  if (temp >= 21 && temp <= 26 && item.category === '外套') {
    if (isLeatherJacketItem(item) || /大衣|羽絨|羊毛|wool|厚/i.test(blob)) {
      score -= 28;
    }
    if (isTrackJacketItem(item) || isLightSummerLayerItem(item)) {
      score += 10;
    }
  }

  // Mild humidity adjustment (kept gentle so leather/knits still rotate naturally)
  if (humidity >= 80 && temp >= 20) {
    if (/皮|針織|冷衫|knit/.test(blob)) score -= 8;
    if (/oxford|裇衫|風琴|清爽|短袖|tee/.test(blob)) score += 6;
  }

  // Active rotating style theme weights (when user did not lock a specific scenario)
  if (styleTheme) {
    if (styleTheme.boostPattern?.test(blob)) {
      score += 24;
    }
    if (styleTheme.penalizePattern?.test(blob)) {
      score -= 30;
    }
  }

  // Smart Casual ON vs. Daily Casual High-Low Mix scoring
  if (isSmartCasual) {
    if (isSuitJacketItem(item) || isButtonShirtItem(item) || isTailoredTrouserItem(item)) {
      score += 18;
    }
    if (isLeatherShoeItem(item)) {
      score += 18;
    }
    if (isTieItem(item)) {
      score += 20;
    }
  } else {
    // Daily Casual Mode (Smart Casual OFF): allow blazers & tailored trousers,
    // but enforce High-Low streetwear mix to eliminate any office/commuter vibe!
    if (chosenOuter && isSuitJacketItem(chosenOuter)) {
      if (item.category === '上衣') {
        if (isCasualTopForBlazer(item)) score += 34;
        if (isButtonShirtItem(item)) score -= 90;
      }
      if (item.category === '下身') {
        if (isCasualBottomItem(item)) score += 32;
        if (isTailoredTrouserItem(item)) score -= 70;
      }
      if (item.category === '鞋履') {
        if (isSneakerItem(item)) score += 36;
        if (isLeatherShoeItem(item)) score -= 65;
      }
      if (item.category === '配飾' || item.category === '配件') {
        if (isHatItem(item) || isAudioGearItem(item)) score += 16;
      }
    }
    if (selectedBottom && isTailoredTrouserItem(selectedBottom)) {
      if (item.category === '外套') {
        if (isTrackJacketItem(item) || isLeatherJacketItem(item)) score += 24;
        if (isSuitJacketItem(item)) score -= 70;
      }
      if (item.category === '上衣') {
        if (isCasualTopForBlazer(item) || /oversize|寬鬆|街頭|衛衣|tee/i.test(blob)) score += 22;
        if (isSoloLayer && isButtonShirtItem(item)) score -= 18;
      }
    }
  }

  // Physical layering compatibility with selected outerwear (Rule 1.2, 1.3, 2.3, 4.2)
  if (chosenOuter && item.category === '上衣') {
    if (hasInvalidLayerCollision(chosenOuter, item, temp, { isSmartCasual })) {
      score -= 85;
    }
    if (isTrackJacketItem(chosenOuter) && isShortSleeveTeeItem(item)) {
      score += 28;
    }
    if (temp >= 15 && temp <= 20 && isShortSleeveTeeItem(item)) {
      score += 20;
    }
  }

  // Solo layering (no outerwear) preferences
  if (isSoloLayer) {
    if (item.category === '上衣') {
      if (isBaseLayerSlot && isShortSleeveTeeItem(item)) {
        score += 22;
      } else if (
        /overshirt|襯衫外套|格仔|check|連帽|hood|假兩件|layered|麻花|cable|亨利|henry|針織|冷衫|oxford|短版/i.test(
          blob
        )
      ) {
        score += 14;
      } else if (temp >= 21 && isShortSleeveTeeItem(item)) {
        score += 14;
      }
      if (/打底|內搭/i.test(blob) && !isBaseLayerSlot && temp < 21 && !/格仔|假兩件|麻花|亨利|oxford/i.test(blob)) {
        score -= 8;
      }
    }
    if ((item.category === '配飾' || item.category === '配件') && !isFormal) {
      if (isTieOrScarfItem(item) && /領呔|領帶|tie/i.test(blob)) {
        score -= 26;
      }
    }
  }

  // Bottom pairing alignment: 175cm proportions (Rule 3) & safe cross-style mixes (Rule 4)
  if (item.category === '下身') {
    const upperPieces = [chosenOuter, ...(selectedTops || [])].filter(Boolean);
    const upperBlob = upperPieces.map(getItemTextBlob).join(' ');
    const hasLongSleeveRelaxedUpper = upperPieces.some(
      (u) =>
        isLongSleeveButtonShirtItem(u) ||
        isTrackJacketItem(u) ||
        /衛衣|hoodie|oversize|寬鬆|落肩|裇衫/i.test(getItemTextBlob(u))
    );
    const hasFormalUpper = upperPieces.some(
      (u) => SUIT_JACKET_PATTERN.test(getItemTextBlob(u)) || /西裝|領呔|領帶|suit|tie/i.test(getItemTextBlob(u))
    );

    // 18–26°C "上長下短" City Boy / Streetwear boost for shorts when upper is relaxed long-sleeve
    if (isShortsItem(item)) {
      if (isFormal || hasFormalUpper) {
        score -= 38;
      } else if (temp >= 18 && temp <= 26 && hasLongSleeveRelaxedUpper) {
        score += 14;
      } else if (temp < 18) {
        score -= 36;
      }
    } else {
      // Rule 3.1 & 4.1 high-impact trouser pairings
      if (chosenOuter && isLeatherJacketItem(chosenOuter) && /西裝闊褲|西褲|風琴|slacks|打褶|炭灰|黑/.test(blob)) {
        score += 14;
      }
      if (chosenOuter && isTrackJacketItem(chosenOuter)) {
        if (/闊腳|牛仔|denim|風琴|垂墜|slacks/.test(blob) && !/運動褲|track\s*pant|jogger/.test(blob)) {
          score += 14;
        }
        // Rule 4.2: avoid default full tracksuit setup unless intentionally styled
        if (/運動褲|track\s*pant|運動長褲/.test(blob)) {
          score -= 10;
        }
      }
      if (/oxford|牛津|裇衫/.test(upperBlob) && /牛仔|denim|balloon|氣球|工裝/.test(blob)) {
        score += 12;
      }
      if (/短版|crop|皮褸|運動外套/.test(upperBlob) && /高腰|闊腳|垂墜|氣球|balloon|打褶/.test(blob)) {
        score += 12;
      }
    }
    // Rule 5.3 + Smart Casual Toggle: Shoes & Bag style alignment
    if (item.category === '下身' && !isSmartCasual && isTailoredTrouserItem(item)) {
      const hasCasualStreetUpper =
        (chosenOuter && (isTrackJacketItem(chosenOuter) || isLeatherJacketItem(chosenOuter))) ||
        (selectedTops || []).some(
          (t) =>
            isBaseLayerTopItem(t) ||
            isHoodieItem(t) ||
            /oversize|寬鬆|印花|衛衣|tee/i.test(getItemTextBlob(t))
        ) ||
        (selectedTops || []).length >= 2;
      if (chosenOuter && isSuitJacketItem(chosenOuter)) {
        score -= 70;
      } else if (hasCasualStreetUpper) {
        score += 18;
      } else if ((selectedTops || []).some((t) => isButtonShirtItem(t)) && (selectedTops || []).length === 1) {
        score -= 22;
      }
    }
  }

  // Rule 5.3: Shoes & Bag style alignment
  if (item.category === '鞋履') {
    const contextPieces = [chosenOuter, ...(selectedTops || []), selectedBottom].filter(Boolean);
    const wearingShorts = Boolean(selectedBottom && isShortsItem(selectedBottom));
    const wearingBlazer = Boolean(chosenOuter && isSuitJacketItem(chosenOuter));
    const wearingTailoredTrousers = Boolean(selectedBottom && isTailoredTrouserItem(selectedBottom));
    const wearingSportOrTee = contextPieces.some(
      (p) => isTrackJacketItem(p) || /運動褲|印花|短袖|tee|棉質短褲/i.test(getItemTextBlob(p))
    );
    const wearingSmartOrLeather = contextPieces.some(
      (p) =>
        isLeatherJacketItem(p) ||
        isButtonShirtItem(p) ||
        /西裝|slacks|風琴|牛仔|denim/i.test(getItemTextBlob(p))
    );

    if (!isSmartCasual && (wearingBlazer || wearingTailoredTrousers)) {
      // High-Low casual rule: pair blazers or tailored trousers with sneakers to eliminate office vibe
      if (isSneakerItem(item)) score += 38;
      if (isLeatherShoeItem(item)) score -= 55;
    } else if (wearingShorts || wearingSportOrTee) {
      if (isSneakerItem(item)) score += 18;
      if (wearingShorts && isLeatherShoeItem(item)) score -= 12;
    } else if (wearingSmartOrLeather && !wearingShorts) {
      if (isLeatherShoeItem(item)) score += isSmartCasual ? 26 : 14;
    }
  }

  // Style & color harmony bonus with pinned must-wear items
  if (pinnedItems.length > 0) {
    const pinnedBlob = pinnedItems.map(getItemTextBlob).join(' ');

    if (isSmartCasual && /smart casual|smartcasual|西裝|領呔|領帶|suit|tie|見工|正裝/.test(pinnedBlob)) {
      if (/smart casual|smartcasual|西裝|領呔|領帶|oxford|slacks|風琴|dr\. martens|皮鞋|顯瘦/.test(blob)) {
        score += 26;
      }
      if (/運動|格仔連帽/.test(blob)) score -= 18;
    } else if (!isSmartCasual && pinnedItems.some((p) => isSuitJacketItem(p) || isTailoredTrouserItem(p))) {
      // High-Low mix when user pinned a blazer or tailored trousers in daily casual mode
      if (isCasualTopForBlazer(item) || isCasualBottomItem(item) || isSneakerItem(item) || isHatItem(item) || isAudioGearItem(item)) {
        score += 22;
      }
      if (isLeatherShoeItem(item) || isTieItem(item)) {
        score -= 40;
      }
    }
    if (/復古|皮革|vintage|牛仔|丹寧|格仔/.test(pinnedBlob)) {
      if (/復古|闊腳|打褶|oxford|有線耳機|dr\. martens|city boy|cityboy|冷衫|tee/.test(blob)) {
        score += 20;
      }
    }
    if (/city boy|cityboy|街頭|闊腳|oversize/.test(pinnedBlob)) {
      if (/city boy|cityboy|oversize|寬鬆|闊腳|短褲|airpods|層次|格仔|針織|tee/.test(blob)) {
        score += 18;
      }
    }
    if (/黑|炭灰|灰|白|淺藍/.test(item.color || '')) {
      score += 5;
    }
  }

  // Explicit scenario intent matching
  if (isFormal) {
    if (/smart casual|smartcasual|見工|面試|西裝|領呔|領帶|suit|tie|slacks|顯瘦|oxford|風琴|皮鞋|dr\. martens|黑色/.test(blob)) score += 32;
    if (/運動|格仔連帽|牛仔|短褲/.test(blob)) score -= 24;
  }

  if (/福岡|旅行|行街|日本|冬|冷|寒/.test(scenarioLower)) {
    if (/皮褸|冷衫|打褶|闊腳|復古|有線耳機|厚底|運動外套|overshirt/.test(blob)) score += 20;
  }

  if (/約會|溫柔|咖啡|cafe|文青|清爽/.test(scenarioLower)) {
    if (/粉紅|淺藍|溫柔|針織|復古|有線耳機|格仔/.test(blob)) score += 24;
  }

  if (/街頭|city boy|潮流|型格|休閒|運動/.test(scenarioLower)) {
    if (/city boy|cityboy|街頭|闊腳|短褲|運動|格仔|airpods|oversize|皮褸|overshirt|tee/.test(blob)) score += 26;
    if (SUIT_JACKET_PATTERN.test(blob)) score -= 22;
  }

  if (/復古|古著|vintage|皮革/.test(scenarioLower)) {
    if (/復古|皮革|皮褸|牛仔|dr\. martens|有線耳機|格仔|tee/.test(blob)) score += 28;
    if (SUIT_JACKET_PATTERN.test(blob)) score -= 20;
  }

  // True randomized jitter so repeated clicks explore the wardrobe widely
  score += Math.random() * 22 - 11;

  return score;
}

/**
 * Generates clean coordinates for canvas placement in Flat-Lay, Editorial Offset (29CM 錯位平鋪),
 * or unified 3:4 175cm Proportion mode (100% identical across Desktop & Mobile).
 * Guarantees physical layering order: Base Tee sits underneath Mid/Open Shirt, which sits underneath Outerwear.
 */
export function layoutOutfitItemsOnCanvas(selectedItems, canvasMode = 'flatlay') {
  const layerOrder = { base: 0, mid: 1, heavyMid: 2, outer: 3 };
  const sortedTops = selectedItems
    .filter((i) => i.category === '上衣')
    .sort((a, b) => (layerOrder[classifyGarmentLayer(a)] ?? 1) - (layerOrder[classifyGarmentLayer(b)] ?? 1));

  const byCategory = {
    外套: selectedItems.filter((i) => i.category === '外套'),
    上衣: sortedTops,
    下身: selectedItems.filter((i) => i.category === '下身'),
    鞋履: selectedItems.filter((i) => i.category === '鞋履'),
    袋款: selectedItems.filter((i) => i.category === '袋款'),
    配飾: selectedItems.filter((i) => i.category === '配飾' || i.category === '配件'),
  };

  const placed = [];
  const now = Date.now();

  if (canvasMode === 'editorialOffset') {
    // 29CM 韓系雜誌編輯拼貼風（Editorial Collage）：
    // 單品按分類呈錯落層次、自然微傾角度（-6° 至 +6°）及局部視覺疊加，營造雜誌大片感
    const hasOuter = byCategory['外套'].length > 0;
    const hasTop = byCategory['上衣'].length > 0;
    const multiTops = byCategory['上衣'].length >= 2;

    byCategory['上衣'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-top-${idx}`,
        itemId: item.id,
        x: multiTops
          ? hasOuter
            ? 24 + idx * 12
            : 29 + idx * 14
          : hasOuter
          ? 30
          : 35,
        y: multiTops
          ? hasOuter
            ? 22 + idx * 8
            : 25 + idx * 9
          : hasOuter
          ? 24
          : 29,
        scale: multiTops && idx === 0 ? 0.92 : 0.98,
        rotation: hasOuter ? -4.5 + idx * 3 : -3 + idx * 3.5,
        zIndex: 2 + idx,
        translucent: false,
      });
    });
    byCategory['外套'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-out-${idx}`,
        itemId: item.id,
        x: hasTop ? (multiTops ? 49 : 45) + idx * 4 : 33,
        y: hasTop ? (multiTops ? 40 : 39) + idx * 4 : 32,
        scale: 1.08,
        rotation: 4.5 - idx * 2,
        zIndex: 4 + byCategory['上衣'].length + idx,
        translucent: false,
      });
    });
    byCategory['下身'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-bot-${idx}`,
        itemId: item.id,
        x: 69 + idx * 3,
        y: 60 + idx * 2,
        scale: 1.05,
        rotation: -3.5 + idx * 2,
        zIndex: 3,
        translucent: false,
      });
    });
    byCategory['鞋履'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-shoe-${idx}`,
        itemId: item.id,
        x: 28 + idx * 9,
        y: 77,
        scale: 0.98,
        rotation: 5.5 - idx * 3,
        zIndex: 5,
        translucent: false,
      });
    });
    byCategory['袋款'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-bag-${idx}`,
        itemId: item.id,
        x: 17 + idx * 4,
        y: 56 + idx * 9,
        scale: 0.96,
        rotation: -5.5 + idx * 2,
        zIndex: 6 + idx,
        translucent: false,
      });
    });
    byCategory['配飾'].forEach((item, idx) => {
      placed.push({
        uid: `auto-${now}-acc-${idx}`,
        itemId: item.id,
        x: 78 - idx * 4,
        y: 19 + idx * 17,
        scale: 0.95,
        rotation: idx % 2 === 0 ? 6 : -5,
        zIndex: 7 + idx,
        translucent: false,
      });
    });
  } else if (canvasMode === 'proportion') {
    // 175cm 比例參考線：統一 1:1 人台比例座標（中央衣物 x=29%..71%；手袋、鞋履與配飾置於左右兩側避免重疊）
    const slots = PROPORTION_CATEGORY_SLOTS;

    byCategory['下身'].forEach((item, idx) => {
      const slot = getProportionSlotForGarment(item);
      placed.push({
        uid: `auto-${now}-bot-${idx}`,
        itemId: item.id,
        x: slot.x + idx * 3,
        y: slot.y,
        scale: 1.0,
        rotation: 0,
        zIndex: slot.zIndex,
        translucent: false,
      });
    });
    byCategory['鞋履'].forEach((item, idx) => {
      const slot = slots['鞋履'];
      const shoeX = idx === 0 ? slot.x : 14;
      const shoeY = idx < 2 ? slot.y : 84;
      placed.push({
        uid: `auto-${now}-shoe-${idx}`,
        itemId: item.id,
        x: shoeX,
        y: shoeY,
        scale: 1.0,
        rotation: 0,
        zIndex: slot.zIndex + idx,
        translucent: false,
      });
    });
    const topCount = byCategory['上衣'].length;
    const outerCount = byCategory['外套'].length;
    const totalUpperCount = topCount + outerCount;

    byCategory['上衣'].forEach((item, idx) => {
      const slot = slots['上衣'];
      let x = slot.x;
      let y = slot.y;
      let scale = 1.0;
      if (totalUpperCount >= 2) {
        if (idx === 0) {
          x = 44;
          y = 18;
          scale = 0.9;
        } else {
          x = outerCount > 0 ? 49 + idx : 54;
          y = 18.5;
          scale = 0.96;
        }
      }
      placed.push({
        uid: `auto-${now}-top-${idx}`,
        itemId: item.id,
        x,
        y,
        scale,
        rotation: 0,
        zIndex: slot.zIndex + idx,
        translucent: false,
      });
    });
    byCategory['外套'].forEach((item, idx) => {
      const slot = slots['外套'];
      const minOuterZ = Math.max(slot.zIndex, 4 + topCount);
      placed.push({
        uid: `auto-${now}-out-${idx}`,
        itemId: item.id,
        x: totalUpperCount >= 2 ? 54 + idx * 2 : slot.x + idx * 3,
        y: slot.y,
        scale: 1.0,
        rotation: 0,
        zIndex: minOuterZ + idx,
        translucent: false,
      });
    });
    const bagYSlots = [46, 72, 20];
    byCategory['袋款'].forEach((item, idx) => {
      const slot = slots['袋款'];
      const minBagZ = Math.max(slot.zIndex, 5 + byCategory['上衣'].length);
      placed.push({
        uid: `auto-${now}-bag-${idx}`,
        itemId: item.id,
        x: slot.x,
        y: bagYSlots[idx % bagYSlots.length],
        scale: 1.0,
        rotation: 0,
        zIndex: minBagZ + idx,
        translucent: false,
      });
    });
    const sideSlotMap = {
      rightTop: { x: 86, y: 12 },
      rightMid: { x: 86, y: 40 },
      leftTop: { x: 14, y: 18 },
      leftBottom: { x: 14, y: 72 },
    };
    const occupiedSideKeys = new Set();
    if (byCategory['袋款'].length > 1) {
      occupiedSideKeys.add('leftBottom');
    }
    byCategory['配飾'].forEach((item, idx) => {
      const minAccZ = Math.max(7, 6 + byCategory['上衣'].length);
      let preferredKey = 'rightMid';
      if (item.sub_category === '帽款' || isHatItem(item)) {
        preferredKey = 'rightTop';
      } else if (
        item.sub_category === '領呔／頸巾' ||
        item.sub_category === '眼鏡／太陽眼鏡' ||
        item.sub_category === '首飾／其他配飾' ||
        item.sub_category === '眼鏡／飾物' ||
        item.sub_category === '皮帶' ||
        item.sub_category === '襪款'
      ) {
        preferredKey = 'leftTop';
      }
      const fallbackOrder = ['rightMid', 'rightTop', 'leftTop', 'leftBottom'];
      const chosenKey = !occupiedSideKeys.has(preferredKey)
        ? preferredKey
        : fallbackOrder.find((k) => !occupiedSideKeys.has(k)) || preferredKey;
      occupiedSideKeys.add(chosenKey);
      const coord = sideSlotMap[chosenKey];
      placed.push({
        uid: `auto-${now}-acc-${idx}`,
        itemId: item.id,
        x: coord.x,
        y: coord.y,
        scale: 1.0,
        rotation: 0,
        zIndex: minAccZ + idx,
        translucent: false,
      });
    });
  } else {
    // IG 平鋪模式（Clean Grid Flatlay）：
    // 極簡整齊對稱網格陳列，全部單品垂直擺正（rotation: 0deg）、間距均等、互不重疊
    const orderedItems = [
      ...byCategory['外套'],
      ...byCategory['上衣'],
      ...byCategory['下身'],
      ...byCategory['鞋履'],
      ...byCategory['袋款'],
      ...byCategory['配飾'],
    ];

    const count = orderedItems.length;
    const presetGrids = {
      1: { coords: [[50, 50]], scale: 0.96 },
      2: { coords: [[30, 50], [70, 50]], scale: 0.88 },
      3: { coords: [[21, 50], [50, 50], [79, 50]], scale: 0.8 },
      4: { coords: [[30, 29], [70, 29], [30, 73], [70, 73]], scale: 0.82 },
      5: { coords: [[30, 28], [70, 28], [21, 73], [50, 73], [79, 73]], scale: 0.78 },
      6: { coords: [[21, 28], [50, 28], [79, 28], [21, 73], [50, 73], [79, 73]], scale: 0.74 },
    };

    if (presetGrids[count]) {
      const { coords, scale } = presetGrids[count];
      orderedItems.forEach((item, idx) => {
        const [gx, gy] = coords[idx];
        placed.push({
          uid: `auto-${now}-grid-${idx}`,
          itemId: item.id,
          x: gx,
          y: gy,
          scale,
          rotation: 0,
          zIndex: 2 + idx,
          translucent: false,
        });
      });
    } else if (count > 0) {
      const cols = Math.min(4, Math.ceil(Math.sqrt(count * 1.2)));
      const rows = Math.ceil(count / cols);
      const gridScale = Math.max(0.6, Number((0.78 - (count - 6) * 0.035).toFixed(2)));
      const padX = cols === 4 ? 15 : 20;
      const padY = rows >= 3 ? 20 : 28;

      orderedItems.forEach((item, idx) => {
        const row = Math.floor(idx / cols);
        const itemsInRow = row === rows - 1 ? count - row * cols : cols;
        const col = idx - row * cols;
        const x =
          itemsInRow === 1
            ? 50
            : padX + ((100 - padX * 2) * col) / (itemsInRow - 1);
        const y =
          rows === 1
            ? 50
            : padY + ((100 - padY * 2) * row) / (rows - 1);

        placed.push({
          uid: `auto-${now}-grid-${idx}`,
          itemId: item.id,
          x: Number(x.toFixed(1)),
          y: Number(y.toFixed(1)),
          scale: gridScale,
          rotation: 0,
          zIndex: 2 + idx,
          translucent: false,
        });
      });
    }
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
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
}) {
  const temp = weather?.temp ?? 18;
  const humidity = weather?.humidity ?? 70;
  const scenarioLower = scenarioText.toLowerCase();
  const hasExplicitScenario = Boolean(scenarioText && scenarioText.trim());
  const isFormalScenario = isSmartCasual || FORMAL_SCENARIO_PATTERN.test(scenarioLower);

  // Hong Kong Summer AI Rules trigger whenever user activates ☀️ 夏天衣櫃 OR live temp >= 27°C
  const isSummerContext = seasonMode === 'summer' || temp >= 27;

  const pinnedIdSet = new Set(pinnedItemIds || []);
  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCategories = new Set(pinnedItems.map((i) => i.category));

  // Relaxed candidate pool + Daily Casual Mode tie exclusion:
  // - 14–24°C keeps short-sleeve Tees (even 23–33°C / summer-tagged) for inner base layering
  // - 18–26°C keeps shorts alongside long trousers for "上長下短" transitional styling
  // - When isSmartCasual is OFF, strictly excludes unpinned ties (`領呔`)
  // STRICT Season Box Isolation: never allow fallback outside active seasonMode (except pinned items)
  const seasonAllowedItems = filterItemsByStrictSeasonMode(items, seasonMode, pinnedItemIds);

  const scopedItems = getStylistCandidatePool({
    items,
    temp,
    seasonMode,
    pinnedItemIds,
    isSmartCasual,
  });

  const getCandidatesForCategory = (category) => {
    const inScope = scopedItems.filter(
      (i) => i.category === category && !pinnedIdSet.has(i.id)
    );
    if (inScope.length > 0 || isSummerContext) {
      if (inScope.length > 0 || category === '外套' || category === '配飾' || category === '配件') {
        return inScope;
      }
    }
    return seasonAllowedItems.filter(
      (i) =>
        i.category === category &&
        !pinnedIdSet.has(i.id) &&
        (isSmartCasual || !isTieItem(i))
    );
  };

  // Rotate style theme randomly when user has not typed a specific occasion
  const activeTheme =
    forcedTheme || pickRotatingStyleTheme({ scenarioText, recentHistory, isSmartCasual });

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

  // 1. Outerwear vs. "無外套／單穿層次／開胸裇衫外搭" (aligned with HK Climate Rule 2)
  let chosenOuter = selected.find((i) => i.category === '外套') || null;
  let choseNoOuterLayer = false;
  let addedLightAcLayer = null;
  let openShirtLayer = null;

  const pinnedSuggestsOuter = pinnedItems.some((p) =>
    /領呔|領帶|tie|正裝|西裝褲|suit slacks/i.test(`${p.name} ${(p.tags || []).join(' ')}`)
  );
  const scenarioRequestsOuter = /外套|皮褸|西裝|大衣|羽絨|overshirt|冷|寒|冬/.test(
    scenarioLower
  );

  if (isSummerContext && !coveredCategories.has('外套')) {
    if (isAcIndoorMode) {
      // ❄️ 冷氣房／室內多 ON: suggest ONE light thin outer layer (strictly within active season pool)
      const lightOuters = seasonAllowedItems.filter(
        (i) => i.category === '外套' && !pinnedIdSet.has(i.id) && isLightSummerLayerItem(i)
      );
      if (lightOuters.length > 0) {
        const freshLight = lightOuters.filter((o) => !recentOuterRecency.has(o.id));
        const pool = freshLight.length > 0 ? freshLight : lightOuters;
        chosenOuter = pool[Math.floor(Math.random() * pool.length)];
        selected.push(chosenOuter);
        filledCategories.push('輕薄外搭');
        addedLightAcLayer = chosenOuter;
      } else {
        choseNoOuterLayer = false;
      }
    } else if (!scenarioRequestsOuter && !pinnedSuggestsOuter) {
      // HK Summer default (AC OFF): cancel forced outerwear -> clean solo top styling!
      choseNoOuterLayer = true;
    }
  }

  if (!isSummerContext && !coveredCategories.has('外套')) {
    const rawOuterCandidates = getCandidatesForCategory('外套');
    // Respect Rule 1.2/1.3 & High-Low casual rules when user already pinned a top or tailored trousers
    const pinnedTops = pinnedItems.filter((p) => p.category === '上衣');
    const pinnedTailoredTrouser = pinnedItems.some((p) => isTailoredTrouserItem(p));
    const pinnedLeatherShoe = pinnedItems.some((p) => isLeatherShoeItem(p));
    const compatibleOuters = rawOuterCandidates.filter((outer) => {
      if (pinnedTops.some((pt) => hasInvalidLayerCollision(outer, pt, temp, { isSmartCasual }))) {
        return false;
      }
      // In daily casual mode, never pair a blazer with pinned tailored trousers or leather shoes (anti-office rule)
      if (!isSmartCasual && isSuitJacketItem(outer) && (pinnedTailoredTrouser || pinnedLeatherShoe)) {
        return false;
      }
      return true;
    });
    const outerCandidates =
      compatibleOuters.length > 0
        ? compatibleOuters
        : pinnedTops.length > 0
        ? []
        : rawOuterCandidates;

    const hasAnyTop = items.some((i) => i.category === '上衣');
    const mustWearOuter =
      temp <= 14 || scenarioRequestsOuter || pinnedSuggestsOuter;

    if (outerCandidates.length > 0) {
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

      const freshOptions = optionPool.filter((opt) => !recentOuterRecency.has(opt.key));
      let eligiblePool = freshOptions;

      if (eligiblePool.length === 0) {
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
              (temp >= 21 ? 22 : temp >= 16 ? 8 : -10) +
              (activeTheme?.noOuterBonus || 4) +
              (Math.random() * 20 - 10);
          } else {
            score = scoreItemForContext(
              opt.item,
              temp,
              humidity,
              scenarioLower,
              pinnedItems,
              { styleTheme: activeTheme, isSoloLayer: false, isSmartCasual }
            );
            // Keep blazer gently balanced in casual rotation (allowed, never monopolizing)
            if (isSuitJacketItem(opt.item) && !isSmartCasual) {
              score -= 4;
            }
          }

          if (recentOuterRecency.has(opt.key)) {
            const age = recentOuterRecency.get(opt.key);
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
    } else {
      choseNoOuterLayer = true;
    }
  }

  const isSoloLayer = !selected.some((i) => i.category === '外套');

  // 2. Pick remaining main categories with physical layering safety + anti-repeat + top-K randomness
  const pickBest = (
    category,
    {
      excludeIds = new Set(),
      predicate = null,
      isBaseLayerSlot = false,
      customPool = null,
    } = {}
  ) => {
    const baseList = customPool || getCandidatesForCategory(category);
    const candidates = baseList.filter(
      (i) => !excludeIds.has(i.id) && (!predicate || predicate(i))
    );
    if (!candidates.length) return null;
    if (candidates.length === 1) return candidates[0];

    const freshCandidates = candidates.filter((i) => !recentMainRecency.has(i.id));
    let pool = freshCandidates;
    if (pool.length === 0) {
      const notLast = candidates.filter((i) => recentMainRecency.get(i.id) !== 0);
      pool = notLast.length > 0 ? notLast : candidates;
    }

    const currentTops = selected.filter((i) => i.category === '上衣');
    const currentBottom = selected.find((i) => i.category === '下身') || null;

    const scored = pool
      .map((item) => {
        let score = scoreItemForContext(
          item,
          temp,
          humidity,
          scenarioLower,
          pinnedItems,
          {
            styleTheme: activeTheme,
            isSoloLayer,
            chosenOuter,
            selectedTops: currentTops,
            selectedBottom: currentBottom,
            isBaseLayerSlot,
            isSmartCasual,
          }
        );
        // Summer context: strongly prioritize breathable tees / short-sleeve shirts / shorts / airy trousers
        if (isSummerContext) {
          const b = getItemTextBlob(item);
          if (category === '上衣') {
            if (/tee|t恤|t-shirt|短袖|背心|亞麻|linen|清爽|oxford|裇衫/.test(b)) score += 16;
            if (/針織|冷衫|麻花|knit|毛衣|半高領/.test(b)) score -= 35;
          }
          if (category === '下身') {
            if (/短褲|shorts|五分褲|風琴|垂墜|闊腳|亞麻/.test(b)) score += 12;
          }
        }
        if (recentMainRecency.has(item.id)) {
          const age = recentMainRecency.get(item.id);
          score -= age === 0 ? 40 : age === 1 ? 22 : 10;
        }
        return { item, score };
      })
      .sort((a, b) => b.score - a.score);

    return weightedPickTopK(scored, 3)?.item || scored[0].item;
  };

  // Top / Layering selection strictly adhering to Physical Layering Rules 1 & 2
  // Guarantees: (a) No bare outerwear without base layer; (b) Casual button-up shirts ALWAYS pair with an inner Tee
  if (!coveredCategories.has('上衣')) {
    if (chosenOuter && isTrackJacketItem(chosenOuter)) {
      // Track Jacket MUST wear a crew-neck Tee / base layer inside (嚴禁真空着外套)
      const baseTeeCandidates = getCandidatesForCategory('上衣').filter((i) =>
        isBaseLayerTopItem(i)
      );
      const fallbackBaseTees =
        baseTeeCandidates.length > 0
          ? baseTeeCandidates
          : seasonAllowedItems.filter(
              (i) => i.category === '上衣' && !pinnedIdSet.has(i.id) && isBaseLayerTopItem(i)
            );
      const baseTee =
        fallbackBaseTees.length > 0
          ? pickBest('上衣', {
              customPool: fallbackBaseTees,
              isBaseLayerSlot: true,
            })
          : pickBest('上衣', {
              predicate: (t) => !hasInvalidLayerCollision(chosenOuter, t, temp, { isSmartCasual }),
              isBaseLayerSlot: true,
            });
      if (baseTee) {
        selected.push(baseTee);
        filledCategories.push('內搭上衣');
      }
    } else if (chosenOuter) {
      // Non-track outerwear (Leather / Suit / Coat / Cardigan / Zip Hoodie / Overshirt)
      const allTops = getCandidatesForCategory('上衣');
      const safeTops = allTops.filter(
        (t) => !hasInvalidLayerCollision(chosenOuter, t, temp, { isSmartCasual })
      );
      let candidateTops = safeTops.length > 0 ? safeTops : allTops;

      // High-Low Casual Rule 1: Blazer in daily casual mode MUST layer over casual top (Hoodie / Crewneck / Tee), NEVER dress shirt!
      if (!isSmartCasual && isSuitJacketItem(chosenOuter)) {
        const casualBlazerTops = candidateTops.filter((t) => isCasualTopForBlazer(t));
        if (casualBlazerTops.length > 0) {
          candidateTops = casualBlazerTops;
        }
      }

      if (temp <= 14) {
        // Rule 2.4: ≤ 14°C sandwich layering (Base Tee + Mid Shirt/Knit + Outer Coat/Leather)
        const midCandidates = candidateTops.filter(
          (t) =>
            classifyGarmentLayer(t) === 'mid' ||
            (!isSmartCasual && isSuitJacketItem(chosenOuter) && isHoodieItem(t))
        );
        const baseCandidates = candidateTops.filter((t) => isBaseLayerTopItem(t));
        const midTop = pickBest('上衣', {
          customPool: midCandidates.length > 0 ? midCandidates : candidateTops,
        });
        if (midTop) {
          selected.push(midTop);
          filledCategories.push('中層上衣');
        }
        if (
          baseCandidates.length > 0 &&
          midTop &&
          !isBaseLayerTopItem(midTop) &&
          (!isSuitJacketItem(chosenOuter) || !isSmartCasual)
        ) {
          const baseTee = pickBest('上衣', {
            customPool: baseCandidates,
            excludeIds: new Set(selected.map((s) => s.id)),
            isBaseLayerSlot: true,
          });
          if (baseTee) {
            selected.push(baseTee);
            filledCategories.push('內搭 Tee');
          }
        }
      } else {
        const top = pickBest('上衣', {
          customPool: candidateTops,
          isBaseLayerSlot: temp >= 15 && temp <= 24,
        });
        if (top) {
          selected.push(top);
          filledCategories.push('上衣');
        }
      }
    } else if (!isSummerContext && temp >= 15 && temp <= 26) {
      // No outer jacket in 15–26°C: check open casual button shirt over Inner Tee layering
      const allTops = getCandidatesForCategory('上衣');
      const baseTees = allTops.filter((t) => isShortSleeveTeeItem(t) || isBaseLayerTopItem(t));
      const openShirts = allTops.filter((t) => isCasualButtonShirtItem(t));
      const wantOpenShirtCombo =
        !isFormalScenario &&
        baseTees.length > 0 &&
        openShirts.length > 0 &&
        (temp <= 20 ? Math.random() < 0.65 : Math.random() < 0.48);

      if (wantOpenShirtCombo) {
        const baseTee = pickBest('上衣', { customPool: baseTees, isBaseLayerSlot: true });
        const shirt = pickBest('上衣', {
          customPool: openShirts,
          excludeIds: new Set(baseTee ? [baseTee.id] : []),
        });
        if (baseTee) {
          selected.push(baseTee);
          filledCategories.push('內搭短袖 Tee');
        }
        if (shirt) {
          selected.push(shirt);
          filledCategories.push('休閒裇衫外搭');
          openShirtLayer = shirt;
        }
      } else {
        const top = pickBest('上衣');
        if (top) {
          selected.push(top);
          filledCategories.push('上衣');
        }
      }
    } else {
      const top = pickBest('上衣');
      if (top) {
        selected.push(top);
        filledCategories.push('上衣');
      }
    }
  } else if (
    !chosenOuter &&
    !isSummerContext &&
    !isFormalScenario &&
    temp >= 15 &&
    temp <= 23 &&
    pinnedItems.some((p) => isShortSleeveTeeItem(p)) &&
    selected.filter((i) => i.category === '上衣').length === 1
  ) {
    // User pinned a short-sleeve Tee at 15–23°C with no outer jacket: optionally layer an open casual shirt on top
    const openShirts = getCandidatesForCategory('上衣').filter((t) =>
      isCasualButtonShirtItem(t)
    );
    if (openShirts.length > 0 && Math.random() < 0.65) {
      const shirt = pickBest('上衣', {
        customPool: openShirts,
        excludeIds: new Set(selected.map((s) => s.id)),
      });
      if (shirt) {
        selected.push(shirt);
        filledCategories.push('休閒裇衫外搭');
        openShirtLayer = shirt;
      }
    }
  }

  // In HK Summer + ❄️ 冷氣房／室內多 ON: if no thin jacket was added yet, add a breathable long-sleeve shirt as light AC outer layer
  if (isSummerContext && isAcIndoorMode && !addedLightAcLayer && !coveredCategories.has('外套')) {
    const selectedIdSet = new Set(selected.map((i) => i.id));
    const lightShirts = getCandidatesForCategory('上衣').filter(
      (i) => !selectedIdSet.has(i.id) && isLightSummerLayerItem(i)
    );
    if (lightShirts.length > 0) {
      const freshShirts = lightShirts.filter((s) => !recentMainRecency.has(s.id));
      const pool = freshShirts.length > 0 ? freshShirts : lightShirts;
      const acShirt = pool[Math.floor(Math.random() * pool.length)];
      selected.push(acShirt);
      filledCategories.push('薄長袖裇衫外搭');
      addedLightAcLayer = acShirt;
    }
  }

  // Enforce upper layering guarantees before picking bottom/shoes:
  // 1) Outerwear must ALWAYS have an inner Base Layer (never bare outerwear)
  // 2) Casual button-up shirts must ALWAYS have an inner Tee underneath
  const enforcedUpper = enforceUpperLayeringRules({
    selectedItems: selected,
    candidatePool: scopedItems,
    allItems: seasonAllowedItems,
    temp,
    isSmartCasual,
    seasonMode,
    pinnedItemIds,
  });
  selected.splice(0, selected.length, ...enforcedUpper.items);
  if (enforcedUpper.addedNotes.includes('innerTeeForShirt')) {
    filledCategories.push('內搭基礎 T 裇');
  }
  if (enforcedUpper.addedNotes.includes('baseForOuter') && !filledCategories.includes('內搭上衣')) {
    filledCategories.push('內搭上衣');
  }
  if (!openShirtLayer) {
    openShirtLayer = selected.find((i) => isCasualButtonShirtItem(i)) || null;
  }

  if (!coveredCategories.has('下身')) {
    const allBottoms = getCandidatesForCategory('下身');
    let customBottomPool = null;
    if (!isSmartCasual && chosenOuter && isSuitJacketItem(chosenOuter)) {
      // High-Low Casual Rule 1: Blazer pairs with Jeans / Cargo / Sweatpants (never tailored suit trousers)
      const casualBottoms = allBottoms.filter((b) => isCasualBottomItem(b));
      if (casualBottoms.length > 0) {
        customBottomPool = casualBottoms;
      } else {
        const nonTailored = allBottoms.filter((b) => !isTailoredTrouserItem(b));
        if (nonTailored.length > 0) customBottomPool = nonTailored;
      }
    }
    const bottom = pickBest('下身', customBottomPool ? { customPool: customBottomPool } : {});
    if (bottom) {
      selected.push(bottom);
      filledCategories.push('下身');
    }
  }
  if (!coveredCategories.has('鞋履')) {
    const allShoes = getCandidatesForCategory('鞋履');
    const chosenBottom = selected.find((i) => i.category === '下身');
    const needCasualSneakers =
      !isSmartCasual &&
      ((chosenOuter && isSuitJacketItem(chosenOuter)) ||
        (chosenBottom && isTailoredTrouserItem(chosenBottom)));
    let customShoePool = null;
    if (needCasualSneakers) {
      const sneakers = allShoes.filter((s) => isSneakerItem(s));
      if (sneakers.length > 0) {
        customShoePool = sneakers;
      }
    } else if (
      isSmartCasual &&
      ((chosenOuter && isSuitJacketItem(chosenOuter)) ||
        (chosenBottom && isTailoredTrouserItem(chosenBottom)))
    ) {
      const leatherShoes = allShoes.filter((s) => isLeatherShoeItem(s));
      if (leatherShoes.length > 0) {
        customShoePool = leatherShoes;
      }
    }
    const shoes = pickBest('鞋履', customShoePool ? { customPool: customShoePool } : {});
    if (shoes) {
      selected.push(shoes);
      filledCategories.push('鞋履');
    }
  }

  // Bag (`袋款`): Optional (寧缺勿濫 — pick AT MOST 1 bag, skip occasionally in minimal looks unless pinned)
  if (!coveredCategories.has('袋款')) {
    const bagPool = getCandidatesForCategory('袋款');
    if (bagPool.length > 0 && (Math.random() < 0.8 || isSummerContext)) {
      const bag = pickBest('袋款', { customPool: bagPool });
      if (bag) {
        selected.push(bag);
        filledCategories.push('袋款');
      }
    }
  }

  // Accessories (`配飾`) — 3-Tier Policy:
  // 1) Audio (`耳機`): MANDATORY 1 item on every single outfit (AirPods Max vs. Wired EarPods by weather/style)
  // 2) Eyewear (`眼鏡`): Optional (shown = wear frame; omitted = contact lenses)
  // 3) Hats / Ties / Other: STRICTLY 寧缺勿濫 (optional, never forced if mismatched)
  const hasWinterOuter = selected.some((i) => i.category === '外套');
  const accCandidates = [
    ...getCandidatesForCategory('配飾'),
    ...getCandidatesForCategory('配件'),
  ].filter((a) => {
    if (!isSmartCasual && isTieItem(a)) return false;
    if (
      isAutumnWinterAccessoryItem(a) &&
      a.wardrobeBin !== 'summer' &&
      (isSummerContext || (temp >= 18 && !hasWinterOuter))
    ) {
      return false;
    }
    return true;
  });

  const pinnedAccSubs = new Set(
    pinnedItems
      .filter((p) => p.category === '配飾' || p.category === '配件')
      .map((p) => p.sub_category)
      .filter(Boolean)
  );
  const hasButtonShirt = selected.some((i) => isButtonShirtItem(i));
  const hatPool = accCandidates.filter((a) => isHatItem(a));
  const audioPool = accCandidates.filter((a) => isAudioGearItem(a));
  const tiePool = isSmartCasual ? accCandidates.filter((a) => isTieOrScarfItem(a)) : [];
  const eyewearPool = accCandidates.filter((a) => isEyewearItem(a));

  let addedAnyAcc = false;
  let mandatoryAudioNote = '';

  // 1) Mandatory Audio Gear (NEVER skipped — falls back to full wardrobe audio items if filtered out)
  const existingAudio = selected.find((i) => isAudioGearItem(i));
  if (existingAudio) {
    mandatoryAudioNote = isOverEarHeadphoneItem(existingAudio)
      ? `🎧 必配耳機以「${existingAudio.name}」撐起層次份量感`
      : `🎧 必配耳機以「${existingAudio.name}」維持清爽俐落造型感`;
  } else {
    const { item: audioPick, reasonText } = pickMandatoryAudioItem({
      audioPool,
      allItems: seasonAllowedItems,
      temp,
      isSummerContext,
      isSmartCasual,
      activeTheme,
      hasOuter: hasWinterOuter,
      recentMainRecency,
    });
    if (audioPick) {
      selected.push(audioPick);
      mandatoryAudioNote = reasonText;
      addedAnyAcc = true;
    }
  }

  // 2) Ties (`領呔`): Smart Casual + button shirt only (寧缺勿濫)
  if (isSmartCasual && hasButtonShirt && !pinnedAccSubs.has('領呔／頸巾') && tiePool.length > 0) {
    const tie = pickBest('配飾', { customPool: tiePool });
    if (tie) {
      selected.push(tie);
      addedAnyAcc = true;
    }
  }

  // 3) Hats (`帽款`): Strictly optional (寧缺勿濫 — only when season-safe & matching look)
  if (
    !isSmartCasual &&
    !pinnedAccSubs.has('帽款') &&
    hatPool.length > 0 &&
    Math.random() < 0.45
  ) {
    const hat = pickBest('配飾', {
      customPool: hatPool,
      excludeIds: new Set(selected.map((s) => s.id)),
    });
    if (hat) {
      selected.push(hat);
      addedAnyAcc = true;
    }
  }

  // 4) Eyewear (`眼鏡／太陽眼鏡`): Optional & independent from jewelry (contact-lens when omitted)
  if (
    !pinnedAccSubs.has('眼鏡／太陽眼鏡') &&
    !pinnedAccSubs.has('眼鏡／飾物') &&
    eyewearPool.length > 0 &&
    activeTheme?.id !== 'sporty' &&
    Math.random() < 0.45
  ) {
    const eyewear = pickBest('配飾', {
      customPool: eyewearPool,
      excludeIds: new Set(selected.map((s) => s.id)),
    });
    if (eyewear) {
      selected.push(eyewear);
      addedAnyAcc = true;
    }
  }

  if (addedAnyAcc) {
    filledCategories.push('耳機／配飾');
  }

  // Final Strict Season Box Guard: guarantee zero unpinned out-of-season items remain
  if (seasonMode && seasonMode !== 'all') {
    for (let i = selected.length - 1; i >= 0; i--) {
      if (!pinnedIdSet.has(selected[i].id) && !itemMatchesSeasonMode(selected[i], seasonMode)) {
        selected.splice(i, 1);
      }
    }
  }

  const outerItem = selected.find((i) => i.category === '外套');
  const selectedTopItems = selected.filter((i) => i.category === '上衣');
  const casualShirtItem = selected.find((i) => isCasualButtonShirtItem(i)) || null;
  const formalShirtItem = selected.find((i) => isFormalBusinessShirtItem(i)) || null;
  const topItem =
    selectedTopItems.find((t) => t.id !== casualShirtItem?.id) || selectedTopItems[0] || null;
  const bottomItem = selected.find((i) => i.category === '下身');
  const finalIsSolo = !outerItem && !addedLightAcLayer && !openShirtLayer;
  const wearingShorts = Boolean(bottomItem && isShortsItem(bottomItem));
  const wearingTrackOuter = Boolean(outerItem && isTrackJacketItem(outerItem));
  const wearingCasualBlazer = Boolean(!isSmartCasual && outerItem && isSuitJacketItem(outerItem));
  const wearingCasualTrousers = Boolean(
    !isSmartCasual && bottomItem && isTailoredTrouserItem(bottomItem)
  );

  // Build curated editorial reason & concrete Rule 6.2 real-wear styling tip in Traditional Chinese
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
    tip = openShirtLayer
      ? '實穿細節：休閒裇衫全開不扣當薄外搭或自然放衫尾（不攝衫），內襯素色基礎 T 裇露出領口，袖口向上反摺兩摺露手腕。'
      : wearingTrackOuter && topItem
      ? '實穿細節：運動拉鍊外套拉至胸口微露內搭圓領 T 裇領口，下擺自然垂放不紮，維持俐落街頭層次。'
      : isSummerContext
      ? isAcIndoorMode
        ? '夏日冷氣房細節：內搭透氣短袖 T 裇，外搭薄長袖裇衫全開當薄外套或披肩（自然放衫尾不攝衫），捲起兩摺袖口更顯清爽。'
        : '夏日單穿細節：以必穿單品為視覺重心，上衣自然放衫尾垂放不紮，配鞋履與袋款呼應色調。'
      : outerItem && topItem
      ? '實穿細節：外套不扣露出內搭基礎上衣領口與下擺製造層次（自然垂放不攝衫），捲起袖口露出手腕拉長 175cm 比例。'
      : '實穿細節：圍繞必穿單品保持全身三色原則，上衣自然放衫尾垂放不紮，袖口反摺兩摺更俐落。';
  } else if (isSummerContext && isAcIndoorMode) {
    reason = `☀️❄️ ${themeTag}香港夏日冷氣房方案（${temp}°C）：以「${topItem?.name || '透氣短袖 T 裇'}」作內搭，外加「${addedLightAcLayer?.name || casualShirtItem?.name || outerItem?.name || '薄長袖裇衫'}」敞開應對室內冷氣，配「${bottomItem?.name || '下身'}」。`;
    tip = '實穿細節：內襯素色短袖 T 裇，室外將薄長袖裇衫披肩，進冷氣房全開不扣當薄外搭，自然放衫尾不攝衫，捲袖露手腕。';
  } else if (isSummerContext) {
    reason = casualShirtItem
      ? `☀️ ${themeTag}香港夏日層次（${temp}°C／濕度 ${humidity}%）：以「${casualShirtItem.name}」全開作輕薄外搭，內搭「${topItem?.name || '素色短袖 T 裇'}」配「${bottomItem?.name || '寬鬆下身'}」。`
      : `☀️ ${themeTag}香港夏日清爽單穿（${temp}°C／濕度 ${humidity}%）：採單穿主導，以「${topItem?.name || '透氣上衣'}」配「${bottomItem?.name || '寬鬆下身'}」突顯版型剪裁與 175cm 俐落比例。`;
    tip = casualShirtItem
      ? '實穿細節：休閒裇衫全開不扣或只扣中段，內襯素色基礎 T 裇，衫尾自然垂放不攝衫，袖口微捲露出手腕更透氣。'
      : '實穿細節：上衣自然垂放不紮保持寬鬆鬆弛感，袖口微捲露出手腕，配運動鞋／皮鞋撐起褲腳比例。';
  } else if (openShirtLayer && topItem) {
    reason = `${themeTag}${temp}°C 採用「開胸休閒裇衫＋素色內膽 T 裇」實戰分層：以「${openShirtLayer.name}」當薄外搭（不攝衫），內襯「${topItem.name}」配「${bottomItem?.name || '寬鬆下身'}」${wearingShorts ? '打造 City Boy 上長下短比例' : ''}。`;
    tip = wearingShorts
      ? '實穿細節：外搭休閒裇衫全開不扣露出內膽 T 裇，衫尾自然垂放不攝衫，袖口反摺兩摺露手腕，配及膝寬鬆短褲與運動鞋更清爽。'
      : '實穿細節：休閒裇衫打開鈕扣當薄外套著（自然放衫尾不攝衫），內搭基礎 T 裇微露領口與下擺，捲袖露手腕進出室內外好穿脫。';
  } else if (wearingTrackOuter) {
    reason = `${themeTag}${temp}°C 韓系運動休閒：以「${outerItem.name}」內搭「${topItem?.name || '素色短袖 T 裇'}」配「${bottomItem?.name || '寬鬆長褲'}」，杜絕單穿外套真空感並呈現日常層次。`;
    tip = '實穿細節：運動外套拉鍊拉至胸口微露圓領內搭 T 裇領口，下擺自然垂放不紮，避開雙重翻領更乾淨俐落。';
  } else if (wearingShorts && temp >= 18 && temp <= 26) {
    reason = `${themeTag}${temp}°C 經典 City Boy「上長下短」：以「${outerItem?.name || casualShirtItem?.name || topItem?.name || '寬鬆上身'}」${outerItem || casualShirtItem ? `內搭「${topItem?.name || '素色基礎 T 裇'}」` : ''}配「${bottomItem.name}」，營造清爽層次。`;
    tip = '實穿細節：寬鬆長袖袖口向上反摺兩摺露出手腕，外搭自然放衫尾不攝衫，微露內搭 T 裇下擺並配及膝短褲與運動鞋。';
  } else if (wearingCasualBlazer) {
    reason = `${themeTag}${temp}°C 採用「High-Low 街頭混搭」去返工感：以「${outerItem.name}」內搭「${topItem?.name || '衛衣／T 裇'}」，下身配「${bottomItem?.name || '休閒褲款'}」與運動鞋，保留俐落肩線同時充滿日常街頭味。`;
    tip = '實穿細節：西裝外套全開不扣露出內搭上衣下擺（自然垂放不攝衫），袖口微推露手腕，配運動鞋及耳機消除正裝拘謹感。';
  } else if (wearingCasualTrousers && !wearingTrackOuter && !openShirtLayer) {
    reason = `${themeTag}${temp}°C 以「${bottomItem.name}」混搭「${outerItem?.name || topItem?.name || '街頭寬鬆上身'}」${outerItem && topItem ? `（內搭「${topItem.name}」）` : ''}與運動鞋，用 High-Low 街頭感中和西褲正式度。`;
    tip = '實穿細節：上衣與外套自然垂放不攝衫，袖口向上反摺兩摺露手腕，配厚底運動鞋撐起垂墜褲腳，輕鬆去返工感。';
  } else if (isSmartCasual || (hasExplicitScenario && isFormalScenario)) {
    reason = `👔 【Smart Casual】針對 ${temp}°C（濕度 ${humidity}%）搭配都會層次，以「${outerItem?.name || casualShirtItem?.name || topItem?.name || '俐落上身'}」${casualShirtItem && topItem ? `內襯「${topItem.name}」` : outerItem && topItem ? `內搭「${topItem.name}」` : ''}配「${bottomItem?.name || '垂墜西褲'}」打造 175cm 比例。`;
    tip = formalShirtItem
      ? '實穿細節：正裝裇衫領口可配領呔或解開第一粒鈕扣，微露褲頭打褶，袖口反摺露手腕並搭皮鞋／靴款拉長腿線。'
      : '實穿細節：休閒裇衫／外套全開或自然放衫尾（不攝衫），內襯素色基礎 T 裇露出乾淨領口，捲袖露手腕配皮鞋或極簡鞋履。';
  } else if (choseNoOuterLayer || !outerItem) {
    reason = casualShirtItem
      ? `${themeTag}${temp}°C 以「${casualShirtItem.name}」外搭「${topItem?.name || '素色 T 裇'}」配「${bottomItem?.name || '闊腳褲'}」，呈現乾淨 29CM 鬆弛層次。`
      : `${themeTag}${temp}°C 採用「無外套／單穿層次」方案，以「${topItem?.name || '上衣'}」配「${bottomItem?.name || '闊腳褲'}」，呈現乾淨自然的 29CM 日常比例。`;
    tip = casualShirtItem
      ? '實穿細節：休閒裇衫自然放衫尾不攝衫（或打開當薄外搭），內襯素色 T 裇微露領口，袖口向上反摺兩摺露手腕。'
      : '實穿細節：上衣自然垂放不紮維持寬鬆廓形，長袖袖口向上反摺兩摺露出手腕，配份量感鞋履撐起寬褲褲腳。';
  } else if (activeTheme?.id === 'vintage') {
    reason = `${themeTag}以「${outerItem.name}」配內搭「${topItem?.name || '素色打底衣'}」與「${bottomItem?.name || '下身'}」，在 ${temp}°C 平衡硬朗復古與斯文質感。`;
    tip = '實穿細節：外套全開不扣露出內搭下擺製造層次（自然垂放不攝衫），袖口微露手腕配厚底皮鞋撐起寬褲垂墜感。';
  } else if (activeTheme?.id === 'cityboy') {
    reason = `${themeTag}以「${outerItem.name}」配內搭「${topItem?.name || '寬鬆 T 裇'}」與「${bottomItem?.name || '闊腳褲'}」，${isFukuoka ? '應對福岡溫差同時' : ''}保留鬆弛寬鬆剪裁。`;
    tip = '實穿細節：外套不扣露出內搭基礎 T 裇建立視覺支點（自然放衫尾不紮），袖口反摺兩摺露手腕，配份量感鞋款避免拖沓。';
  } else {
    reason = `${themeTag}${temp}°C（濕度 ${humidity}%）以「${outerItem.name}」內搭「${topItem?.name || '素色基礎上衣'}」配垂墜下身，打造俐落都會輪廓。`;
    tip = '實穿細節：外套敞開露出內搭領口與層次，維持全身三色原則，自然放衫尾垂放不紮並微調褲腳垂墜線條。';
  }

  tip = sanitizeNoTuckText(tip, {
    hasCasualShirt: Boolean(casualShirtItem),
    hasFormalShirt: Boolean(formalShirtItem),
  });
  reason = sanitizeNoTuckText(reason, {
    hasCasualShirt: Boolean(casualShirtItem),
    hasFormalShirt: Boolean(formalShirtItem),
  });

  const chosenEyewear = selected.find((i) => isEyewearItem(i));
  const eyewearTipSuffix = chosenEyewear
    ? `👓 佩戴「${chosenEyewear.name}」點綴輪廓`
    : '👁️ 未配鏡框，預設佩戴隱形眼鏡保持清爽俐落';
  const accessoryTipAppendix = [mandatoryAudioNote, eyewearTipSuffix]
    .filter(Boolean)
    .join('；');
  const finalTip = accessoryTipAppendix
    ? `${tip} ${accessoryTipAppendix}。`
    : tip;

  return {
    selectedItems: selected,
    canvasItems: layoutOutfitItemsOnCanvas(selected, canvasMode),
    reason,
    tip: finalTip,
    themeId: activeTheme?.id || null,
    themeLabel: activeTheme?.label || null,
    isSoloLayer: finalIsSolo,
    isSummerMode: isSummerContext,
    isAcIndoorMode: isSummerContext && isAcIndoorMode,
    isSmartCasual,
    source: 'local',
  };
}

export function buildStylingPrompt({
  items,
  weather,
  scenarioText,
  canvasItems = [],
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
  userQuestion = '',
  includeConstitution = true,
}) {
  const temp = weather?.temp ?? 18;
  const isSummerContext = seasonMode === 'summer' || temp >= 27;

  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCats = Array.from(new Set(pinnedItems.map((i) => i.category)));
  const missingCats = ITEM_CATEGORIES.filter((c) => !coveredCats.includes(c));

  // Relaxed candidate pool:
  // - 14–24°C keeps short-sleeve Tees (even 23–33°C) available as inner base layer
  // - 18–26°C keeps shorts alongside long trousers for "上長下短" styling
  // - Daily casual mode (Smart Casual OFF) strictly hides unpinned ties (`領呔`)
  const visibleItems = getStylistCandidatePool({
    items,
    temp,
    seasonMode,
    pinnedItemIds,
    isSmartCasual,
  });

  const byCat = ITEM_CATEGORIES.map((cat) => {
    const list = visibleItems.filter(
      (i) => i.category === cat || (cat === '配飾' && i.category === '配件')
    );
    if (!list.length) return `【${cat}】無`;
    const rows = list
      .map((i) => {
        const badges = [];
        if (pinnedItemIds.includes(i.id)) badges.push('📌必穿鎖定');
        if (isRelaxedBaseTeeCandidate(i, temp)) badges.push('14-24°C內搭候選');
        if (isRelaxedTransitionalShortsCandidate(i, temp)) badges.push('18-26°C上長下短候選');
        const badgeStr = badges.length ? ` [${badges.join(' / ')}]` : '';
        return `  - [${i.id}]${badgeStr} ${
          i.brand?.trim() ? `[${i.brand.trim()}] ` : ''
        }${i.name}（${
          i.brand?.trim() ? `品牌：${i.brand.trim()}｜` : ''
        }${
          i.sub_category ? `細分類：${i.sub_category}｜` : ''
        }季節：${formatItemSeasonLabels(i).join('/')}｜顏色：${i.color}｜適溫：${i.tempRange}｜版型：${i.fit}｜標籤：${(i.tags || []).join('、')}）`;
      })
      .join('\n');
    return `【${cat}】\n${rows}`;
  });

  const currentCanvasNames = (canvasItems || [])
    .map((ci) => items.find((i) => i.id === ci.itemId))
    .filter(Boolean)
    .map(
      (i) =>
        `${i.brand?.trim() ? `${i.brand.trim()} ` : ''}${i.name}（${i.category}${
          i.sub_category ? `·${i.sub_category}` : ''
        }／${i.color}）`
    );

  const cityLabel = weather?.cityName || '香港';
  const tempLabel = `${temp}°C`;
  const humidityLabel = `${weather?.humidity ?? 70}%`;
  const condLabel = weather?.condition || '多雲';

  const pinnedBlock =
    pinnedItems.length > 0
      ? [
          '📌 用戶指定必穿單品（固定不可更換、不可移除）：',
          ...pinnedItems.map(
            (p) =>
              `  - [${p.id}] ${p.brand?.trim() ? `[${p.brand.trim()}] ` : ''}${p.name}（主分類：${p.category}${
                p.sub_category ? `｜細分類：${p.sub_category}` : ''
              }｜顏色：${p.color}｜版型：${p.fit}｜標籤：${(p.tags || []).join('、')}）`
          ),
          `  → 請務必以以上必穿單品為核心，依據其顏色、版型風格與當日氣溫，從衣櫃中只補齊其餘空缺部位（${missingCats.join('、') || '層次細節'}）完成整套配搭！`,
        ].join('\n')
      : '';

  const summerRuleBlock = isSummerContext
    ? isAcIndoorMode
      ? '☀️❄️ 香港夏日規矩＋冷氣房／室內多（已開啟）：室外炎熱（☀️ 夏天衣櫃或 ≥ 27°C）但室內冷氣偏強，請以透氣上衣（短袖 T 裇／短袖裇衫）為主，並額外配搭 1 件「薄長袖裇衫（敞開作薄外搭或披肩）」，切勿推薦皮褸／冬季厚外套／毛衣／冷帽（Beanie）。'
      : '☀️ 夏日規矩（☀️ 夏天衣櫃或 ≥ 27°C）：請採「單穿主導」，嚴禁硬加外套（除非用戶已鎖定必穿）及冷帽／頸巾等秋冬配飾，以短袖上衣配短褲／及膝褲或透氣寬鬆長褲為主。'
    : '';

  const relaxedPoolHints = [];
  if (temp >= 14 && temp <= 24) {
    relaxedPoolHints.push(
      '14–24°C 內搭放寬：適溫 23–33°C 之短袖 T 裇已納入內搭候選池，供外搭外套或開胸裇衫使用'
    );
  }
  if (temp >= 18 && temp <= 26) {
    relaxedPoolHints.push(
      '18–26°C 過渡放寬：已同時保留長褲與短褲／及膝褲候選，可彈性配搭 City Boy「上長下短」造型'
    );
  }
  const relaxedPoolBlock = relaxedPoolHints.length
    ? `🌡️ 候選池氣候放寬說明：${relaxedPoolHints.join('；')}。`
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

  const smartCasualRuleBlock = buildSmartCasualRuleBlock(isSmartCasual);

  return [
    includeConstitution ? MENSWEAR_STYLING_CONSTITUTION : '',
    includeConstitution ? '---' : '',
    '請嚴格遵守上述「專業男裝穿搭憲法」六大規則，根據以下個人電子衣櫃與即時情境，以繁體中文（香港書面語）提供具體、實用且立即可執行的穿搭建議：',
    '',
    `📍 當前地點與天氣：${cityLabel}｜氣溫 ${tempLabel}｜濕度 ${humidityLabel}｜${condLabel}${
      seasonMode === 'summer'
        ? '｜目前衣櫃：☀️ 夏天衣櫃（夏日規矩生效中）'
        : seasonMode === 'autumn_winter'
        ? '｜目前衣櫃：❄️ 秋冬衣櫃'
        : ''
    }${isAcIndoorMode ? '｜❄️ 冷氣房／室內多：開啟' : ''}｜風格設定：${
      isSmartCasual ? '👔 Smart Casual（已開啟）' : '🧢 日常出街（Smart Casual 關閉）'
    }`,
    `🎯 穿搭情境需求：${
      scenarioText?.trim() ||
      (isSmartCasual
        ? '未指定場合（目前為 Smart Casual，請打造俐落斯文都會層次）'
        : '未指定場合（目前為日常出街，請自由探索 City Boy 休閒、運動混搭、復古街頭及 High-Low 混搭）')
    }`,
    smartCasualRuleBlock,
    summerRuleBlock,
    relaxedPoolBlock,
    pinnedBlock,
    recentAvoidBlock,
    isSmartCasual
      ? '⚖️ 多元選衫原則：目前為 Smart Casual 模式，請在西裝外套、大衣、裇衫、針織衫、垂墜西褲、皮鞋／靴款與領呔之間靈活組合，呈現自然斯文而不呆板的 29CM 韓系質感。'
      : '⚖️ 多元選衫原則：請平均探索衣櫃內各種日常單品（運動／機能外套、皮褸、開胸裇衫、西裝外套 High-Low 街頭混搭、不同上衣／褲款及無外套單穿層次），切勿搭出返工正裝感，並嚴禁使用領呔。',
    `🖼️ 目前畫布已選單品：${currentCanvasNames.length ? currentCanvasNames.join(' ＋ ') : '（畫布目前空白）'}`,
    userQuestion?.trim() ? `💬 我的提問：${userQuestion.trim()}` : '',
    '',
    '🧥 我的電子衣櫃單品清單：',
    ...byCat,
    '',
    '請從以上衣櫃單品中挑選配搭，並回覆：',
    pinnedItems.length > 0
      ? '1. 保留所有「用戶指定必穿單品」並補齊其餘空缺部位的完整穿搭組合（明確列出單品名稱）與色彩／風格理由'
      : '1. 推薦完整穿搭組合（請明確列出單品名稱，嚴格遵守物理三層結構與禁區）與色彩／風格理由',
    '2. 具體『實穿動作細節』（如外搭休閒長袖／短袖裇衫全開不扣或自然放衫尾不攝衫、內搭素色／打底 T 裇微露領口、外套拉鍊拉至胸口露出內膽上衣、袖口反摺兩摺等）',
    '3. 175cm 廓形比例要點與配飾註明（必選 1 款耳機／數碼裝備並簡述原因；未選眼鏡／太陽眼鏡時註明以隱形眼鏡配搭；帽款／袋款／領呔／首飾寧缺勿濫）',
  ]
    .filter((line) => line !== '' && line !== null && line !== undefined)
    .join('\n');
}

export function generateLocalStylistChatReply({
  items = [],
  weather = {},
  scenarioText = '',
  canvasItems = [],
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
  userMessage = '',
} = {}) {
  const combinedScenario = [scenarioText?.trim(), userMessage?.trim()]
    .filter(Boolean)
    .join('｜');

  const rec = generateLocalOutfitRecommendation({
    items,
    weather,
    scenarioText: combinedScenario,
    canvasMode: 'proportion',
    pinnedItemIds,
    recentHistory,
    seasonMode,
    isAcIndoorMode,
    isSmartCasual,
  });

  const currentNames = (canvasItems || [])
    .map((ci) => items.find((it) => it.id === ci.itemId)?.name)
    .filter(Boolean);

  const itemLines = rec.selectedItems
    .map((it) => `• 【${it.category}${it.sub_category ? `・${it.sub_category}` : ''}】${it.name}`)
    .join('\n');

  return [
    `已切換至 E-WARDROBE 本地智能造型顧問（${weather?.cityName || '屯門'} ${weather?.temp ?? 18}°C・濕度 ${
      weather?.humidity ?? 70
    }%${isSmartCasual ? '｜Smart Casual' : '｜日常出街'}）：`,
    currentNames.length > 0 ? `🖼️ 現時畫布參考：${currentNames.join(' ＋ ')}` : '',
    '',
    '1️⃣ 建議完整搭配組合：',
    itemLines,
    '',
    `2️⃣ 搭配理由與比例：${rec.reason}`,
    `3️⃣ 實穿細節與配飾：${rec.tip}`,
    '',
    '💡 你亦可以直接點擊畫布上方或右側「✨ 一鍵為我搭配」將最新搭配放上畫布！',
  ]
    .filter((line) => line !== '')
    .join('\n');
}

function normalizeOpenAiBaseUrl(baseUrl) {
  const raw = (baseUrl || DEFAULT_OPENAI_BASE_URL).trim();
  const clean = raw.replace(/\/+$/, '');
  return clean || DEFAULT_OPENAI_BASE_URL;
}

export async function callOpenAiStylistChat({
  apiKey,
  baseUrl = DEFAULT_OPENAI_BASE_URL,
  model = DEFAULT_OPENAI_MODEL,
  items,
  weather,
  scenarioText,
  canvasItems,
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
  userMessage,
  chatHistory = [],
}) {
  if (!apiKey?.trim()) {
    throw new Error('尚未設定 OpenAI API Key。');
  }

  const endpoint = `${normalizeOpenAiBaseUrl(baseUrl)}/chat/completions`;
  const activeModel = model?.trim() || DEFAULT_OPENAI_MODEL;

  const contextPrompt = buildStylingPrompt({
    items,
    weather,
    scenarioText,
    canvasItems,
    pinnedItemIds,
    recentHistory,
    seasonMode,
    isAcIndoorMode,
    isSmartCasual,
    userQuestion: userMessage,
    includeConstitution: false,
  });

  const recentHistoryMsgs = (chatHistory || []).slice(-6).map((msg) => ({
    role: msg.role === 'assistant' ? 'assistant' : 'user',
    content: msg.content,
  }));

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: activeModel,
      temperature: 0.85,
      max_tokens: 1200,
      messages: [
        { role: 'system', content: MENSWEAR_STYLING_CONSTITUTION },
        ...recentHistoryMsgs,
        { role: 'user', content: contextPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const msg = errData?.error?.message || `OpenAI API 錯誤`;
    throw new Error(`OpenAI HTTP ${res.status}: ${msg}`);
  }

  const json = await res.json();
  const reply = json?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('AI 未返回有效內容，請稍後再試。');
  }

  return reply;
}

export async function callGeminiStylistChat({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  thinkingLevel = 'default',
  items,
  weather,
  scenarioText,
  canvasItems,
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
  userMessage,
  chatHistory = [],
}) {
  if (!String(apiKey || '').trim()) {
    throw new Error('尚未設定 Gemini API Key。');
  }

  const contextPrompt = buildStylingPrompt({
    items,
    weather,
    scenarioText,
    canvasItems,
    pinnedItemIds,
    recentHistory,
    seasonMode,
    isAcIndoorMode,
    isSmartCasual,
    userQuestion: userMessage,
    includeConstitution: false,
  });

  const recentHistoryMsgs = chatHistory.slice(-6).map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const { json } = await fetchGeminiGenerateContent({
    apiKey,
    model,
    thinkingLevel,
    task: 'chat',
    body: {
      system_instruction: {
        parts: [{ text: MENSWEAR_STYLING_CONSTITUTION }],
      },
      contents: [
        ...recentHistoryMsgs,
        {
          role: 'user',
          parts: [{ text: contextPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 1536,
      },
    },
    allowDowngrade: true,
  });

  const reply = json?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text)
    .filter(Boolean)
    .join('\n');

  if (!reply) {
    throw new Error('Gemini 未返回有效內容，請稍後再試。');
  }

  return reply;
}

function extractJsonFromLlmText(rawText = '') {
  const cleaned = String(rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('AI 回傳格式並非有效 JSON');
  }
}

function prepareAutoOutfitPromptContext({
  items,
  weather,
  scenarioText,
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
}) {
  const temp = weather?.temp ?? 18;
  const scenarioLower = (scenarioText || '').toLowerCase();
  const isFormalScenario = isSmartCasual || FORMAL_SCENARIO_PATTERN.test(scenarioLower);
  const isSummerContext = seasonMode === 'summer' || temp >= 27;

  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCats = new Set(pinnedItems.map((i) => i.category));
  const missingCats = ITEM_CATEGORIES.filter((c) => !coveredCats.has(c));

  const seasonAllowedItems = filterItemsByStrictSeasonMode(items, seasonMode, pinnedItemIds);

  const scopedItems = getStylistCandidatePool({
    items,
    temp,
    seasonMode,
    pinnedItemIds,
    isSmartCasual,
  });
  const effectivePool =
    scopedItems.length >= 2
      ? scopedItems
      : seasonAllowedItems.filter(
          (i) => isSmartCasual || pinnedItemIds.includes(i.id) || !isTieItem(i)
        );

  const activeTheme = pickRotatingStyleTheme({ scenarioText, recentHistory, isSmartCasual });

  const lastThree = (recentHistory || []).slice(0, MAX_RECENT_RECOMMENDATIONS);
  const recentOuterKeys = lastThree.map((h) => h?.outerKey).filter(Boolean);
  const recentOuterIdSet = new Set(lastThree.map((h) => h?.outerId).filter(Boolean));
  const recentMainIdSet = new Set(
    lastThree.flatMap((h) => h?.mainItemIds || []).filter((id) => !pinnedItemIds.includes(id))
  );

  const allOuters = effectivePool.filter(
    (i) => i.category === '外套' && !pinnedItemIds.includes(i.id)
  );
  const freshOuters = allOuters.filter((i) => !recentOuterIdSet.has(i.id));
  const noOuterWasRecent = recentOuterKeys.includes(NO_OUTER_SLOT_ID);
  const allowSoloThisRound =
    !coveredCats.has('外套') &&
    !isFormalScenario &&
    temp >= 15 &&
    !/外套|皮褸|西裝|大衣|羽絨|冷|寒|冬/.test(scenarioLower);
  const preferSoloThisRound =
    (isSummerContext && !isAcIndoorMode && !coveredCats.has('外套')) ||
    (allowSoloThisRound &&
      !noOuterWasRecent &&
      (freshOuters.length === 0 || Math.random() < 1 / (freshOuters.length + 1)));

  const shuffledItems = shuffleArray(effectivePool);
  const inventoryText = shuffledItems
    .map((i) => {
      const flags = [];
      if (pinnedItemIds.includes(i.id)) flags.push('📌用戶指定必穿');
      else if (recentMainIdSet.has(i.id)) flags.push('近期已推薦-請避開');
      if (isRelaxedBaseTeeCandidate(i, temp)) flags.push('14-24°C內搭候選');
      if (isRelaxedTransitionalShortsCandidate(i, temp)) flags.push('18-26°C上長下短候選');
      const flagStr = flags.length ? ` [${flags.join(' / ')}]` : '';
      return `ID:${i.id}${flagStr} | ${i.brand?.trim() ? `品牌:${i.brand.trim()} | ` : ''}名稱:${i.name} | 主分類:${i.category} | 細分類:${i.sub_category || '未指定'} | 季節:${formatItemSeasonLabels(i).join('/')} | 顏色:${i.color} | 適溫:${i.tempRange} | 版型:${i.fit} | 標籤:${(i.tags || []).join(',')}`;
    })
    .join('\n');

  const summerInstruction = isSummerContext
    ? isAcIndoorMode
      ? '\n☀️❄️ 夏日規矩＋冷氣房／室內多（已開啟）：室外炎熱（☀️ 夏天衣櫃或 ≥ 27°C），請以清爽透氣內搭（短袖 T 裇）為主，並「額外配搭 1 件薄休閒長袖裇衫（作外搭或披肩）」應對室內強冷氣，嚴禁挑選皮褸、西裝、厚重冬裝或冷帽（Beanie）等秋冬配飾。\n'
      : '\n☀️ 夏日規矩（☀️ 夏天衣櫃或 ≥ 27°C）：採「單穿主導」，嚴禁放入任何外套（除非用戶已鎖定必穿）及冷帽（Beanie）／頸巾等秋冬配飾，以短袖上衣配短褲／及膝褲或透氣寬鬆長褲為主。\n'
    : '';

  const relaxedPoolHints = [];
  if (temp >= 14 && temp <= 24) {
    relaxedPoolHints.push(
      '14–24°C 內搭放寬：適溫 23–33°C 的素色／造型短袖 T 裇已留在候選池中，可直接作為外套或開胸休閒裇衫的內搭（Base）'
    );
  }
  if (temp >= 18 && temp <= 26) {
    relaxedPoolHints.push(
      '18–26°C 過渡放寬：長褲與短褲／及膝褲皆保留於候選池中，請彈性運用長褲或經典 City Boy「上長下短」（寬鬆休閒長袖裇衫／運動外套＋及膝短褲）'
    );
  }
  const relaxedPoolInstruction = relaxedPoolHints.length
    ? `\n🌡️ 候選池氣溫放寬：${relaxedPoolHints.join('；')}。\n`
    : '';

  const pinnedInstruction =
    pinnedItems.length > 0
      ? `\n📌 用戶指定必穿單品（固定不可更換、不可移除）：\n${pinnedItems
          .map(
            (p) =>
              `- ID:${p.id} | ${p.brand?.trim() ? `[${p.brand.trim()}] ` : ''}${p.name}（主分類:${p.category}${
                p.sub_category ? ` / 細分類:${p.sub_category}` : ''
              } / 顏色:${p.color} / 版型:${p.fit}）`
          )
          .join('\n')}\n規則：回傳的 itemIds「必須完整包含」上述所有必穿單品 ID，並依據它們的顏色、版型風格、細分類物理層級禁區與當日氣溫，只補齊其餘尚未涵蓋的部位（${missingCats.join('、') || '可微調內外層次'}），絕不可替換已鎖定部位。\n`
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
            ? '- 本次請優先嘗試「無外套／單穿層次」或「開胸休閒裇衫＋素色／打底 T 裇」造型。\n'
            : freshOuters.length > 0 && !coveredCats.has('外套')
            ? `- 若需搭配外套，優先從近期未穿過的外套挑選：${freshOuters.map((o) => `${o.id}(${o.name})`).join('、')}。\n`
            : ''
        }`
      : preferSoloThisRound
      ? '\n🔁 本次請優先採用「無外套／單穿層次」或「開胸休閒裇衫＋素色／打底 T 裇」造型。\n'
      : '';

  const themeInstruction = activeTheme
    ? `\n🎨 本次指定風格主題：【${activeTheme.label}】— ${activeTheme.promptGuide}\n`
    : '';

  const smartCasualInstruction = `\n${buildSmartCasualRuleBlock(isSmartCasual)}\n`;

  const prompt = `請嚴格遵守系統提示中的「專業男裝穿搭憲法」六大規則，根據當前天氣（${weather?.cityName || '屯門'} ${temp}°C，濕度 ${weather?.humidity ?? 70}%${isAcIndoorMode ? '，冷氣房模式開啟' : ''}）及情境（「${scenarioText?.trim() || '未指定場合，依本次風格模式與主題自由發揮'}」），從下方衣櫃挑出一套完整且立即可執行的穿搭（全程使用繁體中文香港書面語）。
${smartCasualInstruction}${summerInstruction}${relaxedPoolInstruction}${themeInstruction}${pinnedInstruction}${antiRepeatInstruction}
⚖️ 部位數量與細分類層級規範（配飾三層級）：
- 耳機／數碼裝備（必選 1 款，不可留空）：每次生成必須選取 1 款耳機（夏季炎熱、韓系極簡、日系復古或清爽造型優先選「Apple 有線耳機／EarPods」；秋冬層次、街頭感、City Boy 或較有份量感外套造型優先選「AirPods Max」），並於 reason 或 tip 簡述選用原因。
- 眼鏡／太陽眼鏡（近視邏輯，獨立於首飾）：選入眼鏡單品代表建議佩戴該鏡框；若未選入任何眼鏡單品，代表「佩戴隱形眼鏡」（適合運動感、清爽造型或無需鏡框時），請於 reason 或 tip 自然註明以隱形眼鏡配搭，切勿寫成漏空配飾。
- 袋款、帽款、領呔／頸巾與首飾（寧缺勿濫）：袋款最多 1 個；${
    isSmartCasual
      ? 'Smart Casual 可按需要配搭 1 件領呔（搭配裇衫時），沒有相符單品請直接留空，切勿硬塞。'
      : '日常出街可按季節與風格選配 1 頂相符帽款（夏季／≥18°C 單穿嚴禁冷帽），沒有相符單品請直接留空，並【嚴禁選用領呔】。'
  }
- 物理層級與內膽強制規則：
  1. 嚴禁真空着外套：只要選用任何外套（短外套／皮褸、運動／機能外套、連帽／拉鍊衛衣外套、開胸針織外套、西裝外套、大衣／風衣等），必須同時選入 1 件「內搭上衣（Base Layer，優先選 素色／打底 T 裇）」在 itemIds 內。
  2. 休閒扣鈕裇衫（休閒長袖裇衫／休閒短袖裇衫）必須當作外搭層，同時在 itemIds 內配入 1 件「素色／打底 T 裇」作內膽（可同時包含 2 件上衣 ID），且一律預設自然放衫尾（Untucked）或打開當薄外套著，嚴禁在 reason 或 tip 建議攝衫／枕着／塞入褲頭。
  3. 嚴格按細分類判斷，所有外套類及「衛衣／連帽衛衣」絕不可穿在「裇衫」裡面。
- 多樣化：${
    isSmartCasual
      ? 'Smart Casual 模式可運用西裝外套配裇衫、領呔、西褲／風琴褲配皮鞋／靴款等斯文層次，呈現 29CM 韓系都會質感。'
      : '日常模式請平均探索各種街頭與休閒單品；若選用西裝外套或西褲／風琴褲，必須嚴格遵守上方「High-Low 街頭混搭法則」徹底去返工感！'
  }

衣櫃清單：
${inventoryText}

請嚴格只回傳 JSON（不要包含 markdown code fence），格式如下：
{
  "itemIds": ["item-xx", "..."],
  "reason": "一句繁體中文（香港書面語）搭配理由，點出風格混搭、三色配色與175cm比例（65字內）",
  "tip": "具體實穿動作細節（如休閒裇衫全開不扣或自然放衫尾不攝衫、內搭素色 T 裇露出領口、外套拉鍊拉至胸口微露內膽上衣、袖口反摺兩摺等；80字內）"
}`;

  return {
    temp,
    isFormalScenario,
    isSummerContext,
    pinnedItems,
    coveredCats,
    effectivePool,
    activeTheme,
    recentOuterIdSet,
    freshOuters,
    noOuterWasRecent,
    allowSoloThisRound,
    preferSoloThisRound,
    prompt,
  };
}

function finalizeLlmOutfitResult({
  parsed,
  items,
  effectivePool,
  pinnedItems,
  pinnedItemIds,
  coveredCats,
  temp,
  isSummerContext,
  isAcIndoorMode,
  isFormalScenario,
  isSmartCasual,
  seasonMode = 'all',
  recentOuterIdSet,
  preferSoloThisRound,
  freshOuters,
  allowSoloThisRound,
  noOuterWasRecent,
  activeTheme,
  canvasMode,
  source,
  activeModel,
}) {
  const seasonAllowedItems = filterItemsByStrictSeasonMode(items, seasonMode, pinnedItemIds);
  const allowedSeasonIdSet = new Set(seasonAllowedItems.map((i) => i.id));
  const rawAiItems = (parsed.itemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);

  // Strict Season Box Whitelist Guard: discard any unpinned LLM pick outside current seasonMode & track rejected categories for replacement
  const rejectedCats = new Set();
  const aiChosenItems = rawAiItems.filter((item) => {
    if (allowedSeasonIdSet.has(item.id) || pinnedItemIds.includes(item.id)) {
      return true;
    }
    rejectedCats.add(item.category);
    return false;
  });

  // Strictly guarantee ALL pinned items stay intact and only missing categories (or complementary Base<->Open Shirt layers) are filled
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
    if (pinnedItems.length > 0 && coveredCats.has(g.category)) {
      const canComplementTopLayer =
        g.category === '上衣' &&
        finalItems.filter((x) => x.category === '上衣').length < 2 &&
        ((pinnedItems.some((p) => isBaseLayerTopItem(p)) && isCasualButtonShirtItem(g)) ||
          (pinnedItems.some((p) => isCasualButtonShirtItem(p)) && isBaseLayerTopItem(g)));
      if (!canComplementTopLayer) continue;
    }
    finalItems.push(g);
    usedIds.add(g.id);
  }

  // Replace any rejected out-of-season category slots with valid same-category items from current season pool
  for (const rejCat of rejectedCats) {
    if (finalItems.some((i) => i.category === rejCat)) continue;
    const sameSeasonReplacement = effectivePool.find(
      (i) => i.category === rejCat && !usedIds.has(i.id) && allowedSeasonIdSet.has(i.id)
    );
    if (sameSeasonReplacement) {
      finalItems.push(sameSeasonReplacement);
      usedIds.add(sameSeasonReplacement.id);
    }
  }

  // HK Summer hard guard: when Summer mode / >=27°C and AC mode OFF, remove unrequested outerwear
  if (isSummerContext && !isAcIndoorMode && !coveredCats.has('外套') && !isFormalScenario) {
    for (let i = finalItems.length - 1; i >= 0; i--) {
      if (finalItems[i].category === '外套' && !pinnedItemIds.includes(finalItems[i].id)) {
        finalItems.splice(i, 1);
      }
    }
  } else if (!coveredCats.has('外套') && !isFormalScenario) {
    const outerIdx = finalItems.findIndex((i) => i.category === '外套');
    if (outerIdx !== -1) {
      const pickedOuter = finalItems[outerIdx];
      const repeatedOuter = recentOuterIdSet.has(pickedOuter.id);

      if (repeatedOuter) {
        if (preferSoloThisRound && finalItems.some((i) => i.category === '上衣')) {
          finalItems.splice(outerIdx, 1);
        } else if (freshOuters.length > 0) {
          finalItems[outerIdx] = freshOuters[Math.floor(Math.random() * freshOuters.length)];
        } else if (allowSoloThisRound && !noOuterWasRecent) {
          finalItems.splice(outerIdx, 1);
        }
      }
    }
  }

  // Daily Casual Mode (Smart Casual OFF) High-Low Post-Validation Guard
  if (!isSmartCasual) {
    for (let i = finalItems.length - 1; i >= 0; i--) {
      if (isTieItem(finalItems[i]) && !pinnedItemIds.includes(finalItems[i].id)) {
        finalItems.splice(i, 1);
      }
    }

    const activeBlazer = finalItems.find((i) => isSuitJacketItem(i));
    if (activeBlazer) {
      const shirtIdx = finalItems.findIndex(
        (i) => i.category === '上衣' && isButtonShirtItem(i) && !pinnedItemIds.includes(i.id)
      );
      if (shirtIdx !== -1) {
        const casualTops = effectivePool.filter(
          (i) => !usedIds.has(i.id) && isCasualTopForBlazer(i)
        );
        if (casualTops.length > 0) {
          const picked = casualTops[Math.floor(Math.random() * casualTops.length)];
          finalItems[shirtIdx] = picked;
          usedIds.add(picked.id);
        }
      }

      const tailoredBottomIdx = finalItems.findIndex(
        (i) => i.category === '下身' && isTailoredTrouserItem(i) && !pinnedItemIds.includes(i.id)
      );
      if (tailoredBottomIdx !== -1) {
        const casualBottoms = effectivePool.filter(
          (i) => !usedIds.has(i.id) && isCasualBottomItem(i)
        );
        if (casualBottoms.length > 0) {
          const picked = casualBottoms[Math.floor(Math.random() * casualBottoms.length)];
          finalItems[tailoredBottomIdx] = picked;
          usedIds.add(picked.id);
        }
      }
    }

    const activeTrouser = finalItems.find((i) => isTailoredTrouserItem(i));
    if (activeBlazer || activeTrouser) {
      const leatherShoeIdx = finalItems.findIndex(
        (i) => i.category === '鞋履' && isLeatherShoeItem(i) && !pinnedItemIds.includes(i.id)
      );
      if (leatherShoeIdx !== -1) {
        const sneakers = effectivePool.filter((i) => !usedIds.has(i.id) && isSneakerItem(i));
        if (sneakers.length > 0) {
          const picked = sneakers[Math.floor(Math.random() * sneakers.length)];
          finalItems[leatherShoeIdx] = picked;
          usedIds.add(picked.id);
        }
      }
    }
  }

  // Physical Layering Safety Guard (Rule 1.2 & 1.3)
  const finalOuter = finalItems.find((i) => i.category === '外套');
  if (finalOuter && isTrackJacketItem(finalOuter)) {
    const collidingTopIdx = finalItems.findIndex(
      (i) =>
        i.category === '上衣' &&
        !pinnedItemIds.includes(i.id) &&
        hasInvalidLayerCollision(finalOuter, i, temp, { isSmartCasual })
    );
    if (collidingTopIdx !== -1) {
      const fallbackInner = pickBestInnerBaseLayer({
        candidatePool: effectivePool,
        allItems: seasonAllowedItems,
        excludeIds: usedIds,
        outerItem: finalOuter,
        temp,
        isSmartCasual,
        requireBasicTee: true,
        seasonMode,
        pinnedItemIds,
      });
      if (fallbackInner) {
        finalItems[collidingTopIdx] = fallbackInner;
        usedIds.add(fallbackInner.id);
      } else {
        finalItems.splice(collidingTopIdx, 1);
      }
    }
  }

  // Never allow Hoodie/Sweatshirt paired with an open button-down shirt
  const shirtInFinal = finalItems.find((i) => isButtonShirtItem(i));
  if (shirtInFinal) {
    for (let i = finalItems.length - 1; i >= 0; i--) {
      const item = finalItems[i];
      if (
        item.id !== shirtInFinal.id &&
        !pinnedItemIds.includes(item.id) &&
        isHoodieItem(item)
      ) {
        finalItems.splice(i, 1);
      }
    }
  }

  // Mandatory No-Bare-Outerwear & Casual-Shirt-Inner-Tee Guard (strictly within active seasonMode)
  const enforcedUpper = enforceUpperLayeringRules({
    selectedItems: finalItems,
    candidatePool: effectivePool,
    allItems: seasonAllowedItems,
    temp,
    isSmartCasual,
    seasonMode,
    pinnedItemIds,
  });
  finalItems.splice(0, finalItems.length, ...enforcedUpper.items);

  // Enforce Bag limit (max 1 unpinned `袋款`), distinct Accessory sub-categories (`眼鏡／太陽眼鏡` separate from `首飾／其他配飾`), and Winter Accessory Guard
  const finalHasOuter = finalItems.some((i) => i.category === '外套');
  let bagCount = 0;
  const seenAccSubs = new Set();
  for (let i = 0; i < finalItems.length; ) {
    const item = finalItems[i];
    const isPinned = pinnedItemIds.includes(item.id);
    if (item.category === '袋款') {
      if (bagCount >= 1 && !isPinned) {
        finalItems.splice(i, 1);
        continue;
      }
      bagCount++;
    } else if (item.category === '配飾' || item.category === '配件') {
      if (
        !isPinned &&
        isAutumnWinterAccessoryItem(item) &&
        item.wardrobeBin !== 'summer' &&
        (isSummerContext || (temp >= 18 && !finalHasOuter))
      ) {
        finalItems.splice(i, 1);
        continue;
      }
      const subKey =
        item.sub_category ||
        (isHatItem(item)
          ? '帽款'
          : isAudioGearItem(item)
          ? '耳機／數碼裝備'
          : isTieOrScarfItem(item)
          ? '領呔／頸巾'
          : isEyewearItem(item)
          ? '眼鏡／太陽眼鏡'
          : '首飾／其他配飾');
      if (seenAccSubs.has(subKey) && !isPinned) {
        finalItems.splice(i, 1);
        continue;
      }
      seenAccSubs.add(subKey);
    }
    i++;
  }

  // Mandatory Audio Gear Guarantee (every outfit MUST include 1 audio item)
  let injectedAudioNote = '';
  if (!finalItems.some((i) => isAudioGearItem(i))) {
    const audioPool = effectivePool.filter((i) => isAudioGearItem(i));
    const { item: audioPick, reasonText } = pickMandatoryAudioItem({
      audioPool,
      allItems: seasonAllowedItems,
      temp,
      isSummerContext,
      isSmartCasual,
      activeTheme,
      hasOuter: finalHasOuter,
    });
    if (audioPick) {
      finalItems.push(audioPick);
      injectedAudioNote = reasonText;
    }
  }

  // Final Strict Season Box Whitelist Sweep: guarantee zero unpinned out-of-season items remain
  if (seasonMode && seasonMode !== 'all') {
    for (let i = finalItems.length - 1; i >= 0; i--) {
      if (!pinnedItemIds.includes(finalItems[i].id) && !allowedSeasonIdSet.has(finalItems[i].id)) {
        finalItems.splice(i, 1);
      }
    }
  }

  if (finalItems.length < 2) {
    throw new Error('AI returned insufficient valid item IDs');
  }

  const isSoloLayer = !finalItems.some((i) => i.category === '外套');
  const hasCasualShirtInFinal = finalItems.some((i) => isCasualButtonShirtItem(i));
  const hasFormalShirtInFinal = finalItems.some((i) => isFormalBusinessShirtItem(i));
  const reasonPrefix = activeTheme ? `【${activeTheme.label}】` : '';
  const engineLabel = source === 'openai' ? 'OpenAI 造型師' : 'Gemini AI';
  const rawReason = parsed.reason || `已由 ${engineLabel} 圍繞當前溫濕度與風格主題完成精選搭配。`;
  const formattedReason = sanitizeNoTuckText(
    reasonPrefix && !rawReason.includes(activeTheme.label)
      ? `${reasonPrefix}${rawReason}`
      : rawReason,
    { hasCasualShirt: hasCasualShirtInFinal, hasFormalShirt: hasFormalShirtInFinal }
  );

  let finalTip = sanitizeNoTuckText(
    parsed.tip || '穿法貼士：外搭與裇衫自然放衫尾不攝衫，微露內搭基礎 T 裇領口，凸顯 175cm 俐落比例。',
    { hasCasualShirt: hasCasualShirtInFinal, hasFormalShirt: hasFormalShirtInFinal }
  );
  if (injectedAudioNote && !formattedReason.includes('耳機') && !finalTip.includes('耳機')) {
    finalTip = `${finalTip} ${injectedAudioNote}。`;
  }
  const hasEyewearInFinal = finalItems.some((i) => isEyewearItem(i));
  if (
    !hasEyewearInFinal &&
    !formattedReason.includes('隱形眼鏡') &&
    !finalTip.includes('隱形眼鏡')
  ) {
    finalTip = `${finalTip} 👁️ 未配鏡框，預設佩戴隱形眼鏡保持清爽俐落。`;
  }

  return {
    selectedItems: finalItems,
    canvasItems: layoutOutfitItemsOnCanvas(finalItems, canvasMode),
    reason: formattedReason,
    tip: finalTip,
    themeId: activeTheme?.id || null,
    themeLabel: activeTheme?.label || null,
    isSoloLayer,
    isSummerMode: isSummerContext,
    isAcIndoorMode: isSummerContext && isAcIndoorMode,
    isSmartCasual,
    source,
    modelName: activeModel,
  };
}

export async function callOpenAiAutoOutfit({
  apiKey,
  baseUrl = DEFAULT_OPENAI_BASE_URL,
  model = DEFAULT_OPENAI_MODEL,
  items,
  weather,
  scenarioText,
  canvasMode = 'flatlay',
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
}) {
  if (!apiKey?.trim()) {
    throw new Error('No OpenAI API key');
  }

  const activeModel = model?.trim() || DEFAULT_OPENAI_MODEL;
  const endpoint = `${normalizeOpenAiBaseUrl(baseUrl)}/chat/completions`;
  const ctx = prepareAutoOutfitPromptContext({
    items,
    weather,
    scenarioText,
    pinnedItemIds,
    recentHistory,
    seasonMode,
    isAcIndoorMode,
    isSmartCasual,
  });

  const payload = {
    model: activeModel,
    temperature: 0.85,
    messages: [
      { role: 'system', content: MENSWEAR_STYLING_CONSTITUTION },
      { role: 'user', content: ctx.prompt },
    ],
  };

  if (/openai\.com|openrouter\.ai|deepseek\.com/i.test(endpoint)) {
    payload.response_format = { type: 'json_object' };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const msg = errData?.error?.message || `OpenAI API 錯誤`;
    throw new Error(`OpenAI HTTP ${res.status}: ${msg}`);
  }

  const json = await res.json();
  const rawText = json?.choices?.[0]?.message?.content || '';
  const parsed = extractJsonFromLlmText(rawText);

  return finalizeLlmOutfitResult({
    parsed,
    items,
    effectivePool: ctx.effectivePool,
    pinnedItems: ctx.pinnedItems,
    pinnedItemIds,
    coveredCats: ctx.coveredCats,
    temp: ctx.temp,
    isSummerContext: ctx.isSummerContext,
    isAcIndoorMode,
    isFormalScenario: ctx.isFormalScenario,
    isSmartCasual,
    seasonMode,
    recentOuterIdSet: ctx.recentOuterIdSet,
    preferSoloThisRound: ctx.preferSoloThisRound,
    freshOuters: ctx.freshOuters,
    allowSoloThisRound: ctx.allowSoloThisRound,
    noOuterWasRecent: ctx.noOuterWasRecent,
    activeTheme: ctx.activeTheme,
    canvasMode,
    source: 'openai',
    activeModel,
  });
}

// ============================================================================
// Pre-Filter Funnel + Compact Short-Alias Payload + Hard Validation + Cache
// ============================================================================

const FUNNEL_SLOT_CAPS = {
  outer: 6,
  top: 9,
  bottom: 6,
  shoes: 4,
  bag: 3,
  acc: 3,
};

const SLOT_BY_CATEGORY = {
  外套: 'outer',
  上衣: 'top',
  下身: 'bottom',
  鞋履: 'shoes',
  袋款: 'bag',
  配飾: 'acc',
  配件: 'acc',
};

function getItemSlotKey(item) {
  return SLOT_BY_CATEGORY[item?.category] || 'top';
}

function isItemUnavailable(item) {
  if (!item) return true;
  if (item.isLaundry || item.laundry || item.archived) return true;
  const status = String(item.status || '').toLowerCase();
  if (status === 'laundry' || status === 'archived' || status === 'washing') return true;
  if (item.wardrobeBin === 'archived') return true;
  return false;
}

function isItemSmartCasualCompatible(item) {
  if (!item) return false;
  const blob = getItemTextBlob(item);
  // Exclude overtly sporty/lounge pieces when Smart Casual is ON
  if (/連帽衛衣|hoodie|運動棉褲|棉褲|拖鞋|涼鞋|沙灘|gym/i.test(blob)) {
    return false;
  }
  return true;
}

function getLastWornTimestamp(item, recentHistoryIdsSet) {
  if (item?.lastWornAt) {
    const ts = new Date(item.lastWornAt).getTime();
    if (!Number.isNaN(ts)) return ts;
  }
  // Never worn items sort ahead of recently recommended items
  if (recentHistoryIdsSet.has(item?.id)) return Date.now() - 1000;
  return 0;
}

/**
 * Pure-code 0-Token Pre-Filter Funnel:
 * 1. Bypasses filter for all pinnedItemIds
 * 2. Hard-excludes laundry/archived, non-Smart-Casual items (when enabled),
 *    and tempRange outside target ±4°C buffer (or travel tripTempRange union ±4°C)
 * 3. Sorts each slot: pinned first -> least recently worn first
 * 4. Caps per slot: outer 6, top 9, bottom 6, shoes 4, bag 3, acc 3 (~25-32 total)
 * 5. Builds dynamic `01, 02, ...` short alias map + pipe-delimited compact list
 *    (strictly NO UUID, image URL, cutout URL, buyer photos, productUrl, or notes)
 */
export function buildCompactOutfitFunnel({
  items = [],
  temp = 18,
  tripTempRange = null,
  seasonMode = 'all',
  pinnedItemIds = [],
  recentHistory = [],
  isSmartCasual = false,
} = {}) {
  const pinnedSet = new Set(pinnedItemIds || []);
  const lastThree = (recentHistory || []).slice(0, MAX_RECENT_RECOMMENDATIONS);
  const recentMainIdSet = new Set(
    lastThree.flatMap((h) => h?.mainItemIds || []).filter((id) => !pinnedSet.has(id))
  );

  const minTarget =
    tripTempRange && typeof tripTempRange.min === 'number' ? tripTempRange.min - 4 : temp - 4;
  const maxTarget =
    tripTempRange && typeof tripTempRange.max === 'number' ? tripTempRange.max + 4 : temp + 4;

  const seasonAllowed = filterItemsByStrictSeasonMode(items, seasonMode, pinnedItemIds);
  const allowedSeasonIdSet = new Set(seasonAllowed.map((i) => i.id));

  const buckets = {
    outer: [],
    top: [],
    bottom: [],
    shoes: [],
    bag: [],
    acc: [],
  };

  for (const item of items) {
    if (!item || !item.id) continue;
    const isPinned = pinnedSet.has(item.id);
    const slot = getItemSlotKey(item);

    if (!isPinned) {
      if (isItemUnavailable(item)) continue;
      if (!allowedSeasonIdSet.has(item.id)) continue;
      if (!isSmartCasual && isTieItem(item)) continue;
      if (isSmartCasual && !isItemSmartCasualCompatible(item)) continue;

      // Temperature ±4°C buffer (allow all-year & 14-24°C base-layer tees & 18-26°C shorts)
      const range = parseTempRange(item.tempRange);
      const isBaseException = isRelaxedBaseTeeCandidate(item, temp);
      const isShortsException = isRelaxedTransitionalShortsCandidate(item, temp);
      const tempMatches = range.isAllYear || (range.max >= minTarget && range.min <= maxTarget);
      if (!tempMatches && !isBaseException && !isShortsException) {
        continue;
      }
    }

    buckets[slot].push(item);
  }

  const sortBucket = (arr) =>
    [...arr].sort((a, b) => {
      const aPin = pinnedSet.has(a.id) ? 0 : 1;
      const bPin = pinnedSet.has(b.id) ? 0 : 1;
      if (aPin !== bPin) return aPin - bPin;
      const aWorn = getLastWornTimestamp(a, recentMainIdSet);
      const bWorn = getLastWornTimestamp(b, recentMainIdSet);
      return aWorn - bWorn;
    });

  const selected = [];
  for (const slot of ['outer', 'top', 'bottom', 'shoes', 'bag', 'acc']) {
    const sorted = sortBucket(buckets[slot]);
    const cap = FUNNEL_SLOT_CAPS[slot];
    const pinnedInSlot = sorted.filter((i) => pinnedSet.has(i.id));
    const unpinnedInSlot = sorted.filter((i) => !pinnedSet.has(i.id));
    const keepUnpinnedCount = Math.max(0, cap - pinnedInSlot.length);
    let slotPicked = [...pinnedInSlot, ...unpinnedInSlot.slice(0, keepUnpinnedCount)];

    // Ensure at least 1 audio gear item in acc slot when available
    if (
      slot === 'acc' &&
      !slotPicked.some((i) => isAudioGearItem(i)) &&
      unpinnedInSlot.some((i) => isAudioGearItem(i))
    ) {
      const audioCandidate = unpinnedInSlot.find((i) => isAudioGearItem(i));
      if (slotPicked.length >= cap && slotPicked.length > pinnedInSlot.length) {
        slotPicked[slotPicked.length - 1] = audioCandidate;
      } else {
        slotPicked.push(audioCandidate);
      }
    }
    selected.push(...slotPicked);
  }

  // Build dynamic short alias mapping (01, 02, ...)
  const aliasToUuid = {};
  const uuidToAlias = {};
  const aliasToItem = {};
  const compactLines = selected.map((item, idx) => {
    const alias = String(idx + 1).padStart(2, '0');
    aliasToUuid[alias] = item.id;
    uuidToAlias[item.id] = alias;
    aliasToItem[alias] = item;

    const slot = getItemSlotKey(item);
    const shortName = String(item.name || '').replace(/\|/g, ' ').trim().slice(0, 28);
    const shortColor = String(item.color || '-').replace(/\|/g, ' ').trim().slice(0, 10);
    const shortStyle = (item.tags || []).slice(0, 2).join('/').replace(/\|/g, ' ').slice(0, 16) || (item.sub_category || '-').slice(0, 10);
    const shortTemp = String(item.tempRange || '全年').replace(/\|/g, ' ').trim().slice(0, 10);
    const shortFit = String(item.fit || '-').replace(/\|/g, ' ').trim().slice(0, 10);
    const pinMark = pinnedSet.has(item.id) ? '*' : '';

    return `${alias}${pinMark}|${slot}|${shortName}|${shortColor}|${shortStyle}|${shortTemp}|${shortFit}`;
  });

  return {
    candidates: selected,
    aliasToUuid,
    uuidToAlias,
    aliasToItem,
    inventoryText: compactLines.join('\n'),
    stats: {
      totalInput: items.length,
      totalKept: selected.length,
      bySlot: Object.fromEntries(
        ['outer', 'top', 'bottom', 'shoes', 'bag', 'acc'].map((s) => [
          s,
          selected.filter((i) => getItemSlotKey(i) === s).length,
        ])
      ),
    },
  };
}

function readOutfitCacheStore() {
  try {
    const raw = localStorage.getItem(OUTFIT_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeOutfitCacheStore(store) {
  try {
    const entries = Object.entries(store || {}).sort(
      (a, b) => (b[1]?.cachedAt || 0) - (a[1]?.cachedAt || 0)
    );
    const trimmed = Object.fromEntries(entries.slice(0, OUTFIT_CACHE_MAX_ENTRIES));
    localStorage.setItem(OUTFIT_CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

export function buildOutfitCacheKey({
  userId = 'default',
  date = new Date().toISOString().slice(0, 10),
  location = 'hongkong',
  temp = 18,
  isSmartCasual = false,
  pinnedItemIds = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
} = {}) {
  const tempBucket = Math.round(Number(temp || 18) / 2) * 2;
  const sortedPins = [...(pinnedItemIds || [])].map(String).sort().join(',');
  return [
    userId,
    date,
    location,
    `t${tempBucket}`,
    isSmartCasual ? 'sc1' : 'sc0',
    seasonMode || 'all',
    isAcIndoorMode ? 'ac1' : 'ac0',
    `p[${sortedPins}]`,
  ].join('|');
}

export function getCachedAutoOutfit(cacheKey) {
  if (!cacheKey) return null;
  const store = readOutfitCacheStore();
  const entry = store[cacheKey];
  if (!entry || !entry.result) return null;
  return entry.result;
}

export function setCachedAutoOutfit(cacheKey, result) {
  if (!cacheKey || !result) return;
  const store = readOutfitCacheStore();
  store[cacheKey] = {
    cachedAt: Date.now(),
    result,
  };
  writeOutfitCacheStore(store);
}

function collectAliasesFromCompactJson(parsed = {}) {
  const rawList = [];
  const pushVal = (v) => {
    if (!v) return;
    if (Array.isArray(v)) {
      v.forEach((x) => {
        if (x && String(x).trim()) rawList.push(String(x).replace(/\*$/, '').trim());
      });
    } else if (typeof v === 'string' && v.trim()) {
      rawList.push(v.replace(/\*$/, '').trim());
    }
  };
  if (Array.isArray(parsed.itemIds)) {
    pushVal(parsed.itemIds);
  }
  pushVal(parsed.outer);
  pushVal(parsed.top);
  pushVal(parsed.bottom);
  pushVal(parsed.shoes);
  pushVal(parsed.bag);
  pushVal(parsed.acc);
  return Array.from(new Set(rawList));
}

function validateCompactOutfitAliases({
  parsed,
  aliasToUuid,
  uuidToAlias,
  pinnedItemIds = [],
}) {
  const rawAliases = collectAliasesFromCompactJson(parsed);
  if (rawAliases.length === 0) {
    return {
      ok: false,
      reason: '未回傳任何單品短別名 ID',
      itemIds: [],
      invalidAliases: [],
      missingPinnedAliases: pinnedItemIds.map((id) => uuidToAlias[id] || id),
    };
  }

  const invalidAliases = [];
  const resolvedIds = [];
  for (const token of rawAliases) {
    const clean = String(token).replace(/\*$/, '').trim();
    const padded = /^\d+$/.test(clean) ? clean.padStart(2, '0') : clean;
    if (aliasToUuid[padded]) {
      resolvedIds.push(aliasToUuid[padded]);
    } else if (uuidToAlias[clean]) {
      // Allow real UUID if returned by a compatible model
      resolvedIds.push(clean);
    } else {
      invalidAliases.push(token);
    }
  }

  const resolvedSet = new Set(resolvedIds);
  const missingPinnedAliases = (pinnedItemIds || [])
    .filter((id) => uuidToAlias[id] && !resolvedSet.has(id))
    .map((id) => uuidToAlias[id]);

  if (invalidAliases.length > 0 || missingPinnedAliases.length > 0) {
    const parts = [];
    if (invalidAliases.length > 0) {
      parts.push(`無效 ID: ${invalidAliases.join(', ')}`);
    }
    if (missingPinnedAliases.length > 0) {
      parts.push(`漏選釘選必穿 ID: ${missingPinnedAliases.join(', ')}`);
    }
    return {
      ok: false,
      reason: parts.join('；'),
      itemIds: Array.from(resolvedSet),
      invalidAliases,
      missingPinnedAliases,
    };
  }

  const tipsArr = Array.isArray(parsed.tips)
    ? parsed.tips.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3)
    : [];
  const reason = parsed.reason || (tipsArr[0] || '');
  const tip =
    parsed.tip ||
    (tipsArr.length > 1 ? tipsArr.slice(1).join(' ') : tipsArr[0] || '');

  return {
    ok: true,
    itemIds: Array.from(resolvedSet),
    reason,
    tip,
    tips: tipsArr,
  };
}

function buildCompactAutoOutfitPrompt({
  funnel,
  weather,
  scenarioText,
  pinnedItemIds = [],
  excludeItemIds = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
  activeTheme = null,
}) {
  const temp = weather?.temp ?? 18;
  const pinnedAliases = (pinnedItemIds || [])
    .map((id) => funnel.uuidToAlias[id])
    .filter(Boolean);
  const excludeAliases = (excludeItemIds || [])
    .map((id) => funnel.uuidToAlias[id])
    .filter(Boolean);

  const lines = [
    `天氣：${weather?.cityName || '屯門'} ${temp}°C（濕度 ${weather?.humidity ?? 70}%${
      isAcIndoorMode ? '，冷氣房' : ''
    }）`,
    `模式：${isSmartCasual ? 'Smart Casual（可搭西裝／裇衫／領呔／皮鞋）' : '日常出街 High-Low（去返工感，禁領呔）'}${
      seasonMode === 'summer' ? '｜夏日單穿為主' : ''
    }`,
  ];
  if (activeTheme) lines.push(`風格主題：${activeTheme.label}`);
  if (scenarioText?.trim()) lines.push(`微調備註：${scenarioText.trim().slice(0, 60)}`);
  if (pinnedAliases.length > 0) {
    lines.push(`必穿釘選(*不可漏選)：${pinnedAliases.join(',')}`);
  }
  if (excludeAliases.length > 0) {
    lines.push(`換一套排除(exclude，請避開)：${excludeAliases.join(',')}`);
  }

  lines.push(
    '',
    '候選清單格式：短ID|slot|名稱|顏色|風格|溫區|版型',
    funnel.inventoryText,
    '',
    '規則：',
    '1. 只能輸出上方清單的 2 位短 ID（如 "01"），嚴禁編造 ID。',
    '2. 必選 1 件內搭上衣；有外套或休閒裇衫必須同時配素色／打底 T 裇在 top 陣列內，休閒裇衫禁止建議攝衫。',
    '3. 若清單有耳機，acc 必選 1 款耳機。',
    '4. 不要重複抄寫完整衣物名稱。',
    '',
    '嚴格只回傳 JSON（無 markdown）：',
    '{"outer":"01或null","top":["03"],"bottom":"08","shoes":"12","bag":"15或null","acc":["18"],"tips":["比例或配色貼士(≤30字)","實穿貼士(≤30字)"]}'
  );

  return lines.join('\n');
}

export async function callGeminiAutoOutfit({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  thinkingLevel = 'default',
  items,
  weather,
  scenarioText,
  canvasMode = 'flatlay',
  pinnedItemIds = [],
  recentHistory = [],
  excludeItemIds = [],
  tripTempRange = null,
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
}) {
  if (!String(apiKey || '').trim()) {
    throw new Error('No API key');
  }

  const temp = weather?.temp ?? 18;
  const scenarioLower = (scenarioText || '').toLowerCase();
  const isFormalScenario = isSmartCasual || FORMAL_SCENARIO_PATTERN.test(scenarioLower);
  const isSummerContext = seasonMode === 'summer' || temp >= 27;

  const pinnedItems = (pinnedItemIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean);
  const coveredCats = new Set(pinnedItems.map((i) => i.category));
  const activeTheme = pickRotatingStyleTheme({ scenarioText, recentHistory, isSmartCasual });

  const lastThree = (recentHistory || []).slice(0, MAX_RECENT_RECOMMENDATIONS);
  const recentOuterKeys = lastThree.map((h) => h?.outerKey).filter(Boolean);
  const recentOuterIdSet = new Set(lastThree.map((h) => h?.outerId).filter(Boolean));
  const funnel = buildCompactOutfitFunnel({
    items,
    temp,
    tripTempRange,
    seasonMode,
    pinnedItemIds,
    recentHistory,
    isSmartCasual,
  });

  const allOuters = funnel.candidates.filter(
    (i) => i.category === '外套' && !pinnedItemIds.includes(i.id)
  );
  const freshOuters = allOuters.filter((i) => !recentOuterIdSet.has(i.id));
  const noOuterWasRecent = recentOuterKeys.includes(NO_OUTER_SLOT_ID);
  const allowSoloThisRound =
    !coveredCats.has('外套') &&
    !isFormalScenario &&
    temp >= 15 &&
    !/外套|皮褸|西裝|大衣|羽絨|冷|寒|冬/.test(scenarioLower);
  const preferSoloThisRound =
    (isSummerContext && !isAcIndoorMode && !coveredCats.has('外套')) ||
    (allowSoloThisRound && !noOuterWasRecent && freshOuters.length === 0);

  const basePrompt = buildCompactAutoOutfitPrompt({
    funnel,
    weather,
    scenarioText,
    pinnedItemIds,
    excludeItemIds,
    seasonMode,
    isAcIndoorMode,
    isSmartCasual,
    activeTheme,
  });

  let validationErrorNote = '';
  let lastUsedModel = normalizeGeminiModelId(model);
  let lastUsage = null;
  let validated = null;

  // Hard Validation with 1x auto-retry
  for (let attempt = 0; attempt < 2; attempt++) {
    const attemptPrompt = validationErrorNote
      ? `${basePrompt}\n\n【修正重試】上次輸出驗證失敗：${validationErrorNote}。請修正並嚴格遵守 JSON 格式。`
      : basePrompt;

    const { json, usedModel, usage } = await fetchGeminiGenerateContent({
      apiKey,
      model,
      thinkingLevel,
      task: 'core',
      body: {
        system_instruction: {
          parts: [{ text: MENSWEAR_STYLING_CONSTITUTION }],
        },
        contents: [{ role: 'user', parts: [{ text: attemptPrompt }] }],
        generationConfig: {
          temperature: attempt === 0 ? 0.8 : 0.4,
          responseMimeType: 'application/json',
        },
      },
      allowDowngrade: true,
    });

    lastUsedModel = usedModel;
    lastUsage = usage;

    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = extractJsonFromLlmText(rawText);
    const check = validateCompactOutfitAliases({
      parsed,
      aliasToUuid: funnel.aliasToUuid,
      uuidToAlias: funnel.uuidToAlias,
      pinnedItemIds,
    });

    if (check.ok) {
      validated = check;
      break;
    }

    validationErrorNote = check.reason;
    console.warn(`[Gemini AutoOutfit] Validation failed (attempt ${attempt + 1}):`, check.reason);
  }

  if (!validated || !validated.ok) {
    throw new Error(`Gemini 驗證失敗（已重試 1 次）：${validationErrorNote || '無效結果'}`);
  }

  const finalized = finalizeLlmOutfitResult({
    parsed: {
      itemIds: validated.itemIds,
      reason: validated.reason,
      tip: validated.tip,
    },
    items,
    effectivePool: funnel.candidates,
    pinnedItems,
    pinnedItemIds,
    coveredCats,
    temp,
    isSummerContext,
    isAcIndoorMode,
    isFormalScenario,
    isSmartCasual,
    seasonMode,
    recentOuterIdSet,
    preferSoloThisRound,
    freshOuters,
    allowSoloThisRound,
    noOuterWasRecent,
    activeTheme,
    canvasMode,
    source: 'gemini',
    activeModel: lastUsedModel,
  });

  return {
    ...finalized,
    usage: lastUsage,
    funnelStats: funnel.stats,
    cacheHit: false,
  };
}

export function resolveEffectiveApiKey(savedKey, envKey = '') {
  const saved = String(savedKey || '').trim();
  if (saved) return saved;
  return String(envKey || '').trim();
}

export function isApiQuotaError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return /429|quota|rate\s*limit|exceeded|insufficient_quota|resource_exhausted/.test(msg);
}

const PROVIDER_DISPLAY_NAMES = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
};

/**
 * 3-Tier Auto-Fallback Auto-Outfit Orchestrator:
 * Tier 1: Primary provider selected in Settings (`gemini` or `openai`)
 * Tier 2: Secondary provider if its API key is available
 * Tier 3: Built-in local smart styling rules (`generateLocalOutfitRecommendation`)
 */
export async function runAutoOutfitWithFallback({
  profileId = 'default',
  primaryProvider = 'openai',
  geminiApiKey = '',
  envGeminiApiKey = '',
  geminiModel = DEFAULT_GEMINI_MODEL,
  geminiLiteModel = '',
  geminiThinkingLevel = 'default',
  openaiApiKey = '',
  envOpenaiApiKey = '',
  openaiBaseUrl = DEFAULT_OPENAI_BASE_URL,
  openaiModel = DEFAULT_OPENAI_MODEL,
  items = [],
  weather,
  scenarioText,
  canvasMode = 'flatlay',
  pinnedItemIds = [],
  recentHistory = [],
  excludeItemIds = [],
  tripTempRange = null,
  forceRefresh = false,
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
} = {}) {
  // Check cache first when NOT forcing refresh ("換一套")
  const cacheKey = buildOutfitCacheKey({
    userId: profileId,
    date: new Date().toISOString().slice(0, 10),
    location: weather?.cityId || weather?.cityName || 'hongkong',
    temp: weather?.temp ?? 18,
    isSmartCasual,
    pinnedItemIds,
    seasonMode,
    isAcIndoorMode,
  });
  if (!forceRefresh && (!excludeItemIds || excludeItemIds.length === 0) && !scenarioText?.trim()) {
    const cached = getCachedAutoOutfit(cacheKey);
    if (cached && Array.isArray(cached.canvasItems) && cached.canvasItems.length > 0) {
      // Rebuild canvasItems only if IDs still exist in current wardrobe
      const itemSet = new Set(items.map((i) => i.id));
      const allExist = (cached.selectedItems || []).every((si) => itemSet.has(si.id));
      if (allExist && cached.selectedItems?.length >= 2) {
        console.info('[AutoOutfit Cache] Hit:', cacheKey);
        return {
          ...cached,
          canvasItems: layoutOutfitItemsOnCanvas(cached.selectedItems, canvasMode),
          cacheHit: true,
          fallbackTriggered: false,
          fallbackFrom: null,
          fallbackNotice: '',
        };
      }
    }
  }

  const normalizedPrimary = primaryProvider === 'gemini' ? 'gemini' : 'openai';
  const orderedProviders =
    normalizedPrimary === 'gemini' ? ['gemini', 'openai'] : ['openai', 'gemini'];

  const keys = {
    gemini: resolveEffectiveApiKey(geminiApiKey, envGeminiApiKey),
    openai: resolveEffectiveApiKey(openaiApiKey, envOpenaiApiKey),
  };

  const invokeProvider = (provider) => {
    const commonArgs = {
      items,
      weather,
      scenarioText,
      canvasMode,
      pinnedItemIds,
      recentHistory,
      seasonMode,
      isAcIndoorMode,
      isSmartCasual,
    };
    if (provider === 'gemini') {
      return callGeminiAutoOutfit({
        ...commonArgs,
        apiKey: keys.gemini,
        model: geminiModel || DEFAULT_GEMINI_MODEL,
        thinkingLevel: geminiThinkingLevel,
        excludeItemIds,
        tripTempRange,
      });
    }
    return callOpenAiAutoOutfit({
      ...commonArgs,
      apiKey: keys.openai,
      baseUrl: openaiBaseUrl || DEFAULT_OPENAI_BASE_URL,
      model: openaiModel || DEFAULT_OPENAI_MODEL,
    });
  };

  let primaryError = null;
  let secondaryError = null;

  // Tier 1: Primary Engine
  const first = orderedProviders[0];
  if (keys[first]) {
    try {
      const result = await invokeProvider(first);
      if (!scenarioText?.trim()) setCachedAutoOutfit(cacheKey, result);
      return {
        ...result,
        cacheHit: false,
        fallbackTriggered: false,
        fallbackFrom: null,
        fallbackNotice: '',
      };
    } catch (err) {
      primaryError = err;
      console.warn(`[AutoOutfit] Tier 1 (${first}) failed:`, err?.message);
    }
  }

  // Tier 2: Secondary Engine Auto-Takeover
  const second = orderedProviders[1];
  if (keys[second]) {
    try {
      const result = await invokeProvider(second);
      const fromLabel = PROVIDER_DISPLAY_NAMES[first];
      const toLabel = PROVIDER_DISPLAY_NAMES[second];
      const notice = primaryError
        ? `${fromLabel}${isApiQuotaError(primaryError) ? '額度已滿' : '連線異常'}，已自動切換至 ${toLabel}`
        : `主力 ${fromLabel} 未設 Key，已自動切換至 ${toLabel}`;
      if (!scenarioText?.trim()) setCachedAutoOutfit(cacheKey, result);
      return {
        ...result,
        cacheHit: false,
        fallbackTriggered: true,
        fallbackFrom: first,
        fallbackNotice: notice,
      };
    } catch (err) {
      secondaryError = err;
      console.warn(`[AutoOutfit] Tier 2 (${second}) failed:`, err?.message);
    }
  }

  // Tier 3: Local Smart Rule Engine Fallback
  const localResult = generateLocalOutfitRecommendation({
    items,
    weather,
    scenarioText,
    canvasMode,
    pinnedItemIds,
    recentHistory,
    seasonMode,
    isAcIndoorMode,
    isSmartCasual,
  });

  const hadCloudFailure = Boolean(primaryError || secondaryError);
  const quotaHit = isApiQuotaError(primaryError) || isApiQuotaError(secondaryError);

  return {
    ...localResult,
    fallbackTriggered: hadCloudFailure,
    fallbackFrom: primaryError ? first : secondaryError ? second : null,
    fallbackNotice: hadCloudFailure
      ? quotaHit
        ? '雲端 AI 額度已滿，已自動切換本地智能引擎'
        : '雲端 AI 暫無法連線，已自動切換本地智能引擎'
      : '',
  };
}

/**
 * 3-Tier Auto-Fallback Stylist Chat Orchestrator:
 * Tier 1: Primary provider -> Tier 2: Secondary provider -> Tier 3: Local Rule Chat Reply
 */
export async function runStylistChatWithFallback({
  primaryProvider = 'openai',
  geminiApiKey = '',
  envGeminiApiKey = '',
  geminiModel = DEFAULT_GEMINI_MODEL,
  geminiThinkingLevel = 'default',
  openaiApiKey = '',
  envOpenaiApiKey = '',
  openaiBaseUrl = DEFAULT_OPENAI_BASE_URL,
  openaiModel = DEFAULT_OPENAI_MODEL,
  items = [],
  weather,
  scenarioText,
  canvasItems = [],
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  isSmartCasual = false,
  userMessage = '',
  chatHistory = [],
} = {}) {
  const normalizedPrimary = primaryProvider === 'gemini' ? 'gemini' : 'openai';
  const orderedProviders =
    normalizedPrimary === 'gemini' ? ['gemini', 'openai'] : ['openai', 'gemini'];

  const keys = {
    gemini: resolveEffectiveApiKey(geminiApiKey, envGeminiApiKey),
    openai: resolveEffectiveApiKey(openaiApiKey, envOpenaiApiKey),
  };

  const invokeChat = (provider) => {
    const commonArgs = {
      items,
      weather,
      scenarioText,
      canvasItems,
      pinnedItemIds,
      recentHistory,
      seasonMode,
      isAcIndoorMode,
      isSmartCasual,
      userMessage,
      chatHistory,
    };
    if (provider === 'gemini') {
      return callGeminiStylistChat({
        ...commonArgs,
        apiKey: keys.gemini,
        model: geminiModel || DEFAULT_GEMINI_MODEL,
        thinkingLevel: geminiThinkingLevel,
      });
    }
    return callOpenAiStylistChat({
      ...commonArgs,
      apiKey: keys.openai,
      baseUrl: openaiBaseUrl || DEFAULT_OPENAI_BASE_URL,
      model: openaiModel || DEFAULT_OPENAI_MODEL,
    });
  };

  let primaryError = null;
  let secondaryError = null;

  const first = orderedProviders[0];
  if (keys[first]) {
    try {
      const reply = await invokeChat(first);
      return {
        reply,
        source: first,
        modelName: first === 'gemini' ? geminiModel || DEFAULT_GEMINI_MODEL : openaiModel || DEFAULT_OPENAI_MODEL,
        fallbackTriggered: false,
        fallbackNotice: '',
      };
    } catch (err) {
      primaryError = err;
    }
  }

  const second = orderedProviders[1];
  if (keys[second]) {
    try {
      const reply = await invokeChat(second);
      const fromLabel = PROVIDER_DISPLAY_NAMES[first];
      const toLabel = PROVIDER_DISPLAY_NAMES[second];
      return {
        reply,
        source: second,
        modelName: second === 'gemini' ? geminiModel || DEFAULT_GEMINI_MODEL : openaiModel || DEFAULT_OPENAI_MODEL,
        fallbackTriggered: true,
        fallbackNotice: primaryError
          ? `${fromLabel}${isApiQuotaError(primaryError) ? '額度已滿' : '連線異常'}，已自動切換至 ${toLabel}`
          : `已自動切換至備援 ${toLabel}`,
      };
    } catch (err) {
      secondaryError = err;
    }
  }

  const localReply = generateLocalStylistChatReply({
    items,
    weather,
    scenarioText,
    canvasItems,
    pinnedItemIds,
    recentHistory,
    seasonMode,
    isAcIndoorMode,
    isSmartCasual,
    userMessage,
  });

  const hadCloudFailure = Boolean(primaryError || secondaryError);
  return {
    reply: localReply,
    source: 'local',
    modelName: 'local-rules',
    fallbackTriggered: hadCloudFailure,
    fallbackNotice: hadCloudFailure ? '雲端 AI 額度已滿或暫無法連線，已自動切換本地智能引擎回覆' : '',
  };
}

/**
 * Gemini Vision: Automatically detects garment collar center (`collarAnchor`)
 * and shoulder width ratio (`shoulderWidthRatio`) for smart canvas alignment.
 */
export async function analyzeGarmentAnchorsWithGemini({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  liteModel = '',
  thinkingLevel = 'default',
  imageDataUrl,
  category = '上衣',
}) {
  if (!apiKey?.trim()) return null;
  const imgPart = await resolveInlineImagePart(imageDataUrl);
  if (!imgPart) return null;

  const activeModel = resolveGeminiModelForTask({
    task: 'lite',
    primaryModel: model,
    liteModel,
  });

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

  try {
    const { json } = await fetchGeminiGenerateContent({
      apiKey,
      model: activeModel,
      thinkingLevel,
      task: 'lite',
      body: {
        contents: [{ role: 'user', parts: [imgPart, { text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      },
      allowDowngrade: true,
    });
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
  } catch {
    return null;
  }
}

/**
 * Gemini Vision: Automatically recognizes garment metadata + collar/shoulder anchors
 * from an uploaded or Ctrl+V pasted image to auto-fill the Add Item form.
 */
export async function recognizeGarmentMetadataWithGemini({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  liteModel = '',
  thinkingLevel = 'default',
  imageDataUrl,
  productUrl = '',
}) {
  if (!apiKey?.trim()) {
    throw new Error('請先於右側 AI 造型師「API 設定」填寫 Gemini API Key。');
  }
  const imgPart = await resolveInlineImagePart(imageDataUrl);
  if (!imgPart) {
    throw new Error('圖片格式無法解析或受跨網域限制，請重新貼上或上傳圖片。');
  }

  const activeModel = resolveGeminiModelForTask({
    task: 'lite',
    primaryModel: model,
    liteModel,
  });

  const urlHint = productUrl?.trim()
    ? `\n參考商品網址來源（可協助判斷品牌名稱）：${productUrl.trim()}`
    : '';

  const taxonomyGuide = Object.entries(TAXONOMY_MAP)
    .map(([main, subs]) => `- ${main}：${subs.join('、')}`)
    .join('\n');

  const prompt = `你是一位熟悉韓國 29CM、Musinsa 與香港潮流語境的專業男裝電子衣櫃管理師（請全程使用繁體中文香港書面語：裇衫、T 裇、背囊、斜孭袋、運動鞋、冷帽、領呔）。
請仔細辨識這張單品圖片（留意領標、胸前或袖口 Logo、印刷字樣或網址來源），並嚴格只回傳 JSON（不可包含 markdown 標記），格式如下：${urlHint}

雙層分類架構（必須嚴格從以下主分類及對應細分類中選出）：
${taxonomyGuide}

{
  "brand": "辨識出的英文或正式品牌名稱（例如：Musinsa Standard、Adidas、DRAW FIT、Standard Error、Carhartt；若無法辨識或無明顯品牌則回傳空字串 \"\"）",
  "name": "簡潔具時尚感的繁體中文（香港書面語）單品名稱（不需重複品牌名，例如：復古深啡皮革短身外套、黑色寬鬆牛津長袖裇衫）",
  "category": "必須嚴格為六大主分類之一：外套 | 上衣 | 下身 | 鞋履 | 袋款 | 配飾",
  "sub_category": "必須嚴格為該主分類下的對應細分類名稱之一（例如：短外套／皮褸、休閒長袖裇衫、素色／打底 T 裇、印花／造型短袖 T 裇、西褲／風琴褲、運動鞋、背囊、帽款）",
  "color": "簡潔顏色名稱（例如：復古啡、深炭灰、淺藍、黑色、丹寧藍）",
  "tempRange": "建議適溫範圍（例如：10-18°C、15-24°C 或 全年）",
  "fit": "版型判斷（例如：寬鬆剪裁、Oversize、闊腳打褶、厚底皮鞋、單一尺碼）",
  "tags": ["2至3個繁體中文香港書面語或風格標籤，如 韓系復古, City Boy, Smart Casual"],
  "collarAnchor": { "x": 0.5, "y": 0.14 },
  "shoulderWidthRatio": 0.74
}
collarAnchor 為領口正中央相對圖片寬高的比例座標（0~1），shoulderWidthRatio 為肩寬佔圖片寬度比例（0.2~0.98）。`;

  const { json } = await fetchGeminiGenerateContent({
    apiKey,
    model: activeModel,
    thinkingLevel,
    task: 'lite',
    body: {
      contents: [{ role: 'user', parts: [imgPart, { text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    },
    allowDowngrade: true,
  });
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned);

  const normalizedBrand = String(parsed.brand || '').trim();
  const normalizedName = String(parsed.name || '').trim();
  const normalizedFit = String(parsed.fit || '寬鬆').trim();
  const normalizedTags = Array.isArray(parsed.tags)
    ? parsed.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  const resolvedTax = inferTaxonomyForItem({
    brand: normalizedBrand,
    name: normalizedName,
    category: parsed.category,
    sub_category: parsed.sub_category,
    fit: normalizedFit,
    tags: normalizedTags,
  });

  return {
    brand: normalizedBrand,
    name: normalizedName,
    category: resolvedTax.category,
    sub_category: resolvedTax.sub_category,
    color: String(parsed.color || '').trim(),
    tempRange: String(parsed.tempRange || '15-24°C').trim(),
    fit: normalizedFit,
    tags: normalizedTags,
    collarAnchor: {
      x: clamp01(parsed?.collarAnchor?.x, 0.5),
      y: clamp01(parsed?.collarAnchor?.y, 0.14),
    },
    shoulderWidthRatio: clamp01(parsed?.shoulderWidthRatio, 0.74),
  };
}

/**
 * Queries Google AI Studio ListModels API to discover real image-generation models
 * supported by the user's API key:
 * - Plan A (`mode: 'gemini'`): Gemini native multimodal image models supporting `generateContent`
 * - Plan B (`mode: 'imagen'`): Imagen dedicated models supporting `predict`
 */
export async function fetchAvailableImageGenModels(apiKey) {
  const cleanedKey = (apiKey || '').trim();
  if (!cleanedKey) {
    return { geminiImageModels: [], imagenModels: [], listSucceeded: false };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
    cleanedKey
  )}`;

  try {
    const res = await fetch(endpoint);
    if (!res.ok) {
      return { geminiImageModels: [], imagenModels: [], listSucceeded: false };
    }

    const json = await res.json();
    const rawModels = Array.isArray(json?.models) ? json.models : [];

    const geminiSet = new Set();
    const imagenSet = new Set();

    for (const m of rawModels) {
      if (typeof m?.name !== 'string') continue;
      const id = m.name.replace(/^models\//, '').trim();
      if (!id || INVALID_IMAGE_MODEL_PATTERN.test(id)) continue;

      const methods = Array.isArray(m?.supportedGenerationMethods)
        ? m.supportedGenerationMethods
        : [];

      // Plan A: Official Gemini native multimodal image generation models
      if (
        methods.includes('generateContent') &&
        /^gemini-.*image/i.test(id)
      ) {
        geminiSet.add(id);
      }

      // Plan B: Dedicated Imagen models (`:predict` endpoint)
      if (
        (methods.includes('predict') || methods.includes('generateImages')) &&
        /^imagen-/i.test(id)
      ) {
        imagenSet.add(id);
      }
    }

    // Prioritize official recommended models first, followed by any additional valid ones discovered
    const sortByPriority = (discoveredSet, priorityOrder) => {
      const ordered = [];
      for (const id of priorityOrder) {
        if (discoveredSet.has(id)) {
          ordered.push(id);
          discoveredSet.delete(id);
        }
      }
      const rest = Array.from(discoveredSet).sort((a, b) => b.localeCompare(a));
      return [...ordered, ...rest];
    };

    return {
      geminiImageModels: sortByPriority(geminiSet, DEFAULT_GEMINI_IMAGE_MODELS),
      imagenModels: sortByPriority(imagenSet, DEFAULT_IMAGEN_MODELS),
      listSucceeded: true,
    };
  } catch {
    return { geminiImageModels: [], imagenModels: [], listSucceeded: false };
  }
}

/**
 * Synthesizes a 29CM Korean Editorial flat-lay outfit image with the outerwear jacket
 * UNZIPPED halfway to naturally reveal the inner top & collar layering.
 * - Dynamically queries Google AI Studio `ListModels` to pick real models available to this API Key
 * - Plan A: Gemini native multimodal (`:generateContent` + `responseModalities: ["IMAGE", "TEXT"]`) with multi-garment reference photos
 * - Plan B: Imagen dedicated fallback (`:predict` + `instances: [{ prompt }]`)
 */
export async function generateUnzippedFlatlayWithGemini({
  apiKey,
  preferredModel = IMAGE_GEN_AUTO_MODEL,
  fetchedModels = [],
  canvasGarments = [],
}) {
  const cleanedKey = (apiKey || '').trim();
  if (!cleanedKey) {
    throw new Error('請先於右側 AI 造型師「API 設定」輸入 Gemini API Key。');
  }
  if (!canvasGarments.length) {
    throw new Error('畫布上目前沒有任何單品，請先加入衣物再合成。');
  }

  // 1. Dynamically discover models actually supported by this API Key via ListModels
  const discovered = await fetchAvailableImageGenModels(cleanedKey);

  // Also include any valid gemini-*-image models from previously fetched model cache if ListModels failed
  const cachedGeminiImgModels = !discovered.listSucceeded
    ? (fetchedModels || [])
        .map((m) => m?.id)
        .filter(
          (id) =>
            typeof id === 'string' &&
            /^gemini-.*image/i.test(id) &&
            !INVALID_IMAGE_MODEL_PATTERN.test(id)
        )
    : [];

  const planAModels = discovered.listSucceeded
    ? discovered.geminiImageModels
    : Array.from(new Set([...DEFAULT_GEMINI_IMAGE_MODELS, ...cachedGeminiImgModels]));

  const planBModels = discovered.listSucceeded
    ? discovered.imagenModels
    : [...DEFAULT_IMAGEN_MODELS];

  // Build ordered candidate execution plan: [{ id, mode: 'gemini' | 'imagen' }]
  const rawPreferred = (preferredModel || '').trim();
  const isAutoMode =
    !rawPreferred ||
    rawPreferred === IMAGE_GEN_AUTO_MODEL ||
    INVALID_IMAGE_MODEL_PATTERN.test(rawPreferred);

  const candidatePlan = [];
  const seenIds = new Set();
  const pushCandidate = (id, mode) => {
    if (!id || seenIds.has(id) || INVALID_IMAGE_MODEL_PATTERN.test(id)) return;
    seenIds.add(id);
    candidatePlan.push({
      id,
      mode: mode || (/^imagen-/i.test(id) ? 'imagen' : 'gemini'),
    });
  };

  if (!isAutoMode) {
    pushCandidate(rawPreferred, /^imagen-/i.test(rawPreferred) ? 'imagen' : 'gemini');
  }

  // Plan A first (multimodal Gemini image models), then Plan B (Imagen :predict fallback)
  for (const id of planAModels) pushCandidate(id, 'gemini');
  for (const id of planBModels) pushCandidate(id, 'imagen');

  // Safety fallback if ListModels returned zero image models for this key: try official defaults cleanly
  if (candidatePlan.length === 0) {
    for (const id of DEFAULT_GEMINI_IMAGE_MODELS) pushCandidate(id, 'gemini');
    for (const id of DEFAULT_IMAGEN_MODELS) pushCandidate(id, 'imagen');
  }

  const garmentDescriptions = canvasGarments
    .map((g, idx) => {
      const brandLabel = g.brand?.trim() ? `[${g.brand.trim()}] ` : '';
      return `${idx + 1}. 【${g.category}】${brandLabel}${g.name}（顏色：${g.color}、版型：${g.fit}、風格：${(g.tags || []).join(' / ')}）${
        g.mainImage ? ' [附實物圖片]' : ' [無原圖，請依名稱與顏色忠實呈現]'
      }`;
    })
    .join('\n');

  const geminiPrompt = `將以下這些單品組合成一張韓系雜誌 29CM / Ader Error 風格的高質感平鋪穿搭攝影圖（Editorial Flat-lay Outfit Photo）：

包含單品清單：
${garmentDescriptions}

關鍵構圖與細節要求：
1. 外套拉鍊必須「拉開一半」（或鈕扣敞開），自然露出裡面的內搭上衣、領口與下擺層次細節，呈現真實立體布料垂墜感。
2. 整體背景為乾淨柔和的暖米白／燕麥奶色（#F6F5F2），搭配自然漫射攝影棚柔光與細膩地面陰影。
3. 嚴格忠於所提供各單品圖片的顏色、材質、剪裁與細節（如皮質紋理、格紋、褲子打褶、黃色車線等），整齊錯落擺放成雜誌 Lookbook 單頁視覺比例（直向或微方構圖），不要在畫面中加入任何多餘文字或浮水印。`;

  const imagenPrompt = `Korean 29CM / Ader Error editorial menswear flat-lay outfit photography on a clean warm oat-milk cream background (#F6F5F2) with soft diffused studio lighting and subtle realistic fabric shadows. Neatly arranged layered menswear pieces: ${canvasGarments
    .map(
      (g) =>
        `${g.category}: ${g.brand?.trim() ? `${g.brand.trim()} ` : ''}${g.name} (${g.color || ''}, ${g.fit || ''})`
    )
    .join('; ')}. The outerwear jacket is unzipped halfway (or unbuttoned open) to naturally reveal the inner top neckline, collar, and hem layering with realistic fabric drape. High-fashion lookbook composition, crisp textile details, zero text, zero watermarks, no mannequin or human model.`;

  // Resolve all reference garment images (supports BOTH local Base64 DataURL and Supabase HTTPS URLs!)
  const hasGeminiCandidate = candidatePlan.some((c) => c.mode === 'gemini');
  const geminiParts = [];
  if (hasGeminiCandidate) {
    for (const g of canvasGarments) {
      if (!g.mainImage) continue;
      const imgPart = await resolveInlineImagePart(g.mainImage);
      if (imgPart) {
        const brandLabel = g.brand?.trim() ? `${g.brand.trim()} ` : '';
        geminiParts.push({ text: `參考單品實拍圖：${brandLabel}${g.name}（${g.category}，${g.color}）` });
        geminiParts.push(imgPart);
      }
    }
    geminiParts.push({ text: geminiPrompt });
  }

  let lastError = null;
  const attempted = [];

  for (const candidate of candidatePlan) {
    const { id: modelId, mode } = candidate;
    attempted.push(modelId);

    try {
      if (mode === 'imagen') {
        // Plan B: Dedicated Imagen `:predict` endpoint
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelId
        )}:predict?key=${encodeURIComponent(cleanedKey)}`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instances: [{ prompt: imagenPrompt }],
            parameters: {
              sampleCount: 1,
              aspectRatio: '3:4',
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
        const pred = json?.predictions?.[0] || json?.generatedImages?.[0]?.image;
        const b64 = pred?.bytesBase64Encoded || pred?.imageBytes || '';
        const mime = pred?.mimeType || 'image/png';

        if (b64) {
          return {
            imageDataUrl: `data:${mime};base64,${b64}`,
            caption: '已透過 Imagen 專用生圖備援模型依單品材質、色彩與剪裁描述繪製 29CM 平鋪層次效果圖。',
            modelUsed: modelId,
            mode: 'imagen',
          };
        }

        lastError = new Error(`${modelId} 未回傳圖像資料，正在嘗試下一個生圖模型。`);
      } else {
        // Plan A: Gemini native multimodal `:generateContent` with `responseModalities: ["IMAGE", "TEXT"]`
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelId
        )}:generateContent?key=${encodeURIComponent(cleanedKey)}`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: geminiParts }],
            generationConfig: {
              responseModalities: ['IMAGE', 'TEXT'],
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
            mode: 'gemini',
          };
        }

        lastError = new Error(`${modelId} 僅回傳文字未回傳圖像，正在嘗試下一個生圖模型。`);
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error(
    `無法產生合成圖像（已嘗試：${attempted.join(' → ')}）。${
      lastError?.message ||
      '請確認你的 Google AI Studio API Key 已啟用生圖模型權限或帳單額度（建議選擇「自動偵測可用生圖模型」）。'
    }`
  );
}
