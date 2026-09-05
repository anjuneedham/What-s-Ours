/**
 * NPC dialogue.
 *
 * Lines are chosen from the current quest stage, and the elder's lines are the
 * only ones that move it forward. The story is deliberately a fantasy: it takes
 * inspiration from the Caribbean setting without presenting itself as history.
 */

import type { Progress } from './progress';

export interface DialogueLine {
  speaker: string;
  text: string;
}

export type DialogueEffect = 'none' | 'acceptQuest' | 'completeQuest';

export interface Conversation {
  lines: DialogueLine[];
  effect: DialogueEffect;
}

export function conversationFor(npcId: string, name: string, progress: Progress): Conversation {
  const stage = progress.quest.stage;

  if (npcId === 'elder') {
    switch (stage) {
      case 'unmet':
        return {
          effect: 'acceptQuest',
          lines: [
            { speaker: name, text: 'You feel it too, then. The air has been wrong since the tall ships came.' },
            { speaker: name, text: 'Strangers walk our jungle. They count our trees like a man counts his own harvest.' },
            { speaker: name, text: 'Take the north path. Drive their scouts back to the shore - six of them, no more killing than that.' },
            { speaker: name, text: 'Carry the Turning Wind with you. The storm has always answered this island.' },
          ],
        };
      case 'hunting':
        return {
          effect: 'none',
          lines: [
            { speaker: name, text: `Six scouts, and you have turned back ${progress.quest.scoutsDriven}.` },
            { speaker: name, text: 'Rest if you must. The guavas along the trail are good this season.' },
          ],
        };
      case 'return':
        return {
          effect: 'completeQuest',
          lines: [
            { speaker: name, text: 'The jungle is quiet again. I can hear the birds from here.' },
            { speaker: name, text: 'They will come back with more than scouts next time. We both know it.' },
            { speaker: name, text: 'But tonight the fire is ours, the shore is ours, and you are the reason.' },
          ],
        };
      case 'complete':
        return {
          effect: 'none',
          lines: [
            { speaker: name, text: 'Sit. Eat. Tomorrow we build, and we watch the water.' },
          ],
        };
    }
  }

  const chatter: Record<string, Partial<Record<typeof stage, string[]>>> = {
    gatherer: {
      unmet: ['The elder has been watching the north path all morning. Go and speak with her.'],
      hunting: ['Fruit heals a body faster than worry does. Take some with you.'],
      return: ['You came back. I did not let myself expect that.'],
      complete: ['We are drying twice the usual harvest. Just in case.'],
    },
    fisher: {
      unmet: ['Their ships sit past the reef and do not move. Nothing good waits that patiently.'],
      hunting: ['Watch the ones with the bows. They will not close with you - they do not need to.'],
      return: ['The water carried the sound of it all the way down here.'],
      complete: ['I will take the canoe out again tomorrow. First time in a while.'],
    },
    child: {
      unmet: ['Are you really going into the jungle? Can I come? ...No? Fine.'],
      hunting: ['I am going to be a warrior too. I have been practising on the trees.'],
      return: ['You are back! Was it loud? It sounded loud from here.'],
      complete: ['Tell it again. The part with the wind. Please?'],
    },
  };

  const line = chatter[npcId]?.[stage]?.[0] ?? 'The island holds. For now.';
  return { effect: 'none', lines: [{ speaker: name, text: line }] };
}
