/** The first story: thirty chapters, four years. */
export const CHAPTERS: [string, string][] = [
  ['Alone in the Mouth of the Hill', 'Denny is fourteen'], ['The One Who Broke Off', 'Late summer'], ['The First Word', 'The same evening'], ['What Is Mine to Show', 'The next morning'], ['The Head', 'Early autumn'], ['Laughers in the Dark', 'First long night'], ['White Hunger', 'Midwinter'], ['The Top of Everything', 'The thaw'],
  ['Stones That Point', 'Denny is fifteen'], ['Red Earth', 'High summer'], ['Thunder on the Grass', 'The horse days'], ['Whose Cave', 'First cold'], ['Prints Like Boats', 'Leaf fall'], ['The Great Moose', 'Hard frost'], ['The Hill That Walked', 'The same afternoon'], ['They Will Fail', 'Before the snow'],
  ['A Sound Under the Snow', 'Denny is sixteen'], ['Meat Without a Fight', 'Nine cold days'], ['Belly Rubs', 'Clear sky'], ['The Ones She Left', 'Howling moon'], ['Black Glue', 'Sap rising'], ['Again', 'Green steppe'], ['One Horn', 'Midsummer'], ['The Tall Ones’ Fire', 'Rain'],
  ['Smoke in the West', 'Denny is seventeen'], ['The Little One', 'Ash and new grass'], ['What He Walked Away From', 'Autumn camp'], ['The Lion Winter', 'The longest night'], ['Nothing in Our Hands', 'The thaw'], ['The Crossing', 'The herds move'],
];

/** Chapters played through and checked so far; a shared build stops after them. */
export const READY = 30;
export const OPEN = import.meta.env.DEV ? 30 : READY;
