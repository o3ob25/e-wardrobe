const PROFILE_UNLOCK_MAP_KEY = 'e_wardrobe_profile_unlocks_v2';
const LEGACY_AUTH_SESSION_KEY = 'e_wardrobe_auth_v1';
const LEGACY_LOCAL_PASS_KEY = 'e_wardrobe_lock_config_v1';

function clearLegacyLocks() {
  try {
    localStorage.removeItem(LEGACY_AUTH_SESSION_KEY);
    localStorage.removeItem(LEGACY_LOCAL_PASS_KEY);
  } catch {
    // ignore storage errors
  }
}

function fingerprint(profileId, secret) {
  let hash = 2166136261;
  const str = `e-wardrobe::${profileId}::${secret}`;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `ew_${(hash >>> 0).toString(36)}_${secret.length}`;
}

function readUnlockMap() {
  clearLegacyLocks();
  try {
    const raw = sessionStorage.getItem(PROFILE_UNLOCK_MAP_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeUnlockMap(map) {
  try {
    sessionStorage.setItem(PROFILE_UNLOCK_MAP_KEY, JSON.stringify(map || {}));
  } catch {
    // ignore
  }
}

export function isProfileUnlocked(profile) {
  if (!profile?.pinEnabled || !profile?.pinCode) return true;
  const map = readUnlockMap();
  return map[profile.id] === fingerprint(profile.id, profile.pinCode);
}

export function verifyAndUnlockProfile(profile, inputPin) {
  if (!profile?.pinEnabled || !profile?.pinCode) return true;
  const cleaned = String(inputPin || '').trim();
  if (cleaned === String(profile.pinCode).trim()) {
    const map = readUnlockMap();
    map[profile.id] = fingerprint(profile.id, profile.pinCode);
    writeUnlockMap(map);
    return true;
  }
  return false;
}

export function lockProfileSession(profileId) {
  if (!profileId) return;
  const map = readUnlockMap();
  delete map[profileId];
  writeUnlockMap(map);
}

export function clearAllProfileUnlocks() {
  try {
    sessionStorage.removeItem(PROFILE_UNLOCK_MAP_KEY);
  } catch {
    // ignore
  }
}

// Compatibility shims (global .env gate replaced by per-profile Netflix PIN lock)
export function getActivePasswordSource() {
  clearLegacyLocks();
  return { required: false, source: 'profile', secret: '' };
}

export function isAppUnlocked() {
  return true;
}

export function verifyAndUnlockApp() {
  return true;
}

export function lockAppNow() {
  clearAllProfileUnlocks();
}
