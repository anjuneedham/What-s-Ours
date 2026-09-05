/**
 * Parameterised character sprite generator.
 *
 * Every person in the game — player, invaders, villagers — comes out of this one
 * function with a different `CharacterLook`. That is deliberate: a single
 * builder is the cheapest way to guarantee the "consistent visual language"
 * the style guide demands, and it means silhouette differences between factions
 * are a matter of deliberate parameter choices rather than accident.
 */

import { CHAR_H, CHAR_W, PALETTE } from '../palette';
import { buildFrames, ellipse, limb, poly, shade, taper, type Ctx, type Frames } from '../draw';

export type Dir = 'down' | 'side' | 'up';
export type AnimName = 'idle' | 'walk' | 'attack' | 'hurt' | 'death' | 'victory';
export type WeaponKind = 'none' | 'macana' | 'spear' | 'sword' | 'crossbow' | 'staff' | 'basket';
export type HairStyle = 'long' | 'short' | 'bun' | 'bald';
export type Headgear = 'none' | 'band' | 'feather' | 'elder' | 'morion' | 'plume';

export interface CharacterLook {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  /** Main garment colour. */
  cloth: string;
  /** Sash / band / accent colour. */
  trim: string;
  weapon: WeaponKind;
  headgear: Headgear;
  /** 0.85 = slight, 1.25 = broad. Drives torso and limb width. */
  build: number;
  /** Overall scale multiplier around the character's feet. */
  height: number;
  /** Steel breastplate over the garment (expedition troops). */
  armor: boolean;
  /**
   * Bare chest with a sash, rather than a covered torso. Islanders read as
   * warm skin against a bright hip cloth; the expedition is covered and cold.
   */
  bareTorso: boolean;
  cape: string | null;
  beard: string | null;
  /** Ceremonial stripe across the eyes, or null. */
  facePaint: string | null;
}

export const ANIM_FRAMES: Record<AnimName, number> = {
  idle: 4,
  walk: 8,
  attack: 6,
  hurt: 4,
  death: 6,
  victory: 6,
};

export type CharacterSet = Record<AnimName, Record<Dir, Frames>>;

const DIRS: readonly Dir[] = ['down', 'side', 'up'];

// Frame layout. The character stands on GY so that sprites of different heights
// still line up on the same ground plane.
const CX = CHAR_W / 2;
const GY = CHAR_H - 2;

interface Pose {
  bob: number;
  sink: number;
  tilt: number;
  lean: number;
  step: number;
  armSwing: number;
  weaponAngle: number;
  raise: number;
  squash: number;
}

function pose(anim: AnimName, i: number): Pose {
  const base: Pose = {
    bob: 0,
    sink: 0,
    tilt: 0,
    lean: 0,
    step: 0,
    armSwing: 0,
    weaponAngle: 0,
    raise: 0,
    squash: 1,
  };

  switch (anim) {
    case 'idle': {
      const phase = (i / ANIM_FRAMES.idle) * Math.PI * 2;
      return { ...base, bob: -0.6 * Math.sin(phase), armSwing: 0.14 * Math.sin(phase) };
    }
    case 'walk': {
      const phase = (i / ANIM_FRAMES.walk) * Math.PI * 2;
      return {
        ...base,
        step: Math.sin(phase),
        armSwing: -Math.sin(phase),
        bob: -Math.abs(Math.sin(phase)) * 1.15,
        squash: 1 + Math.abs(Math.cos(phase)) * 0.02,
      };
    }
    case 'attack': {
      // Frames 0-1 wind up, 2-3 land the blow, 4-5 recover.
      const angle = [-0.62, -1.15, 0.58, 1.05, 0.66, 0.2][i] ?? 0;
      const lean = [-1.1, -1.7, 1.9, 2.5, 1.2, 0.35][i] ?? 0;
      const bob = [0.3, 0.55, -0.45, -0.2, 0, 0][i] ?? 0;
      return { ...base, weaponAngle: angle, lean, bob, armSwing: lean * 0.28 };
    }
    case 'hurt': {
      const lean = [-2.5, -1.9, -1.05, -0.4][i] ?? 0;
      return { ...base, lean, tilt: lean * 0.07, bob: [-0.7, -0.3, 0, 0][i] ?? 0, raise: 0.4 };
    }
    case 'death': {
      const k = i / (ANIM_FRAMES.death - 1);
      return { ...base, tilt: k * 1.5, sink: k * 5, squash: 1 - k * 0.14, raise: -0.5 * k };
    }
    case 'victory': {
      const bob = [0, -2.4, -4.2, -3.1, -1.2, -0.3][i] ?? 0;
      const angle = [-0.25, -0.9, -1.5, -1.5, -1.2, -0.85][i] ?? 0;
      return { ...base, bob, weaponAngle: angle, raise: 1, armSwing: -0.2 };
    }
  }
}

// --- weapons ---------------------------------------------------------------

/** Draws a weapon in hand-local space: the blade points along -y at angle 0. */
function drawWeapon(ctx: Ctx, kind: WeaponKind, hx: number, hy: number, angle: number): void {
  if (kind === 'none') return;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);

  switch (kind) {
    case 'macana': {
      // A flat hardwood war club. The paddle is deliberately paler than any
      // skin tone so it stays legible against the hand that holds it.
      const pale = '#d9b483';
      taper(ctx, 0, 1, 0, -7, 1.4, 1.6, PALETTE.woodDeep);
      poly(
        ctx,
        [
          [-3.4, -6],
          [3.4, -6],
          [2.6, -15.5],
          [-2.6, -15.5],
        ],
        pale,
      );
      poly(
        ctx,
        [
          [0, -6],
          [3.4, -6],
          [2.6, -15.5],
          [0, -15.5],
        ],
        shade(pale, -0.22),
      );
      ctx.fillStyle = PALETTE.clay;
      ctx.fillRect(-2.9, -11.6, 5.8, 1.3);
      ctx.fillRect(-2.7, -8.9, 5.4, 1.1);
      break;
    }
    case 'spear': {
      taper(ctx, 0, 3, 0, -13, 1.1, 0.9, PALETTE.wood);
      poly(
        ctx,
        [
          [0, -19.5],
          [2, -12.5],
          [0, -13.8],
          [-2, -12.5],
        ],
        PALETTE.stonePale,
      );
      ctx.fillStyle = PALETTE.clay;
      ctx.fillRect(-1.5, -12.6, 3, 1.2);
      break;
    }
    case 'sword': {
      taper(ctx, 0, 2, 0, -3, 1.2, 1.2, PALETTE.woodDeep);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(-3.4, -4.6, 6.8, 1.6);
      poly(
        ctx,
        [
          [-1.5, -4.6],
          [1.5, -4.6],
          [1.2, -15],
          [0, -17],
          [-1.2, -15],
        ],
        PALETTE.steel,
      );
      poly(
        ctx,
        [
          [-1.5, -4.6],
          [0, -4.6],
          [0, -16],
          [-1.2, -15],
        ],
        PALETTE.steelMid,
      );
      break;
    }
    case 'crossbow': {
      // Held across the body: a wide horizontal limb over a short stock.
      taper(ctx, 0, 2, 0, -9, 1.4, 1.1, PALETTE.woodDeep);
      ctx.save();
      ctx.translate(0, -7.5);
      poly(
        ctx,
        [
          [-7.5, -0.6],
          [7.5, -0.6],
          [7.5, 1],
          [-7.5, 1],
        ],
        PALETTE.steelDeep,
      );
      ctx.fillStyle = PALETTE.cottonDeep;
      ctx.fillRect(-7.2, -1.9, 14.4, 0.8);
      ctx.restore();
      break;
    }
    case 'staff': {
      taper(ctx, 0, 3, 0, -15, 1.2, 1, PALETTE.wood);
      ellipse(ctx, 0, -16.6, 2.6, 2.6, PALETTE.spirit);
      ellipse(ctx, -0.7, -17.4, 1.1, 1.1, PALETTE.foam, false);
      break;
    }
    case 'basket': {
      poly(
        ctx,
        [
          [-4, -1],
          [4, -1],
          [3, 4],
          [-3, 4],
        ],
        PALETTE.thatch,
      );
      ctx.fillStyle = PALETTE.thatchDeep;
      ctx.fillRect(-4, -1.4, 8, 1);
      break;
    }
  }
  ctx.restore();
}

// --- head ------------------------------------------------------------------

function drawHead(ctx: Ctx, look: CharacterLook, dir: Dir, cx: number, cy: number, r: number): void {
  const facingAway = dir === 'up';
  const sideShift = dir === 'side' ? -1.2 : 0;

  // Hair mass sits behind the skull so it reads in the silhouette.
  if (look.hairStyle !== 'bald') {
    const back = look.hairStyle === 'long' ? r * 1.2 : r * 1.08;
    ellipse(ctx, cx + sideShift, cy - r * 0.05, back, back, look.hair, false);
    if (look.hairStyle === 'long') {
      ellipse(ctx, cx + sideShift, cy + r * 0.8, r * 0.92, r * 0.85, look.hair, false);
    }
  }

  ellipse(ctx, cx, cy, r, r * 0.96, look.skin);

  if (facingAway) {
    // Back of the head: hair only, no features.
    if (look.hairStyle !== 'bald') {
      ellipse(ctx, cx, cy - r * 0.08, r * 0.95, r * 0.88, look.hair, false);
    }
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.96, 0, 0, Math.PI * 2);
    ctx.clip();

    // Fringe: a solid cap over the top of the face.
    if (look.hairStyle !== 'bald') {
      ellipse(ctx, cx, cy - r * 0.78, r * 1.05, r * 0.72, look.hair, false);
    }
    if (look.facePaint) {
      ctx.fillStyle = look.facePaint;
      ctx.fillRect(cx - r, cy - r * 0.18, r * 2, r * 0.42);
    }
    ctx.restore();

    ctx.fillStyle = PALETTE.outline;
    const eyeY = cy - r * 0.02;
    if (dir === 'side') {
      ctx.fillRect(cx + r * 0.3, eyeY, 1.5, 1.8);
    } else {
      ctx.fillRect(cx - r * 0.62, eyeY, 1.5, 1.8);
      ctx.fillRect(cx + r * 0.24, eyeY, 1.5, 1.8);
    }

    if (look.beard) {
      ellipse(ctx, cx + (dir === 'side' ? 1 : 0), cy + r * 0.66, r * 0.66, r * 0.46, look.beard, false);
    }
  }

  if (look.hairStyle === 'bun') {
    ellipse(ctx, cx + sideShift, cy - r * 1.16, r * 0.46, r * 0.46, look.hair, false);
  }

  drawHeadgear(ctx, look, dir, cx, cy, r);
}

function drawHeadgear(ctx: Ctx, look: CharacterLook, dir: Dir, cx: number, cy: number, r: number): void {
  switch (look.headgear) {
    case 'none':
      return;
    case 'band': {
      ctx.fillStyle = look.trim;
      ctx.fillRect(cx - r * 1.02, cy - r * 0.6, r * 2.04, 1.7);
      break;
    }
    case 'feather': {
      ctx.fillStyle = look.trim;
      ctx.fillRect(cx - r * 1.02, cy - r * 0.6, r * 2.04, 1.7);
      const lean = dir === 'side' ? -1 : 1;
      const fx = cx + 2.2 * lean;
      taper(ctx, fx, cy - r * 0.75, fx + 3 * lean, cy - r * 2.7, 1.7, 0.3, PALETTE.ochre);
      taper(ctx, fx + 0.4 * lean, cy - r * 0.95, fx + 2.4 * lean, cy - r * 2.3, 0.9, 0.2, PALETTE.gold);
      break;
    }
    case 'elder': {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(cx - r * 1.05, cy - r * 0.72, r * 2.1, 2);
      for (const [dx, tint] of [
        [-2.6, PALETTE.ochre],
        [0, PALETTE.cotton],
        [2.6, PALETTE.clay],
      ] as const) {
        taper(ctx, cx + dx * 0.6, cy - r * 0.8, cx + dx, cy - r * 2.8, 1.4, 0.4, tint);
      }
      break;
    }
    case 'morion':
    case 'plume': {
      // The expedition's crested helmet: the hard, symmetrical shape that
      // separates invaders from the island at a glance.
      ellipse(ctx, cx, cy - r * 0.42, r * 1.12, r * 0.92, PALETTE.steel);
      poly(
        ctx,
        [
          [cx - r * 1.5, cy - r * 0.28],
          [cx + r * 1.5, cy - r * 0.28],
          [cx + r * 1.05, cy + r * 0.12],
          [cx - r * 1.05, cy + r * 0.12],
        ],
        PALETTE.steelMid,
      );
      ctx.fillStyle = PALETTE.steelDeep;
      ctx.fillRect(cx - 0.7, cy - r * 1.4, 1.4, r * 1.1);
      if (look.headgear === 'plume') {
        ellipse(ctx, cx, cy - r * 1.7, 2.1, 3.2, PALETTE.invaderTrim);
        ellipse(ctx, cx - 0.6, cy - r * 1.95, 1, 1.5, PALETTE.invaderTrimLight, false);
      }
      break;
    }
  }
}

// --- body ------------------------------------------------------------------

function paintCharacter(ctx: Ctx, look: CharacterLook, dir: Dir, anim: AnimName, frame: number): void {
  const p = pose(anim, frame);
  const B = look.build;

  ctx.translate(CX, GY);
  ctx.rotate(p.tilt);
  ctx.scale(look.height, look.height * p.squash);
  ctx.translate(-CX, -GY + p.sink);

  // Proportions lean chibi on purpose: a large head is what makes a 32px
  // character readable on a phone.
  const bodyY = p.bob;
  const headR = 6.3;
  const headCY = GY - 24.5 + bodyY;
  const shoulderY = GY - 17.5 + bodyY;
  const hipY = GY - 9.5 + bodyY;
  const sideways = dir === 'side';
  const torsoW = (sideways ? 8.4 : 10.4) * B;
  const legW = 3.6 * B;
  const armW = 3 * B;
  const armLen = 7.5;
  const lean = p.lean;

  const torsoColor = look.bareTorso ? look.skin : look.cloth;
  const legColor = look.bareTorso ? look.skin : shade(look.cloth, -0.3);

  const legSpread = sideways ? 0 : 2.6;
  const stepX = sideways ? p.step * 3.2 : p.step * 1.7;
  const stepY = sideways ? 0 : Math.abs(p.step) * -1.9;

  if (look.cape) {
    poly(
      ctx,
      [
        [CX - torsoW * 0.72 + lean * 0.4, shoulderY - 1],
        [CX + torsoW * 0.72 + lean * 0.4, shoulderY - 1],
        [CX + torsoW * 0.95, hipY + 8],
        [CX - torsoW * 0.95, hipY + 8],
      ],
      look.cape,
    );
  }

  // Back leg first so the rear limb sits behind the body.
  limb(ctx, CX - legSpread - legW / 2 - stepX, hipY - 1, legW, GY - hipY + 1 - stepY, shade(legColor, -0.22));
  limb(ctx, CX + legSpread - legW / 2 + stepX, hipY - 1, legW, GY - hipY + 1 + stepY, legColor);

  // Hip cloth: the strongest colour block, and the anchor of the silhouette.
  limb(ctx, CX - torsoW / 2 - 0.4 + lean * 0.4, hipY - 3.4, torsoW + 0.8, 5.6, look.cloth, 1.6);
  ctx.fillStyle = look.trim;
  ctx.fillRect(CX - torsoW / 2 - 0.4 + lean * 0.4, hipY - 3.6, torsoW + 0.8, 1.4);

  // Rear arm.
  limb(ctx, CX - torsoW / 2 - armW * 0.5 + lean * 0.5, shoulderY + 0.5 - p.armSwing * 1.5, armW, armLen, shade(look.skin, -0.22));

  // Torso.
  limb(ctx, CX - torsoW / 2 + lean * 0.5, shoulderY - 1, torsoW, hipY - shoulderY + 2, torsoColor, 2.2);

  if (look.armor) {
    limb(ctx, CX - torsoW / 2 + 0.5 + lean * 0.5, shoulderY - 0.8, torsoW - 1, hipY - shoulderY + 1.4, PALETTE.steel, 2);
    ctx.fillStyle = PALETTE.steelDeep;
    ctx.fillRect(CX - 0.5 + lean * 0.5, shoulderY - 0.8, 1, hipY - shoulderY + 1.4);
  } else {
    // A woven band across the chest: the island's answer to a breastplate.
    ctx.fillStyle = look.trim;
    ctx.save();
    ctx.translate(CX + lean * 0.5, shoulderY + 3);
    ctx.rotate(-0.32);
    ctx.fillRect(-torsoW * 0.62, -1.1, torsoW * 1.24, 2.2);
    ctx.restore();
  }

  // Neck shadow separates head from torso without relying on the outline.
  ellipse(ctx, CX + lean * 0.7, shoulderY - 1.4, headR * 0.52, 1.5, shade(look.skin, -0.4), false);

  drawHead(ctx, look, dir, CX + lean * 0.85, headCY, headR);

  // Front arm and weapon.
  const handRaise = p.raise * -4;
  const frontArmX = CX + torsoW / 2 - armW * 0.5 + lean * 0.8;
  const frontArmY = shoulderY + 0.5 + p.armSwing * 1.5;
  limb(ctx, frontArmX, frontArmY + handRaise * 0.35, armW, armLen, look.skin);

  const handX = frontArmX + armW / 2 + (sideways ? 2 : 1.4);
  const handY = frontArmY + armLen + handRaise;
  drawWeapon(ctx, look.weapon, handX, handY, p.weaponAngle);

  if (!look.armor) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(frontArmX - 0.2, frontArmY + armLen - 2.2, armW + 0.4, 1);
  }
}

export function buildCharacter(look: CharacterLook): CharacterSet {
  const set = {} as CharacterSet;
  for (const anim of Object.keys(ANIM_FRAMES) as AnimName[]) {
    const byDir = {} as Record<Dir, Frames>;
    for (const dir of DIRS) {
      byDir[dir] = buildFrames(ANIM_FRAMES[anim], CHAR_W, CHAR_H, (ctx, frame) =>
        paintCharacter(ctx, look, dir, anim, frame),
      );
    }
    set[anim] = byDir;
  }
  return set;
}
