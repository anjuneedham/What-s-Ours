# Builder notes

For whoever builds next: where things are, how to test, what is left.

## Where things are

- `src/game/cast.ts`: the register, 78 people. `src/game/people.ts`: one body each, walking in and out, memory (`g.people`).
- `src/game/village.ts`, `src/game/towns.ts`: the first settlement, on the river bend. `plan()` gives everybody a round for the hour, season and weather; `join()` holds the short jobs the player can do. It runs at home from chapter 9, and at the far places that have an entry in `camps.ts`.
- `src/game/camps.ts`: everything about the five far places that have a daily round (Charysh, Teletskoye, Kurai, Yenisei, Baikal): where things stand, each piece of work and what the player does in it, who does what in each part of the day, what they say, and the one thing there is to find out. It is data; the code that runs it is in `village.ts` under "the far places". See "Camps" below.
- `src/game/journeys.ts`: the ten far places. At the five without an entry in `camps.ts` (Chara, Belukha, Lena, Batagay, Putorana), camp people still only sit at their fires.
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

## Next

1. New animals: hare, marmot, fox, beaver, ibex or argali, bison, ducks or geese. Each needs a habit the player can read and use, not only something to hunt: marmots whistle before a hunter comes, ducks go up when somebody is behind the reeds, a fox follows the wolf for what is left. Nothing has been started.
   - Behaviour is in `src/actors/animal.ts` (`Brain`: what it is doing; `prey` runs from people and from anything that hunts). Bodies, sizes and speeds are in `src/actors/beast.ts` (`Kind`, `STATS`). Who lives where, and when more of them come, is in `src/game/life.ts` and `wilds()` in `game.ts`, which drops animals more than 220 m away and brings new ones out of sight.
   - An artist will replace the models: keep a habit in its own file, reading only `kind`, `pos` and `mode`, and keep the body in `beast.ts`.
   - Each animal costs one to three draw calls. Kurai already has four horses that live by the camp (`herd()` in `village.ts`).
   - Say in `NOTES` (`state.ts`) what is known and what is a guess. Marmot, hare, fox, beaver, bison and argali or ibex are all known from north or central Asia in the broad period; exact species and places this early are uncertain.
2. The same daily round for the other five places.
3. The leads' own year at home: work that changes with the season and leaves something behind.
