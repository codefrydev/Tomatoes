/** Tomatoes – localStorage: keys, migration, load/save */

export const STORAGE_KEYS = {
  stats: 'tomatoesStats',
  settings: 'tomatoesSettings',
  session: 'tomatoesSession',
  recentTasks: 'tomatoesRecentTasks',
  history: 'tomatoesHistory'
};

const LEGACY_STATS = 'cognitiveInterceptorStats';
const LEGACY_SETTINGS = 'cognitiveInterceptorSettings';

const DEFAULT_STATS = { totalFocusTime: 0, totalPomodoros: 0, totalDistractions: 0 };

export const DEFAULT_SETTINGS = {
  focus: 25,
  short: 5,
  long: 15,
  interval: 4,
  autoBreak: false,
  autoFocus: false,
  soundFocus: 'brown',
  soundAlarm: true,
  theme: 'light', // 'light' | 'dark' | 'system'
  themeColor: 'red', // 'red' | 'blue' | 'green' | 'purple' | 'orange' | 'teal'
  backgroundPreset: 'none', // 'none' | 'sunset' | 'ocean' | 'forest' | 'lavender' | 'slate' | 'aurora' | 'warm-sand'
  backgroundCustom: '' // data URL for user image
};

const FOCUS_MAX = 120, FOCUS_MIN = 1;
const SHORT_MAX = 30, SHORT_MIN = 1;
const LONG_MAX = 60, LONG_MIN = 1;
const INTERVAL_MAX = 10, INTERVAL_MIN = 1;

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function migrateLegacyStorage() {
  try {
    const oldStats = localStorage.getItem(LEGACY_STATS);
    if (oldStats && !localStorage.getItem(STORAGE_KEYS.stats)) {
      localStorage.setItem(STORAGE_KEYS.stats, oldStats);
    }
    const oldSettings = localStorage.getItem(LEGACY_SETTINGS);
    if (oldSettings && !localStorage.getItem(STORAGE_KEYS.settings)) {
      localStorage.setItem(STORAGE_KEYS.settings, oldSettings);
    }
  } catch (_) {}
}

export function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.stats);
    if (!raw) return { ...DEFAULT_STATS };
    const data = JSON.parse(raw);
    return { ...DEFAULT_STATS, ...data };
  } catch (_) {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
  } catch (_) {}
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const data = JSON.parse(raw);
    if (typeof data.soundFocus === 'boolean') data.soundFocus = data.soundFocus ? 'brown' : 'none';
    const merged = { ...DEFAULT_SETTINGS, ...data };
    merged.focus = clamp(merged.focus | 0, FOCUS_MIN, FOCUS_MAX);
    merged.short = clamp(merged.short | 0, SHORT_MIN, SHORT_MAX);
    merged.long = clamp(merged.long | 0, LONG_MIN, LONG_MAX);
    merged.interval = clamp(merged.interval | 0, INTERVAL_MIN, INTERVAL_MAX);
    return merged;
  } catch (_) {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    const s = { ...settings };
    s.focus = clamp(s.focus | 0, FOCUS_MIN, FOCUS_MAX);
    s.short = clamp(s.short | 0, SHORT_MIN, SHORT_MAX);
    s.long = clamp(s.long | 0, LONG_MIN, LONG_MAX);
    s.interval = clamp(s.interval | 0, INTERVAL_MIN, INTERVAL_MAX);
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(s));
  } catch (_) {}
}

const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const at = data.sessionStartedAt;
    if (!at || Date.now() - at > SESSION_MAX_AGE_MS) return null;
    const validPhases = ['focus', 'shortBreak', 'longBreak'];
    if (!validPhases.includes(data.currentPhase)) return null;
    if (typeof data.timeLeft !== 'number' || data.timeLeft <= 0) return null;
    return data;
  } catch (_) {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEYS.session);
    }
  } catch (_) {}
}

const RECENT_TASKS_MAX = 20;

export function loadRecentTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.recentTasks);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, RECENT_TASKS_MAX) : [];
  } catch (_) {
    return [];
  }
}

export function saveRecentTasks(tasks) {
  try {
    const list = Array.isArray(tasks) ? tasks.slice(0, RECENT_TASKS_MAX) : [];
    localStorage.setItem(STORAGE_KEYS.recentTasks, JSON.stringify(list));
  } catch (_) {}
}

const HISTORY_MAX = 500;

export function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

export function appendHistory(entry) {
  try {
    const list = loadHistory();
    list.unshift(entry);
    const trimmed = list.slice(0, HISTORY_MAX);
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(trimmed));
  } catch (_) {}
}
