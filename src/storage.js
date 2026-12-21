const RECORD_KEY = 'stick_bastion_records_v1';
const SAVE_KEY = 'stick_bastion_save_v1';
const QUICK_BUY_KEY = 'stick_bastion_quickbuy_v1';

export function loadQuickBuyData() {
  try {
    const raw = localStorage.getItem(QUICK_BUY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuickBuyData(items) {
  try {
    localStorage.setItem(QUICK_BUY_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function saveRunData(payload) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function loadSavedRunData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || (typeof data.tier !== 'number' && typeof data.wave !== 'number') || !data.upgrades) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearSavedRunData() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadRecordData() {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return { bestScore: 0, bestTier: 0, bestTime: 0 };
    const parsed = JSON.parse(raw);
    return {
      bestScore: parsed.bestScore || 0,
      bestTier: parsed.bestTier || parsed.bestWave || 0,
      bestTime: parsed.bestTime || 0,
    };
  } catch {
    return { bestScore: 0, bestTier: 0, bestTime: 0 };
  }
}

export function saveRecordData({ score, tier, elapsed }) {
  try {
    const prev = loadRecordData();
    const next = {
      bestScore: Math.max(prev.bestScore, score),
      bestTier: Math.max(prev.bestTier, tier),
      bestTime: Math.max(prev.bestTime, Math.floor(elapsed)),
    };
    localStorage.setItem(RECORD_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode issues
  }
}
