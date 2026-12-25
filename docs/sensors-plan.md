# Plan for sensordashbordet

Skrevet 18. desember 2026. Bakgrunn og Signal K-stier: [boat-sensors.md](boat-sensors.md).
Oppsett om bord: [signalk-oppsett.md](signalk-oppsett.md).

> **Endret 25. desember 2026:** målingene hentes fra Victrons VRM-portal (`services/vrm.js`), ikke fra
> en plugin om bord. Cerbo sender allerede dit, så ingenting må installeres i båten. Pluginen og
> `POST /api/sensors/ingest` finnes fortsatt, og den nyeste avlesningen vises. VRM har ikke vind,
> dybde og fart før instrumentene er koblet til Cerbo.

## Målet

Åpne Poor Sophie hjemmefra og se med en gang: **Har båten det bra?** Batteri, landstrøm,
posisjon og når den sist ga lyd fra seg. Om bord skal samme side vise vind, dybde og fart.

## Slik henger det sammen

```
Sensorer → Signal K på Cerbo GX ─┬─ liten plugin sender avlesninger → Poor Sophie → database
                                 └─ direkte via Tailscale → dashbordet (live, fase 4)
```

Båten ringer alltid ut til Poor Sophie. Ingenting på internett kan ringe inn til båten.

## To valg som avviker fra notatene

### 1. Båten sender sjelden i havn og ofte underveis

| Situasjon | Avlesning sendes |
|---|---|
| Underveis (over 0,5 knop i noen minutter) | hvert 30. sekund |
| I havn | hvert 30. minutt |

**Hvorfor:** Neon-databasen sovner etter 5 minutter uten bruk, og teller bare tiden den er våken.
Hvert 30. sekund døgnet rundt holder den våken hele tiden.

| Måte | Databasebruk per måned | Neon Free (100 CU-timer) |
|---|---|---|
| Hvert 30. sekund hele tiden | ca. 183 CU-timer | Brukt opp etter ca. 17 dager |
| Forslaget, med 100 timer underveis | ca. 55 CU-timer | Holder, med plass til resten av appen |

Går kvoten tom, stopper **hele** Poor Sophie til neste måned, ikke bare dashbordet. På Neon Launch
ville konstant sending kostet rundt 19 dollar i måneden. Tallene forutsetter minste
databasestørrelse (0,25 CU). Hvilken Neon-plan vi har, må sjekkes før fase 2.

### 2. En Signal K-plugin sender dataene, ikke Node-RED

Victron fraråder å kjøre Signal K og Node-RED samtidig på en GX-enhet, fordi den kan bli ustabil.
En liten plugin i Signal K gjør samme jobb uten et ekstra program. Den bare leser, og kan ikke
styre noe på båten.

## Dashbordet

Ny side på `/boats/:id/sensors`, med en «Sensorer»-knapp på båtsiden. Bare eieren ser den, også når
båten er offentlig, fordi posisjonen viser hvor båten er og om noen er om bord.

Rekkefølge på siden, det viktigste først:

1. **Status:** «Sist hørt fra for 12 min siden», tydelig merket når dataene er gamle.
2. **Strøm:** batteri i prosent, spenning, lading eller forbruk, sol og landstrøm.
3. **Posisjon:** lite kart og koordinater.
4. **Vind:** sann og tilsynelatende, styrke og vinkel.
5. **Sjø og fart:** dybde, sjøtemperatur, fart over grunn og gjennom vann, kurs.
6. **Tanker:** nivå i prosent.

Regler:
- En sensor som mangler, vises som «–», aldri som 0. Null meter dybde og «ingen data» er ikke det samme.
- Dybden er målt fra giveren, ikke fra kjølen eller overflaten. Det skal stå på siden.
- Norsk og engelsk tekst, lyst og mørkt tema, og lesbart på telefon i cockpit.
- Båndfargene brukes ikke her. De er bare for kvalmeindeksen.

Dashbordet er til informasjon. Det erstatter ikke instrumentene om bord.

## Fasene

Hver fase er nyttig alene og kan legges ut for seg.

### Fase 1 – Dashbord med testdata (ferdig 18. desember 2026)
- Tabellen `sensor_readings`: båt, tidspunkt for avlesningen, tidspunkt mottatt og verdiene som JSON i
  SI-enheter, slik Signal K leverer dem. Én avlesning per båt og tidspunkt, så noe som sendes to
  ganger ikke lagres dobbelt.
- `POST /api/sensors/ingest`: tar imot én eller flere avlesninger. Krever hemmelig nøkkel, som
  `routes/watches.js` gjør i dag. Ukjente felter og umulige verdier avvises.
- `GET /api/boats/:boatId/sensors/latest`: siste avlesning, bare for eieren.
- Siden `Sensors.jsx`, og omregning av enheter samlet i én fil med egne tester.
- Et lite skript som later som det er båten. Det brukes bare lokalt, aldri mot den ekte databasen.

**Ferdig når:** testbåten sender data lokalt, siden viser riktige enheter, feil nøkkel blir avvist,
og en annen bruker ikke får se dataene.

Lagt til 25. desember 2026: siden `/monitor` viser det samme for din båt, og temperatur og fukt fra
RuuviTag tas imot. Signal K-stiene for RuuviTag er hentet fra Venus-pluginen og ikke sjekket på båten.
`/monitor` har fire grupper: strøm, miljø, vær og seildata. De kan stå loddrett eller vannrett.
Hver gruppe er delt i målt (fra båten) og prognose (Yr, og BarentsWatch for bølger og havstrøm når nøklene er lagt inn).

### Fase 2 – Koble på båten (krever del 1 av signalk-oppsett.md)
**Status:** pluginen er bygd og prøvd mot en ekte Signal K-server på Macen. Den er ikke installert på
Cerbo. Fremgangsmåte: [boat/signalk-poor-sophie](../boat/signalk-poor-sophie/README.md).

- Pluginen: samler verdiene, velger takt etter fart, og sender til Poor Sophie.
- Mister båten nettet, lagrer pluginen avlesningene og sender dem når nettet er tilbake. Køen har en øvre grense.
- Testes først mot Signal K på Macen, så på Cerbo.
- De faktiske Signal K-stiene og batterinavnene leses av på båten og føres inn i `boat-sensors.md`.

**Ferdig når:** ekte tall står på dashbordet og stemmer med instrumentene om bord.

### Fase 3 – Historikk
- Grafer for batteri, vind og dybde: siste døgn, uke og måned.
- Lange perioder hentes som gjennomsnitt, så siden er rask og databasen brukes lite.

### Fase 4 – Live om bord (krever del 2 av signalk-oppsett.md)
- Direkte forbindelse til Signal K når telefonen er på Tailscale. Ellers vises siste lagrede verdi.
- Eget lesetoken for dashbordet, aldri admin-passordet.
- Må testes tidlig: Chrome kan be om tillatelse før en nettside får kontakt med utstyr på et privat
  nett. Vi vet ikke ennå om det gjelder Tailscale-adresser.

### Fase 5 – Varsler
- Push på telefonen ved lavt batteri, når landstrømmen faller ut, eller når båten har vært stille for lenge.
  Appen har allerede push-varsler for rolige turer, så vi gjenbruker dem.

### Ikke med i denne planen
- Styring av autopilot eller Victron. Dashbordet bare leser. Autopilot blir en egen plan, testet om
  bord med p70 innen rekkevidde.

## Sikkerhet
- Signal K åpnes aldri mot internett. Ingen Tailscale Funnel.
- Signal K må være versjon 2.19.0 eller nyere. Eldre versjoner har en feil som kan lekke innloggingsnøkler.
- `SENSOR_INGEST_SECRET` ligger i Vercel og i pluginens innstillinger på Cerbo, aldri i kode.
- `SENSOR_BOAT_ID` ligger også i Vercel, så nøkkelen bare kan skrive til vår egen båt.

## Før vi kan gå videre

| Hva | Hvem | Trengs til |
|---|---|---|
| Ja til ny tabell i databasen | Deg | Fase 1 i produksjon |
| Sjekke hvilken Neon-plan vi har | Claude, med ditt ja | Fase 2 |
| Del 1 av `signalk-oppsett.md`, om bord | Deg, ca. 20 min | Fase 2 |
| Legge inn nøkkelen i Vercel og på Cerbo | Deg, med veiledning | Fase 2 |
| Del 2 av `signalk-oppsett.md` (HTTPS) | Sammen | Fase 4 |

## Kilder
- [Neon: planer og priser](https://neon.com/docs/introduction/plans)
- [Victron: Venus OS Large](https://www.victronenergy.com/live/venus-os:large)
- [Signal K-feilen som er rettet i 2.19.0](https://osv.dev/vulnerability/GHSA-fq56-hvg6-wvm5)
- [Chrome: tilgang til lokale nett](https://developer.chrome.com/blog/local-network-access)
