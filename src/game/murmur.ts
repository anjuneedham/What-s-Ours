import type { Kind } from '../actors/beast';
import { REG, bed, ground } from '../world/terrain';
import type { Game } from './game';

/** What they notice, and tell each other, while they walk. Nothing to do about any of it. Each is said once, ever. */
type When = 'any' | 'wind' | 'night' | 'dusk' | 'dawn' | 'water' | 'high' | 'snow' | 'storm' | 'thin' | 'cold' | 'fed' | 'wolf' | 'summer' | 'autumn' | 'spring' | Kind;
type Bit = [When, ...string[]];
const PLACE: Record<string, Bit[]> = {
  home: [
    ['any', 'He walks on the river side, always. She has tried being on the river side. He just goes round.'],
    ['any', 'There is a stone here that looks like a frog. They have both seen it. Neither of them has ever said so.', 'Frog, he says.'],
    ['any', 'They have made a path. She looks back, and there it is, in the grass. It was not there last year. It is them.'],
    ['any', 'He picks up a stone, looks at the edge, and puts it down again. He has done that nine times since the cave.'],
    ['spring', 'The first green things are the bitter ones. They eat them anyway, and pull the faces.'],
    ['summer', 'Flies. He has put mud on his whole head. It works. She holds out for as long as she can.'],
    ['autumn', 'Everything smells like the end of something, and also of mushrooms.'],
    ['snow', 'Their breath goes up in two lines. She tries to make hers go further. So does he. They have to stop, because it makes you dizzy.'],
    ['any', 'She tells him about the time she fell in the river. She does all the parts. He laughs at the wrong bit, and then she can see that it was the right bit.'],
    ['water', 'He never crosses without putting his hand in first. As if he was asking.'],
    ['any', 'What do your people do with their dead, she asks. It takes a while to ask, with hands. He shows her a sleeping person, curled up. And flowers? No. Just the person. Then he thinks. Yes. Sometimes.'],
    ['any', 'He has a way of scratching a wall as he goes past it. She used to think it was a sign. It is just that he likes the noise.'],
    ['high', 'You can see the smoke from here, if you left the fire in. It is very small. It is strange how much there is that is not it.'],
    ['any', 'They are carrying too much. They both know it. Neither of them is going to be the one to put something down.'],
    ['night', 'He stops, and points up. That one moves. All the others stay where they were put, and that one goes for walks.'],
    ['any', 'She has a sore tooth, at the back. He finds her a bit of bark to chew. It tastes like being told off.'],
  ],
  charysh: [
    ['any', 'Grass, as far as there is. It goes over all at once when the wind steps on it.'],
    ['any', 'He is walking faster than he does at home. He does not know it. She has to run two steps in every ten.'],
    ['any', 'Everything out here can see you. It is only that most of it does not care.'],
    ['any', 'He shows her where he fell off his father, as a small boy. There is nothing to see. He looks at it for some time.'],
    ['horse', 'The small one is behind the big one, and then it is in front, and then it is behind again. It is not going anywhere. It is just finding out about legs.'],
    ['any', 'His people walk in a line, he shows her. Biggest at the front. Smallest in the middle. He was in the middle. He makes a face about it.'],
    ['any', 'A lark goes up, and up, and it does not stop singing to breathe. They look at it until their necks hurt.'],
    ['dusk', 'The light comes in flat, under everything, and every grass has a shadow as long as a tree.'],
    ['any', 'There is a kind of onion here. You find it with your foot, by the smell. By noon they are both unbearable, and neither of them can tell.'],
    ['any', 'A hoof print, filled up with rain, and in the rain a beetle, going round and round the edge. She lets it climb out on a stalk.'],
    ['any', 'What is uncle like? He blows out his cheeks. He thinks, and shows her somebody giving away their food, and being angry about it.'],
  ],
  teletskoye: [
    ['water', 'It is so clear that she cannot tell where it starts. Then her foot tells her.'],
    ['any', 'The trees come all the way down to the edge and stop, as if they had been asked to wait there.'],
    ['any', 'He throws a flat stone. It hops, three times, and goes in. She throws one. It goes in.', 'She is still throwing them a good while later. Two. That was two.'],
    ['any', 'Somebody has been here with an axe of stone, and has cut down a thin tree, from every side, like a beaver. It must have taken all day.'],
    ['any', 'There are two kinds of wind here, and they come from the two ends, and they meet in the middle and have it out.'],
    ['water', 'A fish turns over, down there. It is only a shine. Neander has his hand up already, to show her how big. It was not that big.'],
    ['any', 'Cedar nuts. You bite it along the seam, not across. He is quick at it. She is getting there. There is a line of shells all the way back to the hill.'],
    ['night', 'The stars are all in the lake as well. She does not like to walk too near the edge of that.'],
    ['any', 'A small stream comes down between two rocks, making a remark. They step over it. It goes on making it.'],
    ['any', 'Wet boots, wet hair, wet wolf. The wolf has a way of sharing it.'],
    ['moose', 'It is eating with its whole head under the water. It comes up, streaming, and chews, and looks at them as if they had come in without knocking.'],
  ],
  belukha: [
    ['any', 'You put your foot where his foot was. It is half the work. After a while they change over, and she makes the holes.'],
    ['any', 'Her eyes hurt from the white. He rubs black from the fire under both of them. It helps, a bit. Then he does his own, and does it badly.'],
    ['any', 'Do not eat the snow. He is strict about it. It makes you colder from the inside. You put it in the skin, and the skin under your coat, and you wait.'],
    ['high', 'It is hard to breathe up here. It is as though somebody had been at the air before them.'],
    ['any', 'That cracking noise is the ice. It is walking down the mountain, very slowly, carrying stones. She wonders who for.'],
    ['any', 'Her fingers have stopped belonging to her. He puts them under his arm, and looks at the view, and says nothing about how cold they are.'],
    ['any', 'Something red on the snow. She stops. But it is only a sort of red that snow gets, on its own. It even smells sweet. The wolf is told not to.'],
    ['storm', 'They walk holding on to the same stick. She can feel him at the other end of it.'],
    ['any', 'A bird goes over, very high, going the same way that they are. It is not even flapping.'],
    ['dawn', 'The tips of the mountain go pink, while everything down here is still blue. Somebody up there has got a fire going.'],
  ],
  kurai: [
    ['any', 'Up a long hill, down a long hill. It is like walking over somebody sleeping. A lot of somebodies.'],
    ['any', 'Every stone here is round. You do not get round stones without water. He has another look over his shoulder.'],
    ['rhino', 'If you stand still, it forgets you. It cannot see much further than its own nose, although that is quite far.'],
    ['any', 'She is thinking about five people. He can tell. He starts a very long story, about a bird. It has no end. He is making it up as he goes.'],
    ['any', 'The ground is so dry that it has come apart into plates. If you step on the edge of one, it says so.'],
    ['any', 'A marmot stands up, and shouts, and goes in. Another one stands up. They are being told about, all the way along.'],
    ['wind', 'The wind has nothing to bump into. It comes from the edge of the world to here, and the first thing it meets is her left ear.'],
    ['any', 'What would you do, he asks. If you saw them. She walks on for a bit. I would like to have a look at them first, she shows him.'],
    ['any', 'A skull, very old, with a flower growing through the eye. He takes care to go round it.'],
    ['dusk', 'All the ripples have a dark side now, and a gold side. You can see how many. You cannot count them, but you can see how many.'],
  ],
  yenisei: [
    ['any', 'One of the stones has a stone on top of it, as big as a cave bear, and it is only touching in two places. They go past quite quickly.'],
    ['any', 'He says good morning to that one as well. It looked left out.'],
    ['any', 'Moss, so deep that it holds the print of your hand. She makes one. She does not blow red round it. It is just to say.'],
    ['any', 'A woodpecker. Then nothing. Then a woodpecker. It is having a think in between.'],
    ['any', 'If you had a brother, he starts. Then he stops, because she does.'],
    ['any', 'She climbs a small one, to see if she can. She can. It is getting down that nobody tells you about. He stands under it with his arms out, looking the other way.'],
    ['any', 'Red squirrel, black squirrel. The red one is winning.'],
    ['any', 'Their voices come back late, and lower. It is like walking with an older pair of themselves.'],
    ['night', 'The stones go black before the sky does. You could think they were leaning in.'],
    ['any', 'Under the big trees nothing grows, and nothing makes a noise, and they find that they are whispering.'],
    ['any', 'She finds a berry that is ripe before all the others. She bites it in half. It is not very big. It is the thought.'],
  ],
  baikal: [
    ['any', 'You shuffle. You do not lift your feet. They look like two very old people, going to see about something.'],
    ['any', 'He falls over. He lies there. It is quite comfortable, he shows her.'],
    ['any', 'The ice is black, and then white, and then green, and under the green there is more green.'],
    ['any', 'A crack runs out from under her foot, goes off across the lake, and can still be heard after it has gone.'],
    ['wind', 'If you open your coat, the wind will push you. He has found this out. He goes past her, standing up, not walking, with a look on his face.'],
    ['any', 'The wolf has stopped to lick the ice. Then she has to be helped.'],
    ['any', 'There is ice on his eyebrows, and on her hood, and it tinkles.'],
    ['any', 'Somewhere under here there are fish that have never been told about the sun.'],
    ['any', 'They took turns to pull her, she thinks. The old one. On the little sledge. A turn each, and the small one pushing, and being no help.'],
    ['dusk', 'The far mountains go first pink, and then not there.'],
  ],
  chara: [
    ['any', 'Up two steps, down one. The sand does not see why anyone would want to be up there.'],
    ['any', 'He has taken his boots off, and tied them round his neck. He shows her his toes. She takes hers off.'],
    ['any', 'There is snow on that side, and sand on this side, and in the middle, one flower, which has no opinion.'],
    ['any', 'A beetle has gone by. You can read all of it: here it was in a hurry, here it fell down, here it thought again.'],
    ['wind', 'The top of the dune is blowing away, very thin, like smoke. It comes down on the other side, one grain at a time. That is how a hill walks.'],
    ['any', 'She keeps wanting to shout. They are so near. He puts his hand flat, down, down. She knows. She knows.'],
    ['any', 'There is sand in the meat. There is sand in the wolf.'],
    ['any', 'What will you say to her? He has asked it with his whole face. She opens her mouth. She has had four years to think about it.', 'She shuts it again.'],
    ['dusk', 'As soon as the sun goes, the sand is cold. As quick as that. It was only borrowing.'],
    ['any', 'If you lie on your ear, you can hear the sand going past. It sounds like somebody saying hush.'],
  ],
  lena: [
    ['any', 'Smoke, and fish, and people. She can smell people. It has been so long that it makes her hungry and frightened at the same time.'],
    ['any', 'He has stopped to wash his face. He has never, in all the time that she has known him, stopped to wash his face.'],
    ['any', 'Someone has tied a bit of blue shell to a branch. It is not for anything. It turns round.'],
    ['water', 'A whole tree goes by on the water, with a bird standing on it, going to the sea.'],
    ['any', 'Her brother has a word for everything, and if he does not have one, he does not let that slow him down.'],
    ['any', 'Someone has made a small dam here, across a very small stream, and has been called home in the middle of it.'],
    ['any', 'Do I walk like her? she asks him. He looks. He walks behind her for a while. He nods, and then he wishes that he had thought first, and looks at her leg, and shows her: no, no, the top part.'],
    ['any', 'It is odd to hear people laughing when it is not one of the two of them.'],
    ['any', 'Neander is learning their names. He says each of them eleven times. Some of them have started to hide.'],
    ['dusk', 'Somebody is being called in for the night. Somebody is not coming.'],
  ],
  batagay: [
    ['any', 'The trees are not as tall as he is. They are old, though. He has looked at a broken one. He is polite to them.'],
    ['any', 'The ground gives, and comes back. It is like walking on something’s back.'],
    ['any', 'There are no birds. She had not known how much of the noise was birds.'],
    ['any', 'Your eyelashes freeze, and then you blink, and then you have to stand there holding your eyes until they let go.'],
    ['any', 'He is telling her about the sun. It has gone to see its mother, he thinks. It has been a long time. It will be back.'],
    ['any', 'A mosquito. Up here. In this. They both stop to look at it with respect.'],
    ['any', 'Her spit freezes before it lands. She calls him over to see. They lose some time.'],
    ['any', 'What if we are the last ones, she thinks. Then she thinks of the girl with the boots, and her brother, and the old one with the eye. It is just that they are not here. It is not the same thing.'],
    ['night', 'It is green up there. It moves like something under water. The wolf has decided not to look.'],
    ['any', 'He puts his hand on the ground, and leaves it there, and looks at her. Even in summer it is only thawed as deep as his arm. Under that it is winter, all the way.'],
  ],
  putorana: [
    ['any', 'Everything here is steps. She has started to think that even the clouds are.'],
    ['any', 'Falling water, on that side. Falling water, on this side. They have to shout, and there is nothing to shout about.'],
    ['any', 'He stops to eat a flower. The mammoths like them, he shows her. He would like to know what they know.'],
    ['any', 'She is as tall as her mother. She found that out, and then she had to go away and not be. She is getting used to it.'],
    ['mammoth', 'They walk so quietly. You would think it would be like trees falling. It is like somebody breathing.'],
    ['any', 'The ground hums. It gets into your teeth. You stop noticing, and then it stops, and you notice.'],
    ['any', 'Do you remember when you could not say my name? she asks him. He says it. He says it perfectly. He has been able to for years.'],
    ['any', 'A rainbow, and then another, the wrong way round, above it. He looks behind himself, to see who is doing it.'],
    ['any', 'He walks behind her now, when it is steep. He used to go in front. She has not said anything about it, and neither has he.'],
    ['high', 'You can see where they came from. Not the place. Only how far off the edge is.'],
  ],
};
const ANY: Bit[] = [
  ['any', 'She counts her teeth on the string without looking. Eleven. She was not worried. It is just what her thumb does.'],
  ['any', 'He hums when he is not listening to himself. It is always the same one. She has started doing it as well.'],
  ['any', 'He has found a good stick. He shows it to her. It is a good stick.', 'He has thrown the good stick away. He has found a better one.'],
  ['any', 'Would you rather, she asks him, be very cold, or very hungry? He considers it properly. It takes until the next hill.', 'Cold, he says. Then: is there food?'],
  ['any', 'If you walk with somebody for long enough, your feet start to land together. She changes step, to see. A bit later they are landing together.'],
  ['any', 'Something has bitten him. He shows her. She looks at it, and tells him that he will probably live. He would like her to look again.'],
  ['any', 'He has got a stone in his boot. He would rather walk on it than say so. She stops to look at nothing for a while, so that he can take it out.'],
  ['any', 'What is that for, she asks, about the ridge over his eyes. He feels it. He has never thought about it. Rain, he decides.'],
  ['any', 'There is a word that they both use, and neither of them knows whose it was. It means: careful, that is slippery.'],
  ['any', 'She mends her glove as she walks, with the bone point in her mouth. She talks round it. He understands about half. It is the usual half.'],
  ['any', 'He can carry more, and she can go for longer. By evening it comes out even.'],
  ['any', 'It was in a place like this that she used to talk to herself. She notices that she has not, for a long time.'],
  ['any', 'He asks her how many winters she has. She shows him. He shows her his. They are not completely sure about either.'],
  ['any', 'A feather. She puts it in his hair. He walks for the rest of the day with his head very level.'],
  ['any', 'They are having an argument about whether that is a rock or a bear. It gets quite heated. The rock gets up. No, it does not. It is a rock.'],
  ['wolf', 'The wolf goes ahead, and then she comes back, and looks at them, and goes ahead. She has walked twice as far as they have. She thinks they are ill.'],
  ['wolf', 'The wolf has found something dead, and she has rolled in it. She is extremely happy. She would like everyone to have some.'],
  ['wolf', 'The wolf stops with one paw up. They stop. They all three listen. She puts the paw down. It was only something that she wanted to be sure of.'],
  ['wolf', 'The wolf is sleeping on her feet. No, she is not. She just wanted to see whether they would go on without her.'],
  ['night', 'You see better at the edge of your eye than in the middle. He taught her that. You have to look at what you do not want to see.'],
  ['night', 'They walk closer together in the dark. Nobody decided it.'],
  ['dusk', 'This is the hour when everything that sleeps in the day wakes up, and everything that sleeps at night has not lain down yet. It is crowded.'],
  ['dawn', 'Wet to the knees, and every web has beads on it. She walks in front, and gets all of them in the face.'],
  ['thin', 'His stomach says something. Hers answers it.'],
  ['cold', 'She has got her hands inside her sleeves, and he has got his inside his, and they look as if they had come out without any.'],
  ['fed', 'He is full. It makes him slow, and fond of things. He pats a tree.'],
  ['storm', 'They walk bent over, like people looking for something small.'],
  ['storm', 'You cannot talk in this. It is not so bad. They were never going to say very much.'],
  ['wind', 'Turn your face until both ears are the same loudness. That is where it is coming from. Everything in front of you does not know about you yet, and everything behind you does.'],
  ['wind', 'She can smell rain in it, and stone, and very faintly somebody else’s fire. Then only rain.'],
  ['water', 'Drink before you are thirsty, he says. It is one of his rules. He has about nine.'],
  ['high', 'You always climb the last bit faster than the rest. It is to see. And then it is only more of it, and that is good as well.'],
  ['deer', 'One of them has its head up. It is always the same one. The others can eat because of it. She wonders if they take turns.'],
  ['deer', 'They have not seen us, he shows her, very small. Shall we? No. Not today. They stand there for a moment, being nobody.'],
  ['horse', 'They stand head to tail, two and two, so that each one can keep the flies off the other one’s face.'],
  ['moose', 'It goes through the thicket like smoke. All of that, and not one branch says anything.'],
  ['hyena', 'They are saying something funny about somebody. She hopes that it is somebody else.'],
  ['wolf', '{wolf} has seen something, a long way off, that walks as she does. She looks at it for as long as it is there.'],
  ['bear', 'It has turned over every stone along here, and has put none of them back.'],
  ['lion', 'It is lying on its back with all four feet in the air. They go round. A long way round.'],
];
export class Murmur {
  private rest = 20; private n = 0; private busy = false;
  constructor(private g: Game) {}
  reset() { this.rest = 24; this.n = 0; this.busy = false; }
  private fits(w: When, bed0: number): boolean {
    const g = this.g, h = g.sky.hour, r = g.season === 'winter'; switch (w) {
      case 'any': return true; case 'wind': return g.wind.matters && g.sky.storm < 0.4; case 'night': return h > 21.5 || h < 4.5; case 'dusk': return h > 17.5 && h < 20.5; case 'dawn': return h > 5 && h < 8; case 'water': return bed0 < 2.2 && !REG?.ice && !r; case 'high': return ground(g.me.pos.x, g.me.pos.z) > 15; case 'snow': return r; case 'storm': return g.sky.storm > 0.5;
      case 'thin': return g.food < 45; case 'cold': return g.warm < 45; case 'fed': return g.food > 92; case 'summer': case 'autumn': case 'spring': return g.season === w; case 'wolf': return !!g.wolf;
      default: return g.animals.some((a) => a.kind === w && a !== g.wolf && !a.dead && !a.hostile && a.mode !== 'flee' && a.dist(g.me.pos) < 75 && Math.cos(g.me.yawTo(a.pos) - g.cam.yaw) > 0.55);
    }
  }
  /** Called while nothing else is going on, with how long it has been quiet. */
  update(dt: number, quiet: number) {
    const g = this.g; this.rest -= dt; if (this.busy || this.rest > 0 || quiet < 12 || g.me.speed < 0.8 || !g.duo || g.mate.down || !g.wild || g.wiping || g.pointing || g.me.crouch || g.foeNear(g.me.pos, 40)) return; const m = (g.road.mem.said ??= []), id = REG?.id ?? 'home', b = bed(g.me.pos.x, g.me.pos.z);
    const pool = [...(PLACE[id] ?? []).map((q, i) => [q, id + i] as const), ...ANY.map((q, i) => [q, 'a' + i] as const)].filter(([q, k]) => !m.includes(k) && this.fits(q[0], b)); if (!pool.length) { this.rest = 60; return; }
    // Something in front of them comes before something in general.
    const now = pool.filter(([q]) => q[0] !== 'any'), L = now.length && Math.random() < 0.6 ? now : pool, [bit, key] = L[Math.floor(Math.random() * L.length)]; m.push(key); void this.say(bit); this.rest = ++this.n % 5 === 0 ? 80 : 26 + Math.random() * 16;
  }
  private async say(b: Bit) { this.busy = true; const s = this.g.story, L = b.slice(1); for (const [i, t] of L.entries()) { if (i && (this.g.frozen || this.g.road.card)) break; s.bark(t); if (i < L.length - 1) await s.wait(4.5 + t.length * 0.05); } this.busy = false; }
}
