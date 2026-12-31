import React from 'react';
import { AlertTriangle, Cloud, Smartphone, Loader2 } from 'lucide-react';

function formatTimestamp(iso) {
  if (!iso) return '未知時間';
  try {
    return new Date(iso).toLocaleString('zh-HK', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export default function SyncConflictModal({
  profileName = 'Samuel',
  localModifiedAt = null,
  remoteUpdatedAt = null,
  pendingSyncCount = 0,
  resolving = false,
  onKeepLocal,
  onUseRemote,
}) {
  return (
    <div className="fixed inset-0 z-[80] bg-[#18181B]/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="同步衝突確認"
        className="w-full max-w-md bg-[#F6F5F2] border border-[#18181B] shadow-float overflow-hidden animate-editorial-in"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-start gap-2.5">
          <div className="w-8 h-8 bg-[#F4EAE2] border border-[#9A5B32]/40 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4 text-[#9A5B32]" />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              SYNC CONFLICT // 多裝置更新衝突
            </p>
            <h3 className="text-sm sm:text-base font-bold text-[#18181B] leading-snug">
              偵測到雲端已有較新紀錄
            </h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              你離線期間另一裝置曾更新「{profileName}」衣櫃，為免誤蓋資料，請選擇處理方式。
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-white border border-[#9A5B32]/45 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#7C4421]">
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>此裝置（本機修改）</span>
              </div>
              <p className="font-mono text-[10.5px] text-[#18181B] tabular-nums">
                {formatTimestamp(localModifiedAt)}
              </p>
              <p className="text-[10.5px] text-[#71717A] tabular-nums">
                待同步變更：{Math.max(1, Number(pendingSyncCount) || 1)} 項
              </p>
            </div>

            <div className="bg-white border border-[#E2DFD7] p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#18181B]">
                <Cloud className="w-3.5 h-3.5 text-[#52525B] shrink-0" />
                <span>雲端最新版本</span>
              </div>
              <p className="font-mono text-[10.5px] text-[#18181B] tabular-nums">
                {formatTimestamp(remoteUpdatedAt)}
              </p>
              <p className="text-[10.5px] text-[#71717A]">
                Supabase 雲端現存版本
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              disabled={resolving}
              onClick={onKeepLocal}
              className="w-full py-2.5 px-3 bg-[#18181B] hover:bg-[#9A5B32] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {resolving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>保留此裝置修改（覆蓋雲端）</span>
            </button>

            <button
              type="button"
              disabled={resolving}
              onClick={onUseRemote}
              className="w-full py-2.5 px-3 bg-white hover:bg-[#FAF9F6] disabled:opacity-50 text-[#18181B] border border-[#18181B]/35 hover:border-[#18181B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>採用雲端最新版本（放棄本機離線修改）</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
