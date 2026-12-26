import { WORDS } from './words';

export type Skill = 'aim' | 'head' | 'tongue' | 'track' | 'fire' | 'bond';
export const SKILLS: Record<Skill, { name: string; how: string; does: string }> = {
  aim: { name: 'Spear arm', how: 'Land throws and jabs', does: 'Steadier aim, harder throws' },
  head: { name: 'Head strike', how: 'Hit the head', does: 'Head hits do even more' },
  tongue: { name: 'First tongue', how: 'Name things, call your friend', does: 'Your friend answers calls sooner' },
  track: { name: 'Tracking', how: 'Follow prints, stalk prey', does: 'Prey notices you later' },
  fire: { name: 'Fire keeping', how: 'Feed the fire, cook', does: 'Wood burns longer, fire warms further' },
  bond: { name: 'Bond', how: 'Feed the wolf, rub her belly', does: 'She bites harder and holds prey longer' },
};
const STEPS = [0, 1, 12, 34, 70, 120];
export const level = (xp: number) => { let l = 0; while (l < 5 && xp >= STEPS[l + 1]) l++; return l; };
export const progress = (xp: number) => { const l = level(xp); return l >= 5 ? 1 : (xp - STEPS[l]) / (STEPS[l + 1] - STEPS[l]); };

export interface Save {
  v: 1; chapter: number; best: number;
  words: Record<string, string>; skills: Record<Skill, number>; notes: string[]; places: string[];
  inv: { wood: number; meat: number; cooked: number; berries: number; stone: number; willow: number };
  dennySpear: boolean; tier: number; quiver: number; wonders: string[]; cairns: number[]; painted: boolean; cloak: boolean; wolf: boolean; trust: number; attempts: number; done: boolean;
}
export const fresh = (): Save => ({
  v: 1, chapter: 0, best: 0, words: {}, skills: { aim: 0, head: 0, tongue: 0, track: 0, fire: 0, bond: 0 }, notes: [], places: [],
  inv: { wood: 0, meat: 0, cooked: 0, berries: 0, stone: 0, willow: 0 }, dennySpear: false, tier: 1, quiver: 1, wonders: [], cairns: [], painted: false, cloak: false, wolf: false, trust: 0, attempts: 0, done: false,
});
const KEY = 'denny-neander-30';
export function load(): Save | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null; return s?.v === 1 ? { ...fresh(), ...s } : null; } catch { return null; }
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play on without saving */ } }

export const TIERS = ['', 'Sharpened stick', 'Fire-hardened spear', 'Flint-tipped spear', 'His people’s spear'];
/** Age in story years, 0 to 3 (fourteen to seventeen). */
export const yearOf = (ch: number) => (ch < 8 ? 0 : ch < 16 ? 1 : ch < 24 ? 2 : 3);
/** What must already be true on entering a chapter (0-based), however the player got there. */
export function kitFor(ch: number, s: Save) {
  const w = (from: number, ...ids: string[]) => { if (ch >= from) ids.forEach((id) => (s.words[id] ??= WORDS[id].sounds[0])); };
  w(3, 'cave', 'friend'); w(4, 'water', 'tree'); w(5, 'stone', 'spear'); w(6, 'fire'); w(10, 'red'); w(11, 'horse'); w(12, 'bear'); w(13, 'moose'); w(15, 'mammoth'); w(16, 'again'); w(18, 'wolf'); w(22, 'calf'); w(24, 'give'); w(27, 'people'); w(29, 'gentle');
  const sk = (k: Skill, from: number, n: number) => { if (ch >= from) s.skills[k] = Math.max(s.skills[k], n); };
  sk('fire', 1, 1); sk('head', 2, 1); sk('tongue', 3, 1); sk('aim', 5, 1); sk('track', 13, 1); sk('bond', 18, 1);
  if (ch >= 5) { s.dennySpear = true; s.quiver = Math.max(s.quiver, 2); } if (ch >= 6) s.tier = Math.max(s.tier, 2); if (ch >= 11) { s.quiver = Math.max(s.quiver, 3); s.painted = true; } if (ch >= 14) s.cloak = true; if (ch >= 18) s.wolf = true; if (ch >= 21) s.tier = Math.max(s.tier, 3); if (ch >= 27) { s.tier = 4; s.quiver = Math.max(s.quiver, 4); }
}

/** Field notes: what is known, and where the story bends it. */
export const NOTES: Record<string, { t: string; b: string }> = {
  denny: { t: 'Denny was real', b: 'In 2018 a bone splinter from Denisova Cave was shown to belong to a girl with a Neanderthal mother and a Denisovan father, who lived roughly 90,000 years ago. Researchers call her Denny. This story turns her parents around and sets her far earlier.' },
  spear: { t: 'A pointed stick, 400,000 years old', b: 'The Clacton spear point, found in England in 1911, is about 400,000 years old and made of yew. The famous Schöningen spears were re-dated in 2025 to around 200,000 years.' },
  cat: { t: 'The scimitar cat', b: 'Homotherium had long forelegs, a sloping back and flat, serrated fangs. It ranged across Eurasia for well over a million years.' },
  language: { t: 'Nobody knows the first word', b: 'Speech leaves no fossils. Pointing may well be older than any word, and it is still the first thing human babies share.' },
  fire: { t: 'Making fire', b: 'In December 2025, researchers reported heated ground, fire-cracked handaxes and spark-making pyrite at Barnham, England, about 400,000 years old: the earliest strong evidence of people making fire, not just finding it.' },
  moose: { t: 'The broad-fronted moose', b: 'Cervalces latifrons is the largest deer known: over two metres at the shoulder and around a tonne, with antlers held out like oars. It lived in northern Siberia at this time.' },
  mammoth: { t: 'The steppe mammoth', b: 'Before the woolly mammoth filled the north there was Mammuthus trogontherii. Males averaged about four metres at the shoulder and eleven tonnes.' },
  tall: { t: 'The tall ones', b: 'Several kinds of human shared the world. Who the tall ones are is left open; our own species’ earliest known fossils are about 300,000 years old, so they are early here.' },
  hyena: { t: 'Cave hyenas', b: 'Cave hyenas lived across northern Eurasia and competed with people for the same caves and carcasses. Their gnawed bones are found in Denisova Cave itself.' },
  ochre: { t: 'Red ochre', b: 'Early Neanderthals at Maastricht-Belvédère in the Netherlands were using red ochre more than 200,000 years ago. Nobody knows whether it was paint, medicine, glue or all three.' },
  horse: { t: 'Hunting together', b: 'At Schöningen in Germany, wooden spears were found among the remains of many butchered horses. Hunts like that need a plan, and a plan needs some way to share it.' },
  bear: { t: 'Cave bears', b: 'Middle Pleistocene cave bears such as Ursus deningeri wintered in the same caves people wanted. They ate mostly plants. That did not make them polite.' },
  tar: { t: 'The first glue', b: 'Birch tar was used to fix stone to wood by about 200,000 years ago in Italy. It has to be cooked out of bark. This story lets our two find it early.' },
  rhino: { t: 'The Siberian unicorn', b: 'Elasmotherium was a giant rhinoceros, over three tonnes, that grazed the Eurasian steppe until about 39,000 years ago. No horn has ever been found; the great single horn is inferred from the skull.' },
  lion: { t: 'Cave lions', b: 'Panthera fossilis and its descendants were larger than living lions. Later cave painters drew the males without manes.' },
  care: { t: 'Looking after the hurt', b: 'Fossils show people surviving injuries they could not have survived alone. Somebody fed them. That is one of the oldest human things we can prove.' },
  wolf: { t: 'Before dogs', b: 'Clear evidence of dogs is only around 15,000 years old, with older claims still argued over. This friendship is imagined hundreds of thousands of years early. Somebody had to be first.' },
  tame: { t: 'Nobody ever tamed one', b: 'There is no evidence that any human ever tamed a mammoth. That is why they have to keep trying.' },
};
