---
name: design-rules
description: Poor Sophie's design system rules — colour tokens, dark mode, band colours, magenta accent, type, icons, tone and the landing page's own look. Use whenever you write or change UI in frontend/src (JSX, CSS, Tailwind classes) or anything in design/, and when reviewing a UI change.
paths:
  - frontend/src/**
  - frontend/index.html
  - frontend/tailwind.config.js
  - design/**
---

# Poor Sophie design rules

The app looks like a nautical chart: cool chart paper, deep navy water, sandy
land and one chart-magenta accent. The seasickness index is the only place with
strong colour, and there the colour means something.

This is a summary of the rules agents most often break. The source of truth is
`design/README.md` (rules) and `design/tokens.json` (values). Read the relevant
section there before anything non-trivial, and follow it where this summary is
silent. Tokens are mirrored in `frontend/src/theme.css` (CSS variables per
theme) and exposed through `frontend/tailwind.config.js`.

## Colour: tokens only

Use the named Tailwind tokens. Every one has a light and a dark value, so the
dark theme works for free.

| Use for | Class |
|---|---|
| Page background | `bg-paper` |
| Cards, panels, forms, map frame | `bg-surface` |
| Quiet highlight (selected row, info box, hover on secondary) | `bg-shallow` |
| Illustrations, cover, empty photo slots only — never a page background | `bg-land` |
| Hairlines, borders, dividers | `border-line` |
| Text / secondary text, units, help text | `text-ink` / `text-ink-muted` |
| Primary button, nav bar (the landing page has no navy hero) | `bg-deep text-deep-on`, hover `bg-deep-hover` |
| Links, accent, focus | `text-magenta`, hover `text-magenta-dark`; text on magenta `text-magenta-on` |

- **Never** hex values, `rgb()`, `bg-white`, `text-black`, or Tailwind's
  default palette (`gray-*`, `blue-*`, `red-*` …) in new code. They don't flip
  in the dark theme.
- `slate-*` and `ocean-*` are remapped onto the palette, so existing uses
  work. Don't add new ones; use the named token instead.
- Exception: white text on a dark overlay over a photo (`bg-black/50
  text-white`) is fine, because the photo isn't themed either.
- If you change a colour in `design/tokens.json`, update `theme.css` too (and
  `bands.js` for the bands).

## The seasickness bands

- `band-flat`, `band-comfortable`, `band-uncomfortable`, `band-bucket`,
  `band-ashore` are only for the seasickness score. Never as decoration,
  status or error colour.
- Get them from `components/passage/bands.js`: `bandFor(score)` for the band,
  `bandColor(band)` for the fill, `bandInk(band)` for text on it. Don't
  hard-code the band hex values.
- Always show the band name next to the colour. Colour alone is never enough.
- Errors use `band-ashore` (`text-band-ashore`), never magenta: semantic colour
  and accent don't mix.

## Magenta

- The system's one accent: the route on the map, links, focus ring, active
  tab, «Offentlig» (public). At most one magenta *surface* per screen; the rest
  is strokes and text.
- In the dark theme magenta lightens and takes dark text; `text-magenta-on`
  handles that.

## Type and layout

- Fonts: `font-display` (titles, the score), `font-sans` (body), `font-mono`
  (labels, measurements). `h1`/`h2` already get the display font.
- Field labels and eyebrows: `.label-mono` (mono, upper case, ink-muted).
- Measured values (wave height, period, speed, times, coordinates): `.data`
  (mono, tabular figures).
- Dividers are `border-line` hairlines, not shadows. `shadow-panel` only on
  the panel over the landing page hero.
- Body text around 65 characters wide; headings `text-wrap: balance`.
- At least 16 px (`px-4`) side margin on mobile. Touch targets at least 44 px.

## States and motion

- Focus: a global `:focus-visible` magenta ring is set in `index.css`. Don't
  remove it (`outline-none`, `focus:outline-none`) without an equal
  replacement.
- Hover on secondary surfaces: `bg-shallow`. Hover on cards: border to
  `ink-muted`.
- Disabled: 45 % opacity and `cursor-not-allowed`. Working: the verb with «…».
- Transitions about 150 ms on colour and border. `prefers-reduced-motion` is
  handled globally in `index.css`; don't add motion that ignores it.

## Icons

- `lucide-react`, `strokeWidth={1.75}`, in `text-ink-muted` (or `text-deep-on`
  on `bg-deep`).
- No emoji in the interface. Brand pieces live in `components/brand/`
  (`Wordmark`, `ChartTile` for boats without a photo, `Isobaths`).

## Text and tone

- All UI text goes through i18n (`frontend/src/i18n/en.js` and `no.js`), both
  languages, never prose in code. Product copy is written Norwegian-first;
  English says the same thing, not word for word.
- Numbers through `useFormat()` (`num`, `int`, `time` from `i18n/format.js`),
  so Norwegian gets a decimal comma: «5,5 kn».
- Write like an experienced skipper to the crew: direct, a little dry, never
  dramatic. Address the user as "you".
- Sentence case in titles and buttons. Buttons are verbs that say what happens
  («Beregn», «Lagre»); the confirmation repeats the verb («Lenke kopiert!»).
- Be honest about uncertainty: the index is an estimate, not a promise.
- Norwegian often runs longer than English: check that labels and buttons fit
  in both.

## The public pages

There are two public pages. `/` (`pages/Home.jsx`) is a drawing and three links
in the ordinary design system: a sailboat (`components/brand/SailboatScene.jsx`)
between `paper` sky and `deep` water, with the links in the water. No feature
list and no cards.

The seasickness index at `/kvalmeindeks` (`pages/Landing.jsx`) is the one that
looks different. It has its own typography and layout, scoped under `.kv` in `pages/landing.css`: Schibsted Grotesk throughout, plain sentence-case
labels, the tilting band scale (`components/landing/HeelScale.jsx`) as hero, no
navy hero surface, no cards. Keep those styles inside `.kv` and don't bring
them into `/` or the app. See "The landing page" in `design/README.md`.

## The passage result

The result (`components/passage/PassageResults.jsx`) is the same on the landing
page and the boat page: the verdict line first (`.verdict`, heel from
`BAND_HEEL`), then sections divided by hairlines (`ResultSection`), not cards.
See "The result" in `design/README.md` before changing it.
