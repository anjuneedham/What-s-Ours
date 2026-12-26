# People: nobody is an extra

The owner's rule: **every person you can see matters, has a real model, and has an essence. People stay consistent. Nobody pops in or out.**

## 1. One register

Every person in the game has one entry, used everywhere they appear. No scene may make up an unnamed walker.

| Field | What it holds |
| --- | --- |
| Who | A stable id, a name or what Denny calls them, their group, their age and how it changes with the years |
| Body | Their own face, build, height, hair, skin, marks, clothes, one thing they always carry, how they walk, the pitch of their voice |
| Essence | What they want, what they fear, one habit you can see from a distance, one thing they would never do |
| Ties | Family, friends, who they are angry with and why |
| Day | Where they are and what they are doing at each hour, by season |
| Memory | What the leads did to them or for them, and what they did about it |

Test for "significant": watch somebody for one minute without speaking to them, and you can say one true thing about them that is true of nobody else. If not, they are cut or rewritten. **Fewer people, all real.**

## 2. They exist when you are not looking

- The register knows where everybody is at every hour, on or off screen. Come back later and they are where their day has taken them, having had time to walk there.
- One body each. A person cannot be at a camp and on the road at the same time.
- They come and go **on foot**. Nobody is added or removed within sight. The limit is 140 m, or behind a rise with the camera turned away.
- A story scene uses the person's real position, or shows them walking in. When it ends they walk home.
- Far away they may be drawn more cheaply, but with the same height, colours, load and walk, so the change cannot be seen.
- The dead stay dead, and are missed. People grow, age, heal and scar. All of it is saved.

## 3. Bodies

Four remodelled base bodies (two women, two men) and children's proportions, then each person shaped by hand on top: skull, brow, nose, jaw, build, hair, scars, clothing. No two share a face. Close-up detail only near the camera, so it still runs on a phone.

## 4. How it is checked

- The test bot logs every person who appears or disappears within sight, every duplicate, and every person not in the register. **The target is zero of each.**
- A line-up picture of the whole cast, side by side, each with their name.

## 5. What must change in the present game

- `story.crowd()` and `Road.person()` make people from a random look and delete them afterwards. Both should ask the register for a person instead.
- `beats.ts`: the figure in the smoke is deleted while the player watches. He should turn and walk into the smoke.
- `beats.ts` and `acts.ts`: scenes that remove people at a cut should send them home on foot.
- The travellers in `folk.ts` already remember. They need a place to live and a route, so that meeting them is a crossing of paths.
