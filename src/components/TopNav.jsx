import React from 'react';
import {
  Plus,
  Luggage,
  CloudSun,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Table2,
  Lock,
  Bookmark,
  ClipboardCheck,
  Settings,
} from 'lucide-react';

const DESKTOP_PRIMARY_BTN_CLASS =
  'inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 bg-[#18181B] text-white text-xs font-medium tracking-wide hover:bg-[#9A5B32] transition-colors whitespace-nowrap shrink-0';
const DESKTOP_SECONDARY_BTN_CLASS =
  'inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 bg-white text-[#18181B] border border-[#D8D4CB] hover:border-[#18181B] hover:bg-[#FAF9F6] text-xs font-medium transition-colors whitespace-nowrap shrink-0';
const DESKTOP_LOCKED_BTN_CLASS =
  'inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 bg-[#9A5B32] text-white border border-[#9A5B32] hover:bg-[#7C4421] text-xs font-semibold transition-colors whitespace-nowrap shrink-0';
const SECONDARY_ICON_CLASS = 'w-3.5 h-3.5 text-[#52525B] shrink-0';

// Mobile (<768px): Uniform Square Icon-Only Buttons
const MOBILE_PRIMARY_BTN_CLASS =
  'w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center bg-[#18181B] hover:bg-[#9A5B32] text-white transition-colors shrink-0';
const MOBILE_SECONDARY_BTN_CLASS =
  'w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center bg-white border border-[#D8D4CB] hover:border-[#18181B] text-[#52525B] hover:text-[#18181B] transition-colors shrink-0';
const MOBILE_LOCKED_BTN_CLASS =
  'w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center bg-[#9A5B32] text-white border border-[#9A5B32] hover:bg-[#7C4421] transition-colors shrink-0';
const MOBILE_ICON_CLASS = 'w-4 h-4 shrink-0';

export default function TopNav({
  weather,
  weatherLoading,
  selectedCity,
  onToggleCity,
  onOpenAddItem,
  onOpenLookbook,
  onOpenAiWornLibrary,
  onOpenTravelCloset,
  activeTrip = null,
  onOpenCatalogView,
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
      <div className="w-full px-3 sm:px-5 py-2 min-h-[56px] sm:min-h-[60px] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Left: Minimalist Editorial Brand + HKO Tuen Mun / Fukuoka Weather Badge */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 shrink-0">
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

        {/* Right: Desktop Minimalist Actions */}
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
                ? `目前鎖定旅行衣櫃：${activeTrip.name}（點擊管理執箱清單與每日 OOTD）`
                : '開啟旅行衣櫃（執箱清單、每日 OOTD 與重複穿著統計）'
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
            onClick={onOpenCatalogView}
            title="切換至 AI 清單總覽模式（純文字表格・一鍵複製 Markdown／JSON）"
            aria-label="清單總覽"
            className={DESKTOP_SECONDARY_BTN_CLASS}
          >
            <Table2 className={SECONDARY_ICON_CLASS} />
            <span>清單總覽</span>
          </button>

          <button
            type="button"
            onClick={onOpenLookbook}
            title="開啟穿搭簿"
            aria-label="穿搭簿"
            className={DESKTOP_SECONDARY_BTN_CLASS}
          >
            <Bookmark className={SECONDARY_ICON_CLASS} />
            <span>穿搭簿</span>
          </button>

          <button
            type="button"
            onClick={onOpenAiWornLibrary}
            title="開啟 AI 實穿庫（實穿紀錄與 AI Muse 匯出）"
            aria-label="AI 實穿庫"
            className={DESKTOP_SECONDARY_BTN_CLASS}
          >
            <ClipboardCheck className={SECONDARY_ICON_CLASS} />
            <span>AI 實穿庫</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="開啟設定（用戶與雲端同步、AI 引擎設定、圖片維護、JSON 備份與還原、更新日誌）"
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

        {/* Right: Mobile Compact Actions (Uniform Square Icon-Only Buttons) */}
        <div className="flex md:hidden items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAddItem}
            aria-label="新增單品"
            title="新增單品"
            className={MOBILE_PRIMARY_BTN_CLASS}
          >
            <Plus className="w-4 h-4 text-white shrink-0" />
          </button>
          <button
            type="button"
            onClick={onOpenTravelCloset}
            aria-label={activeTrip ? `旅行衣櫃（鎖定：${activeTrip.name}）` : '旅行衣櫃'}
            title={activeTrip ? `旅行衣櫃（鎖定：${activeTrip.name}）` : '旅行衣櫃'}
            className={activeTrip ? MOBILE_LOCKED_BTN_CLASS : MOBILE_SECONDARY_BTN_CLASS}
          >
            {activeTrip ? (
              <Lock className="w-4 h-4 text-white shrink-0" />
            ) : (
              <Luggage className={MOBILE_ICON_CLASS} />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenCatalogView}
            aria-label="清單總覽"
            title="清單總覽"
            className={MOBILE_SECONDARY_BTN_CLASS}
          >
            <Table2 className={MOBILE_ICON_CLASS} />
          </button>
          <button
            type="button"
            onClick={onOpenLookbook}
            aria-label="穿搭簿"
            title="開啟穿搭簿"
            className={MOBILE_SECONDARY_BTN_CLASS}
          >
            <Bookmark className={MOBILE_ICON_CLASS} />
          </button>
          <button
            type="button"
            onClick={onOpenAiWornLibrary}
            aria-label="AI 實穿庫"
            title="開啟 AI 實穿庫"
            className={MOBILE_SECONDARY_BTN_CLASS}
          >
            <ClipboardCheck className={MOBILE_ICON_CLASS} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="設定"
            title="設定"
            className={MOBILE_SECONDARY_BTN_CLASS}
          >
            <Settings className={MOBILE_ICON_CLASS} />
          </button>
        </div>
      </div>
    </header>
  );
}
