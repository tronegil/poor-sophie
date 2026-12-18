const fs = require('node:fs');

const MAX_READINGS = 2880;             // a full day under way
const SAVE_EVERY = 5 * 60 * 1000;      // spare the memory card while offline

// Readings waiting to be sent. Kept in a file as well, so they survive a
// restart while the boat is out of coverage.
class Queue {
  constructor(file, log = () => {}) {
    this.file = file;
    this.log = log;
    this.items = [];
    this.savedAt = -Infinity;
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(saved)) this.items = saved.filter(r => r && typeof r.takenAt === 'string' && r.values).slice(-MAX_READINGS);
    } catch (err) {
      if (err.code !== 'ENOENT') log(`Could not read the saved queue, starting empty: ${err.message}`);
    }
    this.onDisk = this.items.length > 0;
  }

  get length() { return this.items.length; }

  add(reading) {
    this.items.push(reading);
    if (this.items.length > MAX_READINGS) this.items.shift(); // the oldest matters least
  }

  /** The newest readings first: the dashboard should show now before then. */
  newest(n) { return this.items.slice(-n); }

  remove(batch) {
    const gone = new Set(batch);
    this.items = this.items.filter(r => !gone.has(r));
  }

  /** Writes the queue if there is something to keep or clear. Never throws. */
  save(now, force = false) {
    if (!this.items.length && !this.onDisk) return;
    if (this.items.length && !force && now - this.savedAt < SAVE_EVERY) return;
    try {
      if (this.items.length) {
        fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.items));
        fs.renameSync(`${this.file}.tmp`, this.file); // never a half-written queue
        this.savedAt = now;
      } else fs.rmSync(this.file, { force: true });
      this.onDisk = this.items.length > 0;
    } catch (err) {
      this.log(`Could not save the queue: ${err.message}`);
    }
  }
}

module.exports = { Queue, MAX_READINGS };
