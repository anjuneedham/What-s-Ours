# What's Ours

A 2D fantasy action-RPG for mobile browsers, inspired by Taíno Caribbean culture. You play a
young island warrior driving an invading expedition's scouts back to the shore.

This repository is a **playable vertical slice**: one complete gameplay loop, built first so the
art library can be grown against something real rather than the other way round.

```bash
npm install
npm run dev          # http://localhost:5173
```

## What's in the slice

| | |
|---|---|
| Areas | Yaguana Village (safe hub) and the Cibao Jungle (combat) |
| Characters | Player, 2 enemy types, 4 villagers |
| Combat | Directional melee, dodge roll with i-frames, one spirit ability |
| Progression | XP, levels, scaling health and damage |
| Quest | *The Watchers on the Shore* — accept, clear the patrol, report back |
| Systems | Save/load, inventory, pickups, dialogue, pause, settings, victory and defeat |
| Presentation | Full mobile touch controls, HUD, 8 sound effects, 6 music tracks, 8 effect types |

Every visual and every sound is generated in code at runtime — there are no binary assets in this
repository. See **[Assets](#assets)** below for how to replace them with real art.

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Move | Drag anywhere on the left half | `WASD` / arrows |
| Attack | Club button | `Space` / `J` |
| Dodge | Chevron button | `Shift` / `K` |
| Turning Wind | Spiral button | `Q` / `L` |
| Talk | Speech button, or tap near an NPC | `E` / `Enter` |
| Inventory | Bag button | `I` / `Tab` |
| Pause | Pause button | `Esc` / `P` |

The joystick appears wherever your thumb lands and follows it, so there is nothing to aim for.

## Assets

The game ships with generated placeholder art in the finished style, and a **drop-in pipeline** so
real artwork replaces it without a code change:

1. Put a file at the path `assets/asset-registry.json` declares for that slot.
2. `npm run assets:audit` — writes `assets/manifest.json`, the index the game reads at boot.
3. `npm run assets:qc` — reports coverage and flags anything the wrong size or shape.
4. `npm run dev` — the game now uses your file. Open `/preview.html` to see every asset at 3×.

There are 201 declared slots. Full details in **[docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md)**;
the visual rules everything follows are in **[docs/STYLE_GUIDE.md](docs/STYLE_GUIDE.md)**.

## Testing

```bash
npm run typecheck
npm run build
npm run serve:dist &
npm run test:e2e     # needs `npx playwright install chromium` once
```

`test:e2e` boots the built game in a phone-sized browser and plays it to the victory screen,
asserting real game state at each step — quest accepted, patrol cleared, progress surviving a
reload. It is the fastest way to know a change did not break the loop.

## Layout

```
src/
├── art/          palette, drawing primitives, sprite generators, asset loader
├── core/         viewport, input, audio, RNG
├── game/         areas, world, entities, combat, quest, progression, orchestrator
└── ui/           HUD, touch controls, overlay screens
assets/           the asset library and its registry (see docs/ASSET_PIPELINE.md)
scripts/          asset audit, asset QC, end-to-end playthrough
```

## About the setting

The story is a fantasy. It takes inspiration from Caribbean landscape, materials and craft, and it
tells a fictional story about defending an island — it does not present itself as history, and it
is not a reconstruction of Taíno life.

Concretely, that shapes the work in a few ways. Place names are geographic rather than sacred. The
player's ability is called the *Turning Wind* rather than being named for a real deity. Ceremonial
motifs are invented rather than copied from surviving artefacts, and the carved stones in the
sacred glade use an abstract spiral of our own. The invading expedition is drawn as a stylised
game antagonist, not a portrait of specific people.

## Where to go next

The production order this slice was built against, and the sensible order to continue in:
additional enemies → more environments → the Columbus boss encounter → more NPCs → items and
resources → advanced abilities → music → UI polish → optimisation and QA.
