import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Lock,
  Check,
  X,
  Users,
  Cloud,
  Loader2,
  Shield,
} from 'lucide-react';
import {
  EDITORIAL_AVATAR_COLORS,
  getProfileMonogram,
} from '../utils/profiles';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import { getActivePasswordSource } from '../utils/authLock';

export default function ProfileSelectorScreen({
  profiles,
  profilesLoading,
  onSelectProfile,
  onCreateProfile,
  onRenameProfile,
  onDeleteProfile,
  onLockNow,
}) {
  const [manageMode, setManageMode] = useState(false);

  // Add Profile modal state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(EDITORIAL_AVATAR_COLORS[1].hex);

  // Edit / Rename Profile modal state
  const [editingProfile, setEditingProfile] = useState(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#9A5B32');

  // Delete confirmation state
  const [deletingProfile, setDeletingProfile] = useState(null);

  const hasPasswordLock = getActivePasswordSource().required;
  const hasCustomProfiles = profiles.some((p) => !p.isMain);

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    onCreateProfile({ name: cleaned, avatarColor: newColor });
    setNewName('');
    setNewColor(EDITORIAL_AVATAR_COLORS[1].hex);
    setShowAddForm(false);
  };

  const handleOpenEdit = (profile) => {
    setEditingProfile(profile);
    setEditName(profile.name);
    setEditColor(profile.avatarColor || '#9A5B32');
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editingProfile || !editName.trim()) return;
    onRenameProfile(editingProfile.id, {
      name: editName.trim(),
      avatarColor: editColor,
    });
    setEditingProfile(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingProfile) return;
    onDeleteProfile(deletingProfile.id);
    setDeletingProfile(null);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#F6F5F2] text-[#18181B] flex flex-col justify-between p-5 sm:p-8 relative overflow-y-auto">
      {/* Subtle Architectural Editorial Grid Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-45"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(24,24,27,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(24,24,27,0.035) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Top Editorial Bar */}
      <header className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-sm sm:text-base font-bold tracking-[0.22em] text-[#18181B]">
            E-WARDROBE
          </span>
          <span className="hidden sm:inline font-mono text-[9.5px] tracking-[0.2em] text-[#71717A] uppercase">
            // MULTI-PROFILE ARCHIVE
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isSupabaseConfigured && (
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-white/80 border border-[#E2DFD7] font-mono text-[10px] text-[#52525B]">
              {profilesLoading ? (
                <Loader2 className="w-3 h-3 animate-spin text-[#9A5B32]" />
              ) : (
                <Cloud className="w-3 h-3 text-emerald-600" />
              )}
              <span>{profilesLoading ? '同步名單中...' : '雲端已連線'}</span>
            </span>
          )}

          {hasPasswordLock && (
            <button
              type="button"
              onClick={onLockNow}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-[#18181B] text-[#18181B] hover:text-white border border-[#D8D4CB] hover:border-[#18181B] text-[11px] font-medium transition-colors"
            >
              <Lock className="w-3 h-3" />
              <span>鎖定大門</span>
            </button>
          )}
        </div>
      </header>

      {/* Center Netflix-Style Profile Selection Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center py-10 sm:py-12 max-w-4xl w-full mx-auto">
        <div className="text-center mb-8 sm:mb-10 space-y-2 animate-editorial-in">
          <p className="font-mono text-[10px] tracking-[0.26em] text-[#9A5B32] uppercase">
            WHO&apos;S STYLING TODAY
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[0.12em] text-[#18181B]">
            選擇衣櫃
          </h1>
          <p className="text-xs sm:text-[13px] text-[#71717A] max-w-md mx-auto leading-relaxed">
            每個使用者皆擁有獨立的衣櫃單品、OOTD 造型庫、雲端資料列與專屬圖片資料夾，彼此互不干擾。
          </p>
        </div>

        {/* Profile Avatar Cards Grid */}
        <div className="flex flex-wrap items-start justify-center gap-5 sm:gap-7 w-full">
          {profiles.map((profile) => {
            const monogram = getProfileMonogram(profile.name);
            const displayLabel = profile.isMain
              ? `${profile.name}（主衣櫃）`
              : profile.name;

            return (
              <div
                key={profile.id}
                className="group flex flex-col items-center w-36 sm:w-40 animate-editorial-in"
              >
                {/* Avatar Square Card */}
                <div className="relative w-32 h-32 sm:w-40 sm:h-40">
                  <button
                    type="button"
                    onClick={() => {
                      if (manageMode && !profile.isMain) {
                        handleOpenEdit(profile);
                      } else {
                        onSelectProfile(profile.id);
                      }
                    }}
                    className={`w-full h-full bg-white border-2 transition-all flex flex-col items-center justify-center relative overflow-hidden shadow-editorial ${
                      manageMode && !profile.isMain
                        ? 'border-[#9A5B32] hover:bg-[#FAF9F6]'
                        : 'border-[#18181B]/15 group-hover:border-[#18181B] group-hover:-translate-y-1 group-hover:shadow-float'
                    }`}
                  >
                    {/* Top editorial color stripe */}
                    <span
                      className="absolute top-0 inset-x-0 h-1.5"
                      style={{ backgroundColor: profile.avatarColor || '#18181B' }}
                    />

                    {/* Main Wardrobe Badge */}
                    {profile.isMain && (
                      <span className="absolute top-3 right-2.5 px-1.5 py-0.5 bg-[#F4EAE2] border border-[#9A5B32]/30 font-mono text-[8.5px] tracking-[0.14em] text-[#7C4421] uppercase">
                        MAIN
                      </span>
                    )}

                    {/* Monogram Circle / Square */}
                    <div
                      className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center text-white font-serif text-3xl sm:text-4xl font-semibold tracking-wider transition-transform duration-300 group-hover:scale-105"
                      style={{ backgroundColor: profile.avatarColor || '#18181B' }}
                    >
                      {monogram}
                    </div>

                    <span className="mt-2 font-mono text-[9px] tracking-[0.18em] text-[#A1A1AA] uppercase">
                      {profile.isMain ? 'ARCHIVE 01' : 'PERSONAL'}
                    </span>

                    {/* Manage overlay for custom profiles */}
                    {manageMode && !profile.isMain && (
                      <div className="absolute inset-0 bg-[#18181B]/55 backdrop-blur-[1px] flex items-center justify-center gap-2">
                        <span className="px-2.5 py-1 bg-white text-[#18181B] text-[11px] font-semibold inline-flex items-center gap-1">
                          <Pencil className="w-3 h-3 text-[#9A5B32]" />
                          改名
                        </span>
                      </div>
                    )}
                  </button>

                  {/* Delete button in Manage Mode for custom profiles */}
                  {manageMode && !profile.isMain && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingProfile(profile);
                      }}
                      title={`刪除「${profile.name}」的獨立衣櫃`}
                      className="absolute -top-2 -right-2 z-20 w-7 h-7 bg-red-600 hover:bg-red-700 text-white border-2 border-white shadow flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Profile Name & Quick Inline Actions */}
                <button
                  type="button"
                  onClick={() => onSelectProfile(profile.id)}
                  className="mt-3 text-center group-hover:text-[#9A5B32] transition-colors max-w-full"
                >
                  <p className="text-[13px] sm:text-sm font-bold text-[#18181B] group-hover:text-[#9A5B32] truncate px-0.5">
                    {displayLabel}
                  </p>
                  <p className="font-mono text-[9.5px] text-[#71717A] mt-0.5 truncate px-1">
                    {profile.isMain ? 'samuel_main_wardrobe' : '獨立雲端衣櫃'}
                  </p>
                </button>
              </div>
            );
          })}

          {/* "+ 新增使用者" Card */}
          <div className="group flex flex-col items-center w-36 sm:w-40 animate-editorial-in">
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="w-32 h-32 sm:w-40 sm:h-40 bg-white/70 hover:bg-white border-2 border-dashed border-[#C9C4B9] hover:border-[#18181B] transition-all flex flex-col items-center justify-center gap-2 group-hover:-translate-y-1 hover:shadow-editorial"
            >
              <div className="w-12 h-12 rounded-full border border-[#D8D4CB] group-hover:border-[#9A5B32] group-hover:bg-[#F4EAE2] flex items-center justify-center transition-colors">
                <Plus className="w-5 h-5 text-[#52525B] group-hover:text-[#9A5B32]" />
              </div>
              <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#71717A] uppercase">
                ADD PROFILE
              </span>
            </button>
            <span className="mt-3 text-sm font-semibold text-[#52525B] group-hover:text-[#18181B] transition-colors">
              ＋ 新增使用者
            </span>
          </div>
        </div>

        {/* Netflix-style Manage Profiles Toggle */}
        <div className="mt-9 flex items-center gap-3">
          {hasCustomProfiles && (
            <button
              type="button"
              onClick={() => setManageMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold tracking-wider border transition-colors ${
                manageMode
                  ? 'bg-[#18181B] text-white border-[#18181B]'
                  : 'bg-white text-[#52525B] border-[#D8D4CB] hover:border-[#18181B] hover:text-[#18181B]'
              }`}
            >
              {manageMode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#D8B296]" />
                  <span>完成管理</span>
                </>
              ) : (
                <>
                  <Users className="w-3.5 h-3.5 text-[#9A5B32]" />
                  <span>管理使用者（改名 / 刪除）</span>
                </>
              )}
            </button>
          )}
        </div>
      </main>

      {/* Bottom Colophon */}
      <footer className="relative z-10 flex items-center justify-between text-[9.5px] font-mono tracking-[0.2em] text-[#A1A1AA] uppercase pt-4">
        <span className="inline-flex items-center gap-1">
          <Shield className="w-3 h-3 text-[#9A5B32]" />
          ISOLATED PROFILES &amp; STORAGE FOLDERS
        </span>
        <span>29CM EDITORIAL STUDIO</span>
      </footer>

      {/* Modal 1: Add New Profile */}
      {showAddForm && (
        <div
          onClick={() => setShowAddForm(false)}
          className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="新增使用者獨立衣櫃"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#F6F5F2] border border-[#18181B] shadow-float animate-editorial-in"
          >
            <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between">
              <div>
                <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#9A5B32] uppercase">
                  NEW PROFILE
                </p>
                <h2 className="text-sm font-bold text-[#18181B]">新增使用者獨立衣櫃</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="p-1 text-[#71717A] hover:text-[#18181B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  使用者名稱 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例如：Amy、Kelvin、女朋友"
                  className="w-full px-3 py-2 bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1.5">
                  頭像主題色
                </label>
                <div className="flex items-center gap-2">
                  {EDITORIAL_AVATAR_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setNewColor(c.hex)}
                      title={c.label}
                      className={`w-7 h-7 border-2 transition-transform ${
                        newColor === c.hex
                          ? 'border-[#18181B] scale-110 ring-2 ring-[#9A5B32]/40'
                          : 'border-white'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-[#71717A] leading-relaxed">
                新建立的使用者將從空白衣櫃起步，擁有專屬雲端 ID 與獨立圖片資料夾，不會影響 Samuel（主衣櫃）的任何資料。
              </p>

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-1.5 bg-white border border-[#D8D4CB] text-xs text-[#52525B]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                >
                  建立獨立衣櫃
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Rename / Edit Custom Profile */}
      {editingProfile && (
        <div
          onClick={() => setEditingProfile(null)}
          className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="修改使用者名稱"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#F6F5F2] border border-[#18181B] shadow-float animate-editorial-in"
          >
            <div className="px-5 py-3.5 bg-white border-b border-[#E2DFD7] flex items-center justify-between">
              <div>
                <p className="font-mono text-[9.5px] tracking-[0.2em] text-[#9A5B32] uppercase">
                  EDIT PROFILE
                </p>
                <h2 className="text-sm font-bold text-[#18181B]">修改使用者資料</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                className="p-1 text-[#71717A] hover:text-[#18181B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1">
                  使用者名稱 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8D4CB] focus:border-[#18181B] focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#18181B] mb-1.5">
                  頭像主題色
                </label>
                <div className="flex items-center gap-2">
                  {EDITORIAL_AVATAR_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setEditColor(c.hex)}
                      title={c.label}
                      className={`w-7 h-7 border-2 transition-transform ${
                        editColor === c.hex
                          ? 'border-[#18181B] scale-110 ring-2 ring-[#9A5B32]/40'
                          : 'border-white'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(null)}
                  className="px-4 py-1.5 bg-white border border-[#D8D4CB] text-xs text-[#52525B]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold transition-colors"
                >
                  儲存變更
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Delete Custom Profile Confirmation */}
      {deletingProfile && (
        <div
          onClick={() => setDeletingProfile(null)}
          className="fixed inset-0 z-50 bg-[#18181B]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="確認刪除使用者衣櫃"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white border border-[#18181B] shadow-float p-5 space-y-4 animate-editorial-in"
          >
            <div>
              <p className="font-mono text-[9.5px] tracking-[0.2em] text-red-600 uppercase">
                DELETE PROFILE
              </p>
              <h2 className="text-sm font-bold text-[#18181B] mt-0.5">
                確定刪除「{deletingProfile.name}」的獨立衣櫃？
              </h2>
              <p className="text-xs text-[#52525B] leading-relaxed mt-2">
                將會移除該使用者的本機及雲端獨立衣櫃記錄，但不會影響 Samuel（主衣櫃）或其他使用者的資料。
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingProfile(null)}
                className="px-4 py-1.5 bg-white border border-[#D8D4CB] text-xs text-[#52525B]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
