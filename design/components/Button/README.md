# Button

A button in four variants: `primary` for the screen's one main action, `secondary` for everything else, `accent` rarely, `quiet` as a link button.

- **Primary** (`deep` / `on-deep`): one per screen. «Beregn», «Lagre», «Legg til båt» (Calculate, Save, Add boat).
- **Secondary** (`surface`, `line` border): «Nullstill rute», «Avbryt», «Rediger» (Reset route, Cancel, Edit).
- **Accent** (`magenta` / `on-magenta`): only for sharing and other actions that point out of the app.
- **Quiet** (magenta text): text links that are buttons, e.g. «Hele regnestykket, kilder og referanser» ("The full calculation, sources and references").
- Focus: a 2px `magenta` ring with a 2px offset.
- The text is a verb that says what happens. While working: the same verb with «…» and `disabled`.

Classes: `ps-btn` + `ps-btn--primary|secondary|accent|quiet`.
