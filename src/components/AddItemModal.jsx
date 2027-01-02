import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Sparkles,
  Upload,
  Wand2,
  Loader2,
  Trash2,
  CheckCircle2,
  ClipboardPaste,
  Crosshair,
  AlertTriangle,
  ArrowLeftRight,
  Link2,
  Copy,
} from 'lucide-react';
import { ITEM_CATEGORIES } from '../data/defaultWardrobe';
import {
  getSubCategoriesForMain,
  getDefaultSubCategory,
  inferSubCategoryForMain,
  isValidSubCategory,
} from '../utils/taxonomy';
import { parseQuickImportText } from '../utils/textParser';
import {
  processMainGarmentImage,
  removeBackgroundWithImgly,
  extractImageBlobFromClipboard,
} from '../utils/imageProcessing';
import {
  isSupabaseConfigured,
  uploadDataUrlToSupabaseStorage,
} from '../utils/supabaseClient';
import { MAIN_PROFILE_ID } from '../utils/profiles';
import {
  SEASON_OPTIONS,
  WARDROBE_BIN_OPTIONS,
  inferDefaultSeasons,
  inferDefaultWardrobeBin,
  syncSeasonsForWardrobeBin,
  toggleSeasonSelection,
} from '../utils/seasons';
import { recognizeGarmentMetadataWithGemini } from '../utils/stylistEngine';
import {
  MATERIAL_OPTIONS,
  THICKNESS_OPTIONS,
  generateNextItemCode,
  inferDefaultMaterial,
  inferDefaultThickness,
  isPantsItem,
} from '../utils/itemMeta';
import GarmentIllustration from './GarmentIllustration';
import ImageCropModal from './ImageCropModal';

const SAMPLE_PASTE =
  '品牌：Musinsa Standard | 名稱：深炭灰羊毛大衣 | 主分類：外套 | 細分類：大衣／風衣 | 顏色：深炭灰 | 物料：針織／羊毛 | 厚薄：厚 | 適溫：5-14°C | 版型：寬鬆剪裁 | 標籤：韓系極簡, 冬季, 顯瘦 | 連結：https://www.musinsa.com/';

export default function AddItemModal({
  profileId = MAIN_PROFILE_ID,
  existingItems = [],
  geminiApiKey,
  geminiModel,
  geminiLiteModel = '',
  geminiThinkingLevel = 'default',
  isOffline = false,
  onClose,
  onAddItem,
  onNotify,
}) {
  const [quickText, setQuickText] = useState('');
  const [parseMsg, setParseMsg] = useState(null);

  const [brand, setBrand] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('上衣');
  const [subCategory, setSubCategory] = useState(getDefaultSubCategory('上衣'));
  const [color, setColor] = useState('');
  const [tempRange, setTempRange] = useState('15-24°C');
  const [fit, setFit] = useState('寬鬆剪裁');
  const [tagsText, setTagsText] = useState('');
  const [material, setMaterial] = useState('');
  const [thickness, setThickness] = useState('');
  const [noBeltRequired, setNoBeltRequired] = useState(false);
  const [reservedNote, setReservedNote] = useState('');
  const [reservedDate, setReservedDate] = useState('');
  const [seasons, setSeasons] = useState(['summer', 'spring_autumn']);
  const [wardrobeBin, setWardrobeBin] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const seasonsManuallyEditedRef = useRef(false);

  const subCategoryOptions = getSubCategoriesForMain(category);

  const handleCategoryChange = (nextMain) => {
    setCategory(nextMain);
    if (!isValidSubCategory(nextMain, subCategory)) {
      const inferred = name.trim()
        ? inferSubCategoryForMain(nextMain, { brand, name, fit })
        : getDefaultSubCategory(nextMain);
      setSubCategory(inferred);
    }
  };

  const [mainImage, setMainImage] = useState('');
  const [originalImage, setOriginalImage] = useState('');
  const [backImage, setBackImage] = useState('');
  const [backOriginalImage, setBackOriginalImage] = useState('');
  const [backUrlInput, setBackUrlInput] = useState('');
  const [collarAnchor, setCollarAnchor] = useState(null);
  const [shoulderWidthRatio, setShoulderWidthRatio] = useState(null);

  const [imageProcessing, setImageProcessing] = useState(false);
  const [bgProgressText, setBgProgressText] = useState('');
  const [backImageProcessing, setBackImageProcessing] = useState(false);
  const [backBgProgressText, setBackBgProgressText] = useState('');
  const [visionLoading, setVisionLoading] = useState(false);
  const [imageNote, setImageNote] = useState('');
  const [imageError, setImageError] = useState('');
  const [backImageNote, setBackImageNote] = useState('');
  const [backImageError, setBackImageError] = useState('');
  const [cropTarget, setCropTarget] = useState(null);
  const [pasteTarget, setPasteTarget] = useState('main');

  const fileInputRef = useRef(null);
  const backFileInputRef = useRef(null);
  const rawImageSourceRef = useRef(null);
  const rawBackSourceRef = useRef(null);
  const handledPasteRef = useRef(new WeakSet());
  const processingLockRef = useRef(false);
  const backProcessingLockRef = useRef(false);

  // Auto-suggest appropriate default seasons while user hasn't manually overridden them
  useEffect(() => {
    if (seasonsManuallyEditedRef.current) return;
    setSeasons(
      inferDefaultSeasons({
        brand,
        name,
        category,
        sub_category: subCategory,
        fit,
        tempRange,
        tags: tagsText
          .split(/[,，、/#]+/)
          .map((t) => t.trim())
          .filter(Boolean),
      })
    );
  }, [brand, name, category, subCategory, fit, tempRange, tagsText]);

  const runVisionAutoFill = useCallback(
    async (imageSource, { manualTrigger = false } = {}) => {
      if (!imageSource) return;
      if (isOffline) {
        if (manualTrigger) {
          onNotify('離線中暫不可用 AI 辨識填表', 'info');
        }
        return;
      }
      if (!geminiApiKey?.trim()) {
        if (manualTrigger) {
          onNotify('請先於右側「AI 造型師 → API 設定」填寫 Gemini API Key', 'error');
        }
        return;
      }
      setVisionLoading(true);
      setImageError('');
      try {
        const meta = await recognizeGarmentMetadataWithGemini({
          apiKey: geminiApiKey,
          model: geminiModel,
          liteModel: geminiLiteModel,
          thinkingLevel: geminiThinkingLevel,
          imageDataUrl: imageSource,
          productUrl,
        });
        if (meta.brand) setBrand(meta.brand);
        if (meta.name) setName(meta.name);
        if (meta.category) {
          setCategory(meta.category);
          if (meta.sub_category && isValidSubCategory(meta.category, meta.sub_category)) {
            setSubCategory(meta.sub_category);
          } else {
            setSubCategory(inferSubCategoryForMain(meta.category, meta));
          }
        }
        if (meta.color) setColor(meta.color);
        if (meta.tempRange) setTempRange(meta.tempRange);
        if (meta.fit) setFit(meta.fit);
        if (meta.tags?.length) setTagsText(meta.tags.join(', '));
        if (meta.collarAnchor) setCollarAnchor(meta.collarAnchor);
        if (meta.shoulderWidthRatio) setShoulderWidthRatio(meta.shoulderWidthRatio);
        setImageNote('✨ Gemini Vision 已自動辨識並填滿單品資料與領口座標！');
        onNotify('✨ Gemini Vision 已自動看圖填表並標記領口座標！');
      } catch (err) {
        const errMsg = err?.message || '請檢查 Gemini API Key 或網絡連線';
        if (manualTrigger) {
          setImageError(`AI 辨識填表失敗：${errMsg}`);
          onNotify(`⚠️ AI 辨識填表失敗：${errMsg}`, 'error');
        } else {
          setImageNote(`已保留完整原圖（AI 辨識略過：${errMsg}）`);
        }
      } finally {
        setVisionLoading(false);
      }
    },
    [geminiApiKey, geminiModel, geminiLiteModel, geminiThinkingLevel, isOffline, onNotify, productUrl]
  );

  // Unified upload/paste flow: always keeps full intact `originalImage` first (no forced auto-cutout)
  const handleProcessBlobOrFile = useCallback(
    async (fileOrBlob) => {
      if (!fileOrBlob || processingLockRef.current) return;
      processingLockRef.current = true;
      rawImageSourceRef.current = fileOrBlob;

      setImageProcessing(true);
      setImageError('');
      setImageNote('');
      setBgProgressText('正在載入完整原圖...');

      try {
        const { dataUrl } = await processMainGarmentImage(fileOrBlob, {
          removeBackground: false,
          autoTrim: false,
          maxSize: 960,
        });

        setOriginalImage(dataUrl);
        setMainImage(dataUrl);
        setImageNote(
          isOffline
            ? '🖼️ 離線暫存原圖（恢復連線後自動同步上傳至雲端）'
            : '🖼️ 已載入完整原圖；如需透明底可點擊下方「✂️ 去背」或「📐 剪裁 / 放大」'
        );

        // Upload intact original to Supabase Storage in background if connected
        if (isSupabaseConfigured && !isOffline) {
          uploadDataUrlToSupabaseStorage(dataUrl, 'orig-new-item', profileId).then((res) => {
            if (res.uploaded && res.url) {
              setOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
              setMainImage((prev) => (prev === dataUrl ? res.url : prev));
            }
          });
        }

        // Automatically run Gemini Vision photo-to-form recognition if API Key is configured and online
        if (!isOffline && geminiApiKey?.trim()) {
          runVisionAutoFill(dataUrl, { manualTrigger: false });
        }
      } catch (err) {
        const errMsg = err?.message || '未知錯誤，請檢查圖片格式';
        setImageError(`載入圖片失敗：${errMsg}`);
        setImageNote('');
        onNotify(`⚠️ 載入圖片失敗：${errMsg}`, 'error');
      } finally {
        processingLockRef.current = false;
        setImageProcessing(false);
        setBgProgressText('');
      }
    },
    [geminiApiKey, isOffline, onNotify, profileId, runVisionAutoFill]
  );

  // On-demand manual background removal button: "✂️ 去背"
  // Always operates on `originalImage` (or latest cropped original) to avoid cumulative over-cutting
  const handleManualRemoveBg = useCallback(async () => {
    const source = rawImageSourceRef.current || originalImage || mainImage;
    if (!source || processingLockRef.current) return;
    processingLockRef.current = true;
    setImageProcessing(true);
    setImageError('');
    setBgProgressText('去背中... 準備圖片與 AI 去背引擎');

    try {
      const { dataUrl, trimmed } = await removeBackgroundWithImgly(source, {
        autoTrim: true,
        onProgress: (msg) => setBgProgressText(msg),
      });
      setMainImage(dataUrl);
      setImageNote(
        trimmed
          ? '✅ 去背成功，已輸出透明底 PNG（若細節被切走可點「🖼️ 還原原圖」）'
          : '✅ 去背成功，已輸出透明底 PNG'
      );
      onNotify('✂️ 去背完成，已轉換為透明底 PNG！');

      if (isSupabaseConfigured) {
        uploadDataUrlToSupabaseStorage(dataUrl, 'cutout-new-item', profileId).then((res) => {
          if (res.uploaded && res.url) {
            setMainImage((prev) => (prev === dataUrl ? res.url : prev));
          }
        });
      }
    } catch (err) {
      const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗，請稍後再試';
      setImageError(`去背失敗：${errMsg}`);
      onNotify(`⚠️ 去背失敗：${errMsg}`, 'error');
    } finally {
      processingLockRef.current = false;
      setImageProcessing(false);
      setBgProgressText('');
    }
  }, [mainImage, onNotify, originalImage, profileId]);

  // One-click restore button: "🖼️ 還原原圖"
  const handleRestoreOriginal = useCallback(() => {
    if (!originalImage || processingLockRef.current) return;
    setMainImage(originalImage);
    setImageError('');
    setImageNote('🖼️ 已還原為未去背的完整原圖');
    onNotify('🖼️ 已還原為未去背的完整原圖！');
  }, [onNotify, originalImage]);

  // Apply crop from ImageCropModal (supports both 'main' and 'back', always updating originalImage/backOriginalImage)
  const handleApplyCrop = useCallback(
    async ({ mode, dataUrl: croppedDataUrl, blob: croppedBlob, trimmed }) => {
      const target = cropTarget || 'main';
      setCropTarget(null);

      if (target === 'back') {
        rawBackSourceRef.current = croppedBlob;
        setBackOriginalImage(croppedDataUrl);
        setBackImage(croppedDataUrl);
        setBackImageError('');

        if (mode === 'cropOnly') {
          setBackImageNote(
            trimmed
              ? '📐 已套用剪裁並更新背面原圖（已自動裁切多餘白邊）'
              : '📐 已套用剪裁並更新背面原圖'
          );
          onNotify('📐 已套用剪裁並更新為第 2 張相（背面圖）！');

          if (isSupabaseConfigured) {
            uploadDataUrlToSupabaseStorage(croppedDataUrl, 'back-orig-cropped-new', profileId).then(
              (res) => {
                if (res.uploaded && res.url) {
                  setBackOriginalImage((prev) => (prev === croppedDataUrl ? res.url : prev));
                  setBackImage((prev) => (prev === croppedDataUrl ? res.url : prev));
                }
              }
            );
          }
          return;
        }

        if (backProcessingLockRef.current) return;
        backProcessingLockRef.current = true;
        setBackImageProcessing(true);
        setBackBgProgressText('去背中... 對剪裁後的背面圖執行 AI 透明去背');

        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(croppedDataUrl, 'back-orig-cropped-new', profileId).then(
            (res) => {
              if (res.uploaded && res.url) {
                setBackOriginalImage((prev) => (prev === croppedDataUrl ? res.url : prev));
              }
            }
          );
        }

        try {
          const bgRes = await removeBackgroundWithImgly(croppedBlob, {
            autoTrim: true,
            onProgress: (msg) => setBackBgProgressText(msg),
          });
          setBackImage(bgRes.dataUrl);
          setBackImageNote('✅ 背面圖已完成剪裁與 AI 去背（透明底 PNG，可隨時「🖼️ 還原原圖」）');
          onNotify('✂️ 背面圖已完成剪裁並去背為透明底 PNG！');

          if (isSupabaseConfigured) {
            uploadDataUrlToSupabaseStorage(bgRes.dataUrl, 'back-cutout-cropped-new', profileId).then(
              (res) => {
                if (res.uploaded && res.url) {
                  setBackImage((prev) => (prev === bgRes.dataUrl ? res.url : prev));
                }
              }
            );
          }
        } catch (err) {
          const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗';
          setBackImageError(`已套用剪裁，但去背失敗：${errMsg}`);
          onNotify(`⚠️ 背面圖剪裁已套用，但去背失敗：${errMsg}`, 'error');
        } finally {
          backProcessingLockRef.current = false;
          setBackImageProcessing(false);
          setBackBgProgressText('');
        }
        return;
      }

      rawImageSourceRef.current = croppedBlob;
      setOriginalImage(croppedDataUrl);
      setMainImage(croppedDataUrl);
      setImageError('');

      if (mode === 'cropOnly') {
        setImageNote(
          trimmed
            ? '📐 已套用剪裁並更新為最新原圖（已自動裁切多餘白邊）'
            : '📐 已套用剪裁並更新為最新原圖'
        );
        onNotify('📐 已套用剪裁並更新為主圖！');

        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(croppedDataUrl, 'orig-cropped-new', profileId).then(
            (res) => {
              if (res.uploaded && res.url) {
                setOriginalImage((prev) => (prev === croppedDataUrl ? res.url : prev));
                setMainImage((prev) => (prev === croppedDataUrl ? res.url : prev));
              }
            }
          );
        }
        return;
      }

      // mode === 'cropAndRemoveBg' -> keep cropped image as `originalImage`, then remove background
      if (processingLockRef.current) return;
      processingLockRef.current = true;
      setImageProcessing(true);
      setBgProgressText('去背中... 對剪裁後的圖片執行 AI 透明去背');

      if (isSupabaseConfigured) {
        uploadDataUrlToSupabaseStorage(croppedDataUrl, 'orig-cropped-new', profileId).then(
          (res) => {
            if (res.uploaded && res.url) {
              setOriginalImage((prev) => (prev === croppedDataUrl ? res.url : prev));
            }
          }
        );
      }

      try {
        const bgRes = await removeBackgroundWithImgly(croppedBlob, {
          autoTrim: true,
          onProgress: (msg) => setBgProgressText(msg),
        });
        setMainImage(bgRes.dataUrl);
        setImageNote('✅ 已完成剪裁與 AI 去背（透明底 PNG，可隨時按「🖼️ 還原原圖」）');
        onNotify('✂️ 已完成剪裁並去背為透明底 PNG！');

        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(bgRes.dataUrl, 'cutout-cropped-new', profileId).then(
            (res) => {
              if (res.uploaded && res.url) {
                setMainImage((prev) => (prev === bgRes.dataUrl ? res.url : prev));
              }
            }
          );
        }
      } catch (err) {
        const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗';
        setImageError(`已套用剪裁，但去背失敗：${errMsg}`);
        onNotify(`⚠️ 剪裁已套用，但去背失敗：${errMsg}`, 'error');
      } finally {
        processingLockRef.current = false;
        setImageProcessing(false);
        setBgProgressText('');
      }
    },
    [cropTarget, onNotify, profileId]
  );

  // Back image upload / paste / URL loader
  const handleProcessBackSource = useCallback(
    async (src) => {
      if (!src || backProcessingLockRef.current) return;
      backProcessingLockRef.current = true;
      setBackImageProcessing(true);
      setBackImageError('');
      setBackImageNote('');
      setBackBgProgressText('正在載入第 2 張相（背面圖）...');

      const isHttpUrl = typeof src === 'string' && /^https?:\/\//i.test(src.trim());

      try {
        if (isHttpUrl) {
          const cleanUrl = src.trim();
          try {
            const { dataUrl } = await processMainGarmentImage(cleanUrl, {
              removeBackground: false,
              autoTrim: false,
              maxSize: 960,
            });
            rawBackSourceRef.current = null;
            setBackOriginalImage(dataUrl);
            setBackImage(dataUrl);
            setBackImageNote('🖼️ 已載入背面圖連結；可點擊「✂️ 去背」或「📐 剪裁 / 放大」');
            if (isSupabaseConfigured) {
              uploadDataUrlToSupabaseStorage(dataUrl, 'back-orig-new-item', profileId).then(
                (res) => {
                  if (res.uploaded && res.url) {
                    setBackOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
                    setBackImage((prev) => (prev === dataUrl ? res.url : prev));
                  }
                }
              );
            }
          } catch {
            // Fallback for remote image URLs without CORS canvas access: verify load and store URL directly
            await new Promise((resolve, reject) => {
              const testImg = new Image();
              testImg.onload = () => resolve();
              testImg.onerror = () => reject(new Error('無法載入該圖片連結，請確認網址有效'));
              testImg.src = cleanUrl;
            });
            rawBackSourceRef.current = null;
            setBackOriginalImage(cleanUrl);
            setBackImage(cleanUrl);
            setBackImageNote('🔗 已載入外部背面圖連結（若需瀏覽器去背／剪裁，建議改用截圖貼上或上傳檔案）');
          }
          onNotify('🖼️ 已加入第 2 張相（背面圖）！');
          return;
        }

        rawBackSourceRef.current = src;
        const { dataUrl } = await processMainGarmentImage(src, {
          removeBackground: false,
          autoTrim: false,
          maxSize: 960,
        });
        setBackOriginalImage(dataUrl);
        setBackImage(dataUrl);
        setBackImageNote('🖼️ 已載入背面完整原圖；如需透明底可點擊「✂️ 去背」或「📐 剪裁 / 放大」');
        onNotify('🖼️ 已加入第 2 張相（背面圖）！');

        if (isSupabaseConfigured) {
          uploadDataUrlToSupabaseStorage(dataUrl, 'back-orig-new-item', profileId).then((res) => {
            if (res.uploaded && res.url) {
              setBackOriginalImage((prev) => (prev === dataUrl ? res.url : prev));
              setBackImage((prev) => (prev === dataUrl ? res.url : prev));
            }
          });
        }
      } catch (err) {
        const errMsg = err?.message || '未知錯誤，請檢查圖片格式或連結';
        setBackImageError(`載入背面圖失敗：${errMsg}`);
        onNotify(`⚠️ 載入背面圖失敗：${errMsg}`, 'error');
      } finally {
        backProcessingLockRef.current = false;
        setBackImageProcessing(false);
        setBackBgProgressText('');
      }
    },
    [onNotify, profileId]
  );

  const handleBackRemoveBg = useCallback(async () => {
    const source = rawBackSourceRef.current || backOriginalImage || backImage;
    if (!source || backProcessingLockRef.current) return;
    backProcessingLockRef.current = true;
    setBackImageProcessing(true);
    setBackImageError('');
    setBackBgProgressText('去背中... 準備背面圖片與 AI 去背引擎');

    try {
      const { dataUrl, trimmed } = await removeBackgroundWithImgly(source, {
        autoTrim: true,
        onProgress: (msg) => setBackBgProgressText(msg),
      });
      setBackImage(dataUrl);
      setBackImageNote(
        trimmed
          ? '✅ 背面圖去背成功，已輸出透明底 PNG（可隨時「🖼️ 還原原圖」）'
          : '✅ 背面圖去背成功，已輸出透明底 PNG'
      );
      onNotify('✂️ 背面圖去背完成，已轉換為透明底 PNG！');

      if (isSupabaseConfigured) {
        uploadDataUrlToSupabaseStorage(dataUrl, 'back-cutout-new-item', profileId).then((res) => {
          if (res.uploaded && res.url) {
            setBackImage((prev) => (prev === dataUrl ? res.url : prev));
          }
        });
      }
    } catch (err) {
      const errMsg = err?.message || '瀏覽器端 AI 去背執行失敗，請稍後再試';
      setBackImageError(`背面圖去背失敗：${errMsg}`);
      onNotify(`⚠️ 背面圖去背失敗：${errMsg}`, 'error');
    } finally {
      backProcessingLockRef.current = false;
      setBackImageProcessing(false);
      setBackBgProgressText('');
    }
  }, [backImage, backOriginalImage, onNotify, profileId]);

  const handleBackRestoreOriginal = useCallback(() => {
    if (!backOriginalImage || backProcessingLockRef.current) return;
    setBackImage(backOriginalImage);
    setBackImageError('');
    setBackImageNote('🖼️ 背面圖已還原為未去背的完整原圖');
    onNotify('🖼️ 背面圖已還原為完整原圖！');
  }, [backOriginalImage, onNotify]);

  const handleBackUrlLoad = async () => {
    const url = backUrlInput.trim();
    if (!url) {
      onNotify('請先貼上背面圖圖片網址', 'error');
      return;
    }
    await handleProcessBackSource(url);
    setBackUrlInput('');
  };

  const handleSwapFrontBack = () => {
    if (!mainImage && !backImage) return;
    const prevMain = mainImage;
    const prevOrig = originalImage;
    const prevRawMain = rawImageSourceRef.current;

    setMainImage(backImage);
    setOriginalImage(backOriginalImage || backImage);
    rawImageSourceRef.current = rawBackSourceRef.current;

    setBackImage(prevMain);
    setBackOriginalImage(prevOrig || prevMain);
    rawBackSourceRef.current = prevRawMain;

    setCollarAnchor(null);
    setShoulderWidthRatio(null);
    setImageError('');
    setBackImageError('');
    onNotify('⇄ 已對調正面主圖與第 2 張相（背面圖）！');
  };

  // Unified paste event handler (wired to BOTH dialog onPaste and window paste with deduplication)
  const handlePasteEvent = useCallback(
    (e) => {
      if (cropTarget) return;
      const nativeEvt = e?.nativeEvent || e;
      if (nativeEvt && handledPasteRef.current.has(nativeEvt)) return;

      const blob = extractImageBlobFromClipboard(e);
      if (!blob) return;

      if (nativeEvt) handledPasteRef.current.add(nativeEvt);
      e.preventDefault();
      if (pasteTarget === 'back') {
        handleProcessBackSource(blob);
      } else {
        handleProcessBlobOrFile(blob);
      }
    },
    [cropTarget, handleProcessBackSource, handleProcessBlobOrFile, pasteTarget]
  );

  // Support Ctrl + V / Cmd + V screenshot paste anywhere while AddItemModal is open
  useEffect(() => {
    window.addEventListener('paste', handlePasteEvent);
    return () => window.removeEventListener('paste', handlePasteEvent);
  }, [handlePasteEvent]);

  const handleParseText = () => {
    const res = parseQuickImportText(quickText);
    if (!res.ok) {
      setParseMsg({ type: 'error', text: res.error });
      return;
    }
    const d = res.data;
    if (d.brand) setBrand(d.brand);
    if (d.name) setName(d.name);
    if (d.category) {
      setCategory(d.category);
      if (d.sub_category && isValidSubCategory(d.category, d.sub_category)) {
        setSubCategory(d.sub_category);
      } else {
        setSubCategory(inferSubCategoryForMain(d.category, d));
      }
    }
    if (d.color) setColor(d.color);
    if (d.material) setMaterial(d.material);
    if (d.thickness) setThickness(d.thickness);
    if (typeof d.noBeltRequired === 'boolean') {
      setNoBeltRequired(d.noBeltRequired);
    }
    if (d.tempRange) setTempRange(d.tempRange);
    if (d.fit) setFit(d.fit);
    if (d.tags.length > 0) setTagsText(d.tags.join(', '));
    if (d.productUrl) setProductUrl(d.productUrl);

    setParseMsg({
      type: 'success',
      text: `已成功解析並自動填入 ${res.matchedFields} 個欄位！`,
    });
  };

  const handleCopySample = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SAMPLE_PASTE);
      } else {
        const ta = document.createElement('textarea');
        ta.value = SAMPLE_PASTE;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onNotify?.('已複製快速入庫範例格式');
    } catch {
      onNotify?.('複製失敗，請檢查瀏覽器剪貼簿權限', 'error');
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessBlobOrFile(file);
    e.target.value = '';
  };

  const handleBackImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessBackSource(file);
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('請輸入單品名稱', 'error');
      return;
    }

    const tags = tagsText
      .split(/[,，、/#]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const resolvedSub = isValidSubCategory(category, subCategory)
      ? subCategory
      : inferSubCategoryForMain(category, { brand, name, fit, tags });

    const nextCode = generateNextItemCode(existingItems, category);
    const resolvedMaterial =
      material.trim() ||
      inferDefaultMaterial({ brand, name, category, sub_category: resolvedSub, fit, tempRange, tags });
    const resolvedThickness =
      thickness.trim() ||
      inferDefaultThickness({ brand, name, category, sub_category: resolvedSub, fit, tempRange, tags });

    const resolvedNoBeltRequired =
      isPantsItem({ category, sub_category: resolvedSub }) && Boolean(noBeltRequired);

    const newItem = {
      id: `item-${Date.now()}`,
      item_code: nextCode,
      brand: brand.trim(),
      name: name.trim(),
      category,
      sub_category: resolvedSub,
      color: color.trim() || '未指定',
      tempRange: tempRange.trim() || '全年',
      fit: fit.trim() || '標準',
      material: resolvedMaterial,
      thickness: resolvedThickness,
      noBeltRequired: resolvedNoBeltRequired,
      reserved_note: reservedNote.trim(),
      reserved_date: reservedDate.trim(),
      tags: tags.length > 0 ? tags : ['韓系日常'],
      seasons:
        seasons.length > 0
          ? seasons
          : inferDefaultSeasons({
              brand,
              name,
              category,
              sub_category: resolvedSub,
              fit,
              tempRange,
              tags,
            }),
      ...(wardrobeBin ? { wardrobeBin } : {}),
      productUrl: productUrl.trim(),
      mainImage,
      ...(originalImage || mainImage ? { originalImage: originalImage || mainImage } : {}),
      ...(backImage ? { backImage } : {}),
      ...(backOriginalImage || backImage
        ? { backOriginalImage: backOriginalImage || backImage }
        : {}),
      inspoImages: [],
      createdAt: Date.now(),
      ...(collarAnchor ? { collarAnchor } : {}),
      ...(shoulderWidthRatio ? { shoulderWidthRatio } : {}),
    };

    onAddItem(newItem);
    onClose();
  };

  const effectiveWardrobeBin =
    wardrobeBin ||
    inferDefaultWardrobeBin({
      brand,
      name,
      category,
      sub_category: subCategory,
      fit,
      tempRange,
      tags: tagsText
        .split(/[,，、/#]+/)
        .map((t) => t.trim())
        .filter(Boolean),
    });

  const previewItem = {
    id: 'preview',
    brand,
    name: name || '新單品',
    category,
    sub_category: subCategory,
    color: color || '米白',
    tags: [],
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/55 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto overflow-x-hidden"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="新增衣櫃單品"
        onClick={(e) => e.stopPropagation()}
        onPaste={handlePasteEvent}
        className="w-full max-w-full sm:max-w-2xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[90dvh] md:max-h-[92vh] flex flex-col overflow-hidden animate-editorial-in"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0 w-full max-w-full overflow-hidden">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[9.5px] tracking-[0.14em] text-[#9A5B32] break-words">
              單品入庫 // 支援 CTRL + V 貼圖及 AI 自動填表
            </p>
            <h3 className="text-base font-bold text-[#18181B] truncate">新增衣櫃單品</h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              新增或更新衣櫃單品資料
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉新增單品視窗"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Shell with Fixed Footer + Independently Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col w-full max-w-full overflow-hidden">
          <div className="flex-1 min-h-0 w-full max-w-full overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain p-4 sm:p-5 space-y-5">
          {/* AI Quick Text Import Box */}
          <div className="bg-white border border-[#9A5B32]/40 p-3.5 space-y-2 min-w-0 w-full max-w-full overflow-hidden">
            <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                <span className="text-xs font-bold text-[#18181B] break-words">
                  AI 快速匯入文字框（或直接按 Ctrl + V 貼圖由 Gemini Vision 自動填表）
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopySample}
                  className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[#52525B] hover:text-[#18181B] hover:underline shrink-0"
                >
                  <Copy className="w-3 h-3 shrink-0" />
                  <span>複製範例</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickText(SAMPLE_PASTE)}
                  className="text-[10.5px] font-mono text-[#9A5B32] hover:underline shrink-0"
                >
                  填入範例格式
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder={SAMPLE_PASTE}
              className="w-full min-w-0 max-w-full p-2 text-xs bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono leading-relaxed"
            />
            <p className="text-[10px] text-[#71717A] leading-snug">
              支援欄位：品牌｜名稱｜主分類｜細分類｜顏色｜物料（材質／面料）｜厚薄（薄／中／厚，自動對齊薄款・適中・厚款）｜適溫｜版型｜標籤｜連結
            </p>
            <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
              <div className="text-[11px] min-w-0 break-words">
                {parseMsg && (
                  <span
                    className={`inline-flex items-center gap-1 ${
                      parseMsg.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {parseMsg.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    <span className="break-words">{parseMsg.text}</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleParseText}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#9A5B32] hover:bg-[#18181B] text-white text-xs font-semibold transition-colors shrink-0"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>一鍵解析填入</span>
              </button>
            </div>
          </div>

          {/* Image Upload + Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 min-w-0 w-full">
            {/* Left: Main Image Uploader + Back Image (2nd photo) + Ctrl+V + BG Removal */}
            <div className="sm:col-span-5 flex flex-col gap-2.5 min-w-0 w-full max-w-full">
              <div
                tabIndex={0}
                onClick={() => setPasteTarget('main')}
                onFocus={() => setPasteTarget('main')}
                className={`aspect-square border relative flex items-center justify-center p-4 overflow-hidden cursor-pointer transition-all outline-none ${
                  pasteTarget === 'main'
                    ? 'border-[#9A5B32] ring-2 ring-[#9A5B32]/25'
                    : 'border-[#E2DFD7] hover:border-[#18181B]/40'
                }`}
                style={
                  mainImage
                    ? {
                        backgroundColor: '#FFFFFF',
                        backgroundImage:
                          'linear-gradient(45deg, #F0EDE6 25%, transparent 25%), linear-gradient(-45deg, #F0EDE6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F0EDE6 75%), linear-gradient(-45deg, transparent 75%, #F0EDE6 75%)',
                        backgroundSize: '16px 16px',
                        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      }
                    : { backgroundColor: '#FFFFFF' }
                }
              >
                <span
                  className={`absolute top-2 left-2 z-10 px-1.5 py-0.5 text-[9.5px] font-mono border ${
                    pasteTarget === 'main'
                      ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                      : 'bg-white/90 text-[#52525B] border-[#E2DFD7]'
                  }`}
                >
                  正面主圖{pasteTarget === 'main' ? ' · 貼圖目標' : ''}
                </span>
                {mainImage ? (
                  <>
                    <img
                      src={mainImage}
                      alt="主圖預覽"
                      className="max-w-full max-h-full object-contain drop-shadow-sm"
                    />
                    {!imageProcessing && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          rawImageSourceRef.current = null;
                          setMainImage('');
                          setOriginalImage('');
                          setCollarAnchor(null);
                          setShoulderWidthRatio(null);
                          setImageNote('');
                          setImageError('');
                        }}
                        title="移除圖片，改用極簡插畫"
                        className="absolute top-2 right-2 p-1 bg-white/95 border border-[#E2DFD7] text-[#52525B] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!imageProcessing && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-white/90 border border-[#E2DFD7] text-[9px] font-mono text-[#52525B]">
                        {originalImage && mainImage !== originalImage ? '透明底 PNG' : '完整原圖'}
                      </span>
                    )}
                    {collarAnchor && !imageProcessing && (
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 bg-white/90 border border-[#9A5B32]/40 text-[9.5px] font-mono text-[#9A5B32]">
                        <Crosshair className="w-3 h-3" />
                        已認領口座標
                      </span>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-center">
                    <GarmentIllustration item={previewItem} className="w-3/4 h-3/4 opacity-90" />
                    <span className="font-mono text-[9.5px] text-[#9A5B32] mt-1 inline-flex items-center gap-1">
                      <ClipboardPaste className="w-3 h-3" />
                      支援直接按 Ctrl / Cmd + V 貼圖
                    </span>
                  </div>
                )}

                {/* Prominent "去背中..." Overlay */}
                {imageProcessing && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="absolute inset-0 z-20 bg-[#18181B]/78 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white p-4 text-center"
                  >
                    <Loader2 className="w-7 h-7 animate-spin text-[#D8B296]" />
                    <span className="text-xs font-bold tracking-wider">
                      {bgProgressText?.includes('去背') ? '✂️ 去背中...' : '🖼️ 處理圖片中...'}
                    </span>
                    <span className="text-[10.5px] text-[#E4E4E7] leading-snug max-w-[90%]">
                      {bgProgressText || '正在處理圖片...'}
                    </span>
                  </div>
                )}

                {visionLoading && !imageProcessing && (
                  <div className="absolute inset-0 z-20 bg-[#18181B]/70 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-white p-3 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#D8B296]" />
                    <span className="text-[11px] font-semibold">
                      Gemini Vision 辨識衣物與領口座標中...
                    </span>
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
              />

              {/* Unified Studio Image Controls (Identical across Add & Edit Modals) */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPasteTarget('main');
                    fileInputRef.current?.click();
                  }}
                  disabled={imageProcessing || visionLoading}
                  className="w-full py-2 px-2.5 bg-white border border-[#18181B] hover:bg-[#18181B] hover:text-white disabled:opacity-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span>{mainImage ? '更換主圖' : '上傳 / Ctrl+V'}</span>
                </button>

                {mainImage && (
                  <>
                    <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                      <button
                        type="button"
                        onClick={() =>
                          runVisionAutoFill(originalImage || mainImage, { manualTrigger: true })
                        }
                        disabled={imageProcessing || visionLoading || isOffline}
                        title={
                          isOffline
                            ? '離線中暫不可用 AI 辨識填表'
                            : '由 Gemini Vision 看圖自動辨識並填入單品資料'
                        }
                        className="min-w-0 truncate py-1.5 px-2 bg-[#F4EAE2] hover:bg-[#9A5B32] disabled:opacity-50 text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-xs font-semibold transition-colors"
                      >
                        {isOffline ? '✨ 離線暫停' : '✨ AI 辨識填表'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setCropTarget('main')}
                        disabled={imageProcessing || visionLoading}
                        title="基於最新原圖自由框選單件衣物、縮放微調位置並裁切"
                        className="min-w-0 truncate py-1.5 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-50 text-[#18181B] border border-[#18181B]/30 hover:border-[#9A5B32] text-xs font-semibold transition-colors"
                      >
                        📐 剪裁 / 放大
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                      <button
                        type="button"
                        onClick={handleManualRemoveBg}
                        disabled={imageProcessing || visionLoading}
                        title="基於完整原圖以瀏覽器 AI 去背並輸出透明底 PNG"
                        className="min-w-0 truncate py-1.5 px-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                      >
                        ✂️ 去背
                      </button>

                      <button
                        type="button"
                        onClick={handleRestoreOriginal}
                        disabled={
                          imageProcessing ||
                          visionLoading ||
                          !originalImage ||
                          mainImage === originalImage
                        }
                        title={
                          !originalImage || mainImage === originalImage
                            ? '目前顯示的已是未去背原圖'
                            : '一鍵恢復為未去背的完整原圖'
                        }
                        className="min-w-0 truncate py-1.5 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-40 text-[#18181B] border border-[#D8D4CB] hover:border-[#18181B] text-xs font-semibold transition-colors"
                      >
                        🖼️ 還原原圖
                      </button>
                    </div>
                  </>
                )}
              </div>

              {imageError && (
                <div
                  role="alert"
                  className="flex items-start gap-1.5 px-2.5 py-2 bg-red-50 border border-red-200 text-[10.5px] text-red-700 leading-snug min-w-0"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="min-w-0 break-words">{imageError}</span>
                </div>
              )}

              {imageNote && (
                <p className="text-[10.5px] text-[#9A5B32] leading-snug break-words">{imageNote}</p>
              )}

              {/* Optional 2nd Photo / Back Image Section */}
              <div
                tabIndex={0}
                onClick={() => setPasteTarget('back')}
                onFocus={() => setPasteTarget('back')}
                className={`mt-1 bg-white border p-2.5 space-y-2 transition-all cursor-pointer outline-none min-w-0 w-full max-w-full overflow-hidden ${
                  pasteTarget === 'back'
                    ? 'border-[#9A5B32] ring-2 ring-[#9A5B32]/25'
                    : 'border-[#E2DFD7] hover:border-[#18181B]/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                  <span className="text-[11px] font-bold text-[#18181B] min-w-0">
                    第 2 張相／背面圖（選填）
                  </span>
                  <div className="flex items-center gap-1 flex-wrap shrink-0">
                    {pasteTarget === 'back' && (
                      <span className="px-1.5 py-0.5 bg-[#9A5B32] text-white font-mono text-[9px] whitespace-nowrap">
                        🎯 貼圖目標
                      </span>
                    )}
                    {(mainImage || backImage) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSwapFrontBack();
                        }}
                        disabled={imageProcessing || backImageProcessing}
                        title="一鍵對調正面主圖與背面圖"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F6F5F2] hover:bg-[#18181B] hover:text-white border border-[#D8D4CB] text-[10px] font-semibold text-[#18181B] transition-colors whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5 shrink-0" />
                        <span>前後對調</span>
                      </button>
                    )}
                  </div>
                </div>

                <input
                  ref={backFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleBackImageUpload}
                />

                {backImage ? (
                  <div className="space-y-1.5 min-w-0">
                    <div
                      className="relative aspect-[4/3] border border-[#E2DFD7] flex items-center justify-center p-2 overflow-hidden"
                      style={{
                        backgroundColor: '#FFFFFF',
                        backgroundImage:
                          'linear-gradient(45deg, #F0EDE6 25%, transparent 25%), linear-gradient(-45deg, #F0EDE6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F0EDE6 75%), linear-gradient(-45deg, transparent 75%, #F0EDE6 75%)',
                        backgroundSize: '14px 14px',
                        backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
                      }}
                    >
                      <img
                        src={backImage}
                        alt="背面圖預覽"
                        className="max-w-full max-h-full object-contain drop-shadow-sm"
                      />
                      {!backImageProcessing && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            rawBackSourceRef.current = null;
                            setBackImage('');
                            setBackOriginalImage('');
                            setBackImageNote('');
                            setBackImageError('');
                          }}
                          title="刪除第 2 張相（背面圖）"
                          className="absolute top-1.5 right-1.5 p-1 bg-white/95 border border-[#E2DFD7] text-[#52525B] hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                      {!backImageProcessing && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-white/90 border border-[#E2DFD7] text-[9px] font-mono text-[#52525B]">
                          {backOriginalImage && backImage !== backOriginalImage
                            ? '透明底 PNG'
                            : '背面圖'}
                        </span>
                      )}

                      {backImageProcessing && (
                        <div className="absolute inset-0 z-20 bg-[#18181B]/78 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 text-white p-2 text-center">
                          <Loader2 className="w-5 h-5 animate-spin text-[#D8B296]" />
                          <span className="text-[10px] font-semibold">
                            {backBgProgressText || '處理背面圖中...'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPasteTarget('back');
                          backFileInputRef.current?.click();
                        }}
                        disabled={backImageProcessing}
                        className="min-w-0 truncate py-1 px-2 bg-white hover:bg-[#18181B] hover:text-white border border-[#18181B]/30 text-[11px] font-medium transition-colors"
                      >
                        更換背面圖
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCropTarget('back');
                        }}
                        disabled={backImageProcessing}
                        className="min-w-0 truncate py-1 px-2 bg-white hover:bg-[#F4EAE2] border border-[#18181B]/30 text-[11px] font-semibold transition-colors"
                      >
                        📐 剪裁 / 放大
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBackRemoveBg();
                        }}
                        disabled={backImageProcessing}
                        className="min-w-0 truncate py-1 px-2 bg-[#18181B] hover:bg-[#9A5B32] text-white text-[11px] font-semibold transition-colors"
                      >
                        ✂️ 去背
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBackRestoreOriginal();
                        }}
                        disabled={
                          backImageProcessing ||
                          !backOriginalImage ||
                          backImage === backOriginalImage
                        }
                        className="min-w-0 truncate py-1 px-2 bg-white hover:bg-[#F4EAE2] disabled:opacity-40 border border-[#D8D4CB] text-[11px] font-semibold transition-colors"
                      >
                        🖼️ 還原原圖
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPasteTarget('back');
                      backFileInputRef.current?.click();
                    }}
                    disabled={backImageProcessing}
                    className="w-full min-w-0 max-w-full py-2 px-2 bg-[#FAF9F6] hover:bg-[#18181B] hover:text-white border border-dashed border-[#D8D4CB] text-[11px] font-medium text-[#52525B] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {backImageProcessing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">上傳／點此後 Ctrl+V 貼上背面圖</span>
                  </button>
                )}

                {/* Paste / input back image URL */}
                <div className="flex items-center gap-1 min-w-0 w-full" onClick={(e) => e.stopPropagation()}>
                  <div className="relative flex-1 min-w-0">
                    <Link2 className="w-3 h-3 text-[#71717A] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      value={backUrlInput}
                      onChange={(e) => setBackUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleBackUrlLoad();
                        }
                      }}
                      placeholder="貼上背面圖圖片連結 URL"
                      className="w-full min-w-0 max-w-full pl-6 pr-2 py-1 bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-[10.5px] font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleBackUrlLoad}
                    disabled={backImageProcessing || !backUrlInput.trim()}
                    className="px-2 py-1 bg-white hover:bg-[#18181B] hover:text-white disabled:opacity-40 border border-[#D8D4CB] text-[10.5px] font-semibold shrink-0 transition-colors"
                  >
                    載入
                  </button>
                </div>

                {backImageError && (
                  <p className="text-[10px] text-red-600 leading-snug break-words">{backImageError}</p>
                )}
                {backImageNote && (
                  <p className="text-[10px] text-[#9A5B32] leading-snug break-words">{backImageNote}</p>
                )}
              </div>
            </div>

            {/* Right: Metadata Fields */}
            <div className="sm:col-span-7 space-y-3 min-w-0 w-full max-w-full">
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  品牌 / 公司（選填）
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Adidas, Musinsa Standard, DRAW FIT..."
                  className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  單品名稱 *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例：黑色 Oversize 西裝褸"
                  className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              {/* Linked 2-Tier Category Dropdowns */}
              <div className="grid grid-cols-2 gap-2.5 min-w-0 w-full">
                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    主分類 *
                  </label>
                  <select
                    aria-label="主分類"
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  >
                    {ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    細分類 *
                  </label>
                  <select
                    aria-label="細分類"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  >
                    {subCategoryOptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 min-w-0 w-full">
                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">顏色</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="例：深炭灰、復古啡"
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">適溫範圍</label>
                  <input
                    type="text"
                    value={tempRange}
                    onChange={(e) => setTempRange(e.target.value)}
                    placeholder="例：10-18°C 或 全年"
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">版型剪裁</label>
                <input
                  type="text"
                  value={fit}
                  onChange={(e) => setFit(e.target.value)}
                  placeholder="例：XL 寬鬆、闊腳打褶"
                  className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  風格標籤（逗號分隔）
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="例：Smart Casual, City Boy, 顯瘦"
                  className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div className="min-w-0 w-full">
                <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                  <label className="block text-[11px] font-semibold text-[#18181B]">
                    換季衣櫃歸屬
                  </label>
                  <span className="font-mono text-[9.5px] text-[#9A5B32]">
                    {wardrobeBin ? '已手動指定' : '自動預設'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WARDROBE_BIN_OPTIONS.map((opt) => {
                    const active = effectiveWardrobeBin === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setWardrobeBin(opt.id);
                          seasonsManuallyEditedRef.current = true;
                          setSeasons(syncSeasonsForWardrobeBin(opt.id));
                        }}
                        className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                          active
                            ? opt.id === 'summer'
                              ? 'bg-[#9A5B32] text-white border-[#9A5B32]'
                              : 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="min-w-0 w-full">
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  適用季節（可複選）
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SEASON_OPTIONS.map((opt) => {
                    const active = seasons.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          seasonsManuallyEditedRef.current = true;
                          setSeasons((prev) => toggleSeasonSelection(prev, opt.id));
                        }}
                        className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                          active
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 min-w-0 w-full">
                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    物料（選填）
                  </label>
                  <input
                    type="text"
                    list="ewardrobe-material-options"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="留空將自動推斷（如純棉、尼龍）"
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                  <datalist id="ewardrobe-material-options">
                    {MATERIAL_OPTIONS.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    厚薄（選填）
                  </label>
                  <select
                    aria-label="厚薄"
                    value={thickness}
                    onChange={(e) => setThickness(e.target.value)}
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  >
                    <option value="">自動推斷／不指定</option>
                    {THICKNESS_OPTIONS.map((th) => (
                      <option key={th} value={th}>
                        {th}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isPantsItem({ category, sub_category: subCategory }) && (
                <div className="min-w-0 w-full flex items-center justify-between gap-3 px-3 py-2 bg-white border border-[#E2DFD7]">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#18181B]">無須皮帶</p>
                    <p className="text-[10.5px] text-[#71717A] leading-tight mt-0.5">
                      鬆緊腰／抽繩等毋須配皮帶褲款
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={noBeltRequired}
                    aria-label="無須皮帶"
                    onClick={() => setNoBeltRequired((prev) => !prev)}
                    className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
                      noBeltRequired ? 'bg-[#9A5B32] justify-end' : 'bg-[#D8D4CB] justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0 w-full">
                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    預留備註（選填）
                  </label>
                  <input
                    type="text"
                    value={reservedNote}
                    onChange={(e) => setReservedNote(e.target.value)}
                    placeholder="例：預留福岡 Day 1"
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    預留日期（選填）
                  </label>
                  <input
                    type="date"
                    value={reservedDate}
                    onChange={(e) => setReservedDate(e.target.value)}
                    className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  商品購買連結（選填）
                </label>
                <input
                  type="url"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  placeholder="https://www.musinsa.com/..."
                  className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
                />
              </div>
            </div>
          </div>
          </div>

          {/* Fixed Submit Footer */}
          <div className="shrink-0 px-4 sm:px-5 py-3 bg-white border-t border-[#E2DFD7] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:border-[#18181B]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={imageProcessing || backImageProcessing}
              className="px-5 py-2 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold tracking-wide transition-colors"
            >
              {imageProcessing || backImageProcessing ? '圖片處理中，請稍候...' : '確認加入衣櫃'}
            </button>
          </div>
        </form>
      </div>

      {/* Interactive Crop & Zoom Modal (based on originalImage / backOriginalImage to avoid cumulative over-cutting) */}
      {cropTarget &&
        (cropTarget === 'back' ? backOriginalImage || backImage : originalImage || mainImage) && (
          <ImageCropModal
            imageSource={
              cropTarget === 'back' ? backOriginalImage || backImage : originalImage || mainImage
            }
            itemName={`${name || '新增單品'}${cropTarget === 'back' ? '（背面圖）' : ''}`}
            onCancel={() => setCropTarget(null)}
            onApplyCrop={handleApplyCrop}
          />
        )}
    </div>
  );
}
