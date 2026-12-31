# Poor Sophie — design system

> **Status: in use.** Applied in `frontend/`, with both the light and the dark theme. Live version with colour swatches, typography and component previews: [Poor Sophie design system](https://claude.ai/artifact/GSZFJftFCbBkGjb8DDmdr8).
>
> Files here: `tokens.json` (colours for light/dark, typography, spacing, radius, shadow), `components/bundle.css` (component classes `ps-*`), and one folder per component with `README.md` and `preview.html`. The previews expect the CSS variables from `tokens.json` (`--paper`, `--ink`, `--magenta`, `--font-display` …).

Poor Sophie looks like a nautical chart: cool chart paper, deep navy water, sandy yellow land and a single chart-magenta accent, the way a chart uses magenta for lights and marks. The seasickness index is the only place the app uses strong colour, and there the colours mean something.

## Content and tone

- Write like an experienced skipper talking to the crew: direct, a little dry humour, never dramatic. The band lines set the tone: «Kaffen blir i koppen.» («The coffee stays in the cup.») «Det finnes alltid en i morgen.» («There's always tomorrow.»)
- Address the user as "you" (Norwegian «du»). Product copy is Norwegian-first, with English as the translation: the same point in both languages, not word for word.
- Sentence case in titles and buttons: «Mine båter», «Legg til båt», not «Legg Til Båt» (in English: "My boats", "Add boat").
- Buttons are verbs that say what happens: «Beregn», «Lagre», «Kopier offentlig lenke» (Calculate, Save, Copy public link). The confirmation repeats the verb: «Lenke kopiert!» (Link copied!).
- Numbers use the locale's decimal separator (a comma in Norwegian) and the units sailors use: «5,5 kn», «Hs 1,4 m», «Tp 6,2 s», «LOA 10,5 m».
- Be honest about uncertainty: the index is «et anslag, ikke et løfte» ("an estimate, not a promise").
- No emoji in the interface. ⛵ and 🤢 are replaced by the wordmark and chart surfaces.

## Colour

- Page background `paper`, cards and panels `surface`, text `ink`, secondary text `ink-muted`.
- `deep` is deep water: the navigation bar, the landing page hero and the primary button. Text on it is `on-deep`.
- `shallow` and `land` are chart surfaces. Use `shallow` for quiet highlights (selected row, info box) and `land` only in illustrations, the cover and empty image slots. Never `land` as a page background.
- `magenta` is the system's only accent: the route on the map, links, the focus ring, the active tab and "Public". At most one magenta surface per screen; the rest is strokes and text.
- The five band colours (`band-flat` … `band-ashore`) are used only for the seasickness score. They get darker the worse it is, so they also read in greyscale. Text on them: `ink-on-band-light` on the three light ones, `ink-on-band-dark` on the two dark ones. Always show the band name next to the colour.
- Semantic colour and accent don't mix: an error message uses `band-ashore`, never `magenta`.
- Two themes, light and dark (labelled «Dag» and «Natt» in the Norwegian UI). Dark is for night sailing and evening planning; there magenta lightens to `#f06bb5` and takes dark text (`on-magenta`).

## Typography

- Three families: `display` (Bricolage Grotesque) for titles and the score, `body` (Hanken Grotesk) for text, `mono` (IBM Plex Mono) for labels and measurements.
- `score` (72px) is for one number per screen: the seasickness score. `hero` only on the landing page, 36px on mobile.
- Page titles `h1`, sections `h2`, card titles and boat names `h3`, body text `body`, help text `small`.
- Field labels and eyebrows use `label`: mono, upper case, 0.08em letter spacing, `ink-muted`.
- All measured values (wave height, period, speed, times, coordinates) are set in `data` with tabular figures.
- Headings get `text-wrap: balance`; body text is kept around 65 characters wide.

## Spacing, shape and surfaces

- Spacing scale `space-1` (4px) to `space-16` (64px). At least `space-4` page margin on mobile. `space-12` between sections in the app, `space-16` on the landing page.
- Radius: `radius-sm` for fields and chips, `radius-md` for buttons and cards, `radius-lg` for the one large panel (the passage planner / the result), `radius-pill` for the score badge and the language switcher.
- Dividers are `line` hairlines, not shadows. `shadow-panel` is used only on the panel that sits over the landing page hero.
- Cards in a row have the same height and the same inner padding (`space-4`).

## The map

- The route is drawn in `magenta`, 3px, with waypoints as white circles with a `magenta` border and mono numerals.
- The map frame is `surface` with a `line` border and `radius-md`.
- Colouring the route by score uses the band colours, never magenta.
- In the dark theme the map tiles are inverted into a night chart (`--map-tiles-filter` in `theme.css`), and the zoom buttons and attribution follow the theme. The route and markers keep their colours.

## States

- Focus: always a solid 2px `magenta` ring (at least 3:1 against `paper`, `surface` and `deep`).
- Hover on secondary surfaces: background to `shallow`. Hover on cards: the border darkens to `ink-muted`.
- Disabled: 45 % opacity and a `not-allowed` cursor. Working: the verb with «…» («Beregner…», "Calculating…").
- Motion: short transitions (150 ms) on colour and border. Respect `prefers-reduced-motion`.

## Icons

- No emoji. Use a simple stroke icon family (Lucide, 1.75px stroke) in `ink-muted`, or in `on-deep` on `deep`.
- The wordmark is the name in `display` with a `magenta` dot: a light on the chart. There is no drawn logo yet.

## The landing page

The front page at `/` (`pages/Home.jsx`) is a drawing and three links. A sloop cut at the waterline (`components/brand/SailboatScene.jsx`) lies between `paper` sky and `deep` water, with the skerries in `land` and a magenta pennant as the one accent. The links, «Mine båter», «Om bord» and «Kvalmescore», stand in the water below it in `display`. The boat rolls slowly around its waterline; `prefers-reduced-motion` stops it. No feature list and no cards. The landing page for the seasickness index («Kvalmeindeks», at `/kvalmeindeks`) uses the colours here but has its own typography and layout, scoped under `.kv` in `frontend/src/pages/landing.css`:

- One family: Schibsted Grotesk, from titles to numbers. Labels in ordinary sentence case, not mono upper case. Numbers with proportional figures (tabular ones give the decimal comma a full digit's width).
- The hero is the scale (`components/landing/HeelScale.jsx`): the band names large, each on a waterline in the band colour, heeling more the worse the band is (0° to 8°, all the same way so the lines don't cross). On narrow screens the name, line and description heel together; on wide screens the description stands level in its own column.
- Hover rolls a line around its heel, with a larger swing and a shorter period the worse the band is. Otherwise everything stands still. `prefers-reduced-motion` turns both off.
- A calculated passage is shown as a magenta buoy on its band's line. Magenta because it is the route's colour on the map.
- No navy hero surface, no shadow on the planner, no icon cards. The text sections are paragraphs in two columns.

## The result

Applies to both the landing page and the boat page (`components/passage/PassageResults.jsx`):

- The answer first, set as one line from the scale: score and band name on a waterline in the band colour, heeled as much as the band (`.verdict` in `index.css`, angle from `BAND_HEEL`). Below it: the band's one-liner, then the worst hour and the tide as plain sentences.
- No cards. The rest is sections divided by `line` hairlines, with the heading on the left on wide screens (`ResultSection`). Order: the crew, best departure, what drives the score, along the route.
- The hour-by-hour table sits behind «Vis time for time» ("Show hour by hour"). The strip along the route shows the same thing roughly.

## In the code

- The colours are CSS variables per theme in `frontend/src/theme.css` (light on `:root`, dark via `prefers-color-scheme: dark` or `data-theme="dark"`). The theme choice (system / light / dark) is saved in `localStorage` (`theme`) by `src/theme.js`, applied before first paint in `index.html`, and chosen in Settings and on the landing page (`components/brand/ThemePicker`).
- The tokens are mirrored in `frontend/tailwind.config.js`, which reads the variables: `paper`, `surface`, `shallow`, `land`, `line`, `ink`/`ink-muted`, `deep`/`deep-on`, `magenta`, `band-*`, and the fonts `font-display`, `font-sans`, `font-mono`. `ocean` and `slate` are remapped to the same palette, so older classes follow along.
- `frontend/src/index.css` has `.label-mono` (labels) and `.data` (measured values), and sets `h1`/`h2` in the display font and the magenta focus ring.
- The band colours and the text colour on bands are in `components/passage/bands.js` (`bandColor`, `bandInk`).
- The font families are variables (`--font-sans`, `--font-display`, `--font-mono` in `theme.css`), which `tailwind.config.js` reads. The landing page swaps them in `.kv`.
- Brand pieces in `components/brand/`: `Wordmark` (name + magenta dot), `ChartTile` (chart excerpt for boats without a photo), `Isobaths` (depth contours on navy surfaces).
- Icons: `lucide-react`, 1.75 stroke.
- If you change a colour in `tokens.json`, update `theme.css` (and `bands.js` for the bands).
