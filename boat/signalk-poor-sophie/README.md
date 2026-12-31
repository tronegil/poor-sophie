# Signal K plugin for Poor Sophie

Reads measurements from Signal K on the Cerbo GX and sends them to the sensor dashboard. It only reads, and
can't control anything on the boat.

- **Under way:** every 30 seconds, once the speed has been above 0.5 knots for three minutes.
- **In harbour:** every 30 minutes.
- **Without a network:** the readings are queued, up to a day's worth under way, and sent when the network is
  back. When the queue is full, the oldest are dropped first.
- **A sensor that is off:** values older than two minutes are not sent, so the dashboard shows "–".

Battery, solar, temperature and humidity already reach the dashboard through Victron's VRM portal. The plugin
is needed for the rest: wind, depth, speed, course, sea temperature, tanks and shore power. See `docs/sensors-plan.md`.

## Before you start

1. Part 1 of `docs/signalk-oppsett.md` is done, and Signal K is version 2.19.0 or newer.
2. Make a key on the Mac with `openssl rand -hex 32`. Put it in the password manager, not in chat or code.
3. Add these in Vercel (Settings → Environment Variables → Production), and deploy again:
   - `SENSOR_INGEST_SECRET`: the key
   - `SENSOR_BOAT_ID`: the id in the address of the boat page, `/boats/<id>`

## Installing on the Cerbo

Not tried on the Cerbo yet. Check the folder in step 2 on board before you run it.

1. On the Mac, from the project folder:
   ```
   npm pack ./boat/signalk-poor-sophie
   scp signalk-poor-sophie-1.0.0.tgz root@<cerbo-name>:/data/
   ```
2. On the Cerbo, in the folder where Signal K keeps its settings (usually `/data/conf/signalk`):
   ```
   npm install /data/signalk-poor-sophie-1.0.0.tgz
   ```
3. Restart Signal K from the admin page: Server → Restart.
4. Go to Server → Plugin Config → Poor Sophie. Paste the key, enable and save.

After half a minute it should say «Sist sendt …» (last sent) under the plugin, and the numbers should be on the
dashboard.

## If it doesn't work

The plugin's messages are in Norwegian.

| Message in Signal K | Means |
|---|---|
| «feil nøkkel (401)» | The key is not the same in Vercel and in the plugin |
| «mottaket er ikke slått på (503)» | One of the values is missing in Vercel, or you need to deploy again |
| «ingen kontakt» | The boat has no network. The readings wait in the queue |
| «Ingen ferske målinger …» | Signal K gets no data from NMEA 2000 or Victron |

Shore power is only shown if the boat has a Victron inverter/charger that reports where the power comes from.

The tests are in `backend/test/boatPlugin.test.js` and run with `npm test --prefix backend`.
