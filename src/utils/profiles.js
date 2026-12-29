export const MAIN_PROFILE_ID = 'samuel_main_wardrobe';
export const PROFILES_STORAGE_KEY = 'e_wardrobe_profiles_v1';

export const EDITORIAL_AVATAR_COLORS = [
  { id: 'charcoal', hex: '#18181B', label: '炭黑' },
  { id: 'caramel', hex: '#9A5B32', label: '焦糖啡' },
  { id: 'slate', hex: '#3B4D61', label: '深霧藍' },
  { id: 'olive', hex: '#5A6854', label: '復古軍綠' },
  { id: 'plum', hex: '#6F4C5B', label: '煙燻梅' },
  { id: 'graphite', hex: '#52525B', label: '暖炭灰' },
];

export function normalizePinCode(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 6);
  return digits.length >= 4 && digits.length <= 6 ? digits : '';
}

export function verifyProfilePin(profile, inputPin) {
  if (!profile?.pinEnabled || !profile?.pinCode) return true;
  return String(inputPin || '').trim() === String(profile.pinCode || '').trim();
}

export const DEFAULT_MAIN_PROFILE = {
  id: MAIN_PROFILE_ID,
  name: 'Samuel',
  subtitle: '主衣櫃',
  avatarColor: '#18181B',
  isMain: true,
  pinEnabled: false,
  pinCode: '',
  createdAt: '2026-12-08T00:00:00.000Z',
};

export function normalizeProfilesList(list) {
  const input = Array.isArray(list) ? list : [];
  const seen = new Set([MAIN_PROFILE_ID]);

  const existingMain = input.find((p) => p && p.id === MAIN_PROFILE_ID);
  const mainPin = normalizePinCode(existingMain?.pinCode);
  const mainProfile = {
    ...DEFAULT_MAIN_PROFILE,
    ...(existingMain || {}),
    id: MAIN_PROFILE_ID,
    name: existingMain?.name?.trim() || DEFAULT_MAIN_PROFILE.name,
    subtitle: '主衣櫃',
    isMain: true,
    pinEnabled: Boolean(existingMain?.pinEnabled && mainPin),
    pinCode: mainPin,
  };

  const customs = [];
  for (const p of input) {
    if (!p || !p.id || seen.has(p.id)) continue;
    seen.add(p.id);
    const cleanPin = normalizePinCode(p.pinCode);
    customs.push({
      id: String(p.id),
      name: String(p.name || '未命名使用者').trim() || '未命名使用者',
      subtitle: '獨立衣櫃',
      avatarColor: p.avatarColor || '#9A5B32',
      isMain: false,
      pinEnabled: Boolean(p.pinEnabled && cleanPin),
      pinCode: cleanPin,
      createdAt: p.createdAt || new Date().toISOString(),
    });
  }

  return [mainProfile, ...customs];
}

export function loadLocalProfiles() {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) {
      const defaults = [DEFAULT_MAIN_PROFILE];
      saveLocalProfiles(defaults);
      return defaults;
    }
    return normalizeProfilesList(JSON.parse(raw));
  } catch {
    return [DEFAULT_MAIN_PROFILE];
  }
}

export function saveLocalProfiles(profiles) {
  try {
    const normalized = normalizeProfilesList(profiles);
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.warn('[Profiles] Failed to save profiles locally:', err);
  }
}

export function createProfileObject(name, avatarColor = '#9A5B32') {
  const cleanedName = String(name || '').trim() || '新使用者';
  const asciiSlug = cleanedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 12);
  const rand = Math.random().toString(36).slice(2, 7);
  const id = `profile_${asciiSlug || 'user'}_${Date.now().toString(36).slice(-4)}${rand}`;

  return {
    id,
    name: cleanedName,
    subtitle: '獨立衣櫃',
    avatarColor: avatarColor || '#9A5B32',
    isMain: false,
    pinEnabled: false,
    pinCode: '',
    createdAt: new Date().toISOString(),
  };
}

export function getProfileMonogram(name = 'S') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'U';
  return trimmed.slice(0, 1).toUpperCase();
}

export const AUTO_ENTER_LAST_PROFILE_KEY = 'e_wardrobe_auto_enter_last_profile';
export const LAST_PROFILE_ID_KEY = 'e_wardrobe_last_profile_id';

export function loadAutoEnterLastProfile() {
  try {
    return localStorage.getItem(AUTO_ENTER_LAST_PROFILE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAutoEnterLastProfile(enabled) {
  try {
    localStorage.setItem(AUTO_ENTER_LAST_PROFILE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function loadLastProfileId() {
  try {
    const val = localStorage.getItem(LAST_PROFILE_ID_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveLastProfileId(profileId) {
  try {
    if (profileId && String(profileId).trim()) {
      localStorage.setItem(LAST_PROFILE_ID_KEY, String(profileId).trim());
    }
  } catch {
    // ignore storage errors
  }
}

export function clearLastProfileId() {
  try {
    localStorage.removeItem(LAST_PROFILE_ID_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Resolves whether app boot should skip ProfileSelectorScreen and auto-enter the last profile.
 * Strictly guards against missing/deleted profiles and enabled PIN locks.
 */
export function resolveAutoEnterProfileId(profilesList = [], isUnlockedFn = null) {
  if (!loadAutoEnterLastProfile()) return null;
  const lastId = loadLastProfileId();
  if (!lastId) return null;
  const list = Array.isArray(profilesList) ? profilesList : [];
  const target = list.find((p) => p && p.id === lastId);
  if (!target) {
    clearLastProfileId();
    return null;
  }
  const unlocked = typeof isUnlockedFn === 'function' ? Boolean(isUnlockedFn(target)) : false;
  if (target.pinEnabled && target.pinCode && !unlocked) {
    return null;
  }
  return target.id;
}

