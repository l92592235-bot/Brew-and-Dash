import type {
  Collectible,
  CollectibleKind,
  Obstacle,
  PlatformBlock,
  SceneryProp,
  ThemeKind,
} from './types.ts';

export const WORLD_HEIGHT = 540;
export const GROUND_Y = 440;
export const BLOCK_SIZE = 48;
export const PLAYER_START_X = 180;
export const FINISH_X = 9650;

export interface LevelData {
  blocks: PlatformBlock[];
  collectibles: Collectible[];
  obstacles: Obstacle[];
  scenery: SceneryProp[];
  finishX: number;
}

function getRewardForIndex(theme: ThemeKind, idx: number): CollectibleKind {
  if (theme === 'burger') {
    const pool: CollectibleKind[] = ['burger', 'fries', 'shake'];
    return pool[idx % pool.length];
  }
  const pool: CollectibleKind[] = ['espresso', 'bean', 'croissant'];
  return pool[idx % pool.length];
}

function getArcItem(theme: ThemeKind, idx: number): CollectibleKind {
  if (theme === 'burger') {
    return idx % 5 === 4 ? 'fries' : 'burger';
  }
  return idx % 5 === 4 ? 'espresso' : 'bean';
}

function getItemValue(kind: CollectibleKind): number {
  switch (kind) {
    case 'espresso':
    case 'shake':
      return 100;
    case 'croissant':
    case 'fries':
      return 80;
    case 'burger':
      return 50;
    case 'bean':
    default:
      return 30;
  }
}

export function buildLevel(theme: ThemeKind): LevelData {
  const blocks: PlatformBlock[] = [];
  const collectibles: Collectible[] = [];
  const obstacles: Obstacle[] = [];
  const scenery: SceneryProp[] = [];

  let nextId = 1;
  const uid = () => nextId++;

  const addBlock = (
    x: number,
    y: number,
    kind: PlatformBlock['kind'],
    rewardIdx = 0
  ) => {
    blocks.push({
      id: uid(),
      x,
      y,
      w: BLOCK_SIZE,
      h: BLOCK_SIZE,
      kind,
      bumpOffset: 0,
      bumpVel: 0,
      hitCount: 0,
      maxHits: 1,
      reward: getRewardForIndex(theme, rewardIdx),
      shimmerPhase: (x * 0.015) % (Math.PI * 2),
    });
  };

  const addCoin = (x: number, y: number, kind: CollectibleKind) => {
    collectibles.push({
      id: uid(),
      x,
      y,
      baseY: y,
      vy: 0,
      kind,
      collected: false,
      fromBlock: false,
      popTimer: 0,
      phase: x * 0.02,
      value: getItemValue(kind),
    });
  };

  const addArc = (startX: number, count: number, spacing: number, baseY: number, lift: number, startIdx = 0) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const y = baseY - Math.sin(t * Math.PI) * lift;
      addCoin(startX + i * spacing, y, getArcItem(theme, startIdx + i));
    }
  };

  const addObstacle = (x: number, kind: Obstacle['kind']) => {
    if (kind === 'spilledCup') {
      obstacles.push({
        id: uid(),
        x,
        y: GROUND_Y - 28,
        w: 44,
        h: 28,
        kind,
        hit: false,
        cleared: false,
      });
    } else {
      obstacles.push({
        id: uid(),
        x,
        y: GROUND_Y - 46,
        w: 36,
        h: 46,
        kind,
        hit: false,
        cleared: false,
      });
    }
  };

  // Helper: add a classic brick row with optional '?' boxes in the middle
  const addBrickRow = (
    x: number,
    y: number,
    pattern: Array<'B' | 'Q' | 'A'>,
    rewardSeed = 0
  ) => {
    pattern.forEach((cell, i) => {
      const bx = x + i * BLOCK_SIZE;
      if (cell === 'Q') {
        addBlock(bx, y, 'question', rewardSeed + i);
      } else if (cell === 'A') {
        addBlock(bx, y, 'awning', rewardSeed + i);
      } else {
        addBlock(bx, y, 'brick', rewardSeed + i);
      }
    });
  };

  // --- Opening Track Scenery ---
  scenery.push({ id: uid(), x: 110, w: 0, kind: 'flag', height: 140, phase: 0 });
  scenery.push({ id: uid(), x: 420, w: 180, kind: 'arch', label: 'START' });

  // Distribute welcoming street bushes, lamp posts, planters, signs, bunting, flags, and arches
  for (let x = 240; x < FINISH_X - 180; x += 360) {
    scenery.push({ id: uid(), x: x + ((x * 7) % 90), w: 90, kind: 'bush' });
  }
  for (let x = 520; x < FINISH_X - 240; x += 620) {
    scenery.push({ id: uid(), x, w: 0, kind: 'lamp' });
  }
  for (let x = 960; x < FINISH_X - 300; x += 1180) {
    scenery.push({ id: uid(), x, w: 340, kind: 'bunting' });
  }
  for (let x = 1480; x < FINISH_X - 450; x += 1650) {
    scenery.push({ id: uid(), x, w: 200, kind: 'arch' });
  }
  for (let x = 780; x < FINISH_X - 260; x += 980) {
    scenery.push({ id: uid(), x, w: 0, kind: 'flag', height: 132, phase: x * 0.01 });
  }
  for (let x = 1220; x < FINISH_X - 400; x += 1400) {
    scenery.push({ id: uid(), x, w: 68, kind: 'sign' });
  }

  // --- Handcrafted Mario-Style Set Pieces (0 -> 9650px) ---
  // Note: Player head hits bottom of block at y=282 (bottom 330) easily with single jump!
  // Upper row at y=172 is easily reachable via double-jump or hopping off lower row y=300!

  // Set piece 1: Friendly warm-up bean/burger line + first golden '?' box
  addArc(520, 4, 48, GROUND_Y - 50, 26, 0);
  addBlock(820, 286, 'question', 0);
  addObstacle(1020, 'spilledCup');
  addArc(965, 3, 52, GROUND_Y - 96, 46, 2);

  // Set piece 2: Classic Trio Brick + '?' + Brick
  addBrickRow(1240, 286, ['B', 'Q', 'B'], 1);
  addArc(1248, 3, 48, 232, 18, 1);
  addObstacle(1520, 'cone');
  addArc(1480, 3, 48, GROUND_Y - 108, 48, 3);

  // Set piece 3: Double-Jump High Road!
  addBlock(1780, 290, 'question', 2);
  addBlock(1910, 224, 'brick', 0);
  addBlock(1958, 224, 'question', 0);
  addBlock(2006, 224, 'brick', 0);
  addArc(1896, 5, 44, 174, 24, 2);
  addObstacle(1940, 'spilledCup');
  addObstacle(2180, 'cone');

  // Set piece 4: Staccato golden boxes + puddle jumps
  addBlock(2380, 282, 'question', 1);
  addBlock(2520, 282, 'question', 2);
  addBlock(2660, 282, 'question', 0);
  addObstacle(2450, 'spilledCup');
  addObstacle(2590, 'spilledCup');
  addArc(2420, 5, 58, 220, 32, 0);

  // Set piece 5: Mid-low cafe brick bridge
  addObstacle(2920, 'cone');
  addBrickRow(3020, 316, ['A', 'A', 'A', 'A', 'A'], 0);
  addBlock(3116, 186, 'question', 0);
  addArc(3020, 5, 48, 268, 20, 1);
  addObstacle(3380, 'spilledCup');
  addArc(3340, 3, 50, GROUND_Y - 102, 48, 3);

  // Set piece 6: Stepping stones & upper reward arc
  addBlock(3600, 318, 'brick', 0);
  addBlock(3760, 258, 'question', 1);
  addBlock(3920, 198, 'question', 2);
  addArc(3620, 5, 76, 160, 28, 0);
  addObstacle(3730, 'cone');
  addObstacle(3960, 'spilledCup');

  // Set piece 7: Fast ground hops (classic Mario rhythm!)
  addArc(4220, 4, 46, GROUND_Y - 48, 22, 0);
  addObstacle(4460, 'spilledCup');
  addArc(4420, 3, 46, GROUND_Y - 102, 42, 1);
  addObstacle(4680, 'cone');
  addArc(4640, 3, 46, GROUND_Y - 110, 46, 2);
  addBlock(4860, 282, 'question', 0);
  addBlock(4908, 282, 'question', 1);

  // Set piece 8: Twin-deck floating arcade
  addBrickRow(5140, 304, ['B', 'Q', 'B', 'Q', 'B'], 2);
  addBlock(5236, 168, 'question', 0);
  addObstacle(5160, 'spilledCup');
  addObstacle(5360, 'cone');
  addArc(5160, 5, 48, 250, 22, 0);

  // Set piece 9: Bouncing sky express
  addBlock(5600, 286, 'question', 1);
  addObstacle(5760, 'cone');
  addBrickRow(5860, 260, ['A', 'A', 'Q', 'A'], 0);
  addArc(5880, 4, 48, 206, 28, 1);
  addObstacle(6160, 'spilledCup');
  addObstacle(6360, 'cone');
  addArc(6200, 4, 54, GROUND_Y - 112, 54, 0);

  // Set piece 10: High-energy double-row dash (20s mark!)
  addBrickRow(6560, 308, ['B', 'B', 'B'], 0);
  addBlock(6608, 180, 'question', 0);
  addObstacle(6780, 'spilledCup');
  addBrickRow(6900, 274, ['Q', 'B', 'Q'], 1);
  addArc(6908, 3, 52, 220, 24, 2);
  addObstacle(7140, 'cone');
  addArc(7100, 3, 48, GROUND_Y - 108, 46, 4);

  // Set piece 11: Mystery box parade!
  addBlock(7340, 284, 'question', 0);
  addBlock(7460, 240, 'question', 1);
  addBlock(7580, 284, 'question', 2);
  addBlock(7700, 240, 'question', 0);
  addObstacle(7400, 'spilledCup');
  addObstacle(7640, 'cone');
  addArc(7350, 6, 68, 188, 28, 0);

  // Set piece 12: Final sprint staircase toward the Finish Flag!
  addObstacle(7960, 'spilledCup');
  addArc(7920, 3, 46, GROUND_Y - 100, 44, 1);
  addBrickRow(8140, 316, ['B', 'Q', 'B'], 2);
  addObstacle(8380, 'cone');
  addBrickRow(8490, 266, ['A', 'Q', 'A'], 0);
  addObstacle(8720, 'spilledCup');
  addArc(8680, 3, 46, GROUND_Y - 104, 48, 2);
  addBrickRow(8880, 288, ['Q', 'B', 'Q', 'B', 'Q'], 1);
  addArc(8890, 5, 48, 232, 30, 0);
  addObstacle(9220, 'cone');
  // Grand final celebratory bean/burger runway!
  addArc(9310, 6, 48, GROUND_Y - 62, 48, 4);

  return {
    blocks,
    collectibles,
    obstacles,
    scenery,
    finishX: FINISH_X,
  };
}
