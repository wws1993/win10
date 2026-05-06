import {
  THEME,
  clamp,
  detRand01,
  drawAppBackground,
  drawCoinIcon,
  drawPrimaryButton,
  drawProgressBar,
  drawRobot,
  drawSoftCard,
  fillRoundRect,
  nowMs,
  strokeRoundRect,
} from '../uiTheme';
import { PAGE_CONTENT_TOP } from '../render';
import { getLevelById } from '../levels/levelData';

/** 判断坐标是否落入矩形。 */
function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** 返回格子键。 */
function cellKey(cell) {
  return `${cell.x},${cell.y}`;
}

/** 游戏页：路线规划、执行清扫、胜负判断。 */
export default class GameScene {
  constructor({ width, height, safeTop, safeBottom, getSelectedSkin, handlers }) {
    this.width = width;
    this.height = height;
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    this.getSelectedSkin = getSelectedSkin;
    this.handlers = handlers;
    this.buttons = {};
    this.currentLevelId = 1;
    this.reset(1);
  }

  /** 重置关卡运行状态。 */
  reset(levelId = this.currentLevelId) {
    this.level = typeof levelId === 'object' ? this._normalizeLevel(levelId) : getLevelById(levelId);
    this.currentLevelId = this.level.id;
    this.startedAt = nowMs();
    this.battery = this.level.battery;
    this.robotCell = { ...this.level.robot };
    this.robotPos = { ...this.level.robot };
    this.cleaned = new Set();
    this.collectedCoins = new Set();
    this.stubbornHits = {};
    this.usedChargers = new Set();
    this.route = [];
    this.isPlanning = false;
    this.executing = false;
    this.execRoute = [];
    this.execIndex = 0;
    this.stepStartedAt = 0;
    this.message = this.level.goal || '按住小圆，拖出清扫路线';
    this._cleanCell(this.robotCell);
    this._updateLayout();
  }

  /** 绘制当前游戏页。 */
  draw(ctx) {
    this._tickExecution();
    drawAppBackground(ctx, this.width, this.height);
    this._drawTopBar(ctx);
    this._drawBoard(ctx);
    this._drawTools(ctx);
  }

  /** 处理开始触摸。 */
  handleTouchStart(x, y) {
    if (hitRect(x, y, this.buttons.home)) {
      this.handlers.onExitToHome();
      return 'home';
    }
    if (hitRect(x, y, this.buttons.undo)) {
      this.reset();
      return 'undo';
    }
    if (hitRect(x, y, this.buttons.hint)) {
      this.message = this.level.hint || '提示：先观察障碍，再规划短路线';
      return 'hint';
    }
    if (this.executing) return null;
    const cell = this._pointToCell(x, y);
    if (!cell) return null;
    if (cell.x === this.robotCell.x && cell.y === this.robotCell.y) {
      this.isPlanning = true;
      this.route = [{ ...this.robotCell }];
      this.message = '绿色路线可执行，红色代表电量不足';
      return 'plan';
    }
    return null;
  }

  /** 处理拖拽路线。 */
  handleTouchMove(x, y) {
    if (!this.isPlanning || this.executing) return;
    const cell = this._pointToCell(x, y);
    if (!cell || this._isBlocked(cell.x, cell.y)) return;
    const last = this.route[this.route.length - 1];
    if (last.x === cell.x && last.y === cell.y) return;
    const prev = this.route[this.route.length - 2];
    if (prev && prev.x === cell.x && prev.y === cell.y) {
      this.route.pop();
      return;
    }
    const isAdjacent = Math.abs(last.x - cell.x) + Math.abs(last.y - cell.y) === 1;
    if (isAdjacent) this.route.push(cell);
  }

  /** 触摸结束后执行合法路线。 */
  handleTouchEnd() {
    if (!this.isPlanning) return;
    this.isPlanning = false;
    const cost = this._routeCost(this.route);
    if (this.route.length <= 1) {
      this.route = [];
      this.message = '从小圆身上开始拖线';
      return;
    }
    if (cost > this.battery) {
      this.message = '电量不够，试试更短路线';
      return;
    }
    this.executing = true;
    this.execRoute = this.route.map((cell) => ({ ...cell }));
    this.execIndex = 0;
    this.stepStartedAt = nowMs();
    this.message = '小圆清扫中...';
  }

  /** 推进机器人执行动画和清洁判定。 */
  _tickExecution() {
    if (!this.executing) return;
    const duration = 150;
    const now = nowMs();
    const from = this.execRoute[this.execIndex];
    const to = this.execRoute[this.execIndex + 1];
    if (!to) {
      this.executing = false;
      this.route = [];
      this._checkResult();
      return;
    }
    const p = clamp((now - this.stepStartedAt) / duration, 0, 1);
    this.robotPos = {
      x: from.x + (to.x - from.x) * p,
      y: from.y + (to.y - from.y) * p,
    };
    if (p < 1) return;
    this.robotCell = { ...to };
    this.robotPos = { ...to };
    this.battery -= this._cellMoveCost(to);
    this._cleanCell(to);
    this.execIndex += 1;
    this.stepStartedAt = now;
  }

  /** 清洁当前格并收集金币。 */
  _cleanCell(cell) {
    const key = cellKey(cell);
    if (this.level.dirt.some((item) => item.x === cell.x && item.y === cell.y)) this.cleaned.add(key);
    if (this._hasCell(this.level.stubborn, cell.x, cell.y)) {
      this.stubbornHits[key] = (this.stubbornHits[key] || 0) + 1;
      if (this.stubbornHits[key] >= 2) this.cleaned.add(key);
    }
    if (this.level.coins.some((item) => item.x === cell.x && item.y === cell.y)) this.collectedCoins.add(key);
    const charger = this._findCell(this.level.chargers, cell.x, cell.y);
    if (charger && !this.usedChargers.has(key)) {
      this.usedChargers.add(key);
      this.battery = Math.min(this.level.battery, this.battery + (charger.power || 12));
      this.message = `充电 +${charger.power || 12}`;
    }
  }

  /** 根据胜负条件切换场景。 */
  _checkResult() {
    if (this._cleanRate() >= 1) {
      this.handlers.onVictory({
        level: this.level.id,
        levelName: this.level.name,
        isDaily: !!this.level.isDaily,
        dailyDate: this.level.dailyDate || '',
        cleanRate: 1,
        batteryRemain: this.battery,
        batteryTotal: this.level.battery,
        coins: (this.level.dailyRewardCoins || 40) + this.collectedCoins.size * 10,
      });
      return;
    }
    if (this.battery <= 0) {
      this.handlers.onDefeat({
        cleanRate: this._cleanRate(),
        remainingDirt: this._dirtyTotal() - this.cleaned.size,
        level: this.level.id,
        levelName: this.level.name,
        isDaily: !!this.level.isDaily,
      });
      return;
    }
    this.message = `已清洁 ${Math.round(this._cleanRate() * 100)}%，继续规划下一段`;
  }

  /** 补齐临时关卡的可选数组，避免每日挑战缺省字段打断流程。 */
  _normalizeLevel(level) {
    return {
      ...level,
      obstacles: level.obstacles || [],
      carpets: level.carpets || [],
      chargers: level.chargers || [],
      dirt: level.dirt || [],
      stubborn: level.stubborn || [],
      coins: level.coins || [],
    };
  }

  /** 更新适配屏幕的棋盘布局。 */
  _updateLayout() {
    const top = Math.max(PAGE_CONTENT_TOP + 100, 112);
    const bottomTools = 128 + Math.max(0, this.height - this.safeBottom);
    const maxW = this.width - 32;
    const maxH = this.height - top - bottomTools;
    const cell = Math.floor(Math.min(maxW / this.level.cols, maxH / this.level.rows));
    const boardW = cell * this.level.cols;
    const boardH = cell * this.level.rows;
    this.board = {
      x: (this.width - boardW) / 2,
      y: top + Math.max(0, (maxH - boardH) / 2),
      w: boardW,
      h: boardH,
      cell,
    };
  }

  /** 将屏幕坐标转成格子坐标。 */
  _pointToCell(x, y) {
    const b = this.board;
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) return null;
    const cx = Math.floor((x - b.x) / b.cell);
    const cy = Math.floor((y - b.y) / b.cell);
    if (cx < 0 || cx >= this.level.cols || cy < 0 || cy >= this.level.rows) return null;
    return { x: cx, y: cy };
  }

  /** 返回指定格子中心点。 */
  _cellCenter(cell) {
    return {
      x: this.board.x + cell.x * this.board.cell + this.board.cell / 2,
      y: this.board.y + cell.y * this.board.cell + this.board.cell / 2,
    };
  }

  /** 判断格子是否被家具占用。 */
  _isBlocked(x, y) {
    return this.level.obstacles.some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  }

  /** 计算路线电量消耗。 */
  _routeCost(route) {
    return route.slice(1).reduce((sum, cell) => sum + this._cellMoveCost(cell), 0);
  }

  /** 计算当前清洁进度。 */
  _cleanRate() {
    return this._dirtyTotal() === 0 ? 1 : this.cleaned.size / this._dirtyTotal();
  }

  /** @returns {number} 当前关卡需要清理的总权重数量。 */
  _dirtyTotal() {
    return this.level.dirt.length + (this.level.stubborn || []).length;
  }

  /** 计算进入某格的移动消耗。 */
  _cellMoveCost(cell) {
    let cost = 1;
    if (this._hasCell(this.level.carpets, cell.x, cell.y)) cost += 1;
    if (this._hasCell(this.level.stubborn, cell.x, cell.y) && !this.cleaned.has(cellKey(cell))) cost += 1;
    return cost;
  }

  /** 判断数组中是否包含指定格。 */
  _hasCell(items = [], x, y) {
    return items.some((item) => item.x === x && item.y === y);
  }

  /** 返回数组中的指定格数据。 */
  _findCell(items = [], x, y) {
    return items.find((item) => item.x === x && item.y === y) || null;
  }

  /** 绘制顶部状态栏。 */
  _drawTopBar(ctx) {
    const top = PAGE_CONTENT_TOP;
    drawSoftCard(ctx, 16, top, this.width - 32, 88, 22);
    const contentX = 34;
    const contentW = this.width - 68;
    const metricGap = 18;
    const metricW = (contentW - metricGap) / 2;
    const cleanX = contentX;
    const batteryX = contentX + metricW + metricGap;
    const metricY = top + 46;
    ctx.save();
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`第 ${this.level.id} 关`, this.width / 2, top + 20);
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = THEME.text;
    ctx.fillText(`清洁度 ${Math.round(this._cleanRate() * 100)}%`, cleanX, metricY);
    drawProgressBar(ctx, cleanX, metricY + 14, metricW, 10, this._cleanRate(), THEME.blue);
    const batteryRate = this.battery / this.level.battery;
    ctx.fillStyle = batteryRate < 0.2 ? THEME.red : THEME.text;
    ctx.textAlign = 'left';
    ctx.fillText(`电量 ${this.battery}`, batteryX, metricY);
    drawProgressBar(ctx, batteryX, metricY + 14, metricW, 10, batteryRate, batteryRate < 0.2 ? THEME.red : THEME.mint);
    this.buttons.home = { x: 22, y: top + 10, w: 42, h: 28 };
    ctx.fillStyle = 'rgba(90, 62, 43, 0.10)';
    fillRoundRect(ctx, 22, top + 10, 42, 28, 14);
    ctx.fillStyle = THEME.text;
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('首页', 43, top + 25);
    ctx.restore();
  }

  /** 绘制房间棋盘。 */
  _drawBoard(ctx) {
    const b = this.board;
    drawSoftCard(ctx, b.x - 8, b.y - 8, b.w + 16, b.h + 16, 24);
    ctx.save();
    ctx.beginPath();
    fillRoundRect(ctx, b.x, b.y, b.w, b.h, 18);
    ctx.clip();
    ctx.fillStyle = THEME.wood;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    this._drawFloor(ctx);
    (this.level.carpets || []).forEach((carpet) => this._drawCarpet(ctx, carpet));
    this._drawCleanTiles(ctx);
    this.level.dirt.forEach((dirt, i) => this._drawDirt(ctx, dirt, i));
    (this.level.stubborn || []).forEach((dirt, i) => this._drawStubbornDirt(ctx, dirt, i));
    (this.level.chargers || []).forEach((charger) => this._drawCharger(ctx, charger));
    this.level.coins.forEach((coin) => this._drawCoin(ctx, coin));
    this.level.obstacles.forEach((obstacle) => this._drawObstacle(ctx, obstacle));
    this._drawRoute(ctx);
    const robotCenter = this._cellCenter(this.robotPos);
    drawRobot(ctx, robotCenter.x, robotCenter.y, b.cell * 0.34, this.executing ? 'focus' : 'happy', nowMs() / 240, this.getSelectedSkin());
    ctx.restore();

    ctx.save();
    ctx.fillStyle = THEME.text;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.message, this.width / 2, b.y + b.h + 34);
    ctx.restore();
  }

  /** 绘制地板线。 */
  _drawFloor(ctx) {
    const b = this.board;
    ctx.strokeStyle = 'rgba(154, 122, 86, 0.18)';
    ctx.lineWidth = 1;
    for (let y = 1; y < this.level.rows; y += 1) {
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + y * b.cell);
      ctx.lineTo(b.x + b.w, b.y + y * b.cell);
      ctx.stroke();
    }
    for (let x = 1; x < this.level.cols; x += 1) {
      ctx.beginPath();
      ctx.moveTo(b.x + x * b.cell, b.y);
      ctx.lineTo(b.x + x * b.cell, b.y + b.h);
      ctx.stroke();
    }
  }

  /** 绘制已清洁高光格。 */
  _drawCleanTiles(ctx) {
    this.cleaned.forEach((key) => {
      const [x, y] = key.split(',').map(Number);
      const px = this.board.x + x * this.board.cell;
      const py = this.board.y + y * this.board.cell;
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(px + 2, py + 2, this.board.cell - 4, this.board.cell - 4);
    });
  }

  /** 绘制灰尘和纸屑。 */
  _drawDirt(ctx, cell, index) {
    if (this.cleaned.has(cellKey(cell))) return;
    const c = this._cellCenter(cell);
    ctx.fillStyle = 'rgba(111, 84, 57, 0.44)';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(c.x + (detRand01(index * 29 + i) - 0.5) * 18, c.y + (detRand01(index * 31 + i) - 0.5) * 18, 2 + detRand01(index * 37 + i) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** 绘制顽固污渍，已经过一次时颜色变浅。 */
  _drawStubbornDirt(ctx, cell, index) {
    const key = cellKey(cell);
    if (this.cleaned.has(key)) return;
    const c = this._cellCenter(cell);
    const hit = this.stubbornHits[key] || 0;
    ctx.fillStyle = hit > 0 ? 'rgba(150, 112, 70, 0.38)' : 'rgba(96, 58, 34, 0.62)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, this.board.cell * 0.22, this.board.cell * 0.16, detRand01(index + 7) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.beginPath();
    ctx.arc(c.x - this.board.cell * 0.07, c.y - this.board.cell * 0.04, this.board.cell * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  /** 绘制地毯高耗电区域。 */
  _drawCarpet(ctx, cell) {
    const x = this.board.x + cell.x * this.board.cell + 3;
    const y = this.board.y + cell.y * this.board.cell + 3;
    ctx.fillStyle = 'rgba(255, 201, 74, 0.28)';
    fillRoundRect(ctx, x, y, this.board.cell - 6, this.board.cell - 6, 8);
  }

  /** 绘制一次性充电桩。 */
  _drawCharger(ctx, cell) {
    const key = cellKey(cell);
    if (this.usedChargers.has(key)) return;
    const c = this._cellCenter(cell);
    ctx.fillStyle = 'rgba(85, 175, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, this.board.cell * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = THEME.blue;
    ctx.font = `bold ${Math.round(this.board.cell * 0.28)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', c.x, c.y + 1);
  }

  /** 绘制金币。 */
  _drawCoin(ctx, cell) {
    if (this.collectedCoins.has(cellKey(cell))) return;
    const c = this._cellCenter(cell);
    drawCoinIcon(ctx, c.x, c.y, this.board.cell * 0.2);
  }

  /** 绘制家具障碍。 */
  _drawObstacle(ctx, obstacle) {
    const x = this.board.x + obstacle.x * this.board.cell + 4;
    const y = this.board.y + obstacle.y * this.board.cell + 4;
    const w = obstacle.w * this.board.cell - 8;
    const h = obstacle.h * this.board.cell - 8;
    ctx.fillStyle = obstacle.type === 'sofa' ? '#8FD1C3' : '#C9955C';
    fillRoundRect(ctx, x, y, w, h, 14);
    ctx.strokeStyle = 'rgba(90, 62, 43, 0.24)';
    ctx.lineWidth = 2;
    strokeRoundRect(ctx, x, y, w, h, 14);
  }

  /** 绘制路线预览。 */
  _drawRoute(ctx) {
    if (this.route.length <= 1) return;
    const cost = this._routeCost(this.route);
    const isOverBattery = cost > this.battery;
    ctx.lineWidth = Math.max(6, this.board.cell * 0.13);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const hasHighCost = this.route.some((cell) => this._cellMoveCost(cell) > 1);
    ctx.strokeStyle = isOverBattery ? THEME.red : hasHighCost ? THEME.gold : THEME.mint;
    ctx.beginPath();
    this.route.forEach((cell, i) => {
      const c = this._cellCenter(cell);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    this.route.forEach((cell) => {
      const c = this._cellCenter(cell);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /** 绘制底部工具按钮。 */
  _drawTools(ctx) {
    const y = this.safeBottom - 94;
    const size = 70;
    const gap = (this.width - size * 3) / 4;
    const tools = [
      { key: 'undo', label: '撤销', color: THEME.gold },
      { key: 'hint', label: '提示', color: THEME.blue },
      { key: 'cleaner', label: '清洁剂', color: THEME.mint },
    ];
    ctx.save();
    tools.forEach((tool, i) => {
      const x = gap + i * (size + gap);
      this.buttons[tool.key] = { x, y, w: size, h: size };
      drawSoftCard(ctx, x, y, size, size, 20);
      ctx.fillStyle = tool.color;
      fillRoundRect(ctx, x + 14, y + 10, size - 28, 32, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i === 0 ? '↺' : i === 1 ? '?' : '喷', x + size / 2, y + 27);
      ctx.fillStyle = THEME.text;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(tool.label, x + size / 2, y + 56);
    });
    ctx.restore();
  }
}
