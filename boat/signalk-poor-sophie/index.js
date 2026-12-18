const path = require('node:path');
const { collect } = require('./lib/collect');
const { createRhythm } = require('./lib/rhythm');
const { Queue } = require('./lib/queue');
const { endpoint, send } = require('./lib/send');

const TICK_MS = 30 * 1000;
const FIRST_TICK_MS = 15 * 1000;          // let the sensors report after a restart
const BATCH = 100;
const MAX_WAIT_MS = 10 * 60 * 1000;       // longest pause between attempts

// Sends readings to Poor Sophie. It only reads from Signal K: nothing here can
// steer, switch or change anything on the boat.
module.exports = function poorSophie(app, { fetch } = {}) {
  let running = null;

  function start(options = {}) {
    const url = endpoint(options.url);
    const key = String(options.key || '').trim();
    if (!url) return app.setPluginError('Adressen må begynne med https://');
    if (!/^[\x21-\x7e]+$/.test(key)) return app.setPluginError('Nøkkelen mangler eller har ugyldige tegn');

    const queue = new Queue(path.join(app.getDataDirPath(), 'queue.json'), msg => app.error(msg));
    const next = createRhythm();
    const abort = new AbortController();
    let sending = false, failures = 0, waitUntil = 0;

    async function flush(now) {
      if (sending || now < waitUntil) return;
      sending = true;
      try {
        while (queue.length && !abort.signal.aborted) {
          const batch = queue.newest(BATCH);
          const { outcome, why, answer } = await send({ url, key, batch, signal: abort.signal, fetch });
          if (abort.signal.aborted && outcome !== 'stored') break;
          if (outcome === 'later') {
            failures += 1;
            waitUntil = now + Math.min(TICK_MS * 2 ** (failures - 1), MAX_WAIT_MS) - 1000;
            app.setPluginError(`Får ikke sendt: ${why}. ${queue.length} målinger venter.`);
            break;
          }
          queue.remove(batch);
          failures = 0;
          waitUntil = 0;
          if (outcome === 'refused') {
            app.error(`${batch.length} readings were refused and dropped: ${why}`);
            app.setPluginError(`${batch.length} målinger ble avvist: ${why}`);
          } else {
            if (answer.dropped?.length) app.debug('Values the server did not want: %s', answer.dropped.join(', '));
            app.setPluginStatus(`Sist sendt ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC`);
          }
        }
      } finally {
        sending = false;
        queue.save(now, abort.signal.aborted);
      }
    }

    function tick(now = Date.now()) {
      const values = collect(p => app.getSelfPath(p), now);
      const { underWay, due } = next(values['navigation.speedOverGround'], now);
      if (due) {
        if (Object.keys(values).length) queue.add({ takenAt: new Date(now).toISOString(), values: { ...values, 'navigation.underWay': underWay } });
        else app.setPluginError('Ingen ferske målinger i Signal K');
      }
      return flush(now).catch(err => app.error(`Sending failed: ${err.name}`));
    }

    app.setPluginStatus('Startet, venter på målinger');
    const timers = [setTimeout(tick, FIRST_TICK_MS), setInterval(tick, TICK_MS)];
    running = { tick, queue, abort, timers };
  }

  function stop() {
    if (!running) return;
    const { timers, abort, queue } = running;
    timers.forEach(clearTimeout); // also clears intervals
    abort.abort();
    queue.save(Date.now(), true);
    running = null;
  }

  return {
    id: 'signalk-poor-sophie',
    name: 'Poor Sophie',
    description: 'Sender målinger til sensordashbordet i Poor Sophie. Leser bare, styrer ingenting.',
    start,
    stop,
    tick: now => running?.tick(now), // for the tests
    schema: {
      type: 'object',
      required: ['url', 'key'],
      properties: {
        url: { type: 'string', title: 'Adressen til Poor Sophie', default: 'https://gunnar-three.vercel.app' },
        key: { type: 'string', title: 'Hemmelig nøkkel', description: 'Samme verdi som SENSOR_INGEST_SECRET i Vercel' },
      },
    },
    uiSchema: { key: { 'ui:widget': 'password' } },
  };
};
