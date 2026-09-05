/**
 * The master art style, expressed as code.
 *
 * Every generated asset in this project pulls its colours from here so that the
 * whole game reads as one cohesive set. The two families are deliberately
 * opposed: the island is warm, saturated and organic; the expedition is cold,
 * desaturated and hard-edged. That contrast is the fastest way for a player to
 * read friend from foe on a small screen.
 *
 * See docs/STYLE_GUIDE.md for the rules these values encode.
 */

export const PALETTE = {
  /** Shared line colour. Every asset gets the same outline treatment. */
  outline: '#2a1d18',
  outlineSoft: '#3d2c22',

  // --- Island: jungle & growth -------------------------------------------
  jungleDeep: '#1e4d2b',
  jungleMid: '#2f7d3f',
  jungleLight: '#5fb35a',
  jungleHighlight: '#8fd46e',
  leafGold: '#c8d95c',

  // --- Island: earth, sand & wood ----------------------------------------
  sand: '#e8d3a0',
  sandDeep: '#d4b678',
  dirt: '#8c6239',
  dirtDeep: '#6b4a2f',
  wood: '#a87b4e',
  woodDeep: '#7a5634',
  thatch: '#d9ab5c',
  thatchDeep: '#a87a38',

  // --- Island: water ------------------------------------------------------
  waterDeep: '#1b4a6b',
  waterMid: '#2e7da8',
  waterLight: '#5fc0d4',
  foam: '#dff5f2',

  // --- Island: people -----------------------------------------------------
  skinDeep: '#6f4429',
  skinMid: '#8d5a3b',
  skinLight: '#a97250',
  hair: '#241813',
  hairSheen: '#3d2a20',

  // --- Island: clay, ceremony & accent ------------------------------------
  clay: '#e5793a',
  clayDeep: '#b8562a',
  gold: '#f2b138',
  ochre: '#c9452f',
  cotton: '#efe4cf',
  cottonDeep: '#c9b596',

  // --- Spirit / ability energy -------------------------------------------
  spirit: '#57e0c8',
  spiritDeep: '#2a9c8c',
  spiritViolet: '#7e5bc4',
  spiritPale: '#b79cf0',

  // --- Stone & cave -------------------------------------------------------
  stone: '#6e6a63',
  stoneLight: '#918c83',
  stonePale: '#b7b2a6',

  // --- Expedition: cold, desaturated, metallic ----------------------------
  steel: '#b8becd',
  steelMid: '#8a90a3',
  steelDeep: '#5b6076',
  invaderCloth: '#4a4e63',
  invaderClothDeep: '#33364a',
  invaderTrim: '#8e2b2b',
  invaderTrimLight: '#c04a42',
  invaderSkin: '#c99a76',
  invaderSkinDeep: '#a2764f',
  invaderHair: '#6b4a30',

  // --- UI -----------------------------------------------------------------
  uiPanel: '#1a2f38',
  uiPanelLight: '#27454f',
  uiEdge: '#e8d3a0',
  uiText: '#f4e9d4',
  uiTextDim: '#a99b81',
  health: '#d1483f',
  healthDark: '#7d2621',
  stamina: '#4fbf6a',
  staminaDark: '#276b39',
  xp: '#f2b138',
  xpDark: '#8a6318',
  danger: '#e8533a',
} as const;

export type PaletteColor = (typeof PALETTE)[keyof typeof PALETTE];

/**
 * Canonical light direction for the whole game: from the upper-left.
 * Asset generators use this to place highlights and shadows consistently.
 */
export const LIGHT = { x: -0.55, y: -0.83 } as const;

/** World tile size in pixels. Every environment tile aligns to this grid. */
export const TILE = 32;

/** Character sprite frame box, including 2px of room for the outline. */
export const CHAR_W = 32;
export const CHAR_H = 40;
