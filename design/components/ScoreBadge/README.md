# ScoreBadge

The pill that shows a seasickness score and the band it falls in, always with both the number and the word.

- Bands: under 2 `band-flat`, under 4 `band-comfortable`, under 6 `band-uncomfortable`, under 8 `band-bucket`, otherwise `band-ashore` (the same limits as `bandFor()` in the code).
- Text: `ink-on-band-light` on the three light ones, `ink-on-band-dark` on the two dark ones. The bands get darker the worse it is, so they can be told apart without colour vision.
- Always show the band name. Colour alone is never enough.
- Numbers with one decimal, with a comma in Norwegian: «6,4».

Classes: `ps-badge ps-band-<band>`, the number in `<b>`.
