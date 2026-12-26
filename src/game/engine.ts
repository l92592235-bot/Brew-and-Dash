import { soundEngine } from './audio.ts';
import {
  deriveBrandPalette,
  GAME_DURATION_SECONDS,
  readBestScore,
  writeBestScore,
} from './brand.ts';
import { buildLevel, FINISH_X, GROUND_Y, PLAYER_START_X } from './level.ts';
import { renderGame } from './renderer.ts';
import type {
  BrandConfig,
  BrandPalette,
  Collectible,
  FloatingText,
  GamePhase,
  GameSnapshot,
  Obstacle,
  Particle,
  PlatformBlock,
  PlayerState,
  SceneryProp,
} from './types.ts';

const GRAVITY = 2150;
const JUMP_VEL = -685;
const DOUBLE_JUMP_VEL = -615;
const BASE_RUN_SPEED = 322;
const MAX_RUN_SPEED = 368;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.13;
const JUMP_CUT_MULT = 0.52;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onSnapshot: (snapshot: GameSnapshot) => void;

  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastTimestamp = 0;
  private worldTime = 0;
  private viewWidth = 1280;
  private viewHeight = 720;
  private worldViewWidth = 960;
  private reducedMotion = false;

  private brand: BrandConfig;
  private palette: BrandPalette;

  private phase: GamePhase = 'TITLE';
  private blocks: PlatformBlock[] = [];
  private collectibles: Collectible[] = [];
  private obstacles: Obstacle[] = [];
  private scenery: SceneryProp[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private finishX = FINISH_X;

  private player: PlayerState;
  private cameraX = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  private score = 0;
  private bestScore = 0;
  private timeLeft = GAME_DURATION_SECONDS;
  private lastTickSecond = 6;
  private combo = 0;
  private maxCombo = 0;
  private comboResetTimer = 0;
  private itemsCollected = 0;
  private boxesHit = 0;
  private finishReason: 'flag' | 'time' = 'time';
  private timeBonus = 0;
  private finishingTimer = 0;
  private flagDropProgress = 0;

  private snapshotTimer = 0;
  private nextCollectibleId = 50000;

  constructor(
    canvas: HTMLCanvasElement,
    initialBrand: BrandConfig,
    onSnapshot: (snapshot: GameSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.onSnapshot = onSnapshot;
    this.brand = initialBrand;
    this.palette = deriveBrandPalette(initialBrand.accentColor);
    this.bestScore = readBestScore(initialBrand.brandName);

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    this.player = this.createPlayer();
    this.resetWorld();
    this.setupResize();
    this.emitSnapshot(true);
  }

  private createPlayer(): PlayerState {
    return {
      x: PLAYER_START_X,
      y: GROUND_Y - 58,
      vx: BASE_RUN_SPEED,
      vy: 0,
      w: 36,
      h: 58,
      grounded: true,
      jumpsUsed: 0,
      maxJumps: 2,
      coyoteTimer: COYOTE_TIME,
      jumpBufferTimer: 0,
      jumpHeld: false,
      jumpHoldTimer: 0,
      runCycle: 0,
      scaleX: 1,
      scaleY: 1,
      flipAngle: 0,
      isFlipping: false,
      invulnTimer: 0,
      stumbleTimer: 0,
      blinkTimer: 2.4,
      isBlinking: false,
      cheerPhase: 0,
      groundY: GROUND_Y,
    };
  }

  private resetWorld(): void {
    const level = buildLevel(this.brand.theme);
    this.blocks = level.blocks;
    this.collectibles = level.collectibles;
    this.obstacles = level.obstacles;
    this.scenery = level.scenery;
    this.finishX = level.finishX;
    this.particles = [];
    this.floatingTexts = [];
    this.player = this.createPlayer();
    this.cameraX = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;

    this.score = 0;
    this.timeLeft = GAME_DURATION_SECONDS;
    this.lastTickSecond = 6;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboResetTimer = 0;
    this.itemsCollected = 0;
    this.boxesHit = 0;
    this.finishReason = 'time';
    this.timeBonus = 0;
    this.finishingTimer = 0;
    this.flagDropProgress = 0;
  }

  private setupResize(): void {
    const updateSize = () => {
      const parent = this.canvas.parentElement;
      const width = parent ? parent.clientWidth : window.innerWidth;
      const height = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.viewWidth = Math.max(1, width);
      this.viewHeight = Math.max(1, height);
      this.canvas.width = Math.round(this.viewWidth * dpr);
      this.canvas.height = Math.round(this.viewHeight * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.render();
    };

    updateSize();
    this.resizeObserver = new ResizeObserver(updateSize);
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', updateSize);
    this.cleanupResize = () => {
      window.removeEventListener('resize', updateSize);
      this.resizeObserver?.disconnect();
    };
  }

  private cleanupResize: () => void = () => {};

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.cleanupResize();
  }

  public setBrand(nextBrand: BrandConfig): void {
    const prevTheme = this.brand.theme;
    this.brand = nextBrand;
    this.palette = deriveBrandPalette(nextBrand.accentColor);
    this.bestScore = readBestScore(nextBrand.brandName);

    // Swap collectible & reward styles live if theme toggled coffee <-> burger
    if (prevTheme !== nextBrand.theme) {
      const swapMap: Record<Collectible['kind'], Collectible['kind']> = {
        bean: 'burger',
        espresso: 'shake',
        croissant: 'fries',
        burger: 'bean',
        shake: 'espresso',
        fries: 'croissant',
      };
      for (const c of this.collectibles) {
        c.kind = swapMap[c.kind] ?? c.kind;
      }
      for (const b of this.blocks) {
        b.reward = swapMap[b.reward] ?? b.reward;
      }
    }

    this.emitSnapshot(true);
  }

  public startGame(): void {
    soundEngine.unlock();
    this.resetWorld();
    this.phase = 'PLAYING';
    this.emitSnapshot(true);
  }

  public pressJump(): void {
    soundEngine.unlock();
    if (this.phase === 'TITLE') {
      this.startGame();
      return;
    }
    if (this.phase !== 'PLAYING') return;
    this.player.jumpHeld = true;
    this.player.jumpBufferTimer = JUMP_BUFFER_TIME;
    this.tryExecuteJump();
  }

  public releaseJump(): void {
    this.player.jumpHeld = false;
    if (this.phase === 'PLAYING' && this.player.vy < -220) {
      this.player.vy *= JUMP_CUT_MULT;
    }
  }

  private tryExecuteJump(): void {
    const p = this.player;
    if (p.jumpBufferTimer <= 0) return;

    if (p.grounded || p.coyoteTimer > 0) {
      // Primary crisp jump
      p.vy = JUMP_VEL;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.jumpsUsed = 1;
      p.jumpHoldTimer = 0;
      p.scaleX = 0.82;
      p.scaleY = 1.2;
      p.isFlipping = false;
      p.flipAngle = 0;
      this.spawnDustBurst(p.x + p.w / 2, p.y + p.h, 6, '#FFF4E0');
      soundEngine.playJump();
    } else if (p.jumpsUsed < p.maxJumps) {
      // Energetic double jump with flip & steam ring!
      p.vy = DOUBLE_JUMP_VEL;
      p.jumpBufferTimer = 0;
      p.jumpsUsed += 1;
      p.scaleX = 0.84;
      p.scaleY = 1.18;
      p.isFlipping = true;
      p.flipAngle = 0;
      this.particles.push({
        x: p.x + p.w / 2,
        y: p.y + p.h - 4,
        vx: 0,
        vy: 15,
        size: 16,
        color: '#FFFDF7',
        alpha: 0.9,
        life: 0.28,
        maxLife: 0.28,
        gravity: 0,
        shape: 'ring',
        rotation: 0,
        vRot: 0,
      });
      this.spawnDustBurst(p.x + p.w / 2, p.y + p.h, 7, this.palette.light);
      soundEngine.playDoubleJump();
    }
  }

  private update(dt: number): void {
    this.worldTime += dt;

    // Blink timer for living character
    const p = this.player;
    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) {
      if (p.isBlinking) {
        p.isBlinking = false;
        p.blinkTimer = 2.2 + Math.random() * 2.5;
      } else {
        p.isBlinking = true;
        p.blinkTimer = 0.13;
      }
    }

    // Idle scenic jog on Title screen
    if (this.phase === 'TITLE') {
      p.runCycle += dt * 11.5;
      p.x = PLAYER_START_X + 120;
      p.y = GROUND_Y - p.h;
      p.groundY = GROUND_Y;
      this.cameraX = (this.worldTime * 42) % 620;
      this.updateParticles(dt);
      return;
    }

    // Victory screen gentle ambient confetti
    if (this.phase === 'VICTORY') {
      p.runCycle += dt * 4;
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      this.flagDropProgress = Math.min(1, this.flagDropProgress + dt * 1.4);
      return;
    }

    // Screen shake decay
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Finishing celebration slide before showing victory end-card
    if (this.phase === 'FINISHING') {
      this.finishingTimer -= dt;
      this.flagDropProgress = Math.min(1, this.flagDropProgress + dt * 1.8);
      p.vx = Math.max(0, p.vx - dt * 520);
      p.x += p.vx * dt;
      p.vy += GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y + p.h >= GROUND_Y) {
        p.y = GROUND_Y - p.h;
        p.vy = 0;
        p.grounded = true;
      }
      p.runCycle += dt * (p.vx > 40 ? 9 : 4);
      p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 12);
      p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 12);
      this.updateBlocksAndCollectibles(dt);
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);

      if (Math.random() < 0.35) {
        this.spawnConfetti(p.x + (Math.random() - 0.5) * 140, 120, 2);
      }

      if (this.finishingTimer <= 0) {
        this.phase = 'VICTORY';
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          writeBestScore(this.brand.brandName, this.bestScore);
        }
        this.emitSnapshot(true);
      }
      return;
    }

    // --- ACTIVE PLAYING LOOP ---
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    // Subtle final 5-second countdown ticks
    const ceilSec = Math.ceil(this.timeLeft);
    if (ceilSec <= 5 && ceilSec >= 1 && ceilSec < this.lastTickSecond) {
      this.lastTickSecond = ceilSec;
      soundEngine.playCountdownTick(ceilSec <= 2);
    }

    // Combo decay timer
    if (this.combo > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.combo = 0;
      }
    }

    // Player timers
    if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.stumbleTimer > 0) p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);

    // Smooth auto-run speed progression (ramps up slightly in final stretch)
    const progress = Math.min(1, Math.max(0, (p.x - PLAYER_START_X) / (this.finishX - PLAYER_START_X)));
    const targetSpeed =
      p.stumbleTimer > 0
        ? BASE_RUN_SPEED * 0.58
        : BASE_RUN_SPEED + (MAX_RUN_SPEED - BASE_RUN_SPEED) * progress;
    p.vx += (targetSpeed - p.vx) * Math.min(1, dt * 8);

    // Horizontal motion
    const prevY = p.y;
    p.x += p.vx * dt;

    // Gentle gravity boost while holding jump gives responsive arc
    let gravityMult = 1;
    if (p.jumpHeld && p.vy < 0) {
      gravityMult = 0.86;
    } else if (p.vy > 0) {
      gravityMult = 1.15;
    }
    p.vy += GRAVITY * gravityMult * dt;
    p.y += p.vy * dt;

    // Double-jump flip spin animation
    if (p.isFlipping) {
      p.flipAngle += dt * Math.PI * 5.2;
      if (p.flipAngle >= Math.PI * 2) {
        p.flipAngle = 0;
        p.isFlipping = false;
      }
    }

    // Recover squash & stretch smoothly
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    // Platform & ground resolution
    const wasGrounded = p.grounded;
    p.grounded = false;
    let shadowFloorY = GROUND_Y;

    // Player collision AABB (slightly forgiving inset)
    const pl = p.x + 5;
    const pr = p.x + p.w - 5;
    const pt = p.y + 4;
    const pb = p.y + p.h;
    const prevBottom = prevY + p.h;
    const prevTop = prevY + 4;

    for (const block of this.blocks) {
      if (pr <= block.x + 2 || pl >= block.x + block.w - 2) continue;

      // Track closest floor directly below for realistic contact shadow
      if (block.y >= pb - 4 && block.y < shadowFloorY) {
        shadowFloorY = block.y;
      }

      // Landing on top of block
      if (p.vy >= 0 && prevBottom <= block.y + 14 && pb >= block.y) {
        p.y = block.y - p.h;
        p.vy = 0;
        p.grounded = true;
        shadowFloorY = block.y;
      }
      // Bumping underside of block (Mario '?' block head bonk!)
      else if (p.vy < 0 && prevTop >= block.y + block.h - 14 && pt <= block.y + block.h) {
        p.y = block.y + block.h - 2;
        p.vy = 110;
        this.onHitBlock(block);
      }
    }

    // Main ground plane
    if (p.y + p.h >= GROUND_Y) {
      p.y = GROUND_Y - p.h;
      p.vy = 0;
      p.grounded = true;
      shadowFloorY = GROUND_Y;
    }

    p.groundY = shadowFloorY;

    if (p.grounded) {
      if (!wasGrounded) {
        p.scaleX = 1.18;
        p.scaleY = 0.84;
        p.isFlipping = false;
        p.flipAngle = 0;
        this.spawnDustBurst(p.x + p.w / 2, p.y + p.h, 5, '#EEDEC8');
      }
      p.coyoteTimer = COYOTE_TIME;
      p.jumpsUsed = 0;
      p.runCycle += dt * (p.vx * 0.044);
      // Buffered jump fires instantaneously on landing!
      if (p.jumpBufferTimer > 0) {
        this.tryExecuteJump();
      }
    }

    // Update blocks & collectibles
    this.updateBlocksAndCollectibles(dt);

    // Collectibles pickup check
    const pickupCenterX = p.x + p.w / 2;
    const pickupCenterY = p.y + p.h / 2;
    for (const item of this.collectibles) {
      if (item.collected) continue;
      if (item.fromBlock && item.popTimer > 0.25) continue;
      const dx = pickupCenterX - item.x;
      const dy = pickupCenterY - item.y;
      if (dx * dx + dy * dy <= 34 * 34) {
        this.collectItem(item);
      }
    }

    // Obstacles check
    for (const obs of this.obstacles) {
      if (obs.hit) continue;
      // Generous jump-over bonus detection!
      if (!obs.cleared && p.x > obs.x + obs.w + 4) {
        obs.cleared = true;
        this.addScore(25, p.x + p.w / 2, p.y - 12, '#FFFBF3', false);
      }

      // Slightly forgiving obstacle hitbox (smaller than visual)
      const ox1 = obs.x + 6;
      const ox2 = obs.x + obs.w - 6;
      const oy1 = obs.y + 8;
      const oy2 = obs.y + obs.h;
      if (pr > ox1 && pl < ox2 && pb > oy1 && pt < oy2) {
        if (p.invulnTimer <= 0) {
          this.onHitObstacle(obs);
        }
      }
    }

    // Update camera smoothly keeping barista at ~24% of viewport width
    const desiredLead = Math.min(270, this.worldViewWidth * 0.24);
    const targetCam = Math.max(0, p.x - desiredLead);
    this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 10);

    // Particles & floating texts
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Check Finish Conditions!
    if (p.x + p.w >= this.finishX) {
      this.triggerFinish('flag');
    } else if (this.timeLeft <= 0) {
      this.triggerFinish('time');
    }

    // Emit HUD snapshot ~20fps max so React stays super light
    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.05) {
      this.snapshotTimer = 0;
      this.emitSnapshot(false);
    }
  }

  private updateBlocksAndCollectibles(dt: number): void {
    for (const b of this.blocks) {
      if (b.bumpOffset !== 0 || b.bumpVel !== 0) {
        b.bumpOffset += b.bumpVel * dt;
        b.bumpVel += 950 * dt;
        if (b.bumpOffset >= 0) {
          b.bumpOffset = 0;
          b.bumpVel = 0;
        }
      }
    }

    for (const item of this.collectibles) {
      if (item.fromBlock && !item.collected) {
        item.popTimer -= dt;
        item.y += item.vy * dt;
        item.vy += 420 * dt;
        if (item.vy > 0 && item.y >= item.baseY) {
          item.y = item.baseY;
          item.vy = 0;
        }
        // Auto-collect popped block treat right after peak pop so it feels deeply rewarding!
        if (item.popTimer <= 0) {
          this.collectItem(item);
        }
      }
    }
  }

  private onHitBlock(block: PlatformBlock): void {
    block.bumpVel = -260;

    if (block.kind === 'question') {
      block.kind = 'used';
      block.hitCount += 1;
      this.boxesHit += 1;
      soundEngine.playBlockHit();

      // Pop out golden reward treat above the block!
      const rewardValue =
        block.reward === 'espresso' || block.reward === 'shake'
          ? 150
          : block.reward === 'croissant' || block.reward === 'fries'
            ? 120
            : 100;

      const popped: Collectible = {
        id: this.nextCollectibleId++,
        x: block.x + block.w / 2,
        y: block.y - 14,
        baseY: block.y - 34,
        vy: -250,
        kind: block.reward,
        collected: false,
        fromBlock: true,
        popTimer: 0.42,
        phase: 0,
        value: rewardValue,
      };
      this.collectibles.push(popped);

      // Golden spark burst
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10;
        this.particles.push({
          x: block.x + block.w / 2,
          y: block.y + block.h / 2,
          vx: Math.cos(angle) * (90 + Math.random() * 90),
          vy: Math.sin(angle) * (90 + Math.random() * 90) - 60,
          size: 5 + Math.random() * 4,
          color: i % 2 === 0 ? '#FFD859' : '#FFFBF3',
          alpha: 1,
          life: 0.45,
          maxLife: 0.45,
          gravity: 340,
          shape: 'spark',
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 6,
        });
      }
      this.triggerShake(0.09, 3.5);
    } else {
      soundEngine.playBrickBump();
      this.spawnDustBurst(block.x + block.w / 2, block.y + block.h, 4, '#F4E4CE');
    }
  }

  private collectItem(item: Collectible): void {
    if (item.collected) return;
    item.collected = true;
    this.itemsCollected += 1;
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboResetTimer = 2.6;

    const bonusMult = 1 + Math.min(this.combo - 1, 8) * 0.15;
    const pts = Math.round(item.value * bonusMult);
    const label = this.combo >= 3 ? `+${pts} x${this.combo}` : `+${pts}`;
    this.addScore(pts, item.x, item.y - 10, '#FFD859', true);
    this.floatingTexts[this.floatingTexts.length - 1].text = label;
    soundEngine.playCollect(this.combo);

    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        x: item.x,
        y: item.y,
        vx: Math.cos(a) * (60 + Math.random() * 80),
        vy: Math.sin(a) * (60 + Math.random() * 80) - 40,
        size: 4 + Math.random() * 3,
        color: i % 2 === 0 ? '#FFE27A' : this.palette.light,
        alpha: 1,
        life: 0.36,
        maxLife: 0.36,
        gravity: 220,
        shape: 'spark',
        rotation: 0,
        vRot: 5,
      });
    }
  }

  private onHitObstacle(obs: Obstacle): void {
    obs.hit = true;
    obs.cleared = true;
    this.combo = 0;
    this.player.invulnTimer = 1.05;
    this.player.stumbleTimer = 0.28;
    this.player.vy = -210;
    this.player.scaleX = 1.24;
    this.player.scaleY = 0.8;
    this.triggerShake(0.18, 6);
    soundEngine.playStumble();

    this.floatingTexts.push({
      x: this.player.x + this.player.w / 2,
      y: this.player.y - 16,
      vy: -65,
      text: 'WHOA!',
      color: '#FFB399',
      life: 0.65,
      maxLife: 0.65,
      scale: 0.95,
    });

    this.spawnDustBurst(obs.x + obs.w / 2, GROUND_Y - 10, 9, this.palette.light);
  }

  private addScore(pts: number, x: number, y: number, color: string, bump: boolean): void {
    this.score += pts;
    if (bump) {
      this.floatingTexts.push({
        x,
        y,
        vy: -78,
        text: `+${pts}`,
        color,
        life: 0.72,
        maxLife: 0.72,
        scale: 1,
      });
    }
  }

  private triggerFinish(reason: 'flag' | 'time'): void {
    this.phase = 'FINISHING';
    this.finishReason = reason;
    this.finishingTimer = 0.85;
    this.timeBonus = reason === 'flag' ? Math.max(100, Math.round(this.timeLeft * 35)) : 0;
    if (this.timeBonus > 0) {
      this.score += this.timeBonus;
      this.floatingTexts.push({
        x: this.player.x + this.player.w / 2,
        y: this.player.y - 26,
        vy: -60,
        text: `FINISH +${this.timeBonus}!`,
        color: '#FFD859',
        life: 1.0,
        maxLife: 1.0,
        scale: 1.15,
      });
    }
    this.spawnConfetti(this.player.x + 20, this.player.y - 20, 42);
    soundEngine.playVictory();
    this.emitSnapshot(true);
  }

  private triggerShake(duration: number, intensity: number): void {
    if (this.reducedMotion) return;
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 130,
        vy: -20 - Math.random() * 75,
        size: 4 + Math.random() * 5,
        color,
        alpha: 0.85,
        life: 0.34 + Math.random() * 0.16,
        maxLife: 0.5,
        gravity: 120,
        shape: 'steam',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  private spawnConfetti(x: number, y: number, count: number): void {
    const colors = [this.palette.base, this.palette.light, '#FFD859', '#FFFBF3', '#53B847', '#EF6450'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 380,
        vy: -260 - Math.random() * 260,
        size: 7 + Math.random() * 5,
        color: colors[i % colors.length],
        alpha: 1,
        life: 1.6 + Math.random() * 0.9,
        maxLife: 2.5,
        gravity: 520,
        shape: 'rect',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 12,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rotation += pt.vRot * dt;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }
  }

  private render(): void {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && !this.reducedMotion) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity * 2;
    }

    this.worldViewWidth = renderGame(this.ctx, this.viewWidth, this.viewHeight, {
      cameraX: this.cameraX,
      time: this.worldTime,
      shakeX,
      shakeY,
      brand: this.brand,
      palette: this.palette,
      blocks: this.blocks,
      collectibles: this.collectibles,
      obstacles: this.obstacles,
      scenery: this.scenery,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      player: this.player,
      finishX: this.finishX,
      flagDropProgress: this.flagDropProgress,
      isPlaying: this.phase === 'PLAYING',
    });
  }

  private emitSnapshot(force: boolean): void {
    if (!force && this.phase === 'TITLE') return;
    const progress = Math.min(
      1,
      Math.max(0, (this.player.x - PLAYER_START_X) / (this.finishX - PLAYER_START_X))
    );
    this.onSnapshot({
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      timeLeft: this.timeLeft,
      duration: GAME_DURATION_SECONDS,
      progress,
      combo: this.combo,
      maxCombo: this.maxCombo,
      itemsCollected: this.itemsCollected,
      boxesHit: this.boxesHit,
      finishReason: this.finishReason,
      timeBonus: this.timeBonus,
      finishDistanceRatio: progress,
    });
  }
}
