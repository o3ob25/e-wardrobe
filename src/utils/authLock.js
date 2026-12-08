import { ENV_APP_PASSWORD } from './supabaseClient';

const AUTH_SESSION_KEY = 'e_wardrobe_auth_v1';
const LOCAL_PASS_KEY = 'e_wardrobe_lock_config_v1';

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

export function getLocalConfiguredPassword() {
  try {
    return (localStorage.getItem(LOCAL_PASS_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setLocalConfiguredPassword(nextPassword) {
  try {
    const cleaned = (nextPassword || '').trim();
    if (!cleaned) {
      localStorage.removeItem(LOCAL_PASS_KEY);
      localStorage.removeItem(AUTH_SESSION_KEY);
    } else {
      localStorage.setItem(LOCAL_PASS_KEY, cleaned);
      // Keep current browser unlocked right after setting a new password
      localStorage.setItem(AUTH_SESSION_KEY, fingerprint(cleaned));
    }
  } catch {
    // ignore storage errors
  }
}

export function getActivePasswordSource() {
  if (ENV_APP_PASSWORD) {
    return { required: true, source: 'env', secret: ENV_APP_PASSWORD };
  }
  const localPass = getLocalConfiguredPassword();
  if (localPass) {
    return { required: true, source: 'local', secret: localPass };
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
