# Art Style Guide

The rules every asset in this game follows. They are enforced in code where possible —
`src/art/palette.ts` holds the palette and `src/art/draw.ts` holds the outline and lighting
primitives — so an asset that uses the shared helpers is consistent by construction.

## The one-line version

Polished, stylised, warm 2D art with a single uniform outline, one light direction, and silhouettes
that stay readable at 32 pixels on a phone.

## Palette

Two opposed colour families do most of the storytelling work:

| Family | Character | Used for |
|---|---|---|
| **Island** | Warm, saturated, organic | Jungle greens, sand, clay, wood, gold, spirit teal |
| **Expedition** | Cold, desaturated, metallic | Steel, slate blue, deep crimson |

A player glancing at a crowded screen should be able to tell friend from foe on colour temperature
alone, before resolving any detail. Never tint an island asset with the expedition family or the
reverse — that contrast is the game's clearest read.

The full palette is `PALETTE` in `src/art/palette.ts`. Take colours from there; do not introduce
new literals in asset code.

## Line and light

- **Outline:** one colour (`PALETTE.outline`, `#2a1d18`), one pixel, around the *outside* of each
  asset only. Use `withOutline()`, which stamps the finished silhouette at eight offsets. Stroking
  individual shapes draws lines *inside* the artwork wherever parts overlap, and looks noisy.
- **Light:** always from the upper left (`LIGHT`). Highlights go on the top-left face, shadows on
  the bottom-right. `limb()` and `ellipse()` apply this for you.
- **Shadows:** never bake a drop shadow into a sprite. The game draws contact shadows itself, so
  they stay consistent and react to the ground.
- **Effects are the exception:** VFX are drawn *without* an outline, because a contour makes light
  read as a solid object. They compensate with high value contrast instead.

## Proportions

Characters are drawn in a 32×40 frame, standing on a common ground line so that a child and a
plated soldier line up correctly.

- The head is roughly 40% of visible height. This is deliberate: a large head is what makes a
  32-pixel character readable on a phone, and everything else follows from it.
- Faces carry two eye pixels and nothing else. More detail turns to mud at 1× zoom.
- Silhouette does the identification work: the player has a feathered band and a pale club, the
  soldier a crested helmet and plate, the crossbowman a wide horizontal weapon.

Every character comes out of one parameterised builder (`buildCharacter`). Add a cast member by
adding a `CharacterLook`, not by writing new drawing code — that is what keeps the cast coherent.

## Animation

| Animation | Frames | Loops |
|---|---|---|
| idle | 4 | yes |
| walk | 8 | yes |
| attack | 6 | no |
| hurt | 4 | no |
| death | 6 | no |
| victory | 6 | no |

Three directions are drawn — `down`, `side`, `up` — and `side` faces right; the game mirrors it for
left. Frames are packed left to right in one horizontal strip.

## Environment

- Ground tiles are exactly 32×32 and must tile seamlessly on all four edges. Keep decoration inset
  from the edges.
- Three variants per ground type, chosen per tile, to break up repetition.
- Props are anchored bottom-centre and sort against characters by that baseline.
- **Avoid regular patterns in ground rules.** A modulo expression like `(tx * 7 + ty * 13) % 11`
  lays down a visible diagonal lattice that reads as a tiling bug. Use the smooth summed-sine
  helpers in `src/game/areas.ts` (`meander`, `patch`) instead — and offset both edges of a path by
  the *same* value, or its width will pulse and it will break into disconnected blocks.

## UI

- Touch targets are at least 44pt, sized from the shorter screen dimension so they stay comfortable
  in portrait and landscape.
- Panels use `PALETTE.uiPanel` with a translucent sand edge; text is `PALETTE.uiText` with a dark
  halo wherever it sits over the world.
- Control glyphs are drawn as vectors, not sprites, so they stay crisp at any pixel density.
- Respect the safe-area insets. The `Viewport` reads them for you.

## Type

The UI uses the system sans stack for readability on every device. A display face for titles can be
dropped into `assets/fonts/` when one is chosen; keep it to one display face and one UI face, and
prioritise legibility over character.

## Cultural handling

Draw inspiration from Caribbean landscape, natural materials and craft. Keep ceremonial motifs
invented rather than copied from surviving artefacts — the carved stones in the sacred glade use an
abstract spiral of our own for exactly this reason. No caricature, and no claim of historical
reconstruction.
