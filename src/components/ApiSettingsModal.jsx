import React, { useState, useEffect, useMemo } from 'react';
import { X, KeyRound, Cpu, Eye, EyeOff, Loader2 } from 'lucide-react';
import {
  DEFAULT_GEMINI_MODEL,
  PRESET_GEMINI_MODELS,
  fetchAvailableGeminiModels,
} from '../utils/stylistEngine';

const CUSTOM_MODEL_OPTION = '__custom__';

export default function ApiSettingsModal({
  geminiApiKey = '',
  onSaveGeminiApiKey,
  geminiModel = DEFAULT_GEMINI_MODEL,
  onSaveGeminiModel,
  fetchedGeminiModels = [],
  onSaveFetchedGeminiModels,
  onOpenCloudSettings,
  onNotify,
  onClose,
}) {
  const [apiKeyDraft, setApiKeyDraft] = useState(geminiApiKey || '');
  const [modelDraft, setModelDraft] = useState(geminiModel || DEFAULT_GEMINI_MODEL);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [showKeyText, setShowKeyText] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsStatus, setModelsStatus] = useState(null);

  const { knownModelIds, remainingPresets } = useMemo(() => {
    const fetchedIds = new Set((fetchedGeminiModels || []).map((m) => m.id));
    const remaining = PRESET_GEMINI_MODELS.filter((p) => !fetchedIds.has(p.id));
    const allIds = new Set([
      ...PRESET_GEMINI_MODELS.map((p) => p.id),
      ...fetchedIds,
    ]);
    return { knownModelIds: allIds, remainingPresets: remaining };
  }, [fetchedGeminiModels]);

  useEffect(() => {
    setApiKeyDraft(geminiApiKey || '');
  }, [geminiApiKey]);

  useEffect(() => {
    const active = geminiModel || DEFAULT_GEMINI_MODEL;
    setModelDraft(active);
    setIsCustomMode(!knownModelIds.has(active));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geminiModel]);

  useEffect(() => {
    if (modelDraft && knownModelIds.has(modelDraft)) {
      setIsCustomMode(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knownModelIds]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleLoadAvailableModels = async () => {
    const keyToUse = apiKeyDraft.trim() || geminiApiKey?.trim() || '';
    if (!keyToUse) {
      setModelsStatus({ type: 'error', text: '請先在上方輸入 Gemini API Key' });
      onNotify?.('請先輸入 Gemini API Key 再載入可用模型', 'error');
      return;
    }

    setLoadingModels(true);
    setModelsStatus(null);
    try {
      const models = await fetchAvailableGeminiModels(keyToUse);
      onSaveFetchedGeminiModels?.(models);
      if (apiKeyDraft.trim() && apiKeyDraft.trim() !== geminiApiKey) {
        onSaveGeminiApiKey?.(apiKeyDraft.trim());
      }
      setModelsStatus({
        type: 'success',
        text: `已自動載入 ${models.length} 個支援 generateContent 的可用模型`,
      });
      onNotify?.(`已成功載入 ${models.length} 個 Gemini 可用模型！`);
    } catch (err) {
      const msg = err?.message || '載入可用模型失敗，請確認 API Key 是否正確';
      setModelsStatus({ type: 'error', text: msg });
      onNotify?.(msg, 'error');
    } finally {
      setLoadingModels(false);
    }
  };

  const handleDropdownChange = (value) => {
    if (value === CUSTOM_MODEL_OPTION) {
      setIsCustomMode(true);
      if (knownModelIds.has(modelDraft)) {
        setModelDraft('');
      }
    } else {
      setIsCustomMode(false);
      setModelDraft(value);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    const cleanedKey = apiKeyDraft.trim();
    const cleanedModel = modelDraft.trim() || DEFAULT_GEMINI_MODEL;
    setModelDraft(cleanedModel);
    setIsCustomMode(!knownModelIds.has(cleanedModel));
    onSaveGeminiApiKey?.(cleanedKey);
    onSaveGeminiModel?.(cleanedModel);
    onNotify?.(
      cleanedKey
        ? `已儲存 Gemini API 設定（模型：${cleanedModel}）至本機 localStorage`
        : `已更新模型為 ${cleanedModel}（目前未設定 API Key）`
    );
    onClose?.();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[55] bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gemini API 設定"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#F6F5F2] border border-[#18181B] shadow-float flex flex-col animate-editorial-in overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              GOOGLE AI STUDIO // GEMINI API
            </p>
            <h3 className="text-base font-bold text-[#18181B]">🔑 API 設定</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉 API 設定"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 bg-white space-y-4">
          <p className="text-[11px] text-[#71717A] leading-relaxed">
            設定或更換你的 Google AI Studio（Gemini）API Key 及預設模型。此設定與 AI 造型顧問完全同步，僅儲存於本機瀏覽器。
          </p>

          {/* Gemini API Key Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-[#9A5B32]" />
                <span>Gemini API Key</span>
              </label>
              <span className="font-mono text-[9.5px] px-1.5 py-0.5 bg-[#F4EAE2] text-[#7C4421] truncate max-w-[170px]">
                {geminiModel || DEFAULT_GEMINI_MODEL}
              </span>
            </div>
            <div className="relative">
              <input
                type={showKeyText ? 'text' : 'password'}
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="貼上 AIza... Google AI Studio API Key"
                className="w-full pr-9 pl-2.5 py-2 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKeyText((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                aria-label={showKeyText ? '隱藏 API Key' : '顯示 API Key'}
              >
                {showKeyText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Model ID Dropdown + Auto Fetch + Custom Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <label
                htmlFor="shared-gemini-model-select"
                className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1"
              >
                <Cpu className="w-3.5 h-3.5 text-[#9A5B32]" />
                <span>模型名稱（Model ID）</span>
              </label>

              <button
                type="button"
                onClick={handleLoadAvailableModels}
                disabled={loadingModels}
                title="自動呼叫 Gemini API 抓取此 Key 支援的所有 generateContent 模型"
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/35 text-[10.5px] font-semibold transition-colors disabled:opacity-60"
              >
                {loadingModels ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <span aria-hidden="true">🔄</span>
                )}
                <span>{loadingModels ? '載入中...' : '載入可用模型'}</span>
              </button>
            </div>

            <select
              id="shared-gemini-model-select"
              value={isCustomMode ? CUSTOM_MODEL_OPTION : modelDraft}
              onChange={(e) => handleDropdownChange(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
            >
              {fetchedGeminiModels.length > 0 ? (
                <>
                  <optgroup label={`API 可用模型 (${fetchedGeminiModels.length})`}>
                    {fetchedGeminiModels.map((m) => (
                      <option key={`api-${m.id}`} value={m.id}>
                        {m.displayName || m.id}
                      </option>
                    ))}
                  </optgroup>
                  {remainingPresets.length > 0 && (
                    <optgroup label="常用內置模型">
                      {remainingPresets.map((m) => (
                        <option key={`preset-${m.id}`} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </>
              ) : (
                PRESET_GEMINI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))
              )}
              <option value={CUSTOM_MODEL_OPTION}>自訂輸入...</option>
            </select>

            {isCustomMode && (
              <div className="space-y-1 animate-editorial-in">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[#71717A]">手動填寫自訂模型代號</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomMode(false);
                      setModelDraft(DEFAULT_GEMINI_MODEL);
                    }}
                    className="text-[10px] font-mono text-[#9A5B32] hover:underline"
                  >
                    重設預設
                  </button>
                </div>
                <input
                  type="text"
                  value={modelDraft}
                  onChange={(e) => setModelDraft(e.target.value)}
                  placeholder="輸入模型代號（例如：gemini-2.5-flash）"
                  autoFocus
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#9A5B32] focus:border-[#18181B] focus:outline-none font-mono"
                />
              </div>
            )}

            {modelsStatus && (
              <p
                className={`text-[10.5px] leading-snug ${
                  modelsStatus.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {modelsStatus.text}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFECE5]">
            <div>
              {geminiApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyDraft('');
                    onSaveGeminiApiKey?.('');
                    onNotify?.('已移除 Gemini API Key');
                  }}
                  className="px-2 py-1 text-[11px] text-red-600 hover:bg-red-50 transition-colors"
                >
                  清除 Key
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 bg-white border border-[#D8D4CB] text-xs font-medium text-[#52525B] hover:border-[#18181B]"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#18181B] text-white text-xs font-semibold hover:bg-[#9A5B32] transition-colors"
              >
                儲存設定
              </button>
            </div>
          </div>

          {onOpenCloudSettings && (
            <div className="pt-2 border-t border-[#F0EDE6]">
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onOpenCloudSettings();
                }}
                className="w-full py-2 px-2.5 bg-[#FAF9F6] hover:bg-[#F4EAE2] border border-[#E2DFD7] hover:border-[#9A5B32] text-[11px] font-semibold text-[#18181B] flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>☁️ 雲端同步控制 ＆ 私人密碼鎖設定</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
