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

The Android project still carries the previous game's name and icons and has not been updated yet.
