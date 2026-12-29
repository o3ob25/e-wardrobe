import React from 'react';
import { Shirt, Layers, Sparkles } from 'lucide-react';

export default function MobileBottomNav({
  activeTab,
  onChangeTab,
  canvasCount,
  showAiTab = true,
}) {
  const allTabs = [
    { id: 'wardrobe', label: '衣櫃清單', icon: Shirt },
    { id: 'studio', label: '穿搭畫布', icon: Layers, badge: canvasCount },
    { id: 'ai', label: 'AI 造型', icon: Sparkles },
  ];
  const tabs = showAiTab ? allTabs : allTabs.filter((t) => t.id !== 'ai');
  const activeIdx = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeTab)
  );
  const pillWidthPct = 100 / Math.max(1, tabs.length);

  return (
    <nav
      aria-label="手機版主分頁導覽"
      className="md:hidden fixed left-4 right-4 z-40 pointer-events-none"
      style={{ bottom: 'calc(0.65rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="pointer-events-auto relative mx-auto max-w-md rounded-full p-1.5 liquid-glass-nav">
        <div
          className={`relative grid ${
            tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
          } items-center`}
        >
          {/* Sliding translucent active capsule */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full liquid-glass-pill transition-transform duration-300 ease-out"
            style={{
              width: `${pillWidthPct}%`,
              transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
            }}
          />

          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChangeTab(tab.id)}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-full active:scale-[0.97] transition-colors select-none whitespace-nowrap ${
                  isActive
                    ? 'text-[#18181B]'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`w-[18px] h-[18px] transition-colors ${
                      isActive ? 'text-[#9A5B32]' : ''
                    }`}
                  />
                  {tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#18181B] text-white font-mono text-[9px] flex items-center justify-center tabular-nums">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold leading-none tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

