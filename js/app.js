/** Tomatoes – bootstrap: wire state, storage, audio, timer, views; handle events and phase flow */

import * as state from './state.js';
import * as storage from './storage.js';
import * as audio from './audio.js';
import * as timer from './timer.js';
import * as views from './views.js';
import { initBarGlass } from './liquidGlass.js';

const STOIC_DIRECTIVES = [
  'Friction acknowledged. Discard distraction. Return to execution immediately.',
  'The task requires absolute focus. This thought is irrelevant. Resume work.',
  'Distraction recorded and dismissed. Recommence current objective.',
  'Discipline over motivation. Acknowledge the urge, ignore it, and proceed.',
  'Focus is a choice. You have stated your objective. Execute it.'
];

let settings = storage.loadSettings();
let appStats = storage.loadStats();
let pendingRestoreSession = null;

function showCustomAlert(message) {
  const overlay = document.getElementById('custom-popup-overlay');
  const msgEl = document.getElementById('custom-popup-message');
  const btnContainer = document.getElementById('custom-popup-buttons');
  if (!overlay || !msgEl || !btnContainer) return;
  msgEl.textContent = message;
  btnContainer.innerHTML = '';
  const close = () => {
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.onclick = null;
    document.removeEventListener('keydown', onEscape);
  };
  const onEscape = (e) => { if (e.key === 'Escape') close(); };
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'popup-primary';
  ok.textContent = '[ OK ]';
  ok.addEventListener('click', close);
  btnContainer.appendChild(ok);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  document.addEventListener('keydown', onEscape);
  overlay.classList.remove('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  ok.focus();
}

function showCustomConfirm(message, onConfirm, onCancel) {
  const overlay = document.getElementById('custom-popup-overlay');
  const msgEl = document.getElementById('custom-popup-message');
  const btnContainer = document.getElementById('custom-popup-buttons');
  if (!overlay || !msgEl || !btnContainer) return;
  msgEl.textContent = message;
  btnContainer.innerHTML = '';
  const close = (result) => {
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.onclick = null;
    document.removeEventListener('keydown', onEscape);
    if (result && onConfirm) onConfirm();
    if (!result && onCancel) onCancel();
  };
  const onEscape = (e) => { if (e.key === 'Escape') close(false); };
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.textContent = '[ CANCEL ]';
  cancelBtn.addEventListener('click', () => close(false));
  const okBtn = document.createElement('button');
  okBtn.type = 'button';
  okBtn.className = 'popup-primary';
  okBtn.textContent = '[ OK ]';
  okBtn.addEventListener('click', () => close(true));
  btnContainer.appendChild(cancelBtn);
  btnContainer.appendChild(okBtn);
  overlay.onclick = (e) => { if (e.target === overlay) close(false); };
  document.addEventListener('keydown', onEscape);
  overlay.classList.remove('hidden');
  overlay.setAttribute('aria-hidden', 'false');
  cancelBtn.focus();
}

storage.migrateLegacyStorage();
views.setBodyTheme(settings.theme);
views.setBodyThemeColor(settings.themeColor);

function syncStats() {
  storage.saveStats(appStats);
  views.renderStats(appStats);
}

function buildSessionFromState() {
  const s = state.getState();
  if (s.currentPhase !== 'focus' && s.currentPhase !== 'shortBreak' && s.currentPhase !== 'longBreak') return null;
  return {
    currentPhase: s.currentPhase,
    timeLeft: s.timeLeft,
    task: s.task,
    isRunning: s.isRunning,
    pomodoroCount: s.pomodoroCount,
    sessionStartedAt: s.sessionStartedAt || Date.now()
  };
}

function showPhaseNotification(phase) {
  if (!('Notification' in window)) return;
  const message = phase === 'focus'
    ? 'Focus over – take a break'
    : 'Break over – time to focus';
  if (Notification.permission === 'granted') {
    new Notification('Tomatoes', { body: message });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(p => {
      if (p === 'granted') new Notification('Tomatoes', { body: message });
    });
  }
}

function buildDaysData(history) {
  const now = new Date();
  const dayKeys = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    dayKeys.push(d.toISOString().slice(0, 10));
  }
  const byDay = {};
  dayKeys.forEach(k => { byDay[k] = { pomodoros: 0, minutes: 0 }; });
  (history || []).forEach(entry => {
    const key = new Date(entry.completedAt).toISOString().slice(0, 10);
    if (byDay[key]) {
      byDay[key].pomodoros++;
      byDay[key].minutes += entry.duration || 0;
    }
  });
  const today = now.toISOString().slice(0, 10);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = yesterday.toISOString().slice(0, 10);
  return dayKeys.map(key => {
    let label = key;
    if (key === today) label = 'Today';
    else if (key === yesterdayKey) label = 'Yesterday';
    else {
      const d = new Date(key + 'T12:00:00');
      label = d.toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' });
    }
    return { label, pomodoros: byDay[key].pomodoros, minutes: byDay[key].minutes };
  });
}

function exportData() {
  const history = storage.loadHistory();
  const data = {
    exportedAt: new Date().toISOString(),
    stats: appStats,
    settings,
    history
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tomatoes-export-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function updateView() {
  views.setBodyTheme(settings.theme);
  views.setBodyThemeColor(settings.themeColor);
  const s = state.getState();
  const phase = s.currentPhase;

  if (phase === 'intent') {
    pendingRestoreSession = storage.loadSession();
    views.showView('view-intent');
    views.setIntentViewBody();
    views.setBodyTheme(settings.theme);
    views.setBodyThemeColor(settings.themeColor);
    views.setBodyBackground(settings);
    views.updateDocumentTitle({});
    views.showRestoreBanner(!!pendingRestoreSession);
    views.hideRecentTasksDropdown();
    audio.stopFocusAudio();
    const { taskInput, btnEngage } = views.getIntentElements();
    if (taskInput) {
      taskInput.value = s.task || '';
      setTimeout(() => taskInput.focus(), 0);
    }
    if (btnEngage) {
      const hasTask = (s.task || '').trim() !== '';
      btnEngage.disabled = !hasTask;
      btnEngage.classList.toggle('opacity-20', !hasTask);
      btnEngage.classList.toggle('cursor-not-allowed', !hasTask);
    }
    views.updateStickyBarsForView('view-intent', { hasTask: (s.task || '').trim() !== '' });
  } else if (phase === 'settings') {
    views.showView('view-settings');
    views.setSettingsViewBody();
    views.setBodyTheme(settings.theme);
    views.setBodyThemeColor(settings.themeColor);
    views.setBodyBackground(settings);
    views.updateDocumentTitle({ view: 'settings' });
    views.loadSettingsForm(settings);
    views.updateStickyBarsForView('view-settings');
  } else if (phase === 'stats') {
    views.showView('view-stats');
    views.setStatsViewBody();
    views.setBodyTheme(settings.theme);
    views.setBodyThemeColor(settings.themeColor);
    views.setBodyBackground(settings);
    views.updateDocumentTitle({ view: 'stats' });
    views.renderStats(appStats);
    const history = storage.loadHistory();
    const daysData = buildDaysData(history);
    views.renderChart(daysData);
    views.renderStatsByDay(daysData);
    views.updateStickyBarsForView('view-stats');
  } else if (phase === 'focus' || phase === 'shortBreak' || phase === 'longBreak') {
    views.showView('view-timer');
    const config = views.buildTimerUIConfig(s, settings);
    views.updateTimerUI(config);
    views.updateStickyBarsForView('view-timer', { timerLabel: config.isLongBreak ? 'Long break' : config.isBreak ? 'Short break' : 'Focus' });
    views.setBodyTheme(settings.theme);
    views.setBodyThemeColor(settings.themeColor);
    views.setBodyBackground(settings);
    views.updateTimeDisplay(s.timeLeft);
    views.updateDocumentTitle({ phase, timeLeft: s.timeLeft, task: s.task, isRunning: s.isRunning });
    const timerEls = views.getTimerElements();
    const focusTarget = s.isRunning ? timerEls.btnTimerAction : timerEls.btnTimerAction;
    if (focusTarget) setTimeout(() => focusTarget.focus(), 0);
    if (s.isRunning) {
      if (phase === 'focus') audio.playFocusAudio(settings);
      else audio.stopFocusAudio();
    } else {
      audio.stopFocusAudio();
    }
  } else if (phase === 'intercepted') {
    views.showView('view-intercepted');
    views.setInterceptedViewBody();
    views.setBodyTheme(settings.theme);
    views.setBodyThemeColor(settings.themeColor);
    views.setBodyBackground(settings);
    views.updateDocumentTitle({});
    views.showInterceptInput();
    audio.stopFocusAudio();
    state.setState({ distraction: '' });
    const { distractionInput } = views.getInterceptElements();
    if (distractionInput) {
      distractionInput.value = '';
      setTimeout(() => distractionInput.focus(), 50);
    }
    views.updateStickyBarsForView('view-intercepted');
  }
}

function handleTick() {
  const s = state.getState();
  const newLeft = s.timeLeft - 1;
  state.setState({ timeLeft: newLeft });
  views.updateTimeDisplay(newLeft);
  views.updateDocumentTitle({ phase: s.currentPhase, timeLeft: newLeft, task: s.task, isRunning: true });
  const session = buildSessionFromState();
  if (session) storage.saveSession(session);
  if (newLeft <= 0) handlePhaseComplete();
}

function handlePhaseComplete() {
  timer.stopTick();
  state.setState({ isRunning: false });
  audio.stopFocusAudio();
  audio.playAlarm(settings);
  showPhaseNotification(state.getState().currentPhase);

  const s = state.getState();
  if (s.currentPhase === 'focus') {
    appStats.totalPomodoros++;
    appStats.totalFocusTime += settings.focus;
    syncStats();
    storage.appendHistory({ task: s.task || '', completedAt: Date.now(), duration: settings.focus });
    const newCount = s.pomodoroCount + 1;
    const interval = settings.interval || 4;
    if (newCount > 0 && newCount % interval === 0) {
      state.setState({ currentPhase: 'longBreak', timeLeft: settings.long * 60, pomodoroCount: newCount });
    } else {
      state.setState({ currentPhase: 'shortBreak', timeLeft: settings.short * 60, pomodoroCount: newCount });
    }
    const sess = buildSessionFromState();
    if (sess) storage.saveSession(sess);
    updateView();
    if (settings.autoBreak) {
      state.setState({ isRunning: true });
      timer.startTick(handleTick);
      updateView();
    }
  } else if (s.currentPhase === 'shortBreak' || s.currentPhase === 'longBreak') {
    state.setState({ currentPhase: 'focus', timeLeft: settings.focus * 60 });
    const sess = buildSessionFromState();
    if (sess) storage.saveSession(sess);
    updateView();
    if (settings.autoFocus) {
      state.setState({ isRunning: true });
      audio.playFocusAudio(settings);
      timer.startTick(handleTick);
      updateView();
    }
  }
}

function startFocus() {
  const s = state.getState();
  if (settings.soundFocus === 'custom' && !audio.getCustomAudioSrc()) {
    showCustomAlert('Custom sound is selected but no file is loaded. Please go to Settings.');
    return;
  }
  pendingRestoreSession = null;
  storage.saveSession(null);
  const task = (state.getState().task || '').trim();
  if (task) {
    let recent = storage.loadRecentTasks();
    recent = [task, ...recent.filter(t => t !== task)].slice(0, 20);
    storage.saveRecentTasks(recent);
  }
  audio.initAudioContext();
  state.setState({
    currentPhase: 'focus',
    timeLeft: settings.focus * 60,
    pomodoroCount: 0,
    isRunning: true,
    sessionStartedAt: Date.now()
  });
  const session = buildSessionFromState();
  if (session) storage.saveSession(session);
  timer.startTick(handleTick);
  updateView();
}

function toggleTimer(forceRun) {
  audio.initAudioContext();
  const s = state.getState();
  const isRunning = forceRun !== undefined ? forceRun : !s.isRunning;
  state.setState({ isRunning });

  if (isRunning) {
    if (s.currentPhase === 'focus') audio.playFocusAudio(settings);
    timer.startTick(handleTick);
  } else {
    timer.stopTick();
    audio.stopFocusAudio();
  }
  const session = buildSessionFromState();
  if (session) storage.saveSession(session);
  updateView();
}

function processDistraction() {
  const { distractionInput } = views.getInterceptElements();
  const text = distractionInput ? distractionInput.value.trim() : '';
  if (!text) return;
  state.setState({ distraction: text });
  const s = state.getState();

  appStats.totalDistractions++;
  syncStats();

  views.showInterceptResult(s.distraction, STOIC_DIRECTIVES[Math.floor(Math.random() * STOIC_DIRECTIVES.length)]);
  views.updateStickyBarsForView('view-intercepted', { interceptResultMode: true });
}

function saveSettingsFromForm() {
  const next = views.getSettingsFromForm();
  if (!next) return false;
  if (next.soundFocus === 'custom' && !audio.getCustomAudioSrc()) {
    views.showCustomFileError(true);
    return false;
  }
  views.showCustomFileError(false);
  next.backgroundCustom = settings.backgroundCustom || '';
  settings = next;
  storage.saveSettings(settings);
  return true;
}

// Sound select: show/hide custom file container
views.setSoundSelectChangeHandler(() => {
  const sel = document.getElementById('set-sound-focus');
  const container = document.getElementById('custom-file-container');
  const status = document.getElementById('custom-file-status');
  if (container) container.classList.toggle('hidden', sel.value !== 'custom');
  if (status) status.classList.add('hidden');
});

views.setCustomFileChangeHandler(e => {
  const file = e.target.files && e.target.files[0];
  if (file) {
    const url = URL.createObjectURL(file);
    audio.setCustomAudioUrl(url);
    views.showCustomFileError(false);
  }
});

function applySettingsPreview() {
  const themeEl = document.getElementById('set-theme');
  const themeColorEl = document.getElementById('set-theme-color');
  const bgPresetEl = document.getElementById('set-background-preset');
  if (themeEl) settings.theme = themeEl.value;
  if (themeColorEl) settings.themeColor = themeColorEl.value;
  if (bgPresetEl) settings.backgroundPreset = bgPresetEl.value;
  views.setBodyTheme(settings.theme);
  views.setBodyThemeColor(settings.themeColor);
  views.setBodyBackground(settings);
}

const setThemeEl = document.getElementById('set-theme');
const setThemeColorEl = document.getElementById('set-theme-color');
const setBgPresetEl = document.getElementById('set-background-preset');
if (setThemeEl) setThemeEl.addEventListener('change', applySettingsPreview);
if (setThemeColorEl) setThemeColorEl.addEventListener('change', applySettingsPreview);
if (setBgPresetEl) setBgPresetEl.addEventListener('change', applySettingsPreview);

// Intent + Restore session
const intentEls = views.getIntentElements();
const taskInput = intentEls.taskInput;
const btnEngage = intentEls.btnEngage;
if (intentEls.btnRestoreSession) {
  intentEls.btnRestoreSession.addEventListener('click', () => {
    if (!pendingRestoreSession) return;
    state.setState({
      currentPhase: pendingRestoreSession.currentPhase,
      timeLeft: pendingRestoreSession.timeLeft,
      task: pendingRestoreSession.task || '',
      isRunning: pendingRestoreSession.isRunning,
      pomodoroCount: pendingRestoreSession.pomodoroCount || 0,
      sessionStartedAt: pendingRestoreSession.sessionStartedAt
    });
    storage.saveSession(null);
    pendingRestoreSession = null;
    views.showRestoreBanner(false);
    const st = state.getState();
    if (st.isRunning) timer.startTick(handleTick);
    updateView();
  });
}
if (intentEls.btnDismissSession) {
  intentEls.btnDismissSession.addEventListener('click', () => {
    pendingRestoreSession = null;
    storage.saveSession(null);
    views.showRestoreBanner(false);
  });
}
if (taskInput) {
  taskInput.addEventListener('input', () => {
    const task = taskInput.value;
    state.setState({ task });
    const hasTask = task.trim() !== '';
    if (btnEngage) {
      btnEngage.disabled = !hasTask;
      btnEngage.classList.toggle('opacity-20', !hasTask);
      btnEngage.classList.toggle('cursor-not-allowed', !hasTask);
    }
    const stickyStart = document.getElementById('sticky-btn-engage');
    if (stickyStart) stickyStart.disabled = !hasTask;
    const recent = storage.loadRecentTasks();
    const q = (task || '').trim().toLowerCase();
    const filtered = q ? recent.filter(t => t.toLowerCase().includes(q)) : recent.slice(0, 8);
    views.showRecentTasksDropdown(filtered, selectedTask => {
      taskInput.value = selectedTask;
      state.setState({ task: selectedTask });
      if (btnEngage) { btnEngage.disabled = false; btnEngage.classList.remove('opacity-20', 'cursor-not-allowed'); }
      const stickyStart = document.getElementById('sticky-btn-engage');
      if (stickyStart) stickyStart.disabled = false;
    });
  });
  taskInput.addEventListener('focus', () => {
    const recent = storage.loadRecentTasks();
    const q = (taskInput.value || '').trim().toLowerCase();
    const filtered = q ? recent.filter(t => t.toLowerCase().includes(q)) : recent.slice(0, 8);
    views.showRecentTasksDropdown(filtered, selectedTask => {
      taskInput.value = selectedTask;
      state.setState({ task: selectedTask });
      if (btnEngage) { btnEngage.disabled = false; btnEngage.classList.remove('opacity-20', 'cursor-not-allowed'); }
      const stickyStart = document.getElementById('sticky-btn-engage');
      if (stickyStart) stickyStart.disabled = false;
    });
  });
  taskInput.addEventListener('blur', () => setTimeout(() => views.hideRecentTasksDropdown(), 150));
  taskInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && state.getState().task.trim() !== '') startFocus();
  });
}
if (btnEngage) btnEngage.addEventListener('click', () => { if (state.getState().task.trim() !== '') startFocus(); });

// Nav
const nav = views.getNavElements();
if (nav.btnOpenSettings) nav.btnOpenSettings.addEventListener('click', () => { state.setState({ currentPhase: 'settings' }); updateView(); });
if (nav.btnSaveSettings) nav.btnSaveSettings.addEventListener('click', () => { if (saveSettingsFromForm()) { state.setState({ currentPhase: 'intent' }); updateView(); } });
if (nav.btnOpenStats) nav.btnOpenStats.addEventListener('click', () => { state.setState({ currentPhase: 'stats' }); updateView(); });
if (nav.btnCloseStats) nav.btnCloseStats.addEventListener('click', () => { state.setState({ currentPhase: 'intent' }); updateView(); });

// Sticky top bar nav (STATS / SETTINGS on intent view)
const stickyBtnOpenStats = document.getElementById('sticky-btn-open-stats');
const stickyBtnOpenSettings = document.getElementById('sticky-btn-open-settings');
if (stickyBtnOpenStats) stickyBtnOpenStats.addEventListener('click', () => { state.setState({ currentPhase: 'stats' }); updateView(); });
if (stickyBtnOpenSettings) stickyBtnOpenSettings.addEventListener('click', () => { state.setState({ currentPhase: 'settings' }); updateView(); });

// Sticky bottom bar actions (delegation)
const stickyBottomActions = document.getElementById('sticky-bottom-bar-actions');
if (stickyBottomActions) {
  stickyBottomActions.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    if (action === 'start') {
      if (state.getState().task.trim() !== '') startFocus();
    } else if (action === 'save-settings') {
      if (saveSettingsFromForm()) { state.setState({ currentPhase: 'intent' }); updateView(); }
    } else if (action === 'close-stats') {
      state.setState({ currentPhase: 'intent' }); updateView();
    } else if (action === 'export-data') {
      exportData();
    } else if (action === 'cancel-task') {
      const te = views.getTimerElements();
      if (te.btnCancelTask) te.btnCancelTask.click();
    } else if (action === 'distracted') {
      const te = views.getTimerElements();
      if (te.btnDistracted) te.btnDistracted.click();
    } else if (action === 'intercept-cancel') {
      const ie = views.getInterceptElements();
      if (ie.btnInterceptCancel) ie.btnInterceptCancel.click();
    } else if (action === 'intercept-return') {
      const ie = views.getInterceptElements();
      if (ie.btnInterceptReturn) ie.btnInterceptReturn.click();
    }
  });
}

const btnExport = views.getExportButton();
if (btnExport) btnExport.addEventListener('click', exportData);

const bgEls = views.getBackgroundElements();
if (bgEls.inputCustom) {
  bgEls.inputCustom.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      settings.backgroundCustom = reader.result;
      storage.saveSettings(settings);
      views.setBodyBackground(settings);
      if (bgEls.customActions) bgEls.customActions.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });
}
if (bgEls.btnClear) {
  bgEls.btnClear.addEventListener('click', () => {
    settings.backgroundCustom = '';
    storage.saveSettings(settings);
    views.setBodyBackground(settings);
    if (bgEls.customActions) bgEls.customActions.classList.add('hidden');
    if (bgEls.inputCustom) bgEls.inputCustom.value = '';
    const phase = state.getState().currentPhase;
    if (phase === 'settings') updateView();
  });
}

// Timer (Pause/Resume toggle)
const timerEls = views.getTimerElements();
if (timerEls.btnTimerAction) timerEls.btnTimerAction.addEventListener('click', () => toggleTimer());
if (timerEls.btnCancelTask) {
  timerEls.btnCancelTask.addEventListener('click', () => {
    showCustomConfirm('Cancel and return to task list?', () => {
      timer.stopTick();
      pendingRestoreSession = null;
      storage.saveSession(null);
      state.setState({ isRunning: false, task: '', currentPhase: 'intent', sessionStartedAt: null });
      if (taskInput) taskInput.value = '';
      if (btnEngage) { btnEngage.disabled = true; btnEngage.classList.add('opacity-20', 'cursor-not-allowed'); }
      const stickyStart = document.getElementById('sticky-btn-engage');
      if (stickyStart) stickyStart.disabled = true;
      updateView();
    });
  });
}
if (timerEls.btnDistracted) {
  timerEls.btnDistracted.addEventListener('click', () => {
    toggleTimer(false);
    state.setState({ currentPhase: 'intercepted' });
    updateView();
  });
}

// Intercept
const interceptEls = views.getInterceptElements();
if (interceptEls.distractionInput) {
  interceptEls.distractionInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); processDistraction(); }
  });
}
const btnInterceptSubmit = document.getElementById('btn-intercept-submit');
if (btnInterceptSubmit) btnInterceptSubmit.addEventListener('click', () => processDistraction());
if (interceptEls.btnInterceptCancel) {
  interceptEls.btnInterceptCancel.addEventListener('click', () => {
    state.setState({ currentPhase: 'focus' });
    toggleTimer(true);
    updateView();
  });
}
if (interceptEls.btnInterceptReturn) {
  interceptEls.btnInterceptReturn.addEventListener('click', () => {
    state.setState({ currentPhase: 'focus' });
    toggleTimer(true);
    updateView();
  });
}

// Keyboard shortcuts (don't override when typing in inputs)
document.addEventListener('keydown', e => {
  const tag = document.activeElement && document.activeElement.tagName;
  const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  const s = state.getState();
  const onTimer = s.currentPhase === 'focus' || s.currentPhase === 'shortBreak' || s.currentPhase === 'longBreak';

  if (onTimer && !inInput) {
    if (e.key === ' ') {
      e.preventDefault();
      toggleTimer();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const timerEls = views.getTimerElements();
      if (timerEls.btnCancelTask) timerEls.btnCancelTask.click();
    }
  }
});

// PWA: register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Init: restore state from storage so we don't overwrite with defaults if state.js was already run
const initialState = state.getState();
state.setState({ timeLeft: settings.focus * 60 });
if (taskInput && initialState.task) taskInput.value = initialState.task;

updateView();

// Liquid glass for sticky bars: gradient texture + WebGL init + render loop
function createGlassGradientCanvas() {
  const isDark = document.body.classList.contains('theme-dark');
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const grd = ctx.createLinearGradient(0, 0, c.width, c.height);
  if (isDark) {
    grd.addColorStop(0, 'rgba(26,26,26,0.75)');
    grd.addColorStop(0.5, 'rgba(45,45,45,0.8)');
    grd.addColorStop(1, 'rgba(31,41,55,0.75)');
  } else {
    grd.addColorStop(0, 'rgba(248,249,250,0.7)');
    grd.addColorStop(0.5, 'rgba(233,236,239,0.75)');
    grd.addColorStop(1, 'rgba(222,226,230,0.7)');
  }
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

const topBarCanvas = document.getElementById('sticky-top-bar-glass');
const bottomBarCanvas = document.getElementById('sticky-bottom-bar-glass');
const glassTextureCanvas = createGlassGradientCanvas();
let glassTop = null;
let glassBottom = null;
if (topBarCanvas && glassTextureCanvas) glassTop = initBarGlass(topBarCanvas, glassTextureCanvas);
if (bottomBarCanvas && glassTextureCanvas) glassBottom = initBarGlass(bottomBarCanvas, glassTextureCanvas);

// Fixed mouse so whole bar has uniform liquid glass (no cursor tracking)
function renderGlass() {
  if (glassTop) glassTop.render(0, 0);
  if (glassBottom) glassBottom.render(0, 0);
  requestAnimationFrame(renderGlass);
}
if (glassTop || glassBottom) requestAnimationFrame(renderGlass);

window.addEventListener('resize', () => {
  if (glassTop) glassTop.resize();
  if (glassBottom) glassBottom.resize();
});
