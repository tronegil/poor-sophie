# Field

A form field: a mono upper-case label above the field, an optional unit inside the field and help text below.

- The label uses the `label` style in `ink-muted`. Short, one or two words: «Avgang», «Fart», «Båt» (Departure, Speed, Boat).
- Numbers (speed, length, displacement, time) use `ps-input--data` (mono, tabular figures). The unit (kn, m, kg) goes in the field, not in the label.
- Border `line` at rest, `ink-muted` on hover, `magenta` on focus.
- Display numbers with the locale's decimal separator, a comma in Norwegian: «5,5 kn».

The consumer provides: `<label class="ps-field">`, a `ps-label`, one `ps-input`, and optionally `ps-unit` and `ps-hint`.
