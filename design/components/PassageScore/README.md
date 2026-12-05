# PassageScore

The result after «Beregn» ("Calculate") (`frontend/src/components/passage/PassageResults.jsx`), the same on the landing page and the boat page.

- The answer first, as one line from the landing page scale: the score and the band name in `display`, in `ink`, on a 6px waterline in the band colour. The line heels as much as the band (0° for flat calm to 8° for stay ashore, `BAND_HEEL` in `bands.js`). The colour lives in the line, not in the number.
- Above it: time and distance as a sentence («man. 00:00 til 03:00. 16,6 nm på 3,0 timer.», "Mon 00:00 to 03:00. 16.6 nm in 3.0 hours.").
- Below it: the band's own text from `landing.bands` («Noen blir stille. Spis før, ikke underveis.», "Some go quiet. Eat before, not under way."), then the worst hour and the tide as sentences.
- The rest is sections divided by `line` hairlines, not cards (`ResultSection`): heading on the left on wide screens, above the content on narrow ones. Order: the crew, best departure in the next 48 hours, what drives the score, along the route.
- Along the route: one bar per time step, the height is the score, the colour is the band. The full hour-by-hour table sits behind «Vis time for time» ("Show hour by hour").

The consumer provides: the result from `/passage/score`, the chosen crew, and the departure strip as `departures`.
