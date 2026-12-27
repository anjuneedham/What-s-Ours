import { WORDS } from './words';

export type Skill = 'aim' | 'head' | 'tongue' | 'track' | 'fire' | 'bond' | 'wind';
export const SKILLS: Record<Skill, { name: string; how: string; does: string }> = {
  aim: { name: 'Spear arm', how: 'Land throws and jabs', does: 'Steadier aim, harder throws' },
  head: { name: 'Head strike', how: 'Hit the head', does: 'Head hits do even more' },
  tongue: { name: 'First tongue', how: 'Name things, call your friend', does: 'Your friend answers calls sooner' },
  track: { name: 'Tracking', how: 'Follow prints, stalk prey', does: 'Prey notices you later' },
  fire: { name: 'Fire keeping', how: 'Feed the fire, cook', does: 'Wood burns longer, fire warms further' },
  bond: { name: 'Bond', how: 'Feed the wolf, rub her belly', does: 'She bites harder and holds prey longer' },
  wind: { name: 'Long wind', how: 'Sprint in a hunt or a fight', does: 'You sprint for longer, and get your breath back sooner' },
};
const STEPS = [0, 1, 12, 34, 70, 120];
export const level = (xp: number) => { let l = 0; while (l < 5 && xp >= STEPS[l + 1]) l++; return l; };
export const progress = (xp: number) => { const l = level(xp); return l >= 5 ? 1 : (xp - STEPS[l]) / (STEPS[l + 1] - STEPS[l]); };

export interface Land { step: number; done: boolean; seen: boolean; finds: number[]; stones: number[]; signs: number; old?: 'slain' | 'spared'; /** Set on trips that follow the place’s own shape; older saves finish on the old list of parts. */ plan?: number; spot?: { x: number; z: number }; met?: boolean; /** Old things they stopped to look at. */ read?: number[] }
export interface Save {
  v: 1; chapter: number; best: number;
  words: Record<string, string>; skills: Record<Skill, number>; notes: string[]; places: string[];
  inv: { wood: number; meat: number; cooked: number; berries: number; stone: number; willow: number; water: number };
  dennySpear: boolean; tier: number; quiver: number; wonders: string[]; cairns: number[]; painted: boolean; cloak: boolean; wolf: boolean; trust: number; attempts: number; done: boolean;
  /** Where they are on the long road ('' = home), and what each place has given up so far. */
  land: string; lands: Record<string, Land>; gifts: string[];
  /** The free day being lived between chapters (0 = none). */
  day: number;
  /** Which chapters they have also played from his side. */
  his?: number[];
  /** How much each of them has heard, in the gap in the hills. */
  gap?: [number, number];
  /** What has happened on the road, and what is still owed. */
  road?: import('./road').Memory;
  /** People they have met on the way, and the gestures they learned from them. */
  ties?: import('./talk').Ties;
  /** The register: where people are, who has died, and what they remember. */
  people?: import('./people').Book;
  /** What the small places have seen, and what is in their stores. */
  towns?: import('./village').Towns;
  /** How often each of them has been looked after, and whether they want that at all. */
  hurt?: import('./hurt').Hurts;
  /** What they have noticed, and what they did when they could have done something else. Missing from old saves: both start empty. */
  clues: string[]; chose: Record<string, string>;
  /** The second book: see west/book.ts. Missing until it has been begun. */
  west?: import('./west/book').West;
  /** Travelling before chapter 30 borrows the later kit; this is what to hand back. */
  kept: Pick<Save, 'words' | 'dennySpear' | 'tier' | 'quiver' | 'painted' | 'cloak' | 'wolf' | 'skills'> | null;
}
export const ROADWORDS = ['kin', 'wait', 'look', 'far', 'stand', 'ice', 'follow', 'mother', 'old', 'song'];
export function lend(s: Save) { if (!s.done && !s.kept) s.kept = structuredClone({ words: s.words, dennySpear: s.dennySpear, tier: s.tier, quiver: s.quiver, painted: s.painted, cloak: s.cloak, wolf: s.wolf, skills: s.skills }); }
export function handBack(s: Save) { const k = s.kept; if (!k) return; s.kept = null; k.skills = { ...fresh().skills, ...k.skills }; const road = Object.fromEntries(ROADWORDS.filter((w) => s.words[w]).map((w) => [w, s.words[w]])); const sk = { ...s.skills }; Object.assign(s, k, { words: { ...k.words, ...road } }); if (s.gifts.includes('uncle')) s.quiver = Math.max(s.quiver, k.quiver + 1); for (const q of Object.keys(sk) as Skill[]) if (k.skills[q] > 0) s.skills[q] = Math.max(k.skills[q], sk[q]); }
export const fresh = (): Save => ({
  v: 1, chapter: 0, best: 0, words: {}, skills: { aim: 0, head: 0, tongue: 0, track: 0, fire: 0, bond: 0, wind: 0 }, notes: [], places: [],
  inv: { wood: 0, meat: 0, cooked: 0, berries: 0, stone: 0, willow: 0, water: 1 }, dennySpear: false, tier: 1, quiver: 1, wonders: [], cairns: [], painted: false, cloak: false, wolf: false, trust: 0, attempts: 0, done: false, land: '', lands: {}, gifts: [], kept: null, day: 0, clues: [], chose: {},
});
const KEY = 'denny-neander-30';
export function load(): Save | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null; if (s?.v !== 1) return null; const f = fresh(), sk = (q: Save['skills']) => ({ ...f.skills, ...q }); return { ...f, ...s, inv: { ...f.inv, ...s.inv }, skills: sk(s.skills), kept: s.kept ? { ...s.kept, skills: sk(s.kept.skills) } : null }; } catch { return null; }
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play on without saving */ } }

export const TIERS = ['', 'Sharpened stick', 'Fire-hardened spear', 'Flint-tipped spear', 'His people’s spear'];
/** Age in story years, 0 to 3 (fourteen to seventeen). */
export const yearOf = (ch: number) => (ch < 8 ? 0 : ch < 16 ? 1 : ch < 24 ? 2 : 3);
/** What must already be true on entering a chapter (0-based), however the player got there. */
export function kitFor(ch: number, s: Save) {
  const w = (from: number, ...ids: string[]) => { if (ch >= from) ids.forEach((id) => (s.words[id] ??= WORDS[id].sounds[0])); };
  w(3, 'cave', 'friend'); w(4, 'water', 'tree'); w(5, 'stone', 'spear'); w(6, 'fire'); w(10, 'red'); w(11, 'horse'); w(12, 'bear'); w(13, 'moose'); w(15, 'mammoth'); w(16, 'again'); w(18, 'wolf'); w(20, 'true'); w(22, 'calf'); w(24, 'give'); w(27, 'people'); w(29, 'gentle');
  const sk = (k: Skill, from: number, n: number) => { if (ch >= from) s.skills[k] = Math.max(s.skills[k], n); };
  sk('fire', 1, 1); sk('head', 2, 1); sk('tongue', 3, 1); sk('aim', 5, 1); sk('track', 13, 1); sk('bond', 18, 1);
  if (ch >= 5) { s.dennySpear = true; s.quiver = Math.max(s.quiver, 2); } if (ch >= 6) s.tier = Math.max(s.tier, 2); if (ch >= 11) { s.quiver = Math.max(s.quiver, 3); s.painted = true; } if (ch >= 14) s.cloak = true; if (ch >= 18) s.wolf = true; if (ch >= 21) s.tier = Math.max(s.tier, 3); if (ch >= 27) { s.tier = 4; s.quiver = Math.max(s.quiver, 4); }
}

/** Field notes: what is known, and where the story bends it. */
export const NOTES: Record<string, { t: string; b: string }> = {
  //#west
  gap31: { t: 'Six days’ walk', b: 'Evidence: Denisova Cave, where these two live, is in the low mountains, and the hills really do end about a hundred kilometres west of it. Invention: this gap, and everything that they heard in it. It was never anybody but themselves.' },
  oldline: { t: 'A line cut in a stone', b: 'Evidence: at Bilzingsleben in Germany there is a piece of elephant bone about 370,000 years old, with rows of straight cuts in it. People still argue about whether they were made on purpose. Invention: that anybody used lines like that to say which way they had gone.' },
  steppe: { t: 'Where the hills stop', b: 'Evidence: this shape is measured. It is the real ground near Kolyvan, at the western edge of the Altai, where the granite hills run out into flat grassland. Ours is drawn smaller, and a little steeper. Guess: how much grass there was, and how dry it was. It changed many times in those years.' },
  swap: { t: 'The first swap?', b: 'Evidence: at Olorgesailie in Kenya, people had stone from 25 to 90 kilometres away by about 300,000 years ago, and lumps of red and black colour too. They may have walked and fetched it, or they may have got it from somebody. That is the oldest hint there is. Invention: Muru, her hide, and the line down the middle. Laying things out and going away to wait was really done, but the people who wrote it down lived much later.' },
  bone33: { t: 'Two halves of a bone', b: 'Invention. Nobody has found one. What is known is that some people of this time looked after each other: a child with a badly misshapen skull, from Atapuerca in Spain, lived for at least five years, about 430,000 years ago. Somebody carried that child.' },
  line33: { t: 'Can a line say no?', b: 'Guess. Nobody knows if people this long ago could leave a message for somebody who was not there. A mark that means "this way" is not very much harder than an arm that points. Turning it round, so that it means the opposite, is a bigger thing to have thought of.' },
  //#end
  camps: { t: 'Eight people by a river', b: 'Invention: nobody at the bend was ever found, and there is no sign of anyone in this valley so early. Evidence: groups were small. Much later, about 54,000 years ago, the Neanderthals of Chagyrskaya Cave seem to have lived ten to twenty together, and it was mostly the women who had moved there from somewhere else.' },
  round: { t: 'Nobody does one thing all day', b: 'Evidence: tools and bones show that people of this time hunted, cut meat, scraped hides, worked wood and gathered plants. Invention: who did what, and when. In this story women and men and the old all do all of it, because there is nothing to show that they did not.' },
  away: { t: 'Work that fits the ground', b: 'Evidence: people of about this time speared horses, ate fish and roots, scraped hides and kept fires, though most of what we know comes from a long way west and south of here. Invention: that anybody was at these ten places, and all that they do in a day. Pieces of it are borrowed from much later: lamps that burn fat, sledges, seal holes, burning dung where there are no trees, melting snow with hot stones, combs, and mending with a thread. Nobody has found any of those from anywhere near this early.' },
  marmot: { t: 'Somebody is always standing up', b: 'Evidence: marmots are an old family in Siberia, and their bones are known from the country round Baikal from long before this time. Living ones keep a look-out, and whistle when they see a hunter. Which kind lived just here, and whether they whistled in the same way, is a guess.' },
  ducks: { t: 'Why did they go up?', b: 'Evidence: ducks and geese have been about for many millions of years. At Bolomor Cave in Spain people were eating duck well over 100,000 years ago. No bird bones this old are known to us from these rivers, so the kinds, and how near they let anybody come, are borrowed from living ones.' },
  hare: { t: 'It runs in a ring', b: 'Evidence: hares were in northern Asia during the ice ages, and living mountain hares turn white in winter. How early they came is uncertain. Many hunters say that a hare that is chased comes back round to where it began. That is what living hares often do, and not something that a bone can show.' },
  fox: { t: 'The one who comes after', b: 'Evidence: fox bones lie in the layers of Denisova Cave, though not from as early as this. In caves in Germany about 40,000 years old, the bones of some foxes show that they had been living on what people left. Living foxes bury food for later. This one doing so 400,000 years ago is a guess.' },
  beaver: { t: 'A loud tail', b: 'Evidence: beavers were in northern Eurasia long before this, next to a larger cousin that has died out. At Bilzingsleben in Germany, about 400,000 years ago, people caught them often. Living beavers hit the water with their tails when they are alarmed. Whether these ones built houses quite like this is a guess.' },
  ibex: { t: 'They always go up', b: 'Evidence: ibex bones are known from caves in the Altai, but mostly from much later. That they were here 400,000 years ago is a guess. Living ones flee to steep ground, and watch the slope below them more than the slope above.' },
  bison: { t: 'Shoulder to shoulder', b: 'Evidence: steppe bison lived right across Siberia at this time, and much later the Neanderthals of Chagyrskaya Cave hunted them. Living bison that stand their ground do better against wolves than those that run. A line as neat as this one, with the calf behind it, is borrowed from musk oxen, and is a guess.' },
  tending: { t: 'Putting the small ones back', b: 'Invention. Digging sticks from Gantangqing in China are somewhere between 250,000 and 360,000 years old, so people dug for roots. Whether anybody looked after a wild patch is a guess. The first known try at sowing is about 23,000 years ago, by the Sea of Galilee, and that is nearly all of the way from them to us.' },
  pounding: { t: 'A stone with a hollow in it', b: 'Evidence: at Gesher Benot Ya’aqov in Israel, about 780,000 years ago, people were cracking and pounding nuts, seeds and roots on stones. Invention: that they did it here.' },
  moved: { t: 'Poles left standing', b: 'Evidence: people moved about with the seasons and the animals. Invention: the seven stones, and leaving the poles for next time. Even the huts at Terra Amata in France, which are about this old, are still argued over.' },
  swim: { t: 'Could they swim?', b: 'Later Neanderthals in Italy seem to have dived for clams, perhaps 90,000 to 100,000 years ago: some shells they used look as if they were taken alive from the sea floor. A few of their skulls have the bony ear growths that cold-water swimmers get. Nobody can say who swam first.' },
  raft: { t: 'The raft is a guess', b: 'The oldest boat ever found, a dugout log from Pesse in the Netherlands, is only about 10,000 years old. Stone tools about a million years old on the island of Flores mean that somebody got across water long before, perhaps by accident. Nobody has found a raft from this time, in Siberia or anywhere else.' },
  skin: { t: 'How did they carry water?', b: 'Nobody knows. Hide and bladder rot away, so no water skin this old has ever been found. But people cannot go much more than a few days without water, and some of them must have worked out how to bring it along. The water skins in this story are a guess.' },
  denny: { t: 'Denny was real', b: 'In 2018 a bone splinter from Denisova Cave was shown to belong to a girl with a Neanderthal mother and a Denisovan father, who lived roughly 90,000 years ago. Researchers call her Denny. This story turns her parents around and sets her far earlier.' },
  cave: { t: 'Was anybody home?', b: 'There is no evidence of anyone in Denisova Cave as early as 400,000 years ago. The oldest tools found there are about 250,000 to 300,000 years old. A family living there in this story is our invention.' },
  spear: { t: 'A pointed stick, 400,000 years old', b: 'The Clacton spear point, found in England in 1911, is about 400,000 years old and made of yew. The famous Schöningen spears were re-dated in 2025 to around 200,000 years.' },
  cat: { t: 'The scimitar cat', b: 'Homotherium had long forelegs, a sloping back and flat, serrated fangs. It ranged across Eurasia for well over a million years.' },
  language: { t: 'Nobody knows the first word', b: 'Speech leaves no fossils. Pointing may well be older than any word, and it is still the first thing human babies share.' },
  fire: { t: 'Making fire', b: 'In December 2025, researchers reported heated ground, fire-cracked handaxes and spark-making pyrite at Barnham, England, about 400,000 years old: the earliest strong evidence of people making fire, not just finding it.' },
  moose: { t: 'The broad-fronted moose', b: 'Cervalces latifrons is the largest deer known: over two metres at the shoulder and around a tonne, with antlers held out like oars. It lived in northern Siberia, though whether it was still there at this time is uncertain.' },
  mammoth: { t: 'The steppe mammoth', b: 'Before the woolly mammoth filled the north there was Mammuthus trogontherii. Males averaged about four metres at the shoulder and eleven tonnes.' },
  tall: { t: 'The tall ones', b: 'Several kinds of human shared the world. Who the tall ones are is left open; our own species’ earliest known fossils are about 300,000 years old, so they are early here.' },
  hyena: { t: 'Cave hyenas', b: 'Cave hyenas lived across northern Eurasia and competed with people for the same caves and carcasses. Their gnawed bones are found in Denisova Cave itself.' },
  ochre: { t: 'Red ochre', b: 'Early Neanderthals at Maastricht-Belvédère in the Netherlands were using red ochre more than 200,000 years ago. Nobody knows whether it was paint, medicine, glue or all three.' },
  horse: { t: 'Hunting together', b: 'At Schöningen in Germany, wooden spears were found among the remains of many butchered horses. Hunts like that need a plan, and a plan needs some way to share it.' },
  bear: { t: 'Cave bears', b: 'Middle Pleistocene cave bears such as Ursus deningeri wintered in the same caves people wanted. They ate mostly plants. That did not make them polite.' },
  tar: { t: 'The first glue', b: 'Birch tar was used to fix stone to wood by about 200,000 years ago in Italy. It has to be cooked out of bark. This story lets our two find it early.' },
  rhino: { t: 'The Siberian unicorn', b: 'Elasmotherium was a giant rhinoceros, over three tonnes, that grazed the Eurasian steppe until about 39,000 years ago. No horn has ever been found. Some researchers think it carried a great horn, others only a low, hard dome.' },
  lion: { t: 'Cave lions', b: 'Panthera fossilis and its descendants were larger than living lions. Later cave painters drew the males without manes.' },
  care: { t: 'Looking after the hurt', b: 'Fossils show people surviving injuries they could not have survived alone. Somebody fed them. That is one of the oldest human things we can prove.' },
  wolf: { t: 'Before dogs', b: 'Clear evidence of dogs is only around 15,000 years old, with older claims still argued over. This friendship is imagined hundreds of thousands of years early. Somebody had to be first.' },
  chagyr: { t: 'A father and his daughter', b: 'Chagyrskaya Cave, about 100 km from Denisova, was home to Neanderthals between about 59,000 and 51,000 years ago. Ancient DNA read from eleven of them in 2022 included a father and his teenage daughter: the first Neanderthal family ever identified. They hunted bison and horses here.' },
  tended: { t: 'Looked after', b: 'At the Pit of Bones in Spain, about as old as this story, lay a child whose skull had grown wrongly, and who had lived for years, and an old man who could hardly have walked upright. Somebody had fed them, and had waited for them. The moss, the bark to chew, and the wrapped foot in this game are our guess. What they did about a sore foot has not lasted.' },
  plan: { t: 'Hunting with a plan', b: 'At Schöningen in Germany, about 300,000 years ago, people killed whole families of horses at the edge of a lake, more than once. That is hard to do without some of them waiting and some of them driving. Nobody has found the plan itself, of course.' },
  smoke: { t: 'Fire in the grass', b: 'People kept hearths by this time, in some places. Setting grass alight to move a herd is something later hunters did. There is no evidence for it this early, so in this game it is a guess.' },
  gesture: { t: 'Talking without words', b: 'Every meeting on the road in this story is invented. People who met strangers 400,000 years ago left no trace of what they did with their hands. We do know that this girl’s kind and his kind met, and more than once, because both left something in people alive today.' },
  web: { t: 'Everyone else’s business', b: 'Hyenas, lions and people all wanted the same meat. Bones from many sites carry both tooth marks and cut marks, sometimes one on top of the other, so we know they took turns. Exactly how these animals behaved towards each other is a guess from their living relatives.' },
  wind: { t: 'Why the wind matters', b: 'Deer and horses smell a person hundreds of metres off if the wind is right. Hunters everywhere come at them from downwind. Nobody can prove that people did so 400,000 years ago, but nobody ate for long who did not.' },
  plain: { t: 'This ground is real', b: 'The hills and rivers of every place on the long road come from satellite and survey measurements of Siberia as it is today. The rivers and ice of 400,000 years ago ran differently, and nobody can map them exactly. The wall of mountains round the edge of each place is ours.' },
  lake: { t: 'Lake Teletskoye', b: 'A lake in a deep crack in the Altai mountains, nearly 80 km long, only a few wide, and more than 300 m deep. Its walls really are this steep.' },
  signal: { t: 'Signal fires are a guess', b: 'Nobody knows if people this long ago signalled with fire. A fire at night can be seen for many kilometres over water, and somebody must have noticed.' },
  belukha: { t: 'The roof of the Altai', b: 'Belukha stands 4,506 m high, the tallest mountain in the Altai. The Katun river starts in its glaciers, joins the Biya, and becomes the Ob, one of the great rivers of the world.' },
  shells: { t: 'Shells on mountains', b: 'Much of the rock in high mountains began as mud on a sea floor, and was pushed up afterwards. People have been puzzled by the shells in it for as long as there are records.' },
  flood: { t: 'The ripples are real', b: 'The giant ripples of the Kurai basin are up to 18 m high, with around 200 m between them. They were made when lakes held back by ice burst out, in some of the largest floods known. Most of those floods were much later than this story.' },
  elasmo: { t: 'A horn nobody has found', b: 'No Elasmotherium horn has ever been dug up. The one Neander finds is invented. The dome on the skull may have held one, or may have been all there was.' },
  stolby: { t: 'The Stolby', b: 'The pillars near Krasnoyarsk are syenite, a rock that cooled slowly underground and was uncovered by weather. People still climb them, many without ropes. Please do not.' },
  hands: { t: 'Whose hands?', b: 'In 2021 researchers reported small hand and foot prints pressed into stone at Quesang in Tibet, perhaps 169,000 to 226,000 years old and perhaps made by children. If that is right, they are among the oldest marks anybody made for no practical reason.' },
  baikal: { t: 'The deepest lake', b: 'Baikal is 1,642 m deep and around 25 million years old, and it holds about a fifth of the world’s unfrozen fresh water. In winter the ice does crack and boom.' },
  seal: { t: 'A seal, far from any sea', b: 'The Baikal seal lives only here. How it arrived is still argued about, and so is when: estimates run from about 400,000 to two million years ago. It keeps breathing holes open all winter.' },
  chara: { t: 'A desert in the snow', b: 'The Chara Sands are real dunes, several kilometres long, among mountains with permafrost all around. They probably formed during the last ice age, long after this story.' },
  track: { t: 'Reading the ground', b: 'Footprints can last. Those at Happisburgh in England are probably over 800,000 years old, and show adults and children walking together.' },
  diring: { t: 'Who came this far?', b: 'At Diring Yuriakh, on the Lena, archaeologists found thousands of broken pebbles in ground first dated to roughly 260,000 to 370,000 years old; a newer estimate, from 2024, is about 417,000, give or take 82,000. If people made them, they lived at 61 degrees north through winters below minus 40. Some researchers doubt that people did.' },
  denny2: { t: 'What the bone says', b: 'The real Denny had a Neanderthal mother and a Denisovan father, and was at least thirteen when she died. That is all anybody knows of her. This family, the walk and the ending are made up, and we hope she had something like them.' },
  batagay: { t: 'The oldest ice in Eurasia', b: 'At the bottom of the Batagay crater is permafrost that has been frozen for at least 650,000 years, so it was already old at the time of this story. The crater itself only began to open in the 1960s.' },
  foal: { t: 'The foal was real', b: 'In 2018 a foal was found in the crater, whole, with its skin, hair and hooves. It had been frozen for about 42,000 years. That is far too late for Denny, but something like it was surely there.' },
  traps: { t: 'The black steps', b: 'The Putorana plateau is made of lava, flow on top of flow, from eruptions about 252 million years ago. They are linked with the worst extinction in the history of life.' },
  memory: { t: 'Do they remember?', b: 'Living elephants recognise relatives they have not met for years, talk in rumbles too low for us to hear, and stop at the bones of their dead. Mammoths were their close cousins.' },
  tame: { t: 'Nobody ever tamed one', b: 'There is no evidence that any human ever tamed a mammoth. That is why they have to keep trying.' },
};
