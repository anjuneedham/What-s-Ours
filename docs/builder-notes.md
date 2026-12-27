# Builder notes

For whoever builds next: where things are, how to test, what is left.

## Where things are

- `src/game/cast.ts`: the register, 78 people. `src/game/people.ts`: one body each, walking in and out, memory (`g.people`).
- `src/game/village.ts`, `src/game/towns.ts`: the first settlement, on the river bend. `plan()` gives everybody a round for the hour, season and weather; `join()` holds the short jobs the player can do. It runs at home from chapter 9, and at the far places that have an entry in `camps.ts`.
- `src/game/camps.ts`: everything about the far places' daily round (Charysh, Teletskoye, Kurai, Yenisei, Baikal here; Belukha, Chara, Lena, Batagay, Putorana in `camps-north.ts`, same shape): where things stand, each piece of work and what the player does in it, who does what in each part of the day, what they say, and the one thing there is to find out. It is data; the code that runs it is in `village.ts` under "the far places". See "Camps" below.
- `src/game/journeys.ts`: the ten far places. All ten have an entry in `CAMPS`. `gather()` draws the tents of a camp in one go.
- `src/game/habits.ts`: what the hare, marmots, fox, beavers, ducks and geese do, and where ibex and bison live and how they behave. `HOMES` says who lives where; `settle()` finds the spot, the same one every time. See "Animals with a habit" below.
- `src/actors/small.ts`: the bodies of the small ones, and nothing else. A whole family is one mesh, so one draw call, without a shadow. To replace a model, keep `Litter` (`set`, `hide`, `tick`) and `LittlePose`. Ibex and bison are ordinary kinds in `beast.ts`.
- `src/game/his.ts`: "His Side", five chapters as Neander. It plays the parts in `src/net/own.ts` in a copy of the save, moves Denny by script, and writes the five endings. `story.open()` calls `his.leave()`, which gives the real save back, so anything new that starts a chapter must go through `story.open()`.
- `src/game/gap.ts`: the voice in the western gap, and the limit on walking (`edge()`, used by `hunter.ts`). The ground is in `src/world/gap.ts`.
- `story.more('meat', ...)` looks after a carcass that something else has eaten (`story.lost`). Use it, not a loop of your own.
- `bodyGeo(base, drift, seed)` in `src/actors/people.ts` gives each person their own nose, jaw, chin and cheeks. Seeds under 40 are Denny and Neander, and are left alone.

## Camps

- A person's day is `days[i]`, seven entries: dawn, morning, midday, afternoon, late, evening, night. `'a|b'` takes turns by the day. The words are keys of `works`, or one of `eat rest sleep hunt fire`. `since[i]` replaces it after the secret has been found.
- A piece of work is a place, a way of doing it (`how`, see `labour()`), and a way for the player to join in (`play`, see `toil()`): `beat` press in time, `wait` for a fish or a seal, `fetch` carry something, `still` keep still beside somebody, `tour` go round several points or people. No `play`: the player can only sit down with them.
- A secret is a list of `clues`, found in order. `hours` limits the time of day, `w` means only while they are doing that work, `later` means not on the same day as the one before. The last hint is said once in each part of the day. Progress is `Mem.know` and `Mem.kd` in `save.towns`, both optional.
- Every visit counts as a new day for the camp (`B.d++` in `far()`), so leaving and coming back always works. "Stay here until" at the fire (`twstay`) moves on to the next part of the day behind black.
- **The story comes first.** A trip part that needs the people at their fire is marked `camp: true` in `shapes.ts`. `village.call()` then stops all work and walks them home, and `village.loose()` lets them go afterwards. A new part that uses `trip.kin()` must have the flag, or two pieces of code will be moving the same people.
- Before the people have been met, they work but cannot be spoken to.
- `up` and `height()` are for standing on a rock. They move the model, not the ground, so nobody else can stand there.
- To add a sixth place: one entry in `CAMPS`. Check with a run through all the hours that everybody reaches their spot. `out()` looks for level, dry ground; the walk to the water at Teletskoye is 130 m, and takes most of an hour of the game.

## Rules that are easy to break

- Nobody appears or disappears within 140 m in view. Bring people with `people.go`, send them off with `people.leave`; `people.gone` only behind black.
- New save fields are optional, with a default. Backup codes go through `cleanSave` in `src/net/pack.ts`, which drops any field it does not know; it still drops `people`, `towns`, `road`, `ties` and `hurt`.
- On the low setting, every place stays under 200 draw calls and 1.1 million triangles. The settlement is the tightest, at 189.
- `village.with()` puts the day's goal back after a job. If you set goals from a job, use the village's own `goal()`.

## Testing

- `npx tsc --noEmit`, then `npm run build:single`. Test the built file; do not edit `src` while a dev server test is running.
- Whole game: `CHROMIUM=<headless shell> LIMIT=3000 node scripts/playtest.cjs thorough <existing folder> > log`, then `python3 scripts/playtest_sum.py <folder>`. It includes the people check (`scripts/people_check.js`), which must show 0 for appear, vanish, jump, cutjump, twice and nobody. `quick` is the hurried player.
- The bot does not play "His Side" or walk into the gap by itself. Drive them with `game.story.his.play(0 | 1 | 6 | 15 | 22)` and by walking the points in `src/world/gap.ts`.
- `scripts/coop_test.cjs own` covers the co-op use of `src/net/own.ts`.

## Animals with a habit

- Marmots whistle at whatever is coming (hunter within 58 m, person within about 21 m). A hunter that was creeping up gives up its surprise. Ducks and geese go up when somebody comes and come down on other water. A beaver slaps and dives; its peeled sticks are 3 dry wood, and sitting still brings one more load. A hare runs in a ring and comes back if nobody moves from its place. A fox that is followed at a walk leads to buried meat, once a visit, and goes to anything dead. Ibex flee uphill, hear badly from above and well from below. Bison stand in a line: hunters stay away from it, and only being hurt makes them run.
- They speak, and write notes, only in free roam (`g.wild`). No chapter uses them.
- `habits.places` and `habits.log` are for tests. Marmots, ducks and geese at home are away in the cold part of the year.
- Ibex and bison must live within 0.7 of `LIMIT` from the middle, because fleeing animals turn back at 0.82.

## Next

1. Better bodies for the new animals (`src/actors/small.ts`, and `bison` and `ibex` in `beast.ts`). The ones there now are simple stand-ins.
2. The dunes at the Chara camp are drawn, not walked on: the ground under them is still flat, so sliding down is only a walk between two places. It needs real dunes in the terrain.
3. The leads' own year at home: work that changes with the season and leaves something behind.
