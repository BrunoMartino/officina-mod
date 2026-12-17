# Removed by Ingegnere

2026-12-17, branch `feat/magna-officina`. The user confirmed the removal of the code-drawn art ("Remover tudo"); it remains in git history at commit `37a4ca7`.

| Path | Symbol | Reason | Evidence |
|---|---|---|---|
| `tools/art/anim.mjs` | whole file (`masterAnims`, `garzoneAnims`, `PROPS`, pose tables) | Replaced by `masterAnims` / `garzoneTable` in `magna.mjs` | No importer left (`rg "anim.mjs"`); graph: only `preview.mjs` (rewritten) reached it |
| `tools/art/rig.mjs` | `master`, `garzone`, `GARZONI`, `ROLES`, `TOOLS`, `hold`, `head`, `arm`, `legs`, `reach`, `ray` and the rest of the jointed rig | Cast is cut from generated sheets | `build.mjs` used only `Object.keys(ROLES)`, now `TRADES`; old `preview.mjs` was the last caller |
| `tools/art/props.mjs` | `STATIONS`, `easel`, `marble`, `board`, `bench`, `desk`, `painting`, `BUST`, `shadow`, `raised`, re-export of `mix`; `SH` and `RISE` no longer exported | Stations are cut by `stationSet` | No importer of `STATIONS` after the preview rewrite |
| `tools/art/bg.mjs` | `TILES`, `hearthFrames`, `room`, `door`, `windowed`, `shelves`, `niche`, `hearth`, `WALL_TOP`, `FLOOR_TOP` and helpers | Room is cut by `room` in `magna.mjs` | No importer; `FLOOR_TOP` (52) was stale, the floor line is `FLOOR_ROW` in `build.mjs` |
| `tools/art/px.mjs` | `mix`, `alpha`, `rng`, `Img.outline`; `rgba` no longer exported | Only the removed drawings called them | `rg` over `tools/`, `tests/`, `mods/`, `scripts/` |
| `tools/art/magna.mjs` | `raised` (moved to `Img.raised`); `dye` no longer exported | Duplicate of the copy in `preview.mjs`; `dye` had no outside caller | `rg` |
| `tools/art/build.mjs` | import of `P`; local `order`, `MASTER_FOOT`, `GARZONE_FOOT` in the mock | Unused / duplicated `TILE_NAMES` and the new `rig.mjs` constants | `rg` |

No test was removed: none covered the removed code, and `especs/tdd/obsolete-tests.md` does not exist.

Kept on purpose: `Img.clear` (used by `tests/cut.test.mjs`); the 47 entries of `palette.mjs` that only the removed drawings used (the palette is the project's pigment reference; trimming it is the user's call).

## 2026-12-17, hearth redone (approved by the user on the mock)

| Path | Symbol | Reason | Evidence |
|---|---|---|---|
| `tools/art/magna.mjs` | `matchRoom`, `flare`, hearth argument of `fuseSeams`, `top` option of `WALLS` | Replaced by `openToRoom`, `post`, `hearthFrames` (Pittore) | No caller left |
| `tools/art/generated/raw/scene-hearth.png`, `.log` | old hearth scene | Build reads `scene-hearth2` | `rg "scene-hearth"` in `tools/art/*.mjs`: only `scene-hearth2`; prompt kept in `prompts/` as record |
