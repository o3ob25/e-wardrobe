import React, { useState, useEffect } from 'react';
import { X, KeyRound, Cpu, Eye, EyeOff, Globe, ChevronDown, ChevronUp } from 'lucide-react';
import {
  DEFAULT_OPENAI_BASE_URL,
  DEFAULT_OPENAI_MODEL,
  PRESET_OPENAI_MODELS,
  DEFAULT_GEMINI_MODEL,
} from '../utils/stylistEngine';

const ENDPOINT_PRESETS = [
  { label: 'OpenAI 官方', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { label: 'DeepSeek', url: 'https://api.deepseek.com', model: 'deepseek-chat' },
];

export default function ApiSettingsModal({
  openaiApiKey = '',
  openaiBaseUrl = DEFAULT_OPENAI_BASE_URL,
  openaiModel = DEFAULT_OPENAI_MODEL,
  onSaveOpenAiConfig,
  geminiApiKey = '',
  onSaveGeminiApiKey,
  geminiModel = DEFAULT_GEMINI_MODEL,
  onNotify,
  onClose,
}) {
  const [openAiKeyDraft, setOpenAiKeyDraft] = useState(openaiApiKey || '');
  const [baseUrlDraft, setBaseUrlDraft] = useState(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
  const [modelDraft, setModelDraft] = useState(openaiModel || DEFAULT_OPENAI_MODEL);
  const [showOpenAiKey, setShowOpenAiKey] = useState(false);

  const [showVisionSection, setShowVisionSection] = useState(false);
  const [geminiKeyDraft, setGeminiKeyDraft] = useState(geminiApiKey || '');
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  useEffect(() => {
    setOpenAiKeyDraft(openaiApiKey || '');
    setBaseUrlDraft(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
    setModelDraft(openaiModel || DEFAULT_OPENAI_MODEL);
  }, [openaiApiKey, openaiBaseUrl, openaiModel]);

  useEffect(() => {
    setGeminiKeyDraft(geminiApiKey || '');
  }, [geminiApiKey]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSave = (e) => {
    e.preventDefault();
    const cleanedKey = openAiKeyDraft.trim();
    const cleanedBase = baseUrlDraft.trim().replace(/\/+$/, '') || DEFAULT_OPENAI_BASE_URL;
    const cleanedModel = modelDraft.trim() || DEFAULT_OPENAI_MODEL;

    onSaveOpenAiConfig?.({
      apiKey: cleanedKey,
      baseUrl: cleanedBase,
      model: cleanedModel,
    });

    if (geminiKeyDraft.trim() !== (geminiApiKey || '').trim()) {
      onSaveGeminiApiKey?.(geminiKeyDraft.trim());
    }

    onNotify?.(
      cleanedKey
        ? `🤖 已儲存 OpenAI 設定（${cleanedModel}）`
        : `🤖 已更新 AI 端點設定（未填 Key 時將自動使用本地智能引擎）`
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
        aria-label="AI 引擎與 API 設定"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#F6F5F2] border border-[#18181B] shadow-float flex flex-col animate-editorial-in overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              OPENAI CHAT COMPLETIONS // LOCAL FALLBACK
            </p>
            <h3 className="text-base font-bold text-[#18181B]">🤖 AI 引擎與 API Key 設定</h3>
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
            AI 造型師預設採用 OpenAI API（gpt-4o-mini），並支援 OpenRouter／DeepSeek 自訂 Base URL。若未填 Key 或額度耗盡，會自動無縫切換至本地智能規則引擎。
          </p>

          {/* OpenAI API Key */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-[#9A5B32]" />
                <span>OpenAI / 兼容 API Key</span>
              </label>
              <span className="font-mono text-[9.5px] px-1.5 py-0.5 bg-[#F4EAE2] text-[#7C4421] truncate max-w-[170px]">
                {modelDraft || DEFAULT_OPENAI_MODEL}
              </span>
            </div>
            <div className="relative">
              <input
                type={showOpenAiKey ? 'text' : 'password'}
                value={openAiKeyDraft}
                onChange={(e) => setOpenAiKeyDraft(e.target.value)}
                placeholder="貼上 sk-... API Key（選填）"
                className="w-full pr-9 pl-2.5 py-2 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowOpenAiKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                aria-label={showOpenAiKey ? '隱藏 API Key' : '顯示 API Key'}
              >
                {showOpenAiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Base URL + Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-[#9A5B32]" />
                <span>API Base URL</span>
              </label>
              <div className="flex items-center gap-1 flex-wrap">
                {ENDPOINT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setBaseUrlDraft(preset.url);
                      setModelDraft(preset.model);
                    }}
                    className="px-1.5 py-0.5 text-[10px] font-mono bg-[#FAF9F6] hover:bg-[#F4EAE2] border border-[#D8D4CB] text-[#52525B] hover:text-[#7C4421] transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="url"
              value={baseUrlDraft}
              onChange={(e) => setBaseUrlDraft(e.target.value)}
              placeholder={DEFAULT_OPENAI_BASE_URL}
              className="w-full px-2.5 py-2 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
            />
          </div>

          {/* Model ID */}
          <div className="space-y-1.5">
            <label
              htmlFor="shared-openai-model-input"
              className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1"
            >
              <Cpu className="w-3.5 h-3.5 text-[#9A5B32]" />
              <span>模型名稱（Model ID）</span>
            </label>
            <input
              id="shared-openai-model-input"
              type="text"
              list="modal-openai-model-list"
              value={modelDraft}
              onChange={(e) => setModelDraft(e.target.value)}
              placeholder="gpt-4o-mini"
              className="w-full px-2.5 py-2 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
            />
            <datalist id="modal-openai-model-list">
              {PRESET_OPENAI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </datalist>
          </div>

          {/* Optional Secondary Section: Gemini Vision Key */}
          <div className="pt-2 border-t border-[#EFECE5]">
            <button
              type="button"
              onClick={() => setShowVisionSection((v) => !v)}
              className="w-full flex items-center justify-between text-[11px] font-semibold text-[#52525B] hover:text-[#18181B] py-1"
            >
              <span>圖片辨識專用：Gemini Vision Key（選填，預設：{geminiModel}）</span>
              {showVisionSection ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            {showVisionSection && (
              <div className="mt-2 relative animate-editorial-in">
                <input
                  type={showGeminiKey ? 'text' : 'password'}
                  value={geminiKeyDraft}
                  onChange={(e) => setGeminiKeyDraft(e.target.value)}
                  placeholder="選填：AIza... 僅用於上傳圖片自動填表辨識"
                  className="w-full pr-9 pl-2.5 py-1.5 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                  aria-label={showGeminiKey ? '隱藏 Gemini Key' : '顯示 Gemini Key'}
                >
                  {showGeminiKey ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFECE5]">
            <div>
              {openaiApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenAiKeyDraft('');
                    onSaveOpenAiConfig?.({
                      apiKey: '',
                      baseUrl: baseUrlDraft.trim() || DEFAULT_OPENAI_BASE_URL,
                      model: modelDraft.trim() || DEFAULT_OPENAI_MODEL,
                    });
                    onNotify?.('已移除 OpenAI API Key，切換至本地智能引擎');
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
        </form>
      </div>
    </div>
  );
}
