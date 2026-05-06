import { LEVELS, getLevelById } from '../levels/levelData';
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

/** 开发专用关卡预览页：可选择关卡、查看地图并直接试玩。 */
export default class LevelPreviewScene {
  constructor({ width, height, safeTop, safeBottom, getSelectedSkin, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.getSelectedSkin = getSelectedSkin;
    this.handlers = handlers;
    this.selectedLevelId = 1;
    this.buttons = {};
  }

  /** 显示预览页，可指定初始关卡。 */
  show(levelId = this.selectedLevelId) {
    this.selectedLevelId = getLevelById(levelId).id;
  }

  /** 绘制开发预览页。 */
  draw(ctx) {
    this.buttons = {};
    const level = getLevelById(this.selectedLevelId);
    drawAppBackground(ctx, this.width, this.height);
    this._drawHeader(ctx, level);
    this._drawMap(ctx, level);
    this._drawInfo(ctx, level);
    this._drawLevelButtons(ctx);
    this._drawActions(ctx);
  }

  /** 处理点击：返回、选择关卡、试玩。 */
  handleTouchStart(x, y) {
    if (hitRect(x, y, this.buttons.back)) {
      this.handlers.onHome();
      return 'back';
    }
    if (hitRect(x, y, this.buttons.play)) {
      this.handlers.onPlayLevel(this.selectedLevelId);
      return 'play';
    }
    for (const item of this.buttons.levels) {
      if (hitRect(x, y, item.rect)) {
        this.selectedLevelId = item.levelId;
        return 'select';
      }
    }
    return null;
  }

  /** 绘制顶部标题。 */
  _drawHeader(ctx, level) {
    const top = PAGE_CONTENT_TOP;
    drawSoftCard(ctx, 16, top, this.width - 32, 56, 20);
    this.buttons.back = { x: 28, y: top + 10, w: 58, h: 36 };

    ctx.save();
    ctx.fillStyle = 'rgba(90, 62, 43, 0.10)';
    fillRoundRect(ctx, this.buttons.back.x, this.buttons.back.y, this.buttons.back.w, this.buttons.back.h, 18);
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('返回', this.buttons.back.x + this.buttons.back.w / 2, this.buttons.back.y + 18);

    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`开发预览 · 第 ${level.id} 关`, this.width / 2, top + 20);
    ctx.fillStyle = THEME.muted;
    ctx.font = '13px sans-serif';
    ctx.fillText(level.name, this.width / 2, top + 40);
    ctx.restore();
  }

  /** 绘制地图预览。 */
  _drawMap(ctx, level) {
    const top = PAGE_CONTENT_TOP + 76;
    const panelX = 18;
    const panelW = this.width - 36;
    const panelH = Math.min(this.height * 0.48, 360);
    drawSoftCard(ctx, panelX, top, panelW, panelH, 24);

    const padding = 18;
    const maxCellW = (panelW - padding * 2) / level.cols;
    const maxCellH = (panelH - padding * 2) / level.rows;
    const cell = Math.floor(Math.min(maxCellW, maxCellH));
    const mapW = cell * level.cols;
    const mapH = cell * level.rows;
    const startX = panelX + (panelW - mapW) / 2;
    const startY = top + (panelH - mapH) / 2;

    ctx.save();
    ctx.fillStyle = THEME.wood;
    fillRoundRect(ctx, startX, startY, mapW, mapH, 16);
    ctx.strokeStyle = 'rgba(154, 122, 86, 0.18)';
    ctx.lineWidth = 1;
    for (let y = 1; y < level.rows; y += 1) {
      ctx.beginPath();
      ctx.moveTo(startX, startY + y * cell);
      ctx.lineTo(startX + mapW, startY + y * cell);
      ctx.stroke();
    }
    for (let x = 1; x < level.cols; x += 1) {
      ctx.beginPath();
      ctx.moveTo(startX + x * cell, startY);
      ctx.lineTo(startX + x * cell, startY + mapH);
      ctx.stroke();
    }

    (level.carpets || []).forEach((item) => this._drawCell(ctx, startX, startY, cell, item, 'rgba(255, 201, 74, 0.32)'));
    (level.dirt || []).forEach((item) => this._drawDirt(ctx, startX, startY, cell, item));
    (level.stubborn || []).forEach((item) => this._drawStubborn(ctx, startX, startY, cell, item));
    (level.chargers || []).forEach((item) => this._drawTextCell(ctx, startX, startY, cell, item, '⚡', THEME.blue));
    (level.coins || []).forEach((item) => this._drawCoin(ctx, startX, startY, cell, item));
    (level.obstacles || []).forEach((item) => this._drawObstacle(ctx, startX, startY, cell, item));

    const robot = {
      x: startX + level.robot.x * cell + cell / 2,
      y: startY + level.robot.y * cell + cell / 2,
    };
    drawRobot(ctx, robot.x, robot.y, cell * 0.32, 'happy', 0, this.getSelectedSkin());
    ctx.restore();
  }

  /** 绘制关卡说明与图例。 */
  _drawInfo(ctx, level) {
    const y = PAGE_CONTENT_TOP + 84 + Math.min(this.height * 0.48, 360) + 12;
    drawSoftCard(ctx, 18, y, this.width - 36, 88, 20);
    ctx.save();
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`电量 ${level.battery} · 网格 ${level.cols}x${level.rows}`, 36, y + 22);
    ctx.fillStyle = THEME.muted;
    ctx.font = '13px sans-serif';
    ctx.fillText(level.goal, 36, y + 46);
    ctx.fillText(level.hint, 36, y + 68);
    ctx.restore();
  }

  /** 绘制 1-10 关选择按钮。 */
  _drawLevelButtons(ctx) {
    const startY = this.safeBottom - 158;
    const gap = 8;
    const cols = 5;
    const size = (this.width - 36 - gap * (cols - 1)) / cols;
    this.buttons.levels = [];
    ctx.save();
    LEVELS.forEach((level, index) => {
      const x = 18 + (index % cols) * (size + gap);
      const y = startY + Math.floor(index / cols) * (size * 0.72 + gap);
      const h = size * 0.72;
      const selected = level.id === this.selectedLevelId;
      this.buttons.levels.push({ levelId: level.id, rect: { x, y, w: size, h } });
      ctx.fillStyle = selected ? THEME.blue : THEME.card;
      fillRoundRect(ctx, x, y, size, h, 16);
      ctx.strokeStyle = selected ? THEME.blueDark : 'rgba(255,255,255,0.9)';
      ctx.lineWidth = selected ? 3 : 2;
      strokeRoundRect(ctx, x, y, size, h, 16);
      ctx.fillStyle = selected ? '#FFFFFF' : THEME.text;
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(level.id), x + size / 2, y + h / 2);
    });
    ctx.restore();
  }

  /** 绘制试玩按钮。 */
  _drawActions(ctx) {
    const y = this.safeBottom - 58;
    this.buttons.play = { x: 34, y, w: this.width - 68, h: 50 };
    drawPrimaryButton(ctx, this.buttons.play.x, y, this.buttons.play.w, 48, '试玩本关');
  }

  /** 绘制普通色块格。 */
  _drawCell(ctx, startX, startY, cell, item, color) {
    ctx.fillStyle = color;
    fillRoundRect(ctx, startX + item.x * cell + 3, startY + item.y * cell + 3, cell - 6, cell - 6, 8);
  }

  /** 绘制灰尘格。 */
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

  /** 绘制文字类格子。 */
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

  /** 绘制统一金币格。 */
  _drawCoin(ctx, startX, startY, cell, item) {
    const cx = startX + item.x * cell + cell / 2;
    const cy = startY + item.y * cell + cell / 2;
    drawCoinIcon(ctx, cx, cy, cell * 0.22);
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
