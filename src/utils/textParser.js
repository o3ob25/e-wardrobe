import {
  inferTaxonomyForItem,
  normalizeMainCategory,
  normalizeSubCategory,
  isValidSubCategory,
  SUB_CATEGORY_TO_MAIN,
} from './taxonomy.js';
import { THICKNESS_OPTIONS, isPantsItem } from './itemMeta.js';

/**
 * Maps free-text thickness words to canonical dropdown values (`薄` / `中` / `厚`).
 * Moderate patterns (`中厚` / `適中` / etc.) are evaluated BEFORE `厚` so `中厚` resolves to `中`.
 */
export function normalizeThicknessInput(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (THICKNESS_OPTIONS.includes(s)) return s;
  if (/中厚|適中|中等|常規|一般|標準|medium|regular|\bmid\b/i.test(s)) return '中';
  if (/薄款|輕薄|超薄|偏薄|薄|thin|lightweight|light/i.test(s)) return '薄';
  if (/厚款|加厚|厚實|偏厚|重磅|厚|thick|heavyweight|heavy/i.test(s)) return '厚';
  return '';
}

function alignAccessorySubCategorySynonym(rawSub, mainCategory) {
  if (mainCategory !== '配飾') return '';
  const s = String(rawSub || '').trim();
  if (!s) return '';
  if (/襪子|中筒襪|短襪|長襪|船襪|襪款/i.test(s)) return '襪款';
  if (/腰帶|皮帶/i.test(s)) return '皮帶';
  return '';
}

/**
 * Parses quick paste string format.
 * Supports:
 * 1. 11-field labeled format:
 *    品牌：Musinsa Standard | 名稱：深炭灰羊毛大衣 | 主分類：外套 | 細分類：大衣／風衣 | 顏色：深炭灰 | 物料：針織／羊毛 | 厚薄：厚 | 適溫：5-14°C | 版型：寬鬆剪裁 | 標籤：韓系極簡, 冬季, 顯瘦 | 連結：https://www.musinsa.com/
 * 2. Legacy 9-field labeled format (without `物料` / `厚薄`)
 * 3. Legacy 8-field labeled format (`分類：xxx` without `細分類` — auto-infers `sub_category` from name/category)
 * 4. Legacy 7-field labeled format (without `品牌` or `細分類`)
 * 5. Pure pipe-separated positional format (11-column with 物料/厚薄, 9-column, or 8-column)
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
    brand: '',
    name: '',
    category: '上衣',
    sub_category: '',
    color: '',
    material: '',
    thickness: '',
    tempRange: '',
    fit: '',
    tags: [],
    productUrl: '',
  };

  let matchedFields = 0;
  let explicitMainCategory = '';
  let explicitSubCategory = '';

  const hasLabeledSegments = segments.some((seg) => {
    if (/^https?:\/\//i.test(seg)) return false;
    return /^([^:：]+)[:：]\s*(.+)$/.test(seg);
  });

  if (!hasLabeledSegments && segments.length >= 4) {
    // Support pure pipe-separated positional format:
    // 11 columns: 品牌 | 名稱 | 主分類 | 細分類 | 顏色 | 物料 | 厚薄 | 適溫 | 版型 | 標籤 | 連結
    // 9 columns: 品牌 | 名稱 | 主分類 | 細分類 | 顏色 | 適溫 | 版型 | 標籤 | 連結
    // 8 columns: 品牌 | 名稱 | 主分類 | 顏色 | 適溫 | 版型 | 標籤 | 連結 (or 9-col without URL)
    result.brand = segments[0] || '';
    result.name = segments[1] || '';
    explicitMainCategory = segments[2] || '';

    const resolvedMain = normalizeMainCategory(explicitMainCategory, result.name);
    const maybeSub =
      alignAccessorySubCategorySynonym(segments[3] || '', resolvedMain) ||
      normalizeSubCategory(segments[3] || '', resolvedMain);
    const hasSubColumn =
      segments.length >= 9 ||
      Boolean(maybeSub && isValidSubCategory(resolvedMain, maybeSub));

    let offset = 3;
    if (hasSubColumn) {
      explicitSubCategory = segments[3] || '';
      offset = 4;
    }

    result.color = segments[offset] || '';

    if (segments.length >= 11) {
      result.material = (segments[offset + 1] || '').trim();
      result.thickness = normalizeThicknessInput(segments[offset + 2] || '');
      offset += 2;
    }

    result.tempRange = segments[offset + 1] || '';
    result.fit = segments[offset + 2] || '';
    if (segments[offset + 3]) {
      result.tags = segments[offset + 3]
        .split(/[,，、/#]+/)
        .map((t) => t.trim())
        .filter(Boolean);
    }
    if (segments[offset + 4] && /^https?:\/\//i.test(segments[offset + 4])) {
      result.productUrl = segments[offset + 4];
    }
    matchedFields = segments.filter(Boolean).length;
  } else {
    for (const seg of segments) {
      // Handle URLs carefully since they contain `:` after http/https
      if (/^https?:\/\//i.test(seg)) {
        if (!result.productUrl) {
          result.productUrl = seg;
          matchedFields++;
        }
        continue;
      }

      const colonMatch = seg.match(/^([^:：]+)[:：]\s*(.+)$/);
      if (!colonMatch) {
        if (!result.name) {
          result.name = seg;
          matchedFields++;
        }
        continue;
      }

      const key = colonMatch[1].trim().toLowerCase();
      const val = colonMatch[2].trim();

      if (/^(品牌|品牌\s*\/\s*公司|公司|牌子|廠商|brand|company|maker|label)$/.test(key)) {
        result.brand = val;
        matchedFields++;
      } else if (/^(名稱|名|單品|單品名稱|品名|name|item)$/.test(key)) {
        result.name = val;
        matchedFields++;
      } else if (/^(主分類|分類|類別|種類|大類|category|main\s*category|type)$/.test(key)) {
        explicitMainCategory = val;
        matchedFields++;
      } else if (/^(細分類|子分類|細類|小類|款式|sub_category|subcategory|sub\s*category|subtype)$/.test(key)) {
        explicitSubCategory = val;
        matchedFields++;
      } else if (/^(顏色|色系|色|color|colour)$/.test(key)) {
        result.color = val;
        matchedFields++;
      } else if (/^(物料|材質|面料|質料|布料|material|fabric)$/.test(key)) {
        result.material = val;
        matchedFields++;
      } else if (/^(厚薄|厚度|厚薄度|thickness)$/.test(key)) {
        const normTh = normalizeThicknessInput(val);
        if (normTh) {
          result.thickness = normTh;
        }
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
      } else if (/^(無須皮帶|毋須皮帶|不需皮帶|不用皮帶|nobeltrequired|no\s*belt)$/.test(key)) {
        if (/^(是|true|1|yes|y|✓|要|無須|毋須)$/i.test(val)) {
          result.noBeltRequired = true;
        } else if (/^(否|false|0|no|n|✗)$/i.test(val)) {
          result.noBeltRequired = false;
        }
        matchedFields++;
      }
    }
  }

  if (matchedFields === 0) {
    return {
      ok: false,
      error:
        '無法解析格式，請確認使用「品牌：xxx | 名稱：xxx | 主分類：xxx | 細分類：xxx | 顏色：xxx | 物料：xxx | 厚薄：xxx ...」格式。',
    };
  }

  const hint = `${result.brand} ${result.name} ${result.fit} ${result.tags.join(' ')}`;

  // Resolve canonical main & sub category (compatible with 11-field, 9-field, and legacy 8-field formats)
  let mainCategory = explicitMainCategory
    ? normalizeMainCategory(explicitMainCategory, `${explicitSubCategory} ${hint}`)
    : '';

  const alignedAccessorySub = alignAccessorySubCategorySynonym(
    explicitSubCategory,
    mainCategory
  );

  const normalizedSub =
    alignedAccessorySub ||
    (explicitSubCategory ? normalizeSubCategory(explicitSubCategory, mainCategory) : '');

  if (!mainCategory && normalizedSub && SUB_CATEGORY_TO_MAIN[normalizedSub]) {
    mainCategory = SUB_CATEGORY_TO_MAIN[normalizedSub];
  }

  const inferred = inferTaxonomyForItem({
    brand: result.brand,
    name: result.name,
    category: mainCategory || explicitMainCategory,
    sub_category: normalizedSub || explicitSubCategory,
    fit: result.fit,
    tags: result.tags,
  });

  result.category = inferred.category;
  result.sub_category = inferred.sub_category;
  if (typeof result.noBeltRequired === 'boolean' && !isPantsItem(result)) {
    delete result.noBeltRequired;
  }

  return { ok: true, data: result, matchedFields };
}
