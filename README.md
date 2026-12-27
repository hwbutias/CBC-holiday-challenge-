# CBC Holiday Challenge, redesigned

A working prototype for the "Redesign this site" challenge. The idea is 9 am at Legon: the sun rises behind the Balme Library, and its six windows are the six challenges. Today's is the open one.

Plain HTML, CSS and JavaScript with no build step, about 120 KB in total. To run it: `python3 -m http.server`, then open http://localhost:8000. Any static host can serve the folder as it is.

- `data.js` holds the challenges, sample names, scores and posts. Only challenge 4 comes from the real brief.
- `app.js` holds the pages and the building drawing. `style.css` holds the look; the three skies are at the top.
- `submission/` holds the image and description for the entry form.

The prototype runs on Ghana time as if every day were 27 December 2026, so it still works after the deadline. In the footer you can change the time, and switch between a new visitor and a signed-in student. Sign-in accepts any six digits, and everything typed stays in the browser.

## Why it is this way

| Decision | Reason |
| --- | --- |
| The windows are the menu | Today's challenge is found by looking, not reading |
| Join sits on the first screen, even at 320 x 568 | It is the first thing a new student needs |
| Submit is fixed to the bottom of the brief | It is within thumb reach at any point |
| Submit opens as a drawer over the brief | You keep your place, and Back or a tap outside closes it |
| Layered 2D, not a 3D engine | The same six windows, without making students on slow data wait |
| Open windows zoom in, locked ones rattle and show their date | The picture answers every tap |
| Text on orange is navy, not white | White on #F96332 is about 3:1, too faint in sunlight |
| Fonts are cut down to the letters used and hosted here | It keeps the page small on mobile data |
| Your rank stays pinned in the rankings | You never scroll to find yourself |
| Reflection questions come after submitting | They are optional, so they should not delay an entry |
| Drafts save as you type | Students get interrupted |
| The sky changes with the time | The deadline is felt before it is read |

The library is a stylised drawing, not a measured one.

Typefaces: Bricolage Grotesque and DM Sans, under the SIL Open Font License (`fonts/OFL.txt`).
