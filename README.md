# Denny & Neander

A third-person survival RPG set in Siberia about 400,000 years ago. Two kinds of human, one cave, and no words yet.

**The story.** Thirty chapters follow Denny and Neander from fourteen to seventeen. Between many of them there is a free day in the valley. After that, *the long road*: ten real places across Siberia, following the marks Denny's mother left. Each place has a high point, six marks, a people to meet, something that happens nowhere else, a beast, a night, six hidden things, eight waymarks and one old animal with a name.

- `npm run dev` plays the game. `viewer.html` shows single models.
- `npm run build:single` makes `dist-single/denny-and-neander.html`, one file that plays offline.
- `scripts/bot.js` plays through the real inputs, for testing.

| Where | What |
| --- | --- |
| `src/game/acts.ts`, `days.ts` | chapters, and the days between them |
| `src/game/lands.ts`, `journeys.ts` | the ten places: words, and the code that lays them out on the ground |
| `src/world/regions.ts`, `src/world/data/relief.json` | real relief for each place |
| `src/actors/people.ts`, `src/actors/data` | the four base bodies everyone is made from |
| `scripts/bake` | how the relief, map and bodies were made |

## What is real

Each place is about 1.2 game kilometres across, made from measured heights of the real location. Distances are squeezed and heights are scaled so that it can be walked. It is **today's** relief: 400,000 years ago rivers and ice lay elsewhere, and nobody can map them exactly. The wall of mountains around each place is invented, as the edge of the map. Planting, seasons and colours are ours.

The people are invented. The real "Denny" (Denisova 11) had a Neanderthal mother and a Denisovan father and lived roughly 90,000 years ago; the story turns that round and says so in the game. The "What is known" pages separate evidence from invention.

## Sources and credits

- Elevation: [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), built from SRTM and GMTED2010 (courtesy of the U.S. Geological Survey), ETOPO1 (U.S. National Oceanic and Atmospheric Administration) and ArcticDEM (DEMs provided by the Polar Geospatial Center under NSF-OPP awards 1043681, 1559691 and 1542736).
- Coasts, rivers and lakes on the map: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Base human bodies, skin and hair textures: [MakeHuman](http://www.makehumancommunity.org/) assets, CC0, reshaped for this game.
- Land in the game (`src/world/data`): rock, turf, fallen leaves, bark and clouds are made from [Poly Haven](https://polyhaven.com/) files, all CC0: `cliff_side`, `rock_face_03`, `grass_ground`, `forest_leaves_02`, `japanese_cedar_bark` and the sky `kloofendal_48d_partly_cloudy_puresky`, shrunk and reduced to brightness and slope. The cliffs, trees, bushes and grass are our own, and so are the far mountains (worn down by a small erosion program, `scripts/look/mountains.mjs`), the water, the ice and the standing rocks.
- Look test (`look.html`, `src/look`): rock, moss, bark and sky are made from [Poly Haven](https://polyhaven.com/) files, all CC0: `cliff_side`, `rock_face_03`, `mossy_rock`, `japanese_cedar_bark` and the sky `champagne_castle_1`, shrunk and recoloured. The wolf, the cliff, Denny's clothes and hair are our own, sculpted by the scripts in `scripts/blender` with [Blender](https://www.blender.org/) 5.2; Denny's head and hands start from the MakeHuman base above.

## The look test

One scene in a possible new style, on a page of its own; the game itself is unchanged. `npm run build:look` writes `dist-look/look-test.html`, a single offline file. In development, open `/look.html`. Options: `?look=now|new`, `?view=scene|figure|face|wolf|head|cliff`, `?quality=low|medium|high`.

`scripts/blender`: `kit.py` (noise, meshes, baking, saving), `flesh.py` (sculpting bodies from soft shapes, skinning, unwrapping), `people_kit.py` (the human base), `move.py` (animation with planted feet) and `pack.py` (the file format) are shared. One script makes each thing: `cliff.py`, `surfaces.py`, `wolf.py` then `wolf_move.py`, `denny.py` then `denny_move.py`. Set `TMP_OUT` to a scratch folder.

The Android project still carries the previous game's name and icons and has not been updated yet.
