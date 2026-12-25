#!/usr/bin/env node
// Pretends to be the boat: sends made-up readings to the backend on this
// machine, so the sensor page can be tried without Signal K. Localhost only.
//
//   SENSOR_INGEST_SECRET=… node scripts/simulate-boat.mjs [--harbour] [--once]
//
// The backend needs the same SENSOR_INGEST_SECRET, and SENSOR_BOAT_ID set to a
// boat in the local database.
const port = Number(process.env.PORT) || 3001;
const url = `http://localhost:${port}/api/sensors/ingest`; // never configurable: test data must not reach production
const secret = process.env.SENSOR_INGEST_SECRET;
const harbour = process.argv.includes('--harbour');
if (!secret) { console.error('Set SENSOR_INGEST_SECRET to the same value as the backend.'); process.exit(1); }

const rad = deg => (deg * Math.PI) / 180;
const wobble = (base, spread) => base + (Math.random() - 0.5) * 2 * spread;
let lat = 58.9247, lon = 5.5803; // off Tananger

function reading() {
  if (!harbour) { lat += 0.0005; lon -= 0.0003; }
  return {
    takenAt: new Date().toISOString(),
    values: {
      'navigation.position': { latitude: lat, longitude: lon },
      'navigation.underWay': !harbour,
      'navigation.speedOverGround': harbour ? 0 : wobble(2.9, 0.2),
      'navigation.speedThroughWater': harbour ? 0 : wobble(2.8, 0.2),
      'navigation.courseOverGroundTrue': rad(wobble(343, 3)),
      'navigation.headingMagnetic': rad(wobble(340, 3)),
      'environment.depth.belowTransducer': harbour ? 3.4 : wobble(42, 6),
      'environment.water.temperature': 280.9,
      'environment.wind.speedTrue': wobble(6.2, 0.8),
      'environment.wind.angleTrueWater': rad(wobble(-62, 5)),
      'environment.wind.directionTrue': rad(wobble(281, 5)),
      'environment.wind.speedApparent': wobble(7.9, 0.8),
      'environment.wind.angleApparent': rad(wobble(-44, 5)),
      'electrical.batteries.house.voltage': harbour ? 13.52 : wobble(12.7, 0.05),
      'electrical.batteries.house.current': harbour ? 4.2 : wobble(-6.4, 1),
      'electrical.batteries.house.capacity.stateOfCharge': harbour ? 0.97 : 0.82,
      'electrical.solar.main.panelPower': wobble(38, 10),
      'electrical.shorePower': harbour,
      'environment.venus.24.name': 'Salong',
      'environment.venus.24.temperature': wobble(283.4, 0.2),
      'environment.venus.24.humidity': wobble(0.71, 0.02),
      'environment.venus.25.name': 'Forpigg',
      'environment.venus.25.temperature': wobble(281.9, 0.2),
      'environment.venus.25.humidity': wobble(0.78, 0.02),
      'tanks.fuel.0.currentLevel': 0.64,
      'tanks.freshWater.0.currentLevel': 0.41,
    },
  };
}

async function send() {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
      body: JSON.stringify({ readings: [reading()] }),
    });
    console.log(new Date().toLocaleTimeString(), res.status, await res.text());
    if (!res.ok) process.exitCode = 1;
  } catch (err) {
    console.error('No answer from', url, '-', err.message);
    process.exitCode = 1;
  }
}

await send();
if (!process.argv.includes('--once')) setInterval(send, 30_000);
