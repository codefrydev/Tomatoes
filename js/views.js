/** Tomatoes – view switching and DOM updates */

const APP_NAME = 'Tomatoes';

function el(id) {
  return document.getElementById(id);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function showView(viewId) {
  const viewIds = ['view-intent', 'view-stats', 'view-settings', 'view-timer', 'view-intercepted'];
  viewIds.forEach(id => {
    const v = el(id);
    if (v) v.classList.toggle('active', id === viewId);
  });
}

const STICKY_TITLE_BY_VIEW = {
  'view-intent': 'Tomatoes — Focus',
  'view-stats': 'Stats',
  'view-settings': 'Settings',
  'view-timer': 'Focus',
  'view-intercepted': 'Distraction log'
};

/**
 * Update sticky top bar title and bottom bar actions for the current view.
 * @param {string} viewId - One of view-intent, view-stats, view-settings, view-timer, view-intercepted
 * @param {object} [options] - Optional: { timerLabel, interceptResultMode: boolean, hasTask: boolean }
 */
export function updateStickyBarsForView(viewId, options = {}) {
  const titleEl = el('sticky-top-bar-title');
  const navEl = el('sticky-top-bar-nav');
  const leftEl = el('sticky-bottom-bar-left');
  const actionsEl = el('sticky-bottom-bar-actions');
  if (!titleEl || !actionsEl) return;
  if (leftEl) leftEl.textContent = '';

  let title = STICKY_TITLE_BY_VIEW[viewId] || 'Tomatoes';
  if (viewId === 'view-timer' && options.timerLabel) {
    title = options.timerLabel;
  }
  titleEl.textContent = title;

  if (navEl) {
    navEl.classList.toggle('hidden', viewId !== 'view-intent');
  }

  const btn = (text, action, extraAttrs = '') =>
    `<button type="button" class="sticky-bar-btn hover:text-accent transition-colors" data-action="${action}"${extraAttrs ? ' ' + extraAttrs : ''}>${text}</button>`;

  switch (viewId) {
    case 'view-settings':
      actionsEl.innerHTML = btn('[ SAVE & CLOSE ]', 'save-settings');
      break;
    case 'view-stats':
      actionsEl.innerHTML = btn('[ BACK ]', 'close-stats') + btn('[ EXPORT ]', 'export-data');
      break;
    case 'view-intent':
      if (leftEl) leftEl.textContent = 'Pomodoro timer. Use Settings for sound and automation.';
      actionsEl.innerHTML = btn('[ START ]', 'start', `id="sticky-btn-engage"${options.hasTask ? '' : ' disabled'}`);
      break;
    case 'view-timer':
      actionsEl.innerHTML = btn('[ ABORT ]', 'cancel-task') + ' ' + btn('[ I AM DISTRACTED ]', 'distracted');
      break;
    case 'view-intercepted':
      actionsEl.innerHTML = options.interceptResultMode
        ? btn('[ BACK TO FOCUS ]', 'intercept-return')
        : btn('[ CANCEL ]', 'intercept-cancel') + ' ' + btn('[ BACK TO FOCUS ]', 'intercept-return');
      break;
    default:
      actionsEl.innerHTML = '';
  }
}

export function setBodyTheme(theme) {
  const body = el('app-body');
  if (!body) return;
  body.classList.remove('theme-dark');
  if (theme === 'dark') body.classList.add('theme-dark');
  else if (theme === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) body.classList.add('theme-dark');
}

const ACCENT_COLORS = { red: '#dc2626', blue: '#2563eb', green: '#16a34a', purple: '#7c3aed', orange: '#ea580c', teal: '#0d9488' };

export function setBodyThemeColor(themeColor) {
  const body = el('app-body');
  if (!body) return;
  const color = ACCENT_COLORS[themeColor] || ACCENT_COLORS.red;
  body.setAttribute('data-accent', themeColor || 'red');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', color);
}

const BG_PRESET_CLASSES = ['bg-preset-none', 'bg-preset-sunset', 'bg-preset-ocean', 'bg-preset-forest', 'bg-preset-lavender', 'bg-preset-slate', 'bg-preset-aurora', 'bg-preset-warm-sand'];

export function setBodyBackground(settings) {
  const body = el('app-body');
  if (!body) return;
  BG_PRESET_CLASSES.forEach(c => body.classList.remove(c));
  body.style.backgroundImage = '';
  body.style.backgroundSize = '';
  body.style.backgroundPosition = '';
  body.style.backgroundAttachment = '';
  if (settings.backgroundCustom && settings.backgroundCustom.trim()) {
    body.style.backgroundImage = `url(${settings.backgroundCustom})`;
    body.style.backgroundSize = 'cover';
    body.style.backgroundPosition = 'center';
    body.style.backgroundAttachment = 'fixed';
  } else if (settings.backgroundPreset && settings.backgroundPreset !== 'none') {
    const cls = 'bg-preset-' + settings.backgroundPreset;
    if (BG_PRESET_CLASSES.includes(cls)) body.classList.add(cls);
  } else {
    body.classList.add('bg-preset-none');
  }
}

export function updateDocumentTitle(options) {
  const { phase, timeLeft, task, isRunning, view } = options || {};
  if (phase === 'focus' || phase === 'shortBreak' || phase === 'longBreak') {
    const label = isRunning ? formatTime(timeLeft) : '(Paused)';
    const taskStr = task ? ` ${task}` : '';
    document.title = `${label}${taskStr} – ${APP_NAME}`;
  } else if (view === 'settings') {
    document.title = `${APP_NAME} – Settings`;
  } else if (view === 'stats') {
    document.title = `${APP_NAME} – Stats`;
  } else {
    document.title = APP_NAME;
  }
}

export function updateTimeDisplay(seconds) {
  const node = el('time-display');
  if (node) node.textContent = formatTime(seconds);
}

export function updateTimerUI(config) {
  const {
    isBreak,
    isRunning,
    task,
    pomodoroCount,
    interval,
    statusText,
    timeDisplayOpacity,
    btnTimerActionText,
    currentTaskText,
    btnDistractedDisplay,
    btnCancelTaskDisplay,
    headerBorder,
    footerBorder
  } = config;

  const body = el('app-body');
  const timerModuleText = el('timer-module-text');
  const pomodoroCounter = el('pomodoro-counter');
  const timerStatusText = el('timer-status-text');
  const timeDisplay = el('time-display');
  const btnTimerAction = el('btn-timer-action');
  const currentTaskDisplay = el('current-task-display');
  const btnDistracted = el('btn-distracted');
  const btnCancelTask = el('btn-cancel-task');
  const timerFooter = el('timer-footer');
  const timerView = el('view-timer');
  if (!timerView) return;

  if (body) {
    body.className = 'font-sans min-h-screen transition-colors duration-300';
    body.classList.add(isBreak ? 'bg-gray-100' : 'bg-white', 'text-black');
  }

  if (timerModuleText) timerModuleText.textContent = isBreak ? (config.isLongBreak ? 'Long break' : 'Short break') : 'Focus';
  if (pomodoroCounter) pomodoroCounter.textContent = `Session ${(pomodoroCount % interval) + 1}/${interval}`;
  if (timerStatusText) {
    timerStatusText.textContent = statusText;
    timerStatusText.className = isBreak ? 'text-gray-500' : (isRunning ? 'text-accent' : 'text-gray-400');
  }
  if (timeDisplay) {
    timeDisplay.classList.toggle('opacity-30', timeDisplayOpacity);
  }
  if (btnTimerAction) {
    btnTimerAction.classList.remove('hidden');
    if (btnTimerAction.textContent !== btnTimerActionText) btnTimerAction.textContent = btnTimerActionText;
  }
  if (currentTaskDisplay) currentTaskDisplay.textContent = currentTaskText;
  if (btnDistracted) btnDistracted.style.display = btnDistractedDisplay;
  if (btnCancelTask) btnCancelTask.style.display = btnCancelTaskDisplay;

  const header = timerView.querySelector('header');
  if (header) {
    header.classList.replace(headerBorder === 'gray' ? 'border-black' : 'border-gray-300', headerBorder === 'gray' ? 'border-gray-300' : 'border-black');
  }
  if (timerFooter) {
    timerFooter.classList.replace(footerBorder === 'gray' ? 'border-black' : 'border-gray-300', footerBorder === 'gray' ? 'border-gray-300' : 'border-black');
  }
}

export function renderStats(stats) {
  const hours = Math.floor((stats.totalFocusTime || 0) / 60);
  const statTime = el('stat-time');
  const statTimeMins = el('stat-time-mins');
  const statSessions = el('stat-sessions');
  const statDistractions = el('stat-distractions');
  if (statTime) statTime.textContent = `${hours}h`;
  if (statTimeMins) statTimeMins.textContent = `${stats.totalFocusTime || 0} Minutes`;
  if (statSessions) statSessions.textContent = stats.totalPomodoros || 0;
  if (statDistractions) statDistractions.textContent = stats.totalDistractions || 0;
}

export function renderChart(daysData) {
  const barsContainer = el('chart-bars');
  const labelsContainer = el('chart-labels');
  if (!barsContainer || !labelsContainer) return;
  if (!daysData || daysData.length === 0) {
    barsContainer.innerHTML = '';
    labelsContainer.innerHTML = '<span class="text-gray-400">No data yet.</span>';
    return;
  }
  const maxPomo = Math.max(1, ...daysData.map(d => d.pomodoros));
  barsContainer.innerHTML = daysData.map(d => {
    const pct = (d.pomodoros / maxPomo) * 100;
    return `<div class="flex-1 min-w-0 flex flex-col justify-end" title="${d.label}: ${d.pomodoros}">` +
      `<div class="w-full transition-all duration-300" style="height:${pct}%; background-color: var(--accent)"></div></div>`;
  }).join('');
  labelsContainer.innerHTML = daysData.map(d => `<span class="flex-1 min-w-0 truncate text-center" title="${d.label}">${d.label.length > 6 ? d.label.slice(0, 5) + '…' : d.label}</span>`).join('');
}

export function renderStatsByDay(daysData) {
  const container = el('stats-by-day');
  if (!container) return;
  if (!daysData || daysData.length === 0) {
    container.innerHTML = '<p class="text-gray-400">No data yet.</p>';
    return;
  }
  container.innerHTML = daysData.map(d =>
    `<div class="flex justify-between border-b border-gray-200 pb-1">` +
    `<span>${d.label}</span>` +
    `<span>${d.pomodoros} pomodoros · ${d.minutes} min</span></div>`
  ).join('');
}

export function getExportButton() {
  return el('btn-export-data');
}

export function getBackgroundElements() {
  return {
    inputCustom: el('set-background-custom'),
    btnClear: el('btn-clear-background'),
    customActions: el('background-custom-actions')
  };
}

export function loadSettingsForm(settings) {
  const inFocus = el('set-focus');
  const inShort = el('set-short');
  const inLong = el('set-long');
  const inInterval = el('set-interval');
  const chkAutoBreak = el('set-auto-break');
  const chkAutoFocus = el('set-auto-focus');
  const selSoundFocus = el('set-sound-focus');
  const chkSoundAlarm = el('set-sound-alarm');
  const customFileContainer = el('custom-file-container');
  const customFileStatus = el('custom-file-status');

  if (inFocus) inFocus.value = settings.focus;
  if (inShort) inShort.value = settings.short;
  if (inLong) inLong.value = settings.long;
  if (inInterval) inInterval.value = settings.interval;
  if (chkAutoBreak) chkAutoBreak.checked = settings.autoBreak;
  if (chkAutoFocus) chkAutoFocus.checked = settings.autoFocus;
  if (selSoundFocus) selSoundFocus.value = settings.soundFocus;
  if (chkSoundAlarm) chkSoundAlarm.checked = settings.soundAlarm;
  if (customFileContainer) customFileContainer.classList.toggle('hidden', settings.soundFocus !== 'custom');
  if (customFileStatus) customFileStatus.classList.add('hidden');
  const setTheme = el('set-theme');
  if (setTheme) setTheme.value = settings.theme || 'light';
  const setThemeColor = el('set-theme-color');
  if (setThemeColor) setThemeColor.value = settings.themeColor || 'red';
  const setBgPreset = el('set-background-preset');
  if (setBgPreset) setBgPreset.value = settings.backgroundPreset || 'none';
  const bgCustomActions = el('background-custom-actions');
  if (bgCustomActions) bgCustomActions.classList.toggle('hidden', !(settings.backgroundCustom && settings.backgroundCustom.trim()));
}

export function getSettingsFromForm() {
  const inFocus = el('set-focus');
  const inShort = el('set-short');
  const inLong = el('set-long');
  const inInterval = el('set-interval');
  const chkAutoBreak = el('set-auto-break');
  const chkAutoFocus = el('set-auto-focus');
  const selSoundFocus = el('set-sound-focus');
  const chkSoundAlarm = el('set-sound-alarm');
  if (!inFocus || !inShort || !inLong || !inInterval) return null;
  return {
    focus: parseInt(inFocus.value, 10) || 25,
    short: parseInt(inShort.value, 10) || 5,
    long: parseInt(inLong.value, 10) || 15,
    interval: parseInt(inInterval.value, 10) || 4,
    autoBreak: chkAutoBreak ? chkAutoBreak.checked : false,
    autoFocus: chkAutoFocus ? chkAutoFocus.checked : false,
    soundFocus: selSoundFocus ? selSoundFocus.value : 'brown',
    soundAlarm: chkSoundAlarm ? chkSoundAlarm.checked : true,
    theme: (() => { const t = el('set-theme'); return t ? t.value : 'light'; })(),
    themeColor: (() => { const c = el('set-theme-color'); return c ? c.value : 'red'; })(),
    backgroundPreset: (() => { const b = el('set-background-preset'); return b ? b.value : 'none'; })()
  };
}

export function showCustomFileError(show) {
  const customFileStatus = el('custom-file-status');
  if (customFileStatus) customFileStatus.classList.toggle('hidden', !show);
}

export function setSoundSelectChangeHandler(handler) {
  const sel = el('set-sound-focus');
  if (sel) sel.addEventListener('change', handler);
}

export function setCustomFileChangeHandler(handler) {
  const input = el('set-custom-file');
  if (input) input.addEventListener('change', handler);
}

export function showInterceptInput() {
  const area = el('intercept-input-area');
  const result = el('intercept-result');
  const btnCancel = el('btn-intercept-cancel');
  const btnReturn = el('btn-intercept-return');
  if (area) area.classList.remove('hidden');
  if (result) result.classList.add('hidden');
  if (btnCancel) btnCancel.classList.remove('hidden');
  if (btnReturn) btnReturn.classList.add('hidden');
}

export function showInterceptResult(thought, directive) {
  const area = el('intercept-input-area');
  const result = el('intercept-result');
  const resultThought = el('result-thought');
  const resultDirective = el('result-directive');
  const btnCancel = el('btn-intercept-cancel');
  const btnReturn = el('btn-intercept-return');
  if (area) area.classList.add('hidden');
  if (result) result.classList.remove('hidden');
  if (resultThought) resultThought.textContent = thought;
  if (resultDirective) resultDirective.textContent = directive;
  if (btnCancel) btnCancel.classList.add('hidden');
  if (btnReturn) btnReturn.classList.remove('hidden');
}

export function showRestoreBanner(show) {
  const banner = el('restore-session-banner');
  if (banner) banner.classList.toggle('hidden', !show);
}

let recentTasksSelectCallback = null;

export function showRecentTasksDropdown(tasks, onSelect) {
  const dropdown = el('recent-tasks-dropdown');
  if (!dropdown) return;
  recentTasksSelectCallback = onSelect;
  dropdown.innerHTML = '';
  dropdown.classList.remove('hidden');
  tasks.slice(0, 12).forEach(task => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'block w-full text-left px-4 py-2 font-bold tracking-tighter uppercase hover:bg-gray-100 border-b border-gray-100 last:border-0';
    btn.textContent = task;
    btn.addEventListener('click', () => {
      if (recentTasksSelectCallback) recentTasksSelectCallback(task);
      hideRecentTasksDropdown();
    });
    dropdown.appendChild(btn);
  });
  if (tasks.length === 0) dropdown.classList.add('hidden');
}

export function hideRecentTasksDropdown() {
  const dropdown = el('recent-tasks-dropdown');
  if (dropdown) dropdown.classList.add('hidden');
  recentTasksSelectCallback = null;
}

export function getIntentElements() {
  return {
    taskInput: el('task-input'),
    btnEngage: el('btn-engage'),
    btnRestoreSession: el('btn-restore-session'),
    btnDismissSession: el('btn-dismiss-session')
  };
}

export function getTimerElements() {
  return {
    btnTimerAction: el('btn-timer-action'),
    btnCancelTask: el('btn-cancel-task'),
    btnDistracted: el('btn-distracted')
  };
}

export function getInterceptElements() {
  return {
    distractionInput: el('distraction-input'),
    btnInterceptCancel: el('btn-intercept-cancel'),
    btnInterceptReturn: el('btn-intercept-return')
  };
}

export function getNavElements() {
  return {
    btnOpenSettings: el('btn-open-settings'),
    btnSaveSettings: el('btn-save-settings'),
    btnOpenStats: el('btn-open-stats'),
    btnCloseStats: el('btn-close-stats')
  };
}

export function setIntentViewBody() {
  const body = el('app-body');
  if (body) body.className = 'font-sans min-h-screen transition-colors duration-300 bg-white text-black';
}

export function setSettingsViewBody() {
  const body = el('app-body');
  if (body) body.className = 'font-sans min-h-screen transition-colors duration-300 bg-white text-black';
}

export function setStatsViewBody() {
  const body = el('app-body');
  if (body) body.className = 'font-sans min-h-screen transition-colors duration-300 bg-white text-black';
}

export function setInterceptedViewBody() {
  const body = el('app-body');
  if (body) body.className = 'font-sans min-h-screen transition-colors duration-300 bg-black text-white intercepted-theme';
}

export function buildTimerUIConfig(state, settings) {
  const isBreak = state.currentPhase === 'shortBreak' || state.currentPhase === 'longBreak';
  const isRunning = state.isRunning;
  const interval = (settings && settings.interval) || 4;
  return {
    isBreak,
    isLongBreak: state.currentPhase === 'longBreak',
    isRunning,
    task: state.task,
    pomodoroCount: state.pomodoroCount,
    interval,
    statusText: isRunning ? (isBreak ? 'Break' : 'Focusing') : 'Paused',
    timeDisplayOpacity: !isRunning,
    btnTimerActionText: isRunning ? '[ PAUSE ]' : (isBreak ? '[ START BREAK ]' : '[ START FOCUS ]'),
    currentTaskText: isBreak ? 'Take a break' : (state.task || 'Task'),
    btnDistractedDisplay: isBreak || !isRunning ? 'none' : 'block',
    btnCancelTaskDisplay: isRunning && !isBreak ? 'none' : 'block',
    headerBorder: isBreak ? 'gray' : 'black',
    footerBorder: isBreak ? 'gray' : 'black'
  };
}
