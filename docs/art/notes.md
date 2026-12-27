# Art notes: the new look

Where things stand, for whoever carries on. The owner approved the test scene and asked for the warm colours back (done).

## Done
- Test scene `look.html`: rock wall, light, wolf, Denny, warm autumn. The game itself still draws the old look.
- West gap in the home valley: `src/world/gap.ts` (centre line `GAP`, `gapAt`, `cut`). It changes only the real ground (`home`), never `home0`, so no tree moves.
- Denny's face, small remodel: `denny-face-remodel.jpg`. Hair, plait root and resting stance fixed with it.

## Making a model
Blender's Python is `/opt/blend/v/bin/python`; nothing else may be installed. Photographs (Poly Haven, CC0) are in `/home/user/art-src/polyhaven`; do not use rock_wall_08, and use snow_field_aerial for snow.
From `scripts/blender`, with `TMP_OUT` set to a scratch folder:
- Denny: `python denny.py` (about 5 min), then `python denny_move.py`. Both are needed. `python denny_head.py` alone shows only the head (40 s).
- Wolf: `wolf.py`, then `wolf_move.py`. Rock wall: `cliff.py`. Tiling rock, bark, sky: `surfaces.py`.
- `FAST=1` is a quick low-quality run; `LOOK=1 FAST=1 python denny.py` writes clay pictures to `TMP_OUT`.
Results go to `src/look/data` and are read by `src/look/rig.ts`.

Face settings, all in `denny_head.py`: `GROW` eye size (1 is the base), `LONG` lower-face length (negative is longer), `hairline()`, `by` and `hh` in `paint()` for the brows, `FACES` for expressions. Hair strands and the plait are at the end of `denny.py`; `TIE` is where the plait starts and must stay on the skull.

## Looking at it
Start Vite (`npx vite`, or set `URL`). `PW` is the path of a Playwright whose browser is installed (here `/opt/node-tools/node_modules/playwright/index.js`; the one in node_modules has none).
- `node scripts/look/shots.cjs new,now scene,figure,face,wolf,head,cliff 1600 900`: before and after, with draw calls and triangles. About a minute a picture.
- `face.cjs NAME`: Denny from front, three-quarter and side. `cost.cjs`: cost at Low, Medium and High. `tri.cjs`: what costs most. `gap.cjs`: height, slope and width of the west gap. `off.cjs FILES` (absolute paths): do the built files open offline.
- Builds: `npm run build:look` and `npm run build:single`.

## Budgets
- Any place on Low: under 200 draw calls and 1.1M triangles, camps included. Land alone on Low: under 90 calls and 650k, to leave room for 18 people and a herd.
- Now, test scene: Low 60 calls / 751k, Medium 61 / 952k, High 61 / 1,096k. The old game draws about 57 / 821k in the same view.
- App up to about 25 MB. Look test 10.2 MB, single-file game 5.2 MB. Frame rate on a phone has not been measured for the new look.

## Next: the land
1. Home valley, then the ten places, starting with `charysh` and `teletskoye`; hand back with pictures after those.
2. Colour: the test ground is too pale and even. It needs deeper brown-gold with dark patches, tall grass in clumps near the camera, earth, moss and dead leaves under trees, shade under trees, a real blue sky with cloud. Less snow in autumn at valley height; keep it for high ground and winter.
3. Keep a switch to the old look until the test bot passes on the new one. Each place has its own colours per season.

What I learned reading the code, to save time:
- `terrain.ts`: `earth()` is the ground shader and `heightTexture()` feeds the grass. The grid is 256 x 256, 131k triangles, 2.7 m a square at home and 5.3 m elsewhere. Feet use `bed()`, the drawn triangle, so new ground must keep that mesh or change both.
- `flora.ts`: placement is one long random sequence. Never add or remove a call to `r()`, or every tree and hiding place moves. Swap only the shapes and materials in `def(...)`.
- Lambert materials (most of the game) ignore `scene.environment`; the game lights with a sun and a sky-and-ground light in `sky.ts`, which also does night and storm. Simplest plan: put the photographed rock into the ground shader under those lights, and improve the sky shader, instead of using the test scene's fixed sky.
- The rock wall model was made for the north side of the home valley (its foot is at z = -238, people can reach z = -256). In the game it needs moving back or a way to stop people walking into it. It has 46k triangles; make a lighter version for repeats.
- Grass blades with a single triangle at the tip save a third of the cost with no visible loss.

## Later steps
- Denny and Neander at each age, every action the game has (throw, jab, roll, jump, swim, raft, sit, carry, crouch, down, reach, point, torch). Build ages from this face. Always modest clothes.
- Wolf, mammoths, then the other animals.
- People: `src/game/cast.ts` (78 people), `src/game/people.ts`, `src/actors/light.ts`. They need different builds, ages, faces, hair and clothing shapes that read at 30 m, real child proportions, old people who stand old, Haro's one white eye, and better hands and seated legs. Shared bodies are fine, shared faces are not.
