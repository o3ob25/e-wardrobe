import React, { useState, useEffect } from 'react';
import { X, KeyRound, Eye, EyeOff, Globe, ShieldCheck } from 'lucide-react';
import GeminiModelControls from './GeminiModelControls';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_BASE_URL,
  DEFAULT_OPENAI_MODEL,
  PRESET_OPENAI_MODELS,
  normalizeGeminiModelId,
  testGeminiConnection,
  testOpenAiConnection,
} from '../utils/stylistEngine';
import {
  ENV_GEMINI_API_KEY,
  ENV_OPENAI_API_KEY,
} from '../utils/supabaseClient';

const ENDPOINT_PRESETS = [
  { label: 'OpenAI 官方', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { label: 'DeepSeek', url: 'https://api.deepseek.com', model: 'deepseek-chat' },
];

export default function ApiSettingsModal({
  aiProvider = 'openai',
  geminiApiKey = '',
  geminiModel = DEFAULT_GEMINI_MODEL,
  geminiLiteModel = '',
  geminiThinkingLevel = 'default',
  fetchedGeminiModels = [],
  openaiApiKey = '',
  openaiBaseUrl = DEFAULT_OPENAI_BASE_URL,
  openaiModel = DEFAULT_OPENAI_MODEL,
  onSelectAiProvider,
  onSaveAiConfig,
  onUpdateFetchedGeminiModels,
  onNotify,
  onClose,
}) {
  const [providerDraft, setProviderDraft] = useState(
    aiProvider === 'gemini' ? 'gemini' : 'openai'
  );
  const [geminiKeyDraft, setGeminiKeyDraft] = useState(geminiApiKey || '');
  const [geminiModelDraft, setGeminiModelDraft] = useState(geminiModel || DEFAULT_GEMINI_MODEL);
  const [geminiLiteModelDraft, setGeminiLiteModelDraft] = useState(geminiLiteModel || '');
  const [geminiThinkingLevelDraft, setGeminiThinkingLevelDraft] = useState(
    geminiThinkingLevel || 'default'
  );
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  const [openAiKeyDraft, setOpenAiKeyDraft] = useState(openaiApiKey || '');
  const [baseUrlDraft, setBaseUrlDraft] = useState(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
  const [openAiModelDraft, setOpenAiModelDraft] = useState(openaiModel || DEFAULT_OPENAI_MODEL);
  const [showOpenAiKey, setShowOpenAiKey] = useState(false);

  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiTestResult, setGeminiTestResult] = useState(null);
  const [testingOpenAi, setTestingOpenAi] = useState(false);
  const [openAiTestResult, setOpenAiTestResult] = useState(null);

  useEffect(() => {
    setProviderDraft(aiProvider === 'gemini' ? 'gemini' : 'openai');
    setGeminiKeyDraft(geminiApiKey || '');
    setGeminiModelDraft(normalizeGeminiModelId(geminiModel));
    setGeminiLiteModelDraft(geminiLiteModel || '');
    setGeminiThinkingLevelDraft(geminiThinkingLevel || 'default');
    setOpenAiKeyDraft(openaiApiKey || '');
    setBaseUrlDraft(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
    setOpenAiModelDraft(openaiModel || DEFAULT_OPENAI_MODEL);
  }, [
    aiProvider,
    geminiApiKey,
    geminiModel,
    geminiLiteModel,
    geminiThinkingLevel,
    openaiApiKey,
    openaiBaseUrl,
    openaiModel,
  ]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSelectEngineClick = (nextId) => {
    const cleanId = nextId === 'gemini' ? 'gemini' : 'openai';
    setProviderDraft(cleanId);
    onSelectAiProvider?.(cleanId);
    onNotify?.(
      `⚡ 已將主力 AI 引擎切換為 ${cleanId === 'gemini' ? 'Google Gemini' : 'OpenAI'}（即時生效並已保存）`
    );
  };

  const handleTestGeminiClick = async () => {
    setTestingGemini(true);
    setGeminiTestResult(null);
    const healedModel = normalizeGeminiModelId(geminiModelDraft);
    setGeminiModelDraft(healedModel);
    try {
      const res = await testGeminiConnection({
        apiKey: geminiKeyDraft,
        envApiKey: ENV_GEMINI_API_KEY,
        model: healedModel,
        thinkingLevel: geminiThinkingLevelDraft,
      });
      setGeminiTestResult(res);
    } finally {
      setTestingGemini(false);
    }
  };

  const handleTestOpenAiClick = async () => {
    setTestingOpenAi(true);
    setOpenAiTestResult(null);
    try {
      const res = await testOpenAiConnection({
        apiKey: openAiKeyDraft,
        envApiKey: ENV_OPENAI_API_KEY,
        baseUrl: baseUrlDraft,
        model: openAiModelDraft,
      });
      setOpenAiTestResult(res);
    } finally {
      setTestingOpenAi(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    const nextProvider = providerDraft === 'gemini' ? 'gemini' : 'openai';
    const cleanedGeminiKey = geminiKeyDraft.trim();
    const cleanedGeminiModel = normalizeGeminiModelId(geminiModelDraft);
    const cleanedGeminiLiteModel = String(geminiLiteModelDraft || '').trim();
    const cleanedThinkingLevel = ['default', 'medium', 'low'].includes(geminiThinkingLevelDraft)
      ? geminiThinkingLevelDraft
      : 'default';
    const cleanedOpenAiKey = openAiKeyDraft.trim();
    const cleanedBase = baseUrlDraft.trim().replace(/\/+$/, '') || DEFAULT_OPENAI_BASE_URL;
    const cleanedOpenAiModel = openAiModelDraft.trim() || DEFAULT_OPENAI_MODEL;

    onSaveAiConfig?.({
      aiProvider: nextProvider,
      geminiApiKey: cleanedGeminiKey,
      geminiModel: cleanedGeminiModel,
      geminiLiteModel: cleanedGeminiLiteModel,
      geminiThinkingLevel: cleanedThinkingLevel,
      openaiApiKey: cleanedOpenAiKey,
      openaiBaseUrl: cleanedBase,
      openaiModel: cleanedOpenAiModel,
    });

    onNotify?.(
      `🤖 已儲存雙 AI 引擎設定（主力：${
        nextProvider === 'gemini'
          ? `Gemini ${cleanedGeminiModel}`
          : `OpenAI ${cleanedOpenAiModel}`
      }）`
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
        aria-label="雙 AI 引擎與 API 設定"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#F6F5F2] border border-[#18181B] shadow-float flex flex-col animate-editorial-in max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              DUAL AI ENGINES // 3-TIER AUTO FALLBACK
            </p>
            <h3 className="text-base font-bold text-[#18181B]">🤖 雙 AI 引擎與 API Key 設定</h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              設定主力 AI 引擎與個人 API 金鑰
            </p>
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
        <form onSubmit={handleSave} className="p-5 bg-white space-y-4 overflow-y-auto">
          {/* Primary Engine Selector (Always clickable) */}
          <div className="space-y-2 pb-3 border-b border-[#EFECE5]">
            <div>
              <p className="text-xs font-bold text-[#18181B]">主力 AI 引擎選擇</p>
              <p className="text-[10.5px] text-[#71717A] mt-0.5">
                額度爆滿（429）或失敗時自動切換至副引擎，最後轉本地規則引擎。
              </p>
            </div>
            <div role="radiogroup" aria-label="主力 AI 引擎" className="grid grid-cols-2 gap-2">
              {[
                { id: 'gemini', label: 'Google Gemini' },
                { id: 'openai', label: 'OpenAI' },
              ].map((opt) => {
                const isSelected = providerDraft === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectEngineClick(opt.id)}
                    className={`px-3 py-2 border text-xs font-bold transition-colors flex items-center justify-between ${
                      isSelected
                        ? 'bg-[#18181B] text-white border-[#18181B] shadow-sm'
                        : 'bg-[#FAF9F6] text-[#18181B] border-[#D8D4CB] hover:border-[#9A5B32]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-[#9A5B32] text-white">
                        目前主力
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E2DFD7] px-3 py-2 flex items-center gap-2 text-[10.5px] text-[#52525B]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
            <span>
              順序：{providerDraft === 'gemini' ? 'Gemini → OpenAI' : 'OpenAI → Gemini'} → 本地智能引擎
            </span>
          </div>

          {/* 1. Gemini API Key */}
          <div
            className={`p-3 border space-y-2 ${
              providerDraft === 'gemini' ? 'border-[#9A5B32] bg-[#FFFDF9]' : 'border-[#E2DFD7] bg-[#FAF9F6]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#18181B] inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-[#9A5B32]" />
                <span>Google Gemini API Key</span>
              </label>
              <div className="flex items-center gap-2">
                {ENV_GEMINI_API_KEY && (
                  <span className="font-mono text-[9.5px] px-1.5 py-0.5 bg-white border border-[#E2DFD7] text-[#71717A]">
                    含環境變數
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleTestGeminiClick}
                  disabled={testingGemini}
                  className="px-2 py-0.5 text-[10px] font-semibold bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/35 transition-colors disabled:opacity-50"
                >
                  {testingGemini ? '測試中...' : '測試連線'}
                </button>
                {geminiKeyDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setGeminiKeyDraft('');
                      setGeminiTestResult(null);
                    }}
                    className="text-[10.5px] text-red-600 hover:underline"
                  >
                    清除
                  </button>
                )}
              </div>
            </div>
            <div className="relative">
              <input
                type={showGeminiKey ? 'text' : 'password'}
                value={geminiKeyDraft}
                onChange={(e) => {
                  setGeminiKeyDraft(e.target.value);
                  setGeminiTestResult(null);
                }}
                placeholder={ENV_GEMINI_API_KEY ? '已讀取環境變數（填寫可覆蓋）' : '貼上 AIza... Gemini Key'}
                className="w-full pr-9 pl-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowGeminiKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                aria-label={showGeminiKey ? '隱藏 Gemini Key' : '顯示 Gemini Key'}
              >
                {showGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {geminiTestResult && (
              <p
                className={`text-[10.5px] leading-snug ${
                  geminiTestResult.ok ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {geminiTestResult.message}
              </p>
            )}
            <GeminiModelControls
              apiKeyDraft={geminiKeyDraft}
              envApiKey={ENV_GEMINI_API_KEY}
              modelDraft={geminiModelDraft}
              onChangeModel={setGeminiModelDraft}
              liteModelDraft={geminiLiteModelDraft}
              onChangeLiteModel={setGeminiLiteModelDraft}
              thinkingLevelDraft={geminiThinkingLevelDraft}
              onChangeThinkingLevel={setGeminiThinkingLevelDraft}
              fetchedModels={fetchedGeminiModels}
              onUpdateFetchedModels={onUpdateFetchedGeminiModels}
              idPrefix="modal-gemini"
            />
          </div>

          {/* 2. OpenAI API Key + Base URL + Model */}
          <div
            className={`p-3 border space-y-2 ${
              providerDraft === 'openai' ? 'border-[#9A5B32] bg-[#FFFDF9]' : 'border-[#E2DFD7] bg-[#FAF9F6]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#18181B] inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-[#9A5B32]" />
                <span>OpenAI / 兼容 API Key</span>
              </label>
              <div className="flex items-center gap-2">
                {ENV_OPENAI_API_KEY && (
                  <span className="font-mono text-[9.5px] px-1.5 py-0.5 bg-white border border-[#E2DFD7] text-[#71717A]">
                    含環境變數
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleTestOpenAiClick}
                  disabled={testingOpenAi}
                  className="px-2 py-0.5 text-[10px] font-semibold bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/35 transition-colors disabled:opacity-50"
                >
                  {testingOpenAi ? '測試中...' : '測試連線'}
                </button>
                {openAiKeyDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenAiKeyDraft('');
                      setOpenAiTestResult(null);
                    }}
                    className="text-[10.5px] text-red-600 hover:underline"
                  >
                    清除
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              <input
                type={showOpenAiKey ? 'text' : 'password'}
                value={openAiKeyDraft}
                onChange={(e) => {
                  setOpenAiKeyDraft(e.target.value);
                  setOpenAiTestResult(null);
                }}
                placeholder={ENV_OPENAI_API_KEY ? '已讀取環境變數（填寫可覆蓋）' : '貼上 sk-... OpenAI Key'}
                className="w-full pr-9 pl-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowOpenAiKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                aria-label={showOpenAiKey ? '隱藏 OpenAI Key' : '顯示 OpenAI Key'}
              >
                {showOpenAiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {openAiTestResult && (
              <p
                className={`text-[10.5px] leading-snug ${
                  openAiTestResult.ok ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {openAiTestResult.message}
              </p>
            )}

            <input
              type="text"
              list="modal-openai-model-list"
              value={openAiModelDraft}
              onChange={(e) => setOpenAiModelDraft(e.target.value)}
              placeholder={DEFAULT_OPENAI_MODEL}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono"
            />
            <datalist id="modal-openai-model-list">
              {PRESET_OPENAI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </datalist>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <span className="text-[10.5px] font-semibold text-[#52525B] inline-flex items-center gap-1">
                  <Globe className="w-3 h-3 text-[#9A5B32]" />
                  <span>Base URL</span>
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {ENDPOINT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setBaseUrlDraft(preset.url);
                        setOpenAiModelDraft(preset.model);
                      }}
                      className="px-1.5 py-0.5 text-[9.5px] font-mono bg-white hover:bg-[#F4EAE2] border border-[#D8D4CB] text-[#52525B] hover:text-[#7C4421]"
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
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFECE5]">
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
        </form>
      </div>
    </div>
  );
}
