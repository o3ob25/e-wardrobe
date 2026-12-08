import React, { useRef } from 'react';
import {
  Plus,
  Luggage,
  Download,
  Upload,
  CloudSun,
  Droplets,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Lock,
  ArrowLeftRight,
} from 'lucide-react';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import { getActivePasswordSource } from '../utils/authLock';
import { DEFAULT_MAIN_PROFILE, getProfileMonogram } from '../utils/profiles';

export default function TopNav({
  activeProfile = DEFAULT_MAIN_PROFILE,
  onSwitchProfile,
  weather,
  weatherLoading,
  selectedCity,
  onToggleCity,
  onOpenAddItem,
  onOpenLookbook,
  onOpenCloudSettings,
  onExportJson,
  onImportJsonFile,
  isAiPanelOpen,
  onToggleAiPanel,
  itemCount,
  syncStatus = 'local',
  lastSyncedAt,
}) {
  const fileInputRef = useRef(null);
  const hasLock = getActivePasswordSource().required;
  const profileMonogram = getProfileMonogram(activeProfile?.name);
  const profileColor = activeProfile?.avatarColor || '#18181B';

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
    }
    e.target.value = '';
  };

  const renderSyncBadgeContent = (compact = false) => {
    if (!isSupabaseConfigured) {
      return <span>{compact ? '💾 本機' : '💾 本機模式'}</span>;
    }
    if (syncStatus === 'syncing') {
      return (
        <>
          <RefreshCw className="w-3 h-3 text-[#9A5B32] animate-spin shrink-0" />
          <span>{compact ? '同步中' : '同步中...'}</span>
        </>
      );
    }
    if (syncStatus === 'error') {
      return <span>{compact ? '⚠️ 異常' : '⚠️ 同步異常'}</span>;
    }
    return <span>{compact ? '☁️ 已同步' : '☁️ 雲端已同步'}</span>;
  };

  const syncBadgeStyle = !isSupabaseConfigured
    ? 'bg-white border-[#E2DFD7] text-[#52525B] hover:border-[#18181B]'
    : syncStatus === 'error'
    ? 'bg-red-50 border-red-200 text-red-700 hover:border-red-400'
    : syncStatus === 'syncing'
    ? 'bg-[#F4EAE2] border-[#9A5B32]/40 text-[#7C4421]'
    : 'bg-emerald-50/70 border-emerald-200 text-emerald-800 hover:border-emerald-400';

  return (
    <header className="w-full bg-[#F6F5F2] border-b border-[#E2DFD7] shrink-0 z-30">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Main Header Row — flex-wrap & generous gaps prevent E-WARDROBE overlapping + 新增單品 on narrow desktops */}
      <div className="w-full px-3 sm:px-5 py-2 min-h-[56px] sm:min-h-[60px] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Left: Editorial Brand + Weather Badge */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 shrink-0">
          <div className="flex flex-col leading-none select-none shrink-0">
            <div className="flex items-baseline gap-2">
              <h1 className="text-[15px] sm:text-xl font-bold tracking-[0.14em] sm:tracking-[0.2em] text-[#18181B] whitespace-nowrap">
                E-WARDROBE
              </h1>
              <span className="hidden 2xl:inline-block font-mono text-[10px] tracking-[0.16em] text-[#9A5B32] uppercase border border-[#9A5B32]/30 bg-[#F4EAE2]/60 px-1.5 py-0.5 whitespace-nowrap">
                ARCHIVE · {String(itemCount).padStart(2, '0')}
              </span>
            </div>
            <span className="hidden sm:block font-mono text-[9px] tracking-[0.22em] text-[#71717A] uppercase mt-1 whitespace-nowrap">
              EDITORIAL LOOKBOOK STUDIO
            </span>
          </div>

          <div className="h-6 w-px bg-[#D8D4CB] hidden sm:block shrink-0" />

          {/* Live Weather Badge (Click to toggle Hong Kong <-> Fukuoka) */}
          <button
            type="button"
            onClick={onToggleCity}
            title="點擊切換城市（香港 ⇄ 福岡）"
            className="group flex items-center gap-1 sm:gap-2 px-2 sm:px-2.5 py-1.5 bg-white border border-[#E2DFD7] hover:border-[#18181B] transition-colors text-left shrink-0 whitespace-nowrap"
          >
            <CloudSun className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
            <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs whitespace-nowrap">
              <span className="font-semibold text-[#18181B]">
                {selectedCity === 'hongkong' ? '香港' : '福岡'}
              </span>
              <span className="font-mono font-medium text-[#18181B]">
                {weather?.temp ?? '--'}°C
              </span>
              <span className="hidden sm:inline-flex items-center gap-0.5 text-[11px] text-[#71717A] font-mono">
                <Droplets className="w-3 h-3 text-[#9A5B32]/80" />
                {weather?.humidity ?? '--'}%
              </span>
              {weather?.isManual && (
                <span className="hidden xl:inline-block text-[9px] font-mono px-1 py-0.2 bg-[#F4EAE2] text-[#9A5B32]">
                  手動
                </span>
              )}
            </div>
            {weatherLoading ? (
              <RefreshCw className="w-3 h-3 text-[#71717A] animate-spin" />
            ) : (
              <span className="hidden xl:inline text-[10px] font-mono text-[#71717A] group-hover:text-[#9A5B32] transition-colors">
                ⇄ 切換
              </span>
            )}
          </button>

          {/* Desktop Cloud Sync Status Badge (Click to open Cloud & Password Lock Settings) */}
          <button
            type="button"
            onClick={onOpenCloudSettings}
            title={
              lastSyncedAt
                ? `點擊開啟雲端同步與密碼鎖設定（最近同步：${new Date(
                    lastSyncedAt
                  ).toLocaleTimeString('zh-HK')}）`
                : '點擊開啟 Supabase 雲端同步與私人密碼鎖設定'
            }
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${syncBadgeStyle}`}
          >
            {renderSyncBadgeContent(false)}
            {hasLock && <Lock className="w-3 h-3 opacity-70 shrink-0" />}
          </button>

          {/* Desktop Netflix-style Profile Switcher Button */}
          {onSwitchProfile && (
            <button
              type="button"
              onClick={onSwitchProfile}
              title={`目前衣櫃：${activeProfile?.name || 'Samuel'}${
                activeProfile?.isMain ? '（主衣櫃）' : '（獨立衣櫃）'
              } — 點擊切換使用者`}
              className="hidden md:inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] hover:bg-[#FAF9F6] text-[11px] font-medium text-[#18181B] transition-colors whitespace-nowrap shrink-0"
            >
              <span
                className="w-5 h-5 flex items-center justify-center text-white font-serif text-[11px] font-bold shrink-0"
                style={{ backgroundColor: profileColor }}
              >
                {profileMonogram}
              </span>
              <span className="font-semibold max-w-[90px] truncate">
                {activeProfile?.name || 'Samuel'}
              </span>
              <span className="text-[#D8D4CB]">|</span>
              <ArrowLeftRight className="w-3 h-3 text-[#9A5B32] shrink-0" />
              <span className="text-[#52525B]">切換使用者</span>
            </button>
          )}
        </div>

        {/* Right: Desktop Full Actions (flex-wrap safe on narrow screens) */}
        <div className="hidden md:flex flex-wrap items-center justify-end gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={onOpenAddItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#18181B] text-white text-xs font-medium tracking-wide hover:bg-[#9A5B32] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>新增單品</span>
          </button>

          <button
            type="button"
            onClick={onOpenLookbook}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#18181B] border border-[#18181B]/20 hover:border-[#18181B] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Luggage className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
            <span>旅行執篋 / Lookbook</span>
          </button>

          {/* Prominent JSON Backup & Restore Buttons */}
          <div className="flex items-center border border-[#D8D4CB] bg-white divide-x divide-[#E2DFD7] shrink-0">
            <button
              type="button"
              onClick={onExportJson}
              title="下載完整衣櫃 JSON 備份檔（含所有圖片與行程）"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F6F5F2] hover:text-[#9A5B32] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">匯出 JSON 備份</span>
              <span className="xl:hidden">匯出 JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="從 JSON 備份檔還原衣櫃資料"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F6F5F2] hover:text-[#9A5B32] transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">匯入 JSON 還原</span>
              <span className="xl:hidden">匯入還原</span>
            </button>
          </div>

          {/* Prominent Collapsible AI Stylist Toggle Button */}
          <button
            type="button"
            onClick={onToggleAiPanel}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
              isAiPanelOpen
                ? 'bg-[#F4EAE2] border-[#9A5B32] text-[#7C4421]'
                : 'bg-white border-[#18181B] text-[#18181B] hover:bg-[#18181B] hover:text-white'
            }`}
          >
            <span>{isAiPanelOpen ? '✨ 收起 AI 造型師' : '✨ AI 造型師'}</span>
            {isAiPanelOpen ? (
              <PanelRightClose className="w-3.5 h-3.5 ml-0.5 opacity-80 shrink-0" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5 ml-0.5 opacity-80 shrink-0" />
            )}
          </button>
        </div>

        {/* Right: Mobile Compact Actions */}
        <div className="flex md:hidden items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCloudSettings}
            aria-label="雲端同步與密碼鎖設定"
            className={`inline-flex items-center gap-1 px-2 py-1.5 border text-[10.5px] font-semibold whitespace-nowrap ${syncBadgeStyle}`}
          >
            {renderSyncBadgeContent(true)}
            {hasLock && <Lock className="w-2.5 h-2.5 opacity-75 shrink-0" />}
          </button>
          <button
            type="button"
            onClick={onOpenAddItem}
            aria-label="新增單品"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#18181B] text-white text-[11px] font-medium whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增</span>
          </button>
          <button
            type="button"
            onClick={onOpenLookbook}
            aria-label="旅行執篋與 Lookbook"
            className="inline-flex items-center gap-1 px-2 py-1.5 bg-white border border-[#D8D4CB] text-[#18181B] text-[11px] font-medium whitespace-nowrap"
          >
            <Luggage className="w-3.5 h-3.5 text-[#9A5B32]" />
            <span>執篋</span>
          </button>
        </div>
      </div>

      {/* Mobile Secondary Bar: Profile Switcher + JSON Backup/Restore */}
      <div className="flex md:hidden items-center justify-between gap-2 px-3 py-1.5 bg-[#EFECE5]/80 border-t border-[#E2DFD7] text-[11px]">
        {onSwitchProfile ? (
          <button
            type="button"
            onClick={onSwitchProfile}
            aria-label="切換使用者"
            className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[#18181B] font-medium min-w-0 max-w-[58%]"
          >
            <span
              className="w-4 h-4 flex items-center justify-center text-white font-serif text-[10px] font-bold shrink-0"
              style={{ backgroundColor: profileColor }}
            >
              {profileMonogram}
            </span>
            <span className="font-semibold truncate">{activeProfile?.name || 'Samuel'}</span>
            <span className="text-[10px] text-[#9A5B32] font-semibold inline-flex items-center gap-0.5 shrink-0">
              <ArrowLeftRight className="w-2.5 h-2.5" />
              切換使用者
            </span>
          </button>
        ) : (
          <span className="font-mono text-[10px] tracking-[0.12em] text-[#71717A] uppercase">
            ARCHIVE · {itemCount} 件單品
          </span>
        )}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#D8D4CB] text-[#18181B] font-medium"
          >
            <Download className="w-3 h-3 text-[#9A5B32]" />
            <span>匯出</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#D8D4CB] text-[#18181B] font-medium"
          >
            <Upload className="w-3 h-3 text-[#9A5B32]" />
            <span>還原</span>
          </button>
        </div>
      </div>
    </header>
  );
}
