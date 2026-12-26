import type { Prop } from './lands';
/** Old things along the way. Nothing to collect: each says a little about who and what was here before, and the last ties them together. */
export interface Trace { k: Prop; t: string; all?: string }
export const TRACES: Record<string, Trace[]> = {
  charysh: [
    { k: 'hearth', t: 'An old fire, with grass growing in it. Somebody camped where you can see both ends of the valley and nobody can see you.' },
    { k: 'bones', t: 'A horse, a long time dead. There are cuts on the long bones, all in the same places, where the meat lets go easiest.' },
    { k: 'flint', t: 'Broken stone, all in one heap, on one side of a sitting place. Whoever it was held the hammer in the left hand.', all: 'The fire, the horse, and the stone are all the same distance apart: as far as you would walk with something heavy. Every one of those people went home the same way Neander’s uncle does.' }],
  teletskoye: [
    { k: 'tree', t: 'A tree, lying the way they all lie here, with its head to the north. One wind did that. One night.' },
    { k: 'shell', t: 'Shells, a long way up the bank. Either somebody carried their dinner up here, or the lake came up to have a look.' },
    { k: 'hearth', t: 'A ring of stones, and above it a second ring, and above that a third. They kept moving the fire uphill.', all: 'So the lake does come up. The shells were not dinner. Everybody who ever lived here knew one thing that they two did not: put your bed higher than you think.' }],
  belukha: [
    { k: 'stones', t: 'Stones, in a heap with a hollow in it. All of the hollows on this mountain have their backs to the same side.' },
    { k: 'antlers', t: 'Antlers, wedged upright between rocks, and too neat for a wolf. When the snow is over your head you would still see the tips.' },
    { k: 'ice', t: 'The ice here has dirt in it, in lines, like the lines in a hoof. Every dark one is a summer.', all: 'Shelters with their backs to the wind, and antlers to find them by. People have been going over this pass for more summers than there are lines in the ice, and every one of them was as cold as this.' }],
  kurai: [
    { k: 'stones', t: 'One stone, as big as a tent, with nothing like it for a day in any direction. It has scratches along its belly. It did not walk here.' },
    { k: 'prints', t: 'A one-horn’s path. It is worn down to the height of her knee, and it goes round something that is not there any more.' },
    { k: 'shell', t: 'Water snails, turned to stone, on the top of a hill.', all: 'A lake. All of this was the bottom of a lake, and it had ice for a wall, and one day the wall let go. That is what made the long hills. The one-horns are still walking round the edge of it.' }],
  yenisei: [
    { k: 'nest', t: 'A bees’ tree, opened on one side with a stone tool, and stopped up again with moss. They wanted the bees to stay.' },
    { k: 'red', t: 'Old red on a stone, under the new red. And under that, some that is nearly brown.' },
    { k: 'hearth', t: 'A little fireplace, about as wide as two hands. Next to it, a row of pebbles, in order of size.', all: 'The honey, the paint on top of paint, the small fire. This is not a place people pass through. It is where they bring their children.' }],
  baikal: [
    { k: 'stones', t: 'Flat stones, on edge, in the shape of a very large fish. Or it is a windbreak. It could be both.' },
    { k: 'skull', t: 'Something with tusks, that died on the shore and faced the water while it did it. The rings on the tusk are thin at the end. Bad years.' },
    { k: 'ice', t: 'The ice has cracked and frozen, and cracked and frozen, all along one line. Underneath there is a line in the ground that does the same.', all: 'The whole lake is a crack, she thinks. It is the place where the ground is coming apart, very slowly, and this is only the water that fell in.' }],
  chara: [
    { k: 'tree', t: 'The top of a tree. The rest of it is underneath, still standing up.' },
    { k: 'hearth', t: 'A fireplace, half in the dune. There is another edge of it on the other side. The sand went right over, and out, and left it.' },
    { k: 'bones', t: 'Bones, polished by the sand until they look like something somebody made.', all: 'It walks. The dune has walked over the tree, and is walking off the fireplace. If you sat here for long enough you would be under it, and then you would not be.' }],
  lena: [
    { k: 'shell', t: 'A heap of mussel shells as high as her waist, with grass on it. It has taken a great many suppers to do that.' },
    { k: 'carving', t: 'A piece of root with a bit of a face in it. The rest of the face is what the root had already.' },
    { k: 'grave', t: 'A small place, with red ground, and stones set round it by somebody who was careful about which.', all: 'They ate here, and they made things, and they buried somebody here and did not move away. You would not have to ask where home was. You could just look down.' }],
  batagay: [
    { k: 'tree', t: 'Every tree up here leans, and no two of them the same way. The ground has been turning over in its sleep.' },
    { k: 'bones', t: 'A horse’s jaw, small, with teeth like a horse that ate nothing but grass. There is no grass here now.' },
    { k: 'ice', t: 'Ice, going down in a wedge, like something driven in. The top of it is this winter. She cannot see the bottom.', all: 'It was grass once, and there were horses, and it was already cold. Every winter the ice has gone in a little further, and it has not come out yet.' }],
  putorana: [
    { k: 'stones', t: 'Black stone, with six sides, as if somebody had cut it. Next to it are a hundred more. Nobody has that much time.' },
    { k: 'tusk', t: 'One tusk, worn flat along the underneath. It has been pushing snow off grass for fifty winters.' },
    { k: 'prints', t: 'A mammoth path, worn into rock. Into rock. With feet.', all: 'The steps were here first, and then the herd. The herd has been going up them for so long that it has made steps of its own.' }],
};
