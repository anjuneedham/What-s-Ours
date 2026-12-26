/**
 * What plays when. Keyed by the titles in chapters.ts and days.ts, so chapters can move without breaking this.
 * Anything not listed still gets music: the director reads who is there and what is being said.
 */
export interface Cue { /** Under the scenes, first choice first. */ scene: string[]; /** While walking about. */ walk: string[] }
const c = (scene: string, walk = scene): Cue => ({ scene: scene.split(' '), walk: walk.split(' ') });

export const CHAPTER_CUES: Record<string, Cue> = {
  'Alone in the Mouth of the Hill': c('mother denny', 'denny mother'), 'The One Who Broke Off': c('neander danger', 'denny neander'), 'The First Word': c('friend neander denny', 'denny neander'), 'What Is Mine to Show': c('friend', 'friend denny'),
  'The Head': c('neander friend', 'neander work'), 'Laughers in the Dark': c('home danger', 'danger home'), 'White Hunger': c('friend kind home', 'friend neander'), 'The Top of Everything': c('mammoth friend', 'road friend'),
  'Stones That Point': c('neander people', 'neander road'), 'Red Earth': c('home friend', 'play friend'), 'Thunder on the Grass': c('road friend', 'road play'), 'Whose Cave': c('home danger', 'home friend'),
  'Prints Like Boats': c('old friend', 'danger old'), 'The Great Moose': c('old friend', 'old danger'), 'The Hill That Walked': c('mammoth tall kind', 'tall mammoth'), 'They Will Fail': c('mammoth again', 'mammoth danger'),
  'A Sound Under the Snow': c('wolf kind', 'wolf home'), 'Meat Without a Fight': c('wolf kind', 'wolf friend'), 'Belly Rubs': c('play wolf', 'play wolf friend'), 'The Ones She Left': c('wolf danger', 'wolf home'),
  'Black Glue': c('friend work', 'work friend'), 'Again': c('mammoth again', 'again mammoth'), 'One Horn': c('old friend', 'old road'), 'The Tall Ones’ Fire': c('tall kind', 'tall friend'),
  'Smoke in the West': c('mammoth danger', 'danger mammoth'), 'The Little One': c('mammoth kind', 'kind mammoth'), 'What He Walked Away From': c('people neander', 'neander people'), 'The Lion Winter': c('again home', 'home danger'),
  'Nothing in Our Hands': c('mammoth again', 'mammoth friend'), 'The Crossing': c('friend mammoth whole', 'friend mammoth'),
};
export const DAY_CUES: Record<string, Cue> = {
  'The Rest of That Summer': c('friend', 'friend neander denny'), 'What There Is to Eat': c('home friend', 'work home'), 'Every Stick There Is': c('home', 'work home'), 'The Warm Place': c('home friend', 'friend home'),
  'Fifteen': c('mother friend', 'mother play friend'), 'Where His People Stood': c('neander', 'neander road'), 'Red Hands': c('play home', 'play friend'), 'Too Much Horse': c('play friend', 'play road'),
  'The New Bed': c('home play', 'home friend'), 'What They Left': c('tall kind', 'tall road'), 'Bruises': c('home again', 'again home'), 'What She Eats': c('wolf kind', 'wolf home'),
  'A Nose Like That': c('wolf play', 'wolf play'), 'After the Howling': c('wolf friend', 'wolf friend'), 'Practice': c('work friend', 'work play'), 'The Wrong Question': c('mammoth friend', 'mammoth again'),
  'Nobody Would Believe It': c('play old', 'play friend'), 'Empty Hands': c('tall friend', 'tall friend'), 'Ash and Flowers': c('mammoth kind', 'mammoth friend'), 'Before the Dark Part': c('home friend', 'home again'),
  'The Light Comes Back': c('friend wolf', 'friend play'), 'The Last Day of Something': c('friend mother', 'friend mother home'),
};
/** The nine parts of a place on the long road, in the order of PARTS in journeys.ts. */
export const STEP_CUES: Cue[] = [c('road', 'road friend'), c('road friend', 'road'), c('mother', 'mother road'), c('people', 'people friend'), c('mother friend', 'mother friend'), c('road friend', 'friend road'), c('danger old', 'danger old'), c('friend home', 'home friend'), c('mother friend', 'mother')];
/** What a place adds to its own scenes. The mammoths of the last place have it to themselves. */
export const PLACE_CUES: Record<string, string[]> = { charysh: ['neander', 'people'], teletskoye: ['mother'], belukha: ['mother'], kurai: ['old'], yenisei: ['play'], baikal: ['home'], chara: ['tall'], lena: ['whole'], batagay: ['old'], putorana: ['mammoth'] };
/** Free roaming, when there is no story left to tell. */
export const ROAM = c('friend', 'friend road wolf mother home play mammoth');

/** What a line of the story is about. First match wins. */
const HEAR: [RegExp, string][] = [
  [/round hole|long feet|leaned on something|nose nearly on the rock|sit where they sat/i, 'watcher'], [/\{true\}/, 'truth'], [/“Na\b/, 'unsaid'],
  // Who her father was is answered by Neander's own tune, long before anybody says it.
  [/with a brow|two hollows|very strong person|the same line|two knees|the wide one/i, 'neander'],
  [/two (red )?fingers|I went this way|flat stone|one more, tied|her (mother’s|own) game|called for all that/i, 'mother'],
  [/one at a time, looking|thin as a leaf|keeps the stone|not left anything|half of a bear skin|upside down on her feet|she gets the warm side|only one of them came out|carried it back|just likes to have it|measures her with his arms/i, 'kind'],
  [/half a frozen fish|last of the cooked meat|holds? out|gives? (it|him|her|them)|shar(e|es|ing)\b|leaves? (it|some|the) .*(for|out)/i, 'kind'],
  [/\{(mammoth|calf)\}|trunk|tusk/i, 'mammoth'], [/\{wolf\}|howl|whine/i, 'wolf'], [/mother|deer teeth|her marks/i, 'mother'], [/tall ones/i, 'tall'], [/\{again\}|once more/i, 'again'], [/laughs? in the|black, somebody laughs|watching/i, 'danger'], [/\{friend\}/i, 'friend'], [/his (people|uncle|family)/i, 'people'], [/\{cave\}|\bhearth\b/i, 'home'],
];
/** Things said that have a piece of their own, not only a tune. */
export const SPOKEN = new Set(['watcher', 'truth', 'unsaid']);
export const hear = (t: string) => HEAR.find(([r]) => r.test(t))?.[1] ?? null;
/** Who a big animal belongs to, musically. */
export const BEAST_CUE: Record<string, string> = { mammoth: 'mammoth', calf: 'mammoth', wolf: 'wolf', moose: 'old', rhino: 'old', bear: 'old' };
