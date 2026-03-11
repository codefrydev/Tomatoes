/** Tomatoes – timer tick only (no DOM, no state) */
let timerId = null;

export function startTick(callback) {
  stopTick();
  timerId = setInterval(callback, 1000);
}

export function stopTick() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}
