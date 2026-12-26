/**
 * The tunes, as data. A note is [step of the scale, beats]; null is silence; a third number bends that step (1.067 is a semitone up).
 * Steps, not pitches: every place has its own scale, so the same tune is recognisable and never quite the same.
 */
export type Note = [number | null, number, number?];
export interface Theme { name: string; about: string; /** Who usually carries it. */ by: string[]; notes: Note[]; /** Where it can be cut in two, for call and answer. */ cut: number; slow?: number }

export const THEMES: Record<string, Theme> = {
  denny: { name: 'Denny', about: 'Three notes going up, and no answer. It ends on a step that wants to go somewhere.', by: ['oo', 'flute'], cut: 3, notes: [[0, 1], [4, 1], [8, 3], [null, 1], [7, 1], [4, 1], [8, 4]] },
  neander: { name: 'Neander', about: 'Heavy, falling, always lands on the ground note. Uses the three notes Denny does not have.', by: ['low', 'wood'], cut: 4, notes: [[3, 1.5], [2, 0.5], [-1, 1], [0, 3], [null, 1], [3, 1], [2, 1], [-1, 1], [-3, 1], [0, 4]] },
  friend: { name: 'Friend', about: 'Begins with her three notes, ends with his four. Neither half is a tune without the other.', by: ['oo', 'flute', 'kin'], cut: 6, notes: [[0, 1], [4, 1], [8, 2], [7, 1], [6, 1], [4, 2], [3, 1], [4, 1], [6, 2], [3, 1.5], [2, 0.5], [-1, 0.5], [0, 1.5]] },
  mother: { name: 'Her mother’s song', about: 'A lullaby in threes that stops one line before its end, because that is where the singing stopped.', by: ['flute', 'far'], cut: 5, notes: [[2, 2], [3, 1], [4, 3], [6, 2], [4, 1], [3, 3], [2, 2], [3, 1], [4, 2], [1, 1], [null, 3]] },
  home: { name: 'The hill with an open mouth', about: 'The missing last line of the lullaby. Denny has been humming it all along without knowing what it belongs to.', by: ['hum', 'stone'], cut: 3, notes: [[4, 2], [3, 1], [2, 3], [1, 1], [2, 1], [1, 1], [0, 3]] },
  mammoth: { name: 'The hill that walks', about: 'Denny’s three notes upside down and four times slower. It takes three attempts before anyone hears that.', by: ['throat', 'horn'], cut: 2, slow: 1.6, notes: [[0, 3], [-4, 3], [-8, 5], [null, 1], [-4, 2], [-3, 2], [0, 4]] },
  wolf: { name: 'The wolf', about: 'A howl: up a fifth, over the top, and down to somewhere unsettled.', by: ['oo', 'far'], cut: 2, notes: [[4, 1.5], [8, 3], [7, 1], [6, 2], [4, 2.5], [null, 1], [4, 1], [7, 3], [4, 2]] },
  danger: { name: 'Something is watching', about: 'Two notes a semitone apart. The only semitone in the valley.', by: ['horn', 'low'], cut: 2, notes: [[0, 1.5], [0, 0.5, 1.067], [0, 2], [null, 1], [0, 1], [0, 0.5, 1.067], [-1, 1.5]] },
  tall: { name: 'The tall ones', about: 'Stacked fourths. People who are a long way up and speak from there.', by: ['horn', 'reed'], cut: 4, notes: [[0, 1], [3, 1], [6, 1], [9, 3], [null, 1], [6, 1], [3, 1], [6, 1], [3, 3]] },
  road: { name: 'The long road', about: 'A walking tune in fives, made of feet. It never closes, so it can be walked for as long as needed.', by: ['flute', 'hum'], cut: 5, notes: [[0, 1], [2, 1], [3, 1], [4, 2], [6, 1], [4, 1], [3, 1], [2, 2], [3, 1], [4, 1], [3, 1], [2, 0.5], [1, 0.5], [1, 2]] },
  again: { name: 'Again', about: 'A circle. Its last note is the one before its first.', by: ['wood', 'oo'], cut: 4, notes: [[4, 1], [3, 1], [4, 1], [0, 1], [4, 1], [3, 1], [6, 1], [3, 1]] },
  old: { name: 'The one with a name', about: 'For the ten old animals. Wide, tired steps.', by: ['throat', 'horn'], cut: 3, slow: 1.3, notes: [[4, 3], [6, 1], [3, 4], [2, 3], [4, 1], [0, 3], [null, 1]] },
  people: { name: 'A fire with people round it', about: 'Short, stamped, sung by everybody slightly differently.', by: ['kin', 'low'], cut: 5, notes: [[0, 0.5], [0, 0.5], [2, 1], [3, 1], [2, 1], [0, 1], [-1, 1], [0, 2], [3, 0.5], [3, 0.5], [4, 1], [3, 1], [2, 1], [0, 3]] },
  kind: { name: 'Nothing to gain', about: 'Four notes, like a hand held out. They stop one step above the ground, exactly where her mother’s song breaks off, and never go on to a triumph.', by: ['hum', 'low'], cut: 2, slow: 1.2, notes: [[4, 1], [3, 1], [4, 2], [1, 3.5]] },
  work: { name: 'Hands busy', about: 'Hummed by somebody who does not know they are humming. The real rhythm is in the stone.', by: ['hum', 'low'], cut: 4, notes: [[0, 1.5], [2, 0.5], [0, 2], [null, 1], [0, 1.5], [2, 0.5], [3, 1], [2, 2], [null, 2], [2, 0.5], [0, 2.5]] },
  watcher: { name: 'The one with the stick', about: 'Two soft steps and a knock. Under them, very low, her mother’s song: he is the only other person in the valley who knows it, and he stops before the fourth note every time.', by: ['low', 'hum'], cut: 3, notes: [[2, 2], [3, 1], [4, 3], [null, 2], [2, 2], [3, 1], [1, 3]] },
  truth: { name: 'A word for it', about: 'The only tune the two of them sing note for note together.', by: ['hum', 'low'], cut: 2, notes: [[4, 2], [0, 4], [null, 1], [3, 1], [0, 4]] },
  play: { name: 'Belly rubs', about: 'Quick, lopsided, ends in the air because somebody fell over.', by: ['flute', 'reed'], cut: 6, notes: [[4, 0.5], [6, 0.5], [7, 1], [4, 0.5], [6, 0.5], [8, 1], [7, 0.5], [6, 0.5], [4, 1], [2, 0.5], [3, 0.5], [4, 1], [null, 1], [4, 0.5], [6, 0.5], [8, 1.5]] },
};
THEMES.whole = { name: 'The whole song', about: 'Her mother’s song with its last line put back. Kept for the river where she is found, and for the end.', by: ['oo', 'flute', 'kin'], cut: 10, notes: [...THEMES.mother.notes.slice(0, -1), ...THEMES.home.notes] };
/** What Neander sings under the friendship tune once they can both hold a line at the same time. */
export const UNDER: Note[] = [[0, 2], [-3, 2], [-5, 3], [-4, 1], [-1, 3], [-3, 1], [-4, 1.5], [-3, 0.5], [-1, 0.5], [0, 1.5]];
/** The mammoth's tune turned over is Denny's. Note for note, up where the other goes down. */
export const MIRROR: Note[] = [[0, 3], [4, 3], [8, 5], [null, 1], [4, 2], [3, 2], [0, 4]];
/** The wolf's howl, which has never once come down to the ground note, coming down by Neander's steps. */
export const STAYS: Note[] = [[4, 1.5], [8, 3], [7, 1], [6, 2], [null, 0.5], [3, 1.5], [2, 0.5], [-1, 1], [0, 5]];
export const beatsOf = (n: Note[]) => n.reduce((s, x) => s + x[1], 0);

/**
 * How each place sounds. `mode` is seven pure ratios above the ground note.
 * Lead and second take the tunes when nobody in the story is singing; colour is what the ground does by itself.
 */
export interface Place { name: string; root: number; mode: number[]; lead: string; second: string; ground: string; colour: string[]; pulse: string[]; bpm: number; about: string; steady: number[] }
const D = 73.42, V = { root: D, mode: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5], steady: [0, 3, 4, 7] };
export const PLACES: Record<string, Place> = {
  home: { ...V, name: 'The valley', lead: 'flute', second: 'stone', ground: 'hum', colour: ['stone', 'wood', 'breath'], pulse: ['stomp', 'wood', 'teeth'], bpm: 64, about: 'Plain and open, on D, with a soft minor third. Everything else is heard against this.' },
  charysh: { name: 'His Uncle’s River', root: D * 0.89, mode: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 7 / 4], steady: [0, 2, 4, 7], lead: 'low', second: 'wood', ground: 'kin', colour: ['wood', 'clap', 'breath'], pulse: ['stomp', 'clap', 'wood'], bpm: 72, about: 'Neander’s side of the family: low voices, feet, hands, and a warm major third.' },
  teletskoye: { name: 'The Long Water', root: D * 1.125, mode: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5], steady: [0, 3, 4, 7], lead: 'flute', second: 'far', ground: 'far', colour: ['flute', 'stone', 'far'], pulse: ['drum', 'wood'], bpm: 56, about: 'Everything is answered from the other shore, late and quieter.' },
  belukha: { name: 'The White Mother', root: D * 1.2, mode: [1, 9 / 8, 5 / 4, 11 / 8, 3 / 2, 5 / 3, 15 / 8], steady: [0, 2, 4, 6], lead: 'flute', second: 'ice', ground: 'far', colour: ['ice', 'breath', 'bull'], pulse: ['stomp', 'breath'], bpm: 48, about: 'Thin air: high, slow, very little underneath, and a raised fourth that never settles.' },
  kurai: { name: 'The Giant’s Ripples', root: D * 0.94, mode: [1, 9 / 8, 7 / 6, 4 / 3, 3 / 2, 14 / 9, 7 / 4], steady: [0, 3, 4, 6], lead: 'horn', second: 'bull', ground: 'bull', colour: ['bull', 'drum', 'wood'], pulse: ['drum', 'tom', 'stomp'], bpm: 76, about: 'Wind and hooves. The whirled bone is the wind side; thirds are narrow and dry.' },
  yenisei: { name: 'The Standing Stones', root: D * 1.111, mode: [1, 10 / 9, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5], steady: [0, 2, 4, 7], lead: 'stone', second: 'kin', ground: 'hum', colour: ['stone', 'stone', 'clap'], pulse: ['wood', 'stone', 'stomp'], bpm: 68, about: 'The rocks themselves are the instrument. Tunes climb, a step at a time.' },
  baikal: { name: 'The Breathing Ice', root: D * 0.75, mode: [1, 16 / 15, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 9 / 5], steady: [0, 3, 4, 7], lead: 'ice', second: 'hum', ground: 'deep', colour: ['crack', 'ice', 'crack'], pulse: ['drum', 'breath'], bpm: 46, about: 'Cracks fall like dropped notes. The low second step is the weight of what is at the end of her marks.' },
  chara: { name: 'The Sand That Walks', root: D * 1.0, mode: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 7 / 4], steady: [0, 1, 4, 6], lead: 'horn', second: 'reed', ground: 'dune', colour: ['teeth', 'dune', 'reed'], pulse: ['tom', 'teeth', 'clap'], bpm: 70, about: 'The dunes hum a real note, about a hundred to the second. The horn is the blower’s: if you can hear it you are not lost.' },
  lena: { name: 'The River of Her Mother', root: D * 1.333, mode: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], steady: [0, 2, 4, 7], lead: 'oo', second: 'flute', ground: 'kin', colour: ['teeth', 'stone', 'flute'], pulse: ['stomp', 'clap', 'teeth'], bpm: 60, about: 'The widest, warmest scale in the game, kept back until here. The song is finished in this place.' },
  batagay: { name: 'The Mouth of Old Ice', root: D * 0.7, mode: [1, 16 / 15, 7 / 6, 4 / 3, 7 / 5, 8 / 5, 7 / 4], steady: [0, 3, 6, 7], lead: 'throat', second: 'ice', ground: 'deep', colour: ['deep', 'ice', 'breath', 'scrape'], pulse: ['drum', 'scrape'], bpm: 42, about: 'No fifth to stand on. Mostly breath and things below hearing.' },
  putorana: { name: 'The Stair of the North', root: D * 0.89, mode: [1, 9 / 8, 5 / 4, 11 / 8, 3 / 2, 13 / 8, 7 / 4], steady: [0, 2, 4, 6], lead: 'throat', second: 'flute', ground: 'throat', colour: ['throat', 'drum', 'horn'], pulse: ['drum', 'stomp', 'tom'], bpm: 58, about: 'The scale is the one a single long note already has inside it: harmonics 8 to 14. The mammoths’ own.' },
};
/** Pitch of a step in a place, `oct` octaves above its ground note. */
export function pitch(p: Place, step: number, oct = 1, bend = 1) { const k = Math.floor(step / 7), s = step - k * 7; return p.root * p.mode[s] * bend * 2 ** (k + oct); }
