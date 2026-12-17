# Yurt Communities: build book, spec sheet, 3D walkthrough

Open `index.html` (works from a file, no server needed).

| Page | What |
|---|---|
| `walk.html` | First-person site walkthrough: campground, one yurt (walk inside), one circle, back yards, boiler, village. Guided tour (T), dusk (N), stage jumps (1-6). |
| `book.html` | Build book in the swing-stand format: 3D yurt (orbit, tap a part, cut open), parts table, 10 assembly steps with auto-rendered pictures and checks. |
| `spec.html` | Spec and supplies: yurt kit, supplies, per-circle items, site items. Pick circles of 3 / 4 to scale totals. CSV download. |

Edit `src/bom.js` (numbers, parts, steps), `src/yurt.js` (model), `src/walk.js` (site layout), then `npm install` once and `npm run build`.
All sizes are a DRAFT for planning. The licensed Michigan engineer's stamped plans override them.
