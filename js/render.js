import { TILE } from './systems/gridSimulation';

/** 将圆角矩形路径写入当前路径：微信小游戏部分版本的 roundRect(radius 标量) 会抛 “cannot be converted to a sequence”，故一律走贝塞尔折线路径。 */
export function pathRoundRect(ctx, x, y, w, h, rad) {
  const rr = Number(rad);
  const r = Math.max(0, Math.min(Number.isFinite(rr) ? rr : 0, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** 马卡龙色系：低饱和、偏粉彩，用于房间/机器人/HUD。 */
export const COLORS = {
  bgTop: '#FFF5F8',
  bgBottom: '#E8F4FC',
  /** 对局页专用：略暖的地板高光 */
  floorHi: '#FFFCF8',
  floorLo: '#F7EFE8',
  wall: '#BFA8E8',
  wallHi: '#DDD2F0',
  wallStroke: '#9575CD',
  floor: '#FFFBF5',
  gridLine: 'rgba(224, 208, 245, 0.55)',
  dust: '#D4C4E8',
  dustAccent: '#FFCDD2',
  dustSoft: '#EDE7F6',
  robot: '#A5D6A7',
  robotHead: '#B2EBF2',
  robotStroke: '#81C784',
  robotEye: '#5D4037',
  hudBg: 'rgba(255,252,250,0.97)',
  hudBgHi: 'rgba(255,255,255,0.55)',
  hudStroke: 'rgba(244, 143, 177, 0.55)',
  chipSteps: '#FFF8E1',
  chipStepsStroke: '#FFD54F',
  chipDust: '#F3E5F5',
  chipDustStroke: '#BA68C8',
  textMain: '#5D4037',
  textSub: '#8D6E63',
  btnFill: '#B2DFDB',
  btnFillHi: '#E0F7F4',
  btnStroke: '#4DB6AC',
  shadow: 'rgba(62, 39, 35, 0.14)',
};

/** 圆角矩形下移柔影，提升卡片 / 控件层次 */
function fillRoundRectSoftShadow(ctx, x, y, w, h, rad, dy, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  pathRoundRect(ctx, x, y + dy, w, h, rad);
  ctx.fillStyle = COLORS.shadow;
  ctx.fill();
  ctx.restore();
}

/**
 * @param {number} gx @param {number} gy @param {number} salt
 * @returns {number} 0～1 确定性小数
 */
function stainDet01(gx, gy, salt) {
  const n = ((gx * 92837111) ^ (gy * 689287499) ^ (salt * 0x9e3779b9)) >>> 0;
  return (n & 0xffff) / 65536;
}

/** @returns {0|1|2|3} 油污 / 泥渍 / 水渍 / 碎屑 */
function stainKind(gx, gy) {
  return (((gx * 127 + gy * 311) ^ (gx * gy * 17)) & 0xffff) % 4;
}

/**
 * 地面待清扫污渍：按格固定种类，含油污片、泥斑、饮料水渍、碎屑。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx 格中心 x
 * @param {number} cy 格中心 y
 * @param {number} cellSize 格边长参考
 * @param {number} gx 格列（用于伪随机外观）
 * @param {number} gy 格行
 */
function drawFloorStain(ctx, cx, cy, cellSize, gx, gy) {
  /** 略放大铺色面积，同色提高 alpha / 饱和度，铺在浅色地板上更易辨认 */
  const k = cellSize * 0.52;
  const kind = stainKind(gx, gy);
  const rot = (stainDet01(gx, gy, 1) - 0.5) * 0.55;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  if (kind === 0) {
    /** 油污：深灰棕叠层 + 略减高光，轮廓线更清晰 */
    ctx.beginPath();
    ctx.ellipse(0, k * 0.04, k * 0.34, k * 0.16, 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(43, 55, 62, 0.78)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-k * 0.12, k * 0.08, k * 0.2, k * 0.1, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 38, 44, 0.72)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(k * 0.1, -k * 0.06, k * 0.14, k * 0.06, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(55, 71, 79, 0.62)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(k * 0.14, -k * 0.12, k * 0.1, k * 0.03, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-k * 0.28, -k * 0.06);
    ctx.quadraticCurveTo(-k * 0.1, k * 0.12, k * 0.18, k * 0.02);
    ctx.strokeStyle = 'rgba(236,239,241,0.32)';
    ctx.lineWidth = Math.max(1, cellSize * 0.042);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, k * 0.04, k * 0.34, k * 0.16, 0.35, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(25,35,42,0.35)';
    ctx.lineWidth = Math.max(0.65, cellSize * 0.022);
    ctx.stroke();
  } else if (kind === 1) {
    /** 泥渍：加深深褐芯 + 泥点不透明提高 */
    const blobs = [
      [0, 0.05, 0.26, 0.18],
      [-0.16, -0.05, 0.14, 0.11],
      [0.12, -0.1, 0.12, 0.09],
      [0.08, 0.14, 0.09, 0.08],
    ];
    blobs.forEach(([ox, oy, rx, ry], i) => {
      const jitter = stainDet01(gx + i, gy, 4) * k * 0.04 - k * 0.02;
      ctx.beginPath();
      ctx.ellipse(ox * k + jitter, oy * k, rx * k, ry * k, stainDet01(gx, gy, 5 + i) * 0.4, 0, Math.PI * 2);
      const br = 78 + i * 9;
      const gr = 50 + i * 6;
      const bb = 36 + i * 5;
      ctx.fillStyle = `rgba(${br}, ${gr}, ${bb}, ${0.82 - i * 0.05})`;
      ctx.fill();
    });
    for (let i = 0; i < 14; i += 1) {
      const px = (stainDet01(gx + i, gy, 10) - 0.5) * k * 0.75;
      const py = (stainDet01(gx, gy + i, 11) - 0.5) * k * 0.75;
      const pr = (0.03 + stainDet01(gx + 3, gy + i, 12) * 0.045) * k;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(48, 32, 27, 0.72)' : 'rgba(78, 52, 40, 0.62)';
      ctx.fill();
    }
  } else if (kind === 2) {
    /** 水渍：加粗色环 + 中心晕染色加深 */
    ctx.beginPath();
    ctx.ellipse(0, 0, k * 0.3, k * 0.22, stainDet01(gx, gy, 2) * 0.3 - 0.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(109, 76, 65, 0.22)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, k * 0.28, k * 0.2, stainDet01(gx, gy, 2) * 0.3 - 0.15, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(78, 52, 40, 0.68)';
    ctx.lineWidth = Math.max(1.6, cellSize * 0.065);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, k * 0.2, k * 0.14, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(109, 76, 65, 0.58)';
    ctx.lineWidth = Math.max(1.3, cellSize * 0.052);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, k * 0.12, k * 0.085, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(161, 136, 127, 0.48)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(k * 0.05, -k * 0.04, k * 0.055, k * 0.038, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(93, 64, 55, 0.38)';
    ctx.fill();
  } else {
    /** 食物碎屑：碎块与碎点颜色加深 */
    const n = 5 + ((gx + gy) % 4);
    for (let i = 0; i < n; i += 1) {
      const px = (stainDet01(gx + i * 3, gy, 20) - 0.5) * k * 0.9;
      const py = (stainDet01(gx, gy + i * 2, 21) - 0.5) * k * 0.9;
      const sz = (0.08 + stainDet01(gx + 1, gy + 1, 22) * 0.08) * k;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(stainDet01(gx, gy, 23 + i) * Math.PI);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(168, 110, 62, 0.88)' : 'rgba(139, 110, 95, 0.82)';
      ctx.beginPath();
      ctx.moveTo(-sz * 0.6, -sz * 0.3);
      ctx.lineTo(sz * 0.5, -sz * 0.2);
      ctx.lineTo(sz * 0.3, sz * 0.45);
      ctx.lineTo(-sz * 0.45, sz * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 8; i += 1) {
      const px = (stainDet01(gx + i, gy, 30) - 0.5) * k * 0.55;
      const py = (stainDet01(gx, gy + i, 31) - 0.5) * k * 0.55;
      ctx.beginPath();
      ctx.arc(px, py, (0.028 + stainDet01(gx, gy, 32 + i) * 0.034) * k, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(93, 64, 55, 0.68)';
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * HUD 灰尘格小图：叠画三种污渍缩略，概览「待清扫」。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} size 参考边长
 */
function drawStainHudIcon(ctx, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);
  const q = size * 0.34;
  drawFloorStain(ctx, -q * 0.9, 0, size * 0.55, 2, 1);
  drawFloorStain(ctx, q * 0.85, -q * 0.35, size * 0.5, 5, 4);
  drawFloorStain(ctx, q * 0.2, q * 0.85, size * 0.45, 8, 2);
  ctx.restore();
}

/**
 * Q 版圆盘扫地机俯视角：伪 3D 顶面渐变、加厚侧沿、中心激光塔、前脸保险杠纹与侧刷点缀。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} size 外接高度参考
 */
function drawCuteRobotShape(ctx, cx, cy, size) {
  const k = size / 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);

  const rx = 18.5;
  const ry = 17;

  ctx.beginPath();
  ctx.ellipse(0, 2.2, rx + 1.2, ry + 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#558B2F';
  ctx.globalAlpha = 0.52;
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.ellipse(0, -0.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();
  const bg = ctx.createRadialGradient(-8, -9, 1, 2, 3, 26);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.18, '#E8F5E9');
  bg.addColorStop(0.45, COLORS.robot);
  bg.addColorStop(0.82, '#81C784');
  bg.addColorStop(1, '#66BB6A');
  ctx.fillStyle = bg;
  ctx.fillRect(-26, -26, 52, 52);
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(0, -0.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = COLORS.robotStroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, 6, rx * 0.88, ry * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(46, 125, 50, 0.14)';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(-9, -10, 7.5, 5, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.36)';
  ctx.fill();

  const ty = -3.5;
  ctx.beginPath();
  ctx.arc(0, ty, 7.5, 0, Math.PI * 2);
  const tg = ctx.createLinearGradient(0, ty - 8, 0, ty + 8);
  tg.addColorStop(0, '#FFFFFF');
  tg.addColorStop(0.45, COLORS.robotHead);
  tg.addColorStop(1, '#4DB6AC');
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = '#26A69A';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-2.5, ty - 3, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, ty, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF9C4';
  ctx.fill();
  ctx.strokeStyle = '#C0CA33';
  ctx.lineWidth = 0.75;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -0.5, rx - 1.8, 0.28 * Math.PI, 0.72 * Math.PI);
  ctx.strokeStyle = 'rgba(56, 142, 60, 0.38)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.fillStyle = '#37474F';
  ctx.beginPath();
  ctx.arc(-6.5, 8.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(6.5, 8.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-5.8, 7.9, 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(7.3, 7.9, 0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 10, 3.5, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.strokeStyle = 'rgba(55, 71, 79, 0.38)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(16, 2);
  ctx.lineTo(21.5, 4.2);
  ctx.lineTo(19.5, 7.5);
  ctx.closePath();
  ctx.fillStyle = '#FFCA28';
  ctx.fill();
  ctx.strokeStyle = '#F9A825';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  ctx.restore();
}

/**
 * HUD 左侧小房间示意：圆角墙+圆窗+木地板条。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} s
 */
function drawMiniRoomBadge(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = s;
  const h = s * 0.85;
  pathRoundRect(ctx, -w / 2, -h / 2, w, h, s * 0.2);
  const roomGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  roomGrad.addColorStop(0, '#FFF8E7');
  roomGrad.addColorStop(1, '#FFE0B2');
  ctx.fillStyle = roomGrad;
  ctx.fill();
  ctx.strokeStyle = COLORS.chipStepsStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#B3E5FC';
  ctx.beginPath();
  ctx.arc(0, -h * 0.08, s * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#81D4FA';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const yl = h * 0.12 + i * 5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, yl);
    ctx.lineTo(w * 0.28, yl);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 过关页顶区：马卡龙卡片 + 标题与副文案（可双行）。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} topY
 * @param {string} title
 * @param {string} subline
 * @param {string} [subline2]
 */
export function drawSuccessHeaderCard(ctx, w, topY, title, subline, subline2) {
  ctx.save();
  const mx = 16;
  const cardW = w - mx * 2;
  const cardH = subline2 ? 98 : 86;
  const rad = 20;
  pathRoundRect(ctx, mx, topY, cardW, cardH, rad);
  const cardBg = ctx.createLinearGradient(mx, topY, mx + cardW, topY + cardH);
  cardBg.addColorStop(0, 'rgba(255,252,250,0.98)');
  cardBg.addColorStop(1, 'rgba(255,236,246,0.96)');
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = '#F48FB1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#2E7D32';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, topY + cardH * 0.32);

  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#558B2F';
  ctx.fillText(subline, w / 2, topY + cardH * 0.58);
  if (subline2) {
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#6D4C41';
    ctx.fillText(subline2, w / 2, topY + cardH * 0.8);
  }
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
export function fillBackgroundGradient(ctx, w, h) {
  const grd = ctx.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, COLORS.bgTop);
  grd.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);
}

/**
 * 对局页专用：斜向多段渐变 + 柔光斑，比通用底更「成品感」。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
export function fillGameplayBackgroundGradient(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h * 1.05);
  g.addColorStop(0, '#FFF5F7');
  g.addColorStop(0.32, '#FFF9FB');
  g.addColorStop(0.58, '#F3F8FF');
  g.addColorStop(1, '#E8F0FA');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const blob = (cx, cy, r, inner, a) => {
    ctx.save();
    ctx.globalAlpha = a;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, inner);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  blob(w * 0.12, h * 0.28, Math.min(w, h) * 0.42, 'rgba(255, 182, 193, 0.22)', 0.85);
  blob(w * 0.9, h * 0.35, Math.min(w, h) * 0.35, 'rgba(144, 202, 249, 0.28)', 0.75);
  blob(w * 0.55, h * 0.92, Math.min(w, h) * 0.48, 'rgba(255,255,255,0.5)', 0.45);
}

/**
 * 首页全屏纵向渐变：粉顶—白腹—淡蓝底，贴近成品视觉稿的马卡龙氛围。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 */
export function fillHomeBackgroundGradient(ctx, w, h) {
  const grd = ctx.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#FFD8E8');
  grd.addColorStop(0.36, '#FFFBFC');
  grd.addColorStop(0.58, '#F5F9FF');
  grd.addColorStop(1, '#CFE8F5');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);
}

/** @typedef {{ anchorY: number; cardX: number; cardY: number; cardW: number; cardH: number; gridPadY: number }} GameHudGeom */

/** @typedef {{ cols: number; rows: number; cell: number; ox: number; oy: number; hudTop: number; gameHud: GameHudGeom }} GridLayout */

/**
 * 异形屏与安全区：`safeArea.bottom` 与窗口底之差为底部凹槽高度；小游戏胶囊在右上，首页按钮迁至底栏避免遮挡。
 *
 * @returns {{ top: number; bottom: number }}
 */
function readSafeInset() {
  let top = 0;
  let bottom = 0;
  try {
    if (typeof wx !== 'undefined' && typeof wx.getWindowInfoSync === 'function') {
      const wi = wx.getWindowInfoSync();
      if (wi.safeArea && typeof wi.safeArea.top === 'number') top = Math.max(0, wi.safeArea.top);
      if (typeof wi.windowHeight === 'number' && wi.safeArea && typeof wi.safeArea.bottom === 'number')
        bottom = Math.max(0, wi.windowHeight - wi.safeArea.bottom);
    }
  } catch (_e) {
    /* 非微信或未开放 API */
  }
  return { top, bottom };
}

/**
 * @param {{ w: number }} screen
 */
export function getGameHudLayout(screen) {
  const { top: insetTop } = readSafeInset();
  const anchorY = Math.max(104, insetTop + 8);
  const cardX = 14;
  const cardW = screen.w - 28;
  const cardY = anchorY - 10;
  /** 内含机器人下方 10px 再接单排统计大卡，与 `drawHud` 中 statTop 一致调整 */
  const cardH = 132;
  return {
    anchorY,
    cardX,
    cardY,
    cardW,
    cardH,
    gridPadY: cardY + cardH + 12,
  };
}

/** 底栏三键 + 凹槽预留，供棋盘上下留白与按钮 `y` 对齐。 */
export function getGameBottomBarReserve(screenHeight) {
  const { bottom } = readSafeInset();
  /** 按钮高约 44，与 `getGameBottomButtonY` 上移 16px 后的留白对齐 */
  return 40 + bottom;
}

/**
 * 底栏主按钮顶边 y：贴近安全区上沿，避免被 Home 条遮挡。
 *
 * @param {number} screenHeight
 * @param {number} btnH
 */
export function getGameBottomButtonY(screenHeight, btnH) {
  const { bottom } = readSafeInset();
  return Math.max(10, screenHeight - bottom - 26 - btnH);
}

/**
 * 居中放置棋盘并根据窗口计算格宽格高。
 *
 * @param {{ width: number; height: number; rows: number; cols: number }} mapSize
 * @param {{ w: number; h: number }} screen
 */
export function layoutGrid(mapSize, screen) {
  const gameHud = getGameHudLayout(screen);
  const padX = 14;
  const padY = gameHud.gridPadY;
  const bottomReserve = getGameBottomBarReserve(screen.h);
  const availW = screen.w - padX * 2;
  const availH = screen.h - padY - bottomReserve;
  const cell = Math.min(availW / mapSize.cols, availH / mapSize.rows, 96);
  const gridW = cell * mapSize.cols;
  const gridH = cell * mapSize.rows;
  const ox = (screen.w - gridW) / 2;
  const oy = padY + (availH - gridH) / 2;

  /** @returns {GridLayout} */
  return {
    cols: mapSize.cols,
    rows: mapSize.rows,
    cell,
    ox,
    oy,
    hudTop: gameHud.anchorY,
    gameHud,
  };
}

/**
 * 屏幕像素命中棋盘格索引；落在网格外返回 null。
 *
 * @param {number} sx
 * @param {number} sy
 * @param {GridLayout} L
 * @param {number} cols
 * @param {number} rows
 */
export function screenToCell(sx, sy, L, cols, rows) {
  const { ox, oy, cell } = L;
  const gx = Math.floor((sx - ox) / cell);
  const gy = Math.floor((sy - oy) / cell);
  if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return null;
  return { x: gx, y: gy };
}

/**
 * 马卡龙半透明路线预览。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number; y: number }[]} trail
 * @param {string} [stroke]
 */
export function drawFingerTrail(ctx, trail, stroke) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
  ctx.strokeStyle = stroke || 'rgba(236,64,122,0.2)';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
  ctx.strokeStyle = stroke || 'rgba(244,143,177,0.75)';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** @typedef {import('./systems/gridSimulation.js').GridSimulation} GS */

/** @typedef {{ tiles: number[][]; robot: { x: number; y: number } }} GridSnapshotMinimal */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {GridLayout} L
 * @param {GridSnapshotMinimal} snap
 * @param {{ x: number; y: number } | undefined} robotPixelCenter 若为缓动帧则覆盖棋盘格推导的绘制中心（屏幕像素）。
 */
export function drawGrid(ctx, L, snap, robotPixelCenter) {
  const { cell, ox, oy } = L;
  const r = Math.max(3, cell * 0.14);
  const cols = snap.tiles[0].length;
  const rows = snap.tiles.length;
  const gridW = cell * cols;
  const gridH = cell * rows;

  const boardPad = 7;
  const boardR = Math.min(22, cell * 0.45);
  fillRoundRectSoftShadow(ctx, ox - boardPad, oy - boardPad, gridW + boardPad * 2, gridH + boardPad * 2, boardR, 6, 0.12);
  pathRoundRect(ctx, ox - boardPad, oy - boardPad, gridW + boardPad * 2, gridH + boardPad * 2, boardR);
  const boardG = ctx.createLinearGradient(ox, oy, ox, oy + gridH);
  boardG.addColorStop(0, 'rgba(255,255,255,0.72)');
  boardG.addColorStop(1, 'rgba(255,255,255,0.28)');
  ctx.fillStyle = boardG;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  snap.tiles.forEach((row, y) => {
    row.forEach((cellVal, x) => {
      const px = ox + x * cell;
      const py = oy + y * cell;
      const inset = 1.6;
      pathRoundRect(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, r);
      if (cellVal === TILE.WALL) {
        const gx = ctx.createLinearGradient(px + inset, py + inset, px + cell * 0.55, py + cell);
        gx.addColorStop(0, COLORS.wallHi);
        gx.addColorStop(0.45, COLORS.wall);
        gx.addColorStop(1, '#9B7BC9');
        ctx.fillStyle = gx;
        ctx.fill();
        ctx.strokeStyle = COLORS.wallStroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.save();
        pathRoundRect(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, r);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px + inset + r, py + inset + 4);
        ctx.lineTo(px + cell - inset - r, py + inset + 4);
        ctx.stroke();
        ctx.restore();
      } else {
        const fg = ctx.createLinearGradient(px, py, px, py + cell);
        fg.addColorStop(0, COLORS.floorHi);
        fg.addColorStop(0.55, COLORS.floor);
        fg.addColorStop(1, COLORS.floorLo);
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.strokeStyle = COLORS.gridLine;
        ctx.lineWidth = 1.05;
        ctx.stroke();

        ctx.save();
        pathRoundRect(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, r);
        ctx.clip();
        const hx = px + cell * 0.35;
        const hy = py + cell * 0.3;
        const gloss = ctx.createRadialGradient(hx, hy, 0, hx, hy, cell * 0.75);
        gloss.addColorStop(0, 'rgba(255,255,255,0.42)');
        gloss.addColorStop(0.35, 'rgba(255,255,255,0.1)');
        gloss.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gloss;
        ctx.fillRect(px, py, cell, cell);
        ctx.restore();

        pathRoundRect(
          ctx,
          px + cell * 0.18,
          py + cell * 0.12,
          cell * 0.64,
          cell * 0.3,
          r * 0.35,
        );
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.fill();
      }

      if (cellVal === TILE.DUST) {
        const cx = px + cell / 2;
        const cy = py + cell / 2;
        drawFloorStain(ctx, cx, cy, cell, x, y);
      }
    });
  });

  const rcx =
    robotPixelCenter != null
      ? robotPixelCenter.x

      : ox + snap.robot.x * cell + cell / 2;
  const rcy =
    robotPixelCenter != null
      ? robotPixelCenter.y

      : oy + snap.robot.y * cell + cell / 2;

  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = 'rgba(62,39,35,0.95)';
  ctx.beginPath();
  ctx.ellipse(rcx, rcy + cell * 0.36, cell * 0.27, cell * 0.095, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawCuteRobotShape(ctx, rcx, rcy, cell * 0.88);
}

/** @typedef {{ movesLeft: number; dustRemain: number }} HudStats */

/** 马卡龙 HUD：上与 `getGameHudLayout` 同步；下部双栏大卡展示步数/尘量，层级清晰。 */

/**
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {GameHudGeom} geom
 * @param {string} title
 * @param {HudStats} stats
 * @param {string} hudHint HUD 中部灰字玩法说明（随品牌切换）
 */
export function drawHud(ctx, geom, title, stats, hudHint) {
  ctx.save();

  const { cardX, cardY, cardW, cardH } = geom;
  const rad = 22;

  fillRoundRectSoftShadow(ctx, cardX, cardY, cardW, cardH, rad, 5, 0.15);

  pathRoundRect(ctx, cardX, cardY, cardW, cardH, rad);
  const cardBg = ctx.createLinearGradient(cardX, cardY, cardX + cardW * 0.4, cardY + cardH);
  cardBg.addColorStop(0, 'rgba(255,255,255,0.98)');
  cardBg.addColorStop(0.42, COLORS.hudBg);
  cardBg.addColorStop(1, 'rgba(255,240,245,0.94)');
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = COLORS.hudStroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  pathRoundRect(ctx, cardX + 2, cardY + 2, cardW - 4, cardH - 4, rad - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  drawMiniRoomBadge(ctx, cardX + 28, cardY + 26, 32);
  drawCuteRobotShape(ctx, cardX + 28 + 32 + 16, cardY + 28, 40);

  const titleX = cardX + 28 + 32 + 16 + 40 + 12;
  const titleRight = cardX + cardW - 14;
  const moves = stats?.movesLeft ?? 0;
  const dustN = stats?.dustRemain ?? 0;

  let showTitle = title;
  ctx.font = 'bold 17px sans-serif';
  const maxTW = titleRight - titleX;
  while (showTitle.length > 0 && ctx.measureText(showTitle).width > maxTW) showTitle = showTitle.slice(0, -1);
  if (showTitle.length < title.length && showTitle.length > 0) showTitle = `${showTitle}…`;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(93, 64, 55, 0.13)';
  ctx.fillText(showTitle, titleX + 0.5, cardY + 22.5);
  ctx.fillStyle = COLORS.textMain;
  ctx.fillText(showTitle, titleX, cardY + 22);

  ctx.font = '11px sans-serif';
  ctx.fillStyle = COLORS.textSub;
  const hint = hudHint && typeof hudHint === 'string' && hudHint.length > 0 ? hudHint : '划线走位 · 一步一格 · 撞墙不占步';
  let showSub = hint;
  while (showSub.length > 0 && ctx.measureText(showSub).width > maxTW) showSub = showSub.slice(0, -1);
  if (showSub.length < hint.length && showSub.length > 0) showSub = `${showSub}…`;
  ctx.fillText(showSub, titleX, cardY + 40);

  const statInset = 10;
  const statGap = 10;
  /** 机器人底约.cardY+54，下移 10px 空隙再接统计栏 */
  const statTop = cardY + 64;
  const statH = 56;
  const statW = (cardW - statInset * 2 - statGap) / 2;
  const chipR = Math.min(16, statH / 2);

  const drawBigStatChip = (lx, kind, lbl, num) => {
    pathRoundRect(ctx, lx, statTop, statW, statH, chipR);
    const g =
      kind === 'steps'
        ? (() => {
            const o = ctx.createLinearGradient(lx, statTop, lx, statTop + statH);
            o.addColorStop(0, '#FFFDF7');
            o.addColorStop(1, COLORS.chipSteps);
            return o;
          })()
        : (() => {
            const o = ctx.createLinearGradient(lx, statTop, lx, statTop + statH);
            o.addColorStop(0, '#FDF5FF');
            o.addColorStop(1, COLORS.chipDust);
            return o;
          })();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = kind === 'steps' ? COLORS.chipStepsStroke : COLORS.chipDustStroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx + chipR + 8, statTop + 6);
    ctx.lineTo(lx + statW - chipR - 8, statTop + 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    let tcx = lx + statW / 2;
    if (kind === 'dust') {
      drawStainHudIcon(ctx, lx + statW * 0.22, statTop + statH / 2, Math.min(statH * 1.05, 34));
      tcx = lx + statW * 0.62;
    }

    ctx.textAlign = 'center';
    const labelBaselineY = statTop + 26;
    ctx.font = '14px sans-serif';
    ctx.fillStyle = COLORS.textSub;
    ctx.textBaseline = 'bottom';
    ctx.fillText(lbl, tcx, labelBaselineY);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = COLORS.textMain;
    ctx.textBaseline = 'top';
    ctx.fillText(`${num}`, tcx, labelBaselineY + 6);
    ctx.textBaseline = 'alphabetic';
  };

  const leftSx = cardX + statInset;
  const rightSx = leftSx + statW + statGap;
  drawBigStatChip(leftSx, 'steps', '剩余步数', moves);
  drawBigStatChip(rightSx, 'dust', '灰尘剩余', dustN);

  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number; y: number; w: number; h: number; label: string; disabled?: boolean }} btn
 */
export function drawButton(ctx, btn) {
  ctx.save();
  ctx.globalAlpha = btn.disabled ? 0.45 : 1;
  const br = Math.min(16, btn.h / 2);
  fillRoundRectSoftShadow(ctx, btn.x, btn.y, btn.w, btn.h, br, 3, 0.13);
  pathRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, br);
  const g = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
  g.addColorStop(0, COLORS.btnFillHi);
  g.addColorStop(0.38, COLORS.btnFill);
  g.addColorStop(1, '#80CBC4');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = COLORS.btnStroke;
  ctx.lineWidth = 1.55;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(btn.x + br * 1.3, btn.y + 3);
  ctx.lineTo(btn.x + btn.w - br * 1.3, btn.y + 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = COLORS.textMain;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} r
 * @param {string} text
 * @param {string} color
 */
export function drawCenterTitle(ctx, r, text, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, r.w / 2, r.h * 0.18);
  ctx.restore();
}
