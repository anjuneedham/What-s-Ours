# Denny & Neander

A third-person survival RPG set in Siberia about 400,000 years ago. Two kinds of human, one cave, and no words yet.

Thirty chapters follow Denny and Neander from fourteen to seventeen. All thirty are written; `READY` in `src/game/chapters.ts` says how many have been played through and checked, and shared builds stop there.

- `npm run dev` plays the game with every chapter unlocked in code. `viewer.html` shows single models.
- `npm run build:single` makes `dist-single/denny-and-neander.html`, one file that plays offline.
- `scripts/bot.js` plays through the real inputs, for testing.

`src/game/acts.ts` holds the chapters, `src/game/story.ts` the tools they are written with, `src/actors` the people and animals, `src/world` the valley.

The Android project still carries the previous game's name and icons and has not been updated yet.
