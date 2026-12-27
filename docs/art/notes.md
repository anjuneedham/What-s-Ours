# Art notes: the new look

Where things stand, for whoever carries on. The owner approved the test scene and asked for the warm colours back (done).

## Done
- Test scene `look.html`: rock wall, light, wolf, Denny, warm autumn. The game itself still draws the old look.
- West gap in the home valley: `src/world/gap.ts` (centre line `GAP`, `gapAt`, `cut`). It changes only the real ground (`home`), never `home0`, so no tree moves.
- Denny's face, small remodel: `denny-face-remodel.jpg`. Hair, plait root and resting stance fixed with it.
- Neander's face at 14: `neander-face.jpg`. **Waiting for the owner to approve it.** Do not build the ages (15, 16, 17) before that. He is only in the look test; the game still uses the old models.

## Making a model
Blender's Python is `/opt/blend/v/bin/python`; nothing else may be installed. Photographs (Poly Haven, CC0) are in `/home/user/art-src/polyhaven`; do not use rock_wall_08, and use snow_field_aerial for snow.
From `scripts/blender`, with `TMP_OUT` set to a scratch folder:
- Denny: `python denny.py` (about 5 min), then `python denny_move.py`. Both are needed. `python denny_head.py` alone shows only the head (40 s).
- Neander: the same two scripts with `WHO=neander` in front. `python neander_head.py` alone shows only the head (30 s). He is her base and her clothes, changed: `neander_head.py` holds the skull, ridge, nose, chin, freckles and colours (`TINT`, which `denny_head.py` defines), `neander_hair.py` the hair, `fit()` in `denny.py` the broad chest and short limbs, `DYE` his darker hides. Denny's hair is in `denny_hair.py`.
- Wolf: `wolf.py`, then `wolf_move.py`. Rock wall: `cliff.py`. Tiling rock, bark, sky: `surfaces.py`.
- `FAST=1` is a quick low-quality run; `LOOK=1 FAST=1 python denny.py` writes clay pictures to `TMP_OUT`.
Results go to `src/look/data` and are read by `src/look/rig.ts`.

Face settings, all in `denny_head.py`: `GROW` eye size (1 is the base), `LONG` lower-face length (negative is longer), `hairline()`, `by` and `hh` in `paint()` for the brows, `FACES` for expressions. Hair strands and the plait are in `denny_hair.py`; `TIE` is where the plait starts and must stay on the skull.

## Looking at it
Start Vite (`npx vite`, or set `URL`). `PW` is the path of a Playwright whose browser is installed (here `/opt/node-tools/node_modules/playwright/index.js`; the one in node_modules has none).
- `node scripts/look/shots.cjs new,now scene,figure,face,wolf,head,cliff 1600 900`: before and after, with draw calls and triangles. About a minute a picture.
- `pair.cjs NAME`: Denny and Neander side by side from three sides; `NEAR=1` him alone, `BALD=1` without hair (hair shadows can make a good ridge look like a swelling, so check both).
- `face.cjs NAME`: Denny from front, three-quarter and side. `cost.cjs`: cost at Low, Medium and High. `tri.cjs`: what costs most. `gap.cjs`: height, slope and width of the west gap. `off.cjs FILES` (absolute paths): do the built files open offline.
- Builds: `npm run build:look` and `npm run build:single`.

## Budgets
- Any place on Low: under 200 draw calls and 1.1M triangles, camps included. Land alone on Low: under 90 calls and 550k, to leave room for 18 people and a herd.
- Now, test scene: Low 60 calls / 751k, Medium 61 / 952k, High 61 / 1,096k. The old game draws about 57 / 821k in the same view.
- App up to about 25 MB. Look test 10.2 MB, single-file game 8.3 MB. Frame rate on a phone has not been measured for the new look.

## The land in the game
Done: all eleven places. Pictures `land-*.jpg` and `water.jpg`, old above new from the same camera.

Where things are (all in `src/world`):
- `look.ts`: `DONE` is the list of converted places; `isNew()` asks for the current one; `TONES` holds each season's colours and `OWN` what a place changes: colours, stone, snow depth, `bare` (snow blown off), `till` (loose stones), `rise` (light crests, dark hollows), flowers, air (`top hor sun clear`), water (`deep shoal`). Read them through `own()` and `tones()`. The menu has "Picture: low/medium/high" (phones start on low) and "Look: new/old", kept in `dn-look`.
- `terrain.ts`: `H` is walked on, `V` is drawn. They are the same wherever anyone can get to; past the edge of open places `V` drops the old wall so the land runs on. Use `bed()`/`ground()` for feet, `seen()` for anything drawn or for the camera.
- `far.ts`: `BACK` says for each place how high, how far, how gentle and on which side the mountains stand, whether it is open, and where a big river or lake is cut (`cut`). `openUp()` finds the reachable ground. The mountains are one eroded tile (`data/mount.*`) used at different places and scales.
- `water.ts`: new water and ice, and the old water word for word. `fillWater()` picks. Height and depth are not touched.
- `pillars.ts`: standing rock for Yenisei, Lena and Baikal. Big ones only where nobody can walk; small ones take the place and the collision of a boulder that was there.
- `land.ts`: ground shader (sand ripples, the Batagay slump, stepped far basalt), `cover` (a map of shade, fallen leaves and worn earth that trees, bushes and camps paint into), `cliffs()`, a ring of rock just outside where people can walk (`RING` thins it or leaves it out; it leaves the west gap alone), and `FALLS`, the pieces of the ring with a waterfall.
- `grow.ts`: trees, bushes, leaves painted at load, grass, loose stones, and `Stand`, which decides for each plant whether it is a full tree, a plain one or a flat picture (`far.webp`). Distances are the three numbers (low, medium, high) in `shapes()` in `flora.ts`.
- `sky.ts`: `DAY2`, `DUSK2` and the photographed clouds; the place's own air is mixed into the day only. Storms still use the old painted cloud.

Looking and checking: `scripts/look/land.cjs` (see the top of the file). Restart Vite first and do not edit while it runs: after an edit the page reloads, or the script and the game hold two copies of a module and the picture is wrong. `SWEEP=land` and `SWEEP=all` give the worst of 200 views of the land without people; `scripts/look/full.cjs` measures a journey with its people, Denny, Neander and the animals. Then the test bot.

Remaking the files: `scripts/look/photos.py` (photo textures), `scripts/blender/cliff_far.py` (cliffs), `scripts/look/far.cjs` then `far.py` (flat trees; run again after any change to tree shapes or leaves), `STEPS=150 node scripts/look/mountains.mjs OUT.raw` then `python3 scripts/look/mountains.py OUT.raw` (mountains, under a minute).

Measured, land alone, worst of 200 views, calls / thousand triangles:

| place | Low | High |
|---|---|---|
| home | 63 / 436 | 86 / 759 |
| charysh | 63 / 430 | 70 / 801 |
| teletskoye | 64 / 419 | 74 / 731 |
| kurai | 39 / 377 | 45 / 633 |
| belukha | 71 / 446 | 79 / 791 |
| yenisei | 54 / 432 | 62 / 864 |
| baikal | 42 / 364 | 58 / 616 |
| chara | 43 / 394 | 50 / 690 |
| lena | 49 / 458 | 60 / 880 |
| batagay | 41 / 381 | 46 / 678 |
| putorana | 67 / 441 | 74 / 745 |

A journey with 3 to 6 people at their fire, Denny, Neander and nine animals, worst of 16 views: Low at most 193 calls (Lena) and 1,031k triangles (Putorana); High 240 and 1,353k.

Still weak: at Lena the pillars stand on a bluff over the plain, with the great river behind it, not at the water's edge; the Batagay slump is painted on gentle ground, so its ice wall is only as high as the real slope there; waterfalls are thin and seen from far off; the mountains share one tile, so a sharp eye may find the same peak in two places; Yenisei has fewer pillars in sight from the river than it should; a birch or larch changes shape a little when it turns from tree to picture; frame rate on a real phone has not been measured.

Rules that still hold: `flora.ts` placement is one long random sequence, so never add or remove a call to `r()`. Feet use `bed()`, the drawn triangle, so the ground mesh must stay as it is.

## Next: the leads in the game
- Triangles now, before any lighter version: Neander 54k without fur (skin 15.5k, clothes 16.1k, solid hair 5.2k, loose hair 17.2k), and more for each layer of fur. The limit on Low is 12k and 4 draw calls, so skin, clothes and loose hair all need lighter copies.
- His clothes are hers let out and dyed, and still read too light. The game's own words for him (`NW` in `src/actors/human.ts`): dark, heavy, buttoned up to the ears.
- Denny's loose locks before the ear and her front hair edge still need softening (the locks loop and `the soft edge` in `denny_hair.py`).

## Later steps
- Denny and Neander at each age, every action the game has (throw, jab, roll, jump, swim, raft, sit, carry, crouch, down, reach, point, torch). Build ages from this face. Always modest clothes.
- Wolf, mammoths, then the other animals.
- People: `src/game/cast.ts` (78 people), `src/game/people.ts`, `src/actors/light.ts`. They need different builds, ages, faces, hair and clothing shapes that read at 30 m, real child proportions, old people who stand old, Haro's one white eye, and better hands and seated legs. Shared bodies are fine, shared faces are not.
