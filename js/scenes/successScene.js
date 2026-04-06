import { createGameImage } from '../imageAssets';
import FireworkSystem from '../fireworkSystem';
import { fillRoundRect, strokeRoundRect } from '../uiTheme';

/** 成功页主视觉素材兜底宽高比。 */
const HERO_FALLBACK_RATIO = 1024 / 576;

/** 成功页入场动画总时长。 */
const INTRO_DURATION_MS = 620;

/** 圆周角常量，供星星与烟花装饰复用。 */
const PI2 = Math.PI * 2;

/** 将数值限制在给定区间内。 */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** 线性插值。 */
function lerp(from, to, t) {
  return from + (to - from) * t;
}

/** 正弦摆动：用于装饰元素的轻量循环动画。 */
function oscillate(timeSec, speed, phase, amplitude) {
  return Math.sin(timeSec * speed + phase) * amplitude;
}

/** 取循环小数部分，用于让喷发装饰按周期重复出生。 */
function repeat01(value) {
  return value - Math.floor(value);
}

/** 基于种子的伪随机数，范围固定在 0~1，保证每帧可重复推导装饰轨迹。 */
function seeded01(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

/** 取当前高精度时间，兼容小游戏运行环境。 */
function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/** 缓出三次曲线：前快后慢，适合透明度与位移动画。 */
function easeOutCubic(t) {
  const p = clamp(t, 0, 1);
  return 1 - (1 - p) ** 3;
}

/** 回弹缓出：用于入场时轻微弹性感，避免元素生硬停住。 */
function easeOutBack(t) {
  const p = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

/** 二次缓出：用于喷发轨迹，让元素前段移动快、尾段自然收掉。 */
function easeOutQuad(t) {
  const p = clamp(t, 0, 1);
  return 1 - (1 - p) * (1 - p);
}

/** 计算分段入场动画进度。 */
function getStaggerProgress(elapsed, delay, duration) {
  if (elapsed <= delay) return 0;
  return clamp((elapsed - delay) / duration, 0, 1);
}

/** 按 contain 规则计算图片绘制尺寸，保证不拉伸。 */
function getContainSize(srcW, srcH, maxW, maxH) {
  const ratio = srcW > 0 && srcH > 0 ? srcW / srcH : HERO_FALLBACK_RATIO;
  const boxRatio = maxW / maxH;
  if (ratio > boxRatio) {
    return { w: maxW, h: maxW / ratio };
  }
  return { w: maxH * ratio, h: maxH };
}

/** 在当前画布状态下应用入场动效。 */
function applyIntroMotion(ctx, progress, centerX, centerY, offsetY, startScale) {
  const alpha = easeOutCubic(progress);
  const translateY = lerp(offsetY, 0, easeOutCubic(progress));
  const scale = lerp(startScale, 1, easeOutBack(progress));
  ctx.globalAlpha *= alpha;
  ctx.translate(centerX, centerY + translateY);
  ctx.scale(scale, scale);
  ctx.translate(-centerX, -centerY);
}

/** 绘制成功页的金橙渐变背景，不包含粒子或飘带动态效果。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
function drawSuccessBg(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#F7A736');
  bg.addColorStop(0.38, '#FFD86C');
  bg.addColorStop(0.68, '#FFF4BF');
  bg.addColorStop(1, '#F8B23F');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const halo = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, Math.max(w, h) * 0.46);
  halo.addColorStop(0, 'rgba(255,255,255,0.92)');
  halo.addColorStop(0.28, 'rgba(255,250,211,0.72)');
  halo.addColorStop(0.62, 'rgba(255,244,181,0.18)');
  halo.addColorStop(1, 'rgba(255,244,181,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(w * 0.2, h * 0.86, w * 0.16, h * 0.04, -0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.82, h * 0.84, w * 0.18, h * 0.05, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

/** 绘制带外描边和暖色投影的标题字，贴近设计稿的立体字效果。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {number} fontSize
 */
function drawTitleText(ctx, text, x, y, fontSize) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.paintOrder = 'stroke fill';
  ctx.font = `bold ${fontSize}px sans-serif`;

  ctx.lineWidth = Math.max(8, fontSize * 0.18);
  ctx.strokeStyle = '#F06B10';
  ctx.strokeText(text, x, y + Math.max(5, fontSize * 0.1));

  ctx.lineWidth = Math.max(4, fontSize * 0.08);
  ctx.strokeStyle = '#FFF7D7';
  ctx.strokeText(text, x, y);

  ctx.fillStyle = '#FFE24F';
  ctx.fillText(text, x, y + Math.max(5, fontSize * 0.1));
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** 绘制按钮上方副标题两侧的装饰短线。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} centerX
 * @param {number} y
 * @param {number} lineW
 */
function drawSubtitleLines(ctx, centerX, y, lineW) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;

  const left = ctx.createLinearGradient(centerX - lineW, y, centerX, y);
  left.addColorStop(0, 'rgba(255,255,255,0)');
  left.addColorStop(1, 'rgba(255,246,219,0.95)');
  ctx.strokeStyle = left;
  ctx.beginPath();
  ctx.moveTo(centerX - lineW, y);
  ctx.lineTo(centerX - 10, y);
  ctx.stroke();

  const right = ctx.createLinearGradient(centerX, y, centerX + lineW, y);
  right.addColorStop(0, 'rgba(255,246,219,0.95)');
  right.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = right;
  ctx.beginPath();
  ctx.moveTo(centerX + 10, y);
  ctx.lineTo(centerX + lineW, y);
  ctx.stroke();
  ctx.restore();
}

/** 绘制带高光、描边和厚底阴影的奶油胶囊按钮。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number; y: number; w: number; h: number }} rect
 */
function drawActionButton(ctx, rect) {
  const radius = rect.h / 2;
  ctx.save();

  ctx.fillStyle = 'rgba(183, 102, 11, 0.2)';
  fillRoundRect(ctx, rect.x, rect.y + Math.max(5, rect.h * 0.11), rect.w, rect.h, radius);

  const bg = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  bg.addColorStop(0, '#FFFDF8');
  bg.addColorStop(0.55, '#FFF7DC');
  bg.addColorStop(1, '#FFE587');
  ctx.fillStyle = bg;
  fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  fillRoundRect(
    ctx,
    rect.x + 8,
    rect.y + 6,
    rect.w - 16,
    Math.max(12, rect.h * 0.34),
    Math.max(10, radius - 7),
  );

  ctx.strokeStyle = '#F5E7A7';
  ctx.lineWidth = 2;
  strokeRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);

  ctx.strokeStyle = 'rgba(225, 150, 33, 0.95)';
  ctx.lineWidth = 1.5;
  strokeRoundRect(ctx, rect.x + 2.5, rect.y + 2.5, rect.w - 5, rect.h - 6, Math.max(10, radius - 4));
  ctx.restore();
}

/** 绘制四角星，作为成功页的小星星装饰。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} size
 * @param {string} fill
 * @param {string} stroke
 * @param {{ rotation?: number; scale?: number; alpha?: number }} [motion]
 */
function drawStarSpark(ctx, cx, cy, size, fill, stroke, motion = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(motion.rotation || 0);
  ctx.scale(motion.scale || 1, motion.scale || 1);
  ctx.globalAlpha *= motion.alpha || 1;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.36, -size * 0.36);
  ctx.lineTo(size, 0);
  ctx.lineTo(size * 0.36, size * 0.36);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.36, size * 0.36);
  ctx.lineTo(-size, 0);
  ctx.lineTo(-size * 0.36, -size * 0.36);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(1.4, size * 0.12);
  ctx.stroke();
  ctx.restore();
}

/** 绘制单条彩带，贴近设计稿边缘的弯折纸带感。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} len
 * @param {number} width
 * @param {number} angle
 * @param {string} color
 * @param {{ driftX?: number; driftY?: number; rotate?: number; alpha?: number; flutterScaleY?: number }} [motion]
 */
function drawRibbon(ctx, x, y, len, width, angle, color, motion = {}) {
  ctx.save();
  ctx.translate(x + (motion.driftX || 0), y + (motion.driftY || 0));
  ctx.rotate(angle + (motion.rotate || 0));
  ctx.scale(1, motion.flutterScaleY || 1);
  ctx.globalAlpha *= motion.alpha || 1;
  const grad = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.25, color);
  grad.addColorStop(0.75, color);
  grad.addColorStop(1, 'rgba(120, 58, 0, 0.1)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, -width * 0.1);
  ctx.quadraticCurveTo(-len * 0.18, -width * 0.82, 0, -width * 0.26);
  ctx.quadraticCurveTo(len * 0.22, width * 0.46, len * 0.5, width * 0.04);
  ctx.lineTo(len * 0.5, width * 0.48);
  ctx.quadraticCurveTo(len * 0.16, width, 0, width * 0.38);
  ctx.quadraticCurveTo(-len * 0.22, -width * 0.3, -len * 0.5, width * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 计算二次贝塞尔在 t 处的点，用于把曲线采样成多段。 */
function quadraticPoint(p0, p1, p2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

/** 计算二次贝塞尔在 t 处的切线，用于推导带状线束的法线。 */
function quadraticTangent(p0, p1, p2, t) {
  return {
    x: 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
    y: 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
  };
}

/** 归一化向量，避免法线长度受曲线速度影响。 */
function normalize(x, y) {
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

/** 绘制一条“根细尾粗”的曲线烟花线束。
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number; y: number }} p0
 * @param {{ x: number; y: number }} p1
 * @param {{ x: number; y: number }} p2
 * @param {number} startWidth
 * @param {number} endWidth
 * @param {string} color
 * @param {number} alpha
 */
function drawFlaredFireworkCurve(ctx, p0, p1, p2, startWidth, endWidth, color, alpha) {
  // 使用固定段数采样曲线，段数够高即可兼顾平滑度与性能。
  const segments = 12;
  // 左边界点集用于拼接带状曲线的一侧。
  const left = [];
  // 右边界点集用于回收路径，组成完整闭合面。
  const right = [];
  for (let i = 0; i <= segments; i += 1) {
    // 当前采样参数，均匀分段足以表达烟花线束。
    const t = i / segments;
    // 采样得到曲线上的点，作为带状中线。
    const pt = quadraticPoint(p0, p1, p2, t);
    // 采样得到切线，后续转成法线来扩出宽度。
    const tangent = quadraticTangent(p0, p1, p2, t);
    // 用切线旋转 90 度得到法线方向。
    const normal = normalize(-tangent.y, tangent.x);
    // 线束宽度从中心向外线性变粗，符合“根细尾粗”要求。
    const halfWidth = lerp(startWidth, endWidth, t) * 0.5;
    // 左侧边界点沿法线正向偏移，形成带状曲线左边缘。
    left.push({ x: pt.x + normal.x * halfWidth, y: pt.y + normal.y * halfWidth });
    // 右侧边界点沿法线反向偏移，形成带状曲线右边缘。
    right.push({ x: pt.x - normal.x * halfWidth, y: pt.y - normal.y * halfWidth });
  }
  ctx.save();
  // 主体颜色从根部偏淡过渡到尾端更饱满，强调“炸开后外端更厚更亮”。
  const grad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
  grad.addColorStop(0, `rgba(255,255,255,${alpha * 0.2})`);
  grad.addColorStop(0.18, `rgba(255,245,214,${alpha * 0.36})`);
  grad.addColorStop(0.62, color.replace('ALPHA', String(alpha * 0.92)));
  grad.addColorStop(1, color.replace('ALPHA', String(alpha * 0.78)));
  ctx.fillStyle = grad;
  ctx.beginPath();
  // 从左侧起点开始描边，准备围出整条线束的外轮廓。
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i += 1) {
    // 顺着左边界向外走，得到曲线一侧的包络。
    ctx.lineTo(left[i].x, left[i].y);
  }
  for (let i = right.length - 1; i >= 0; i -= 1) {
    // 再沿右边界反向回收，让路径闭合成带状面。
    ctx.lineTo(right[i].x, right[i].y);
  }
  // 闭合路径，形成真正可填充的“细到粗”曲线线束。
  ctx.closePath();
  ctx.fill();
  // 在中轴上叠一条亮芯，让尾端更亮但不把根部画得过重。
  ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.54})`;
  ctx.lineWidth = Math.max(0.8, startWidth * 0.5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  // 亮芯沿原始二次曲线绘制，不再单独采样外轮廓。
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  ctx.stroke();
  ctx.restore();
}

/** 绘制三层曲线烟花：内层紧密、中层饱满、外层拉开。 */
function drawLayeredCurvedFirework(ctx, cx, cy, radius, progress, seed) {
  // 每次烟花播放时都重新生成一个随机底色相，让每朵烟花颜色都不同。
  const baseHue = seeded01(seed + 1.2) * 360;
  // 通过轻微旋转偏移，让同屏多个烟花不共享同一朝向。
  const baseRotate = seeded01(seed + 2.4) * PI2;
  // 每朵烟花额外生成一组层间色相偏移，让三层既统一又不单调。
  const hueSpreadA = 28 + seeded01(seed + 2.9) * 42;
  // 第二组偏移用负向，避免三层总是单边偏色。
  const hueSpreadB = 18 + seeded01(seed + 3.4) * 36;
  // 三层半径从内到外递增，同时把颜色和发光层次明确拉开。
  const layers = [
    { scale: 0.34, alpha: 0.8, startWidth: 0.012, endWidth: 0.078, count: 5, hueShift: hueSpreadA, sat: 96, light: 88, glowAlpha: 0.28, glowRadius: 0.34 },
    { scale: 0.66, alpha: 0.58, startWidth: 0.01, endWidth: 0.062, count: 7, hueShift: 0, sat: 94, light: 72, glowAlpha: 0.18, glowRadius: 0.6 },
    { scale: 1.02, alpha: 0.42, startWidth: 0.008, endWidth: 0.048, count: 9, hueShift: -hueSpreadB, sat: 92, light: 58, glowAlpha: 0.11, glowRadius: 0.94 },
  ];
  // 爆炸前段更快扩散，后段主要靠透明度收尾。
  const bloom = easeOutCubic(progress);
  for (let layerIndex = 0; layerIndex < layers.length; layerIndex += 1) {
    // 先铺每层各自的柔光圈，让层间发光范围明显分开。
    const layer = layers[layerIndex];
    // 光圈半径跟随爆炸展开，但保留层级差异。
    const haloR = radius * (layer.glowRadius * (0.28 + bloom * 0.72));
    // 每层用各自的随机色相与透明度，避免三层发光混成一团。
    const haloHue = (baseHue + layer.hueShift + 360) % 360;
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
    halo.addColorStop(0, `hsla(${haloHue} ${layer.sat}% ${Math.min(92, layer.light + 8)}% / ${layer.glowAlpha * (1 - progress)})`);
    halo.addColorStop(0.42, `hsla(${haloHue} ${layer.sat}% ${layer.light}% / ${layer.glowAlpha * (0.68 - progress * 0.28)})`);
    halo.addColorStop(1, `hsla(${haloHue} ${layer.sat}% ${layer.light}% / 0)`);
    ctx.save();
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, PI2);
    ctx.fill();
    ctx.restore();
  }
  for (let layerIndex = 0; layerIndex < layers.length; layerIndex += 1) {
    // 取当前层配置，控制半径、透明度和线数。
    const layer = layers[layerIndex];
    // 当前层真实半径按播放进度展开，得到从中心炸开的感觉。
    const currentRadius = radius * layer.scale * bloom;
    for (let i = 0; i < layer.count; i += 1) {
      // 每条线都用层索引和序号生成稳定但不同的随机种子。
      const lineSeed = seed * 31.7 + layerIndex * 101 + i * 17.3;
      // 以均匀圆周为基础，再叠小抖动，让烟花既完整又不死板。
      const angle = baseRotate + (i / layer.count) * PI2 + (seeded01(lineSeed + 3.2) - 0.5) * 0.22;
      // 控制点距离取在中前段，保证曲线从中心 outward 弯着炸开。
      const ctrlRadius = currentRadius * (0.34 + seeded01(lineSeed + 4.5) * 0.2);
      // 终点距离略离散，模拟每条火线长短不一。
      const tipRadius = currentRadius * (0.82 + seeded01(lineSeed + 5.7) * 0.28);
      // 曲率强度决定弯曲幅度，避免全部像同模板复制。
      const curveAmp = currentRadius * (0.12 + seeded01(lineSeed + 6.8) * 0.18);
      // 曲率方向随机左右切换，让同一朵烟花更蓬松。
      const curveSide = seeded01(lineSeed + 7.4) > 0.5 ? 1 : -1;
      // 起点固定在爆点中心，满足“从中心炸开”。
      const p0 = { x: cx, y: cy };
      // 控制点先沿主方向推出，再沿法线拨开，形成弯曲初始走势。
      const p1 = {
        x: cx + Math.cos(angle) * ctrlRadius - Math.sin(angle) * curveAmp * curveSide,
        y: cy + Math.sin(angle) * ctrlRadius + Math.cos(angle) * curveAmp * curveSide,
      };
      // 终点继续沿主方向扩散，同时保留少量法线偏移，使尾段不呆板。
      const p2 = {
        x: cx + Math.cos(angle) * tipRadius - Math.sin(angle) * curveAmp * curveSide * 0.44,
        y: cy + Math.sin(angle) * tipRadius + Math.cos(angle) * curveAmp * curveSide * 0.44,
      };
      // 根部宽度控制得更细，让爆点更精致不臃肿。
      const startWidth = Math.max(1.1, radius * layer.startWidth * (0.82 + (1 - progress) * 0.16));
      // 尾端宽度明显放大，形成你要的“根细尾粗”。
      const endWidth = Math.max(startWidth + 1.4, radius * layer.endWidth * (0.92 + seeded01(lineSeed + 8.9) * 0.16));
      // 同一层在基础色相附近轻微漂移，让每条火线也带少量颜色随机性。
      const hue = (baseHue + layer.hueShift + (seeded01(lineSeed + 9.7) - 0.5) * 18 + 360) % 360;
      // 颜色字符串预留透明度占位，供带状线束渐变复用。
      const color = `hsla(${hue} ${layer.sat}% ${layer.light}% / ALPHA)`;
      // 生命周期后半段透明度收得更快，让动画更短更利落。
      const alpha = layer.alpha * (1 - progress * 1.08) * (0.9 + seeded01(lineSeed + 10.8) * 0.12);
      drawFlaredFireworkCurve(ctx, p0, p1, p2, startWidth, endWidth, color, alpha);
    }
  }
  ctx.save();
  // 爆点中心补一个更克制的热核光晕，避免中心过亮盖住细根部。
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * (0.18 + bloom * 0.16));
  glow.addColorStop(0, 'rgba(255,255,255,0.76)');
  glow.addColorStop(0.34, 'rgba(255,240,180,0.34)');
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * (0.18 + bloom * 0.16), 0, PI2);
  ctx.fill();
  ctx.restore();
}

/** 绘制成功页装饰：烟花交给独立粒子系统，彩带/星星继续负责整屏庆祝氛围。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} timeSec
 * @param {number} originX
 * @param {number} originY
 * @param {FireworkSystem} fireworkSystem
 * @param {number} dt
 */
function drawSuccessDecorations(ctx, w, h, timeSec, originX, originY, fireworkSystem, dt) {
  ctx.save();
  const shortSide = Math.min(w, h);
  // 烟花改由独立图片粒子系统更新与绘制，方便在任意通关回调中复用。
  if (fireworkSystem) fireworkSystem.updateAndDraw(ctx, dt);

  const ribbonColors = ['#F06AC7', '#2EA8FF', '#FFD450', '#FF5F4E', '#56C64A', '#C35AE4', '#FF7D42'];
  for (let i = 0; i < 24; i += 1) {
    // 用“连续时间 + 个体偏移”形成不断循环的出生时刻。
    const lifeSeed = i * 13.7;
    // 周期速度控制彩带多久重生一次，略微离散化后节奏更自然。
    const speed = 0.21 + seeded01(lifeSeed + 1.3) * 0.12;
    // 循环值的整数部分代表第几轮出生，可作为本轮随机参数种子。
    const cycleValue = timeSec * speed + seeded01(lifeSeed + 2.1);
    // 当前彩带在本轮生命周期里的进度，0 为刚喷出，1 为即将消失。
    const raw = repeat01(cycleValue);
    // 取当前出生轮次，用于保证每一轮角度都不同。
    const cycle = Math.floor(cycleValue);
    // 每轮都重新随机一个发射角，实现“随机向四周喷射”。
    const angle = seeded01(lifeSeed + cycle * 17.23) * PI2;
    // 使用缓出曲线让彩带前段飞得更快，符合喷射惯性。
    const travel = easeOutQuad(raw);
    // 彩带起点半径明显加大，让它们不是只围着主视觉附近，而是更早铺向中景和四周。
    const startDist = shortSide * (0.14 + seeded01(lifeSeed + cycle * 3.1) * 0.3);
    // 末端距离继续放大，让飞行终点可以覆盖到全屏边缘之外，形成“整屏都在飘”的范围。
    const endDist = shortSide * (0.9 + seeded01(lifeSeed + cycle * 5.7) * 0.72);
    // 沿发射方向向外推进，得到当前主位移。
    const radial = lerp(startDist, endDist, travel);
    // 横摆幅度加大，让彩带在飞行中能扫过更宽的屏幕区域。
    const sway = oscillate(timeSec, 4 + seeded01(lifeSeed + 7.5) * 2.8, lifeSeed, shortSide * 0.038) * (0.52 + (1 - raw) * 0.74);
    // 纵向起伏也同步抬高，让彩带上下翻飞更明显，不会只像平移。
    const flutterLift = oscillate(timeSec, 4.8 + seeded01(lifeSeed + 8.4) * 2.6, lifeSeed * 0.8, shortSide * 0.02) * (1 - raw * 0.28);
    // 用法线偏移叠加横摆，让轨迹保持围绕发射方向飞舞。
    const px = originX + Math.cos(angle) * radial - Math.sin(angle) * sway;
    // 竖向保留轻微压缩，再叠加 flutterLift，使轨迹更灵动。
    const py = originY + Math.sin(angle) * radial * 0.92 + Math.cos(angle) * sway + flutterLift;
    // 越靠生命周期末端越淡出，防止彩带在边缘突然消失。
    const alpha = clamp((1 - raw) * 1.18, 0, 0.94);
    // 长度稍微增加，确保拉到屏幕边缘时依旧能看出纸带飘动形态。
    const len = w * (0.096 + seeded01(lifeSeed + cycle * 9.1) * 0.07) * (0.82 + (1 - raw) * 0.46);
    // 宽度也略增一点，让远处和边缘彩带不会显得过细。
    const width = h * (0.014 + seeded01(lifeSeed + cycle * 11.4) * 0.01) * (0.94 + (1 - raw) * 0.3);
    // 旋转叠加基础朝向与飞行中的摆头，让纸带持续飞舞。
    const rotate = raw * (1.1 + seeded01(lifeSeed + 12.2) * 1.2) + oscillate(timeSec, 3.8, lifeSeed * 1.2, 0.28);
    // y 轴缩放在正负之间轻微变化，模拟纸带翻面 flutter。
    const flutterScaleY = 0.72 + Math.abs(oscillate(timeSec, 6 + seeded01(lifeSeed + 13.5) * 3.2, lifeSeed, 0.52));
    drawRibbon(ctx, px, py, len, width, angle, ribbonColors[i % ribbonColors.length], {
      rotate,
      alpha,
      flutterScaleY,
    });
  }

  const starPalettes = [
    ['#FFFDF2', '#FFE4A2'],
    ['#FFD971', '#F1A638'],
    ['#FFF8C8', '#FFD96B'],
  ];
  for (let i = 0; i < 18; i += 1) {
    // 星星也按周期重生，但频率略高于彩带，形成更细碎的喷洒感。
    const lifeSeed = i * 19.3 + 2.7;
    // 稍快的循环速度让星星数量感更充足。
    const speed = 0.34 + seeded01(lifeSeed + 0.9) * 0.18;
    // 计算当前所在轮次和生命周期进度。
    const cycleValue = timeSec * speed + seeded01(lifeSeed + 1.7);
    const raw = repeat01(cycleValue);
    const cycle = Math.floor(cycleValue);
    // 每轮重新随机方向，让星星真正从四面八方散开。
    const angle = seeded01(lifeSeed + cycle * 23.11) * PI2;
    // 用缓出使喷出初段更有速度感。
    const travel = easeOutQuad(raw);
    // 星星起点更靠中心，像是被彩带和礼花一起带出来。
    const startDist = shortSide * (0.04 + seeded01(lifeSeed + cycle * 4.8) * 0.05);
    // 终点更远一点，帮助填满整屏装饰空间。
    const endDist = shortSide * (0.5 + seeded01(lifeSeed + cycle * 6.6) * 0.36);
    // 主位移沿随机角度外扩。
    const radial = lerp(startDist, endDist, travel);
    // 微小横摆让星星不是纯线性飞行。
    const sway = oscillate(timeSec, 3.2 + seeded01(lifeSeed + 3.3) * 2.6, lifeSeed, shortSide * 0.014) * (1 - raw * 0.58);
    // 位置由径向推进加法线摆动叠加得到。
    const px = originX + Math.cos(angle) * radial - Math.sin(angle) * sway;
    const py = originY + Math.sin(angle) * radial * 0.94 + Math.cos(angle) * sway;
    // 呼吸脉冲控制闪烁，保证飞行过程中持续亮暗变化。
    const twinkle = 0.62 + (Math.sin(timeSec * (7.2 + seeded01(lifeSeed + 7.1) * 4.2) + lifeSeed) * 0.5 + 0.5) * 0.62;
    // 生命周期衰减与 twinkle 相乘，得到更真实的闪烁淡出。
    const alpha = clamp((1 - raw) * (0.48 + twinkle * 0.68), 0, 1);
    // 闪烁同时带动轻微缩放，避免只是透明度变化。
    const scale = 0.62 + (1 - raw) * 0.34 + twinkle * 0.2;
    // 尺寸做少量随机，形成前后层次。
    const size = shortSide * (0.01 + seeded01(lifeSeed + cycle * 8.8) * 0.011);
    const palette = starPalettes[i % starPalettes.length];
    drawStarSpark(ctx, px, py, size, palette[0], palette[1], {
      rotation: raw * Math.PI * (1.2 + seeded01(lifeSeed + 9.9)) + oscillate(timeSec, 2.8, lifeSeed, 0.3),
      scale,
      alpha,
    });
  }

  ctx.restore();
}

/** 成功页 HUD：包含静态背景、主视觉、文案、按钮、烟花/星星/彩带装饰与入场动画。 */
export default class SuccessScene {
  /**
   * @param {object} opts
   * @param {number} opts.width
   * @param {number} opts.height
   * @param {number} opts.safeTop
   * @param {number} opts.safeBottom
 * @param {string} [opts.fireworkParticleImageSrc]
   * @param {object} [opts.handlers]
   * @param {() => void} [opts.handlers.onShare]
   * @param {() => void} [opts.handlers.onAgain]
   * @param {() => void} [opts.handlers.onHome]
   */
  constructor(opts) {
    this.width = opts.width;
    this.height = opts.height;
    this.safeTop = opts.safeTop;
    this.safeBottom = opts.safeBottom;
    this.handlers = opts.handlers || {};
    /** 成功页主视觉：小狐狸 + 奖杯少年。 */
    this._imgHero = createGameImage('images/success.png');
    /** 入场动画起始时间戳。 */
    this._introStartAt = 0;
    /** 上一帧时间戳，供烟花粒子系统做物理步进。 */
    this._lastFrameAt = 0;
    /** 成功页烟花粒子系统：支持图片贴图、重力、减速和自动回收。 */
    this._fireworkSystem = new FireworkSystem({
      width: this.width,
      height: this.height,
      particleImageSrc: opts.fireworkParticleImageSrc || '',
      maxParticles: 320,
      gravity: 176,
      drag: 0.983,
    });
    /** 是否已触发本次成功页的中心庆祝烟花。 */
    this._celebrationTriggered = false;
    /** @type {{ share: { x: number; y: number; w: number; h: number }; again: { x: number; y: number; w: number; h: number }; home: { x: number; y: number; w: number; h: number }; artBox: { x: number; y: number; w: number; h: number }; artDraw: { x: number; y: number; w: number; h: number }; footerY: number; footerFont: number; titleY: number; subY: number } | null} */
    this._hit = null;
    this.show();
  }

  /** 重置入场动画，供每次进入成功页时重新播放。 */
  show() {
    this._introStartAt = 0;
    this._lastFrameAt = 0;
    this._celebrationTriggered = false;
    this._fireworkSystem.reset();
  }

  /** 根据安全区计算成功页内容布局。 */
  _layout() {
    const w = this.width;
    const safeH = this.safeBottom - this.safeTop;
    const topPad = clamp(safeH * 0.024, 18, 34) + 20;
    const bottomPad = clamp(safeH * 0.018, 12, 24) + 12;
    const titleFont = clamp(Math.min(w * 0.15, safeH * 0.1), 40, 78);
    const subFont = clamp(Math.min(w * 0.058, safeH * 0.032), 16, 26);
    const buttonW = clamp(w * 0.38, 172, 220);
    const buttonH = clamp(safeH * 0.06, 46, 58);
    const buttonGap = clamp(safeH * 0.016, 12, 18);
    const footerFont = clamp(clamp(Math.min(w * 0.055, safeH * 0.03), 16, 26) - 4, 12, 22);
    const titleY = this.safeTop + topPad;
    const subY = titleY + titleFont * 1.05 + clamp(safeH * 0.02, 16, 28);
    const artTop = subY + subFont + clamp(safeH * 0.02, 18, 30);
    const buttonsBlockH = buttonH * 3 + buttonGap * 2;
    const artBottomGap = clamp(safeH * 0.018, 14, 24);
    const footerGap = clamp(clamp(safeH * 0.024, 18, 28) - 14, 6, 16);
    const buttonsFooterGap = clamp(safeH * 0.024, 14, 22);
    const footerY = this.safeBottom - bottomPad - footerFont;
    const buttonsTop = footerY - buttonsFooterGap - buttonsBlockH;
    const artMaxH = buttonsTop - artBottomGap - artTop;
    const artBoxH = clamp(artMaxH, 120, Math.min(safeH * 0.3, 286));
    const artBoxW = Math.min(w * 0.84, 332);
    const artBoxX = (w - artBoxW) / 2;
    const heroSrcW = this._imgHero && this._imgHero.width > 0 ? this._imgHero.width : HERO_FALLBACK_RATIO * 100;
    const heroSrcH = this._imgHero && this._imgHero.height > 0 ? this._imgHero.height : 100;
    const contain = getContainSize(heroSrcW, heroSrcH, artBoxW, artBoxH);
    const artOffsetDown = Math.min(artBoxH * 0.1, Math.max(0, (artBoxH - contain.h) / 2));
    const artDrawX = artBoxX + (artBoxW - contain.w) / 2;
    const artDrawY = artTop + (artBoxH - contain.h) / 2 + artOffsetDown;
    const centerX = (w - buttonW) / 2;

    this._hit = {
      share: { x: centerX, y: buttonsTop, w: buttonW, h: buttonH },
      again: { x: centerX, y: buttonsTop + buttonH + buttonGap, w: buttonW, h: buttonH },
      home: { x: centerX, y: buttonsTop + (buttonH + buttonGap) * 2, w: buttonW, h: buttonH },
      artBox: { x: artBoxX, y: artTop, w: artBoxW, h: artBoxH },
      artDraw: { x: artDrawX, y: artDrawY, w: contain.w, h: contain.h },
      footerY,
      footerFont,
      titleY,
      subY,
    };
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    this._layout();
    const hit = this._hit;
    if (!hit) return;

    const w = this.width;
    const h = this.height;
    const now = nowMs();
    if (!this._introStartAt) this._introStartAt = now;
    if (!this._lastFrameAt) this._lastFrameAt = now;
    const dt = Math.min(0.033, Math.max(0.001, (now - this._lastFrameAt) / 1000));
    this._lastFrameAt = now;
    const elapsed = now - this._introStartAt;
    const introUnit = INTRO_DURATION_MS / 620;
    const titleP = getStaggerProgress(elapsed, 0, 260 * introUnit);
    const subP = getStaggerProgress(elapsed, 70 * introUnit, 240 * introUnit);
    const artP = getStaggerProgress(elapsed, 150 * introUnit, 300 * introUnit);
    const buttonsP = getStaggerProgress(elapsed, 250 * introUnit, 300 * introUnit);
    const footerP = getStaggerProgress(elapsed, 340 * introUnit, 220 * introUnit);
    const decoP = getStaggerProgress(elapsed, 20 * introUnit, 260 * introUnit);
    this._fireworkSystem.setViewport(w, h);
    if (!this._celebrationTriggered) {
      // 首次进入成功页时，在主视觉上方炸开一组主烟花，强化“通关庆祝”的仪式感。
      this._fireworkSystem.triggerCelebration(hit.artBox.x + hit.artBox.w / 2, hit.artBox.y + hit.artBox.h * 0.34);
      // 同时开启上半屏随机烟花，让庆祝效果持续一小段时间。
      this._fireworkSystem.startAutoBursts({
        region: { xMin: 0.06, xMax: 0.94, yMin: 0.08, yMax: 0.52 },
        intervalMin: 0.22,
        intervalMax: 0.44,
        burstScaleMin: 0.78,
        burstScaleMax: 1.08,
      });
      this._celebrationTriggered = true;
    }
    drawSuccessBg(ctx, w, h);

    ctx.save();
    ctx.globalAlpha = easeOutCubic(decoP);
    drawSuccessDecorations(
      ctx,
      w,
      h,
      elapsed / 1000,
      hit.artBox.x + hit.artBox.w / 2,
      hit.artBox.y + hit.artBox.h * 0.44,
      this._fireworkSystem,
      dt,
    );
    ctx.restore();

    ctx.save();
    applyIntroMotion(ctx, titleP, w / 2, hit.titleY + 40, -26, 0.9);
    drawTitleText(ctx, '恭喜通关!', w / 2, hit.titleY, clamp(Math.min(w * 0.15, h * 0.08), 40, 78));
    ctx.restore();

    ctx.save();
    applyIntroMotion(ctx, subP, w / 2, hit.subY + 16, -18, 0.96);
    drawSubtitleLines(ctx, w / 2, hit.subY + 14, Math.min(w * 0.18, 78));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.font = `bold ${clamp(Math.min(w * 0.058, h * 0.03), 16, 26)}px sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,247,228,0.95)';
    ctx.strokeText('挑战成功，继续加油！', w / 2, hit.subY);
    ctx.fillStyle = '#6B2E0D';
    ctx.fillText('挑战成功，继续加油！', w / 2, hit.subY);
    ctx.restore();

    ctx.save();
    applyIntroMotion(
      ctx,
      artP,
      hit.artBox.x + hit.artBox.w / 2,
      hit.artBox.y + hit.artBox.h / 2,
      -22,
      0.92,
    );
    const glow = ctx.createRadialGradient(
      w / 2,
      hit.artBox.y + hit.artBox.h * 0.6,
      12,
      w / 2,
      hit.artBox.y + hit.artBox.h * 0.6,
      hit.artBox.w * 0.42,
    );
    glow.addColorStop(0, 'rgba(255,255,255,0.55)');
    glow.addColorStop(0.5, 'rgba(255,244,200,0.35)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(w / 2, hit.artBox.y + hit.artBox.h * 0.62, hit.artBox.w * 0.4, hit.artBox.h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(230, 177, 67, 0.24)';
    ctx.beginPath();
    ctx.ellipse(w * 0.32, hit.artBox.y + hit.artBox.h * 0.94, w * 0.12, h * 0.015, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.69, hit.artBox.y + hit.artBox.h * 0.94, w * 0.14, h * 0.017, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this._imgHero && this._imgHero.width > 0 && this._imgHero.height > 0) {
      ctx.drawImage(this._imgHero, hit.artDraw.x, hit.artDraw.y, hit.artDraw.w, hit.artDraw.h);
    }
    ctx.restore();

    const actions = [
      { key: 'share', label: '分享战绩' },
      { key: 'again', label: '再来一局' },
      { key: 'home', label: '返回主页' },
    ];
    ctx.save();
    applyIntroMotion(
      ctx,
      buttonsP,
      hit.share.x + hit.share.w / 2,
      (hit.share.y + hit.home.y + hit.home.h) / 2,
      30,
      0.96,
    );
    actions.forEach(({ key, label }) => {
      const rect = hit[key];
      drawActionButton(ctx, rect);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${clamp(Math.min(w * 0.07, rect.h * 0.52), 18, 24)}px sans-serif`;
      ctx.fillStyle = '#7A250B';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
      ctx.restore();
    });
    ctx.restore();

    ctx.save();
    applyIntroMotion(ctx, footerP, w / 2, hit.footerY + 12, 16, 0.98);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.font = `bold ${hit.footerFont}px sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,247,228,0.94)';
    ctx.strokeText('胜利属于勇敢的你~', w / 2, hit.footerY);
    ctx.fillStyle = '#8D4317';
    ctx.fillText('胜利属于勇敢的你~', w / 2, hit.footerY);
    ctx.restore();
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'share' | 'again' | 'home' | null}
   */
  handleTouch(x, y) {
    this._layout();
    const hit = this._hit;
    if (!hit) return null;

    const inside = (rect) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
    if (inside(hit.share)) {
      if (this.handlers.onShare) this.handlers.onShare();
      return 'share';
    }
    if (inside(hit.again)) {
      if (this.handlers.onAgain) this.handlers.onAgain();
      return 'again';
    }
    if (inside(hit.home)) {
      if (this.handlers.onHome) this.handlers.onHome();
      return 'home';
    }
    return null;
  }
}
