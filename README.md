# CBC Holiday Challenge, redesigned

A working prototype for the "Redesign this site" challenge. The Balme Library is the menu: its six windows are the six challenges, and today's is the open one. The sky and the tower clock follow Ghana time.

Plain HTML, CSS and JavaScript with no build step. A first visit downloads about 180 KB on a phone and 250 KB on a computer. To run it: `python3 -m http.server`, then open http://localhost:8000. Any static host can serve the folder as it is.

- `data.js` holds the challenges, sample names, scores and posts. Only "Redesign this site" comes from the real brief. On the real site it is Challenge 1; here it is number 4, so finished, missed, open and future windows can all be seen.
- `app.js` holds the pages. `style.css` holds the look; the four skies are at the top.
- `img/` holds the pictures: the library at four times of day, the palms in front of it, and the podium.
- `windows.js` holds where each window, the clock and the pool sit in the picture. `art/export.py` writes it.
- `art/` holds the Blender scripts that made the pictures. The site does not need them to run.
- `submission/` holds the image and description for the entry form.

The prototype runs on Ghana time as if every day were 27 December 2026, so it still works after the deadline. In the footer you can change the time, and switch between a new visitor and a signed-in student. Sign-in accepts any six digits, and everything typed stays in the browser.

## Why it is this way

| Decision | Reason |
| --- | --- |
| The windows are the menu | Today's challenge is found by looking, not reading |
| Join sits on the first screen, even at 320 x 568 | It is the first thing a new student needs |
| Submit is fixed to the bottom of the brief | It is within thumb reach at any point |
| Submit opens as a drawer over the brief | You keep your place, and Back or a tap outside closes it |
| A 3D model, delivered as pictures | Phones get the depth without running a 3D engine |
| Only the current hour's pictures download | Loading all four skies would use far more data |
| Open windows zoom in, locked ones rattle and show their date | The picture answers every tap |
| Text on orange is navy, not white | White on #F96332 is about 3:1, too faint in sunlight |
| Fonts are cut down to the letters used and hosted here | It keeps the page small on mobile data |
| Your rank stays pinned in the rankings | You never scroll to find yourself |
| Reflection questions come after submitting | They are optional, so they should not delay an entry |
| Drafts save as you type | Students get interrupted |
| The sky changes with the time | The deadline is felt before it is read |

The library is a stylised model, not a measured one.

## Making the pictures again

`python art/render.py <morning|afternoon|sunset|night> <model|palms> 1700 44 out/F-<sky>-<layer>.png` renders one layer with Blender's Python module (`bpy`). `python art/podium.py <font.ttf> <width> <samples> out/podium.png` renders the podium. `python art/export.py out` turns the results into `img/*.webp` and `windows.js`.

Typefaces: Bricolage Grotesque and DM Sans, under the SIL Open Font License (`fonts/OFL.txt`).
