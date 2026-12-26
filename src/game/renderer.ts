import { mixHex } from './brand.ts';
import { GROUND_Y, WORLD_HEIGHT } from './level.ts';
import type {
  BrandConfig,
  BrandPalette,
  Collectible,
  FloatingText,
  Obstacle,
  Particle,
  PlatformBlock,
  PlayerState,
  SceneryProp,
} from './types.ts';

export interface RenderState {
  cameraX: number;
  time: number;
  shakeX: number;
  shakeY: number;
  brand: BrandConfig;
  palette: BrandPalette;
  blocks: PlatformBlock[];
  collectibles: Collectible[];
  obstacles: Obstacle[];
  scenery: SceneryProp[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  player: PlayerState;
  finishX: number;
  flagDropProgress: number;
  isPlaying: boolean;
}

const INK = '#241913';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 2 && ctx.measureText(clipped + '…').width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return clipped + '…';
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  viewWidth: number,
  viewHeight: number,
  state: RenderState
): number {
  // Compute uniform scale so virtual WORLD_HEIGHT fills viewport cleanly
  const scale = viewHeight / WORLD_HEIGHT;
  const worldViewWidth = viewWidth / scale;

  ctx.save();
  ctx.scale(scale, scale);

  // Subtle camera shake
  if (state.shakeX !== 0 || state.shakeY !== 0) {
    ctx.translate(state.shakeX, state.shakeY);
  }

  // 1. Sunny Sky Gradient + Soft Sunbeams
  drawSky(ctx, worldViewWidth, state.time);

  // 2. Parallax Clouds
  drawClouds(ctx, worldViewWidth, state.cameraX, state.time);

  // 3. Distant Rolling Hills & Cozy Café/Diner Skyline
  drawHills(ctx, worldViewWidth, state.cameraX, state.palette);
  drawSkyline(ctx, worldViewWidth, state.cameraX, state.palette, state.brand.theme);

  // 4. Back Scenery (arches back pillars, lamps, bushes, bunting behind player)
  ctx.save();
  ctx.translate(-state.cameraX, 0);

  for (const prop of state.scenery) {
    if (prop.x + prop.w + 180 < state.cameraX || prop.x - 180 > state.cameraX + worldViewWidth) {
      continue;
    }
    if (prop.kind === 'bush') {
      drawBush(ctx, prop.x, GROUND_Y, state.palette);
    } else if (prop.kind === 'lamp') {
      drawLampPost(ctx, prop.x, GROUND_Y);
    } else if (prop.kind === 'bunting') {
      drawBunting(ctx, prop.x, prop.w, state.brand.brandName, state.palette, state.time);
    } else if (prop.kind === 'flag') {
      drawBrandFlag(ctx, prop.x, GROUND_Y, prop.height ?? 132, state.brand.brandName, state.palette, state.time, prop.phase ?? 0);
    } else if (prop.kind === 'sign') {
      drawSidewalkSign(ctx, prop.x, GROUND_Y, state.brand.brandName, state.palette, state.brand.theme);
    } else if (prop.kind === 'arch') {
      drawBrandArch(ctx, prop.x, GROUND_Y, prop.w, prop.label ?? state.brand.brandName, state.palette, prop.label === 'START');
    }
  }

  // Finish Flagpole & Checkered Arch
  drawFinishArch(ctx, state.finishX, GROUND_Y, state.brand.brandName, state.palette, state.time, state.flagDropProgress);

  ctx.restore();

  // 5. Crisp Sidewalk & Warm Cobblestone Street Ground
  drawGround(ctx, worldViewWidth, state.cameraX, state.palette);

  // 6. World Entities
  ctx.save();
  ctx.translate(-state.cameraX, 0);

  // Platform blocks (bricks, awnings, golden '?' boxes)
  for (const block of state.blocks) {
    if (block.x + block.w < state.cameraX - 40 || block.x > state.cameraX + worldViewWidth + 40) {
      continue;
    }
    drawBlock(ctx, block, state.palette, state.time);
  }

  // Obstacles (spilled cups / cones)
  for (const obs of state.obstacles) {
    if (obs.x + obs.w < state.cameraX - 60 || obs.x > state.cameraX + worldViewWidth + 60) {
      continue;
    }
    drawObstacle(ctx, obs, state.brand.theme, state.palette);
  }

  // Collectibles
  for (const item of state.collectibles) {
    if (item.collected && !item.fromBlock) continue;
    if (item.x < state.cameraX - 60 || item.x > state.cameraX + worldViewWidth + 60) {
      continue;
    }
    drawCollectible(ctx, item, state.time, state.palette);
  }

  // Player (Stylish Barista or Chef)
  drawPlayer(ctx, state.player, state.brand.theme, state.palette, state.time, state.isPlaying);

  // Particles
  drawParticles(ctx, state.particles);

  // Floating score callouts
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore();

  // Subtle sunlit warm top vignette / bottom ground depth
  const bottomFade = ctx.createLinearGradient(0, WORLD_HEIGHT - 32, 0, WORLD_HEIGHT);
  bottomFade.addColorStop(0, 'rgba(36, 25, 19, 0)');
  bottomFade.addColorStop(1, 'rgba(36, 25, 19, 0.22)');
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, WORLD_HEIGHT - 32, worldViewWidth, 32);

  ctx.restore();
  return worldViewWidth;
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, time: number) {
  const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  grad.addColorStop(0, '#51B5EA');
  grad.addColorStop(0.55, '#8CD6F5');
  grad.addColorStop(0.88, '#DFF4FC');
  grad.addColorStop(1, '#FFF3D9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w + 40, GROUND_Y + 4);

  // Warm morning sun on upper right
  const sunX = w * 0.82;
  const sunY = 92;

  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(time * 0.045);
  ctx.fillStyle = 'rgba(255, 245, 200, 0.16)';
  for (let i = 0; i < 10; i++) {
    ctx.rotate((Math.PI * 2) / 10);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-18, -220);
    ctx.lineTo(18, -220);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sun halo
  const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 76);
  halo.addColorStop(0, 'rgba(255, 244, 185, 0.92)');
  halo.addColorStop(0.45, 'rgba(255, 224, 125, 0.42)');
  halo.addColorStop(1, 'rgba(255, 224, 125, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF5C4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx: CanvasRenderingContext2D, w: number, cameraX: number, time: number) {
  const scroll = (cameraX * 0.12 + time * 8) % 1200;
  const clouds = [
    { x: 90, y: 84, s: 1.0 },
    { x: 360, y: 128, s: 0.78 },
    { x: 640, y: 74, s: 1.15 },
    { x: 950, y: 118, s: 0.92 },
  ];

  const repeatCount = Math.ceil(w / 1200) + 2;
  for (let r = -1; r < repeatCount; r++) {
    for (const c of clouds) {
      const cx = r * 1200 + c.x - scroll;
      if (cx < -160 || cx > w + 160) continue;
      ctx.save();
      ctx.translate(cx, c.y);
      ctx.scale(c.s, c.s);

      // Soft bottom shadow
      ctx.fillStyle = '#D9EFF9';
      ctx.beginPath();
      ctx.arc(-26, 6, 20, 0, Math.PI * 2);
      ctx.arc(0, -2, 28, 0, Math.PI * 2);
      ctx.arc(28, 6, 22, 0, Math.PI * 2);
      ctx.fill();

      // Bright top puff
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-26, 2, 19, 0, Math.PI * 2);
      ctx.arc(-2, -6, 27, 0, Math.PI * 2);
      ctx.arc(26, 2, 21, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}

function drawHills(ctx: CanvasRenderingContext2D, w: number, cameraX: number, palette: BrandPalette) {
  const scrollFar = (cameraX * 0.2) % 900;
  const farColor = mixHex('#76B86C', '#E8F4E2', 0.24);
  ctx.fillStyle = farColor;
  const farRepeats = Math.ceil(w / 900) + 2;
  for (let r = -1; r < farRepeats; r++) {
    const ox = r * 900 - scrollFar;
    ctx.beginPath();
    ctx.moveTo(ox, GROUND_Y);
    ctx.quadraticCurveTo(ox + 150, GROUND_Y - 122, ox + 320, GROUND_Y - 38);
    ctx.quadraticCurveTo(ox + 520, GROUND_Y - 152, ox + 740, GROUND_Y - 26);
    ctx.quadraticCurveTo(ox + 820, GROUND_Y - 68, ox + 900, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  // Closer warm sunlit hills
  const scrollNear = (cameraX * 0.34) % 720;
  const nearColor = mixHex('#62AA58', palette.soft, 0.08);
  const nearRepeats = Math.ceil(w / 720) + 2;
  for (let r = -1; r < nearRepeats; r++) {
    const ox = r * 720 - scrollNear;
    ctx.fillStyle = nearColor;
    ctx.beginPath();
    ctx.moveTo(ox, GROUND_Y);
    ctx.quadraticCurveTo(ox + 180, GROUND_Y - 94, ox + 360, GROUND_Y);
    ctx.quadraticCurveTo(ox + 540, GROUND_Y - 76, ox + 720, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Subtle bright rim highlight
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.36)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + 10, GROUND_Y - 4);
    ctx.quadraticCurveTo(ox + 180, GROUND_Y - 92, ox + 350, GROUND_Y - 4);
    ctx.stroke();
  }
}

function drawSkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  cameraX: number,
  palette: BrandPalette,
  theme: BrandConfig['theme']
) {
  const tileW = 640;
  const scroll = (cameraX * 0.48) % tileW;
  const repeats = Math.ceil(w / tileW) + 2;

  const buildings = [
    { x: 40, bw: 112, bh: 108, roof: palette.base, wall: '#FBF1E1' },
    { x: 185, bw: 86, bh: 78, roof: mixHex(palette.base, '#4A6E5C', 0.45), wall: '#F4E8D4' },
    { x: 340, bw: 128, bh: 122, roof: palette.dark, wall: '#FDF5E9' },
    { x: 505, bw: 94, bh: 92, roof: mixHex(palette.base, '#D98E36', 0.35), wall: '#F6EAD8' },
  ];

  for (let r = -1; r < repeats; r++) {
    for (const b of buildings) {
      const bx = r * tileW + b.x - scroll;
      if (bx + b.bw < -20 || bx > w + 20) continue;
      const by = GROUND_Y - b.bh;

      // Building body
      ctx.fillStyle = b.wall;
      ctx.strokeStyle = 'rgba(36, 25, 19, 0.25)';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, b.bw, b.bh);
      ctx.strokeRect(bx, by, b.bw, b.bh);

      // Rooftop trim
      ctx.fillStyle = b.roof;
      ctx.fillRect(bx - 5, by - 10, b.bw + 10, 14);

      // Striped café/diner awning on front
      const awningY = GROUND_Y - 46;
      const stripeCount = Math.max(4, Math.floor(b.bw / 18));
      const sw = b.bw / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? palette.base : '#FFFBF3';
        ctx.fillRect(bx + i * sw, awningY, sw + 0.5, 12);
      }

      // Warm window glow
      const winColor = theme === 'burger' ? '#FFE4A3' : '#C6E7F5';
      const cols = b.bw > 100 ? 3 : 2;
      const winW = 16;
      const winH = 18;
      const gap = (b.bw - cols * winW) / (cols + 1);
      ctx.fillStyle = winColor;
      for (let c = 0; c < cols; c++) {
        ctx.fillRect(bx + gap + c * (winW + gap), by + 18, winW, winH);
        ctx.strokeStyle = 'rgba(36, 25, 19, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + gap + c * (winW + gap), by + 18, winW, winH);
      }
    }
  }
}

function drawGround(ctx: CanvasRenderingContext2D, w: number, cameraX: number, palette: BrandPalette) {
  // Lush grass curb strip
  ctx.fillStyle = '#53A647';
  ctx.fillRect(0, GROUND_Y, w + 40, 16);
  ctx.fillStyle = '#75C95D';
  ctx.fillRect(0, GROUND_Y, w + 40, 6);

  // Subtle top crisp ink edge
  ctx.fillStyle = INK;
  ctx.fillRect(0, GROUND_Y, w + 40, 3);

  // Warm terracotta / café cobblestone street
  const brickBase = mixHex('#C47A4C', palette.base, 0.25);
  const brickDark = mixHex(brickBase, '#2B1B12', 0.28);
  const brickLight = mixHex(brickBase, '#FFF1D9', 0.22);

  ctx.fillStyle = brickBase;
  ctx.fillRect(0, GROUND_Y + 16, w + 40, WORLD_HEIGHT - GROUND_Y - 16);

  // Scrolling mortar bricks
  const tileW = 64;
  const tileH = 28;
  const offset = cameraX % tileW;
  const cols = Math.ceil(w / tileW) + 2;

  ctx.strokeStyle = 'rgba(36, 25, 19, 0.24)';
  ctx.lineWidth = 2;

  for (let row = 0; row < 4; row++) {
    const ry = GROUND_Y + 16 + row * tileH;
    const rowShift = row % 2 === 0 ? 0 : tileW / 2;
    for (let c = -1; c < cols; c++) {
      const rx = c * tileW - offset + rowShift;
      if ((c + row) % 3 === 0) {
        ctx.fillStyle = brickDark;
        ctx.globalAlpha = 0.16;
        ctx.fillRect(rx + 2, ry + 2, tileW - 4, tileH - 4);
        ctx.globalAlpha = 1;
      } else if ((c + row) % 2 === 0) {
        ctx.fillStyle = brickLight;
        ctx.globalAlpha = 0.16;
        ctx.fillRect(rx + 2, ry + 2, tileW - 4, tileH - 4);
        ctx.globalAlpha = 1;
      }
      ctx.strokeRect(rx, ry, tileW, tileH);
    }
  }

  // Sidewalk divider ink
  ctx.fillStyle = 'rgba(36, 25, 19, 0.45)';
  ctx.fillRect(0, GROUND_Y + 14, w + 40, 3);
}

function drawBush(ctx: CanvasRenderingContext2D, x: number, groundY: number, palette: BrandPalette) {
  ctx.save();
  ctx.fillStyle = '#489643';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, groundY - 12, 20, Math.PI, 0);
  ctx.arc(x + 26, groundY - 18, 26, Math.PI, 0);
  ctx.arc(x + 54, groundY - 12, 18, Math.PI, 0);
  ctx.lineTo(x + 72, groundY);
  ctx.lineTo(x - 20, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner sunny highlight puff
  ctx.fillStyle = '#6DC159';
  ctx.beginPath();
  ctx.arc(x + 24, groundY - 22, 15, Math.PI * 1.1, Math.PI * 1.85);
  ctx.fill();

  // Tiny coffee cherry / brand dot accents
  ctx.fillStyle = palette.light;
  ctx.beginPath();
  ctx.arc(x + 12, groundY - 16, 3.5, 0, Math.PI * 2);
  ctx.arc(x + 38, groundY - 22, 3.5, 0, Math.PI * 2);
  ctx.arc(x + 48, groundY - 11, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLampPost(ctx: CanvasRenderingContext2D, x: number, groundY: number) {
  ctx.save();
  // Post
  ctx.fillStyle = '#332822';
  ctx.fillRect(x - 4, groundY - 170, 8, 170);
  ctx.fillRect(x - 10, groundY - 18, 20, 18);

  // Curved arm
  ctx.strokeStyle = '#332822';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, groundY - 164);
  ctx.quadraticCurveTo(x + 22, groundY - 188, x + 28, groundY - 160);
  ctx.stroke();

  // Lantern globe
  ctx.fillStyle = '#FFF4C2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 28, groundY - 150, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm soft glow
  const glow = ctx.createRadialGradient(x + 28, groundY - 150, 4, x + 28, groundY - 150, 32);
  glow.addColorStop(0, 'rgba(255, 232, 130, 0.45)');
  glow.addColorStop(1, 'rgba(255, 232, 130, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x + 28, groundY - 150, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBunting(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  brandName: string,
  palette: BrandPalette,
  time: number
) {
  ctx.save();
  const topY = 128;
  const sag = 34 + Math.sin(time * 2 + x * 0.01) * 3;

  // Poles
  ctx.fillStyle = '#3B2B22';
  ctx.fillRect(x - 3, topY - 4, 6, GROUND_Y - topY + 4);
  ctx.fillRect(x + w - 3, topY - 4, 6, GROUND_Y - topY + 4);

  // Rope
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.quadraticCurveTo(x + w / 2, topY + sag, x + w, topY);
  ctx.stroke();

  // Pennant triangles
  const pennants = 7;
  for (let i = 1; i <= pennants; i++) {
    const t = i / (pennants + 1);
    const px = x + w * t;
    const py = topY + 2 * (1 - t) * t * sag;
    ctx.fillStyle = i % 3 === 0 ? '#F7B928' : i % 2 === 0 ? '#FFFBF3' : palette.base;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 14, py);
    ctx.lineTo(px + 14, py);
    ctx.lineTo(px, py + 24 + Math.sin(time * 5 + i) * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Hanging center banner plaque with brandName
  const plaqueW = Math.min(200, w * 0.62);
  const plaqueH = 28;
  const px = x + (w - plaqueW) / 2;
  const py = topY + sag * 0.56;
  ctx.fillStyle = '#FFFBF3';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, px, py, plaqueW, plaqueH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.deep;
  ctx.font = '800 13px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, brandName, plaqueW - 16), px + plaqueW / 2, py + plaqueH / 2 + 0.5);

  ctx.restore();
}

function drawBrandFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  height: number,
  brandName: string,
  palette: BrandPalette,
  time: number,
  phase: number
) {
  ctx.save();
  // Pole
  ctx.fillStyle = '#EFE6D8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillRect(x - 4, groundY - height, 8, height);
  ctx.strokeRect(x - 4, groundY - height, 8, height);

  // Brass finial ball
  ctx.fillStyle = '#F7B928';
  ctx.beginPath();
  ctx.arc(x, groundY - height - 5, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Waving fabric flag
  const flagW = 132;
  const flagH = 44;
  const fy = groundY - height + 4;
  const wave = Math.sin(time * 6 + phase) * 5;

  ctx.fillStyle = palette.base;
  ctx.beginPath();
  ctx.moveTo(x + 4, fy);
  ctx.quadraticCurveTo(x + 4 + flagW * 0.5, fy + wave, x + 4 + flagW, fy - wave * 0.5);
  ctx.lineTo(x + 4 + flagW - 12, fy + flagH / 2 - wave * 0.4);
  ctx.lineTo(x + 4 + flagW, fy + flagH - wave * 0.5);
  ctx.quadraticCurveTo(x + 4 + flagW * 0.5, fy + flagH + wave, x + 4, fy + flagH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brand name text on flag
  ctx.fillStyle = palette.onAccent;
  ctx.font = '800 13px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, brandName, flagW - 28), x + 14, fy + flagH / 2 + wave * 0.25);

  ctx.restore();
}

function drawSidewalkSign(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  brandName: string,
  palette: BrandPalette,
  theme: BrandConfig['theme']
) {
  ctx.save();
  // Cute wooden A-frame sidewalk chalkboard sign
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillStyle = '#6B442A';

  // Rear leg
  ctx.beginPath();
  ctx.moveTo(x + 46, groundY - 62);
  ctx.lineTo(x + 62, groundY);
  ctx.lineTo(x + 54, groundY);
  ctx.lineTo(x + 40, groundY - 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front board frame
  ctx.fillStyle = '#8B5A36';
  drawRoundedRect(ctx, x, groundY - 68, 52, 68, 5);
  ctx.fill();
  ctx.stroke();

  // Chalkboard interior
  ctx.fillStyle = '#2B2523';
  ctx.fillRect(x + 6, groundY - 61, 40, 48);

  // Colored stripe + tiny brand text
  ctx.fillStyle = palette.light;
  ctx.fillRect(x + 6, groundY - 61, 40, 9);

  ctx.fillStyle = '#FFF9EC';
  ctx.font = '700 8px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fitText(ctx, brandName.split(' ')[0].toUpperCase(), 36), x + 26, groundY - 37);

  ctx.fillStyle = '#F7B928';
  ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(theme === 'burger' ? 'HOT!' : 'FRESH', x + 26, groundY - 22);
  ctx.restore();
}

function drawBrandArch(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  w: number,
  label: string,
  palette: BrandPalette,
  isStart: boolean
) {
  ctx.save();
  const topY = 104;

  // Pillars
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.fillStyle = '#FFF8EE';
  ctx.fillRect(x, topY, 16, groundY - topY);
  ctx.strokeRect(x, topY, 16, groundY - topY);
  ctx.fillRect(x + w - 16, topY, 16, groundY - topY);
  ctx.strokeRect(x + w - 16, topY, 16, groundY - topY);

  // Accent pillar bands
  ctx.fillStyle = palette.base;
  ctx.fillRect(x + 2, topY + 26, 12, 16);
  ctx.fillRect(x + w - 14, topY + 26, 12, 16);

  // Overhead banner board
  const bx = x - 16;
  const bw = w + 32;
  const bh = 46;
  ctx.fillStyle = palette.base;
  drawRoundedRect(ctx, bx, topY - 12, bw, bh, 10);
  ctx.fill();
  ctx.stroke();

  // Inner cream trim
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.55)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, bx + 6, topY - 6, bw - 12, bh - 12, 6);
  ctx.stroke();

  // Text
  ctx.fillStyle = palette.onAccent;
  ctx.font = isStart
    ? '800 18px "Bricolage Grotesque", sans-serif'
    : '800 16px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const display = isStart ? 'GO!' : label;
  ctx.fillText(fitText(ctx, display, bw - 30), bx + bw / 2, topY + bh / 2 - 11);

  ctx.restore();
}

function drawFinishArch(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  brandName: string,
  palette: BrandPalette,
  time: number,
  flagDrop: number
) {
  ctx.save();
  const poleTop = 86;

  // Checkered finish tape strip behind flagpole
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#241913';
    ctx.fillRect(x - 16, groundY - 260 + i * 22, 16, 22);
    ctx.fillStyle = i % 2 === 0 ? '#241913' : '#FFFFFF';
    ctx.fillRect(x, groundY - 260 + i * 22, 16, 22);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 16, groundY - 260, 32, 260);

  // Main classic flagpole
  ctx.fillStyle = '#E8EDF0';
  ctx.fillRect(x + 28, poleTop, 10, groundY - poleTop);
  ctx.strokeRect(x + 28, poleTop, 10, groundY - poleTop);

  // Base pedestal
  ctx.fillStyle = palette.dark;
  drawRoundedRect(ctx, x + 16, groundY - 28, 34, 28, 4);
  ctx.fill();
  ctx.stroke();

  // Golden top orb
  ctx.fillStyle = '#F7B928';
  ctx.beginPath();
  ctx.arc(x + 33, poleTop - 6, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Large victory brand flag (slides cheerfully as player finishes!)
  const flagY = poleTop + 12 + flagDrop * 120;
  const fw = 152;
  const fh = 68;
  const wave = Math.sin(time * 7) * 5;

  ctx.fillStyle = palette.base;
  ctx.beginPath();
  ctx.moveTo(x + 38, flagY);
  ctx.quadraticCurveTo(x + 38 + fw * 0.5, flagY + wave, x + 38 + fw, flagY - wave * 0.4);
  ctx.lineTo(x + 38 + fw, flagY + fh - wave * 0.4);
  ctx.quadraticCurveTo(x + 38 + fw * 0.5, flagY + fh + wave, x + 38, flagY + fh);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Checkered edge inside flag
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#241913';
    ctx.fillRect(x + 42, flagY + 4 + i * 15, 10, 15);
  }

  ctx.fillStyle = palette.onAccent;
  ctx.font = '800 13px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH!', x + 60, flagY + 24);
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(fitText(ctx, brandName, fw - 34), x + 60, flagY + 46);

  // Overhead Finish Sign
  const sw = 230;
  const sx = x - 86;
  const sy = 56;
  ctx.fillStyle = '#FFFBF3';
  drawRoundedRect(ctx, sx, sy, sw, 42, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = palette.deep;
  ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fitText(ctx, `${brandName} Finish`, sw - 20), sx + sw / 2, sy + 22);

  ctx.restore();
}

function drawBlock(
  ctx: CanvasRenderingContext2D,
  block: PlatformBlock,
  palette: BrandPalette,
  time: number
) {
  const bx = block.x;
  const by = block.y + block.bumpOffset;
  const s = block.w;

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  if (block.kind === 'question') {
    const bob = Math.sin(time * 4.5 + block.shimmerPhase) * 2;
    const qy = by + bob;

    // Grounded drop shadow
    ctx.fillStyle = 'rgba(36, 25, 19, 0.16)';
    drawRoundedRect(ctx, bx + 4, qy + 5, s, s, 8);
    ctx.fill();

    // Rich golden gradient block
    const g = ctx.createLinearGradient(bx, qy, bx, qy + s);
    g.addColorStop(0, '#FFD859');
    g.addColorStop(0.55, '#F5B023');
    g.addColorStop(1, '#D98614');
    ctx.fillStyle = g;
    drawRoundedRect(ctx, bx, qy, s, s, 8);
    ctx.fill();
    ctx.stroke();

    // Top specular gloss
    ctx.fillStyle = 'rgba(255, 252, 224, 0.6)';
    ctx.fillRect(bx + 7, qy + 5, s - 14, 5);

    // Corner rivets
    ctx.fillStyle = '#8F4E08';
    const rivets = [
      [bx + 9, qy + 9],
      [bx + s - 9, qy + 9],
      [bx + 9, qy + s - 9],
      [bx + s - 9, qy + s - 9],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp '?' glyph
    ctx.fillStyle = '#6B3604';
    ctx.font = '800 30px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', bx + s / 2 + 1.5, qy + s / 2 + 3.5);
    ctx.fillStyle = '#FFFDF5';
    ctx.fillText('?', bx + s / 2, qy + s / 2 + 2);
  } else if (block.kind === 'used') {
    ctx.fillStyle = '#B89B82';
    drawRoundedRect(ctx, bx, by, s, s, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8B7059';
    const rivets = [
      [bx + 9, by + 9],
      [bx + s - 9, by + 9],
      [bx + 9, by + s - 9],
      [bx + s - 9, by + s - 9],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (block.kind === 'awning') {
    // Striped cafe awning platform
    ctx.fillStyle = palette.base;
    drawRoundedRect(ctx, bx, by, s, s, 6);
    ctx.fill();
    ctx.fillStyle = '#FFFBF3';
    ctx.fillRect(bx + 12, by + 2, 12, s - 4);
    ctx.fillRect(bx + 36, by + 2, 10, s - 4);
    drawRoundedRect(ctx, bx, by, s, s, 6);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(bx + 4, by + 4, s - 8, 5);
  } else {
    // Warm classic masonry brick block tinted slightly with brand
    const brickMain = mixHex('#C96C3E', palette.base, 0.35);
    ctx.fillStyle = brickMain;
    drawRoundedRect(ctx, bx, by, s, s, 5);
    ctx.fill();
    ctx.stroke();

    // Inner bevel & mortar seams
    ctx.fillStyle = 'rgba(255, 240, 214, 0.28)';
    ctx.fillRect(bx + 3, by + 3, s - 6, 4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by + s / 2);
    ctx.lineTo(bx + s, by + s / 2);
    ctx.moveTo(bx + s / 2, by);
    ctx.lineTo(bx + s / 2, by + s / 2);
    ctx.moveTo(bx + s * 0.25, by + s / 2);
    ctx.lineTo(bx + s * 0.25, by + s);
    ctx.moveTo(bx + s * 0.75, by + s / 2);
    ctx.lineTo(bx + s * 0.75, by + s);
    ctx.stroke();
  }

  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: Obstacle,
  theme: BrandConfig['theme'],
  palette: BrandPalette
) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;

  if (obs.kind === 'spilledCup') {
    const cx = obs.x;
    const baseY = GROUND_Y;

    // Glossy puddle splash on sidewalk
    ctx.fillStyle = theme === 'burger' ? '#C93227' : '#57331E';
    ctx.beginPath();
    ctx.ellipse(cx + 26, baseY - 2, 27, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Puddle specular sheen
    ctx.fillStyle = 'rgba(255, 244, 224, 0.4)';
    ctx.beginPath();
    ctx.ellipse(cx + 20, baseY - 4, 8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tipped paper cup
    ctx.save();
    ctx.translate(cx + 12, baseY - 12);
    ctx.rotate(1.22);
    ctx.fillStyle = '#FFFBF3';
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(10, -14);
    ctx.lineTo(8, 12);
    ctx.lineTo(-8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brand sleeve
    ctx.fillStyle = palette.base;
    ctx.fillRect(-9, -4, 18, 9);
    ctx.strokeRect(-9, -4, 18, 9);

    // Popped lid
    ctx.fillStyle = '#332822';
    ctx.fillRect(-11, -17, 22, 4);
    ctx.restore();
  } else {
    // Classic bright wet-floor hazard cone
    const cx = obs.x + obs.w / 2;
    const baseY = GROUND_Y;

    // Base plate
    ctx.fillStyle = '#2B2523';
    drawRoundedRect(ctx, obs.x - 2, baseY - 8, obs.w + 4, 8, 3);
    ctx.fill();
    ctx.stroke();

    // Orange/amber cone body
    ctx.fillStyle = '#F58A1F';
    ctx.beginPath();
    ctx.moveTo(obs.x + 3, baseY - 7);
    ctx.lineTo(cx - 5, baseY - obs.h + 4);
    ctx.quadraticCurveTo(cx, baseY - obs.h, cx + 5, baseY - obs.h + 4);
    ctx.lineTo(obs.x + obs.w - 3, baseY - 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reflective cream stripe
    ctx.fillStyle = '#FFFBF2';
    ctx.beginPath();
    ctx.moveTo(cx - 10, baseY - 22);
    ctx.lineTo(cx + 10, baseY - 22);
    ctx.lineTo(cx + 7, baseY - 32);
    ctx.lineTo(cx - 7, baseY - 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  item: Collectible,
  time: number,
  palette: BrandPalette
) {
  const bob = item.fromBlock ? 0 : Math.sin(time * 4.5 + item.phase) * 5;
  const cx = item.x;
  const cy = item.y + bob;

  ctx.save();
  ctx.translate(cx, cy);
  if (item.fromBlock && item.popTimer > 0) {
    const s = 1 + Math.sin(item.popTimer * 18) * 0.16;
    ctx.scale(s, s);
  }

  // Soft warm aura behind collectible
  ctx.fillStyle = 'rgba(255, 240, 175, 0.36)';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;

  switch (item.kind) {
    case 'bean': {
      // Glossy golden-roasted coffee bean
      ctx.rotate(-0.35 + Math.sin(time * 3 + item.phase) * 0.12);
      ctx.fillStyle = '#6B381B';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Highlight
      ctx.fillStyle = '#A86135';
      ctx.beginPath();
      ctx.ellipse(-4, -5, 3, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Center crease S-curve
      ctx.strokeStyle = '#33170A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(4, -2, 0, 0);
      ctx.quadraticCurveTo(-4, 2, 0, 12);
      ctx.stroke();
      break;
    }

    case 'espresso': {
      // Steaming espresso cup!
      // Rising steam curls
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2;
      const st = Math.sin(time * 6 + item.phase) * 2;
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.quadraticCurveTo(-4 + st, -19, -2, -23);
      ctx.moveTo(4, -14);
      ctx.quadraticCurveTo(4 - st, -19, 2, -23);
      ctx.stroke();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      // Handle
      ctx.beginPath();
      ctx.arc(11, -1, 5, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Cup body
      ctx.fillStyle = '#FFFBF3';
      ctx.beginPath();
      ctx.moveTo(-11, -10);
      ctx.lineTo(11, -10);
      ctx.lineTo(8, 10);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Brand band
      ctx.fillStyle = palette.base;
      ctx.fillRect(-9.5, -3, 19, 7);
      // Coffee top
      ctx.fillStyle = '#4B2814';
      ctx.beginPath();
      ctx.ellipse(0, -10, 11, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'croissant': {
      ctx.fillStyle = '#E89B35';
      ctx.beginPath();
      ctx.arc(0, 4, 14, Math.PI * 1.1, Math.PI * 1.9);
      ctx.quadraticCurveTo(10, 10, 0, 6);
      ctx.quadraticCurveTo(-10, 10, -13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5, -6);
      ctx.lineTo(-3, 5);
      ctx.moveTo(5, -6);
      ctx.lineTo(3, 5);
      ctx.stroke();
      break;
    }

    case 'burger': {
      // Juicy classic smash burger!
      // Bottom bun
      ctx.fillStyle = '#E39A44';
      drawRoundedRect(ctx, -13, 4, 26, 7, 3);
      ctx.fill();
      ctx.stroke();
      // Patty
      ctx.fillStyle = '#5E2E16';
      drawRoundedRect(ctx, -14, -1, 28, 6, 2.5);
      ctx.fill();
      ctx.stroke();
      // Melted cheese triangle
      ctx.fillStyle = '#FFD23F';
      ctx.beginPath();
      ctx.moveTo(-12, -1);
      ctx.lineTo(12, -1);
      ctx.lineTo(5, 4);
      ctx.lineTo(-1, 1);
      ctx.lineTo(-7, 4);
      ctx.closePath();
      ctx.fill();
      // Lettuce
      ctx.fillStyle = '#53B847';
      ctx.fillRect(-13, -4, 26, 4);
      // Sesame top bun
      ctx.fillStyle = '#E8A44E';
      ctx.beginPath();
      ctx.arc(0, -3, 13, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Seeds
      ctx.fillStyle = '#FFF5D6';
      ctx.fillRect(-5, -11, 2.5, 1.5);
      ctx.fillRect(1, -13, 2.5, 1.5);
      ctx.fillRect(6, -10, 2.5, 1.5);
      break;
    }

    case 'fries': {
      // Golden crinkle fries peeking out of carton
      ctx.fillStyle = '#FFD23F';
      for (const fx of [-8, -3, 2, 7]) {
        ctx.fillRect(fx - 2, -16 - (fx % 2) * 3, 4, 16);
        ctx.strokeRect(fx - 2, -16 - (fx % 2) * 3, 4, 16);
      }
      ctx.fillStyle = palette.base;
      ctx.beginPath();
      ctx.moveTo(-11, -5);
      ctx.lineTo(11, -5);
      ctx.lineTo(8, 12);
      ctx.lineTo(-8, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'shake': {
      // Retro cherry milkshake
      ctx.strokeStyle = palette.base;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, -10);
      ctx.lineTo(8, -22);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.fillStyle = '#F7CAD0';
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(9, -6);
      ctx.lineTo(6, 12);
      ctx.lineTo(-6, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Whipped cream swirl
      ctx.fillStyle = '#FFFBF5';
      ctx.beginPath();
      ctx.arc(0, -8, 8, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      // Cherry
      ctx.fillStyle = '#D92B2B';
      ctx.beginPath();
      ctx.arc(0, -16, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  theme: BrandConfig['theme'],
  palette: BrandPalette,
  time: number,
  isPlaying: boolean
) {
  // Blink gently during stumble invulnerability
  if (p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
    return;
  }

  // Contact shadow on ground beneath character
  const heightAbove = Math.max(0, p.groundY - (p.y + p.h));
  const shadowScale = Math.max(0.32, 1 - heightAbove / 230);
  ctx.save();
  ctx.fillStyle = 'rgba(36, 25, 19, 0.24)';
  ctx.beginPath();
  ctx.ellipse(p.x + p.w / 2, p.groundY + 2, 22 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  const footX = p.x + p.w / 2;
  const footY = p.y + p.h;
  ctx.translate(footX, footY);

  // Double-jump celebratory forward flip!
  if (p.isFlipping) {
    ctx.translate(0, -p.h / 2);
    ctx.rotate(p.flipAngle);
    ctx.translate(0, p.h / 2);
  }

  // Slight joyful forward run lean
  if (isPlaying && p.grounded && p.stumbleTimer <= 0) {
    ctx.rotate(0.08);
  } else if (p.stumbleTimer > 0) {
    ctx.rotate(-0.18);
  }

  // Squash and stretch anchored at feet
  ctx.scale(p.scaleX, p.scaleY);

  const swing = p.grounded ? Math.sin(p.runCycle) : 0.72;
  const bounce = p.grounded ? Math.abs(Math.cos(p.runCycle)) * 4 : 0;
  ctx.translate(0, -bounce);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // --- Back Leg ---
  ctx.save();
  ctx.translate(-3, -18);
  ctx.rotate(-swing * 0.75);
  ctx.fillStyle = '#2E3A48';
  drawRoundedRect(ctx, -5, 0, 10, 16, 4);
  ctx.fill();
  ctx.stroke();
  // Sneaker
  ctx.fillStyle = '#3B2820';
  drawRoundedRect(ctx, -5, 12, 16, 7, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- Back Arm ---
  ctx.save();
  ctx.translate(4, -36);
  ctx.rotate(swing * 0.85);
  ctx.fillStyle = theme === 'burger' ? '#FFFBF5' : '#2D241F';
  drawRoundedRect(ctx, -4, 0, 8, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F5C49E';
  ctx.beginPath();
  ctx.arc(0, 16, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- Front Leg ---
  ctx.save();
  ctx.translate(2, -18);
  ctx.rotate(swing * 0.75);
  ctx.fillStyle = '#3A4A5C';
  drawRoundedRect(ctx, -5, 0, 10, 16, 4);
  ctx.fill();
  ctx.stroke();
  // Sneaker
  ctx.fillStyle = palette.base;
  drawRoundedRect(ctx, -5, 12, 17, 7, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFBF3';
  ctx.fillRect(-3, 17, 13, 2);
  ctx.restore();

  // --- Fluttering Apron Tail behind waist ---
  ctx.fillStyle = palette.dark;
  ctx.beginPath();
  ctx.moveTo(-10, -28);
  ctx.lineTo(-22 - Math.sin(time * 16) * 3, -22);
  ctx.lineTo(-18, -17);
  ctx.lineTo(-9, -23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // --- Torso (Shirt + Branded Apron / Chef Coat) ---
  ctx.fillStyle = theme === 'burger' ? '#FFFBF5' : '#F4EBDD';
  drawRoundedRect(ctx, -12, -41, 24, 24, 7);
  ctx.fill();
  ctx.stroke();

  if (theme === 'coffee') {
    // Stylish barista apron in live brand accentColor
    ctx.fillStyle = palette.base;
    drawRoundedRect(ctx, -8, -39, 17, 22, 4);
    ctx.fill();
    ctx.stroke();
    // Apron pocket
    ctx.fillStyle = palette.light;
    ctx.fillRect(-1, -28, 7, 6);
    ctx.strokeRect(-1, -28, 7, 6);
    // Straps
    ctx.strokeStyle = palette.deep;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -40);
    ctx.lineTo(-5, -35);
    ctx.moveTo(5, -40);
    ctx.lineTo(5, -35);
    ctx.stroke();
  } else {
    // Chef double-breasted buttons + brand neckerchief
    ctx.fillStyle = '#2B221D';
    ctx.beginPath();
    ctx.arc(1, -30, 1.8, 0, Math.PI * 2);
    ctx.arc(6, -30, 1.8, 0, Math.PI * 2);
    ctx.arc(1, -23, 1.8, 0, Math.PI * 2);
    ctx.arc(6, -23, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Brand neckerchief
    ctx.fillStyle = palette.base;
    ctx.beginPath();
    ctx.moveTo(-9, -41);
    ctx.lineTo(9, -41);
    ctx.lineTo(3, -34);
    ctx.lineTo(-3, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  // --- Head ---
  ctx.fillStyle = '#F6C5A0';
  ctx.beginPath();
  ctx.arc(1, -51, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm rosy cheek
  ctx.fillStyle = 'rgba(232, 108, 92, 0.35)';
  ctx.beginPath();
  ctx.ellipse(6, -48, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive Eyes
  if (p.stumbleTimer > 0) {
    // Squint > <
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5, -54);
    ctx.lineTo(8, -52);
    ctx.lineTo(5, -50);
    ctx.stroke();
  } else if (p.isBlinking) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -52);
    ctx.lineTo(9, -52);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(6.5, -52, 2.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(7.3, -53.2, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheerful smile
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (p.stumbleTimer > 0) {
    ctx.arc(6, -44, 3, Math.PI * 1.15, Math.PI * 1.85);
  } else {
    ctx.arc(5, -47, 4, 0.1, Math.PI * 0.65);
  }
  ctx.stroke();

  // --- Hair / Hat ---
  ctx.lineWidth = 2.6;
  if (theme === 'coffee') {
    // Stylish Barista Cap / Beanie in brand accentColor
    ctx.fillStyle = '#3C2618';
    ctx.beginPath();
    ctx.arc(-5, -53, 8, Math.PI * 0.5, Math.PI * 1.6);
    ctx.fill();

    ctx.fillStyle = palette.base;
    ctx.beginPath();
    ctx.arc(0, -56, 13.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp cap brim pointing right
    ctx.fillStyle = palette.dark;
    ctx.beginPath();
    ctx.moveTo(4, -57);
    ctx.lineTo(20, -54);
    ctx.lineTo(18, -51);
    ctx.lineTo(1, -55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Little cream cuff patch
    ctx.fillStyle = '#FFFBF3';
    ctx.fillRect(-10, -61, 8, 5);
  } else {
    // Classic Puffy Chef Toque Hat!
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(-6, -68, 8.5, 0, Math.PI * 2);
    ctx.arc(2, -73, 10, 0, Math.PI * 2);
    ctx.arc(10, -67, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clean band
    ctx.fillStyle = '#FFFBF3';
    drawRoundedRect(ctx, -11, -65, 24, 9, 2);
    ctx.fill();
    ctx.stroke();
    // Accent stripe on chef band
    ctx.fillStyle = palette.base;
    ctx.fillRect(-10, -60, 22, 3);
  }

  // --- Front Arm ---
  ctx.save();
  ctx.translate(-2, -36);
  ctx.rotate(-swing * 0.85);
  ctx.fillStyle = theme === 'burger' ? '#FFFBF5' : '#3A2E28';
  drawRoundedRect(ctx, -4, 0, 8, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F6C5A0';
  ctx.beginPath();
  ctx.arc(0, 16, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const pt of particles) {
    const t = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.alpha * t;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);

    if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3 * t + 1;
      const r = pt.size * (1.8 - t * 0.8);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.4, r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'rect') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 3, pt.size, pt.size * 0.66);
    } else if (pt.shape === 'spark') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(0, -pt.size);
      ctx.lineTo(pt.size * 0.35, -pt.size * 0.35);
      ctx.lineTo(pt.size, 0);
      ctx.lineTo(pt.size * 0.35, pt.size * 0.35);
      ctx.lineTo(0, pt.size);
      ctx.lineTo(-pt.size * 0.35, pt.size * 0.35);
      ctx.lineTo(-pt.size, 0);
      ctx.lineTo(-pt.size * 0.35, -pt.size * 0.35);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (pt.shape === 'steam' ? 1.4 - t * 0.4 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of texts) {
    const t = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.6);
    ctx.translate(ft.x, ft.y);
    const s = ft.scale * (0.9 + (1 - t) * 0.18);
    ctx.scale(s, s);
    ctx.font = '800 18px "Bricolage Grotesque", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
