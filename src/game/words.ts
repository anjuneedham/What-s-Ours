/** The first language. The player chooses the sound; the game remembers and uses it. */
export interface Word { gloss: string; sounds: [string, string, string]; does?: string }
export const WORDS: Record<string, Word> = {
  cave: { gloss: 'cave / home', sounds: ['Omu', 'Hadda', 'Kuru'] },
  friend: { gloss: 'friend', sounds: ['Aya', 'Nenna', 'Tomo'] },
  water: { gloss: 'water', sounds: ['Shaa', 'Wela', 'Isi'] },
  stone: { gloss: 'stone', sounds: ['Tak', 'Kota', 'Dok'] },
  tree: { gloss: 'tree', sounds: ['Laru', 'Hiwa', 'Bem'] },
  spear: { gloss: 'spear / strike', sounds: ['Zaka', 'Tir', 'Hesh'], does: 'Your friend now answers your call by striking what you look at.' },
  fire: { gloss: 'fire', sounds: ['Fuha', 'Rara', 'Osh'] },
  moose: { gloss: 'great moose', sounds: ['Mbaru', 'Unno', 'Elke'] },
  mammoth: { gloss: 'mammoth', sounds: ['Dumaro', 'Ohom', 'Gurru'] },
  again: { gloss: 'again', sounds: ['Heya', 'Naru', 'Toto'] },
  wolf: { gloss: 'the wolf’s name', sounds: ['Ruka', 'Arro', 'Wessi'], does: 'She now answers your call, and will run your quarry down.' },
  red: { gloss: 'red earth', sounds: ['Roga', 'Ushi', 'Ket'] },
  horse: { gloss: 'horses', sounds: ['Taka', 'Hirri', 'Pado'] },
  bear: { gloss: 'cave bear', sounds: ['Mogu', 'Orra', 'Grum'] },
  people: { gloss: 'people / us', sounds: ['Amani', 'Lumu', 'Wey'] },
  give: { gloss: 'give / thank you', sounds: ['Dada', 'Sila', 'Noh'] },
  calf: { gloss: 'little one', sounds: ['Pipi', 'Nula', 'Chi'] },
  gentle: { gloss: 'softly', sounds: ['Shuma', 'Lea', 'Mimi'] },
};
/** 64-unit stroke paths, used on the cave wall, in the journal and as word icons. */
export const GLYPHS: Record<string, string[]> = {
  cave: ['M8 54C10 26 20 12 32 12S54 26 56 54', 'M24 54C24 40 27 33 32 33S40 40 40 54'],
  friend: ['M20 14a5 5 0 1 0 .1 0', 'M20 25V42L13 56M20 42L27 56M20 30L32 36', 'M44 14a5 5 0 1 0 .1 0', 'M44 25V42L37 56M44 42L51 56M44 30L32 36'],
  water: ['M8 22c8-8 12 8 20 0s12 8 20 0 6 2 8 2', 'M8 36c8-8 12 8 20 0s12 8 20 0 6 2 8 2', 'M8 50c8-8 12 8 20 0s12 8 20 0 6 2 8 2'],
  stone: ['M32 8L50 26L44 52L20 54L12 28Z', 'M32 8L30 32L44 52M30 32L12 28'],
  tree: ['M32 58V12', 'M32 24L18 14M32 24L46 14M32 38L14 26M32 38L50 26M32 48L20 42M32 48L44 42'],
  spear: ['M10 56L48 18', 'M48 18L56 8L54 22Z', 'M26 32L34 40'],
  fire: ['M32 8C38 22 50 26 46 42C44 52 38 54 32 54S18 50 18 40C18 32 24 30 26 22', 'M14 58L50 58'],
  moose: ['M10 36C16 26 38 28 46 34L54 26', 'M14 36V56M22 36V56M40 36V56M46 36V56', 'M52 26C44 20 42 12 44 6M52 26C58 20 60 14 60 6M46 12L40 10M58 12L63 14'],
  mammoth: ['M8 40C8 18 26 12 36 18C44 10 54 16 54 28C56 40 58 48 52 54', 'M48 34C44 46 52 50 58 44', 'M12 40V56M22 42V56M34 42V56M42 40V56M8 40C16 46 34 46 42 40'],
  again: ['M50 20A21 21 0 1 0 53 36', 'M52 8L51 21L38 19'],
  wolf: ['M8 38C16 30 34 32 42 34L48 22L52 28L60 32L50 38', 'M12 38V54M20 38V54M36 38V54M43 38V54', 'M8 38L4 28'],
  red: ['M32 6C44 24 50 32 50 42A18 18 0 0 1 14 42C14 32 20 24 32 6Z', 'M24 42A8 8 0 0 0 32 50'],
  horse: ['M10 32C20 26 34 28 42 30L50 14L60 22L52 26L48 38', 'M14 34V56M22 36V56M38 36V56M44 38V56', 'M10 32L4 48M46 16L38 28'],
  bear: ['M8 44C8 24 26 18 38 26L46 20L58 30L48 38C44 44 20 48 8 44Z', 'M14 46V56M24 46V56M36 44V56M44 42V56'],
  people: ['M14 22a4 4 0 1 0 .1 0M32 14a5 5 0 1 0 .1 0M50 22a4 4 0 1 0 .1 0', 'M14 32V46L9 56M14 46L19 56M32 26V44L25 58M32 44L39 58M50 32V46L45 56M50 46L55 56', 'M14 36L32 32L50 36'],
  give: ['M8 40C18 32 26 36 34 40L52 34', 'M8 52C24 56 40 52 56 36', 'M36 24a8 8 0 1 0 .1 0'],
  calf: ['M14 40C14 28 26 22 36 28C44 24 50 30 50 36C52 42 50 46 46 48', 'M18 42V56M26 42V56M38 42V56M44 44V56'],
  gentle: ['M20 56V30M20 30V14M28 30V10M36 30V12M44 32V18M20 34L10 28M44 32C44 46 40 50 38 56'],
};
export const glyphSvg = (id: string) => `<svg viewBox="0 0 64 64" aria-hidden="true">${(GLYPHS[id] ?? []).map((d) => `<path d="${d}"/>`).join('')}</svg>`;
