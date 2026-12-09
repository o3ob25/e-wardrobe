import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Image as ImageIcon,
  Database,
  History,
  Download,
  Upload,
  Loader2,
  Zap,
  RefreshCw,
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
} from 'lucide-react';
import {
  CHANGELOG_ENTRIES,
  APP_VERSION,
  formatVersionLabel,
} from '../data/changelog';
import {
  DEFAULT_OPENAI_BASE_URL,
  DEFAULT_OPENAI_MODEL,
  PRESET_OPENAI_MODELS,
} from '../utils/stylistEngine';

const OPENAI_ENDPOINT_PRESETS = [
  { label: 'OpenAI 官方', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { label: 'DeepSeek', url: 'https://api.deepseek.com', model: 'deepseek-chat' },
];

export default function SettingsModal({
  itemCount = 0,
  photoCount = 0,
  profile = null,
  profileName = 'Samuel',
  syncStatus = 'idle',
  lastSyncedAt = '',
  syncError = '',
  syncProgressText = '',
  isSupabaseConfigured = false,
  onUpdateCurrentProfile,
  onForceCloudPush,
  onForceCloudPull,
  onSwitchProfile,
  openaiApiKey = '',
  openaiBaseUrl = DEFAULT_OPENAI_BASE_URL,
  openaiModel = DEFAULT_OPENAI_MODEL,
  onSaveOpenAiConfig,
  onOpenApiSettings,
  autoTrimmingAll = false,
  onAutoTrimOldImages,
  onOpenBatchPaste,
  onExportJson,
  onImportJsonFile,
  onNotify,
  onClose,
}) {
  const fileInputRef = useRef(null);

  // User & PIN states
  const [nameDraft, setNameDraft] = useState(profile?.name || profileName || 'Samuel');
  const [pinEnabledDraft, setPinEnabledDraft] = useState(Boolean(profile?.pinEnabled));
  const [pinCodeDraft, setPinCodeDraft] = useState(profile?.pinCode || '');
  const [showPinText, setShowPinText] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFormError, setProfileFormError] = useState('');

  // OpenAI API states
  const [keyDraft, setKeyDraft] = useState(openaiApiKey || '');
  const [baseUrlDraft, setBaseUrlDraft] = useState(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
  const [modelDraft, setModelDraft] = useState(openaiModel || DEFAULT_OPENAI_MODEL);
  const [showKeyText, setShowKeyText] = useState(false);

  useEffect(() => {
    setNameDraft(profile?.name || profileName || 'Samuel');
    setPinEnabledDraft(Boolean(profile?.pinEnabled));
    setPinCodeDraft(profile?.pinCode || '');
    setProfileFormError('');
  }, [profile, profileName]);

  useEffect(() => {
    setKeyDraft(openaiApiKey || '');
    setBaseUrlDraft(openaiBaseUrl || DEFAULT_OPENAI_BASE_URL);
    setModelDraft(openaiModel || DEFAULT_OPENAI_MODEL);
  }, [openaiApiKey, openaiBaseUrl, openaiModel]);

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
    const cleanedKey = keyDraft.trim();
    const cleanedBase = baseUrlDraft.trim().replace(/\/+$/, '') || DEFAULT_OPENAI_BASE_URL;
    const cleanedModel = modelDraft.trim() || DEFAULT_OPENAI_MODEL;
    setBaseUrlDraft(cleanedBase);
    setModelDraft(cleanedModel);
    onSaveOpenAiConfig?.({
      apiKey: cleanedKey,
      baseUrl: cleanedBase,
      model: cleanedModel,
    });
    onNotify?.(
      cleanedKey
        ? `🤖 已儲存 AI 造型師設定（${cleanedModel}）`
        : `🤖 已儲存端點設定（未填 Key 時將自動使用本地智能推薦引擎）`
    );
  };

  const formattedLastSync = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString('zh-HK', {
        hour: '2-digit',
        minute: '2-digit',
        month: '2-digit',
        day: '2-digit',
      })
    : '尚未同步';

  const hasOpenAiKey = Boolean(openaiApiKey?.trim());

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
        className="w-full max-w-2xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[90vh] flex flex-col animate-editorial-in"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              用戶管理、雲端同步、AI 設定及版本紀錄
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-[#18181B]">⚙️ 設定與更新日誌</h3>
              <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4EAE2] text-[#7C4421] border border-[#9A5B32]/35">
                {formatVersionLabel(APP_VERSION)}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉設定視窗"
            className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F6F5F2] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5 space-y-5">
          {/* Section 1: 用戶與雲端同步 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  1. 👤 用戶與雲端同步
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
                      syncStatus === 'error'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : syncStatus === 'syncing'
                        ? 'bg-[#F4EAE2] border-[#9A5B32]/35 text-[#7C4421]'
                        : 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <Cloud className="w-3 h-3" />
                    <span>
                      {syncStatus === 'syncing'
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
                      disabled={syncStatus === 'syncing'}
                      className="px-2.5 py-1.5 bg-white hover:bg-[#F4EAE2] disabled:opacity-50 border border-[#D8D4CB] hover:border-[#9A5B32] text-[#18181B] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <Upload className="w-3 h-3 text-[#9A5B32]" />
                      <span>立即同步</span>
                    </button>
                    <button
                      type="button"
                      onClick={onForceCloudPull}
                      disabled={syncStatus === 'syncing'}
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

          {/* Section 2: AI 引擎與 API Key 設定 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  2. 🤖 AI 引擎與 API Key 設定
                </h4>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] px-2 py-0.5 border ${
                  hasOpenAiKey
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                    : 'bg-[#F4EAE2] border-[#9A5B32]/30 text-[#7C4421]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasOpenAiKey ? 'bg-emerald-500' : 'bg-[#9A5B32]'
                  }`}
                />
                <span>
                  {hasOpenAiKey
                    ? `OpenAI 已連線 · ${openaiModel || DEFAULT_OPENAI_MODEL}`
                    : '本地智能後備引擎運作中'}
                </span>
              </span>
            </div>

            <form
              onSubmit={handleSaveAiSettings}
              className="bg-[#FAF9F6] border border-[#E2DFD7] p-3.5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    OpenAI / 兼容 API Key
                  </label>
                  <div className="relative">
                    <input
                      type={showKeyText ? 'text' : 'password'}
                      value={keyDraft}
                      onChange={(e) => setKeyDraft(e.target.value)}
                      placeholder="貼上 sk-... API Key（留空則用本地引擎）"
                      className="w-full pr-8 pl-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKeyText((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                      aria-label={showKeyText ? '隱藏 API Key' : '顯示 API Key'}
                    >
                      {showKeyText ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                    模型名稱（預設 gpt-4o-mini）
                  </label>
                  <input
                    type="text"
                    list="settings-openai-model-list"
                    value={modelDraft}
                    onChange={(e) => setModelDraft(e.target.value)}
                    placeholder="gpt-4o-mini"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none font-mono"
                  />
                  <datalist id="settings-openai-model-list">
                    {PRESET_OPENAI_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <label className="text-[11px] font-semibold text-[#18181B]">
                    API Base URL（支援 OpenRouter / DeepSeek）
                  </label>
                  <div className="flex items-center gap-1 flex-wrap">
                    {OPENAI_ENDPOINT_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setBaseUrlDraft(preset.url);
                          setModelDraft(preset.model);
                        }}
                        className="px-1.5 py-0.5 text-[10px] font-mono bg-white hover:bg-[#F4EAE2] border border-[#D8D4CB] text-[#52525B] hover:text-[#7C4421] transition-colors"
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

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <p className="text-[10.5px] text-[#71717A] leading-relaxed">
                  未填 API Key、額度用盡或網絡異常時，會自動無縫切換至本地智能規則引擎，保證一鍵搭配正常運作。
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
                      <span>進階設定</span>
                    </button>
                  )}
                  {openaiApiKey && (
                    <button
                      type="button"
                      onClick={() => {
                        setKeyDraft('');
                        onSaveOpenAiConfig?.({
                          apiKey: '',
                          baseUrl: baseUrlDraft.trim() || DEFAULT_OPENAI_BASE_URL,
                          model: modelDraft.trim() || DEFAULT_OPENAI_MODEL,
                        });
                        onNotify?.('已清除 OpenAI API Key，改用本地智能規則引擎');
                      }}
                      className="px-2.5 py-1.5 text-[11px] text-red-600 hover:bg-red-50 border border-transparent"
                    >
                      清除 Key
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                  >
                    儲存 AI 設定
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Section 3: 圖片維護 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">3. 圖片維護</h4>
              </div>
              <span className="font-mono text-[10px] text-[#71717A]">
                目前實拍圖：{photoCount}／{itemCount} 件
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">自動整理舊圖尺寸</p>
                  <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                    自動壓縮並裁切多餘白邊，統一現有衣櫃單品圖片尺寸與顯示比例。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onAutoTrimOldImages}
                  disabled={autoTrimmingAll}
                  className="w-full py-2 px-3 bg-white hover:bg-[#F4EAE2] disabled:opacity-50 text-[#18181B] border border-[#D8D4CB] hover:border-[#9A5B32] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {autoTrimmingAll ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A5B32]" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-[#9A5B32]" />
                  )}
                  <span>{autoTrimmingAll ? '整理裁邊中...' : '自動整理舊圖尺寸'}</span>
                </button>
              </div>

              <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">批量貼圖換圖</p>
                  <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                    開啟大網格貼圖牆，為多件現有單品批次替換或補上實拍圖片（支援 Ctrl + V）。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenBatchPaste?.();
                  }}
                  className="w-full py-2 px-3 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>開啟批量貼圖換圖</span>
                </button>
              </div>
            </div>
          </section>

          {/* Section 4: 資料備份與還原 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  4. 資料備份與還原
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

          {/* Section 5: 更新日誌（Changelog） */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  5. 更新日誌（Changelog）
                </h4>
              </div>
              <span className="font-mono text-[10px] text-[#71717A]">
                目前 {formatVersionLabel(APP_VERSION)} · 共 {CHANGELOG_ENTRIES.length} 個版本紀錄
              </span>
            </div>

            <div className="max-h-72 overflow-y-auto pr-1.5 space-y-2.5 border-t border-[#EFECE5] pt-3">
              {CHANGELOG_ENTRIES.map((entry, idx) => (
                <div
                  key={`${entry.version}-${entry.commit}`}
                  className={`p-3 border ${
                    idx === 0
                      ? 'bg-[#FFFDF9] border-[#9A5B32]/45'
                      : 'bg-[#FAF9F6] border-[#EFECE5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`font-mono text-[10px] font-bold px-1.5 py-0.5 ${
                          idx === 0
                            ? 'bg-[#9A5B32] text-white'
                            : 'bg-[#18181B] text-[#F4EAE2]'
                        }`}
                      >
                        {formatVersionLabel(entry.version)}
                      </span>
                      <span className="text-xs font-bold text-[#18181B]">{entry.title}</span>
                    </div>
                    <span className="font-mono text-[10px] text-[#71717A] whitespace-nowrap">
                      {entry.date}
                      {entry.commit && entry.commit !== '最新' ? ` · ${entry.commit}` : ''}
                    </span>
                  </div>
                  <ul className="space-y-1 mt-1.5">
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
