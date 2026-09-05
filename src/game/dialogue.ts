/**
 * Villager dialogue.
 *
 * Flavour only — nothing here gates progression. Lines shift as the player
 * clears more of the island, so returning to the opening level after a long
 * campaign does not feel frozen in time.
 */

import type { Progress } from './progress';

export interface DialogueLine {
  speaker: string;
  text: string;
}

export interface Conversation {
  lines: DialogueLine[];
}

const LINES: Record<string, string[][]> = {
  // [early, midway, late]
  elder: [
    [
      'You feel it too, then. The air has been wrong since the tall ships came.',
      'Strangers walk our jungle. They count our trees like a man counts his own harvest.',
      'Carry the Turning Wind with you. The storm has always answered this island.',
    ],
    ['You have pushed them off the coast. They will send more, and better.'],
    ['They said this island had no one on it worth asking. You have corrected them.'],
  ],
  gatherer: [
    ['Fruit heals a body faster than worry does. Take some with you.'],
    ['We are drying twice the usual harvest. Just in case.'],
    ['My daughter wants to learn the club. I told her to ask you.'],
  ],
  fisher: [
    ['Their ships sit past the reef and do not move. Nothing good waits that patiently.'],
    ['Watch the ones with the bows. They will not close with you - they do not need to.'],
    ['I took the canoe out past the point today. First time in a long while.'],
  ],
  child: [
    ['Are you really going out there? Can I come? ...No? Fine.'],
    ['I have been practising on the trees. The trees are winning.'],
    ['Tell it again. The part with the wind. Please?'],
  ],
};

export function conversationFor(npcId: string, name: string, progress: Progress): Conversation {
  const stars = progress.totalStars;
  const stage = stars >= 24 ? 2 : stars >= 8 ? 1 : 0;
  const options = LINES[npcId] ?? [['The island holds. For now.']];
  const lines = options[Math.min(stage, options.length - 1)];
  return { lines: lines.map((text) => ({ speaker: name, text })) };
}
