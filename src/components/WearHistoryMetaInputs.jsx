import React, { useState, useRef, useMemo } from 'react';
import { MapPin, Hash, X, Plus } from 'lucide-react';
import { normalizePeopleTags } from '../utils/wearHistory';

export default function WearHistoryMetaInputs({
  location = '',
  onChangeLocation,
  people = [],
  onChangePeople,
  knownPeople = [],
  compact = false,
}) {
  const [draftTag, setDraftTag] = useState('');
  const isComposingRef = useRef(false);

  const safePeople = useMemo(() => normalizePeopleTags(people), [people]);
  const safePeopleKeySet = useMemo(
    () => new Set(safePeople.map((p) => p.toLowerCase())),
    [safePeople]
  );

  const suggestedPeople = useMemo(() => {
    const list = Array.isArray(knownPeople) ? knownPeople : [];
    return list.filter((name) => {
      const cleaned = String(name || '').trim().replace(/^[#＃]+/, '').trim();
      if (!cleaned) return false;
      return !safePeopleKeySet.has(cleaned.toLowerCase());
    });
  }, [knownPeople, safePeopleKeySet]);

  const commitDraft = (rawText) => {
    const text = String(rawText ?? '');
    if (!text.trim()) {
      setDraftTag('');
      return;
    }
    const parts = text.split(/[,，;；]+/).filter((s) => s.trim().length > 0);
    if (parts.length > 0) {
      const next = normalizePeopleTags([...safePeople, ...parts]);
      onChangePeople?.(next);
    }
    setDraftTag('');
  };

  const handleRemoveTag = (tagToRemove) => {
    const targetKey = String(tagToRemove || '').toLowerCase();
    onChangePeople?.(safePeople.filter((p) => p.toLowerCase() !== targetKey));
  };

  const handleAddSuggestion = (name) => {
    const next = normalizePeopleTags([...safePeople, name]);
    onChangePeople?.(next);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (!isComposingRef.current && /[,，;；]/.test(val)) {
      commitDraft(val);
      return;
    }
    setDraftTag(val);
  };

  const handleKeyDown = (e) => {
    if (
      isComposingRef.current ||
      e.nativeEvent?.isComposing ||
      e.isComposing ||
      e.keyCode === 229
    ) {
      return;
    }

    const triggerKeys = ['Enter', ',', '，', ';', '；'];
    if (triggerKeys.includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (draftTag.trim()) {
        commitDraft(draftTag);
      }
      return;
    }

    if (e.key === 'Backspace' && draftTag === '' && safePeople.length > 0) {
      e.preventDefault();
      onChangePeople?.(safePeople.slice(0, -1));
    }
  };

  const handleBlur = () => {
    if (!isComposingRef.current && draftTag.trim()) {
      commitDraft(draftTag);
    }
  };

  return (
    <div className={compact ? 'space-y-2 min-w-0 w-full' : 'space-y-2.5 min-w-0 w-full'}>
      {/* Location Input */}
      <label className="block space-y-1 min-w-0 w-full">
        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#18181B]">
          <MapPin className="w-3 h-3 text-[#9A5B32] shrink-0" />
          <span>地點（選填）</span>
        </span>
        <input
          type="text"
          value={location}
          onChange={(e) => onChangeLocation?.(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !isComposingRef.current &&
              !e.nativeEvent?.isComposing &&
              e.keyCode !== 229
            ) {
              if (compact) {
                e.preventDefault();
              }
            }
          }}
          placeholder="輸入地點，如屯門市中心"
          className="w-full min-w-0 max-w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none text-xs"
        />
      </label>

      {/* People Hashtag Chip Input */}
      <div className="space-y-1 min-w-0 w-full">
        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#18181B]">
          <Hash className="w-3 h-3 text-[#9A5B32] shrink-0" />
          <span>人物標籤（選填）</span>
        </span>

        <div className="flex flex-wrap items-center gap-1.5 w-full min-w-0 max-w-full p-1.5 bg-[#FAF9F6] border border-[#D8D4CB] focus-within:border-[#18181B] focus-within:bg-white transition-colors">
          {safePeople.map((person) => (
            <span
              key={person}
              className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full bg-[#F4EAE2] border border-[#9A5B32]/40 text-[11px] font-medium text-[#7C4421] max-w-full"
            >
              <span className="truncate">#{person}</span>
              <button
                type="button"
                onClick={() => handleRemoveTag(person)}
                aria-label={`移除 ${person}`}
                className="w-3.5 h-3.5 rounded-full inline-flex items-center justify-center hover:bg-[#9A5B32] hover:text-white text-[#7C4421] transition-colors shrink-0"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}

          <div className="flex items-center gap-1 flex-1 min-w-[140px] max-w-full">
            <input
              type="text"
              value={draftTag}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={() => {
                isComposingRef.current = false;
              }}
              onBlur={handleBlur}
              enterKeyHint="done"
              placeholder={safePeople.length > 0 ? '再加人物...' : '輸入人名按 Enter 或逗號...'}
              className="flex-1 min-w-0 bg-transparent px-1 py-0.5 text-xs text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commitDraft(draftTag)}
              disabled={!draftTag.trim()}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-white hover:bg-[#18181B] hover:text-white disabled:opacity-40 border border-[#D8D4CB] text-[10.5px] font-semibold text-[#18181B] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-2.5 h-2.5" />
              <span>加入</span>
            </button>
          </div>
        </div>

        {/* Known People Quick-Add Suggestions */}
        {suggestedPeople.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <span className="text-[10px] text-[#71717A] shrink-0">常用人物：</span>
            {suggestedPeople.slice(0, 12).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => handleAddSuggestion(name)}
                className="px-1.5 py-0.5 rounded-full bg-white hover:bg-[#F4EAE2] border border-[#E2DFD7] hover:border-[#9A5B32]/50 text-[10px] font-medium text-[#52525B] hover:text-[#7C4421] transition-colors whitespace-nowrap"
              >
                + #{name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
