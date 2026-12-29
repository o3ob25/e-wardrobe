import React from 'react';
import {
  Plus,
  Luggage,
  CloudSun,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Lock,
  Bookmark,
  Settings,
} from 'lucide-react';

const DESKTOP_PRIMARY_BTN_CLASS =
  'inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 bg-[#18181B] text-white text-xs font-medium tracking-wide hover:bg-[#9A5B32] transition-colors whitespace-nowrap shrink-0';
const DESKTOP_SECONDARY_BTN_CLASS =
  'inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 bg-white text-[#18181B] border border-[#D8D4CB] hover:border-[#18181B] hover:bg-[#FAF9F6] text-xs font-medium transition-colors whitespace-nowrap shrink-0';
const DESKTOP_LOCKED_BTN_CLASS =
  'inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 bg-[#9A5B32] text-white border border-[#9A5B32] hover:bg-[#7C4421] text-xs font-semibold transition-colors whitespace-nowrap shrink-0';
const SECONDARY_ICON_CLASS = 'w-3.5 h-3.5 text-[#52525B] shrink-0';

export default function TopNav({
  weather,
  weatherLoading,
  selectedCity,
  onToggleCity,
  onOpenAddItem,
  onOpenLookbook,
  onOpenTravelCloset,
  activeTrip = null,
  onOpenSettings,
  isAiPanelOpen,
  onToggleAiPanel,
  itemCount,
}) {
  const cityLabel = selectedCity === 'hongkong' ? '屯門' : '福岡';
  const tempDisplay = weather?.temp ?? '--';
  const humidityDisplay = weather?.humidity ?? '--';

  return (
    <header className="w-full bg-[#F6F5F2] border-b border-[#E2DFD7] shrink-0 z-30">
      <div className="w-full px-3 sm:px-5 py-2 min-h-[56px] sm:min-h-[60px] flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4">
        {/* Row 1 on mobile / Left on desktop: Brand + Weather Badge */}
        <div className="w-full md:w-auto flex items-center justify-between md:justify-start gap-2.5 sm:gap-4 min-w-0 shrink-0">
          <div className="flex flex-col leading-none select-none shrink-0">
            <div className="flex items-baseline gap-2">
              <h1 className="text-[15px] sm:text-xl font-bold tracking-[0.14em] sm:tracking-[0.2em] text-[#18181B] whitespace-nowrap">
                E-WARDROBE
              </h1>
              <span className="hidden 2xl:inline-block font-mono text-[10px] tracking-[0.12em] text-[#9A5B32] border border-[#9A5B32]/30 bg-[#F4EAE2]/60 px-1.5 py-0.5 whitespace-nowrap">
                藏品 · {String(itemCount).padStart(2, '0')} 件
              </span>
            </div>
            <span className="hidden sm:block text-[9.5px] tracking-[0.14em] text-[#71717A] mt-1 whitespace-nowrap">
              個人電子衣櫃及穿搭工作室
            </span>
          </div>

          <div className="h-6 w-px bg-[#D8D4CB] hidden sm:block shrink-0" />

          {/* Live Weather Badge (Tuen Mun HKO <-> Fukuoka) */}
          <button
            type="button"
            onClick={onToggleCity}
            title="點擊切換城市（屯門 ⇄ 福岡）"
            className="group flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 bg-white border border-[#E2DFD7] hover:border-[#18181B] transition-colors text-left shrink-0 whitespace-nowrap"
          >
            <CloudSun className="w-3.5 h-3.5 text-[#9A5B32] shrink-0" />
            <span className="text-[11px] sm:text-xs font-semibold text-[#18181B]">
              {cityLabel} · <span className="font-mono font-medium">{tempDisplay}°C / {humidityDisplay}%</span>
            </span>
            {weather?.isManual && (
              <span className="hidden xl:inline-block text-[9px] font-mono px-1 py-0.2 bg-[#F4EAE2] text-[#9A5B32]">
                手動
              </span>
            )}
            {weatherLoading ? (
              <RefreshCw className="w-3 h-3 text-[#71717A] animate-spin" />
            ) : (
              <span className="hidden xl:inline text-[10px] font-mono text-[#71717A] group-hover:text-[#9A5B32] transition-colors">
                ⇄ 切換
              </span>
            )}
          </button>
        </div>

        {/* Right: Desktop Minimalist Actions (4 primary entries + collapsible AI sidebar toggle) */}
        <div className="hidden md:flex flex-wrap items-center justify-end gap-1.5 lg:gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={onOpenAddItem}
            title="新增單品"
            aria-label="新增單品"
            className={DESKTOP_PRIMARY_BTN_CLASS}
          >
            <Plus className="w-3.5 h-3.5 text-white shrink-0" />
            <span>新增單品</span>
          </button>

          <button
            type="button"
            onClick={onOpenTravelCloset}
            title={
              activeTrip
                ? `目前鎖定旅行衣櫃：${activeTrip.name}（點擊管理行程清單與旅行 OOTD）`
                : '開啟旅行衣櫃（行程清單、旅行 OOTD 與重複穿著統計）'
            }
            aria-label={activeTrip ? `旅行衣櫃（鎖定：${activeTrip.name}）` : '旅行衣櫃'}
            className={activeTrip ? DESKTOP_LOCKED_BTN_CLASS : DESKTOP_SECONDARY_BTN_CLASS}
          >
            {activeTrip ? (
              <Lock className="w-3.5 h-3.5 text-white shrink-0" />
            ) : (
              <Luggage className={SECONDARY_ICON_CLASS} />
            )}
            <span className="max-w-[120px] truncate">
              {activeTrip ? activeTrip.name : '旅行衣櫃'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenLookbook}
            title="開啟穿搭簿（日常穿搭、預訂裝束與穿搭歷史）"
            aria-label="穿搭簿"
            className={DESKTOP_SECONDARY_BTN_CLASS}
          >
            <Bookmark className={SECONDARY_ICON_CLASS} />
            <span>穿搭簿</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="開啟設定（更新日誌、AI 清單總覽、介面選項、雲端同步、AI 引擎與備份）"
            aria-label="設定"
            className={DESKTOP_SECONDARY_BTN_CLASS}
          >
            <Settings className={SECONDARY_ICON_CLASS} />
            <span>設定</span>
          </button>

          {/* Prominent Collapsible AI Stylist Toggle Button */}
          <button
            type="button"
            onClick={onToggleAiPanel}
            className={`inline-flex items-center gap-1 px-2.5 lg:px-3 py-1.5 text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
              isAiPanelOpen
                ? 'bg-[#F4EAE2] border-[#9A5B32] text-[#7C4421]'
                : 'bg-white border-[#18181B] text-[#18181B] hover:bg-[#18181B] hover:text-white'
            }`}
          >
            <span>{isAiPanelOpen ? '✨ 收起 AI' : '✨ AI 造型師'}</span>
            {isAiPanelOpen ? (
              <PanelRightClose className="w-3.5 h-3.5 ml-0.5 opacity-80 shrink-0" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5 ml-0.5 opacity-80 shrink-0" />
            )}
          </button>
        </div>

        {/* Row 2 on mobile (<768px): 4 single-row entries (+, 旅行衣櫃, 穿搭簿, 設定) */}
        <div className="flex md:hidden items-center gap-1.5 w-full flex-nowrap min-w-0">
          <button
            type="button"
            onClick={onOpenAddItem}
            aria-label="新增單品"
            title="新增單品"
            className="w-9 h-8 flex items-center justify-center bg-[#18181B] hover:bg-[#9A5B32] text-white transition-colors shrink-0"
          >
            <Plus className="w-4 h-4 text-white shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenTravelCloset}
            aria-label={activeTrip ? `旅行衣櫃（鎖定：${activeTrip.name}）` : '旅行衣櫃'}
            title={activeTrip ? `旅行衣櫃（鎖定：${activeTrip.name}）` : '旅行衣櫃'}
            className={`flex-1 min-w-0 h-8 px-2 inline-flex items-center justify-center gap-1 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTrip
                ? 'bg-[#9A5B32] text-white border border-[#9A5B32] hover:bg-[#7C4421] font-semibold'
                : 'bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[#18181B]'
            }`}
          >
            {activeTrip ? (
              <Lock className="w-3.5 h-3.5 text-white shrink-0" />
            ) : (
              <Luggage className="w-3.5 h-3.5 text-[#52525B] shrink-0" />
            )}
            <span className="truncate">{activeTrip ? activeTrip.name : '旅行衣櫃'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLookbook}
            aria-label="穿搭簿"
            title="開啟穿搭簿"
            className="flex-1 min-w-0 h-8 px-2 inline-flex items-center justify-center gap-1 bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[#18181B] text-xs font-medium whitespace-nowrap transition-colors"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#52525B] shrink-0" />
            <span className="whitespace-nowrap">穿搭簿</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="設定"
            title="設定"
            className="w-9 h-8 flex items-center justify-center bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[#52525B] hover:text-[#18181B] transition-colors shrink-0"
          >
            <Settings className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    </header>
  );
}
