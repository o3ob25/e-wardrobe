import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import { verifyAndUnlockApp } from '../utils/authLock';

export default function PasswordLockScreen({ onUnlock, passwordSource = 'env' }) {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('請輸入存取密碼或 PIN 碼');
      return;
    }
    const ok = verifyAndUnlockApp(password);
    if (ok) {
      setError('');
      onUnlock();
    } else {
      setError('密碼不正確，請重新輸入');
      setPassword('');
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#F6F5F2] text-[#18181B] flex flex-col justify-between p-5 sm:p-8 relative overflow-hidden">
      {/* Subtle Architectural Magazine Grid Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-50"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(24,24,27,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(24,24,27,0.035) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Top Editorial Registration Row */}
      <header className="relative z-10 flex items-center justify-between text-[10px] font-mono tracking-[0.22em] text-[#71717A] uppercase">
        <span>+ E-WARDROBE // PRIVATE ARCHIVE</span>
        <span>ISSUE 26—27 · LOCKED</span>
      </header>

      {/* Center Minimalist 29CM Lock Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-sm bg-white border border-[#18181B] shadow-float p-7 sm:p-8 space-y-6 animate-editorial-in">
          <div className="space-y-2 text-center">
            <div className="w-11 h-11 mx-auto border border-[#18181B] bg-[#FAF9F6] flex items-center justify-center">
              <Lock className="w-4 h-4 text-[#9A5B32]" />
            </div>
            <p className="font-mono text-[9.5px] tracking-[0.26em] text-[#9A5B32] uppercase pt-1">
              PRIVATE LOOKBOOK STUDIO
            </p>
            <h1 className="text-2xl font-bold tracking-[0.22em] text-[#18181B]">
              E-WARDROBE
            </h1>
            <p className="text-xs text-[#71717A] leading-relaxed">
              私人電子衣櫃已上鎖，請輸入存取密碼以解鎖並同步雲端造型庫。
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="wardrobe-access-password"
                className="block font-mono text-[10px] tracking-[0.16em] text-[#52525B] uppercase"
              >
                ACCESS PASSWORD / PIN
              </label>
              <div className="relative">
                <input
                  id="wardrobe-access-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="輸入存取密碼..."
                  autoFocus
                  autoComplete="current-password"
                  className="w-full pl-3 pr-10 py-2.5 bg-[#FAF9F6] border border-[#D8D4CB] focus:border-[#18181B] focus:bg-white focus:outline-none text-sm font-mono tracking-wider"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B] p-1"
                  aria-label={showPass ? '隱藏密碼' : '顯示密碼'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {error && (
                <p className="text-[11px] text-red-600 inline-flex items-center gap-1 pt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{error}</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#18181B] hover:bg-[#9A5B32] text-white text-xs font-semibold tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-colors"
            >
              <span>解鎖進入私人衣櫃</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="pt-3 border-t border-[#F0EDE6] text-center">
            <p className="text-[10.5px] text-[#A1A1AA] leading-relaxed">
              驗證成功後此瀏覽器將自動記住狀態，無需每次重複輸入
              {passwordSource === 'env' ? ' · ENV 保護中' : ' · 本機密碼保護中'}
            </p>
          </div>
        </div>
      </main>

      {/* Bottom Editorial Colophon */}
      <footer className="relative z-10 flex items-center justify-between text-[9.5px] font-mono tracking-[0.2em] text-[#A1A1AA] uppercase">
        <span>29CM EDITORIAL STUDIO</span>
        <span>PERSONAL CLOUD SYNC</span>
      </footer>
    </div>
  );
}
