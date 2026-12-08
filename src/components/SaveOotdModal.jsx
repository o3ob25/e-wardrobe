import React, { useState } from 'react';
import { X, BookmarkPlus } from 'lucide-react';

export default function SaveOotdModal({
  weather,
  autoOutfitNote,
  canvasCount,
  onClose,
  onSave,
}) {
  const defaultTitle = `${weather?.cityName || '日常'} ${weather?.temp ?? 18}°C 韓系造型`;
  const [name, setName] = useState(defaultTitle);
  const [tempNote, setTempNote] = useState(
    `${weather?.temp ?? 18}°C · ${weather?.cityName || '香港'}`
  );
  const [note, setNote] = useState(
    autoOutfitNote
      ? `${autoOutfitNote.reason}${autoOutfitNote.tip ? ` ${autoOutfitNote.tip}` : ''}`
      : ''
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      tempNote: tempNote.trim(),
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
        aria-label="儲存常用 OOTD"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#F6F5F2] border border-[#18181B] shadow-float animate-editorial-in"
      >
        <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#9A5B32] uppercase">
              SAVE LOOKBOOK ENTRY
            </p>
            <h3 className="text-sm font-bold text-[#18181B]">
              儲存目前畫布為常用 OOTD（{canvasCount} 件單品）
            </h3>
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
              造型名稱 *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例：福岡天神復古皮褸層次"
              className="w-full px-3 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
              適溫 / 場合備註
            </label>
            <input
              type="text"
              value={tempNote}
              onChange={(e) => setTempNote(e.target.value)}
              placeholder="例：12-16°C · 逛街 / 咖啡店"
              className="w-full px-3 py-1.5 bg-white border border-[#E2DFD7] focus:border-[#18181B] focus:outline-none text-xs font-mono"
            />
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
              <span>儲存到 Lookbook</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
