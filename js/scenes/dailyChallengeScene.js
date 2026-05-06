import { getDailyChallenge } from '../levels/dailyChallenge';
import {
  THEME,
  drawAppBackground,
  drawCoinIcon,
  drawPrimaryButton,
  drawRobot,
  drawSoftCard,
  fillRoundRect,
  strokeRoundRect,
} from '../uiTheme';
import { PAGE_CONTENT_TOP } from '../render';

/** 判断坐标是否落入矩形。 */
function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** 将值限制在区间内。 */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** 每日挑战页：展示当天固定挑战、奖励状态与开始入口。 */
export default class DailyChallengeScene {
  constructor({ width, height, safeTop, safeBottom, getSelectedSkin, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.getSelectedSkin = getSelectedSkin;
    this.handlers = handlers;
    this.buttons = {};
    this.progress = { dailyDoneToday: false };
    this.level = getDailyChallenge();
  }

  /** 刷新当天挑战和存档状态。 */
  show(progress) {
    if (progress) this.progress = progress;
    this.level = getDailyChallenge();
  }

  /** 绘制每日挑战页。 */
  draw(ctx) {
    this.buttons = {};
    this.layout = this._getLayout();
    drawAppBackground(ctx, this.width, this.height);
    this._drawHeader(ctx);
    this._drawMap(ctx);
    this._drawInfo(ctx);
    this._drawAction(ctx);
  }

  /** 计算每日挑战页布局，避免小屏重叠。 */
  _getLayout() {
    const aspect = this.height / Math.max(this.width, 1);
    const compact = this.height <= 740 || aspect < 1.75;
    const actionH = 52;
    const safeGap = Math.max(this.height - this.safeBottom, compact ? 14 : 18);
    const actionY = this.safeBottom - safeGap - 66;
    const infoH = compact ? 102 : 112;
    const infoY = actionY - (compact ? 12 : 14) - infoH;
    const panelTop = PAGE_CONTENT_TOP + 86;
    const panelH = clamp(
      infoY - (compact ? 10 : 14) - panelTop,
      compact ? 220 : 250,
      compact ? 288 : 330,
    );
    return { compact, panelTop, panelH, infoY, infoH, actionY, actionH };
  }

  /** 处理按钮点击。 */
  handleTouchStart(x, y) {
    if (hitRect(x, y, this.buttons.back)) {
      this.handlers.onHome();
      return 'back';
    }
    if (hitRect(x, y, this.buttons.start)) {
      this.handlers.onStartDaily(this.level);
      return 'dailyStart';
    }
    return null;
  }

  /** 绘制顶部栏。 */
  _drawHeader(ctx) {
    const top = PAGE_CONTENT_TOP;
    drawSoftCard(ctx, 16, top, this.width - 32, 62, 20);
    this.buttons.back = { x: 28, y: top + 13, w: 58, h: 36 };

    ctx.save();
    ctx.fillStyle = 'rgba(90, 62, 43, 0.10)';
    fillRoundRect(ctx, this.buttons.back.x, this.buttons.back.y, this.buttons.back.w, this.buttons.back.h, 18);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('返回', this.buttons.back.x + this.buttons.back.w / 2, this.buttons.back.y + 18);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('每日挑战', this.width / 2, top + 23);
    ctx.fillStyle = THEME.muted;
    ctx.font = '13px sans-serif';
    ctx.fillText(this.level.dailyDate, this.width / 2, top + 45);
    ctx.restore();
  }

  /** 绘制地图预览。 */
  _drawMap(ctx) {
    const panelTop = this.layout.panelTop;
    const panelX = 22;
    const panelW = this.width - 44;
    const panelH = this.layout.panelH;
    drawSoftCard(ctx, panelX, panelTop, panelW, panelH, 24);

    const pad = 18;
    const cell = Math.floor(Math.min((panelW - pad * 2) / this.level.cols, (panelH - pad * 2) / this.level.rows));
    const mapW = cell * this.level.cols;
    const mapH = cell * this.level.rows;
    const startX = panelX + (panelW - mapW) / 2;
    const startY = panelTop + (panelH - mapH) / 2;

    ctx.save();
    ctx.fillStyle = THEME.wood;
    fillRoundRect(ctx, startX, startY, mapW, mapH, 16);
    ctx.strokeStyle = 'rgba(154, 122, 86, 0.18)';
    ctx.lineWidth = 1;
    for (let y = 1; y < this.level.rows; y += 1) {
      ctx.beginPath();
      ctx.moveTo(startX, startY + y * cell);
      ctx.lineTo(startX + mapW, startY + y * cell);
      ctx.stroke();
    }
    for (let x = 1; x < this.level.cols; x += 1) {
      ctx.beginPath();
      ctx.moveTo(startX + x * cell, startY);
      ctx.lineTo(startX + x * cell, startY + mapH);
      ctx.stroke();
    }
    (this.level.carpets || []).forEach((item) => this._drawCell(ctx, startX, startY, cell, item, 'rgba(255, 201, 74, 0.32)'));
    (this.level.dirt || []).forEach((item) => this._drawDirt(ctx, startX, startY, cell, item));
    (this.level.stubborn || []).forEach((item) => this._drawStubborn(ctx, startX, startY, cell, item));
    (this.level.chargers || []).forEach((item) => this._drawTextCell(ctx, startX, startY, cell, item, '⚡', THEME.blue));
    (this.level.coins || []).forEach((item) => this._drawCoin(ctx, startX, startY, cell, item));
    (this.level.obstacles || []).forEach((item) => this._drawObstacle(ctx, startX, startY, cell, item));
    drawRobot(
      ctx,
      startX + this.level.robot.x * cell + cell / 2,
      startY + this.level.robot.y * cell + cell / 2,
      cell * 0.32,
      'happy',
      0,
      this.getSelectedSkin(),
    );
    ctx.restore();
  }

  /** 绘制说明卡。 */
  _drawInfo(ctx) {
    const y = this.layout.infoY;
    const h = this.layout.infoH;
    drawSoftCard(ctx, 22, y, this.width - 44, h, 22);
    ctx.save();
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.level.goal, 42, y + (this.layout.compact ? 22 : 24));
    ctx.fillStyle = THEME.muted;
    ctx.font = '13px sans-serif';
    ctx.fillText(`电量 ${this.level.battery} · 来源第 ${this.level.sourceLevelId} 关模板`, 42, y + (this.layout.compact ? 44 : 48));
    ctx.fillText(this.level.hint, 42, y + (this.layout.compact ? 66 : 72));
    drawCoinIcon(ctx, 54, y + h - 18, 12);
    ctx.fillStyle = this.progress.dailyDoneToday ? THEME.mintDark : THEME.gold;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(this.progress.dailyDoneToday ? '今日已完成，重复挑战不再领奖' : `今日奖励 ${this.level.dailyRewardCoins} 金币`, 74, y + h - 17);
    ctx.restore();
  }

  /** 绘制底部按钮。 */
  _drawAction(ctx) {
    const y = this.layout.actionY;
    this.buttons.start = { x: 36, y, w: this.width - 72, h: this.layout.actionH };
    drawPrimaryButton(
      ctx,
      this.buttons.start.x,
      y,
      this.buttons.start.w,
      this.layout.actionH,
      this.progress.dailyDoneToday ? '再次挑战' : '开始挑战',
    );
  }

  /** 绘制色块格。 */
  _drawCell(ctx, startX, startY, cell, item, color) {
    ctx.fillStyle = color;
    fillRoundRect(ctx, startX + item.x * cell + 3, startY + item.y * cell + 3, cell - 6, cell - 6, 8);
  }

  /** 绘制普通污渍。 */
  _drawDirt(ctx, startX, startY, cell, item) {
    const cx = startX + item.x * cell + cell / 2;
    const cy = startY + item.y * cell + cell / 2;
    ctx.fillStyle = 'rgba(111, 84, 57, 0.46)';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, cell * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }

  /** 绘制顽固污渍。 */
  _drawStubborn(ctx, startX, startY, cell, item) {
    const cx = startX + item.x * cell + cell / 2;
    const cy = startY + item.y * cell + cell / 2;
    ctx.fillStyle = 'rgba(96, 58, 34, 0.66)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cell * 0.23, cell * 0.16, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  /** 绘制文字图标格。 */
  _drawTextCell(ctx, startX, startY, cell, item, text, color) {
    const cx = startX + item.x * cell + cell / 2;
    const cy = startY + item.y * cell + cell / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.max(11, Math.round(cell * 0.26))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 1);
  }

  /** 绘制金币。 */
  _drawCoin(ctx, startX, startY, cell, item) {
    drawCoinIcon(ctx, startX + item.x * cell + cell / 2, startY + item.y * cell + cell / 2, cell * 0.22);
  }

  /** 绘制家具。 */
  _drawObstacle(ctx, startX, startY, cell, item) {
    const x = startX + item.x * cell + 3;
    const y = startY + item.y * cell + 3;
    const w = item.w * cell - 6;
    const h = item.h * cell - 6;
    ctx.fillStyle = item.type === 'sofa' ? '#8FD1C3' : '#C9955C';
    fillRoundRect(ctx, x, y, w, h, 10);
    ctx.strokeStyle = 'rgba(90, 62, 43, 0.24)';
    ctx.lineWidth = 2;
    strokeRoundRect(ctx, x, y, w, h, 10);
  }
}
