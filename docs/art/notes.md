# Art notes: the new look

Where things stand, for whoever carries on. The owner approved the test scene and asked for the warm colours back (done).

## Done
- Test scene `look.html`: rock wall, light, wolf, Denny, warm autumn. 
- West gap in the home valley: `src/world/gap.ts` (centre line `GAP`, `gapAt`, `cut`). It changes only the real ground (`home`), never `home0`, so no tree moves.
- Denny's face, small remodel: `denny-face-remodel.jpg`. Hair, plait root and resting stance fixed with it.
- Neander's face at 14: `neander-face.jpg`. The owner approved both faces; keep them.
- Both leads in the real game, at 14, 15, 16 and 17: `leads-ages.jpg`, `leads-actions.jpg`. See "The leads in the game".

## Making a model
Blender's Python is `/opt/blend/v/bin/python`; nothing else may be installed. Photographs (Poly Haven, CC0) are in `/home/user/art-src/polyhaven`; do not use rock_wall_08, and use snow_field_aerial for snow.
From `scripts/blender`, with `TMP_OUT` set to a scratch folder:
- Leads: `./leads.sh` makes both at every age (3 to 4 minutes each), `./leads.sh neander16` only that one; it ends with `scripts/look/light.mjs`, which writes the lighter copies and must always run after `denny_move.py`. By hand: `WHO=neander AGE=16 python denny.py`, then `denny_move.py` with the same two. The draped tunic is the same for all and is kept in `TMP_OUT/_tunic.npz`: delete it after changing the cut or the stance.
- `denny_head.py` is her face and `neander_head.py` his skull, ridge, nose, chin, freckles and colours (`TINT`); `older()` and `OLD` in the first, and the `OLD` line in the second, are what three years do. `denny_hair.py`, `neander_hair.py`: hair by year (`Y` is 0 to 3). `denny.py`: clothes by year (`DYE`, `PELT`, the hem in `tunic_paint`, the `edge` of the mantle, `TALL` boots), `slim()` his build, `ripen()` how the body grows. `python denny_head.py` alone shows only the head.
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

## The leads in the game
- `src/actors/lead.ts` builds one lead for one age and picture setting: skin with eyes, clothes, hair, fur, and a plain body for far off and for shadows. `src/actors/human.ts` moves them: the poses are the game's old ones, for everybody. Only for the leads: `stride` and `tread` put each foot on the ground and bend the leg to it (step length from the real speed over the ground), four skirt bones follow the thighs, `level` lays the spear where it should point, `feel` moves the face. "Look: old" brings the old models back at once.
- Models are made with the arms held away from the body. If the arms hang in the model, sleeve and tunic melt together and a raised arm pulls up a web.
- A year at a glance. Denny: 14 one plait, one shoulder in pale fur, a painted hem; 15 ochre on the cheeks, beads, red ties, points at the hem; 16 thick loose tail, paler fur, a line of ochre across the chest; 17 two plaits with bone rings, cream fur over both shoulders, tall boots. Neander: 14 dark and laced shut, collar to the ears; 15 longer hair, bands at the hem; 16 browner, tall boots, a thin plait; 17 long pelt down the back, ochre bands, two thin plaits, first beard. The moose cloak goes over any of them from chapter 13.
- Measured, each lead: Low 10.9k to 11.9k triangles in 4 calls, Medium 40k to 48k in 6, High 92k to 99k in 6; far off 2.1k to 2.5k in 1. `light.mjs` thins the cap of hair by itself, so that plaits never cost it; at 17 the clothes on Low give up a little to pay for plaits and long fur.
- Weak: on Low his locks are broad and flat close up; the fur edge on the shoulder is dark and patchy from very near; with arms high the sleeve can show through that edge; a planted foot still creeps 0.1 to 0.3 m a second.
- Checks: `scripts/look/leads.cjs` (see the top of the file): `acts` every action, `ages`, `faces`, `cost`, `feet`.

## Later steps
- Wolf, mammoths, then the other animals.
- People: `src/game/cast.ts` (78 people), `src/game/people.ts`, `src/actors/light.ts`. They need different builds, ages, faces, hair and clothing shapes that read at 30 m, real child proportions, old people who stand old, Haro's one white eye, and better hands and seated legs. Shared bodies are fine, shared faces are not.
