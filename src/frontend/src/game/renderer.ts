import {
  COLORS,
  FENCE,
  GAME_CONFIG,
  GROUND_Y,
  PLAYER_ANCHORS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from "./config";
import type {
  CharacterPose,
  DamageNumber,
  GamePhase,
  HitReaction,
  PlayerId,
  Projectile,
  RenderInput,
} from "./types";

export type {
  CharacterPose,
  DamageNumber,
  HitReaction,
  RenderInput,
} from "./types";

const OUTLINE = COLORS.outline;
const SKY_TOP = COLORS.skyTop;
const SKY_BOTTOM = COLORS.skyBottom;
const HILL_FAR = COLORS.hillFar;
const HILL_NEAR = COLORS.hillNear;
const GRASS = COLORS.grass;
const GRASS_DARK = COLORS.grassDark;
const WOOD = COLORS.wood;
const WOOD_DARK = COLORS.woodDark;
const WOOD_LIGHT = COLORS.woodLight;
const CAT = COLORS.cat;
const CAT_DARK = COLORS.catDark;
const CAT_LIGHT = COLORS.catLight;
const DOG = COLORS.dog;
const DOG_PATCH = COLORS.dogPatch;
const DOG_EAR = COLORS.dogEar;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Clean solid cloud: one combined path, fill only (no internal strokes). */
function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-34, 6, 24, 0, Math.PI * 2);
  ctx.arc(0, -8, 32, 0, Math.PI * 2);
  ctx.arc(36, 6, 24, 0, Math.PI * 2);
  ctx.rect(-34, 6, 70, 22);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx: CanvasRenderingContext2D, time: number, wind: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_WIDTH, GROUND_Y);

  // Sun
  ctx.save();
  ctx.fillStyle = "#ffd45e";
  ctx.beginPath();
  ctx.arc(880, 78, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe89a";
  ctx.beginPath();
  ctx.arc(880, 78, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clouds drift with the hidden wind: sign = direction, magnitude = speed.
  const drift = wind * 9;
  const clouds: { x: number; y: number; s: number }[] = [
    { x: 150, y: 96, s: 0.8 },
    { x: 470, y: 58, s: 0.62 },
    { x: 700, y: 132, s: 0.5 },
    { x: 320, y: 196, s: 0.42 },
  ];
  const span = STAGE_WIDTH + 240;
  for (const c of clouds) {
    const raw = c.x + (time / 1000) * drift;
    const wrapped = (((raw + 120) % span) + span) % span;
    drawCloud(ctx, wrapped - 120, c.y, c.s);
  }
}

/** Faint wind streaks whose direction + speed reflect the hidden wind. */
function drawWindStreaks(
  ctx: CanvasRenderingContext2D,
  time: number,
  wind: number,
) {
  if (wind === 0) return;
  const dir = Math.sign(wind);
  const speed = 40 + Math.abs(wind) * 26;
  const span = STAGE_WIDTH + 200;
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  const lanes = [120, 180, 240, 300];
  for (let i = 0; i < lanes.length; i += 1) {
    const y = lanes[i];
    const len = 46 + (i % 2) * 22;
    const raw = (time / 1000) * speed * dir + i * 260;
    const wrapped = (((raw % span) + span) % span) - 100;
    ctx.beginPath();
    ctx.moveTo(wrapped, y);
    ctx.lineTo(wrapped + len * dir, y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Top-center wind badge: a rounded pill with a bold direction arrow (or a calm
 * dot at zero wind) and 1–3 chevrons for rough strength. Never shows a number.
 */
function drawWindBadge(
  ctx: CanvasRenderingContext2D,
  time: number,
  wind: number,
) {
  const cx = STAGE_WIDTH / 2;
  const cy = 52;
  const strength = Math.min(3, Math.ceil(Math.abs(wind) / 2));
  const dir = wind === 0 ? 0 : Math.sign(wind);

  // Pill width grows a touch with strength so the chevrons fit.
  const w = 132 + strength * 11;
  const h = 46;
  const x = cx - w / 2;
  const y = cy - h / 2;

  ctx.save();

  // Soft drop shadow.
  ctx.fillStyle = "rgba(40, 60, 90, 0.18)";
  roundRect(ctx, x + 2, y + 4, w, h, h / 2);
  ctx.fill();

  // Card body.
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(1, "#eaf6ff");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(90, 58, 34, 0.55)";
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.stroke();

  const arrowColor = "#2f7fb5";
  const bob = Math.sin(time / 520) * 1.5;

  if (dir === 0) {
    // Calm: a soft dot with two short dashes either side.
    ctx.fillStyle = "#8fb8cf";
    ctx.beginPath();
    ctx.arc(cx, cy + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8fb8cf";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 18, cy + bob);
      ctx.lineTo(cx + s * 28, cy + bob);
      ctx.stroke();
    }
  } else {
    // Bold arrow pointing in the wind direction.
    const ax = cx - dir * 4;
    const tipX = ax + dir * 24;
    const tailX = ax - dir * 22;
    ctx.strokeStyle = arrowColor;
    ctx.fillStyle = arrowColor;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tailX, cy + bob);
    ctx.lineTo(tipX - dir * 4, cy + bob);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tipX, cy + bob);
    ctx.lineTo(tipX - dir * 14, cy + bob - 10);
    ctx.lineTo(tipX - dir * 14, cy + bob + 10);
    ctx.closePath();
    ctx.fill();

    // Strength chevrons trailing the arrow tail. The apex sits ahead of the
    // arms along `dir`, so each chevron points the same way as the arrow.
    ctx.strokeStyle = "#7fb6d6";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    for (let i = 0; i < strength; i += 1) {
      const bx = tailX - dir * (10 + i * 9);
      ctx.beginPath();
      ctx.moveTo(bx - dir * 5, cy + bob - 8);
      ctx.lineTo(bx + dir * 5, cy + bob);
      ctx.lineTo(bx - dir * 5, cy + bob + 8);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawHills(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = HILL_FAR;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(200, GROUND_Y - 74, 430, GROUND_Y - 12);
  ctx.quadraticCurveTo(670, GROUND_Y - 80, 1000, GROUND_Y - 18);
  ctx.lineTo(1000, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = HILL_NEAR;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(270, GROUND_Y - 44, 570, GROUND_Y - 6);
  ctx.quadraticCurveTo(800, GROUND_Y - 50, 1000, GROUND_Y - 9);
  ctx.lineTo(1000, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx: CanvasRenderingContext2D) {
  const grass = ctx.createLinearGradient(0, GROUND_Y, 0, STAGE_HEIGHT);
  grass.addColorStop(0, GRASS);
  grass.addColorStop(1, GRASS_DARK);
  ctx.fillStyle = grass;
  ctx.fillRect(0, GROUND_Y, STAGE_WIDTH, STAGE_HEIGHT - GROUND_Y);

  ctx.strokeStyle = "#3f7d2c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(STAGE_WIDTH, GROUND_Y);
  ctx.stroke();

  // Little grass tufts
  ctx.strokeStyle = "#3f7d2c";
  ctx.lineWidth = 3;
  const tufts = [70, 350, 640, 930];
  for (const tx of tufts) {
    ctx.beginPath();
    ctx.moveTo(tx, GROUND_Y + 26);
    ctx.quadraticCurveTo(tx - 6, GROUND_Y + 12, tx - 10, GROUND_Y + 4);
    ctx.moveTo(tx, GROUND_Y + 26);
    ctx.quadraticCurveTo(tx + 2, GROUND_Y + 10, tx + 4, GROUND_Y + 2);
    ctx.moveTo(tx, GROUND_Y + 26);
    ctx.quadraticCurveTo(tx + 10, GROUND_Y + 14, tx + 14, GROUND_Y + 8);
    ctx.stroke();
  }
}

/** Fluttering pennant on top of the fence; wind sign = direction, mag = speed. */
function drawFlag(ctx: CanvasRenderingContext2D, time: number, wind: number) {
  const top = GROUND_Y - GAME_CONFIG.fenceHeight;
  const poleX = FENCE.centerX;
  const poleTop = top - 34;

  ctx.save();
  // Pole
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(poleX, top + 4);
  ctx.lineTo(poleX, poleTop);
  ctx.stroke();

  // Pennant: direction follows wind sign, flutter speed follows magnitude.
  const dir = wind === 0 ? 1 : Math.sign(wind);
  const speed = 0.006 + Math.abs(wind) * 0.0022;
  const amp = 3 + Math.abs(wind) * 1.6;
  const len = 30;
  const tipX = poleX + dir * len;
  const wave = Math.sin(time * speed) * amp;

  ctx.fillStyle = "#f26d5b";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(poleX, poleTop);
  ctx.quadraticCurveTo(
    poleX + dir * (len * 0.5),
    poleTop - 6 + wave,
    tipX,
    poleTop + 4 + wave,
  );
  ctx.quadraticCurveTo(
    poleX + dir * (len * 0.5),
    poleTop + 10 + wave,
    poleX,
    poleTop + 15,
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ribbon tail
  ctx.strokeStyle = "#ffd45e";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(tipX, poleTop + 4 + wave);
  ctx.quadraticCurveTo(
    tipX + dir * 10,
    poleTop + 10 + Math.sin(time * speed + 1) * amp,
    tipX + dir * 4,
    poleTop + 18 + Math.sin(time * speed + 2) * amp,
  );
  ctx.stroke();
  ctx.restore();
}

function drawFence(ctx: CanvasRenderingContext2D) {
  const top = GROUND_Y - GAME_CONFIG.fenceHeight;
  const left = FENCE.centerX - FENCE.width / 2;
  const pickets = 4;
  const gap = 4;
  const picketW = (FENCE.width - gap * (pickets - 1)) / pickets;

  ctx.save();
  // Soft shadow on the grass
  ctx.fillStyle = "rgba(40, 70, 30, 0.22)";
  ctx.beginPath();
  ctx.ellipse(
    FENCE.centerX,
    GROUND_Y + 10,
    FENCE.width / 2 + 14,
    12,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  for (let i = 0; i < pickets; i += 1) {
    const x = left + i * (picketW + gap);
    const h = GAME_CONFIG.fenceHeight - (i % 2 === 0 ? 0 : 10);
    const y = GROUND_Y - h;
    const grad = ctx.createLinearGradient(x, 0, x + picketW, 0);
    grad.addColorStop(0, WOOD_DARK);
    grad.addColorStop(0.45, WOOD);
    grad.addColorStop(1, WOOD_LIGHT);
    ctx.fillStyle = grad;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x, y + 12);
    ctx.lineTo(x + picketW / 2, y);
    ctx.lineTo(x + picketW, y + 12);
    ctx.lineTo(x + picketW, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wood grain
    ctx.strokeStyle = "rgba(120, 70, 25, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + picketW * 0.5, y + 22);
    ctx.lineTo(x + picketW * 0.5, GROUND_Y - 14);
    ctx.stroke();
  }

  // Horizontal rails
  ctx.fillStyle = WOOD_DARK;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  for (const railY of [top + 30, GROUND_Y - 30]) {
    roundRect(ctx, left - 6, railY, FENCE.width + 12, 16, 6);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Per-character animation state resolved from the render input. */
interface CharacterAnim {
  /** Vertical bob offset in logical px. */
  bob: number;
  /** Lean angle in radians (negative = lean back away from the fence). */
  lean: number;
  /** Horizontal squash factor (1 = none). */
  squashX: number;
  /** Vertical squash factor (1 = none). */
  squashY: number;
  /** Facing direction: +1 faces right, -1 faces left. */
  facing: 1 | -1;
  /** Hurt face (X eyes) while recoiling. */
  hurt: boolean;
  /** Dizzy stars above the head. */
  dizzy: boolean;
  /** Holding the projectile ready in the wind-up pose. */
  holding: boolean;
  /** 0..1 charge power for tremble. */
  charge: number;
}

function baseAnim(facing: 1 | -1): CharacterAnim {
  return {
    bob: 0,
    lean: 0,
    squashX: 1,
    squashY: 1,
    facing,
    hurt: false,
    dizzy: false,
    holding: false,
    charge: 0,
  };
}

/** Resolve a player's pose from the match + charge state. */
function resolveAnim(player: PlayerId, input: RenderInput): CharacterAnim {
  const facing: 1 | -1 = player === "p1" ? 1 : -1;
  const anim = baseAnim(facing);
  const t = input.time;

  // Idle breathing bob (gentle, always present while waiting).
  anim.bob =
    Math.sin(t / (player === "p1" ? 420 : 460) + (player === "p1" ? 0 : 1)) * 2;

  // Victory / defeat poses.
  if (input.gamePhase === "gameover" && input.winner) {
    if (input.winner === player) {
      // Winner hops happily.
      anim.bob = -Math.abs(Math.sin(t / 180)) * 26;
      anim.squashY = 1 + Math.sin(t / 180) * 0.06;
    } else {
      // Loser sits dizzily with spinning stars.
      anim.dizzy = true;
      anim.bob = 6;
      anim.squashY = 0.9;
      anim.squashX = 1.06;
    }
    return anim;
  }

  // Hit recoil: squash backward + hurt face + dizzy stars.
  if (input.hitReaction && input.hitReaction.player === player) {
    const p = Math.min(1, input.hitReaction.age / input.hitReaction.life);
    const kick = Math.sin(p * Math.PI) * (1 - p * 0.4);
    anim.hurt = true;
    anim.dizzy = true;
    anim.lean = -facing * 0.28 * kick;
    anim.squashX = 1 + 0.18 * kick;
    anim.squashY = 1 - 0.16 * kick;
    anim.bob = -6 * kick;
    return anim;
  }

  // Charge / throw poses for the active thrower.
  if (input.activePlayer === player) {
    if (input.pose === "windup") {
      const c = input.charge;
      anim.holding = true;
      anim.charge = c;
      anim.lean = -facing * (0.12 + c * 0.22);
      // Subtle tremble near high power.
      const tremble = c > 0.7 ? Math.sin(t / 28) * (c - 0.7) * 6 : 0;
      anim.bob += tremble;
      anim.squashX = 1 + c * 0.05;
      anim.squashY = 1 - c * 0.05;
    } else if (input.pose === "throw") {
      const p = Math.min(1, input.throwProgress);
      // Snappy forward swing that eases out.
      const swing = Math.sin(p * Math.PI * 0.5);
      anim.lean = facing * 0.34 * swing;
      anim.squashX = 1 - 0.12 * swing;
      anim.squashY = 1 + 0.12 * swing;
      anim.bob = -4 * swing;
    }
  }

  return anim;
}

/** Apply the resolved anim transform around a character's feet. */
function applyAnim(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  anim: CharacterAnim,
) {
  ctx.translate(x, y + anim.bob);
  ctx.rotate(anim.lean);
  ctx.scale(anim.squashX, anim.squashY);
  ctx.scale(GAME_CONFIG.characterScale, GAME_CONFIG.characterScale);
}

/** Dizzy swirling stars above a character's head (drawn in local space). */
function drawDizzyStars(
  ctx: CanvasRenderingContext2D,
  time: number,
  headX: number,
  headY: number,
) {
  ctx.save();
  for (let i = 0; i < 3; i += 1) {
    const a = time / 260 + (i * Math.PI * 2) / 3;
    const sx = headX + Math.cos(a) * 26;
    const sy = headY - 26 + Math.sin(a) * 9;
    ctx.fillStyle = "#ffd45e";
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 5; k += 1) {
      const ang = -Math.PI / 2 + (k * Math.PI * 2) / 5;
      const r = k % 2 === 0 ? 7 : 3;
      const px = sx + Math.cos(ang) * r;
      const py = sy + Math.sin(ang) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Cat in profile, facing RIGHT toward the fence. */
function drawCat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  anim: CharacterAnim,
) {
  ctx.save();
  applyAnim(ctx, x, y, anim);

  // Shadow
  ctx.fillStyle = "rgba(40, 70, 30, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 52, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";

  // Tail (away from the fence, i.e. to the left)
  ctx.strokeStyle = CAT_DARK;
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-44, -46);
  ctx.quadraticCurveTo(-78, -60, -70, -96);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-44, -46);
  ctx.quadraticCurveTo(-78, -60, -70, -96);
  ctx.stroke();

  // Body
  ctx.fillStyle = CAT;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -40, 46, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly
  ctx.fillStyle = CAT_LIGHT;
  ctx.beginPath();
  ctx.ellipse(6, -26, 24, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = CAT;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  for (const lx of [-22, 22]) {
    roundRect(ctx, lx - 10, -18, 20, 20, 8);
    ctx.fill();
    ctx.stroke();
  }

  // Head (shifted toward the fence)
  ctx.fillStyle = CAT;
  ctx.beginPath();
  ctx.arc(18, -92, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears in profile (both point up, slightly back)
  for (const ex of [2, 26]) {
    ctx.fillStyle = CAT;
    ctx.beginPath();
    ctx.moveTo(ex, -118);
    ctx.lineTo(ex + 6, -146);
    ctx.lineTo(ex + 22, -116);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f7b9a0";
    ctx.beginPath();
    ctx.moveTo(ex + 5, -120);
    ctx.lineTo(ex + 8, -138);
    ctx.lineTo(ex + 17, -118);
    ctx.closePath();
    ctx.fill();
  }

  // Stripes on the head
  ctx.strokeStyle = CAT_DARK;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (const sx of [8, 20]) {
    ctx.beginPath();
    ctx.moveTo(sx, -124);
    ctx.lineTo(sx, -112);
    ctx.stroke();
  }

  // Eye: X eyes when hurt, otherwise a single dot.
  if (anim.hurt) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(25, -101);
    ctx.lineTo(35, -91);
    ctx.moveTo(35, -101);
    ctx.lineTo(25, -91);
    ctx.stroke();
  } else {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(30, -96, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Muzzle + nose toward the fence (right)
  ctx.fillStyle = CAT_LIGHT;
  ctx.beginPath();
  ctx.ellipse(44, -84, 14, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f7b9a0";
  ctx.beginPath();
  ctx.arc(54, -88, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (anim.hurt) {
    // Shocked open mouth.
    ctx.arc(44, -76, 6, 0, Math.PI * 2);
  } else {
    ctx.moveTo(50, -80);
    ctx.quadraticCurveTo(44, -74, 38, -80);
  }
  ctx.stroke();
  // Whiskers toward the fence
  ctx.lineWidth = 2;
  for (const wy of [-90, -84]) {
    ctx.beginPath();
    ctx.moveTo(50, wy);
    ctx.lineTo(72, wy - 4);
    ctx.stroke();
  }

  // Wind-up: paw holding the fishbone ready near the shoulder.
  if (anim.holding) {
    drawFishbone(ctx, 34, -70, -0.5, 0.9);
  }

  ctx.restore();

  if (anim.dizzy)
    drawDizzyStars(
      ctx,
      time,
      x + 18 * GAME_CONFIG.characterScale,
      y - 128 * GAME_CONFIG.characterScale,
    );
}

/** Dog in profile, facing LEFT toward the fence. */
function drawDog(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  anim: CharacterAnim,
) {
  ctx.save();
  applyAnim(ctx, x, y, anim);

  ctx.fillStyle = "rgba(40, 70, 30, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 54, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";

  // Tail (away from the fence, i.e. to the right)
  ctx.strokeStyle = DOG_PATCH;
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(44, -50);
  ctx.quadraticCurveTo(74, -66, 66, -96);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, -50);
  ctx.quadraticCurveTo(74, -66, 66, -96);
  ctx.stroke();

  // Body
  ctx.fillStyle = DOG;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -42, 48, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Patch on body
  ctx.fillStyle = DOG_PATCH;
  ctx.beginPath();
  ctx.ellipse(16, -52, 20, 16, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = DOG;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  for (const lx of [-24, 24]) {
    roundRect(ctx, lx - 11, -18, 22, 20, 8);
    ctx.fill();
    ctx.stroke();
  }

  // Head (shifted toward the fence)
  ctx.fillStyle = DOG;
  ctx.beginPath();
  ctx.arc(-18, -94, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floppy ear in profile (one visible, hanging back)
  ctx.fillStyle = DOG_EAR;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(6, -88, 14, 26, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Muzzle toward the fence (left)
  ctx.fillStyle = "#fdf6ea";
  ctx.beginPath();
  ctx.ellipse(-44, -78, 20, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eye: X eyes when hurt, otherwise a single dot.
  if (anim.hurt) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-35, -105);
    ctx.lineTo(-25, -95);
    ctx.moveTo(-25, -105);
    ctx.lineTo(-35, -95);
    ctx.stroke();
  } else {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(-30, -100, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose + mouth toward the fence
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(-58, -84, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (anim.hurt) {
    ctx.arc(-50, -72, 6, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-56, -80);
    ctx.lineTo(-50, -74);
    ctx.moveTo(-50, -74);
    ctx.quadraticCurveTo(-42, -70, -36, -76);
  }
  ctx.stroke();

  // Wind-up: paw holding the bone ready near the shoulder.
  if (anim.holding) {
    drawBone(ctx, -34, -70, 0.5, 0.9);
  }

  ctx.restore();

  if (anim.dizzy)
    drawDizzyStars(
      ctx,
      time,
      x - 18 * GAME_CONFIG.characterScale,
      y - 130 * GAME_CONFIG.characterScale,
    );
}

/** Spinning fishbone projectile (Cat). Drawn around the origin. */
function drawFishbone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Spine
  ctx.strokeStyle = "#fdf6ea";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(16, 0);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(16, 0);
  ctx.stroke();

  // Ribs
  ctx.strokeStyle = "#fdf6ea";
  ctx.lineWidth = 5;
  for (const rx of [-9, -3, 3, 9]) {
    ctx.beginPath();
    ctx.moveTo(rx, -8);
    ctx.lineTo(rx, 8);
    ctx.stroke();
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  for (const rx of [-9, -3, 3, 9]) {
    ctx.beginPath();
    ctx.moveTo(rx, -8);
    ctx.lineTo(rx, 8);
    ctx.stroke();
  }

  // Head + tail triangles
  ctx.fillStyle = "#fdf6ea";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(24, -7);
  ctx.lineTo(24, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-24, -7);
  ctx.lineTo(-24, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Spinning bone projectile (Dog). Drawn around the origin. */
function drawBone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#fdf6ea";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";

  // Shaft
  roundRect(ctx, -14, -6, 28, 12, 5);
  ctx.fill();
  ctx.stroke();

  // Four knobs
  for (const kx of [-14, 14]) {
    for (const ky of [-7, 7]) {
      ctx.beginPath();
      ctx.arc(kx, ky, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Short dotted arrow showing only the starting launch angle. */
function drawAimArrow(
  ctx: CanvasRenderingContext2D,
  player: PlayerId,
  angleDeg: number,
) {
  const anchor = PLAYER_ANCHORS[player];
  const originY = anchor.y - 96 * GAME_CONFIG.characterScale;
  const dir = player === "p1" ? 1 : -1;
  const rad = (angleDeg * Math.PI) / 180;
  const len = 48;
  const startX = anchor.x + dir * 18;
  const endX = startX + Math.cos(rad) * len * dir;
  const endY = originY - Math.sin(rad) * len;

  ctx.save();
  ctx.strokeStyle = "rgba(90, 58, 34, 0.85)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  ctx.moveTo(startX, originY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrow head
  const head = 9;
  const back = Math.atan2(endY - originY, endX - startX);
  ctx.fillStyle = "rgba(90, 58, 34, 0.9)";
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(
    endX - Math.cos(back - 0.5) * head,
    endY - Math.sin(back - 0.5) * head,
  );
  ctx.lineTo(
    endX - Math.cos(back + 0.5) * head,
    endY - Math.sin(back + 0.5) * head,
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTrail(
  ctx: CanvasRenderingContext2D,
  trail: { x: number; y: number }[],
  alpha: number,
  radius: number,
) {
  if (trail.length === 0) return;
  ctx.save();
  ctx.fillStyle = `rgba(90, 58, 34, ${alpha})`;
  for (let i = 0; i < trail.length; i += 3) {
    const t = trail[i];
    ctx.beginPath();
    ctx.arc(t.x, t.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  drawTrail(ctx, p.trail, 0.35, 2.5);

  // Scale the art so a Giant shot reads at 2x the normal radius.
  const scale = p.radius / 13;
  if (p.owner === "p1") {
    drawFishbone(ctx, p.x, p.y, p.spin, scale);
  } else {
    drawBone(ctx, p.x, p.y, p.spin, scale);
  }
}

/** Cartoon starburst impact puff at the hit point. */
function drawImpactPuff(ctx: CanvasRenderingContext2D, hit: HitReaction) {
  const t = Math.min(1, hit.age / hit.life);
  const grow = Math.min(1, t * 3);
  const fade = Math.max(0, 1 - t);
  const base = hit.kind === "giant" ? 1.5 : 1;
  const spikes = 10;
  const outer = (24 + grow * 18) * base;
  const inner = outer * 0.5;

  ctx.save();
  ctx.translate(hit.x, hit.y);
  ctx.globalAlpha = fade;
  ctx.fillStyle = "#ffd45e";
  ctx.strokeStyle = "#f26d5b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const ang = (i * Math.PI) / spikes;
    const r = i % 2 === 0 ? outer : inner;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White core
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, outer * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDamageNumbers(
  ctx: CanvasRenderingContext2D,
  numbers: DamageNumber[],
) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "800 24px Nunito, sans-serif";
  for (const n of numbers) {
    const t = n.age / n.life;
    const alpha = Math.max(0, 1 - t);
    const y = n.y - 28 - t * 42;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#ffffff";
    ctx.strokeText(`-${n.value}`, n.x, y);
    ctx.fillStyle = "#e0452f";
    ctx.fillText(`-${n.value}`, n.x, y);
  }
  ctx.restore();
}

export function renderStage(ctx: CanvasRenderingContext2D, input: RenderInput) {
  ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  ctx.save();
  if (input.hitReaction) {
    const t = input.hitReaction.age / input.hitReaction.life;
    const shake =
      Math.sin(input.hitReaction.age * 0.9) *
      input.hitReaction.magnitude *
      (1 - t);
    ctx.translate(shake, 0);
  }

  drawSky(ctx, input.time, input.wind);
  drawWindStreaks(ctx, input.time, input.wind);
  drawWindBadge(ctx, input.time, input.wind);
  drawHills(ctx);
  drawGround(ctx);
  drawFence(ctx);
  drawFlag(ctx, input.time, input.wind);

  const p1 = PLAYER_ANCHORS.p1;
  const p2 = PLAYER_ANCHORS.p2;

  // Hit flash tint on the struck player
  const flash = input.hitReaction
    ? Math.max(0, 1 - input.hitReaction.age / input.hitReaction.life)
    : 0;

  drawCat(ctx, p1.x, p1.y, input.time, resolveAnim("p1", input));
  drawDog(ctx, p2.x, p2.y, input.time, resolveAnim("p2", input));

  if (flash > 0 && input.hitReaction) {
    const anchor = PLAYER_ANCHORS[input.hitReaction.player];
    ctx.save();
    ctx.globalAlpha = flash * 0.55;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(
      anchor.x,
      anchor.y - 40 * GAME_CONFIG.characterScale,
      60 * GAME_CONFIG.characterScale,
      80 * GAME_CONFIG.characterScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }

  // Persistent faint trail of the last completed throw.
  drawTrail(ctx, input.lastTrail, 0.22, 2.2);

  if (input.activePlayer && input.projectiles.length === 0) {
    drawAimArrow(ctx, input.activePlayer, input.aimAngle);
  }

  for (const p of input.projectiles) drawProjectile(ctx, p);
  if (input.hitReaction) drawImpactPuff(ctx, input.hitReaction);
  drawDamageNumbers(ctx, input.damageNumbers);

  ctx.restore();
}
