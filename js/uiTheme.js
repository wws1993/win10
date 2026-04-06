/** 全游戏统一的纸张风配色与几何绘制，避免各屏背景与主色割裂。 */

/** 主题色板：浅灰蓝顶 + 米白底，按钮与描边偏暖，与对战页青绿点缀同源压低饱和度。 */
export const THEME = {
  bgTop: '#EAF4F6',
  bgMid: '#F1EDE5',
  bgBottom: '#FAF6F0',
  text: '#2C241E',
  textMuted: 'rgba(44, 36, 30, 0.55)',
  textBrown: '#4A3428',
  strokeWarm: 'rgba(198, 172, 142, 0.92)',
  strokeCream: 'rgba(230, 205, 175, 0.95)',
  strokeTeal: 'rgba(120, 168, 178, 0.5)',
  cardFace: 'rgba(255, 255, 255, 0.96)',
  cardShadow: 'rgba(72, 108, 118, 0.1)',
  btnPrimaryFill: '#E86F3A',
  btnPrimaryStroke: '#B45628',
  btnSecondaryFill: '#FFF9F2',
  btnSecondaryStroke: '#BE8B5A',
  overlayDim: 'rgba(32, 28, 24, 0.45)',
  panelDim: 'rgba(38, 32, 28, 0.38)',
  accentTeal: '#52A8B8',
  accentTealStroke: '#3D8494',
  accentGold: '#D9A85C',
  resultWinGlow: 'rgba(255, 224, 170, 0.28)',
  resultLoseGlow: 'rgba(210, 195, 188, 0.22)',
};

/**
 * @param {number} seed
 * @returns {number}
 */
export function detRand01(seed) {
  const t = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return t - Math.floor(t);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
export function fillRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.fill();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
export function strokeRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.stroke();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
export function drawUnifiedPaperBg(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, THEME.bgTop);
  g.addColorStop(0.48, THEME.bgMid);
  g.addColorStop(1, THEME.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 20; i += 1) {
    const k = i * 7919;
    const x = detRand01(k + 1) * w;
    const y = detRand01(k + 3) * h;
    const rad = Math.min(w, h) * (0.065 + detRand01(k + 5) * 0.085);
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${0.03 + detRand01(k + 7) * 0.045})`;
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 6; i += 1) {
    const k = i * 5279;
    const x = detRand01(k + 1) * w;
    const y = detRand01(k + 3) * h;
    const rx = Math.min(w, h) * (0.065 + detRand01(k + 5) * 0.038);
    const ry = rx * (0.5 + detRand01(k + 7) * 0.22);
    ctx.beginPath();
    ctx.fillStyle = `rgba(100, 188, 200, ${0.045 + detRand01(k + 9) * 0.035})`;
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 5; i += 1) {
    const k = i * 4133;
    const x = detRand01(k + 1) * w;
    const y = detRand01(k + 3) * h;
    const rad = Math.min(w, h) * (0.09 + detRand01(k + 5) * 0.065);
    ctx.beginPath();
    ctx.fillStyle = `rgba(255, 200, 150, ${0.055 + detRand01(k + 7) * 0.04})`;
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 * @param {number} [shadowDy]
 */
/**
 * @param {number} [lineWidth] 外描边宽度，对战大卡可略加粗
 */
export function drawSoftCard(ctx, x, y, w, h, r, shadowDy = 7, lineWidth = 3) {
  ctx.save();
  ctx.fillStyle = THEME.cardShadow;
  fillRoundRect(ctx, x, y + shadowDy, w, h, r);
  ctx.fillStyle = THEME.cardFace;
  fillRoundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = 'rgba(255,255,255,0.96)';
  ctx.lineWidth = lineWidth;
  strokeRoundRect(ctx, x, y, w, h, r);
  ctx.restore();
}
