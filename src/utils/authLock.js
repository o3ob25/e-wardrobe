const AUTH_SESSION_KEY = 'e_wardrobe_auth_v1';
const LEGACY_LOCAL_PASS_KEY = 'e_wardrobe_lock_config_v1';

function getEnvAppPassword() {
  return String(import.meta.env.VITE_APP_PASSWORD || '').trim();
}

function clearLegacyLocalPassword() {
  try {
    localStorage.removeItem(LEGACY_LOCAL_PASS_KEY);
  } catch {
    // ignore storage errors
  }
}

function fingerprint(secret) {
  // Deterministic lightweight token (non-plaintext stored in session key)
  let hash = 2166136261;
  const str = `e-wardrobe::${secret}`;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `ew_${(hash >>> 0).toString(36)}_${secret.length}`;
}

export function getActivePasswordSource() {
  clearLegacyLocalPassword();
  const envPass = getEnvAppPassword();
  if (envPass) {
    return { required: true, source: 'env', secret: envPass };
  }
  return { required: false, source: 'none', secret: '' };
}

export function isAppUnlocked() {
  const { required, secret } = getActivePasswordSource();
  if (!required) return true;
  try {
    const savedToken = localStorage.getItem(AUTH_SESSION_KEY);
    return savedToken === fingerprint(secret);
  } catch {
    return false;
  }
}

export function verifyAndUnlockApp(inputPassword) {
  const { required, secret } = getActivePasswordSource();
  if (!required) return true;
  if ((inputPassword || '').trim() === secret) {
    try {
      localStorage.setItem(AUTH_SESSION_KEY, fingerprint(secret));
    } catch {
      // ignore
    }
    return true;
  }
  return false;
}

export function lockAppNow() {
  try {
    localStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // ignore
  }
}
