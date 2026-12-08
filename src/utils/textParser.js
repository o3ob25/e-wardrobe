import { ITEM_CATEGORIES } from '../data/defaultWardrobe';

function normalizeCategory(raw) {
  if (!raw) return '上衣';
  const text = raw.trim();
  if (ITEM_CATEGORIES.includes(text)) return text;

  const lower = text.toLowerCase();
  if (/外套|大衣|夾克|皮褸|西裝|風褸|羽絨|jacket|coat|outer|blazer/.test(lower)) return '外套';
  if (/下身|褲|牛仔|西褲|短褲|裙|trouser|pant|jean|bottom/.test(lower)) return '下身';
  if (/鞋|靴|波鞋|皮鞋|涼鞋|shoe|boot|sneaker|loafer|footwear/.test(lower)) return '鞋履';
  if (/配件|飾物|耳機|帽|袋|包|錶|眼鏡|頸巾|皮帶|accessory|bag|hat|headphone/.test(lower)) return '配件';
  return '上衣';
}

/**
 * Parses quick paste string format:
 * 名稱：xxx | 分類：xxx | 顏色：xxx | 適溫：xxx | 版型：xxx | 標籤：xxx | 連結：https://...
 */
export function parseQuickImportText(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) {
    return { ok: false, error: '請先貼上單品文字內容。' };
  }

  // Split by pipe (| or fullwidth ｜) or newline
  const segments = trimmed
    .split(/[|｜\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const result = {
    name: '',
    category: '上衣',
    color: '',
    tempRange: '',
    fit: '',
    tags: [],
    productUrl: '',
  };

  let matchedFields = 0;

  for (const seg of segments) {
    // Handle URLs carefully since they contain `:` after http/https
    const colonMatch = seg.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (!colonMatch) {
      if (!result.name && !/^https?:\/\//i.test(seg)) {
        result.name = seg;
        matchedFields++;
      } else if (/^https?:\/\//i.test(seg) && !result.productUrl) {
        result.productUrl = seg;
        matchedFields++;
      }
      continue;
    }

    const key = colonMatch[1].trim().toLowerCase();
    const val = colonMatch[2].trim();

    if (/^(名稱|名|單品|品名|name|item)$/.test(key)) {
      result.name = val;
      matchedFields++;
    } else if (/^(分類|類別|種類|category|type)$/.test(key)) {
      result.category = normalizeCategory(val);
      matchedFields++;
    } else if (/^(顏色|色系|色|color|colour)$/.test(key)) {
      result.color = val;
      matchedFields++;
    } else if (/^(適溫|溫度|氣溫|temp|temperature)$/.test(key)) {
      result.tempRange = val;
      matchedFields++;
    } else if (/^(版型|剪裁|尺碼|fit|size|cut)$/.test(key)) {
      result.fit = val;
      matchedFields++;
    } else if (/^(標籤|風格|風格標籤|tag|tags|style)$/.test(key)) {
      result.tags = val
        .split(/[,，、/#]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      matchedFields++;
    } else if (/^(連結|網址|購買連結|商品連結|link|url|producturl)$/.test(key)) {
      result.productUrl = val;
      matchedFields++;
    }
  }

  if (matchedFields === 0) {
    return {
      ok: false,
      error: '無法解析格式，請確認使用「名稱：xxx | 分類：xxx | 顏色：xxx ...」格式。',
    };
  }

  // Infer category from name if category wasn't explicitly specified
  if (!segments.some((s) => /^(分類|類別|種類|category|type)[:：]/i.test(s)) && result.name) {
    result.category = normalizeCategory(result.name);
  }

  return { ok: true, data: result, matchedFields };
}
