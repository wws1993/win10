/** 《扫扫小圆》统一视觉主题与 Canvas 绘制工具。 */
export const THEME = {
  bg: '#FFF8EA',
  bgTop: '#FFF9EF',
  bgBottom: '#EAF8F1',
  card: 'rgba(255, 255, 255, 0.94)',
  cardStroke: 'rgba(255, 255, 255, 0.95)',
  shadow: 'rgba(112, 84, 54, 0.14)',
  wood: '#F3D8AA',
  woodDark: '#D8B37C',
  mint: '#74D99F',
  mintDark: '#3EAD71',
  blue: '#55AFFF',
  blueDark: '#2E87DA',
  gold: '#FFC94A',
  red: '#F45B5B',
  dirt: '#9A7A56',
  text: '#5A3E2B',
  muted: '#9B8065',
  cleanGlow: 'rgba(255, 255, 255, 0.72)',
};

/** @param {number} value @param {number} min @param {number} max @returns {number} */
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** @returns {number} 当前高精度时间，兼容小游戏运行环境。 */
export function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now();
  return Date.now();
}

/** @param {number} seed @returns {number} 基于固定种子的 0-1 伪随机数。 */
export function detRand01(seed) {
  const t = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return t - Math.floor(t);
}

/** 绘制圆角矩形填充。 */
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

/** 绘制圆角矩形描边。 */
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

/** 绘制米白到薄荷绿的轻量背景。 */
export function drawAppBackground(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, THEME.bgTop);
  bg.addColorStop(1, THEME.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 18; i += 1) {
    const x = detRand01(i * 17 + 1) * w;
    const y = detRand01(i * 17 + 2) * h;
    const radius = 18 + detRand01(i * 17 + 3) * 42;
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${0.05 + detRand01(i * 17 + 4) * 0.08})`;
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 绘制柔和卡片。 */
export function drawSoftCard(ctx, x, y, w, h, r) {
  ctx.save();
  ctx.fillStyle = THEME.shadow;
  fillRoundRect(ctx, x, y + 7, w, h, r);
  ctx.fillStyle = THEME.card;
  fillRoundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = THEME.cardStroke;
  ctx.lineWidth = 2;
  strokeRoundRect(ctx, x, y, w, h, r);
  ctx.restore();
}

/** 绘制蓝色主按钮。 */
export function drawPrimaryButton(ctx, x, y, w, h, label) {
  ctx.save();
  ctx.fillStyle = 'rgba(54, 112, 180, 0.22)';
  fillRoundRect(ctx, x, y + 6, w, h, h / 2);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#72C7FF');
  g.addColorStop(1, THEME.blue);
  ctx.fillStyle = g;
  fillRoundRect(ctx, x, y, w, h, h / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  strokeRoundRect(ctx, x + 2, y + 2, w - 4, h - 4, h / 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${Math.round(h * 0.42)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

/** 绘制胶囊状态条。 */
export function drawProgressBar(ctx, x, y, w, h, rate, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(90, 62, 43, 0.12)';
  fillRoundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = color;
  fillRoundRect(ctx, x, y, Math.max(h, w * clamp(rate, 0, 1)), h, h / 2);
  ctx.restore();
}

/** 绘制统一金币图标，可用于地图格、顶部金币栏和结算奖励。 */
export function drawCoinIcon(ctx, x, y, radius, label = '币') {
  ctx.save();
  const g = ctx.createRadialGradient(
    x - radius * 0.32,
    y - radius * 0.34,
    radius * 0.12,
    x,
    y,
    radius,
  );
  g.addColorStop(0, '#FFF7A8');
  g.addColorStop(0.42, THEME.gold);
  g.addColorStop(1, '#E69A1F');
  ctx.fillStyle = 'rgba(126, 82, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + radius * 0.14, radius * 0.92, radius * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C97912';
  ctx.lineWidth = Math.max(1.5, radius * 0.12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = Math.max(1, radius * 0.08);
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8E5210';
  ctx.font = `bold ${Math.round(radius * 0.82)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + radius * 0.04);
  ctx.restore();
}

/** 绘制可爱的圆盘扫地机器人。 */
export function drawRobot(ctx, x, y, radius, mood = 'happy', rotation = 0, skin = {}) {
  const bodyColor = skin.body || '#F8FAFB';
  const rimColor = skin.rim || '#323942';
  const faceColor = skin.face || '#1E2E3A';
  const lightColor = skin.light || THEME.blue;
  const accentColor = skin.accent || '#91D8FF';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = 'rgba(54, 54, 54, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.82, radius * 0.78, radius * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rimColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(0, -radius * 0.06, radius * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#CDD6DD';
  ctx.lineWidth = Math.max(2, radius * 0.08);
  ctx.stroke();
  ctx.fillStyle = faceColor;
  fillRoundRect(ctx, -radius * 0.5, -radius * 0.28, radius, radius * 0.44, radius * 0.22);
  ctx.fillStyle = lightColor;
  ctx.beginPath();
  ctx.arc(-radius * 0.2, -radius * 0.08, radius * 0.08, 0, Math.PI * 2);
  ctx.arc(radius * 0.2, -radius * 0.08, radius * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = Math.max(2, radius * 0.06);
  ctx.beginPath();
  if (mood === 'sad') ctx.arc(0, radius * 0.18, radius * 0.2, Math.PI * 1.15, Math.PI * 1.85);
  else ctx.arc(0, radius * 0.02, radius * 0.2, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = lightColor;
  ctx.lineWidth = Math.max(2, radius * 0.08);
  ctx.beginPath();
  ctx.arc(0, -radius * 0.74, radius * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
