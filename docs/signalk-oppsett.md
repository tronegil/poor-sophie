# Signal K på Cerbo GX – med HTTPS via Tailscale

Mål: Signal K kjører på Cerbo GX, kan nås trygt hjemmefra via Tailscale med en gyldig HTTPS-adresse
(`https://<cerbo-navn>.<tailnet>.ts.net`), og er aldri åpen mot internett.
Det samme oppsettet brukes senere av Poor Sophie-dashbordet og Garmin-klokka.

---

## Del 1 – gjøres om bord (ca. 20 min, krever at du står ved Cerbo/Remote Console)

1. **Oppdater og bekreft Venus OS Large**
   Settings → General → Firmware → Online updates. Image type skal være *Large*. Installer siste stabile versjon.

2. **Slå på Signal K**
   Settings → Venus OS Large → Signal K → på. (Krever «Installer»-tilgangsnivå.)
   Sjekk fra en telefon på båtens nett: `http://<cerbo-ip>:3000` skal vise Signal K-adminsiden.

3. **Lag admin-bruker i Signal K med en gang**
   På adminsiden: opprett brukernavn og passord. Skriv passordet i passordbehandleren din – ikke i chat eller i kode.

4. **Sjekk at NMEA 2000-data kommer inn**
   Signal K → Data Browser. Du skal se bl.a. `navigation.position`, `environment.wind.*`,
   `environment.depth.*` og `steering.autopilot.*`. Ser du lite data: sjekk at Cerbo sin VE.Can-port
   er koblet til NMEA 2000-backbonen og står som NMEA 2000-input i Signal K → Data Connections.

5. **Tailscale på Cerbo**
   Nyere Venus OS har Tailscale innebygd – se etter en Tailscale-meny under Settings. Slå det på
   og logg inn med Tailscale-kontoen din (samme konto som Macen og telefonen).
   Finnes ikke menyen: bruk pakken TailscaleGX via SetupHelper (krever fysisk tilgang).

6. **Slå på SSH-tilgang (root)**
   Settings → General → sett tilgangsnivå og root-passord etter Victrons «Root Access»-guide.
   Dette trengs i del 2 for å sette opp HTTPS. Sjekk fra Macen: `ssh root@<cerbo-navn>` via Tailscale.

7. **Slå på HTTPS i Tailscale**
   På login.tailscale.com → DNS: slå på *MagicDNS* og *HTTPS Certificates*.

Når alt dette er gjort, kan resten gjøres hjemmefra.

---

## Del 2 – ledetekst til Claude Code (lim inn i en ny økt i Poor Sophie-mappen)

```
Vi skal gjøre Signal K på båtens Cerbo GX tilgjengelig med gyldig HTTPS via Tailscale.
Les docs/boat-sensors.md først.

Ståsted:
- Signal K kjører på Cerbo GX (Venus OS Large), port 3000, med admin-bruker.
- Cerbo er med i tailnettet mitt, og jeg kan SSH-e dit som root via Tailscale.
- MagicDNS og HTTPS-sertifikater er slått på i Tailscale.

Oppgaver, én om gangen – vis meg kommandoen og forklar den enkelt før du kjører noe på Cerbo:
1. Finn Cerbo sitt Tailscale-navn (*.ts.net) og sjekk at jeg når http://<navn>:3000 fra Macen.
2. Finn ut om Tailscale-klienten på Cerbo støtter `tailscale serve`, og om oppsettet overlever omstart
   og Venus OS-oppdateringer. Hvis ikke: foreslå den enkleste varige løsningen.
3. Sett opp `tailscale serve` slik at https://<navn>.<tailnet>.ts.net går til Signal K på localhost:3000.
4. Test fra Macen:
   - REST: GET https://<navn>.<tailnet>.ts.net/signalk/v1/api/vessels/self
   - WebSocket: wss://<navn>.<tailnet>.ts.net/signalk/v1/stream?subscribe=none
   Bekreft at sertifikatet er gyldig (ingen advarsler).
5. Sjekk at Signal K krever innlogging for å endre noe, og forklar meg hvordan Poor Sophie og en
   Garmin-app senere kan få et eget tilgangstoken (ikke mitt admin-passord).
6. Oppdater docs/boat-sensors.md med riktig adresse (uten hemmeligheter) og hva som er satt opp.

Absolutte regler:
- Bruk ALDRI Tailscale Funnel eller noe annet som gjør Signal K tilgjengelig fra internett.
- Ikke endre Victron-innstillinger (lading, inverter, DVCC osv.) – bare Signal K og Tailscale.
- Ikke installer autopilot-plugins ennå. Det tar vi senere, om bord, med p70 innen rekkevidde.
- Ingen passord eller tokens i kode, filer eller git. Spør meg når noe trengs.
- Spør før omstart av Cerbo eller Signal K.
- Forklar alt i enkle ord – jeg er ikke profesjonell utvikler.
```

---

## Når dette fungerer
- Live-dashbordet i Poor Sophie kan bruke `wss://…ts.net` uten nettleserblokkering.
- Garmin-appen får en HTTPS-adresse den kan snakke med.
- Neste steg: autopilot-pluginen (`signalk-autopilot`) for Evolution EV-1/p70 – testes om bord, med p70 som backup.
