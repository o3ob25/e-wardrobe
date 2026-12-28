import React, { useState } from 'react';
import { X, BookmarkPlus } from 'lucide-react';

export default function SaveOotdModal({
  weather,
  autoOutfitNote,
  canvasCount,
  onClose,
  onSave,
}) {
  const weatherSummary = `${weather?.cityName || '日常'} ${weather?.temp ?? 18}°C / ${weather?.humidity ?? '--'}%`;
  const defaultTitle = `${weather?.cityName || '日常'} ${weather?.temp ?? 18}°C 日常穿搭`;
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [tempNote, setTempNote] = useState(weatherSummary);
  const [note, setNote] = useState(
    autoOutfitNote
      ? `${autoOutfitNote.reason}${autoOutfitNote.tip ? ` ${autoOutfitNote.tip}` : ''}`
      : ''
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const resolvedName = name.trim() || defaultTitle;
    onSave({
      name: resolvedName,
      occasion: occasion.trim(),
      tempNote: tempNote.trim() || weatherSummary,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="存入穿搭簿"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#F6F5F2] border border-[#18181B] shadow-float animate-editorial-in"
      >
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9A5B32]">
              日常穿搭收藏（獨立於旅行衣櫃）
            </p>
            <h3 className="text-sm font-bold text-[#18181B]">
              存入穿搭簿（{canvasCount} 件單品）
            </h3>
            <p className="text-[11px] text-[#71717A] leading-tight mt-0.5">
              將目前畫布造型永久收藏至日常穿搭
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#71717A] hover:text-[#18181B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
              套裝名稱（選填，留空自動命名）
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`留空預設：${defaultTitle}`}
              className="w-full px-3 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                場合備註（選填）
              </label>
              <input
                type="text"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                placeholder="例：見工 Smart Casual、週末咖啡店"
                className="w-full px-3 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                地區與天氣
              </label>
              <input
                type="text"
                value={tempNote}
                onChange={(e) => setTempNote(e.target.value)}
                placeholder={weatherSummary}
                className="w-full px-3 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
              搭配心得與穿法貼士（選填）
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例：內搭裇衫微露下擺、捲袖兩摺更俐落..."
              className="w-full px-3 py-2 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-white border border-[#D8D4CB] text-xs text-[#52525B]"
            >
              取消
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>存入穿搭簿</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
