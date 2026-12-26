export type ThemeKind = 'coffee' | 'burger';

export type GamePhase = 'TITLE' | 'PLAYING' | 'FINISHING' | 'VICTORY';

export interface BrandConfig {
  brandName: string;
  couponCode: string;
  accentColor: string;
  theme: ThemeKind;
  shopUrl: string | null;
}

export interface BrandPalette {
  base: string;
  dark: string;
  deep: string;
  light: string;
  soft: string;
  onAccent: string;
}

export interface PlatformBlock {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'brick' | 'question' | 'used' | 'awning';
  bumpOffset: number;
  bumpVel: number;
  hitCount: number;
  maxHits: number;
  reward: CollectibleKind;
  shimmerPhase: number;
}

export type CollectibleKind = 'bean' | 'espresso' | 'croissant' | 'burger' | 'fries' | 'shake';

export interface Collectible {
  id: number;
  x: number;
  y: number;
  baseY: number;
  vy: number;
  kind: CollectibleKind;
  collected: boolean;
  fromBlock: boolean;
  popTimer: number;
  phase: number;
  value: number;
}

export type ObstacleKind = 'spilledCup' | 'cone';

export interface Obstacle {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: ObstacleKind;
  hit: boolean;
  cleared: boolean;
}

export type SceneryKind = 'arch' | 'flag' | 'sign' | 'bunting' | 'lamp' | 'bush' | 'planter';

export interface SceneryProp {
  id: number;
  x: number;
  w: number;
  kind: SceneryKind;
  label?: string;
  height?: number;
  phase?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'rect' | 'ring' | 'steam' | 'spark';
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  grounded: boolean;
  jumpsUsed: number;
  maxJumps: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpHeld: boolean;
  jumpHoldTimer: number;
  runCycle: number;
  scaleX: number;
  scaleY: number;
  flipAngle: number;
  isFlipping: boolean;
  invulnTimer: number;
  stumbleTimer: number;
  blinkTimer: number;
  isBlinking: boolean;
  cheerPhase: number;
  groundY: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  timeLeft: number;
  duration: number;
  progress: number;
  combo: number;
  maxCombo: number;
  itemsCollected: number;
  boxesHit: number;
  finishReason: 'flag' | 'time';
  timeBonus: number;
  finishDistanceRatio: number;
}
