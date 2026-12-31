# The boat and its sensors: background for the sensor dashboard

Read this when working on the sensor dashboard, Signal K, Victron or the data flow from the boat.

## Hardware (everything on the NMEA 2000 backbone)
- Victron Cerbo GX with Venus OS Large: battery, solar, shore power, tanks. Also available through the VRM API.
- Raymarine wind sensor: TWS, TWA, TWD, AWS, AWA
- Raymarine tridata: depth, sea temperature, speed through water
- GPS: position, SOG, COG
- Compass: heading
- Raymarine Axiom+ (Android) and Orca Core
- Autopilot: Raymarine Evolution, EV-1 Sensor Core (E70096) + p70 control head, on SeaTalkng. Drive unit not confirmed (probably a belt-driven wheel pilot).
- Raspberry Pi at the chart table: composes the screens shown there. Its software belongs to Båt prosjekt, not this repository.

## How data reaches Poor Sophie

| Way | Sender | In the app |
|---|---|---|
| VRM portal (in use since 25 December 2026) | The Cerbo already reports to Victron; the backend reads it (`services/vrm.js`) | `/monitor` and `/boats/:id/sensors` |
| Screens | The Raspberry Pi pushes to `POST /api/screen/ingest` | `/skjerm` |
| Signal K plugin (built, not installed on the Cerbo) | `boat/signalk-poor-sophie` pushes to `POST /api/sensors/ingest` | The same pages as VRM; the newest reading wins |
| Live stream (planned, phase 4) | WebSocket straight to Signal K over Tailscale | Not built |

VRM has no wind, depth or speed until the instruments are connected to the Cerbo, and we don't read tanks or
shore power from it. Keep changes to the rest of the app small when working on this.
Plan and status: [sensors-plan.md](sensors-plan.md).

## Signal K: what matters most
- REST: `http://<cerbo-tailscale-name>:3000/signalk/v1/api/vessels/self`
- WebSocket: `ws://<cerbo-tailscale-name>:3000/signalk/v1/stream?subscribe=none` (then subscribe to the paths below)
- **Every value is in SI units and must be converted before it is shown:**
  - speed: m/s → knots (× 1.94384)
  - angles and headings: radians → degrees
  - temperature: Kelvin → °C (− 273.15)
  - percentage/level: 0–1 → 0–100 %
  - depth: metres (fine as it is)

### Paths in use (check the exact names against our own server)
- Navigation: `navigation.position`, `navigation.speedOverGround`, `navigation.courseOverGroundTrue`, `navigation.headingMagnetic`, `navigation.speedThroughWater`
- Depth/water: `environment.depth.belowTransducer`, `environment.water.temperature`
- Inside (RuuviTag): `environment.venus.<id>.temperature`, `.humidity`, `.name` (or `environment.inside.*` if the sensor has been moved there)
- Wind: `environment.wind.speedApparent`, `environment.wind.angleApparent`, `environment.wind.speedTrue`, `environment.wind.angleTrueWater`, `environment.wind.directionTrue`
- Power: `electrical.batteries.<id>.voltage`, `.current`, `.capacity.stateOfCharge`, `electrical.solar.<id>.*`, `tanks.<type>.<id>.currentLevel`

## Security
- Signal K must **never** be open to the internet. Only through Tailscale.
- The push routes on Poor Sophie require a secret key (an environment variable in Vercel, never in the code).
