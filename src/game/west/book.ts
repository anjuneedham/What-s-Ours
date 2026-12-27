import type { Save } from '../state';

/**
 * The second book, kept behind one switch. With it off nothing in the game shows that it is there.
 * On: open the game with ?west=1, or set ALWAYS to true when it is ready for everybody.
 */
const ALWAYS = false;
export const WEST = ALWAYS || (typeof location !== 'undefined' && /[?&]west=1\b/.test(location.search));

/** Chapters that are finished, from 31 on. */
export const BOOK: [string, string][] = [['The Quiet Gap', 'Denny is seventeen'], ['A Hide on the Grass', 'Where the hills stop'], ['Cut the Other Way', 'The last hill']];

/** What a chapter began with, so that playing it again starts from the same place. */
export interface Snap { have: string[]; seen: string[]; chose: Record<string, string>; mem: Record<string, string[]> }
export interface West {
  /** The chapter being played, 0 when they are somewhere else; and the last one finished. */ at: number; best: number;
  /** What they carry that somebody might want. */ have: string[];
  /** What they have noticed about people. */ seen: string[];
  snap: Record<string, Snap>;
}
export const west0 = (): West => ({ at: 0, best: 0, have: [], seen: [], snap: {} });
export const mem = (s: Save): West => { const w = (s.west ??= west0()), z = west0(); for (const k of Object.keys(z) as (keyof West)[]) if (w[k] === undefined) Object.assign(w, { [k]: z[k] }); return w; };
/** The chapter that comes next, or 0 when there is no more yet. */
export const next = (s: Save) => { const n = Math.max(30, s.west?.best ?? 0) + 1; return n - 31 < BOOK.length ? n : 0; };
/** Choices of the second book all begin with this, so that a chapter can put back the ones it is about to ask for again. */
export const W = 'w_';
