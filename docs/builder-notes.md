# Builder notes

For whoever builds next: where things are, how to test, what is left.

## Where things are

- `src/game/cast.ts`: the register, 78 people. `src/game/people.ts`: one body each, walking in and out, memory (`g.people`).
- `src/game/village.ts`, `src/game/towns.ts`: the first settlement, on the river bend. `plan()` gives everybody a round for the hour, season and weather; `join()` holds the short jobs the player can do. It only runs at home, from chapter 9.
- `src/game/journeys.ts`: the ten far places. Camp people there only sit at their fires.
- `src/game/his.ts`: "His Side", five chapters as Neander. It plays the parts in `src/net/own.ts` in a copy of the save, moves Denny by script, and writes the five endings. `story.open()` calls `his.leave()`, which gives the real save back, so anything new that starts a chapter must go through `story.open()`.
- `src/game/gap.ts`: the voice in the western gap, and the limit on walking (`edge()`, used by `hunter.ts`). The ground is in `src/world/gap.ts`.
- `story.more('meat', ...)` looks after a carcass that something else has eaten (`story.lost`). Use it, not a loop of your own.
- `bodyGeo(base, drift, seed)` in `src/actors/people.ts` gives each person their own nose, jaw, chin and cheeks. Seeds under 40 are Denny and Neander, and are left alone.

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

1. A daily round for camp people in at least three far places, using the village code. Needs a `TOWNS` entry for each, and `village.with()` and `plan()` freed from the bend.
2. New animals, on the bodies there are where possible.
3. The leads' own year at home: work that changes with the season and leaves something behind.
