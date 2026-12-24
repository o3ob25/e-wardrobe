import React, { useState, useEffect, useMemo } from 'react';
import { RefreshCw, ChevronDown, ChevronUp, Loader2, Activity } from 'lucide-react';
import {
  DEFAULT_GEMINI_MODEL,
  PRESET_GEMINI_MODELS,
  GEMINI_QUICK_PRESETS,
  GEMINI_LITE_PRESETS,
  GEMINI_THINKING_LEVEL_OPTIONS,
  fetchAvailableGeminiModels,
  resolveEffectiveApiKey,
  getLastGeminiUsage,
  GEMINI_USAGE_EVENT,
} from '../utils/stylistEngine';

export default function GeminiModelControls({
  apiKeyDraft = '',
  envApiKey = '',
  modelDraft = DEFAULT_GEMINI_MODEL,
  onChangeModel,
  liteModelDraft = '',
  onChangeLiteModel,
  thinkingLevelDraft = 'default',
  onChangeThinkingLevel,
  fetchedModels = [],
  onUpdateFetchedModels,
  idPrefix = 'gemini',
}) {
  const [loadingModels, setLoadingModels] = useState(false);
  const [fetchStatus, setFetchStatus] = useState(null); // { ok: boolean, message: string }
  const [advancedOpen, setAdvancedOpen] = useState(
    Boolean(liteModelDraft || (thinkingLevelDraft && thinkingLevelDraft !== 'default'))
  );
  const [lastUsage, setLastUsage] = useState(() => getLastGeminiUsage());

  useEffect(() => {
    const syncUsage = (e) => {
      setLastUsage(e?.detail || getLastGeminiUsage());
    };
    window.addEventListener(GEMINI_USAGE_EVENT, syncUsage);
    return () => window.removeEventListener(GEMINI_USAGE_EVENT, syncUsage);
  }, []);

  const dropdownOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    const push = (id, label) => {
      const cleanId = String(id || '').trim();
      if (!cleanId || seen.has(cleanId)) return;
      seen.add(cleanId);
      list.push({ id: cleanId, label: label || cleanId });
    };
    for (const p of PRESET_GEMINI_MODELS) {
      push(p.id, p.label);
    }
    for (const f of Array.isArray(fetchedModels) ? fetchedModels : []) {
      const id = typeof f === 'string' ? f : f?.id;
      const label = typeof f === 'string' ? f : f?.displayName || f?.id;
      push(id, label);
    }
    if (modelDraft && !seen.has(modelDraft.trim())) {
      push(modelDraft.trim(), `${modelDraft.trim()}（自訂）`);
    }
    return list;
  }, [fetchedModels, modelDraft]);

  const liteDropdownOptions = useMemo(() => {
    const seen = new Set(['']);
    const list = [{ id: '', label: '跟隨主力模型' }];
    const push = (id, label) => {
      const cleanId = String(id || '').trim();
      if (!cleanId || seen.has(cleanId)) return;
      seen.add(cleanId);
      list.push({ id: cleanId, label: label || cleanId });
    };
    for (const p of GEMINI_LITE_PRESETS) {
      if (p.id) push(p.id, p.label);
    }
    for (const f of Array.isArray(fetchedModels) ? fetchedModels : []) {
      const id = typeof f === 'string' ? f : f?.id;
      if (id && /lite|flash/i.test(id)) {
        const label = typeof f === 'string' ? f : f?.displayName || f?.id;
        push(id, label);
      }
    }
    if (liteModelDraft && !seen.has(liteModelDraft.trim())) {
      push(liteModelDraft.trim(), `${liteModelDraft.trim()}（自訂）`);
    }
    return list;
  }, [fetchedModels, liteModelDraft]);

  const handleFetchModels = async () => {
    const effectiveKey = resolveEffectiveApiKey(apiKeyDraft, envApiKey);
    if (!effectiveKey) {
      setFetchStatus({ ok: false, message: '請先填寫 Gemini API Key 再讀取模型清單' });
      return;
    }
    setLoadingModels(true);
    setFetchStatus(null);
    try {
      const list = await fetchAvailableGeminiModels(effectiveKey);
      onUpdateFetchedModels?.(list);
      setFetchStatus({
        ok: true,
        message: `已讀取 ${list.length} 個可用 generateContent 模型`,
      });
    } catch (err) {
      setFetchStatus({
        ok: false,
        message: err?.message || '讀取可用模型失敗',
      });
    } finally {
      setLoadingModels(false);
    }
  };

  return (
    <div className="space-y-2 min-w-0">
      {/* Header row + Fetch available models button */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <label
          htmlFor={`${idPrefix}-model-input`}
          className="text-[10.5px] font-semibold text-[#52525B]"
        >
          主力模型（襯衫／旅行執袋）
        </label>
        <button
          type="button"
          onClick={handleFetchModels}
          disabled={loadingModels}
          className="px-2 py-0.5 text-[10px] font-semibold bg-[#FAF9F6] hover:bg-[#F4EAE2] border border-[#D8D4CB] hover:border-[#9A5B32] text-[#52525B] hover:text-[#7C4421] transition-colors inline-flex items-center gap-1 disabled:opacity-50 shrink-0"
        >
          {loadingModels ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <RefreshCw className="w-3 h-3 text-[#9A5B32]" />
          )}
          <span>{loadingModels ? '讀取中...' : '讀取可用模型'}</span>
        </button>
      </div>

      {/* Quick preset buttons (matching OpenAI endpoint preset style) */}
      <div className="flex items-center gap-1 flex-wrap">
        {GEMINI_QUICK_PRESETS.map((preset) => {
          const isActive = (modelDraft || '').trim() === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeModel?.(preset.id)}
              className={`px-1.5 py-0.5 text-[9.5px] font-mono border transition-colors ${
                isActive
                  ? 'bg-[#18181B] text-white border-[#18181B]'
                  : 'bg-[#FAF9F6] hover:bg-[#F4EAE2] border-[#D8D4CB] text-[#52525B] hover:text-[#7C4421]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Hybrid selector: Dropdown + Free-text Input */}
      <div className="space-y-1.5 min-w-0">
        <select
          aria-label="選擇 Gemini 模型"
          value={
            dropdownOptions.some((o) => o.id === (modelDraft || '').trim())
              ? (modelDraft || '').trim()
              : ''
          }
          onChange={(e) => {
            if (e.target.value) onChangeModel?.(e.target.value);
          }}
          className="w-full min-w-0 px-2 py-1.5 text-[11px] bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono truncate"
        >
          <option value="" disabled>
            從清單選擇官方模型...
          </option>
          {dropdownOptions.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          id={`${idPrefix}-model-input`}
          type="text"
          value={modelDraft}
          onChange={(e) => onChangeModel?.(e.target.value)}
          placeholder={DEFAULT_GEMINI_MODEL}
          className="w-full min-w-0 px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
        />
      </div>

      {fetchStatus && (
        <p
          className={`text-[10px] leading-snug ${
            fetchStatus.ok ? 'text-emerald-700' : 'text-red-600'
          }`}
        >
          {fetchStatus.message}
        </p>
      )}

      {/* Collapsible Advanced Routing & Thinking Settings */}
      <div className="border-t border-[#EFECE5] pt-2">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-1 text-[10.5px] font-semibold text-[#52525B] hover:text-[#18181B] transition-colors"
        >
          <span>進階分流與思考設定</span>
          <span className="inline-flex items-center gap-1 text-[9.5px] font-mono text-[#71717A]">
            {liteModelDraft ? `Lite:${liteModelDraft.replace(/^gemini-/, '')}` : '跟隨主力'}
            {thinkingLevelDraft && thinkingLevelDraft !== 'default'
              ? ` · 思考:${thinkingLevelDraft === 'low' ? '低' : '中'}`
              : ''}
            {advancedOpen ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </span>
        </button>

        {advancedOpen && (
          <div className="mt-2 p-2.5 bg-[#FAF9F6] border border-[#E2DFD7] space-y-2.5 min-w-0">
            <p className="text-[10px] text-[#71717A] leading-snug">
              主力模型：<span className="font-mono text-[#18181B]">{modelDraft || DEFAULT_GEMINI_MODEL}</span>（用於襯衫／旅行執袋）
            </p>

            {/* Lightweight model routing */}
            <div className="space-y-1 min-w-0">
              <label
                htmlFor={`${idPrefix}-lite-model-select`}
                className="block text-[10px] font-semibold text-[#52525B]"
              >
                輕量模型（AI 入衫／批量分類／錨點微調）
              </label>
              <select
                id={`${idPrefix}-lite-model-select`}
                value={
                  liteDropdownOptions.some((o) => o.id === (liteModelDraft || '').trim())
                    ? (liteModelDraft || '').trim()
                    : '__custom__'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') return;
                  onChangeLiteModel?.(val);
                }}
                className="w-full min-w-0 px-2 py-1 text-[10.5px] bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono truncate"
              >
                {liteDropdownOptions.map((opt) => (
                  <option key={opt.id || '__follow__'} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
                <option value="__custom__">自訂模型 ID...</option>
              </select>
              {liteModelDraft !== '' && (
                <input
                  type="text"
                  value={liteModelDraft}
                  onChange={(e) => onChangeLiteModel?.(e.target.value)}
                  placeholder="例如 gemini-3.5-flash-lite"
                  className="w-full min-w-0 px-2 py-1 text-[10.5px] bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono"
                />
              )}
            </div>

            {/* Thinking level */}
            <div className="space-y-1">
              <span className="block text-[10px] font-semibold text-[#52525B]">
                思考等級（Thinking Level，不支援時自動忽略）
              </span>
              <div className="grid grid-cols-3 gap-1">
                {GEMINI_THINKING_LEVEL_OPTIONS.map((opt) => {
                  const active = (thinkingLevelDraft || 'default') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeThinkingLevel?.(opt.id)}
                      className={`py-1 px-1.5 text-[10px] font-semibold border transition-colors ${
                        active
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#9A5B32]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Latest Gemini API usageMetadata readout */}
      {lastUsage && (
        <div className="pt-1.5 border-t border-[#EFECE5] flex items-start gap-1.5 text-[9.5px] font-mono text-[#71717A] leading-relaxed min-w-0">
          <Activity className="w-3 h-3 text-[#9A5B32] shrink-0 mt-0.5" />
          <span className="break-all">
            最近呼叫：<span className="text-[#18181B]">{lastUsage.model}</span>
            {typeof lastUsage.latencyMs === 'number' ? ` · ${lastUsage.latencyMs}ms` : ''} · In{' '}
            {lastUsage.inputTokens ?? '-'} / Out {lastUsage.outputTokens ?? '-'}
            {lastUsage.thinkingTokens ? ` / Think ${lastUsage.thinkingTokens}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
