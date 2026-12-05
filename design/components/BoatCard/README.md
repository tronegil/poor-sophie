# BoatCard

A card for one boat in «Mine båter» ("My boats"): photo at the top, name, type and year, and whether the boat is public.

- Without a photo: a small chart excerpt in `shallow` and `land`, not a ⛵ emoji.
- Name in `h3`, type and year in the `data` style in `ink-muted`.
- «Offentlig» (public) gets a `magenta` border and text; «Privat» (private) is neutral (`line` / `ink-muted`).
- The card has a `line` border and no shadow; hover darkens the border.

The consumer provides: name, type, year, `photo_url` (optional), `is_public`, link.
