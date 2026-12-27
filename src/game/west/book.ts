import type { Save } from '../state';

/**
 * The next part, kept behind one switch, and left out of every ordinary build altogether (see `west` in vite.config.ts).
 * `WEST=1 npm run build` puts it in and turns it on. With `npm run dev`, and with `WEST=ask`, it is on when the address has ?west=1.
 */
declare const __WEST__: string;
export const TRY = __WEST__ === 'try';
export const WEST = TRY || __WEST__ === '1' || (__WEST__ === 'ask' && typeof location !== 'undefined' && /[?&]west=1\b/.test(location.search));

/** Chapters that are finished, from 31 on. */
//#west
/** A finished first book, for a private preview (`WEST=try`), so that whoever looks at it need not play thirty chapters first. */
export function finished(s: Save) { Object.assign(s, { chapter: 29, best: 29, done: true, wolf: true, dennySpear: true, cloak: true, painted: true, tier: 4 }); Object.assign(s.chose, { tooth: 'give', beds: 'one', feed: 'leave', smoke: 'tell', wolves: 'look', home: 'hill', wolf: 'free' }); return s; }
export const BOOK: [string, string][] = [['The Quiet Gap', 'Denny is seventeen'], ['A Hide on the Grass', 'Where the hills stop'], ['Cut the Other Way', 'The last hill']];
//#else export const BOOK: [string, string][] = []; export const finished = (s: Save) => s;
//#end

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
