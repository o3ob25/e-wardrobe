import React, { useState } from 'react';
import {
  X,
  Cloud,
  Lock,
  Unlock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Database,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import {
  isSupabaseConfigured,
  isBase64ImageDataUrl,
  SYNC_TABLE,
  STORAGE_BUCKET,
} from '../utils/supabaseClient';
import { DEFAULT_MAIN_PROFILE } from '../utils/profiles';
import {
  getActivePasswordSource,
  getLocalConfiguredPassword,
  setLocalConfiguredPassword,
} from '../utils/authLock';

export default function CloudSettingsModal({
  activeProfile = DEFAULT_MAIN_PROFILE,
  items,
  syncStatus,
  lastSyncedAt,
  syncError,
  syncProgressText,
  onForceUploadCloud,
  onForcePullCloud,
  onLockNow,
  onClose,
  onNotify,
}) {
  const activePass = getActivePasswordSource();
  const [localPassDraft, setLocalPassDraft] = useState(getLocalConfiguredPassword());
  const [showPass, setShowPass] = useState(false);
  const [busyAction, setBusyAction] = useState(null); // 'push' | 'pull' | null

  const totalMainPhotos = items.filter((i) => Boolean(i.mainImage)).length;
  const cloudPhotos = items.filter(
    (i) => i.mainImage && /^https?:\/\//i.test(i.mainImage)
  ).length;
  const localBase64Photos = items.filter((i) => isBase64ImageDataUrl(i.mainImage)).length;

  const handlePush = async () => {
    setBusyAction('push');
    try {
      await onForceUploadCloud();
    } finally {
      setBusyAction(null);
    }
  };

  const handlePull = async () => {
    setBusyAction('pull');
    try {
      await onForcePullCloud();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveLocalPassword = (e) => {
    e.preventDefault();
    const trimmed = localPassDraft.trim();
    setLocalConfiguredPassword(trimmed);
    if (trimmed) {
      onNotify('🔒 已啟用存取密碼鎖（目前瀏覽器已驗證，下次或手動鎖定時生效）');
    } else {
      onNotify('🔓 已停用本機存取密碼鎖');
    }
  };

  const formattedTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString('zh-HK', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '尚未同步';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="雲端同步與私人密碼鎖設定"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#F6F5F2] border border-[#18181B] shadow-float max-h-[92vh] flex flex-col animate-editorial-in"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#9A5B32] uppercase">
              SUPABASE CLOUD SYNC & SECURITY
            </p>
            <h3 className="text-base font-bold text-[#18181B]">
              雲端同步、圖片儲存與存取密碼設定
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

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 space-y-5">
          {/* Section 1: Supabase Cloud Sync & Storage */}
          <div className="bg-white border border-[#E2DFD7] p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[#9A5B32]" />
                <div>
                  <h4 className="text-xs font-bold text-[#18181B]">
                    Supabase 雲端資料庫 ＋ 圖片儲存（{activeProfile.name}
                    {activeProfile.isMain ? '・主衣櫃' : '・獨立衣櫃'}）
                  </h4>
                  <p className="font-mono text-[10px] text-[#71717A] mt-0.5 break-all">
                    ROW: {SYNC_TABLE}/{activeProfile.id} · FOLDER: {STORAGE_BUCKET}/{activeProfile.id}/
                  </p>
                </div>
              </div>

              <span
                className={`px-2 py-0.5 text-[10px] font-mono font-semibold border whitespace-nowrap ${
                  !isSupabaseConfigured
                    ? 'bg-[#FAF9F6] border-[#D8D4CB] text-[#71717A]'
                    : syncStatus === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : syncStatus === 'syncing'
                    ? 'bg-[#F4EAE2] border-[#9A5B32]/40 text-[#9A5B32]'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                {!isSupabaseConfigured
                  ? '本機模式'
                  : syncStatus === 'error'
                  ? '同步異常'
                  : syncStatus === 'syncing'
                  ? '同步中...'
                  : '☁️ 已連線同步'}
              </span>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-2 text-center bg-[#FAF9F6] border border-[#EFECE5] p-2.5">
              <div>
                <p className="font-mono text-[9.5px] text-[#71717A] uppercase">衣櫃單品</p>
                <p className="text-sm font-bold font-mono text-[#18181B]">{items.length} 件</p>
              </div>
              <div>
                <p className="font-mono text-[9.5px] text-[#71717A] uppercase">雲端 / 本機圖</p>
                <p className="text-sm font-bold font-mono text-[#18181B]">
                  {cloudPhotos} / {localBase64Photos}
                  <span className="text-[10px] font-normal text-[#71717A] ml-0.5">
                    (共{totalMainPhotos})
                  </span>
                </p>
              </div>
              <div>
                <p className="font-mono text-[9.5px] text-[#71717A] uppercase">最近同步</p>
                <p className="text-[11px] font-semibold font-mono text-[#9A5B32] mt-0.5">
                  {formattedTime}
                </p>
              </div>
            </div>

            {syncProgressText && (
              <div className="flex items-center gap-2 px-3 py-2 bg-[#F4EAE2]/60 border border-[#9A5B32]/30 text-[11px] text-[#7C4421]">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{syncProgressText}</span>
              </div>
            )}

            {syncError && (
              <div className="flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-200 text-[11px] text-red-700">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p>{syncError}</p>
                  {!activeProfile.isMain && (
                    <p className="text-[10px] text-red-600/90">
                      提示：若為新建獨立衣櫃遇權限拒絕，請於 Supabase SQL Editor 重新執行最新{' '}
                      <code className="px-1 bg-white border border-red-200">supabase/schema.sql</code> 以開啟多使用者 RLS 權限。
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Manual Safety Override & Re-pull Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handlePush}
                disabled={!isSupabaseConfigured || busyAction !== null || syncStatus === 'syncing'}
                className="w-full py-2.5 px-3 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {busyAction === 'push' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : null}
                <span>☁️ 強制將本機資料及圖片上傳覆蓋雲端</span>
              </button>

              <button
                type="button"
                onClick={handlePull}
                disabled={!isSupabaseConfigured || busyAction !== null || syncStatus === 'syncing'}
                className="w-full py-2.5 px-3 bg-white hover:bg-[#F4EAE2] disabled:opacity-45 text-[#18181B] border border-[#18181B] text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {busyAction === 'pull' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A5B32]" />
                ) : null}
                <span>⬇️ 從雲端重新拉取最新資料</span>
              </button>
            </div>

            {!isSupabaseConfigured && (
              <div className="bg-[#FAF9F6] border border-dashed border-[#D8D4CB] p-3 text-[11px] text-[#52525B] space-y-1.5">
                <p className="font-semibold text-[#18181B] inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#9A5B32]" />
                  <span>尚未偵測到 Supabase 環境變數（目前為純本機模式）</span>
                </p>
                <p className="leading-relaxed">
                  請於本機建立 <code className="px-1 bg-white border border-[#E2DFD7]">.env.local</code> 或於 Vercel 後台設定{' '}
                  <code className="px-1 bg-white border border-[#E2DFD7]">VITE_SUPABASE_URL</code> 與{' '}
                  <code className="px-1 bg-white border border-[#E2DFD7]">VITE_SUPABASE_ANON_KEY</code>，並執行專案內的{' '}
                  <code className="px-1 bg-white border border-[#E2DFD7]">supabase/schema.sql</code> 即可啟用電腦與 iPhone 自動同步。
                </p>
              </div>
            )}
          </div>

          {/* Section 2: Simple Private Access Password Lock */}
          <div className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#9A5B32]" />
                <div>
                  <h4 className="text-xs font-bold text-[#18181B]">
                    簡易存取密碼鎖（PIN / 私人衣櫃保護）
                  </h4>
                  <p className="text-[10.5px] text-[#71717A]">
                    開啟網頁時顯示 29CM 雜誌風鎖定畫面，驗證後自動記住本瀏覽器
                  </p>
                </div>
              </div>
              {activePass.required && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-mono whitespace-nowrap">
                  <CheckCircle2 className="w-3 h-3" />
                  已啟用
                </span>
              )}
            </div>

            {activePass.source === 'env' ? (
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#52525B]">
                  目前由環境變數 <code className="font-mono text-[#18181B]">VITE_APP_PASSWORD</code> 統一管理存取密碼。
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLockNow();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-[11px] font-semibold transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>立即鎖定衣櫃</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveLocalPassword} className="space-y-2.5">
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={localPassDraft}
                    onChange={(e) => setLocalPassDraft(e.target.value)}
                    placeholder="設定自訂密碼或 4-6 位 PIN 碼（留空即關閉密碼鎖）"
                    className="w-full pl-3 pr-9 py-2 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                  >
                    {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {activePass.required && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onLockNow();
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#F4EAE2] hover:bg-[#9A5B32] text-[#7C4421] hover:text-white border border-[#9A5B32]/40 text-[11px] font-semibold transition-colors"
                      >
                        <Lock className="w-3 h-3" />
                        <span>立即鎖定測試</span>
                      </button>
                    )}
                    {activePass.required && (
                      <button
                        type="button"
                        onClick={() => {
                          setLocalPassDraft('');
                          setLocalConfiguredPassword('');
                          onNotify('🔓 已停用本機存取密碼鎖');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-red-600 hover:bg-red-50"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>移除密碼</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors ml-auto"
                  >
                    儲存密碼設定
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
