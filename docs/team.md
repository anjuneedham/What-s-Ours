# Team brief

The owner has played the game end to end. Verdict: **it needs more content**, more beautiful characters and world, a more intriguing story, real music, and a plan for single and multiplayer.

## The game
Third-person survival RPG, Siberia, about 400,000 years ago. Denny (Denisovan, Neanderthal father, lives in Denisova Cave) and Neander (Neanderthal, met while his people migrate) grow from 14 to 17 over 30 chapters: a beast, a first spear, a first language, a moose hunt, watching others fail against a mammoth, failing themselves, trying again, a wounded wolf. Then "the long road": ten real places in Siberia. Browser now, Play Store later. Read `README.md`, then the code.

## Baseline, measured by one bot playthrough of the built file (2026-12-26)

| | Thorough | Straight through |
| --- | --- | --- |
| 30 chapters | 54 min | 42 min |
| 22 free days | 70 min | 64 min |
| 10 places | 242 min | 116 min |
| 10 old animals | 71 min | 63 min |
| **Whole game** | **about 7.3 h** | **4.8 h** |

- About 70% of the time is walking, and a third or more of all time is walking with nothing new for 30 seconds or longer.
- Fighting is only 4 to 7% of the time.
- The chapters, which are the heart of the game, average under two minutes each. The ten places all follow the same nine steps.
- The bot never gets lost. A person takes longer, but longer because lost is not content.

Aim for hours that are *worth playing*, never padding: no longer walks, no higher counts, no slower timers. Repeat with `npm run build:single`, `node scripts/playtest.cjs thorough /some/dir`, `python3 scripts/playtest_sum.py /some/dir`.

## Fixed rules
- Denny and Neander are 14 to 17: friendship only, no romance or sexual content, always modestly dressed. No gore.
- Historical claims are sourced, and invention is labelled as invention. The real Denny (Denisova 11) had a Neanderthal mother and Denisovan father and lived about 90,000 years ago; the owner's reversed version stays, and the game says so.
- Phones matter: about 200 draw calls and 1.1 M triangles at most in a view, one offline HTML file, currently 4.6 MB.
- Old saves must keep loading.
- No new third-party downloads, installs, paid generation or external services. Never put the owner's name or email in files or requests.

## Who owns which files
| Role | Owns |
| --- | --- |
| Research | `docs/research.md` |
| Build | new gameplay: `src/game/game.ts`, `journeys.ts`, `state.ts`, `src/actors/animal.ts`, `hunter.ts`, new files in `src/game` |
| World and characters | `src/actors/human.ts`, `people.ts`, `beast.ts`, `mold.ts`, `src/actors/data`, `src/world`, `scripts/bake` |
| Story | `src/game/acts.ts`, `chapters.ts`, `days.ts`, `lands.ts`, `words.ts`, `docs/story.md` |
| Music | `src/core/audio.ts`, new files in `src/audio`, `docs/music.md` |
| Single and multiplayer | `docs/multiplayer.md`, new files in `src/net` |

If you need a change in someone else's file, keep it to a few lines and list it in your report.
