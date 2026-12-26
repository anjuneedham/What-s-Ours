# Research: what to build next, and what is true

For the agent building new content. December 2026.

**The short version.** The game does not need more distance or more marks to find. It needs things that act on each other and on the player while they walk, places that are not all the same shape, and choices with an outcome. Build proposals 1 to 7 first (section 5). My estimate is that they turn about an hour of empty walking into play and add roughly two and three quarter hours on top.

**How far to trust this.**

- History claims were mostly checked against search extracts and abstracts, not full papers. I read the text itself only for the Diring abstract, the mammoth size paper, and a few of the game design and Google pages. Those are marked **(read)**.
- Minutes are my estimates, not measurements. Re-run `scripts/playtest.cjs` after each piece lands.
- Labels used throughout: **Evidence** (found, and near this date), **Anachronism** (real, but later than 400,000 years ago or known only from far away; allowed, must be labelled in the game), **Invention** (no evidence).

ka = thousand years ago. Ma = million years ago.

---

## 1. Claims already in the game

### Fix these

All are in `NOTES` in `src/game/state.ts`.

| Note | What it says | Finding | Suggested wording |
|---|---|---|---|
| `chara` | Dunes "about 10 km long", "probably formed near the end of the last ice age" | **Doubtful on both.** Sizes vary by source, from [about 6 by 3 km](https://en.wikipedia.org/wiki/Chara_Sands) to about 10 km long. The popular age is 55 to 100 ka, which is not near the end. See also [NASA](https://science.nasa.gov/earth/earth-observatory/sandy-siberia-82112). | "several kilometres long ... They probably formed during the last ice age, long after this story." |
| `diring` | 260,000 to 370,000 years | **Right for the older dating, now out of date.** A [2024 conference abstract](https://meetingorganizer.copernicus.org/EGU24/EGU24-4168.html) **(read)** gives 417 ± 82 ka and links the site to a very warm phase. It suits this story well. It is an abstract, not a full paper. [Some doubt people made the stones](https://archive.archaeology.org/9705/newsbriefs/siberia.html). | "first dated to roughly 260,000 to 370,000 years old; a newer estimate, from 2024, is about 417,000, give or take 82,000." |
| `denny2` | "died at about thirteen" | **Slightly wrong.** The bone gives a minimum: [at least 13](https://pmc.ncbi.nlm.nih.gov/articles/PMC6130845). | "was at least thirteen when she died" |
| `rhino` | "the great single horn is inferred from the skull" | **Now disputed.** A [2021 reconstruction](https://zmmu.msu.ru/rjt/articles/ther20_2_173-182.pdf) argues against a giant horn and for a low, hard-padded dome. | "some researchers think it carried a great horn, others only a low, hard dome." |

### Every claim I checked

| Claim | Verdict | Source and caution |
|---|---|---|
| The Stolby pillars are syenite | Correct | [UNESCO tentative list](https://whc.unesco.org/fr/listesindicatives/5113) |
| Putorana Traps about 252 Ma | Correct | [USGS](https://www.usgs.gov/publications/anatomy-and-lethality-siberian-traps-large-igneous-province), [dating paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC4643808). The time link to the great extinction is strong; how it killed is still debated. |
| Quesang prints 169 to 226 ka | Correct as reported, contested | [Paper](https://eprints.bournemouth.ac.uk/36407/1/1-s2.0-S2095927321006174-main.pdf), [doubts](https://news.yahoo.com/art-not-ancient-handprints-spark-170540052.html). The note's "perhaps" is right. |
| Happisburgh prints over 800 ka | Likely, stated a little too firmly | Published range is [0.78 to 1.0 Ma](https://pmc.ncbi.nlm.nih.gov/articles/PMC3917592). "Probably over 800,000" is safer. Adults and children is correct. |
| Teletskoye: nearly 80 km long, over 300 m deep | Correct | [About 78 km, 325 m](https://en.wikipedia.org/wiki/Lake_Teletskoye) |
| Belukha 4,506 m, highest in the Altai | Correct | [Altai](https://en.wikipedia.org/wiki/Altai_Mountains). Some sources print 4,509. The Katun's glacier source was not checked. |
| Batagay foal: about 42 ka, found 2018 | Correct | [Live Science](https://www.livescience.com/65268-oldest-liquid-blood-siberian-foal.html): 42,170 years, one to two weeks old |
| Batagay permafrost at least 650 ka | Correct | [University of Sussex](https://www.sussex.ac.uk/broadcast/read/55581) |
| Batagay crater opened in the 1960s | Acceptable | Sources vary, 1960s to 1980s |
| Kurai ripples up to 18 m high, about 200 m apart | Correct | [Field report](https://inside.mines.edu/UserFiles/File/Geology/AltaiFlood_red.pdf). "Much later than this story" is right. |
| Baikal: about 25 Ma, a fifth of unfrozen fresh water | Correct | [UNESCO](https://whc.unesco.org/en/list/0754/). It rounds the depth to 1,700 m; [1,642 m](https://en.wikipedia.org/wiki/Lake_Baikal) is the usual figure. |
| Baikal seal arrived 400 ka to 2 Ma | Correct as a range | [Genetic study](https://bioone.org/journals/zoological-science/volume-20/issue-11/zsj.20.1417/The-Origin-and-Genetic-Relationships-of-the-Baikal-Seal-Phoca/10.2108/zsj.20.1417.full), [review](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11602651/) |
| Steppe mammoth males about 4 m, 11 t | Correct | [Larramendi 2016](https://app.pan.pl/article/item/app001362014.html) **(read)**: 400 cm and 11 tonnes "were common for these species" |
| Chagyrskaya: 59 to 51 ka, eleven people, father and teenage daughter | Correct | [Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9581778) |
| Elasmotherium until about 39 ka, over 3 t | Correct | [Paper](https://www.nature.com/articles/s41559-018-0722-0.pdf) |
| Clacton spear: about 400 ka, yew, found 1911 | Correct | [Clacton spear](https://artsandculture.google.com/asset/clacton-spear/5AG6e8E0Snoj5g) |
| Schöningen spears re-dated to about 200 ka | Correct | [2025 paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC12063642). Older sources below still say 300 ka. |
| Fire making at Barnham about 400 ka | Correct, some doubt it | [Natural History Museum](https://www.nhm.ac.uk/discover/news/2025/december/earliest-fire-making-dating-back-400-000-years-unearthed-in-suffolk-england.html), [reactions](https://sciencenews.org/article/neandertal-fire-making-tools-flint-iron) |
| Maastricht ochre over 200 ka | Correct | [Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC3277516) |
| Birch tar about 200 ka, Italy | Correct | [Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC5579016) |
| Clear evidence of dogs only from about 15 ka | Correct | [NHM, 2026](https://www.nhm.ac.uk/press-office/press-releases/world-s-oldest-genetic-evidence-for-domestic-dogs-identified-in-.html) |
| Denny: Neanderthal mother, Denisovan father, about 90 ka | Correct | [Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC6130845), range 79 to 118 ka |
| Broad-fronted moose: over 2 m, about a tonne | Broadly correct | [Guinness](https://www.guinnessworldrecords.com/world-records/444200-largest-deer-ever), [overview](https://en.wikipedia.org/wiki/Cervalces_latifrons). The weight is weakly sourced. Date ranges disagree, and some end before 400 ka, so "at this time" is uncertain. |
| Scimitar cat across Eurasia for over a million years | Correct | [Overview](https://en.wikipedia.org/wiki/Homotherium). [A frozen cub](https://pmc.ncbi.nlm.nih.gov/articles/PMC11564651) proves it in Siberia, but at about 35 ka. I found no 400 ka Siberian find. |

### One caveat for the whole setting

I found **no evidence that anyone was in Denisova Cave 400,000 years ago**. The oldest tools there go back to [about 250 ka](https://www.mpg.de/17061997/pleistocene-sediment-dna-from-denisova-cave), or [perhaps 300 ka](https://www.scientificamerican.com/article/cave-that-housed-neandertals-and-denisovans-challenges-view-of-cultural-evolution/). Putting the family there is invention, and one line in the notes should say so.

---

## 2. What the period allows

Each row ends in something to do, because a fact the player cannot act on is only a note.

| Topic | What is known | Date | Contested? | What the player could do | Label |
|---|---|---|---|---|---|
| **Climate** | A long, very warm phase. Around Baikal, [fir forest and more rain than now](https://cp.copernicus.org/articles/6/31/2010/). | 430 to 395 ka | One [Baikal study](https://pubmed.ncbi.nlm.nih.gov/12097906) disputes how unusual it was | Cross bog, flood and thick forest, and watch summer grass burn, not only snow | Evidence |
| **People this far north** | [Diring Yuriakh](https://meetingorganizer.copernicus.org/EGU24/EGU24-4168.html), 61° N | 417 ± 82 ka | Yes, strongly | Meet others on the Lena | Evidence, contested |
| **Group hunting** | [Gran Dolina, Spain](https://www.doi.org/10.1016/j.jhevol.2017.01.007): bison herds killed at one spot in a few seasonal hunts | about 400 ka | How they did it is interpretation | Choose ground, place people, drive a herd | Evidence (Spain) |
| **Fighting over carcasses** | [A model](https://www.nature.com/articles/s41598-023-39776-1.pdf) of an earlier Spain: groups under five lose to giant hyenas | 1.2 to 0.8 Ma | It is a model, not a find | Two children cannot win by strength, so use fire, noise and timing | Evidence (earlier, modelled) |
| **Throwing stick** | [Schöningen](https://doi.org/10.1371/journal.pone.0287719): 77 cm, pointed at both ends, good to about 30 m, light enough for children | Published as 300 ka, now probably 200 | Dating | Knock down birds, startle animals, steer a herd | Anachronism |
| **Digging stick and plants** | [Gantangqing, China](https://www.eurekalert.org/news-releases/1089281): 35 wooden tools, roots, nuts, berries | 361 to 250 ka | Makers unknown, maybe Denisovan | Learn which leaf means food below | Close; label as slightly later |
| **Plants and cooked fish** | [55 food plants](https://pmc.ncbi.nlm.nih.gov/articles/PMC5187744) and [cooked fish](https://press.uni-mainz.de/hominins-were-cooking-fish-already-in-the-early-paleolithic-period-about-780000-years-ago) at one site in Israel | 780 ka | Little | Fish the shallows, cook what you catch | Evidence (Israel) |
| **Stored food** | [Qesem Cave](https://pmc.ncbi.nlm.nih.gov/articles/PMC6785254): marrow bones kept in their skin for up to nine weeks | 420 to 200 ka | Little | Lay in a winter store and guard it | Evidence (Israel) |
| **Hides** | [Bear skinning marks](https://www.universiteitleiden.nl/en/news/2022/12/300000-years-ago-people-uses-bearskins-to-keep-warm), Schöningen. Clothing itself is inferred. | 300 ka as published | Dating | Take a hide whole or spoiled; choose what to make | Close; clothing inferred |
| **Lion pelt** | [Lion toe bones cut to keep the claws on](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10570355/); a speared lion at about 48 ka | at least 190 ka | News reports give different dates | Wear a pelt that other people react to | Anachronism |
| **Building in wood** | [Kalambo Falls, Zambia](https://www.nature.com/articles/s41586-023-06557-9.pdf): two logs notched to fit | at least 476 ka | What it was for | Notch a log to span a stream or raise a floor | Evidence (Africa) |
| **Shelter in a cave** | [Lazaret, France](https://en.wikipedia.org/wiki/Grotte_du_Lazaret): possible tent line and bedding; [hearth placed well for smoke](https://www.nature.com/articles/s41598-022-05517-z) | under 200 ka | Yes | Move the hearth, hang a windbreak, lay bedding | Anachronism |
| **Deep cave** | [Bruniquel, France](https://www.doi.org/10.1038/NATURE18291): rings of broken stalagmite, burnt, 336 m from daylight | 176.5 ka | Purpose unknown | Go into the dark on a few torches | Anachronism |
| **Marks** | [Zigzag on a shell, Java](https://www.doi.org/10.1038/NATURE13962) | 540 to 430 ka | Little | Leave your own mark; others answer | Evidence (Java) |
| **Ornaments** | [Eagle talons, Croatia](https://pmc.ncbi.nlm.nih.gov/articles/PMC4356571); [feathers](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3444460/) | 130 ka and later | Meaning | Give and wear gifts that strangers recognise | Anachronism |
| **Care** | [A child with a badly misshapen skull lived for years](https://pmc.ncbi.nlm.nih.gov/articles/PMC2672549), Sima de los Huesos. Many healed head wounds there. Later, [a deaf, unsteady child reached six](https://ui.adsabs.harvard.edu/abs/2024SciA...10N9310C). | about 430 ka (date not checked closely) | How much care it proves | Carry, feed and slow down for someone hurt | Evidence |
| **Medicine** | [Plants in tooth tartar, El Sidrón](https://www.cambridge.org/core/journals/antiquity/article/neanderthal-selfmedication-in-context/D08B14AC3BF8630A7D1C1FF6B4432875) | about 50 ka | Yes | Willow bark for pain | Anachronism |
| **Language** | [Neanderthals heard the range of our speech](https://www.doi.org/10.1038/s41559-021-01391-6) better than the older Sima people | after 430 ka | Hearing is not talking | Get meaning across with few words and hands | Invention, on a real base |
| **Mixing of peoples** | [Very old mixing](https://pmc.ncbi.nlm.nih.gov/articles/PMC7032934) before Neanderthals and Denisovans split; [again at Denisova by about 200 ka](https://www.sci.news/genetics/denisova-25-genome-14459.html) | 744 ka and about 200 ka | Exact dates | Meet people who are partly like each of them | Evidence it happened; people invented |
| **Children outdoors** | [Schöningen footprints](https://www.livescience.com/archaeology/300000-year-old-footprints-reveal-extinct-humans-went-on-a-lakeside-family-outing-among-giant-elephants-and-rhinos): youngsters at a lake among elephants | 300 ka as published | "Family" is a reading | Play, copy, forage beside the grown-ups | Close; dating may shift |
| **Boats** | [Contested](https://www.bu.edu/archaeology/files/2016/05/Navigation-in-the-Pleistocene-JAA.pdf); [Stelida, Greece](https://www.sciencedaily.com/releases/2019/10/191016153642.htm) at 200 ka | | Yes; nothing from Siberia | Paddle a log across still water | Invention |
| **Animals** | [Bear, hyena, wolf, mammoth DNA](https://pmc.ncbi.nlm.nih.gov/articles/PMC8277575) in Denisova Cave, later layers. [Steppe mammoth in western Siberia](https://journal.archaeology.nsc.ru/jour/article/download/1155/759). | varies | Saiga and giant beaver at 400 ka not confirmed | All existing kinds can stay | Evidence, with gaps |

---

## 3. What keeps people playing

| Game | What works | What fails | For us |
|---|---|---|---|
| **Breath of the Wild** | ["Multiplicative" design](https://gamedeveloper.com/design/5-design-lessons-learned-from-i-the-legend-of-zelda-breath-of-the-wild-i-) **(read)**: things react to the player and to each other. Hills hide what is behind them. | Little found | Fire, wind, animals, meat and water should affect each other. This is the cheapest source of variety. |
| **Monster Hunter** | [Predators and prey carry on around you](https://www.rpgfan.com/review/monster-hunter-world/). Monsters fight each other and that can help you, so hunts do not repeat. | Fiddly items between hunts | We have eleven kinds of animal, and apart from our own wolf none of them react to each other |
| **Death Stranding** | [Choosing a route is a puzzle](https://www.gamedeveloper.com/design/a-design-discussion-on-death-stranding) **(read)**; packing for a trip is satisfying | Balancing is awkward; going back the same way becomes "zoning out" | Give walking a decision. Never make balance a chore or send anyone back empty-handed. |
| **Shadow of the Colossus** | [Each boss and its arena were designed together](https://glitterberri.com/extended-developer-interview/making-of-the-colossi/). Ueda [doubted "feeling good by beating monsters"](https://gamedeveloper.com/design/fumito-ueda-on-weaving-empathy-into-victory-in-i-shadow-of-the-colossus-i-) **(read)**. | The empty world is the usual complaint; [others defend it as space to think](https://www.nme.com/features/shadow-of-the-colossus-true-masterstroke-is-alienation-not-immersion-3067962) | Quiet works before something big, not everywhere |
| **Far Cry Primal** | Taming animals | [Outposts become tedious](https://www.pcworld.com/article/3038993/far-cry-primal-pc-review-a-familiar-blast-from-the-past.html); shopping lists | Same warning as our ten places |
| **Ancestors** | The premise, and discovery without being told | ["An awkward and repetitive survival slog"](https://pcgamer.com/ancestors-the-humankind-odyssey-review) **(read in part)**: the same actions repeated for slow progress | Closest game to ours. Never make a new skill cost repetition. |
| **The Long Dark** | [Interesting choices ahead of realism](https://www.pcgamer.com/the-long-dark-interview-with-raphael-van-lierop) | Players call it [repetitive, a walking simulator, dull once safe](https://vaporlens.app/app/305620/the_long_dark) | A safe player needs new wants, not faster hunger |
| **A Short Hike** | [Exploring is not the same as travelling](https://www.gamesradar.com/games/open-world/some-open-world-games-can-make-it-feel-like-youre-not-really-exploring-youre-just-traveling-a-short-hike-creator-says-finding-unique-ways-of-rewarding-players-is-key-which-dark-souls-and-breath-of-the-wild-nailed); each find is its own small reward | | One-off finds beat the sixth of a set |

Two more useful points. The Witcher 3 team reportedly aimed for [something every 40 seconds](https://www.tweaktown.com/news/59420/witcher-3s-40-second-rule-kept-players-engaged/index.html) (I could not open that page to confirm it). Red Dead Redemption 2 gets [long rides to work with chance meetings](https://www.thexboxhub.com/taking-the-time-to-travel-in-red-dead-redemption-2/).

### Against our own numbers

From `docs/team.md`, one bot playthrough:

| Measured | Reading |
|---|---|
| About 70% walking; a third or more with nothing new for 30 seconds or longer | Roughly 2.4 of the 7.3 thorough hours. This is the biggest pool of wasted time, so proposal 1 aims here. |
| 4 to 7% fighting | More fights alone would not fix it. Animals should matter without always attacking (2, 4). |
| Ten places, the same nine steps, 242 minutes | By the third place players know what comes next. Change the shape, not only the scenery (3). |
| 30 chapters in 54 minutes | Under two minutes each: over before a choice can matter. Section 6 says which could grow. |

The bot measures time, not interest. A person should judge fun.

---

## 4. Phones and Google Play

- **Sessions are short.** A 2025 benchmark puts the [median mobile session at 5 to 6 minutes](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks), 8 to 9 for the best games. [Another source says about 31](https://gamedevreports.substack.com/p/adjust-gaming-app-insights-report) using a different method. I found no figure for story games. Build beats of 4 to 8 minutes, save after each, and show one "you were doing this" line on return.
- **No new buttons.** Apple's advice is [few on-screen controls, and a stick that appears under the thumb](https://developer.apple.com/design/human-interface-guidelines/game-controls.md). Every proposal below uses the existing hold prompt, call, point, crouch and throw.
- **Play quality rules** **(read)**: [touch targets of at least 48 dp, and state kept when the app is left](https://developer.android.com/docs/quality-guidelines/core-app-quality).
- **Play Store rules.** New apps and updates [must target Android 16 (API 36) since 31 August 2026](https://support.google.com/googleplay/android-developer/answer/11926878) **(read)**. The [content rating form must be redone](https://support.google.com/googleplay/android-developer/answer/9859655) if content changes its answers. I could not confirm how hunting is rated, so keep carcass work bloodless.

---

## 5. Ranked backlog

**Size.** S: one file, reuses what exists. M: a new module plus hooks in two or three files. L: several systems, or many hand-written pieces.

**Minutes.** "First" is play a thorough player has not seen before. "Replaces" is the part that fills walking already being done, so it adds no length. "Repeat" is what stays fresh on a second visit.

**Rules for all of them**

- New save fields must be optional, with defaults in `fresh()` in `state.ts`, so old saves load.
- Use existing models, or ask World. Stay under about 200 draw calls: no more than six large animals near the player.
- Every new system needs a bot path, or the playtest will hang.
- Every anachronism or invention gets a note in `NOTES`.

### 1. The road answers back

- **Play:** While you walk, a director watches how long nothing has happened. After about 25 quiet seconds it sets up a situation *ahead of you*, suited to the place, hour, weather, animals and what you carry. You see it, choose, and it ends in 1 to 4 minutes. About 24 situations, for example:
  - Ravens circle. A cat is on a kill. Wait, scare it off, or leave.
  - A stranger's fire, still warm, food left beside it. Take, share, or add wood.
  - The wolf stops and will not go on. Trust her, or walk into what she smelled.
  - A foal stuck in a drift, its mother circling and dangerous.
  - Fog closes in. Your friend's voice is the only way back.
  - Two sets of prints cross. One is following you.
  - A lone hyena trails you for the meat. Drop some, turn on it, or make fire.
- **Why it holds:** Walking gains suspense, because the next minute is unknown.
- **History:** Mixed. Carcass competition is evidence, people and encounters are invention.
- **Breaks sameness:** Each place draws from its own deck, and earlier choices bring later cards (the stranger you fed returns). Never the same card twice running, never during a scene, a story fight or a planned quiet stretch.
- **Minutes:** First 85, of which about 60 replaces empty walking. Repeat 40 or more.
- **Size:** L, but it can ship eight cards at a time.
- **Touches:** New `src/game/road.ts` (deck, rules, memory). Hooks in `game.ts` (`wilds()`), `journeys.ts` (`event()` becomes cards), `days.ts` for the valley. Save: `road: { seen, owed }`.

### 2. Animals that live with each other

- **Play:** From a ridge you watch hyenas test a deer herd. Follow and take the leavings, drive the herd past the lions, or slip by while everyone is busy. Meat on your back draws attention. Your own kill does not stay yours for long.
- **Why it holds:** Three or four simple rules make stories nobody wrote. This is what critics praise in Monster Hunter.
- **History:** Evidence for the species and the rivalry; exact behaviour is a guess.
- **Rules to build:** predators pick prey as well as people; prey flee predators and fire; hyenas gather at any carcass and give way to lions; brutes chase predators off; fed predators leave you alone; any herd that bolts sweeps others along.
- **Breaks sameness:** The same meadow plays differently each time. It also supplies half the cards in 1.
- **Minutes:** First 30, about 10 replacing. Repeat 30 or more.
- **Size:** M to L.
- **Touches:** `animal.ts` (a `target` that can be an animal, hunger, a fear list), `game.ts` (`wilds()`, `foeNear`, carcass timers). Keep thinking to about five times a second and only within 120 m, for phones.

### 3. Ten places, ten shapes

- **Play:** Each place gets its own structure instead of Arrive, Climb, three marks, Fire, three marks, Place, Beast, Night, Last mark:

| Place | Shape |
|---|---|
| Charysh | **The great hunt.** Two days of preparing with the people there, then the drive. No mark trail. |
| Teletskoye | **Across the water.** Three beacons in any order; each lit fire changes who comes in the night. |
| Belukha | **One climb.** A single ascent with camps. Weather sets when you move. |
| Kurai | **Follow the herd.** Everything is told while moving with the one-horns. |
| Yenisei | **The lost ones.** Someone is missing among the pillars. Search by calling and listening. |
| Baikal | **The crossing.** Shore to shore over ice, never the same way back. |
| Chara | **The hunted.** Something tracks *you* from the first minute, and you turn it round at the end. |
| Lena | **Home.** Nearly no danger. People, jobs, a feast, and his brother. |
| Batagay | **The descent.** Down through the layers, each older than the last. |
| Putorana | **The long walk with one animal.** You travel with the lame calf from the start. |

- **Why it holds:** Players stop predicting the next step.
- **History:** As each place now; labels unchanged.
- **Breaks sameness:** This is the direct fix. Cut the marks from six to two or three a place, and let them turn up inside the main thread.
- **Minutes:** First 60, of which about 40 replaces the repeated trail steps. Repeat 20.
- **Size:** L. Start with Chara, Baikal and Yenisei: they differ most from today and reuse the most.
- **Touches:** `journeys.ts` (a list of parts per place instead of one fixed `go`), `lands.ts`. **Save risk:** `st.step` is an index into the fixed list. Give new trips a `plan` field, and let trips already under way without one finish on the old list. Agree the text with Story.

### 4. Hunts you plan

- **Play:** For large game you scout (where it drinks, which way it runs), pick a method, prepare, then carry it out. Methods: a **drive** into bog or narrow ground, an **ambush** at water, **bait**, a **night** hunt with torches, or a **stampede** started by other animals. You place your friend with the point command. A bad plan gets a different animal response, not a restart.
- **Why it holds:** Planning, then watching the plan meet reality, gives a hunt a beginning, middle and end. It makes the short fights matter.
- **History:** Evidence: Gran Dolina, about 400 ka (Spain). Setting snares or dug pits would be invention.
- **Breaks sameness:** Terrain picks the good method, so ten places give ten different hunts.
- **Minutes:** First 45 (six hunts of 6 to 8 minutes), little of it replacing. Repeat 40, trying other methods.
- **Size:** M to L. Better after 2.
- **Touches:** New `src/game/hunts.ts`; `animal.ts` (escape routes, water habits), `hunter.ts` (hold a place and wait for the call), the `hunt` job in `days.ts`, one chapter in `acts.ts` through Story.

### 5. Talking with your hands

- **Play:** Strangers do not share your words. You have three or four things to answer with: point, offer, copy their gesture, sit, or say a word you know. They react, and you work out what they mean: *that water is bad*, *we lost a child*, *you are on our ground*. Being wrong has an outcome, not a fail screen. Meanings you work out stay learned and help later.
- **Why it holds:** Language is this game's best idea, and at present the player mostly watches it. This makes it something they do.
- **History:** Invention, on a real base: hearing much like ours, and different peoples who did meet.
- **Breaks sameness:** Replaces "the fire you saw" chores with eight different meetings. The same people return changed by how it went.
- **Minutes:** First 35 (eight meetings of about 4 minutes), about 5 replacing. Repeat 10.
- **Size:** M. Mostly writing and staging.
- **Touches:** New `src/game/talk.ts`; `words.ts`, `journeys.ts` (`asked()`), `hunter.ts` for gesture poses. Story writes the meetings. Show choices as pictures in the existing prompt area.

### 6. Fire and wind

- **Play:** Wind has a direction you can see in grass, smoke and snow. Come from upwind and the herd is gone. Light dry grass and it runs with the wind, moving animals and leaving burnt ground. Smoke empties a den. Wet wood smokes and will not catch. The camp fire goes on the sheltered side, or it gutters.
- **Why it holds:** One rule touches stalking, hunting, camping and escape. That is the Breath of the Wild lesson at our scale.
- **History:** Fire making is evidence. Fire drives are plausible but unproven, so label them.
- **Breaks sameness:** The same stalk changes with the wind. The old-animal hunt already says "downwind", and this makes it true.
- **Minutes:** First 20, about 5 replacing. Repeat 20, through other systems.
- **Size:** M. Wind alone is S and worth doing at once.
- **Touches:** `game.ts` (wind state, burning patches on a coarse grid, at most about 40), `animal.ts` (`noticed()`), `src/world/fx.ts` and `flora.ts` through World.

### 7. Hurt, and looked after

- **Play:** A bad fall or bite leaves a hurt that changes how you play for a while: a bad ankle (no running, so the terrain matters), a hurt arm (only jabs), cold hands (slow fire). Your friend takes over: carries you, throws for you, walks ahead. You find willow, bind it, and rest by the fire. When *they* are hurt, you are the one who slows down.
- **Why it holds:** It turns failure into the friendship the story is about, instead of a restart.
- **History:** Care is evidence. Willow for pain is an anachronism. Splints are invention.
- **Breaks sameness:** A known path with a hurt friend is a new problem. Willow, now almost unused, gets a purpose.
- **Care needed:** At most one hurt at a time, about 4 to 6 minutes, never in a boss fight, and switchable off. It must never feel like a tax. No gore.
- **Minutes:** First 20, about 5 replacing. Repeat 10.
- **Size:** M.
- **Touches:** `hunter.ts` (hurt state, a lean-on walk), `game.ts` (binding, willow), `human.ts` for the limp through World. Save: `hurt?`.

### 8. A winter you prepare for

- **Play:** Each autumn the cave asks a question: enough food, warmth, and wood? You choose what to do with limited days: marrow bones wrapped in skin, dried fish, bedding, a windbreak, a better hearth spot. Then winter arrives and tests exactly what you skipped. The cave keeps what you made.
- **Why it holds:** A safe player gets a new want, which is what The Long Dark lacks late on.
- **History:** Stored bones are evidence (Israel). Bedding, windbreak and hearth placement are anachronisms. Dried fish is invention.
- **Breaks sameness:** Gives the 22 free days a shared purpose instead of separate errands.
- **Minutes:** First 50 across three winters, about 15 replacing existing jobs. Repeat 20.
- **Size:** L.
- **Touches:** `days.ts`, `state.ts` (`home?`), `game.ts`, `src/world/cave.ts` through World.
- **Risk:** Slips easily into gathering counts. Ask for choices, never "bring 12".

### 9. Tools that do different things

- **Play:** You carry two of four: **throwing stick** (stuns birds, turns a herd), **digging stick** (roots under certain leaves, breaks a bank), **hide cloak** (warm but slow, and animals mistake you at a distance), **long spear** (holds a charge, cannot be thrown).
- **Why it holds:** Choosing for the day ahead, instead of a better number.
- **History:** Throwing stick is an anachronism, digging stick close to the period, cloak inferred, holding a charge invention.
- **Breaks sameness:** Opens new answers in 1, 2 and 4.
- **Minutes:** First 20. Repeat 15.
- **Size:** M.
- **Touches:** `hunter.ts`, `game.ts`, `state.ts` (`kit?`), models from World.

### 10. Two people, one problem

- **Play:** Things neither can do alone: boost and pull up a ledge, one holds the log while the other crosses, one draws the bear while the other goes round, one carries fire while the other throws. Denny reads people and tracks better; Neander is stronger and slower to tire.
- **Why it holds:** It makes swapping characters worth doing, and co-op gets real jobs.
- **History:** Invention.
- **Breaks sameness:** A dozen small set pieces along existing routes.
- **Minutes:** First 25, about 10 replacing. Repeat 5 alone, more with a second player.
- **Size:** M.
- **Touches:** `hunter.ts`, `game.ts` (swap and call), `journeys.ts`. Agree with Multiplayer first: keep each one to a single shared state both sides can sync.

### 11. The one that remembers you

- **Play:** A hyena matriarch with a torn ear recurs through the years. Drive her off with fire and she learns to wait for it to die. Spare her and she brings a pack, or one day leaves a carcass alone. Old animals you spared also reappear.
- **Why it holds:** A named rival gives the same fight a history.
- **History:** Species is evidence; she is invented.
- **Breaks sameness:** Predators stop being interchangeable.
- **Minutes:** First 20 (five meetings). Repeat 5.
- **Size:** S to M.
- **Touches:** `animal.ts` (tactics by memory), `road.ts`, Story for lines. Save: `rival?`.

### 12. Old animals on their own ground

- **Play:** The ten old animals share a template now: signs, bait, fight, chase, last stand. Give each one ground and one idea: the bear in a cave where light matters; the lion hunting *you* in tall grass; the moose in deep snow; the one-horn that must be made to charge the rock.
- **Why it holds:** Shadow of the Colossus designed animal and place together.
- **History:** Species evidence, individuals invented.
- **Breaks sameness:** Replaces the second most repeated structure in the game (71 minutes).
- **Minutes:** First 40, of which about 25 replaces. Repeat 10.
- **Size:** L for all ten; S to M each. Do three.
- **Touches:** `journeys.ts` (`legend()`), `lands.ts` (`OLD`), `animal.ts`.

### 13. Bringing it home

- **Play:** A big kill is more than you can carry. Take the best and leave, make two trips, drag it on a hide, or camp and guard it. The heavy way is short and steep, the easy way is long and watched.
- **Why it holds:** The journey back becomes the second half of the hunt.
- **History:** Carrying meat and marrow bones home is evidence. The hide drag is invention.
- **Breaks sameness:** Fills return trips, the emptiest walks. No balance meter: weight only changes speed, noise and scent.
- **Minutes:** First 20, about 10 replacing. Repeat 15.
- **Size:** M. Needs 2 and 4.
- **Touches:** `game.ts`, `hunter.ts` (a drag pose), `hunts.ts`.

### 14. Over water

- **Play:** Choose a crossing: wade a ford against the current, wait for morning when it drops, notch a log across, or paddle a log over still water with spears and fire kept dry.
- **Why it holds:** Rivers become decisions, not walls.
- **History:** Notched wood is evidence (Africa). Paddling a log is invention and should say so.
- **Breaks sameness:** New movement at Teletskoye, Yenisei and Lena.
- **Minutes:** First 18. Repeat 8.
- **Size:** M to L (water movement is new).
- **Touches:** `hunter.ts`, `terrain.ts` and water through World, `journeys.ts`.

### 15. The dark inside the hill

- **Play:** A deep cave, three torches, no sky. You mark your way, listen for water, and decide when to turn back. Far in, someone has set broken stone in a ring.
- **Why it holds:** Strong change of mood, and the one mystery nobody can explain.
- **History:** Anachronism: Bruniquel, 176.5 ka.
- **Breaks sameness:** The only long indoor stretch in the game.
- **Minutes:** First 15. Repeat 3.
- **Size:** M to L (a new space).
- **Touches:** `src/world/cave.ts` through World, a chapter or wonder through Story.

### 16. The small ones copy you

- **Play:** The little brother, and later other children, follow and imitate. Sneak and they sneak. Throw and they throw. What you show them, they use later: the one you taught to make fire has one lit when you come back cold.
- **Why it holds:** Warm, funny, and it pays off.
- **History:** Children beside adults outdoors is evidence. The teaching scenes are invention.
- **Breaks sameness:** Turns games on free days into something with a result.
- **Minutes:** First 15. Repeat 5.
- **Size:** S to M.
- **Touches:** `days.ts`, `hunter.ts` (a copying mode), Story.

---

## 6. Short chapters that could carry more

For Story and Build together. Extend only where a choice fits, not everywhere.

| Chapter as it is now | What to add |
|---|---|
| Deer stalk | Wind (6): the first lesson that direction matters |
| Night siege | Placing the fire and rationing wood beforehand (6) |
| Horse ambush | The first full planned hunt (4), with a real choice of ground |
| First contact with the tall ones | Talking with hands (5) |
| Wildfire | Animals fleeing with you, some dangerous, none interested in you (2) |
| His people return | The rival leads the hyenas (11) |

---

## 7. Build these first

In this order, because each makes the next cheaper.

1. **Wind** (the small part of 6). Small, visible at once, improves every stalk.
2. **Animals that live with each other (2).** Everything else draws on it.
3. **The road answers back (1).** First eight cards, measure, then more. Best return on the empty third.
4. **Ten places, ten shapes (3).** Chara, Baikal and Yenisei first.
5. **Hunts you plan (4).** The game's main verb, given depth.
6. **Talking with your hands (5).** The thing most particular to this game.
7. **Hurt, and looked after (7), and the rest of fire (6).**

| Proposals 1 to 7, together | Minutes |
|---|---|
| New play, first time | about 295 |
| Of which replaces walking or steps already there | about 125 |
| **Added length** | **about 170** |

That would take the thorough run from 7.3 to **about 10 hours**, with much less of it empty. It is an estimate with real uncertainty: these systems overlap, and a bot is not a person. A straight run would grow far less, because much of this is optional. If the playtest shows less, ship the better game and quote the true figure.

**How to tell if it worked:** stretches of 30 seconds or more with nothing new fall from a third to under 15%; no two places share an order of parts; and a person who plays two places back to back can say how they differed.

---

## 8. What I could not confirm

- That anyone lived at Denisova Cave 400,000 years ago.
- Scimitar cats, saiga or giant beaver in Siberia at 400 ka.
- That the broad-fronted moose was still in northern Siberia at 400 ka.
- The Chara Sands' true length and age beyond popular sources.
- Whether the Quesang prints and Kalambo wood are what their finders say; both are argued over.
- The Witcher 3 "40 seconds" rule, at first hand.
- Session lengths for story games on phones, and how Google Play rates hunting.
- The Katun's glacier source.
