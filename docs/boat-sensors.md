# Båten og sensorene – bakgrunn for Poor Sophie-dashbordet

Les denne filen når du jobber med sensordashbordet, Signal K, Victron eller dataflyten fra båten.

## Maskinvare (alt på NMEA 2000-backbone)
- Victron Cerbo GX med Venus OS Large – batteri, sol, landstrøm, tanker. Også tilgjengelig via VRM API.
- Raymarine vindsensor – TWS, TWA, TWD, AWS, AWA
- Raymarine tridata – dybde, sjøtemperatur, fart gjennom vann
- GPS – posisjon, SOG, COG
- Kompass – kurs (heading)
- Raymarine Axiom+ (Android) og Orca Core
- Autopilot: Raymarine Evolution – EV-1 Sensor Core (E70096) + p70 betjeningspanel, på SeaTalkng. Drivenhet ikke bekreftet (sannsynligvis reimdrevet rattpilot).

## Avtalt arkitektur
Signal K-server på Cerbo GX (Venus OS Large) → Tailscale (sikker fjerntilgang) → Poor Sophie (React/Vite/Tailwind, Express, Neon Postgres, hostet på Vercel).

To veier for data:
1. **Push fra båten:** avlesninger sendes til Poor Sophie ca. hvert 30. sekund og lagres i en `sensor_readings`-tabell. Gir historikk og "siste kjente verdi" når båten er offline.
2. **Live-strøm:** WebSocket direkte mot Signal K når enheten som viser dashbordet er på Tailscale.

Endringer i eksisterende app skal være minimale: ny tabell `sensor_readings`, ny backend-rute `/sensors`, ny side `Sensors.jsx`.

## Signal K – det viktigste å vite
- REST: `http://<cerbo-tailscale-navn>:3000/signalk/v1/api/vessels/self`
- WebSocket: `ws://<cerbo-tailscale-navn>:3000/signalk/v1/stream?subscribe=none` (abonner deretter på stiene under)
- **Alle verdier er SI-enheter og må konverteres før visning:**
  - fart: m/s → knop (× 1,94384)
  - vinkler og kurs: radianer → grader
  - temperatur: Kelvin → °C (− 273,15)
  - prosent/nivå: 0–1 → 0–100 %
  - dybde: meter (ok som den er)

### Aktuelle stier (de nøyaktige navnene sjekkes mot vår egen server)
- Navigasjon: `navigation.position`, `navigation.speedOverGround`, `navigation.courseOverGroundTrue`, `navigation.headingMagnetic`, `navigation.speedThroughWater`
- Dybde/vann: `environment.depth.belowTransducer`, `environment.water.temperature`
- Inne (RuuviTag): `environment.venus.<id>.temperature`, `.humidity`, `.name` (eller `environment.inside.*` hvis giveren er flyttet dit)
- Vind: `environment.wind.speedApparent`, `environment.wind.angleApparent`, `environment.wind.speedTrue`, `environment.wind.angleTrueWater`, `environment.wind.directionTrue`
- Strøm: `electrical.batteries.<id>.voltage`, `.current`, `.capacity.stateOfCharge`, `electrical.solar.<id>.*`, `tanks.<type>.<id>.currentLevel`

## Sikkerhet
- Signal K skal **aldri** være åpen mot internett. Bare via Tailscale.
- Push-ruten på Poor Sophie skal kreve en hemmelig nøkkel (lagret som miljøvariabel i Vercel, aldri i koden).
