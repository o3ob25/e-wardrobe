import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Database,
  History,
  Download,
  Upload,
  Loader2,
  KeyRound,
  UserCheck,
  Cloud,
  CloudOff,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Users,
  Cpu,
  ShieldCheck,
  Table2,
  Smartphone,
  ChevronDown,
  ChevronUp,
  Wifi,
  WifiOff,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import {
  CHANGELOG_ENTRIES,
  APP_VERSION,
  formatVersionLabel,
} from '../data/changelog';
import GeminiModelControls from './GeminiModelControls';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_BASE_URL,
  DEFAULT_OPENAI_MODEL,
  PRESET_OPENAI_MODELS,
  resolveEffectiveApiKey,
  normalizeGeminiModelId,
  testGeminiConnection,
  testOpenAiConnection,
} from '../utils/stylistEngine';
import {
  ENV_GEMINI_API_KEY,
  ENV_OPENAI_API_KEY,
} from '../utils/supabaseClient';

const OPENAI_ENDPOINT_PRESETS = [
  { label: 'OpenAI 官方', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { label: 'DeepSeek', url: 'https://api.deepseek.com', model: 'deepseek-chat' },
];

export default function SettingsModal({
  itemCount = 0,
  profile = null,
  profileName = 'Samuel',
  syncStatus = 'idle',
  lastSyncedAt = '',
  syncError = '',
  syncProgressText = '',
  isSupabaseConfigured = false,
  isOffline = false,
  manualOffline = false,
  offlineStatusLabel = '正常連線',
  cachedImageCount = 0,
  pendingSyncCount = 0,
  preloadingImages = false,
  preloadProgressText = '',
  onToggleManualOffline,
  onPreloadThumbnails,
  onClearOfflineCache,
  onRetryPendingSync,
  onUpdateCurrentProfile,
  onForceCloudPush,
  onForceCloudPull,
  onSwitchProfile,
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
  onOpenApiSettings,
  showMobileAiTab = true,
  onToggleShowMobileAiTab,
  defaultStartTab = 'wardrobe',
  onChangeDefaultStartTab,
  onOpenCatalogView,
  onExportJson,
  onImportJsonFile,
  onNotify,
  onClose,
}) {
  const fileInputRef = useRef(null);
  const [showOlderChangelog, setShowOlderChangelog] = useState(false);

  // User & PIN states
  const [nameDraft, setNameDraft] = useState(profile?.name || profileName || 'Samuel');
  const [pinEnabledDraft, setPinEnabledDraft] = useState(Boolean(profile?.pinEnabled));
  const [pinCodeDraft, setPinCodeDraft] = useState(profile?.pinCode || '');
  const [showPinText, setShowPinText] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFormError, setProfileFormError] = useState('');

  // Dual AI Engine states (Google Gemini + OpenAI Chat Completions)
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
    setNameDraft(profile?.name || profileName || 'Samuel');
    setPinEnabledDraft(Boolean(profile?.pinEnabled));
    setPinCodeDraft(profile?.pinCode || '');
    setProfileFormError('');
  }, [profile, profileName]);

  useEffect(() => {
    setProviderDraft(aiProvider === 'gemini' ? 'gemini' : 'openai');
    setGeminiKeyDraft(geminiApiKey || '');
    setGeminiModelDraft(geminiModel || DEFAULT_GEMINI_MODEL);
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

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile?.(file);
    }
    e.target.value = '';
  };

  const handleSaveUserSettings = async (e) => {
    e.preventDefault();
    const cleanedName = nameDraft.trim();
    const cleanedPin = pinCodeDraft.replace(/\D/g, '').slice(0, 6);

    if (!cleanedName) {
      setProfileFormError('請輸入用戶顯示名稱');
      return;
    }
    if (pinEnabledDraft && !/^\d{4,6}$/.test(cleanedPin)) {
      setProfileFormError('開啟密碼鎖時，請輸入 4 至 6 位數字密碼');
      return;
    }

    setProfileFormError('');
    setProfileSaving(true);
    try {
      await onUpdateCurrentProfile?.({
        name: cleanedName,
        pinEnabled: pinEnabledDraft,
        pinCode: cleanedPin,
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveAiSettings = (e) => {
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

    setGeminiModelDraft(cleanedGeminiModel);
    setGeminiLiteModelDraft(cleanedGeminiLiteModel);
    setGeminiThinkingLevelDraft(cleanedThinkingLevel);
    setBaseUrlDraft(cleanedBase);
    setOpenAiModelDraft(cleanedOpenAiModel);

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

    const primaryLabel =
      nextProvider === 'gemini'
        ? `Google Gemini (${cleanedGeminiModel})`
        : `OpenAI (${cleanedOpenAiModel})`;
    onNotify?.(`🤖 已儲存雙引擎設定｜主力：${primaryLabel}`);
  };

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

  const formattedLastSync = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString('zh-HK', {
        hour: '2-digit',
        minute: '2-digit',
        month: '2-digit',
        day: '2-digit',
      })
    : '尚未同步';

  const hasGeminiKey = Boolean(resolveEffectiveApiKey(geminiApiKey, ENV_GEMINI_API_KEY));
  const hasOpenAiKey = Boolean(resolveEffectiveApiKey(openaiApiKey, ENV_OPENAI_API_KEY));
  const hasAnyCloudKey = hasGeminiKey || hasOpenAiKey;
  const primaryLabel = providerDraft === 'gemini' ? 'Google Gemini' : 'OpenAI';
  const secondaryLabel = providerDraft === 'gemini' ? 'OpenAI' : 'Google Gemini';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="衣櫃設定與更新日誌"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-full sm:max-w-2xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[90dvh] md:max-h-[90vh] flex flex-col overflow-hidden animate-editorial-in"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              SETTINGS // 系統與同步設定
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-[#18181B]">設定與更新日誌</h3>
              <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4EAE2] text-[#7C4421] border border-[#9A5B32]/35 tabular-nums">
                {formatVersionLabel(APP_VERSION)}
              </span>
            </div>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              管理帳戶、同步狀態、AI 清單與更新日誌
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉設定視窗"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 w-full max-w-full overflow-y-scroll overflow-x-hidden [scrollbar-gutter:stable] touch-pan-y overscroll-contain p-4 sm:p-5 space-y-5">
          {/* 更新日誌（直接融入背景，不設卡片框或數字序號） */}
          <section className="pb-4 border-b border-[#E2DFD7] space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <History className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  更新日誌
                </h4>
              </div>
              <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                目前 {formatVersionLabel(APP_VERSION)} · 共 {CHANGELOG_ENTRIES.length} 個版本
              </span>
            </div>

            {CHANGELOG_ENTRIES[0] && (
              <div className="border-t border-[#E2DFD7] pt-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#9A5B32] text-white tabular-nums shrink-0">
                      {formatVersionLabel(CHANGELOG_ENTRIES[0].version)}
                    </span>
                    <span className="text-xs font-bold text-[#18181B] break-words">
                      {CHANGELOG_ENTRIES[0].title}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#71717A] whitespace-nowrap tabular-nums">
                    {CHANGELOG_ENTRIES[0].date}
                    {CHANGELOG_ENTRIES[0].commit && CHANGELOG_ENTRIES[0].commit !== '最新'
                      ? ` · ${CHANGELOG_ENTRIES[0].commit}`
                      : ''}
                  </span>
                </div>
                <ul className="space-y-1">
                  {CHANGELOG_ENTRIES[0].changes.map((line, i) => (
                    <li
                      key={i}
                      className="text-[11px] text-[#52525B] leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-[#9A5B32]"
                    >
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {CHANGELOG_ENTRIES.length > 1 && (
              <div className="border-t border-[#E2DFD7] pt-2.5 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowOlderChangelog((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525B] hover:text-[#18181B] transition-colors"
                >
                  {showOlderChangelog ? (
                    <ChevronUp className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                  )}
                  <span className="tabular-nums">
                    {showOlderChangelog
                      ? '收起較舊版本紀錄'
                      : `展開較舊版本紀錄（${CHANGELOG_ENTRIES.length - 1} 個版本）`}
                  </span>
                </button>

                {showOlderChangelog && (
                  <div className="max-h-72 overflow-y-auto pr-1 divide-y divide-[#E2DFD7]">
                    {CHANGELOG_ENTRIES.slice(1).map((entry) => (
                      <div key={`${entry.version}-${entry.commit}`} className="py-2.5 first:pt-1 last:pb-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#18181B] text-[#F4EAE2] tabular-nums shrink-0">
                              {formatVersionLabel(entry.version)}
                            </span>
                            <span className="text-xs font-bold text-[#18181B] break-words">
                              {entry.title}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-[#71717A] whitespace-nowrap tabular-nums">
                            {entry.date}
                            {entry.commit && entry.commit !== '最新' ? ` · ${entry.commit}` : ''}
                          </span>
                        </div>
                        <ul className="space-y-1 mt-1">
                          {entry.changes.map((line, i) => (
                            <li
                              key={i}
                              className="text-[11px] text-[#52525B] leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-[#9A5B32]"
                            >
                              {line}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 離線模式 */}
          <section
            data-testid="settings-offline-section"
            className="bg-white border border-[#E2DFD7] p-4 space-y-3 min-w-0"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                {isOffline ? (
                  <WifiOff className="w-4 h-4 text-[#9A5B32] shrink-0" />
                ) : (
                  <Wifi className="w-4 h-4 text-[#9A5B32] shrink-0" />
                )}
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  離線模式
                </h4>
              </div>
              <span
                className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 border ${
                  isOffline
                    ? 'bg-[#F4EAE2] border-[#9A5B32]/40 text-[#7C4421]'
                    : 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                }`}
              >
                {offlineStatusLabel}
              </span>
            </div>

            {/* Manual Offline Toggle (two-way synced with TopNav Wi-Fi pill) */}
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#18181B]">手動離線模式</p>
                <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                  開啟後強制使用本機快取並停止所有對外網路請求，與頂部 Wi-Fi 開關即時同步；關閉時自動連線（弱訊號逾時 3 秒自動切換）。
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={manualOffline}
                aria-label="手動離線模式"
                data-testid="settings-manual-offline-switch"
                onClick={() => onToggleManualOffline?.(!manualOffline)}
                className="inline-flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <span className="text-[10.5px] font-medium text-[#52525B] whitespace-nowrap">
                  {manualOffline ? '已開啟' : '自動連線'}
                </span>
                <span
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                    manualOffline ? 'bg-[#9A5B32] justify-end' : 'bg-[#D8D4CB] justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
                </span>
              </button>
            </div>

            {/* Status Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] px-2.5 py-2 min-w-0">
                <p className="text-[10px] text-[#71717A]">目前連線狀態</p>
                <p className="text-[11.5px] font-semibold text-[#18181B] mt-0.5 truncate">
                  {offlineStatusLabel}
                </p>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] px-2.5 py-2 min-w-0">
                <p className="text-[10px] text-[#71717A]">已快取圖片數</p>
                <p className="font-mono text-[11.5px] font-semibold text-[#18181B] mt-0.5 tabular-nums">
                  {cachedImageCount} 張
                </p>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] px-2.5 py-2 min-w-0">
                <p className="text-[10px] text-[#71717A]">上次同步時間</p>
                <p className="font-mono text-[11px] font-semibold text-[#18181B] mt-0.5 truncate tabular-nums">
                  {formattedLastSync}
                </p>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] px-2.5 py-2 min-w-0">
                <p className="text-[10px] text-[#71717A]">待同步項目數</p>
                <p
                  className={`font-mono text-[11.5px] font-semibold mt-0.5 tabular-nums ${
                    pendingSyncCount > 0 ? 'text-[#9A5B32]' : 'text-[#18181B]'
                  }`}
                >
                  {pendingSyncCount} 項
                </p>
              </div>
            </div>

            {preloadProgressText && (
              <p className="text-[10.5px] text-[#9A5B32] font-mono tabular-nums">
                {preloadProgressText}
              </p>
            )}

            {pendingSyncCount > 0 && (
              <p className="text-[10.5px] text-[#7C4421] bg-[#F4EAE2]/70 border border-[#9A5B32]/30 px-2.5 py-1.5 leading-relaxed">
                尚有 <span className="font-mono font-semibold tabular-nums">{pendingSyncCount}</span> 項本機修改等待同步；為免遺失離線修改，請先恢復連線完成同步後再清除快取。
              </p>
            )}

            {/* Utility Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={onPreloadThumbnails}
                disabled={isOffline || preloadingImages}
                title={
                  isOffline
                    ? '離線中無法下載新縮圖，恢復連線後即可預載'
                    : '在背景補齊目前衣櫃所有縮圖快取'
                }
                className="px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-45 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {preloadingImages ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{preloadingImages ? '預載縮圖中...' : '立即預載縮圖'}</span>
              </button>

              <button
                type="button"
                onClick={onClearOfflineCache}
                disabled={pendingSyncCount > 0 || preloadingImages}
                title={
                  pendingSyncCount > 0
                    ? '尚有未同步的離線修改，已禁止清除快取以防遺失變更'
                    : '僅清除圖片及靜態檔案快取，保留待同步佇列與雲端資料'
                }
                className="px-3 py-1.5 bg-white hover:bg-[#FAF9F6] hover:border-red-400 hover:text-red-600 disabled:opacity-45 border border-[#D8D4CB] text-[#18181B] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>清除離線快取</span>
              </button>

              {pendingSyncCount > 0 && !manualOffline && (
                <button
                  type="button"
                  onClick={onRetryPendingSync}
                  disabled={syncStatus === 'syncing'}
                  className="px-3 py-1.5 bg-[#F4EAE2] hover:bg-[#9A5B32] hover:text-white disabled:opacity-45 border border-[#9A5B32]/40 text-[#7C4421] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>重試同步</span>
                </button>
              )}
            </div>
          </section>

          {/* 介面與工具 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3 min-w-0">
            <div className="flex items-center gap-2">
              <Table2 className="w-4 h-4 text-[#9A5B32] shrink-0" />
              <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                介面與工具
              </h4>
            </div>

            <div className="divide-y divide-[#EFECE5]">
              {/* AI 清單總覽 Entry */}
              <div className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#18181B]">AI 清單總覽</p>
                  <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                    以純文字表格檢視全部衣物資料（共 <span className="tabular-nums">{itemCount}</span> 件），一鍵複製 Markdown 或 JSON 給 AI。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCatalogView?.()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Table2 className="w-3.5 h-3.5 shrink-0" />
                  <span>開啟 AI 清單總覽</span>
                </button>
              </div>

              {/* Mobile Bottom Nav AI Tab Toggle */}
              <div className="pt-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-start gap-2">
                  <Smartphone className="w-4 h-4 text-[#9A5B32] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#18181B]">
                      手機版顯示底部「AI 造型」分頁
                    </p>
                    <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                      關閉後手機版底部導覽列改為「衣櫃清單」與「穿搭畫布」左右雙分頁。
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showMobileAiTab}
                  aria-label="手機版顯示底部「AI 造型」分頁"
                  onClick={() => onToggleShowMobileAiTab?.(!showMobileAiTab)}
                  className="inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <span className="text-[10.5px] font-medium text-[#52525B] whitespace-nowrap">
                    {showMobileAiTab ? '顯示中' : '已隱藏'}
                  </span>
                  <span
                    className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                      showMobileAiTab ? 'bg-[#9A5B32] justify-end' : 'bg-[#D8D4CB] justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
                  </span>
                </button>
              </div>

              {/* Default Start Tab Setting */}
              <div className="pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#18181B]">
                    預設啟動頁
                  </p>
                  <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                    一開啟 App 預設顯示的分頁（主要適用於手機版及窄螢幕）
                  </p>
                </div>
                <div
                  role="group"
                  aria-label="預設啟動頁"
                  className="inline-flex items-center p-0.5 rounded-full bg-[#EFECE5] border border-[#E2DFD7] self-start sm:self-auto shrink-0"
                >
                  {[
                    { id: 'wardrobe', label: '衣櫃清單' },
                    { id: 'canvas', label: '穿搭畫布' },
                  ].map((opt) => {
                    const active = defaultStartTab === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`default-start-tab-${opt.id}`}
                        onClick={() => onChangeDefaultStartTab?.(opt.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#18181B] text-white shadow-sm'
                            : 'text-[#52525B] hover:text-[#18181B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 用戶與雲端同步 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3.5 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  👤 用戶與雲端同步
                </h4>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {profile?.isMain && (
                  <span className="font-mono text-[9.5px] px-1.5 py-0.5 bg-[#F4EAE2] text-[#7C4421] border border-[#9A5B32]/30">
                    主衣櫃
                  </span>
                )}
                {isSupabaseConfigured ? (
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 border ${
                      isOffline || syncStatus === 'offline'
                        ? 'bg-[#F4EAE2] border-[#9A5B32]/40 text-[#7C4421]'
                        : syncStatus === 'error'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : syncStatus === 'syncing'
                        ? 'bg-[#F4EAE2] border-[#9A5B32]/35 text-[#7C4421]'
                        : 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {isOffline || syncStatus === 'offline' ? (
                      <WifiOff className="w-3 h-3" />
                    ) : (
                      <Cloud className="w-3 h-3" />
                    )}
                    <span>
                      {isOffline || syncStatus === 'offline'
                        ? offlineStatusLabel
                        : syncStatus === 'syncing'
                        ? '同步中...'
                        : syncStatus === 'error'
                        ? '同步異常'
                        : '☁️ 雲端已同步'}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 bg-[#FAF9F6] border border-[#E2DFD7] text-[#71717A]">
                    <CloudOff className="w-3 h-3" />
                    <span>僅本機儲存</span>
                  </span>
                )}
              </div>
            </div>

            {/* Profile Name & Independent 4-6 Digit PIN Lock */}
            <form
              onSubmit={handleSaveUserSettings}
              className="bg-[#FAF9F6] border border-[#E2DFD7] p-3.5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    用戶名稱（可自由修改）
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="輸入衣櫃主人名稱..."
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1">
                      {pinEnabledDraft ? (
                        <Lock className="w-3 h-3 text-[#9A5B32]" />
                      ) : (
                        <Unlock className="w-3 h-3 text-[#71717A]" />
                      )}
                      <span>獨立密碼鎖（4–6 位數字）</span>
                    </label>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pinEnabledDraft}
                      onClick={() => {
                        setPinEnabledDraft((v) => !v);
                        setProfileFormError('');
                      }}
                      className={`px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                        pinEnabledDraft
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#71717A] border-[#D8D4CB]'
                      }`}
                    >
                      {pinEnabledDraft ? '已開啟' : '已關閉'}
                    </button>
                  </div>

                  {pinEnabledDraft ? (
                    <div className="relative">
                      <input
                        type={showPinText ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={6}
                        value={pinCodeDraft}
                        onChange={(e) =>
                          setPinCodeDraft(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="設定 4–6 位數字密碼"
                        className="w-full pr-8 pl-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono tracking-widest"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPinText((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                        aria-label={showPinText ? '隱藏密碼' : '顯示密碼'}
                      >
                        {showPinText ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#71717A] py-1.5">
                      關閉狀態：選擇此使用者後直接進入衣櫃。
                    </p>
                  )}
                </div>
              </div>

              {profileFormError && (
                <p className="text-[11px] text-red-600">{profileFormError}</p>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <p className="text-[10.5px] text-[#71717A]">
                  名稱與密碼鎖會同步儲存在 Supabase 使用者設定檔，切換裝置亦即時生效。
                </p>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-3.5 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  {profileSaving && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>儲存用戶設定</span>
                </button>
              </div>
            </form>

            {/* Cloud Sync Actions + Switch User */}
            <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-[11px] text-[#52525B] space-y-0.5">
                <p className="font-semibold text-[#18181B]">
                  目前使用者：{profile?.name || profileName}（{itemCount} 件單品）
                </p>
                <p className="font-mono text-[10px] text-[#71717A]">
                  上次同步時間：{formattedLastSync}
                </p>
                {syncProgressText && (
                  <p className="text-[10.5px] text-[#9A5B32]">{syncProgressText}</p>
                )}
                {syncError && <p className="text-[10.5px] text-red-600">{syncError}</p>}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                {isSupabaseConfigured && (
                  <>
                    <button
                      type="button"
                      onClick={onForceCloudPush}
                      disabled={syncStatus === 'syncing' || isOffline}
                      title={isOffline ? '離線中暫不可用' : '將本機資料立即同步至雲端'}
                      className="px-2.5 py-1.5 bg-white hover:bg-[#F4EAE2] disabled:opacity-50 border border-[#D8D4CB] hover:border-[#9A5B32] text-[#18181B] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <Upload className="w-3 h-3 text-[#9A5B32]" />
                      <span>立即同步</span>
                    </button>
                    <button
                      type="button"
                      onClick={onForceCloudPull}
                      disabled={syncStatus === 'syncing' || isOffline}
                      title={isOffline ? '離線中暫不可用' : '從雲端重新拉取最新資料'}
                      className="px-2.5 py-1.5 bg-white hover:bg-[#F4EAE2] disabled:opacity-50 border border-[#D8D4CB] hover:border-[#9A5B32] text-[#18181B] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <Download className="w-3 h-3 text-[#9A5B32]" />
                      <span>從雲端拉取</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onSwitchProfile?.();
                  }}
                  className="px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Users className="w-3 h-3" />
                  <span>切換使用者</span>
                </button>
              </div>
            </div>
          </section>

          {/* 雙 AI 引擎與 API Key 設定 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  🤖 AI 引擎與 API Key 設定（雙引擎＋三層備援）
                </h4>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] px-2 py-0.5 border ${
                  hasAnyCloudKey
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                    : 'bg-[#F4EAE2] border-[#9A5B32]/30 text-[#7C4421]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasAnyCloudKey ? 'bg-emerald-500' : 'bg-[#9A5B32]'
                  }`}
                />
                <span>
                  {hasAnyCloudKey
                    ? `主力：${aiProvider === 'gemini' ? 'Gemini' : 'OpenAI'}`
                    : '本地智能後備引擎運作中'}
                </span>
              </span>
            </div>

            <form
              onSubmit={handleSaveAiSettings}
              className="bg-[#FAF9F6] border border-[#E2DFD7] p-3.5 space-y-3.5"
            >
              {/* Primary AI Engine Switcher (Always enabled, persists immediately on click) */}
              <div className="flex flex-col gap-2 pb-3 border-b border-[#E2DFD7]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="text-[11px] font-bold text-[#18181B]">
                      主力 AI 引擎選擇（第 1 層優先呼叫）
                    </p>
                    <p className="text-[10.5px] text-[#71717A] mt-0.5">
                      隨時自由點選切換並即時保存；設定頁儲存的 Key 優先於系統環境變數。
                    </p>
                  </div>
                </div>
                <div
                  role="radiogroup"
                  aria-label="主力 AI 引擎"
                  className="grid grid-cols-2 gap-2"
                >
                  {[
                    { id: 'gemini', label: 'Google Gemini', sub: 'gemini-3.8-flash' },
                    { id: 'openai', label: 'OpenAI', sub: 'gpt-4o-mini / 兼容' },
                  ].map((opt) => {
                    const isSelected = providerDraft === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleSelectEngineClick(opt.id)}
                        className={`px-3 py-2 border text-left transition-all flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#18181B] text-white border-[#18181B] shadow-sm'
                            : 'bg-white text-[#18181B] border-[#D8D4CB] hover:border-[#9A5B32]'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold leading-tight">{opt.label}</div>
                          <div
                            className={`font-mono text-[9.5px] mt-0.5 ${
                              isSelected ? 'text-[#D8B296]' : 'text-[#71717A]'
                            }`}
                          >
                            {opt.sub}
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 shrink-0 ${
                            isSelected
                              ? 'bg-[#9A5B32] text-white'
                              : 'bg-[#F6F5F2] text-[#71717A]'
                          }`}
                        >
                          {isSelected ? '✓ 目前主力' : '設為主力'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3-Tier Auto Fallback Visualization Strip */}
              <div className="bg-white border border-[#E2DFD7] px-3 py-2 flex items-center gap-2 text-[10.5px] text-[#52525B] flex-wrap">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
                <span className="font-semibold text-[#18181B]">三層自動備援：</span>
                <span>第 1 層 {primaryLabel}</span>
                <span aria-hidden="true">→</span>
                <span>第 2 層 {secondaryLabel}（429／失敗自動接手）</span>
                <span aria-hidden="true">→</span>
                <span>第 3 層 本地規則引擎</span>
              </div>

              {/* Two Independent API Key Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Google Gemini Card */}
                <div
                  className={`bg-white border p-3 space-y-2.5 ${
                    providerDraft === 'gemini' ? 'border-[#9A5B32]' : 'border-[#E2DFD7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-[#18181B]">
                      Google Gemini API
                    </span>
                    <div className="flex items-center gap-1">
                      {ENV_GEMINI_API_KEY && (
                        <span className="font-mono text-[9px] px-1.5 py-0.5 bg-[#F6F5F2] border border-[#E2DFD7] text-[#71717A]">
                          含環境變數
                        </span>
                      )}
                      {providerDraft === 'gemini' && (
                        <span className="font-mono text-[9px] px-1.5 py-0.5 bg-[#F4EAE2] text-[#7C4421] font-semibold">
                          主力
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[10.5px] font-semibold text-[#52525B]">
                        Gemini API Key
                      </label>
                      <div className="flex items-center gap-2">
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
                            className="text-[10px] text-red-600 hover:underline"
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
                        placeholder={
                          ENV_GEMINI_API_KEY ? '已讀取環境變數（填寫可覆蓋）' : '貼上 AIza... Gemini Key'
                        }
                        className="w-full pr-8 pl-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGeminiKey((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                        aria-label={showGeminiKey ? '隱藏 Gemini API Key' : '顯示 Gemini API Key'}
                      >
                        {showGeminiKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    {geminiTestResult && (
                      <p
                        className={`mt-1 text-[10.5px] leading-snug ${
                          geminiTestResult.ok ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {geminiTestResult.message}
                      </p>
                    )}
                  </div>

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
                    idPrefix="settings-gemini"
                  />
                </div>

                {/* OpenAI Chat Completions Card */}
                <div
                  className={`bg-white border p-3 space-y-2.5 ${
                    providerDraft === 'openai' ? 'border-[#9A5B32]' : 'border-[#E2DFD7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-[#18181B]">
                      OpenAI / 兼容 API
                    </span>
                    <div className="flex items-center gap-1">
                      {ENV_OPENAI_API_KEY && (
                        <span className="font-mono text-[9px] px-1.5 py-0.5 bg-[#F6F5F2] border border-[#E2DFD7] text-[#71717A]">
                          含環境變數
                        </span>
                      )}
                      {providerDraft === 'openai' && (
                        <span className="font-mono text-[9px] px-1.5 py-0.5 bg-[#F4EAE2] text-[#7C4421] font-semibold">
                          主力
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-[10.5px] font-semibold text-[#52525B]">
                        OpenAI API Key
                      </label>
                      <div className="flex items-center gap-2">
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
                            className="text-[10px] text-red-600 hover:underline"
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
                        placeholder={
                          ENV_OPENAI_API_KEY ? '已讀取環境變數（填寫可覆蓋）' : '貼上 sk-... OpenAI Key'
                        }
                        className="w-full pr-8 pl-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOpenAiKey((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                        aria-label={showOpenAiKey ? '隱藏 OpenAI API Key' : '顯示 OpenAI API Key'}
                      >
                        {showOpenAiKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    {openAiTestResult && (
                      <p
                        className={`mt-1 text-[10.5px] leading-snug ${
                          openAiTestResult.ok ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {openAiTestResult.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#52525B] mb-1">
                      OpenAI 模型（預設 gpt-4o-mini）
                    </label>
                    <input
                      type="text"
                      list="settings-openai-model-list"
                      value={openAiModelDraft}
                      onChange={(e) => setOpenAiModelDraft(e.target.value)}
                      placeholder={DEFAULT_OPENAI_MODEL}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
                    />
                    <datalist id="settings-openai-model-list">
                      {PRESET_OPENAI_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1 flex-wrap mb-1">
                      <label className="text-[10.5px] font-semibold text-[#52525B]">
                        Base URL
                      </label>
                      <div className="flex items-center gap-1 flex-wrap">
                        {OPENAI_ENDPOINT_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setBaseUrlDraft(preset.url);
                              setOpenAiModelDraft(preset.model);
                            }}
                            className="px-1.5 py-0.5 text-[9.5px] font-mono bg-[#FAF9F6] hover:bg-[#F4EAE2] border border-[#D8D4CB] text-[#52525B] hover:text-[#7C4421] transition-colors"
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
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <p className="text-[10.5px] text-[#71717A] leading-relaxed">
                  儲存後即時生效無須重整；兩組皆留空或額度爆滿時，自動轉用本地智能規則引擎。
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenApiSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onOpenApiSettings();
                      }}
                      className="px-2.5 py-1.5 bg-white hover:bg-[#F4EAE2] border border-[#D8D4CB] text-[11px] font-semibold text-[#18181B] inline-flex items-center gap-1"
                    >
                      <KeyRound className="w-3 h-3 text-[#9A5B32]" />
                      <span>快速切換視窗</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                  >
                    儲存 AI 設定
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* 資料備份與還原 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  資料備份與還原
                </h4>
              </div>
              <span className="text-[10.5px] text-[#71717A]">
                目前衣櫃：{profile?.name || profileName}（{itemCount} 件單品）
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">匯出完整衣櫃備份（JSON）</p>
                  <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                    下載完整衣櫃資料、常用造型與旅行執篋清單作本地備份。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onExportJson}
                  className="w-full py-2 px-3 bg-white hover:bg-[#18181B] text-[#18181B] hover:text-white border border-[#18181B]/30 hover:border-[#18181B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>匯出完整衣櫃備份（JSON）</span>
                </button>
              </div>

              <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">匯入還原</p>
                  <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                    上載 JSON 備份檔以還原衣櫃單品、圖片及所有個人設定。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 bg-white hover:bg-[#9A5B32] text-[#18181B] hover:text-white border border-[#D8D4CB] hover:border-[#9A5B32] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>匯入還原</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-white border-t border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <span className="font-mono text-[10px] text-[#71717A]">
            E-WARDROBE · {formatVersionLabel(APP_VERSION)}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
