# What's Ours

A 2D fantasy action-RPG for Android and mobile browsers, inspired by Taíno
Caribbean culture. You play a young island warrior driving an invading
expedition back off the coast, level by level.

**Play it in a browser:** open `dist-single/whats-ours.html` after
`npm run build:single` — the whole game is one self-contained file.

```bash
npm install
npm run dev          # http://localhost:5173
```

## The game

**15 levels across 3 regions**, plus an endless mode. Every level is replayable
and rated out of three stars: one for clearing it, one for beating par time, one
for the level's own mastery condition (finishing above a health threshold, or
gathering everything).

| Objective | What it asks |
|---|---|
| **Clear** | Defeat every invader in the arena |
| **Gather** | Collect a quota while a patrol hunts you |
| **Hold** | Survive timed waves for the duration |
| **Commander** | Beat a boss with a telegraphed charge and a punish window |

Combat is directional melee with a dodge roll (i-frames), and the Turning Wind —
a storm burst that throws everything nearby back and sweeps bolts out of the
air. Meta-progression is a capped XP track (level 10) that raises health, stamina
and damage, so later regions stay a real fight.

Arenas are **generated from a biome, a size and a seed**, so a level plays
identically every attempt, and enemy spawns are chosen from a flood fill of
reachable ground — a generated layout can never strand an enemy behind rock and
make an objective impossible.

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Move | Drag the left half | `WASD` / arrows |
| Attack | Club button | `Space` / `J` |
| Dodge | Chevron button | `Shift` / `K` |
| Turning Wind | Spiral button | `Q` / `L` |
| Talk | Speech button, or tap near an NPC | `E` / `Enter` |
| Inventory | Bag button | `I` / `Tab` |
| Back / pause | Pause button | `Esc` / `P` |

The joystick appears wherever your thumb lands and follows it. On Android the
hardware back button maps to the same "one step back" as `Esc`.

## Monetisation

Two rules, both enforced by the shape of the code:

1. **Nothing sold affects difficulty.** Packs add island to explore; outfits
   change how you look. No stat boosts, no revive bundles, no way to pay past a
   fight.
2. **Everything is a one-time purchase at a stated price.** No premium currency,
   no randomised rewards, no timers, nothing that expires — which also keeps the
   listing clear of loot-box disclosure rules.

Shells are earned by playing and buy some outfits; they are never sold for money.
Rewarded video appears in exactly one place — an opt-in *Stand Again* after a
defeat. There are no interstitials.

Billing and ads sit behind small interfaces (`src/store/`) that detect their
native runtimes at load. The web build therefore ships **no billing or ad SDK at
all**, and falls back to a clearly-labelled simulation so the shop can be
developed and demoed in a browser.

## Android

```bash
npm run android:sync     # build the web app and copy it into android/
npm run android:icons    # regenerate launcher + store icons from the game's art
npm run android:bundle   # signed .aab for Play
npm run android:open     # open the project in Android Studio
```

The full release checklist — signing, product IDs, receipt validation, Data
Safety, content rating — is in **[docs/PLAY_STORE.md](docs/PLAY_STORE.md)**.
Read the caveat at the top of it: the billing and ad paths have not been run
against a real Play account.

## Assets

Every visual and every sound is **generated in code at runtime**. There are no
binary art assets in this repository, and the whole game is ~100 kB of
JavaScript.

A drop-in pipeline replaces any of it with real artwork, with no code change:

```bash
# 1. Put a file at the path assets/asset-registry.json declares for that slot
npm run assets:audit    # index it
npm run assets:qc       # check dimensions, frame counts, stray files
npm run dev             # the game now uses your file
```

Open `/preview.html` to see every asset at 3×. Details in
**[docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md)**; the rules everything
follows are in **[docs/STYLE_GUIDE.md](docs/STYLE_GUIDE.md)**.

## Testing

```bash
npm run typecheck
npm run test:e2e         # builds, serves itself, and plays the game
```

`test:e2e` boots the build in a phone-sized browser and plays it the way a
player would — clears a level, gathers a quota, fights the commander, runs
endless, buys an expansion in the shop and checks it survives a reload —
asserting real game state at each step rather than comparing pixels. Set
`SHOT_DIR=shots` to also capture screenshots (useful for store listings).

## Layout

```
src/
├── art/          palette, drawing primitives, sprite generators, asset loader
├── core/         viewport, input, audio, RNG
├── game/         arenas, levels, entities, combat, progression, orchestrator
├── store/        catalogue, billing adapters, rewarded ads
└── ui/           HUD, touch controls, menus, overlays
android/          Capacitor Android shell
assets/           the asset library and its registry
scripts/          asset audit, asset QC, icon generation, end-to-end playthrough
store-assets/     generated Play listing icon and feature graphic
```

## About the setting

The story is a fantasy. It takes inspiration from Caribbean landscape, materials
and craft, and tells a fictional story about defending an island — it does not
present itself as history, and it is not a reconstruction of Taíno life.

Concretely: place names are geographic rather than sacred; the player's ability
is the *Turning Wind* rather than being named for a real deity; ceremonial motifs
are invented rather than copied from surviving artefacts; and the expedition's
leader is "the Admiral", drawn as a stylised game antagonist rather than a
portrait of a specific person.
