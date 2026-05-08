/** 过关庆贺：中心区流体感粒子烟花——径向炸裂、剪切稀化成团；粒子为沿运动方向一头粗一头细的泪滴，固定三色焰火。 */

/** @typedef {{ x:number; y:number; vx:number; vy:number; r:number; life:number; maxLife:number; color:string; lum:number; batch:number }} FluidParticle */

const GRAVITY = 58;

const COH = 4.25;

/** 与庆贺页协调的三种焰火色（#RRGGBB） */
const FIREWORK_COLORS = ['#7CB342', '#FFB74D', '#42A5F6'];

/** 速度越低向簇质心的修正越强，模拟剪切稀化后慢流「黏稠成团」。 */
function cohesionWeight(speed) {
  const t = Math.min(1, Math.max(0, 1 - speed / 495));
  return t * t;
}

function dampVel(v, dt) {
  return v * Math.pow(0.9888, dt * 60);
}

/** @param {FluidParticle[]} parts */
function centroid(parts, bid, fx, fy) {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let i = 0; i < parts.length; i += 1) {
    const p = parts[i];
    if (p.life <= 0 || p.batch !== bid) continue;
    sx += p.x;
    sy += p.y;
    n += 1;
  }
  return n > 1 ? { x: sx / n, y: sy / n } : { x: fx, y: fy };
}

/** @returns {string} FIREWORK_COLORS 中随机一色 */
function pickFireworkColor() {
  return FIREWORK_COLORS[(Math.random() * FIREWORK_COLORS.length) | 0];
}

/**
 * @param {number} cx
 * @param {number} cy
 */
export function spawnFluidFireworkBurst(cx, cy) {
  /** @type {FluidParticle[]} */
  const list = [];

  for (let ring = 0; ring < 4; ring += 1) {
    const nRay = 38 + ring * 12;
    /** 低速多层径向，散开半径小，形如菊花瓣 */
    const v0 = 118 + ring * 32;
    const jog = (Math.random() - 0.5) * 0.12;
    for (let i = 0; i < nRay; i += 1) {
      /** 各环错开半瓣，叠成菊形 */
      const ang = jog + ring * (Math.PI / nRay) + (i / nRay) * Math.PI * 2;
      const sp = v0 + Math.random() * 38;
      let vx = Math.cos(ang) * sp;
      let vy = Math.sin(ang) * sp * 0.92;
      vx += (Math.random() - 0.5) * 12;
      vy += (Math.random() - 0.5) * 10;
      const maxLife = 1.52 + Math.random() * 0.38 - ring * 0.05;
      list.push({
        x: cx,
        y: cy,
        vx,
        vy,
        r: 1.6 + Math.random() * 1.9 + ring * 0.22,
        life: maxLife,
        maxLife,
        color: pickFireworkColor(),
        lum: 1,
        batch: ring,
      });
    }
  }

  /** 细碎填充：速度压到主力环以内，不致把形拉散 */
  for (let j = 0; j < 88; j += 1) {
    const t = Math.random() * Math.PI * 2;
    const sp = 95 + Math.random() * 95;
    list.push({
      x: cx,
      y: cy,
      vx: Math.cos(t) * sp,
      vy: Math.sin(t) * sp * 0.9,
      r: 0.85 + Math.random() * 1.05,
      life: 0.72 + Math.random() * 0.42,
      maxLife: 0.98,
      color: pickFireworkColor(),
      lum: 1,
      batch: -1,
    });
  }

  return list;
}

/**
 * @param {FluidParticle[]} parts
 * @param {number} dt
 * @param {number} burstX
 * @param {number} burstY
 * @param {number} [dissolveY] 下落超过该 Y（屏幕像素，向下增大）则从列表移除；缺省不写高度截止
 */
export function updateFluidFirework(parts, dt, burstX, burstY, dissolveY) {
  const gc = [
    centroid(parts, 0, burstX, burstY),
    centroid(parts, 1, burstX, burstY),
    centroid(parts, 2, burstX, burstY),
    centroid(parts, 3, burstX, burstY),
  ];

  for (let i = 0; i < parts.length; i += 1) {
    const p = parts[i];
    if (p.life <= 0) continue;
    const spd = Math.hypot(p.vx, p.vy);
    if (p.batch >= 0 && p.batch < gc.length) {
      const t = gc[p.batch];
      const w = cohesionWeight(spd) * COH * dt * 0.0145;
      p.vx += (t.x - p.x) * w;
      p.vy += (t.y - p.y) * w;
    }
    p.vy += GRAVITY * dt;
    p.vx = dampVel(p.vx, dt);
    p.vy = dampVel(p.vy, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    const hitFloor = dissolveY !== undefined && p.y >= dissolveY;
    if (hitFloor) p.life = -1;
  }

  for (let k = parts.length - 1; k >= 0; k -= 1) {
    if (parts[k].life <= 0 || (dissolveY !== undefined && parts[k].y >= dissolveY))
      parts.splice(k, 1);
  }
}

/** @param {string} hex */
function rgbFromHex(hex) {
  const h = hex.slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

/**
 * 局部 +X 与速度同向（朝外）：细端靠内（-X）、粗端朝外（+X）；渐变仅作明暗变化，不使用透明度。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {FluidParticle} p
 * @param {number} rx
 * @param {number} ry
 * @param {number} alphaMul 0～1，高度与寿命综合后的不透明度
 */
function fillTaperDroplet(ctx, p, rx, ry, alphaMul) {
  /** 加长 L、压低 Hw，使笔画更细长 */
  const L = rx * 2.62 + 2.6;
  const Hw = Math.max(ry * 1.35, 1.05);
  const { r: R, g: G, b: B } = rgbFromHex(p.color);

  ctx.beginPath();
  ctx.moveTo(-L * 0.52, 0);
  ctx.bezierCurveTo(-L * 0.44, Hw * 0.95, L * 0.1, Hw * 1.05, L * 0.5, Hw * 0.2);
  ctx.bezierCurveTo(L * 0.6, Hw * 0.02, L * 0.55, -Hw * 0.06, L * 0.5, -Hw * 0.2);
  ctx.bezierCurveTo(L * 0.1, -Hw * 1.05, -L * 0.44, -Hw * 0.95, -L * 0.52, 0);
  ctx.closePath();

  /** 色停仅 rgb，整块不透明；尾端压暗、外端提亮 */
  const tailDim = p.batch === -1 ? 0.38 : 0.42;
  const r0 = Math.min(255, Math.round(R * tailDim));
  const g0 = Math.min(255, Math.round(G * tailDim));
  const b0 = Math.min(255, Math.round(B * tailDim));
  const r1 = Math.min(255, R + 44);
  const g1 = Math.min(255, G + 32);
  const b1 = Math.min(255, B + 26);
  const r2 = Math.min(255, R + 62);
  const g2 = Math.min(255, G + 50);
  const b2 = Math.min(255, B + 40);

  const g = ctx.createLinearGradient(-L * 0.55, 0, L * 0.58, 0);
  g.addColorStop(0, `rgb(${r0},${g0},${b0})`);
  g.addColorStop(0.58, `rgb(${r1},${g1},${b1})`);
  g.addColorStop(1, `rgb(${r2},${g2},${b2})`);

  ctx.globalAlpha = Math.max(0, Math.min(1, alphaMul));
  ctx.fillStyle = g;
  ctx.fill();
}

/**
 * @typedef {{ dissolveY: number; fadeBand: number }} FluidDrawBounds
 */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {FluidParticle[]} parts
 * @param {FluidDrawBounds} [bounds] 粒子在 dissolveY 以下不绘制；其上方 fadeBand 高度内由 1 渐变到 0
 */
export function drawFluidFirework(ctx, parts, bounds) {
  ctx.save();
  /** lighter 在部分小游戏 Canvas 上与浅色底相加易整体漂成白；source-over 保留粒子本色 */
  ctx.globalCompositeOperation = 'source-over';

  for (let i = 0; i < parts.length; i += 1) {
    const p = parts[i];
    if (p.life <= 0) continue;
    if (bounds && p.y >= bounds.dissolveY) continue;

    let heightFade = 1;
    if (bounds) {
      const y1 = bounds.dissolveY;
      const y0 = y1 - Math.max(8, bounds.fadeBand);
      if (p.y >= y0) heightFade = Math.max(0, (y1 - p.y) / (y1 - y0));
    }
    /** 寿命末段慢慢变淡，与下落带渐隐相乘 */
    const lifeFade = Math.min(1, (p.life / Math.max(p.maxLife * 0.55, 0.08)) ** 1.15);
    const alphaMul = heightFade * lifeFade;
    if (alphaMul < 0.02) continue;

    const sp = Math.hypot(p.vx, p.vy);

    /** 沿速度方向更强拉伸、横向更扁，整体更细长 */
    const stretch = 1 + Math.min(2.25, 1.12 * Math.pow(Math.max(sp, 28) / 132, 1.05));

    const ang = Math.atan2(p.vy + 1e-5, p.vx);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    /** 路径几何曾呈现「粗端朝内」；沿运动轴水平翻转，使粗端朝外、尖端朝爆心 */
    ctx.scale(-1, 1);
    const rx = p.r * stretch;
    const ry = p.r / Math.sqrt(Math.max(stretch, 1.03));
    fillTaperDroplet(ctx, p, rx, ry, alphaMul);
    ctx.restore();
  }

  ctx.restore();
}
