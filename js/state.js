/** Tomatoes – single source of truth for app state */
let state = {
  currentPhase: 'intent',
  timeLeft: 25 * 60,
  task: '',
  isRunning: false,
  pomodoroCount: 0,
  distraction: '',
  sessionStartedAt: null
};

const subscribers = [];

export function getState() {
  return { ...state };
}

export function setState(partial) {
  Object.assign(state, partial);
  subscribers.forEach(f => f(state));
}

export function subscribe(f) {
  subscribers.push(f);
  return () => {
    const i = subscribers.indexOf(f);
    if (i !== -1) subscribers.splice(i, 1);
  };
}
