// When to send: every 30 s under way, every 30 min in harbour. Reporting often
// around the clock would use up the database's free hours (docs/sensors-plan.md).
const UNDER_WAY_MS = 0.5 / 1.94384;           // 0.5 knots in m/s
const CAST_OFF_AFTER = 3 * 60 * 1000;         // GPS noise at the quay is shorter than this
const MOORED_AFTER = 5 * 60 * 1000;           // a tack or a lock is shorter than this
const EVERY_UNDER_WAY = 30 * 1000;
const EVERY_IN_HARBOUR = 30 * 60 * 1000;
const SLACK = 1000;                           // timers drift a little

function createRhythm() {
  let underWay = false;
  let changingSince = null; // when the speed first disagreed with `underWay`
  let last = null;

  /** Call on every tick. `due` is true when a reading should be taken now. */
  return function next(speed, now) {
    const moving = typeof speed === 'number' && speed > UNDER_WAY_MS;
    let changed = false;
    if (moving === underWay) changingSince = null;
    else {
      changingSince ??= now;
      if (now - changingSince >= (underWay ? MOORED_AFTER : CAST_OFF_AFTER) - SLACK) {
        underWay = moving;
        changingSince = null;
        changed = true;
      }
    }
    const every = underWay ? EVERY_UNDER_WAY : EVERY_IN_HARBOUR;
    const due = changed || last === null || now - last >= every - SLACK;
    if (due) last = now;
    return { underWay, due };
  };
}

module.exports = { createRhythm };
