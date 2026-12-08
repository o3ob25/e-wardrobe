import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  Loader2,
  Download,
  BookmarkPlus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import GarmentIllustration from './GarmentIllustration';
import {
  DEFAULT_IMAGE_GEN_MODELS,
  generateUnzippedFlatlayWithGemini,
} from '../utils/stylistEngine';
import { processInspoImage } from '../utils/imageProcessing';

export default function AiCompositeModal({
  canvasGarments,
  savedOotds,
  weather,
  geminiApiKey,
  fetchedGeminiModels = [],
  onClose,
  onSaveAsOotdCover,
  onNotify,
}) {
  const defaultImgModel = useMemo(() => {
    const fromApi = (fetchedGeminiModels || []).find((m) =>
      /image|banana/i.test(m.id)
    );
    return fromApi?.id || DEFAULT_IMAGE_GEN_MODELS[0];
  }, [fetchedGeminiModels]);

  const [imageModelId, setImageModelId] = useState(defaultImgModel);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultImage, setResultImage] = useState('');
  const [resultModelUsed, setResultModelUsed] = useState('');
  const [resultCaption, setResultCaption] = useState('');

  // Save as OOTD cover options
  const [targetOotdId, setTargetOotdId] = useState('__new__');
  const [newOotdName, setNewOotdName] = useState(
    `${weather?.cityName || '29CM'} ${weather?.temp ?? 18}°C 拉開拉鍊層次 Look`
  );
  const [savingCover, setSavingCover] = useState(false);
  const [savedDone, setSavedDone] = useState(false);

  const hasAutoTriggeredRef = useRef(false);

  const handleGenerate = async () => {
    if (!geminiApiKey?.trim()) {
      setError('尚未設定 Gemini API Key，請先於右側 AI 造型師「API 設定」填入你的 API Key。');
      return;
    }

    setLoading(true);
    setError('');
    setSavedDone(false);
    try {
      const res = await generateUnzippedFlatlayWithGemini({
        apiKey: geminiApiKey,
        preferredModel: imageModelId,
        fetchedModels: fetchedGeminiModels,
        canvasGarments,
      });
      setResultImage(res.imageDataUrl);
      setResultModelUsed(res.modelUsed);
      setResultCaption(res.caption);
      onNotify(`🪄 已透過 ${res.modelUsed} 合成拉開拉鍊層次效果圖！`);
    } catch (err) {
      setError(err?.message || '合成效果圖失敗，請稍後再試或更換圖像生成模型代號。');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!hasAutoTriggeredRef.current && geminiApiKey?.trim() && canvasGarments.length > 0) {
      hasAutoTriggeredRef.current = true;
      handleGenerate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownload = () => {
    if (!resultImage) return;
    const a = document.createElement('a');
    a.href = resultImage;
    a.download = `e-wardrobe-editorial-flatlay-${new Date().toISOString().slice(0, 10)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSaveCover = async () => {
    if (!resultImage) return;
    setSavingCover(true);
    try {
      const compressedCover = await processInspoImage(resultImage, {
        maxSize: 720,
        quality: 0.82,
      });
      onSaveAsOotdCover({
        coverImage: compressedCover,
        targetOotdId: targetOotdId === '__new__' ? null : targetOotdId,
        newOotdName: newOotdName.trim() || '29CM 雜誌層次 OOTD',
        tempNote: `${weather?.temp ?? 18}°C · ${weather?.cityName || '香港'} · AI 層次封面`,
      });
      setSavedDone(true);
    } catch {
      onNotify('儲存封面圖失敗，請確認儲存空間是否足夠', 'error');
    } finally {
      setSavingCover(false);
    }
  };

  const modelSuggestions = useMemo(() => {
    const apiImgModels = (fetchedGeminiModels || [])
      .map((m) => m.id)
      .filter((id) => /image|banana|flash|pro/i.test(id));
    return Array.from(new Set([...DEFAULT_IMAGE_GEN_MODELS, ...apiImgModels])).slice(0, 8);
  }, [fetchedGeminiModels]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 合成拉開拉鍊層次效果圖"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[92vh] flex flex-col animate-editorial-in"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#9A5B32] uppercase">
              AI EDITORIAL COMPOSITE // UNZIPPED LAYERING
            </p>
            <h3 className="text-base font-bold text-[#18181B]">
              🪄 AI 合成拉開拉鍊層次效果圖（29CM Flat-lay）
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4">
          {/* Packaged Canvas Items Preview Strip */}
          <div className="bg-white border border-[#E2DFD7] p-3">
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <span className="text-[11px] font-bold text-[#18181B]">
                已打包畫布單品（{canvasGarments.length} 件）
              </span>
              <div className="flex items-center gap-1.5">
                <label className="text-[10.5px] text-[#71717A] font-mono">圖像生成模型：</label>
                <input
                  type="text"
                  list="gemini-image-models-list"
                  value={imageModelId}
                  onChange={(e) => setImageModelId(e.target.value)}
                  className="px-2 py-0.5 text-[11px] font-mono bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none w-52"
                />
                <datalist id="gemini-image-models-list">
                  {modelSuggestions.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {canvasGarments.map((g, idx) => (
                <div
                  key={`${g.id}-${idx}`}
                  className="shrink-0 w-20 bg-[#FAF9F6] border border-[#EFECE5] p-1.5 text-center"
                >
                  <div className="h-14 flex items-center justify-center mb-1">
                    {g.mainImage ? (
                      <img
                        src={g.mainImage}
                        alt={g.name}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <GarmentIllustration item={g} className="w-12 h-12" />
                    )}
                  </div>
                  <p className="text-[9.5px] text-[#18181B] truncate">{g.name}</p>
                  <span className="font-mono text-[8.5px] text-[#9A5B32]">
                    {g.mainImage ? '含實拍圖' : '文字描述'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Prompt Spec Summary */}
          <div className="bg-[#FAF9F6] border border-[#E2DFD7] px-3.5 py-2 text-[11px] text-[#52525B] flex items-center justify-between gap-2 flex-wrap">
            <span>
              <strong className="text-[#18181B]">合成指令：</strong>
              29CM 韓系雜誌平鋪穿搭圖 · 外套拉鍊拉開一半露出內搭與領口層次 · 暖米白 `#F6F5F2` 背景
            </span>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-[11px] font-semibold transition-colors shrink-0"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{resultImage ? '重新生成' : '開始合成效果圖'}</span>
            </button>
          </div>

          {/* Output Stage */}
          <div className="bg-white border border-[#E2DFD7] min-h-[320px] flex flex-col items-center justify-center p-4 relative">
            {loading ? (
              <div className="flex flex-col items-center gap-3 text-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-[#9A5B32]" />
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">
                    Gemini 正在合成 29CM 拉開拉鍊層次 Flat-lay 攝影圖...
                  </p>
                  <p className="text-[11px] text-[#71717A] mt-1">
                    通常需時約 8–20 秒，請稍候
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="max-w-lg text-center py-8 space-y-3">
                <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
                <p className="text-xs font-semibold text-red-700">合成未能完成</p>
                <p className="text-[11px] text-[#52525B] leading-relaxed whitespace-pre-wrap">
                  {error}
                </p>
                <p className="text-[10.5px] text-[#71717A]">
                  提示：請確認已於右側「API 設定」儲存有效 Gemini API Key，並可於上方切換支援圖像輸出的模型（如 `gemini-2.5-flash-image` 或 `gemini-2.0-flash-exp-image-generation`）。
                </p>
              </div>
            ) : resultImage ? (
              <div className="w-full space-y-3">
                <div className="bg-[#F6F5F2] border border-[#E2DFD7] p-3 flex items-center justify-center">
                  <img
                    src={resultImage}
                    alt="AI 合成 29CM 雜誌平鋪穿搭效果圖"
                    className="max-h-[420px] w-auto object-contain shadow-editorial"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#71717A] flex-wrap">
                  <span className="inline-flex items-center gap-1 font-mono text-[#9A5B32]">
                    <Sparkles className="w-3 h-3" />
                    MODEL: {resultModelUsed}
                  </span>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF9F6] border border-[#D8D4CB] hover:border-[#18181B] text-[#18181B] text-[11px] font-medium"
                  >
                    <Download className="w-3 h-3" />
                    <span>下載效果圖</span>
                  </button>
                </div>

                {resultCaption && (
                  <p className="text-[11px] text-[#52525B] bg-[#FAF9F6] border border-[#EFECE5] p-2.5 leading-relaxed">
                    {resultCaption}
                  </p>
                )}

                {/* Save As OOTD Cover Bar */}
                <div className="bg-[#FAF9F6] border border-[#9A5B32]/40 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#18181B]">
                      將這張層次效果圖儲存為 OOTD 雜誌封面圖
                    </span>
                    {savedDone && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        已儲存封面圖！
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <select
                      value={targetOotdId}
                      onChange={(e) => setTargetOotdId(e.target.value)}
                      className="sm:col-span-5 px-2.5 py-1.5 bg-white border border-[#D8D4CB] focus:border-[#18181B] text-xs focus:outline-none"
                    >
                      <option value="__new__">＋ 建立為全新 OOTD 造型</option>
                      {savedOotds.map((o) => (
                        <option key={o.id} value={o.id}>
                          覆蓋封面：{o.name}
                        </option>
                      ))}
                    </select>

                    {targetOotdId === '__new__' && (
                      <input
                        type="text"
                        value={newOotdName}
                        onChange={(e) => setNewOotdName(e.target.value)}
                        placeholder="輸入新 OOTD 造型名稱"
                        className="sm:col-span-4 px-2.5 py-1.5 bg-white border border-[#D8D4CB] focus:border-[#18181B] text-xs focus:outline-none"
                      />
                    )}

                    <button
                      type="button"
                      onClick={handleSaveCover}
                      disabled={savingCover}
                      className={`${
                        targetOotdId === '__new__' ? 'sm:col-span-3' : 'sm:col-span-7'
                      } inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#9A5B32] hover:bg-[#18181B] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap`}
                    >
                      {savingCover ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      )}
                      <span>儲存為此 OOTD 封面圖</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-10 space-y-2">
                <p className="text-xs font-medium text-[#18181B]">
                  點擊右上角「開始合成效果圖」即可透過 Gemini 生成拉開拉鍊層次穿搭圖
                </p>
                <p className="text-[11px] text-[#71717A]">
                  系統會打包畫布上所有單品圖片與名稱，自然呈現外套敞開露出內搭的 29CM 雜誌質感。
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
