import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Check,
  Send,
  Settings2,
  Eye,
  EyeOff,
  CloudSun,
  Droplets,
  Minus,
  Plus,
  RotateCcw,
  RefreshCw,
  Loader2,
  KeyRound,
  Cpu,
  X,
  Info,
} from 'lucide-react';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_BASE_URL,
  DEFAULT_OPENAI_MODEL,
  PRESET_OPENAI_MODELS,
  buildStylingPrompt,
  resolveEffectiveApiKey,
  runStylistChatWithFallback,
} from '../utils/stylistEngine';
import {
  ENV_GEMINI_API_KEY,
  ENV_OPENAI_API_KEY,
} from '../utils/supabaseClient';

const CUSTOM_MODEL_OPTION = '__custom__';

const QUICK_SCENARIOS = [
  '今日 18 度濕度 80%，要去見工，需要 Smart Casual 兼顯瘦比例',
  '1月去福岡行街點襯，想要 29CM 韓系復古層次感',
  '週末約會行咖啡店，想顯高俐落帶一點韓系溫柔',
];

export default function AiStylistPanel({
  items,
  canvasItems,
  pinnedItemIds = [],
  recentHistory = [],
  seasonMode = 'all',
  isAcIndoorMode = false,
  onToggleAcIndoorMode,
  isSmartCasual = false,
  onTogglePinItem,
  onClearPinnedItems,
  weather,
  weatherLoading,
  selectedCity,
  onSelectCity,
  onRefreshWeather,
  onAdjustTemp,
  onResetManualTemp,
  scenarioText,
  onChangeScenarioText,
  aiProvider = 'openai',
  geminiApiKey = '',
  geminiModel = DEFAULT_GEMINI_MODEL,
  geminiThinkingLevel = 'default',
  openaiApiKey = '',
  openaiBaseUrl = DEFAULT_OPENAI_BASE_URL,
  openaiModel = DEFAULT_OPENAI_MODEL,
  onSaveAiConfig,
  onOpenApiSettings,
  onNotify,
  isOffline = false,
}) {
  const [showSettings, setShowSettings] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(openaiApiKey || '');
  const [baseUrlDraft, setBaseUrlDraft] = useState(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
  const [modelDraft, setModelDraft] = useState(openaiModel || DEFAULT_OPENAI_MODEL);
  const [showKeyText, setShowKeyText] = useState(false);

  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        '你好！我是你的 29CM 專屬 AI 造型師。我會自動讀取你的電子衣櫃、香港天文台屯門實時溫濕度與目前畫布單品。\n\n現已支援 Google Gemini ＋ OpenAI 雙引擎與三層自動備援（額度滿或未填 Key 時自動轉用本地智能引擎）！',
    },
  ]);

  const chatListRef = useRef(null);
  const summerRuleTipRef = useRef(null);
  const [summerRuleTipPinned, setSummerRuleTipPinned] = useState(false);
  const [summerRuleTipHovered, setSummerRuleTipHovered] = useState(false);
  const showSummerRuleTip = summerRuleTipPinned || summerRuleTipHovered;
  const isSummerRuleActive = seasonMode === 'summer' || (weather?.temp ?? 18) >= 27;

  useEffect(() => {
    if (!showSummerRuleTip) return undefined;
    const handleOutside = (e) => {
      if (summerRuleTipRef.current && !summerRuleTipRef.current.contains(e.target)) {
        setSummerRuleTipPinned(false);
        setSummerRuleTipHovered(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setSummerRuleTipPinned(false);
        setSummerRuleTipHovered(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showSummerRuleTip]);

  useEffect(() => {
    setApiKeyDraft(openaiApiKey || '');
    setBaseUrlDraft(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
    setModelDraft(openaiModel || DEFAULT_OPENAI_MODEL);
  }, [openaiApiKey, openaiBaseUrl, openaiModel]);

  useEffect(() => {
    if (messages.length > 1 || chatLoading) {
      const el = chatListRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [messages, chatLoading]);

  const handleSaveSettings = (e) => {
    e.preventDefault();
    const cleanedKey = apiKeyDraft.trim();
    const cleanedBase = baseUrlDraft.trim().replace(/\/+$/, '') || DEFAULT_OPENAI_BASE_URL;
    const cleanedModel = modelDraft.trim() || DEFAULT_OPENAI_MODEL;
    setBaseUrlDraft(cleanedBase);
    setModelDraft(cleanedModel);
    onSaveAiConfig?.({
      aiProvider,
      geminiApiKey,
      geminiModel,
      openaiApiKey: cleanedKey,
      openaiBaseUrl: cleanedBase,
      openaiModel: cleanedModel,
    });
    setShowSettings(false);
    onNotify?.(
      cleanedKey
        ? `🤖 已儲存 OpenAI 設定（模型：${cleanedModel}）`
        : `🤖 已更新模型為 ${cleanedModel}`
    );
  };

  const pinnedItems = useMemo(
    () =>
      (pinnedItemIds || [])
        .map((id) => items.find((i) => i.id === id))
        .filter(Boolean),
    [pinnedItemIds, items]
  );

  const handleCopyPrompt = async () => {
    const promptText = buildStylingPrompt({
      items,
      weather,
      scenarioText,
      canvasItems,
      pinnedItemIds,
      recentHistory,
      seasonMode,
      isAcIndoorMode,
      isSmartCasual,
      userQuestion: chatInput.trim(),
    });

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(promptText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = promptText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedPrompt(true);
      onNotify('已複製完整衣櫃＋天氣＋畫布穿搭 Prompt 到剪貼簿！');
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      onNotify('複製失敗，請檢查瀏覽器剪貼簿權限', 'error');
    }
  };

  const hasEffectiveGemini = Boolean(resolveEffectiveApiKey(geminiApiKey, ENV_GEMINI_API_KEY));
  const hasEffectiveOpenAi = Boolean(resolveEffectiveApiKey(openaiApiKey, ENV_OPENAI_API_KEY));
  const hasAnyEffectiveKey = hasEffectiveGemini || hasEffectiveOpenAi;
  const activeEngineBadge = !hasAnyEffectiveKey
    ? '本地智能引擎'
    : aiProvider === 'gemini'
    ? hasEffectiveGemini
      ? `Gemini · ${geminiModel || DEFAULT_GEMINI_MODEL}`
      : `備援 OpenAI · ${openaiModel || DEFAULT_OPENAI_MODEL}`
    : hasEffectiveOpenAi
    ? `OpenAI · ${openaiModel || DEFAULT_OPENAI_MODEL}`
    : `備援 Gemini · ${geminiModel || DEFAULT_GEMINI_MODEL}`;

  const handleSendChat = async (customText) => {
    if (isOffline) {
      onNotify?.('離線中暫不可用 AI 造型顧問', 'info');
      return;
    }
    const question = (typeof customText === 'string' ? customText : chatInput).trim();
    if (!question || chatLoading) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: question };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');

    setChatLoading(true);
    try {
      const result = await runStylistChatWithFallback({
        primaryProvider: aiProvider,
        geminiApiKey,
        envGeminiApiKey: ENV_GEMINI_API_KEY,
        geminiModel,
        geminiThinkingLevel,
        openaiApiKey,
        envOpenaiApiKey: ENV_OPENAI_API_KEY,
        openaiBaseUrl,
        openaiModel,
        items,
        weather,
        scenarioText,
        canvasItems,
        pinnedItemIds,
        recentHistory,
        seasonMode,
        isAcIndoorMode,
        isSmartCasual,
        userMessage: question,
        chatHistory: messages.filter((m) => m.id !== 'welcome'),
      });
      const content = result.fallbackNotice
        ? `（${result.fallbackNotice}）\n\n${result.reply}`
        : result.reply;
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', content },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <aside className="h-full flex flex-col bg-[#F6F5F2] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E2DFD7] flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
            03 // AI 造型顧問
          </p>
          <h2 className="text-sm font-bold tracking-wide text-[#18181B]">AI 造型師顧問</h2>
          <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
            按天氣與場合獲得穿搭建議
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onOpenApiSettings) {
              onOpenApiSettings();
            } else {
              setShowSettings((v) => !v);
            }
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border transition-colors ${
            showSettings
              ? 'bg-[#18181B] text-white border-[#18181B]'
              : 'bg-white text-[#18181B] border-[#E2DFD7] hover:border-[#18181B]'
          }`}
        >
          <Settings2 className="w-3 h-3" />
          <span>API 設定</span>
          {hasAnyEffectiveKey && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title={activeEngineBadge} />
          )}
        </button>
      </div>

      {/* Collapsible OpenAI API Key, Base URL & Model Settings Drawer */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="px-4 py-3 bg-white border-b border-[#18181B]/15 space-y-2.5 shrink-0 animate-editorial-in"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                <KeyRound className="w-3 h-3 text-[#9A5B32]" />
                <span>OpenAI API Key</span>
              </label>
              <span className="font-mono text-[9.5px] px-1.5 py-0.5 bg-[#F4EAE2] text-[#7C4421] truncate max-w-[140px]">
                {openaiModel || DEFAULT_OPENAI_MODEL}
              </span>
            </div>
            <div className="relative">
              <input
                type={showKeyText ? 'text' : 'password'}
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="貼上 sk-... API Key（留空則用本地引擎）"
                className="w-full pr-8 pl-2.5 py-1.5 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKeyText((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                aria-label={showKeyText ? '隱藏 API Key' : '顯示 API Key'}
              >
                {showKeyText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
              <Cpu className="w-3 h-3 text-[#9A5B32]" />
              <span>模型 / Base URL</span>
            </label>
            <input
              type="text"
              list="panel-openai-model-list"
              value={modelDraft}
              onChange={(e) => setModelDraft(e.target.value)}
              placeholder={DEFAULT_OPENAI_MODEL}
              className="w-full px-2.5 py-1 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
            />
            <datalist id="panel-openai-model-list">
              {PRESET_OPENAI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </datalist>
            <input
              type="url"
              value={baseUrlDraft}
              onChange={(e) => setBaseUrlDraft(e.target.value)}
              placeholder={DEFAULT_OPENAI_BASE_URL}
              className="w-full px-2.5 py-1 text-xs bg-[#F6F5F2] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <p className="text-[10px] text-[#71717A]">未填 Key 自動使用本地智能引擎</p>
            <div className="flex items-center gap-1.5">
              {openaiApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyDraft('');
                    onSaveAiConfig?.({
                      aiProvider,
                      geminiApiKey,
                      geminiModel,
                      openaiApiKey: '',
                      openaiBaseUrl: baseUrlDraft.trim() || DEFAULT_OPENAI_BASE_URL,
                      openaiModel: modelDraft.trim() || DEFAULT_OPENAI_MODEL,
                    });
                    onNotify?.('已移除 OpenAI API Key');
                  }}
                  className="px-2 py-1 text-[10.5px] text-red-600 hover:bg-red-50"
                >
                  清除 Key
                </button>
              )}
              <button
                type="submit"
                className="px-3 py-1 bg-[#18181B] text-white text-[11px] font-medium hover:bg-[#9A5B32] transition-colors"
              >
                儲存設定
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Scrollable Body: Weather Card + Scenario Box + Dual AI Chat */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 min-h-0">
        {/* 1. Weather Card with City Switch & Manual Temperature Testing */}
        <div className="bg-white border border-[#E2DFD7] p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="inline-flex border border-[#E2DFD7] bg-[#F6F5F2] p-0.5">
              {[
                { id: 'hongkong', label: '屯門' },
                { id: 'fukuoka', label: '福岡' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCity(c.id)}
                  className={`px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    selectedCity === c.id
                      ? 'bg-[#18181B] text-white'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRefreshWeather}
              disabled={isOffline}
              title={
                isOffline
                  ? `離線快取 · 最後更新 ${weather?.fetchedAt || '未知'}`
                  : '重新抓取香港天文台（屯門）實時天氣'
              }
              className="inline-flex items-center gap-1 text-[10px] font-mono text-[#71717A] hover:text-[#9A5B32] disabled:opacity-55 disabled:cursor-not-allowed transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${!isOffline && weatherLoading ? 'animate-spin' : ''}`} />
              <span>
                {isOffline
                  ? `離線快取 · ${weather?.fetchedAt || '預設氣象'}`
                  : weather?.isManual
                  ? '手動模擬'
                  : weather?.source === 'hko'
                  ? '香港天文台（屯門）'
                  : weather?.isLive
                  ? 'Open-Meteo 即時'
                  : '預設氣象'}
              </span>
            </button>
          </div>

          <div className="flex items-end justify-between gap-2 mb-2.5">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tracking-tight text-[#18181B] leading-none">
                {weather?.temp ?? 18}°C
              </span>
              <span className="text-xs text-[#52525B]">{weather?.condition || '多雲'}</span>
            </div>
            <div className="flex items-center gap-1 text-xs font-mono text-[#52525B] bg-[#F6F5F2] px-2 py-0.5 border border-[#E2DFD7]">
              <Droplets className="w-3 h-3 text-[#9A5B32]" />
              <span>濕度 {weather?.humidity ?? 70}%</span>
            </div>
          </div>

          {/* Manual Temp Adjustment Slider */}
          <div className="pt-2 border-t border-[#F0EDE6]">
            <div className="flex items-center justify-between text-[10px] text-[#71717A] mb-1.5">
              <span className="inline-flex items-center gap-1">
                <CloudSun className="w-3 h-3 text-[#9A5B32]" />
                微調氣溫測試穿搭
              </span>
              {weather?.isManual && (
                <button
                  type="button"
                  onClick={onResetManualTemp}
                  className="inline-flex items-center gap-0.5 text-[#9A5B32] hover:underline"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  還原即時
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAdjustTemp((weather?.temp ?? 18) - 1)}
                className="w-6 h-6 flex items-center justify-center border border-[#E2DFD7] hover:border-[#18181B] bg-[#FAF9F6] text-[#18181B]"
                aria-label="降低溫度"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={0}
                max={36}
                value={weather?.temp ?? 18}
                onChange={(e) => onAdjustTemp(Number(e.target.value))}
                className="editorial-range flex-1"
              />
              <button
                type="button"
                onClick={() => onAdjustTemp((weather?.temp ?? 18) + 1)}
                className="w-6 h-6 flex items-center justify-center border border-[#E2DFD7] hover:border-[#18181B] bg-[#FAF9F6] text-[#18181B]"
                aria-label="提高溫度"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* 1.2 Hong Kong Summer & AC Indoor Mode Toggle Card */}
        <div className="relative bg-white border border-[#E2DFD7] p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-[#18181B] flex items-center gap-1.5 flex-wrap">
                <span>❄️ 冷氣房／室內多</span>
                <span
                  className={`px-1.5 py-0.5 border text-[9.5px] font-semibold whitespace-nowrap ${
                    isSummerRuleActive
                      ? 'bg-[#F4EAE2] border-[#9A5B32]/35 text-[#7C4421]'
                      : 'bg-[#FAF9F6] border-[#E2DFD7] text-[#71717A]'
                  }`}
                >
                  {isSummerRuleActive ? '☀️ 夏日規矩生效中' : '☀️ 夏日規矩'}
                </span>

                <div
                  ref={summerRuleTipRef}
                  onMouseEnter={() => setSummerRuleTipHovered(true)}
                  onMouseLeave={() => setSummerRuleTipHovered(false)}
                  className="inline-flex items-center"
                >
                  <button
                    type="button"
                    aria-label="查看夏日規矩說明"
                    aria-expanded={showSummerRuleTip}
                    onClick={() => setSummerRuleTipPinned((v) => !v)}
                    title="點擊或懸停查看夏日規矩分類與篩選說明"
                    className={`inline-flex items-center justify-center w-5 h-5 rounded-full border transition-colors shrink-0 ${
                      showSummerRuleTip
                        ? 'bg-[#18181B] border-[#18181B] text-white'
                        : 'bg-[#F4EAE2] border-[#9A5B32]/45 text-[#7C4421] hover:bg-[#9A5B32] hover:text-white'
                    }`}
                  >
                    <Info className="w-3 h-3" />
                  </button>

                  {showSummerRuleTip && (
                    <div
                      role="tooltip"
                      className="absolute inset-x-0 top-full mt-1.5 z-40 bg-[#18181B] text-white border border-[#9A5B32]/55 shadow-float p-3 text-left animate-editorial-in"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <p className="text-[11px] font-bold text-[#F4EAE2]">
                          ☀️ 夏日規矩說明
                        </p>
                        <button
                          type="button"
                          aria-label="關閉夏日規矩說明"
                          onClick={() => {
                            setSummerRuleTipPinned(false);
                            setSummerRuleTipHovered(false);
                          }}
                          className="text-[#A1A1AA] hover:text-white p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <ul className="space-y-1.5 text-[10.5px] font-normal text-[#E4E4E7] leading-relaxed">
                        <li>
                          <span className="text-[#D8B296] font-semibold">• 生效條件：</span>
                          切換至「☀️ 夏天衣櫃」或氣溫達 27°C 或以上時，「夏日規矩」自動生效。
                        </li>
                        <li>
                          <span className="text-[#D8B296] font-semibold">• 衣櫃分類：</span>
                          短袖上衣、短褲及涼鞋預設歸入「☀️ 夏天衣櫃」；長袖、外套、針織及冷帽（Beanie）、頸巾、手套等秋冬配飾預設歸入「❄️ 秋冬衣櫃」（一般長褲、鞋履及袋款四季通用）。
                        </li>
                        <li>
                          <span className="text-[#D8B296] font-semibold">• AI 篩選：</span>
                          夏日規矩下預設清爽單穿（開啟「冷氣房／室內多」會額外加一件薄長袖外搭），並自動排除秋冬外套及冷帽、頸巾等保暖配飾。
                        </li>
                        <li>
                          <span className="text-[#D8B296] font-semibold">• 手動調整：</span>
                          如需更改單品所屬衣櫃，請點擊單品進入「單品詳情頁」手動切換，變更會自動同步至 Supabase 雲端。
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-[#71717A] leading-snug mt-0.5">
                {isAcIndoorMode
                  ? '已開啟：夏日／≥27°C 會額外配搭薄長袖裇衫或輕薄外搭擋冷氣'
                  : '關閉中：夏日／≥27°C 預設單穿（短袖 T 裇／短袖裇衫內搭基礎 T 裇），著重版型、層次與鞋袋配搭'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isAcIndoorMode}
              aria-label="切換冷氣房／室內多設定"
              onClick={onToggleAcIndoorMode}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                isAcIndoorMode
                  ? 'bg-[#3B4D61] border-[#3B4D61]'
                  : 'bg-[#E2DFD7] border-[#D8D4CB]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  isAcIndoorMode ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        {/* 1.5 Pinned Must-Wear Items Card (Always shown when locked items exist) */}
        {pinnedItems.length > 0 && (
          <div className="bg-[#FFFDF9] border border-[#9A5B32]/50 p-3 space-y-2 animate-editorial-in">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#7C4421]">
                📌 已鎖定必穿單品 ({pinnedItems.length})
              </span>
              <button
                type="button"
                onClick={onClearPinnedItems}
                className="text-[10.5px] font-semibold text-[#9A5B32] hover:text-red-600 underline underline-offset-2"
              >
                清除鎖定
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {pinnedItems.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F4EAE2]/70 border border-[#9A5B32]/35 text-[10.5px] font-medium text-[#18181B] max-w-full"
                >
                  <span className="font-mono text-[9px] text-[#9A5B32] shrink-0">
                    {p.category}
                  </span>
                  <span className="truncate">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => onTogglePinItem?.(p.id)}
                    title={`解除鎖定 ${p.name}`}
                    className="text-[#71717A] hover:text-red-600 shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <p className="text-[10px] text-[#71717A]">
              一鍵搭配、內置 AI 對話及複製 Prompt 皆會強制保留上述單品並補齊其餘部位。
            </p>
          </div>
        )}

        {/* 2. Scenario Box */}
        <div className="bg-white border border-[#E2DFD7] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold text-[#18181B] tracking-wide">
              自由情境需求 (Scenario Box)
            </label>
            {scenarioText && (
              <button
                type="button"
                onClick={() => onChangeScenarioText('')}
                className="text-[10px] text-[#71717A] hover:text-[#18181B]"
              >
                清空
              </button>
            )}
          </div>
          <textarea
            rows={2}
            value={scenarioText}
            onChange={(e) => onChangeScenarioText(e.target.value)}
            placeholder="例如：今日 18 度濕度 80%，要去見工，需要 Smart Casual 兼顯瘦比例..."
            className="w-full p-2 text-xs bg-[#FAF9F6] border border-[#E2DFD7] focus:border-[#18181B] focus:bg-white focus:outline-none resize-none leading-relaxed placeholder:text-[#A1A1AA]"
          />
          <div className="flex flex-wrap gap-1">
            {['見工 Smart Casual', '1月福岡行街', '約會韓系溫柔'].map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => onChangeScenarioText(QUICK_SCENARIOS[idx])}
                className="px-2 py-0.5 text-[10px] bg-[#F6F5F2] hover:bg-[#F4EAE2] text-[#52525B] hover:text-[#7C4421] border border-[#E2DFD7] transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Prominent One-Click Copy Prompt Button (Always Available) */}
        <button
          type="button"
          onClick={handleCopyPrompt}
          className={`w-full py-2.5 px-3 border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
            copiedPrompt
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border-[#9A5B32]/40'
          }`}
        >
          {copiedPrompt ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>已複製完整配搭 Prompt！可直接貼到 AI 對話</span>
            </>
          ) : (
            <span>📋 一鍵複製配搭 Prompt</span>
          )}
        </button>

        {/* 4. Built-in OpenAI + Local Fallback AI Chat Feed */}
        <div className="bg-white border border-[#E2DFD7] flex flex-col">
          <div className="px-3 py-2 border-b border-[#F0EDE6] flex items-center justify-between bg-[#FAF9F6]">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#18181B]">
              <Sparkles className="w-3 h-3 text-[#9A5B32]" />
              內置 AI 造型顧問
            </span>
            <span
              className="font-mono text-[9.5px] text-[#71717A] truncate max-w-[165px]"
              title={activeEngineBadge}
            >
              {activeEngineBadge}
            </span>
          </div>

          <div
            ref={chatListRef}
            className="p-3 space-y-2.5 max-h-[260px] md:max-h-[300px] overflow-y-auto"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] px-3 py-2 text-[11.5px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#18181B] text-white'
                      : 'bg-[#F6F5F2] border border-[#E2DFD7] text-[#18181B]'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 px-3 py-2 bg-[#F6F5F2] border border-[#E2DFD7] text-[11px] text-[#71717A]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A5B32]" />
                  <span>AI 造型師正在分析衣櫃與 175cm 比例...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Question Chips */}
          <div className="px-2.5 py-1.5 border-t border-[#F0EDE6] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {isOffline ? (
              <span className="text-[10.5px] text-[#7C4421] bg-[#F4EAE2]/80 border border-[#9A5B32]/30 px-2 py-0.5 whitespace-nowrap">
                離線中暫不可用 AI 對話（恢復連線後即可繼續）
              </span>
            ) : (
              [
                '點評目前畫布穿搭與捲袖/層次細節',
                '用這批單品給我 2 套顯瘦方案',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSendChat(q)}
                  className="shrink-0 px-2 py-0.5 text-[10px] bg-[#FAF9F6] hover:bg-[#18181B] hover:text-white text-[#52525B] border border-[#E2DFD7] transition-colors"
                >
                  {q}
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Chat Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendChat();
        }}
        className="px-3.5 py-2.5 pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-2.5 bg-white border-t border-[#E2DFD7] flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          disabled={isOffline}
          placeholder={isOffline ? '離線中暫不可用...' : '詢問搭配、層次穿法或顯瘦比例...'}
          className="flex-1 px-2.5 py-1.5 text-xs bg-[#F6F5F2] border border-[#E2DFD7] focus:border-[#18181B] focus:bg-white focus:outline-none disabled:opacity-55 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={isOffline || chatLoading || !chatInput.trim()}
          title={isOffline ? '離線中暫不可用' : '發送訊息'}
          className="px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1 transition-colors shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>發送</span>
        </button>
      </form>
    </aside>
  );
}
