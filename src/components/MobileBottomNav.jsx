import React from 'react';
import { Shirt, Layers, Sparkles } from 'lucide-react';

export default function MobileBottomNav({ activeTab, onChangeTab, canvasCount }) {
  const tabs = [
    { id: 'wardrobe', label: '衣櫃清單', sub: 'Wardrobe', icon: Shirt },
    { id: 'studio', label: '穿搭畫布', sub: 'Studio', icon: Layers, badge: canvasCount },
    { id: 'ai', label: 'AI 造型', sub: 'AI Stylist', icon: Sparkles },
  ];

  return (
    <nav
      aria-label="手機版主分頁導覽"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCD8CF] grid grid-cols-3 pt-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))]"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1 active:scale-95 transition-all ${
              isActive ? 'text-[#18181B]' : 'text-[#71717A]'
            }`}
          >
            {isActive && (
              <span className="absolute -top-1.5 inset-x-5 h-[2.5px] bg-[#9A5B32]" />
            )}
            <div className="relative">
              <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-[#9A5B32]' : ''}`} />
              {tab.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#18181B] text-white font-mono text-[9px] flex items-center justify-center">
                  {tab.badge}
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold leading-none">{tab.label}</span>
            <span className="font-mono text-[8px] tracking-wider uppercase opacity-70 leading-none">
              {tab.sub}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
