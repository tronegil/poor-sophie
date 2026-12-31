# Plan for the sensor dashboard

Written 18 December 2026, last updated 31 December 2026. Background and Signal K paths:
[boat-sensors.md](boat-sensors.md). Setup on board (in Norwegian): [signalk-oppsett.md](signalk-oppsett.md).

> **Changed 25 December 2026:** the measurements come from Victron's VRM portal (`services/vrm.js`), not
> from a plugin on board. The Cerbo already reports there, so nothing has to be installed on the boat.
> The plugin and `POST /api/sensors/ingest` still exist, and the newest reading is shown. VRM has no wind,
> depth or speed until the instruments are connected to the Cerbo, and we don't read tanks or shore power from it.

> **Added 31 December 2026:** `/skjerm` shows the screens from the chart table on a phone. The Raspberry Pi
> on board composes them and pushes them to `POST /api/screen/ingest`. It is separate from the phases below.

## The goal

Open Poor Sophie from home and see at once: **is the boat all right?** Battery, shore power, position and
when it was last heard from. On board, the same page should show wind, depth and speed.

## How it fits together

```
Cerbo GX ──── VRM portal ◄── read by Poor Sophie ──────► /monitor, /boats/:id/sensors
Raspberry Pi ─ pushes its screens ─► Poor Sophie ─► database ─► /skjerm
Sensors → Signal K on the Cerbo ─┬─ small plugin pushes readings (not installed) → Poor Sophie → database
                                 └─ directly over Tailscale → the dashboard (live, phase 4)
```

The boat always calls out. Nothing on the internet can call in to the boat.

## Two choices that differ from the first notes

### 1. The boat sends rarely in harbour and often under way

| Situation | A reading is sent |
|---|---|
| Under way (above 0.5 knots for a few minutes) | every 30 seconds |
| In harbour | every 30 minutes |

**Why:** the Neon database goes to sleep after 5 minutes without use, and only the time it is awake counts.
Every 30 seconds around the clock would keep it awake all the time.

| Approach | Database use per month | Neon Free (100 CU-hours) |
|---|---|---|
| Every 30 seconds all the time | about 183 CU-hours | Used up after about 17 days |
| This plan, with 100 hours under way | about 55 CU-hours | Enough, with room for the rest of the app |

If the quota runs out, **all** of Poor Sophie stops until the next month, not just the dashboard. We are on
Neon Free (checked 31 December 2026). On Neon Launch, sending constantly would cost around 19 dollars a month.
The numbers assume the smallest database size (0.25 CU).

The screens from the Raspberry Pi follow the same idea: every minute under way, every 30 minutes in harbour.
They were not part of the table above, so watch the quota on longer trips.

### 2. A Signal K plugin sends the data, not Node-RED

Victron advises against running Signal K and Node-RED at the same time on a GX device, because it can become
unstable. A small plugin in Signal K does the same job without another program. It only reads, and can't
control anything on the boat.

## The dashboard

The readings are at `/monitor`, reached from "Om bord" on the front page. The older page at
`/boats/:id/sensors` still works but nothing links to it. Only the owner sees them, also
when the boat is public, because the position shows where the boat is and whether anyone is on board.

Order on the page, most important first:

1. **Status:** "Last heard from 12 min ago", clearly marked when the data is old.
2. **Power:** battery percentage, voltage, charging or consumption, solar and shore power.
3. **Indoor climate:** temperature and humidity on board (added 25 December 2026).
4. **Position:** a small map and coordinates.
5. **Wind:** true and apparent, strength and angle.
6. **Sea and speed:** depth, sea temperature, speed over ground and through water, course.
7. **Tanks:** level in percent.

Rules:
- A missing sensor is shown as "–", never as 0. Zero metres of depth and "no data" are not the same thing.
- Depth is measured from the transducer, not from the keel or the surface. The page must say so.
- Norwegian and English text, light and dark theme, readable on a phone in the cockpit.
- The band colours are not used here. They are only for the seasickness index.

The dashboard is for information. It does not replace the instruments on board.

## The phases

Each phase is useful on its own and can be shipped separately.

### Phase 1: dashboard with test data (done 18 December 2026)
- The table `sensor_readings`: boat, time of the reading, time received, and the values as JSON in SI units,
  the way Signal K delivers them. One reading per boat and time, so something sent twice is stored once.
- `POST /api/sensors/ingest`: takes one or more readings. Requires a secret key, like `routes/watches.js`.
  Unknown fields and impossible values are rejected.
- `GET /api/boats/:boatId/sensors/latest`: the latest reading, owner only.
- The page `Sensors.jsx`, with all unit conversion in one file with its own tests.
- A small script that pretends to be the boat. Used locally only, never against the real database.

**Done when:** the test boat sends data locally, the page shows the right units, a wrong key is rejected, and
another user can't see the data.

Added 25 December 2026: `/monitor` shows the same for your boat, and temperature and humidity from RuuviTag
are accepted. The Signal K paths for RuuviTag come from the Venus plugin and have not been checked on the boat.
`/monitor` has four groups: power, environment, weather and sailing data. They can be stacked or side by side.
Each group is split into measured (from the boat) and forecast (Yr, and BarentsWatch for waves and current when
its keys are set).

### Phase 2: connect the boat (needs part 1 of signalk-oppsett.md)
**Status:** battery, solar, temperature and humidity come through VRM instead. What this phase would still add
is wind, depth, speed, course, sea temperature, tanks and shore power. The plugin is built and has been tried against a real Signal K server on the Mac. It is
not installed on the Cerbo. How to: [boat/signalk-poor-sophie](../boat/signalk-poor-sophie/README.md).

- The plugin collects the values, picks its pace from the speed, and sends to Poor Sophie.
- If the boat loses its network, the plugin stores the readings and sends them when it is back. The queue has an
  upper limit.
- Tested first against Signal K on the Mac, then on the Cerbo.
- The actual Signal K paths and battery names are read off on the boat and entered in `boat-sensors.md`.

**Done when:** real numbers are on the dashboard and match the instruments on board.

### Phase 3: history
- Graphs for battery, wind and depth: last day, week and month.
- Long periods are fetched as averages, so the page is fast and the database is used little.
- VRM readings are not stored today, so history needs either the plugin or stored VRM readings.

### Phase 4: live on board (needs part 2 of signalk-oppsett.md)
- A direct connection to Signal K when the phone is on Tailscale. Otherwise the last stored value is shown.
- A separate read token for the dashboard, never the admin password.
- Must be tested early: Chrome may ask for permission before a web page can reach devices on a private network.
  We don't know yet whether that applies to Tailscale addresses.

### Phase 5: alerts
- Push to the phone on low battery, when shore power drops out, or when the boat has been silent for too long.
  The app already has push alerts for calm passages, so we reuse them.

### Not in this plan
- Controlling the autopilot or Victron. The dashboard only reads. The autopilot gets its own plan, tested on
  board with the p70 within reach.

## Security
- Signal K is never opened to the internet. No Tailscale Funnel.
- Signal K must be version 2.19.0 or newer. Older versions have a bug that can leak login keys.
- `SENSOR_INGEST_SECRET` is in Vercel and in the plugin's settings on the Cerbo, never in code.
- `SCREEN_INGEST_SECRET` is in Vercel and on the Raspberry Pi. It is a separate key, so either can be replaced alone.
- `SENSOR_BOAT_ID` is also in Vercel, so the keys can only write to our own boat.

## Before we can go on

| What | Who | Needed for |
|---|---|---|
| Part 1 of `signalk-oppsett.md`, on board | Tron, about 20 min | Phase 2 |
| Put the key in Vercel and on the Cerbo | Tron, with guidance | Phase 2 |
| Part 2 of `signalk-oppsett.md` (HTTPS) | Together | Phase 4 |

## Sources
- [Neon: plans and pricing](https://neon.com/docs/introduction/plans)
- [Victron: Venus OS Large](https://www.victronenergy.com/live/venus-os:large)
- [The Signal K bug fixed in 2.19.0](https://osv.dev/vulnerability/GHSA-fq56-hvg6-wvm5)
- [Chrome: access to local networks](https://developer.chrome.com/blog/local-network-access)
