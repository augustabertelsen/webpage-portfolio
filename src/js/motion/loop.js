// --------------------------------------------------------------
// LOOP: one shared animation clock for every motion effect.
// Each frame (~60/sec) it calls every registered function with
// the current state. Effects subscribe instead of making their own loops.
// --------------------------------------------------------------

const subscribers = new Set();
let running = false;

// Shared state every effect can read.
export const state = {
  scrollY: 0,
  scrollProgress: 0, // 0 -> 1 down the page
  viewportH: window.innerHeight,
  pointerX: 0,       // -1 -> 1 (smoothed)
  pointerY: 0,
  time: 0,           // ms since start
};

export function onFrame(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn); // call the returned function to unsubscribe
}

function tick(now) {
  state.time = now;
  subscribers.forEach((fn) => fn(state));
  if (running) requestAnimationFrame(tick);
}

export function startLoop() {
  if (running) return;
  running = true;
  requestAnimationFrame(tick);
}

export function stopLoop() {
  running = false;
}
