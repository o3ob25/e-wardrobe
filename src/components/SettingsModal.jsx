import React, { useEffect, useRef } from 'react';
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
} from 'lucide-react';
import {
  CHANGELOG_ENTRIES,
  APP_VERSION,
  formatBetaVersionLabel,
} from '../data/changelog';

export default function SettingsModal({
  itemCount = 0,
  photoCount = 0,
  profileName = 'Samuel',
  hasGeminiApiKey = false,
  geminiModel = 'gemini-2.5-flash',
  autoTrimmingAll = false,
  onOpenApiSettings,
  onAutoTrimOldImages,
  onOpenBatchPaste,
  onExportJson,
  onImportJsonFile,
  onClose,
}) {
  const fileInputRef = useRef(null);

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
              衣櫃工具、備份及版本紀錄
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-[#18181B]">⚙️ 設定與更新日誌</h3>
              <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4EAE2] text-[#7C4421] border border-[#9A5B32]/35">
                {formatBetaVersionLabel(APP_VERSION)}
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
          {/* Section 1: API 設定 (Synced with AI Stylist Panel) */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">1. 🔑 API 設定</h4>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] px-2 py-0.5 border ${
                  hasGeminiApiKey
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                    : 'bg-[#FAF9F6] border-[#E2DFD7] text-[#71717A]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasGeminiApiKey ? 'bg-emerald-500' : 'bg-[#A1A1AA]'
                  }`}
                />
                <span>{hasGeminiApiKey ? `已設定 · ${geminiModel}` : '尚未設定 API Key'}</span>
              </span>
            </div>

            <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#18181B]">Google AI Studio API Key</p>
                <p className="text-[11px] text-[#71717A] mt-0.5 leading-relaxed">
                  設定或更換 Google AI Studio API Key 及偏好模型（與 AI 造型顧問內的 API 設定互通）。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onOpenApiSettings?.();
                }}
                className="sm:w-auto w-full py-2 px-4 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>🔑 API 設定</span>
              </button>
            </div>
          </section>

          {/* Section 2: 圖片維護 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">2. 圖片維護</h4>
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

          {/* Section 2: 資料備份與還原 */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  3. 資料備份與還原
                </h4>
              </div>
              <span className="text-[10.5px] text-[#71717A]">
                目前衣櫃：{profileName}（{itemCount} 件單品）
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">匯出 JSON 備份</p>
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
                  <span>匯出 JSON 備份</span>
                </button>
              </div>

              <div className="bg-[#FAF9F6] border border-[#E2DFD7] p-3 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#18181B]">匯入 JSON 還原</p>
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
                  <span>匯入 JSON 還原</span>
                </button>
              </div>
            </div>
          </section>

          {/* Section 3: 更新日誌（Changelog） */}
          <section className="bg-white border border-[#E2DFD7] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#9A5B32] shrink-0" />
                <h4 className="text-xs font-bold tracking-wide text-[#18181B]">
                  4. 更新日誌（Changelog）
                </h4>
              </div>
              <span className="font-mono text-[10px] text-[#71717A]">
                目前 {formatBetaVersionLabel(APP_VERSION)} · 共 {CHANGELOG_ENTRIES.length} 個 Beta 版本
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
                        {formatBetaVersionLabel(entry.version)}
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
            E-WARDROBE · {formatBetaVersionLabel(APP_VERSION)}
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
