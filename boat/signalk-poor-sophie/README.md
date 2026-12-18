# Signal K-plugin for Poor Sophie

Leser målinger fra Signal K på Cerbo GX og sender dem til sensordashbordet. Den bare leser, og kan
ikke styre noe på båten.

- **Underveis:** hvert 30. sekund, når farten har vært over 0,5 knop i tre minutter.
- **I havn:** hvert 30. minutt.
- **Uten nett:** målingene legges i kø, opptil et døgn underveis, og sendes når nettet er tilbake.
  Er køen full, forsvinner de eldste først.
- **Sensor som er av:** verdier eldre enn to minutter sendes ikke, så dashbordet viser «–».

## Før du begynner

1. Del 1 av `docs/signalk-oppsett.md` er gjort, og Signal K er versjon 2.19.0 eller nyere.
2. Lag en nøkkel på Macen med `openssl rand -hex 32`. Legg den i passordbehandleren, ikke i chat eller kode.
3. Legg inn i Vercel (Settings → Environment Variables → Production), og deploy på nytt:
   - `SENSOR_INGEST_SECRET`: nøkkelen
   - `SENSOR_BOAT_ID`: id-en i adressen til båtsiden, `/boats/<id>`

## Installere på Cerbo

Ikke prøvd på Cerbo ennå. Sjekk mappen i steg 2 om bord før du kjører det.

1. På Macen, fra prosjektmappen:
   ```
   npm pack ./boat/signalk-poor-sophie
   scp signalk-poor-sophie-1.0.0.tgz root@<cerbo-navn>:/data/
   ```
2. På Cerbo, i mappen der Signal K har innstillingene sine (vanligvis `/data/conf/signalk`):
   ```
   npm install /data/signalk-poor-sophie-1.0.0.tgz
   ```
3. Start Signal K på nytt fra adminsiden: Server → Restart.
4. Gå til Server → Plugin Config → Poor Sophie. Lim inn nøkkelen, slå på og lagre.

Etter et halvt minutt skal det stå «Sist sendt …» under pluginen, og tallene skal være på dashbordet.

## Hvis det ikke virker

| Meldingen i Signal K | Betyr |
|---|---|
| Feil nøkkel (401) | Nøkkelen er ikke den samme i Vercel og i pluginen |
| Mottaket er ikke slått på (503) | En av verdiene mangler i Vercel, eller du må deploye på nytt |
| Ingen kontakt | Båten har ikke nett. Målingene venter i køen |
| Ingen ferske målinger i Signal K | Signal K får ikke data fra NMEA 2000 eller Victron |

Landstrøm vises bare hvis båten har en Victron-inverter/lader som forteller hvor strømmen kommer fra.

Testene ligger i `backend/test/boatPlugin.test.js` og kjøres med `npm test --prefix backend`.
