# Ingegnere quality report — Magna Officina

2026-12-17, branch `feat/magna-officina`. Scope: the code part of `drafts/MagnaOfficina.md`. Stack: plain JavaScript (Node 24, ESM, no dependencies, no `package.json`).

By the user's instruction the static-analysis gate (babylon-gardens SETUP, `check.sh`) and the security squadre were not run: the job was decent code and dead-code removal. No pentest was run.

## Decisions taken with the user

| Topic | Decision |
|---|---|
| Code-drawn art | Remove everything |
| `FLOOR` / `ROWS` | Down 4 rows: `FLOOR = 65`, `ROWS = [62, 67]` |
| Name plaques | Lower and shorter: `PLAQUE = 67`, `PLAQUE_H = 5` (they covered the stations' last row and the front garzoni's feet after the shift) |
| `preview.mjs` | Rewritten on `magna.mjs` |
| README / RECIPE | Pittore updates the stale passages; art credited to Qwen-Image 2.1 Turbo, `affresco`, Pittore and the Basilica Ex Machina harness |
| `tools/art/generated/raw/` | PNGs versioned in plain git; `.log` ignored |
| Local files | `queue.sh` parameterized and versioned; `.claude/`, `.affresco/`, `drafts/` ignored |
| Graphify | `legacy-explainer` installed, `graphify-out/` built and ignored; no `docs/harness` |
| Herdr | Install at the end |

## Who did what

- **Scultore**: `tests/cut.test.mjs`, `tests/png.test.mjs`, `tests/contract.test.mjs`, `tests/anim.test.mjs` (86 tests, `node:test`); `FLOOR` / `ROWS` in `mods/officina/main.js`; read-only check of `scripts/install.sh` (depends on nothing removed).
- **Pittore**: `tools/art/preview.mjs` rewritten; mock block of `build.mjs` at the new rows; `preview/design-sheet.png` and `preview/mock-scene.png` regenerated; README.md and RECIPE.md passages; `drafts/MagnaOfficina.md` steps 10 and 11.
- **Ingegnere**: everything below.

## Fixes applied

Dead code: see `especs/ingegnere/removed.md`. `tools/art` went from about 2,200 to 1,060 lines.

Robustness (`tools/art/cut.mjs`, `readPng`): now checks the PNG signature, chunk bounds, every chunk's CRC, header length, zero or oversized dimensions, the row filter byte and the inflated size against the header (`maxOutputLength` bounds the inflate), and stops at IEND. Errors name the file.

Robustness (`tools/art/generated/queue.sh`): generator path from `AFFRESCO_GEN`, copy folder from optional `AFFRESCO_COPY`; names restricted to `[a-z0-9-]`, sizes and seed to digits; missing prompt reported; all expansions quoted; non-zero exit when any item fails.

Complexity (same exported API, same output):
- `readPng` → `chunks`, `header`, `paeth`, `unfilter`.
- `key` → `borderColour`, `dropGroundLines`, `dropShadows`.
- `figures` → `columnRuns`, `splitTouching`, `boxOf`.
- `room` → `fade`, `fuseSeams`, `matchRoom`, `flare`.
- `plaster` → flood fill extracted as `spread`.
- `masterSet` → sheet cutting extracted as `masterPoses`.

Duplication: `raised` (twice) → `Img.raised`; image copy (twice) → `Img.copy`; foot lines 41 / 27 (build, mock, preview) → `MASTER_FOOT`, `GARZONE_FOOT` in `rig.mjs`; trade list → `TRADES` in `rig.mjs`; the mock's tile order → `TILE_NAMES`.

`mods/officina/main.js`: the three plaque positions use the named `PLAQUE` / `PLAQUE_H`.

## Verification

- `node --test`: 86 tests, 86 pass, 0 fail, 0 skipped, 0 todo.
- `node tools/art/build.mjs --mock`: the 25 sheets in `mods/officina/art/` and `mods/officina/sprites.js` are byte-identical (sha256) to the baseline taken before any change. `preview/design-sheet.png` is byte-identical before and after the refactor of `magna.mjs` / `px.mjs`.
- `sh scripts/install.sh`: installed into the Herdr app home. The mod was not observed running: `main.js` imports `herdr` and `gpui-kit`, which only exist inside the app.

## Not done, and why

- `resample` (`magna.mjs`) and `shrink` (`cut.mjs`) both area-average but differ in clipping and fill threshold; merging them risks changing pixels. Left as two functions.
- `hsl` / `rgb` stay in `magna.mjs`: the `mix` they were compared with was removed.
- `palette.mjs` keeps 47 colours that only the removed drawings used.
- The mock in `build.mjs` places signs 3 logical rows higher than `main.js` does (older than this work, cosmetic, preview only).
- Tests read `FLOOR`, `ROWS`, `PLAQUE`, `COATS` from `main.js` by regex, because `main.js` cannot be imported under Node. Moving those constants to `lib.js` would remove that coupling to the source text.
- Nothing was committed.

## For the user

- Look at the mod in Herdr (`herdr-app do layout.switch --name officina`), especially the 20 px plaques and the cast on the new rows.
- `node --test tests/` does not work on Node 24; use `node --test`.
- RECIPE.md lines 13-15 (prose on station stages and costumes) were not checked against the generated art.
- `graphify claude install` (CLAUDE.md section and hook) was not run.

## Addendum: hearth redone (2026-12-17)

The user reported, from Herdr, that the hearth did not look part of the room and its fire no longer moved. Pittore (affresco, Qwen-Image 2.1 Turbo) generated `scene-hearth2` and `fire-flames` and rewrote the hearth section of `tools/art/magna.mjs`: beam and floor rows are transparent so the tile behind shows through, a timber post replaces the seam, and the two frames carry two different flames cut from the flame sheet, with sparks, glow and light on the floor. The user approved the full-room mock; the mod was then reinstalled.

- Contract unchanged: `hearth-0.png`, `hearth-1.png`, 304x288, 25 sheets.
- The other 23 sheets and `sprites.js` are byte-identical to the baseline; `node --test`: 86 pass.
- Known wart: `TILE_PALETTE` in `magna.mjs` is the tiles' 95 colours frozen as a literal, kept so the tiles did not change with the new hearth. Replacing it with `palette(tiles)` is simpler code but shifts the tile colours slightly; left for the user to decide.
- To check live: the floor light is the first sheet with partial alpha; `main.js` animates the fire only while an agent is working and the hearth is on screen.

## Addendum: wall decorations, always-on fire, README opening (2026-12-17)

- **Fire**: `main.js` animates the hearth whenever the window is active and the hearth is on screen (the "someone working" condition was removed at the user's request). Cost: about 30 redraws per second while it is visible, also at rest.
- **Decorations** (approved by the user on the mock): Pittore generated four sheets (`decor-cloth`, `decor-studies`, `decor-craft`, `decor-extra`) and cut 16 pieces. The build writes a 26th sheet, `mods/officina/art/decor.png`, and `DECOR` in `sprites.js` (`cols`, `rows`, `cw`, `ch`, `pieces`, `plans`). `main.js` draws each tile's plan after the tiles and before the hearth, in the `room` layer, behind the whole cast; a piece the hearth would cover is skipped. Each repeating tile has three plans and takes the next one every time it comes round.
- **Rule "do not overlap masters and garzoni"**: Scultore measured the highest painted row of every master frame (25, scultore's hammer). Slots were raised from rows 7..27 to 5..24 so every piece ends on row 24 or above; a test pins it. Signs (balloons) still float over decorations by design.
- **Tests**: `node --test`, 100 pass, 0 fail, 0 todo (`tests/decor.test.mjs` added, sheet count 26).
- **README / RECIPE**: opening image `assets/magna-officina.jpeg` and title "Magna Officina Herdr mod". `preview.png` still shows the old code-drawn art.
- The 25 earlier sheets are byte-identical to before the decorations.
