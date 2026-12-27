import { Color, Vector2, Vector3 } from 'three';

/** Uniforms shared by terrain, grass, foliage and water, so one change turns the whole valley. */
export const U = {
  uTime: { value: 0 },
  uSnow: { value: 0 },
  uWind: { value: 0.4 },
  /** Where the wind is going, and how far it has blown so far. */
  uDir: { value: new Vector2(0.8, 0.6) },
  uDrift: { value: new Vector2() },
  uGrassA: { value: new Color('#5d7a34') },
  uGrassB: { value: new Color('#8d9a4a') },
  uEye: { value: new Vector3() },
  uHor: { value: new Color('#bcd3da') },
  uTop: { value: new Color('#3f7fb8') },
  /** 1 in open sunshine, 0 at night, in storms and in the cave: how much passing clouds matter. */
  uSun: { value: 1 },
  /** Which way the sun or moon stands, in the world. */
  uSunDir: { value: new Vector3(0.4, 0.8, 0.4) },
};
export type Season = 'summer' | 'autumn' | 'winter' | 'spring';
export interface Palette { a: string; b: string; birch: string; larch: string; bush: string; heath: string; reed: string; snow: number; leaf: number; larchLeaf: number; cold: number }
export const SEASONS: Record<Season, Palette> = {
  summer: { a: '#567232', b: '#97a04e', birch: '#7f9a45', larch: '#74904a', bush: '#5a7236', heath: '#6c7a40', reed: '#7d8a48', snow: 0, leaf: 1, larchLeaf: 1, cold: 0.05 },
  autumn: { a: '#74602f', b: '#b48d4c', birch: '#e6a62a', larch: '#d08a26', bush: '#a8482a', heath: '#8f3a24', reed: '#b0904e', snow: 0, leaf: 1, larchLeaf: 1, cold: 0.35 },
  winter: { a: '#80775c', b: '#b7ab88', birch: '#c9b98a', larch: '#8b7a55', bush: '#6d5a4a', heath: '#6b4a3a', reed: '#a8946a', snow: 1, leaf: 0, larchLeaf: 0, cold: 1 },
  spring: { a: '#5f7c38', b: '#a5a457', birch: '#a5bd55', larch: '#92b058', bush: '#7b9148', heath: '#7a7d46', reed: '#9a9256', snow: 0.22, leaf: 0.8, larchLeaf: 1, cold: 0.3 },
};
/** GLSL value noise used by several injected shaders. */
export const GLSL_NOISE = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
