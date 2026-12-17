# Graph Report - officina-mod  (2026-12-17)

## Corpus Check
- 24 files · ~81,004 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 2, .ttf 2)

## Summary
- 271 nodes · 578 edges · 15 communities (13 shown, 2 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 35 edges (avg confidence: 0.91)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `37a4ca73`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- build.mjs
- magna.mjs
- contract.test.mjs
- install-hooks.mjs
- Img
- lib.js
- main.js
- L'Officina — uma oficina renascentista para o Herdr
- Officina
- L'Officina
- anim.test.mjs
- cut.mjs
- install.sh
- preview.mjs
- props.mjs

## God Nodes (most connected - your core abstractions)
1. `Img` - 34 edges
2. `L'Officina` - 17 edges
3. `cutSheet()` - 14 edges
4. `Officina` - 13 edges
5. `L'Officina — uma oficina renascentista para o Herdr` - 11 edges
6. `readPng()` - 10 edges
7. `main()` - 8 edges
8. `garzoneSet()` - 8 edges
9. `room()` - 8 edges
10. `figures()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `L'Officina` --references--> `target()`  [INFERRED]
  RECIPE.md → mods/officina/hook/officina-hook.mjs
- `Limites e cuidados` --references--> `main()`  [INFERRED]
  README.md → mods/officina/hook/officina-hook.mjs
- `L'Officina` --references--> `main()`  [INFERRED]
  RECIPE.md → mods/officina/hook/officina-hook.mjs
- `L'Officina` --references--> `tradeOf()`  [INFERRED]
  RECIPE.md → mods/officina/lib.js
- `L'Officina` --references--> `propFor()`  [INFERRED]
  RECIPE.md → mods/officina/lib.js

## Import Cycles
- None detected.

## Communities (15 total, 2 thin omitted)

### Community 0 - "build.mjs"
Cohesion: 0.14
Nodes (18): built, bytes, garzoni, masterTable, save(), save2(), signFrames, stations (+10 more)

### Community 1 - "magna.mjs"
Cohesion: 0.11
Nodes (27): palette(), BARE, BASE, COATS, cuts, dye(), fade(), flare() (+19 more)

### Community 2 - "contract.test.mjs"
Cohesion: 0.10
Nodes (13): ALL_TRADES, ANIMS, ART, FLOOR, MAIN, PROP_NAMES, RAW, ROOT (+5 more)

### Community 3 - "install-hooks.mjs"
Cohesion: 0.11
Nodes (21): agentKind(), alive(), BAD, EVENTS, main(), safe(), sessionsAbove(), target() (+13 more)

### Community 4 - "Img"
Cohesion: 0.13
Nodes (11): BLOCK, canvas(), noise(), shade(), stack(), sign(), signs, cache (+3 more)

### Community 5 - "lib.js"
Cohesion: 0.12
Nodes (17): ALIASES, BAD, DUMP, FETCHES, FINDS, GIT_LOOKS, LOCAL_ID, READS (+9 more)

### Community 6 - "main.js"
Cohesion: 0.15
Nodes (12): clean(), toolLabel(), COATS, ROWS, STATUSES, WORD, EXPORT, GARZONE (+4 more)

### Community 7 - "L'Officina — uma oficina renascentista para o Herdr"
Cohesion: 0.12
Nodes (15): propFor(), Claude Code, Codex e Cursor, Como um agente vira um mestre, Créditos, Ensaio geral, Instalação, L'Officina — uma oficina renascentista para o Herdr, Ligar a ponte (ferramentas e sub-agentes) (+7 more)

### Community 8 - "Officina"
Cohesion: 0.30
Nodes (3): addressOf(), Officina, readSession()

### Community 9 - "L'Officina"
Cohesion: 0.24
Nodes (8): layoutStations(), layoutWall(), parseDump(), rehearsal(), shiftTimes(), subTrade(), L'Officina, appHome()

### Community 11 - "cut.mjs"
Cohesion: 0.11
Nodes (29): alpha(), BLUE, bounds(), INK, KEY, SHADE, bodyX(), borderColour() (+21 more)

### Community 13 - "preview.mjs"
Cohesion: 0.16
Nodes (18): GARZONE_COLS, LOOKS, masterSet(), PROPS, stationSet(), GARZONE, garzoneRow(), garzoni (+10 more)

### Community 14 - "props.mjs"
Cohesion: 0.25
Nodes (6): P, BH, BW, giglio(), SH2, SW

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Img` connect `Img` to `build.mjs`, `magna.mjs`, `L'Officina — uma oficina renascentista para o Herdr`, `cut.mjs`, `preview.mjs`, `props.mjs`?**
  _High betweenness centrality (0.177) - this node is a cross-community bridge._
- **Are the 16 inferred relationships involving `L'Officina` (e.g. with `main()` and `target()`) actually correct?**
  _`L'Officina` has 16 INFERRED edges - model-reasoned connections that need verification._
- **Should `build.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.14210526315789473 - nodes in this community are weakly interconnected._
- **Why does `O motor gráfico` connect `L'Officina — uma oficina renascentista para o Herdr` to `Img`?**
  _High betweenness centrality (0.107) - this node is a cross-community bridge._
- **Should `magna.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.11375661375661375 - nodes in this community are weakly interconnected._
- **Why does `L'Officina — uma oficina renascentista para o Herdr` connect `L'Officina — uma oficina renascentista para o Herdr` to `install-hooks.mjs`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **Should `contract.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.1038961038961039 - nodes in this community are weakly interconnected._