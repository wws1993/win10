/** Z 字形关卡链布景：草地浮岛、马卡龙小别墅、藤蔓丝带与叶簇；纯矢量绘制便于小游戏零资源加载。 */

/** @typedef {{ level: number; cx: number; cy: number; locked: boolean; cleared: boolean; current: boolean }} HomeMapNode */

/**
 * 圆角矩形路径（与 render 一致，避免循环依赖）。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} rad
 */
function pathRoundRect(ctx, x, y, w, h, rad) {
  const rr = Math.min(rad, w / 2, h / 2);
  const r = Math.max(0, rr);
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

/**
 * @param {{ x: number; y: number }} p0
 * @param {{ x: number; y: number }} p1
 * @param {{ x: number; y: number }} p2
 * @param {number} t
 */
function quadBezierPoint(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/**
 * @param {number} screenW
 * @returns {number} 左右摆动幅度，窄屏自动收紧避免出界
 */
export function zigAmplitudeForWidth(screenW) {
  return Math.min(78, Math.max(50, Math.floor(screenW * 0.198)));
}

/** 点击判定：以节点锚点为圆心的半径（与 Q 版别墅占地匹配） */
export const HOME_HIT_RADIUS = 58;

/** 相邻两关纵向间距（像素，造型略拉高后留白） */
export const HOME_STEP_Y = 124;

/** 首关在滚动内容里的纵向起点：须 ≥ 屋顶+星星上沿（锚点朝上约 78px），否则裁剪区内看不到第一关封顶 */
export const HOME_PAD_TOP = 108;

/** 最后一关下方留白 */
export const HOME_PAD_BOT = 126;

/** 第 `level` 关在屏幕宽度 `screenW` 下的节点水平中心（Z 字交替）。
 *
 * @param {number} screenW
 * @param {number} level
 */
export function nodeCenterX(screenW, level) {
  const z = zigAmplitudeForWidth(screenW);
  const side = level % 2 === 1 ? -1 : 1;
  return screenW / 2 + side * z;
}

/**
 * @param {number} level
 */
export function nodeCenterY(level) {
  return HOME_PAD_TOP + (level - 1) * HOME_STEP_Y;
}

/**
 * 沿二次贝塞尔采样数点并绘制三枚小叶，增强藤蔓生机。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number; y: number }} p0
 * @param {{ x: number; y: number }} p1
 * @param {{ x: number; y: number }} p2
 * @param {number} segIdx
 */
function drawLeafTriplet(ctx, p0, p1, p2, segIdx) {
  const angles = [segIdx * 0.7 - 0.4, segIdx * 0.5, segIdx * 0.6 + 0.5];
  [0.32, 0.52, 0.72].forEach((t, i) => {
    const p = quadBezierPoint(p0, p1, p2, t);
    const tangY = p2.y - p0.y;
    const tangX = p2.x - p0.x;
    const ang = Math.atan2(tangY, tangX) + angles[i];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.scale(1, 0.55);
    ctx.fillStyle = i === 1 ? 'rgba(76, 166, 118, 0.85)' : 'rgba(110, 194, 142, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7 - i, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

/**
 * 关卡之间的藤蔓丝带（底层粗描边 + 高光 + 叶簇）。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {HomeMapNode[]} nodes
 * @param {number} swayIx 用于微弱相位变化
 */
export function drawVineRibbon(ctx, nodes, swayIx) {
  for (let i = 1; i < nodes.length; i += 1) {
    const a = nodes[i - 1];
    const b = nodes[i];
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const mx = (a.cx + b.cx) / 2 + Math.sin(swayIx * 0.31 + i * 0.55) * 5;
    const my = (a.cy + b.cy) / 2 - Math.min(48, 22 + Math.abs(dx) * 0.12);

    const p0 = { x: a.cx, y: a.cy };
    const p1 = { x: mx, y: my };
    const p2 = { x: b.cx, y: b.cy };

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    ctx.strokeStyle = 'rgba(52, 132, 92, 0.92)';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y + 5, p2.x, p2.y);
    ctx.strokeStyle = 'rgba(143, 219, 178, 0.72)';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x - dx * 0.08, p1.y - 14, p2.x, p2.y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawLeafTriplet(ctx, p0, p1, p2, i + swayIx);
  }
}

/**
 * 简笔画挂锁（锁定关）。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} s
 */
function drawPadlock(ctx, cx, cy, s) {
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 100, 135, 0.88)';
  ctx.fillStyle = 'rgba(200, 185, 215, 0.95)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.35, s * 0.28, Math.PI, 0, false);
  ctx.stroke();
  pathRoundRect(ctx, cx - s * 0.35, cy - s * 0.15, s * 0.7, s * 0.55, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * 屋顶小星星（已清扫）。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {string} fill
 */
function drawStar(ctx, cx, cy, r, fill) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Q 版五官：已清扫弯弯笑眼与大嘴弧；未清扫挑眉大眼、汗滴与紧张小弧嘴。锁定态变淡。 */

function drawHouseFace(ctx, fx, fy, mood, muted, t) {
  const alpha = muted ? 0.55 : 1;
  const stroke = muted ? '#7A7285' : '#5D4037';
  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.fillStyle = muted ? 'rgba(255, 182, 193, 0.35)' : 'rgba(255, 173, 188, 0.72)';
  ctx.beginPath();
  ctx.arc(fx - 18, fy + 4, 9, 0, Math.PI * 2);
  ctx.arc(fx + 18, fy + 4, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = stroke;
  ctx.lineCap = 'round';

  ctx.lineJoin = 'round';

  if (mood === 'happy') {
    ctx.lineWidth = 2.8;

    ctx.beginPath();

    ctx.moveTo(fx - 17, fy + 1);

    ctx.quadraticCurveTo(fx - 11, fy - 8, fx - 5, fy + 1);

    ctx.stroke();

    ctx.beginPath();

    ctx.moveTo(fx + 5, fy + 1);

    ctx.quadraticCurveTo(fx + 11, fy - 8, fx + 17, fy + 1);

    ctx.stroke();

    ctx.lineWidth = 3;

    ctx.beginPath();

    ctx.arc(fx, fy + 18, 15, Math.PI * 0.06, Math.PI * 0.94);

    ctx.stroke();
  } else {

    ctx.lineWidth = 2.4;
    ctx.beginPath();

    ctx.moveTo(fx - 16, fy - 10);

    ctx.lineTo(fx - 6, fy - 5);

    ctx.stroke();

    ctx.beginPath();

    ctx.moveTo(fx + 16, fy - 10);

    ctx.lineTo(fx + 6, fy - 5);

    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';

    ctx.strokeStyle = stroke;

    ctx.lineWidth = 2;
    [-11, 11].forEach((ox) => {
      ctx.beginPath();

      ctx.ellipse(fx + ox, fy + 2, 7, 8.5, 0, 0, Math.PI * 2);

      ctx.fill();

      ctx.stroke();
    });

    ctx.fillStyle = '#3E2723';
    [-11, 11].forEach((ox) => {
      ctx.beginPath();

      ctx.arc(fx + ox + (ox > 0 ? -1 : 1), fy + 5, 2.8, 0, Math.PI * 2);

      ctx.fill();
    });

    ctx.strokeStyle = stroke;

    ctx.lineWidth = 2.2;

    ctx.beginPath();

    ctx.arc(fx, fy + 20, 5, Math.PI * 1.08, Math.PI * 1.92);

    ctx.stroke();

    const swag = Math.sin(t * 4.2) * 2;

    ctx.fillStyle = muted ? 'rgba(129, 199, 255, 0.55)' : 'rgba(93, 189, 255, 0.92)';

    ctx.beginPath();

    ctx.moveTo(fx + 20 + swag, fy - 4);

    ctx.quadraticCurveTo(fx + 28 + swag, fy + 6, fx + 22 + swag, fy + 14);

    ctx.quadraticCurveTo(fx + 18 + swag, fy + 6, fx + 20 + swag, fy - 4);

    ctx.fill();

    ctx.lineWidth = 1.5;

    ctx.strokeStyle = 'rgba(52, 99, 140, 0.45)';
    ctx.stroke();
  }

  ctx.restore();
}

/** Q 版贝雷帽：外扩帽檐、鼓包帽顶、小绒球与高光；帽底落在 `roofBaseY` 与墙顶对齐。 */

function drawHatCrown(ctx, cx, cy, roofBaseY, roofTop, roofBot, trim, variant) {
  const brimCy = roofBaseY + 8;
  const peakY = cy - 58;
  let pomCore = roofTop;
  let pomEdge = roofBot;
  if (variant === 'reward') {
    pomCore = '#FFF9E6';
    pomEdge = '#FFE082';
  }
  if (variant === 'locked') {
    pomCore = '#EDE8F0';
    pomEdge = '#C4B8CC';
  }

  ctx.save();

  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#1E1528';

  ctx.beginPath();

  ctx.ellipse(cx, brimCy + 10, 52, 12, 0, 0, Math.PI * 2);

  ctx.fill();

  ctx.globalAlpha = 1;

  const brimGrad = ctx.createLinearGradient(cx, brimCy - 12, cx, brimCy + 14);
  brimGrad.addColorStop(0, '#FFFCFD');
  brimGrad.addColorStop(0.4, roofTop);
  brimGrad.addColorStop(1, roofBot);

  ctx.beginPath();

  ctx.ellipse(cx, brimCy, 53, 16, 0, 0, Math.PI * 2);

  ctx.fillStyle = brimGrad;
  ctx.fill();

  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;

  ctx.stroke();

  pathRoundRect(ctx, cx - 42, roofBaseY - 2, 84, 12, 5);

  ctx.fillStyle = trim;
  ctx.globalAlpha = 0.42;

  ctx.fill();

  ctx.globalAlpha = 1;

  ctx.beginPath();

  ctx.moveTo(cx - 43, brimCy - 12);

  ctx.bezierCurveTo(cx - 46, cy - 44, cx - 8, peakY, cx, peakY - 3);

  ctx.bezierCurveTo(cx + 8, peakY, cx + 46, cy - 44, cx + 43, brimCy - 12);

  ctx.quadraticCurveTo(cx, brimCy - 22, cx - 43, brimCy - 12);

  ctx.closePath();

  const capGrad = ctx.createLinearGradient(cx, peakY - 6, cx, brimCy + 4);
  capGrad.addColorStop(0, roofTop);
  capGrad.addColorStop(0.72, roofBot);
  capGrad.addColorStop(1, '#FFFAFC');

  ctx.fillStyle = capGrad;

  ctx.fill();

  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.2;

  ctx.stroke();

  ctx.globalAlpha = 0.62;

  ctx.fillStyle = '#FFFFFF';

  ctx.beginPath();

  ctx.ellipse(cx - 16, peakY + 14, 20, 12, -0.45, 0, Math.PI * 2);

  ctx.fill();

  ctx.globalAlpha = 1;

  const pomCx = cx + 14;

  const pomCy = peakY + 8;

  const pomG = ctx.createRadialGradient(pomCx - 3, pomCy - 3, 2, pomCx, pomCy, 12);
  pomG.addColorStop(0, pomCore);
  pomG.addColorStop(0.82, pomEdge);

  pomG.addColorStop(1, trim);

  ctx.beginPath();

  ctx.arc(pomCx, pomCy, 11, 0, Math.PI * 2);

  ctx.fillStyle = pomG;

  ctx.fill();

  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.8;

  ctx.stroke();

  ctx.globalAlpha = 0.45;

  ctx.fillStyle = '#FFFFFF';

  ctx.beginPath();

  ctx.arc(pomCx - 3, pomCy - 3, 4, 0, Math.PI * 2);

  ctx.fill();

  ctx.globalAlpha = 1;

  ctx.restore();
}

/** 单栋 Q 版马卡龙小别墅 + 浮岛：`cy` 为构图垂直中心；头顶为绘制帽而非三角屋顶。 */

export function drawHouseBadge(ctx, n, decorT) {
  const { cx, cy } = n;
  const pulse = n.current ? 0.96 + 0.06 * Math.sin(decorT * 2.8) : 1;
  const mood = n.cleared ? 'happy' : 'worried';
  const muted = n.locked;

  ctx.save();
  if (n.current) {
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.translate(-cx, -cy);
  }

  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#2C2438';
  ctx.beginPath();

  ctx.ellipse(cx, cy + 32, 56, 14, 0, 0, Math.PI * 2);

  ctx.fill();

  ctx.globalAlpha = 1;

  const islandGrad = ctx.createRadialGradient(cx - 20, cy + 18, 4, cx, cy + 16, 56);
  islandGrad.addColorStop(0, '#E3F8EC');
  islandGrad.addColorStop(0.55, '#B8E8CA');
  islandGrad.addColorStop(1, '#8FD4A8');
  ctx.fillStyle = islandGrad;
  ctx.beginPath();

  ctx.ellipse(cx, cy + 16, 54, 19, 0, 0, Math.PI * 2);

  ctx.fill();

  ctx.strokeStyle = 'rgba(95, 168, 118, 0.35)';
  ctx.lineWidth = 1.5;

  ctx.stroke();

  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();

  ctx.ellipse(cx - 24, cy + 11, 15, 8, -0.25, 0, Math.PI * 2);

  ctx.fill();

  ctx.globalAlpha = 1;

  let wallTop = '#FFF9F5';
  let wallBot = '#F5EDE8';
  let roofTop = '#FFB4C8';
  let roofBot = '#FF8FAB';
  let trim = '#E8A8BC';

  if (n.locked) {
    wallTop = '#ECE8EE';
    wallBot = '#DAD4E0';
    roofTop = '#D5CDE0';
    roofBot = '#B8AEC8';
    trim = '#A898B8';
  } else if (n.current) {
    wallTop = '#F5FFFB';
    wallBot = '#D8F5EA';
    roofTop = '#8FE8C0';
    roofBot = '#4CD396';
    trim = '#34B578';
  } else if (n.cleared) {
    wallTop = '#FAFFFD';
    wallBot = '#E6F7EE';
    roofTop = '#B8F0D4';
    roofBot = '#7DD9AE';
    trim = '#5CB88A';
  }


  const roofBaseY = cy - 26;


  const bx = cx - 34;
  const by = roofBaseY;

  const bw = 68;
  const bh = 48;
  const wallG = ctx.createLinearGradient(bx, by, bx, by + bh);
  wallG.addColorStop(0, wallTop);
  wallG.addColorStop(1, wallBot);
  pathRoundRect(ctx, bx, by, bw, bh, 16);
  ctx.fillStyle = wallG;
  ctx.fill();

  ctx.strokeStyle = 'rgba(141, 122, 110, 0.32)';
  ctx.lineWidth = 2;

  ctx.stroke();

  const faceY = cy + 4;

  drawHouseFace(ctx, cx, faceY, mood, muted, decorT);

  pathRoundRect(ctx, cx - 13, cy + 26, 26, 18, 7);
  ctx.fillStyle = n.locked ? 'rgba(155, 140, 170, 0.75)' : 'rgba(235, 200, 175, 0.88)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(155, 120, 100, 0.35)';
  ctx.lineWidth = 1.4;

  ctx.stroke();

  pathRoundRect(ctx, cx - 22, cy + 38, 44, 12, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(200, 175, 160, 0.42)';
  ctx.lineWidth = 1;

  ctx.stroke();

  drawHatCrown(ctx, cx, cy, roofBaseY, roofTop, roofBot, trim, n.cleared ? 'reward' : n.locked ? 'locked' : 'active');

  const hatPeakY = cy - 58;

  if (n.cleared && !n.locked) drawStar(ctx, cx, hatPeakY - 14, 8, '#FFD54F');

  if (n.locked) drawPadlock(ctx, cx + 32, hatPeakY + 4, 19);

  if (n.current && !n.locked) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(decorT * 3.2);

    ctx.strokeStyle = '#58D49A';
    ctx.lineWidth = 3;
    ctx.beginPath();

    ctx.ellipse(cx, cy, 60, 52, 0, 0, Math.PI * 2);

    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * 浮岛之下的关卡序号胶囊：已完成/当前较亮；锁定为灰。
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy 与 drawHouseBadge 相同的节点锚点
 * @param {number} level
 * @param {boolean} muted
 */
export function drawHouseLevelLabel(ctx, cx, cy, level, muted) {
  const ty = cy + 52;
  ctx.save();
  const text = String(level);
  ctx.font = muted ? '600 13px sans-serif' : 'bold 14px sans-serif';
  const tw = ctx.measureText(text).width;
  const pw = Math.max(tw + 16, 30);
  const ph = 22;
  const x = cx - pw / 2;
  const y = ty - ph / 2;
  pathRoundRect(ctx, x, y, pw, ph, ph / 2);
  ctx.fillStyle = muted ? 'rgba(236, 239, 247, 0.96)' : 'rgba(255, 255, 255, 0.95)';
  ctx.fill();
  ctx.strokeStyle = muted ? 'rgba(160, 155, 178, 0.65)' : 'rgba(92, 184, 138, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = muted ? '#8E7899' : '#33691E';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, ty);
  ctx.restore();
}
