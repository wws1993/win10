import { createGameImage } from '../imageAssets';
import { THEME, drawUnifiedPaperBg, drawSoftCard, fillRoundRect, strokeRoundRect } from '../uiTheme';

/** 出拳：0 石头 1 剪刀 2 布；胜负链 石头>剪刀>布>石头 */
const RPS_ROCK = 0;
const RPS_SCISSORS = 1;
const RPS_PAPER = 2;

/** @type {readonly string[]} */
const RPS_LABELS = ['石头', '剪刀', '布'];
/** 需击败的 NPC 数量（对应 images/npc1.png … npc10.png） */
const WIN_TARGET = 10;
/** NPC 立绘路径，与序号一一对应 */
const NPC_IMAGE_PATHS = Array.from({ length: WIN_TARGET }, (_, i) => `images/npc${i + 1}.png`);
/** 与 npc 图片序号对应的展示名 */
const NPC_DISPLAY_NAMES = [
  '阿闪', '豆丁', '团团', '皮皮', '糯糯', '小栗', '阿呆', '糖糖', '毛毛', '星仔',
];
/** 与 npc 序号对应的短人设，用于卡片底部一行 */
const NPC_TRAITS = [
  '出拳很快', '喜欢犹豫', '表情丰富', '爱耍小聪明', '慢热型', '稳扎稳打', '随机应变', '爱用套路', '直觉派', '冷静型',
];
/** 与 npc 序号对应的出拳策略 */
const NPC_STRATEGY_KEYS = [
  'honest', 'hesitant', 'tell', 'bluff', 'warmup', 'steady', 'adaptive', 'pattern', 'instinct', 'calm',
];

/** 文案主色（与 {@link THEME} 一致） */
const COLOR_TEXT = THEME.text;
/** 次级文案 */
const COLOR_MUTED = THEME.textMuted;
/** NPC 性格色 */
const COLOR_TRAIT = 'rgba(44,36,30,0.72)';
/** 局前预告条背景 */
const COLOR_HINT_BG = 'rgba(82, 168, 184, 0.18)';
/** 局前预告条描边 */
const COLOR_HINT_STROKE = THEME.strokeTeal;
/** 预告关键字色 */
const COLOR_HINT_ACCENT = THEME.accentTealStroke;
/** 进度条底 */
const COLOR_BAR_BG = 'rgba(78, 98, 108, 0.82)';
/** 进度条填充 */
const COLOR_BAR_FILL = THEME.accentTeal;
/** 选择圆按钮描边 */
const COLOR_CHOICE_STROKE = 'rgba(100, 145, 158, 0.75)';
/** 红色手套主色 */
const COLOR_GLOVE = '#FF6650';
/** 红色手套阴影 */
const COLOR_GLOVE_SHADE = '#D94738';

/** 揭晓阶段反馈文案 */
const FEEDBACK_LINES = {
  win: ['居然被你看穿了！', '哼，这局算你厉害。', '又让你拿下一城！'],
  draw: ['居然打平了，再来可没这么稳。', '平局也算你挑战失败哦。', '这次没分出胜负，但你也没赢。'],
  lose: ['哈哈，你果然被我带偏了！', '我就知道你会信我的话。', '再练练吧，这局我拿下了！'],
};

/**
 * @param {number} player 玩家 0石头 1剪刀 2布
 * @param {number} npc 对手同编码
 * @returns {-1 | 0 | 1} 玩家视角：负为输，0 平，1 赢；链为 石头>剪刀>布>石头，故玩家胜当且仅当 (player-npc+3)%3===2
 */
function compareRps(player, npc) {
  if (player === npc) return 0;
  if ((player - npc + 3) % 3 === 2) return 1;
  return -1;
}

/**
 * 返回“能打赢 target 的拳”。
 * 猜拳编码按 石头(0) -> 剪刀(1) -> 布(2) -> 石头 循环。
 * 依据 compareRps 的胜负定义，能赢 target 的拳总是 `(target + 2) % 3`。
 * @param {number} target
 * @returns {number}
 */
function getWinningMove(target) {
  return (target + 2) % 3;
}

/**
 * 返回“会被 target 打赢的拳”。
 * 同一循环下，target 的顺时针下一位就是会输给它的拳，即 `(target + 1) % 3`。
 * @param {number} target
 * @returns {number}
 */
function getLosingMove(target) {
  return (target + 1) % 3;
}

/**
 * 根据 NPC 性格生成本局“预告拳”和“真实拳”。
 * 这里的核心是：先给玩家一个明确预告，再按性格决定要不要兑现、虚晃或临场变招。
 * @param {number} npcIndex
 * @param {{ defeatedCount: number }} context
 * @returns {{ planned: number; actual: number }}
 */
function buildNpcRoundPlan(npcIndex, context) {
  const planned = Math.floor(Math.random() * 3);
  const strategyKey = NPC_STRATEGY_KEYS[npcIndex] || 'honest';
  const progress = context.defeatedCount / WIN_TARGET;

  switch (strategyKey) {
    case 'honest':
      /** 诚实型：预告什么就出什么。 */
      return { planned, actual: planned };
    case 'hesitant': {
      /** 犹豫型：多数会按预告出拳，但也可能临场改主意。 */
      const actual = Math.random() < 0.62
        ? planned
        : Math.random() < 0.5
          ? getWinningMove(planned)
          : getLosingMove(planned);
      return { planned, actual };
    }
    case 'tell': {
      /** 表情容易暴露思路，所以大部分时候预告可信。 */
      const actual = Math.random() < 0.82 ? planned : getLosingMove(planned);
      return { planned, actual };
    }
    case 'bluff':
      /** 小聪明型：故意报一个拳，真实出能反抓“照提示反制”的拳。 */
      return { planned, actual: getLosingMove(planned) };
    case 'warmup':
      /** 慢热型：前期更老实，局势变紧后才开始虚晃。 */
      return { planned, actual: progress < 0.45 ? planned : getLosingMove(planned) };
    case 'steady':
      /** 稳扎稳打型：几乎都兑现预告，只保留少量扰动避免太单调。 */
      return { planned, actual: Math.random() < 0.88 ? planned : getWinningMove(planned) };
    case 'adaptive':
      /** 随机应变型：前期真实，中期掺杂虚招，后期更偏向反制玩家。 */
      if (progress < 0.34) return { planned, actual: planned };
      if (progress < 0.67) {
        const actual = Math.random() < 0.55 ? planned : getLosingMove(planned);
        return { planned, actual };
      }
      return { planned, actual: Math.random() < 0.7 ? getLosingMove(planned) : getWinningMove(planned) };
    case 'pattern': {
      /** 套路型：按挑战进度三拍子循环，方便玩家在多局里识别模式。 */
      const cycle = context.defeatedCount % 3;
      if (cycle === 0) return { planned, actual: planned };
      if (cycle === 1) return { planned, actual: getLosingMove(planned) };
      return { planned, actual: getWinningMove(planned) };
    }
    case 'instinct': {
      /** 直觉型：没有稳定逻辑，三种关系近似均匀。 */
      const roll = Math.random();
      if (roll < 0.34) return { planned, actual: planned };
      if (roll < 0.67) return { planned, actual: getLosingMove(planned) };
      return { planned, actual: getWinningMove(planned) };
    }
    case 'calm':
      /** 冷静型：偏好用虚招抓人，但不会每次都虚张声势。 */
      return { planned, actual: Math.random() < 0.58 ? getLosingMove(planned) : planned };
    default:
      return { planned, actual: planned };
  }
}

/** 小人占位：与设计稿中间的玩家简笔头像保持一致。 */
function drawPlayerStick(ctx, cx, top, scale) {
  ctx.save();
  ctx.translate(cx, top);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#31484F';
  ctx.lineWidth = 2.2 * scale;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 7 * scale, 7 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8FD4D8';
  fillRoundRect(ctx, -8 * scale, 18 * scale, 16 * scale, 23 * scale, 5 * scale);
  ctx.strokeStyle = '#31484F';
  strokeRoundRect(ctx, -8 * scale, 18 * scale, 16 * scale, 23 * scale, 5 * scale);
  ctx.beginPath();
  ctx.moveTo(-10 * scale, 24 * scale);
  ctx.lineTo(-18 * scale, 32 * scale);
  ctx.moveTo(10 * scale, 24 * scale);
  ctx.lineTo(18 * scale, 32 * scale);
  ctx.moveTo(-3 * scale, 41 * scale);
  ctx.lineTo(-8 * scale, 58 * scale);
  ctx.moveTo(3 * scale, 41 * scale);
  ctx.lineTo(8 * scale, 58 * scale);
  ctx.stroke();
  ctx.restore();
}

/**
 * 底部操作区内层白底路径：顶边水平段在 y=topY，中间以上凸半圆包住小人头部；其余为圆角矩形。
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} topY 左右平顶与圆弧相接的基准 y（画布坐标，向下为正）
 * @param {number} w
 * @param {number} h 从 topY 到底边的矩形高度（不含向上凸出部分）
 * @param {number} r 底角与侧角圆角半径
 * @param {number} notchCx 凸起圆心 x，与小人头水平对齐
 * @param {number} notchR 凸起半径，略大于头部半径
 */
function pathInnerPanelWithHeadNotch(ctx, x, topY, w, h, r, notchCx, notchR) {
  const rr = Math.min(r, w / 2, h / 2);
  const x0 = x;
  const x1 = x + w;
  const y0 = topY;
  const y1 = topY + h;
  const leftIn = x0 + rr;
  const rightIn = x1 - rr;
  const nL = Math.max(leftIn, notchCx - notchR);
  const nR = Math.min(rightIn, notchCx + notchR);
  ctx.beginPath();
  ctx.moveTo(leftIn, y0);
  if (nL > leftIn) ctx.lineTo(nL, y0);
  if (nR > nL && notchR > 0.5) ctx.arc(notchCx, y0, notchR, Math.PI, 0, false);
  if (rightIn > nR) ctx.lineTo(rightIn, y0);
  ctx.arcTo(x1, y0, x1, y1, rr);
  ctx.arcTo(x1, y1, x0, y1, rr);
  ctx.arcTo(x0, y1, x0, y0, rr);
  ctx.arcTo(x0, y0, leftIn, y0, rr);
  ctx.closePath();
}

/** 红拳套主体：石头与剪刀都基于此图形绘制。 */
function drawGloveBase(ctx, cx, cy, size) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = COLOR_GLOVE_SHADE;
  fillRoundRect(ctx, -0.46 * s, 0.08 * s, 0.92 * s, 0.44 * s, 0.18 * s);
  fillRoundRect(ctx, -0.19 * s, 0.45 * s, 0.38 * s, 0.16 * s, 0.08 * s);
  ctx.fillStyle = COLOR_GLOVE;
  fillRoundRect(ctx, -0.42 * s, -0.04 * s, 0.84 * s, 0.46 * s, 0.18 * s);
  fillRoundRect(ctx, -0.16 * s, 0.34 * s, 0.32 * s, 0.18 * s, 0.08 * s);
  for (let i = 0; i < 4; i += 1) {
    const x = (-0.28 + i * 0.18) * s;
    fillRoundRect(ctx, x, -0.25 * s, 0.16 * s, 0.3 * s, 0.08 * s);
  }
  ctx.strokeStyle = '#7E3024';
  ctx.lineWidth = Math.max(1, s * 0.035);
  strokeRoundRect(ctx, -0.42 * s, -0.04 * s, 0.84 * s, 0.46 * s, 0.18 * s);
  ctx.beginPath();
  ctx.arc(0.12 * s, -0.01 * s, 0.12 * s, Math.PI * 1.15, Math.PI * 0.25, true);
  ctx.stroke();
  ctx.restore();
}

/** 石头：直接用拳套形。 */
function drawRockIcon(ctx, cx, cy, size) {
  drawGloveBase(ctx, cx, cy, size);
}

/** 剪刀：在拳套上叠加白色剪刀，保留设计稿的“拳套+道具”趣味感。 */
function drawScissorsIcon(ctx, cx, cy, size) {
  drawGloveBase(ctx, cx, cy, size);
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath();
  ctx.arc(-0.02 * s, 0.08 * s, 0.08 * s, 0, Math.PI * 2);
  ctx.arc(0.16 * s, 0.16 * s, 0.08 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.04 * s, 0.1 * s);
  ctx.lineTo(0.34 * s, -0.18 * s);
  ctx.moveTo(0.1 * s, 0.2 * s);
  ctx.lineTo(0.4 * s, 0.02 * s);
  ctx.stroke();
  ctx.restore();
}

/** 布：用张开的掌面替代拳套，强调与另外两枚按钮差异。 */
function drawPaperIcon(ctx, cx, cy, size) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = COLOR_GLOVE_SHADE;
  fillRoundRect(ctx, -0.22 * s, 0.26 * s, 0.44 * s, 0.24 * s, 0.08 * s);
  ctx.fillStyle = COLOR_GLOVE;
  fillRoundRect(ctx, -0.28 * s, -0.02 * s, 0.56 * s, 0.42 * s, 0.16 * s);
  for (let i = 0; i < 4; i += 1) {
    const x = (-0.26 + i * 0.14) * s;
    fillRoundRect(ctx, x, -0.34 * s, 0.11 * s, 0.38 * s, 0.06 * s);
  }
  ctx.strokeStyle = '#7E3024';
  ctx.lineWidth = Math.max(1, s * 0.035);
  strokeRoundRect(ctx, -0.28 * s, -0.02 * s, 0.56 * s, 0.42 * s, 0.16 * s);
  ctx.beginPath();
  ctx.moveTo(-0.13 * s, 0.05 * s);
  ctx.lineTo(-0.13 * s, 0.26 * s);
  ctx.moveTo(0, 0.02 * s);
  ctx.lineTo(0, 0.28 * s);
  ctx.moveTo(0.13 * s, 0.05 * s);
  ctx.lineTo(0.13 * s, 0.26 * s);
  ctx.stroke();
  ctx.restore();
}

/** 返回箭头：与设计稿左上角黑色细箭头一致。 */
function drawBackArrow(ctx, x, y, size) {
  ctx.save();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = Math.max(2.6, size * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.72, y);
  ctx.lineTo(x, y + size * 0.5);
  ctx.lineTo(x + size * 0.72, y + size);
  ctx.stroke();
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
 */
function wrapTextLines(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (let i = 0; i < text.length; i += 1) {
    const next = line + text[i];
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = text[i];
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * @param {readonly string[]} list
 * @returns {string}
 */
function pickOne(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number; y: number; w: number; h: number }} r
 * @param {string} title
 * @param {string} value
 * @param {string} fill
 */
function drawRevealBadge(ctx, r, title, value, fill) {
  ctx.save();
  ctx.fillStyle = fill;
  fillRoundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(title, r.x + r.w / 2, r.y + 6);
  ctx.font = 'bold 16px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, r.x + r.w / 2, r.y + r.h - 12);
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function drawSpeechTail(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x + w * 0.18, y + h - 3);
  ctx.lineTo(x + w * 0.1, y + h + 12);
  ctx.lineTo(x + w * 0.24, y + h + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** 绘制柔和径向光晕，给主要卡片和操作区增加聚焦感。 
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} rx
 * @param {number} ry
 * @param {string} color
 */
function drawSoftGlow(ctx, cx, cy, rx, ry, color) {
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 绘制渐变胶囊标签，用于卡片顶部身份标签与操作区标题。 
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {string} text
 * @param {{ top: string; bottom: string; stroke: string; text: string }} style
 */
function drawGradientPill(ctx, x, y, w, h, text, style) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, style.top);
  g.addColorStop(1, style.bottom);
  ctx.fillStyle = 'rgba(170, 136, 98, 0.14)';
  fillRoundRect(ctx, x, y + 3, w, h, h / 2);
  ctx.fillStyle = g;
  fillRoundRect(ctx, x, y, w, h, h / 2);
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = 1.5;
  strokeRoundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = style.text;
  ctx.font = `bold ${Math.min(h * 0.52, 13)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2);
  ctx.restore();
}

/** 猜拳对战主场景：保留玩法状态机，视觉按设计稿重构。 */
export default class GameScene {
  /**
   * @param {object} opts
   * @param {number} opts.width
   * @param {number} opts.height
   * @param {number} opts.safeTop
   * @param {number} opts.safeBottom
   * @param {object} [opts.handlers]
   * @param {(durationSec: number) => void} [opts.handlers.onVictory]
   * @param {(defeatedCount: number, npcIndex: number, outcomeType: 'draw' | 'lose', durationSec: number) => void} [opts.handlers.onDefeat] 本局已击败数（不含当前败局）；npcIndex 为击败你时的对手 0..9；outcomeType 表示平局判负或直接落败
   * @param {() => void} [opts.handlers.onExitToHome]
   */
  constructor(opts) {
    this.width = opts.width;
    this.height = opts.height;
    this.safeTop = opts.safeTop;
    this.safeBottom = opts.safeBottom;
    this.handlers = opts.handlers || {};
    /** 本局已击败过的 NPC 索引 0..9 */
    this.beatenNpcs = new Set();
    /** 当前对阵的 NPC 索引 0..9 */
    this.currentNpcIndex = 0;
    /** `announce` 锁定，`pick` 可点，`reveal` 揭晓 */
    this.phase = 'announce';
    /** 本局对手对外展示的预告拳。 */
    this.npcPlanned = 0;
    /** NPC 本局真实出拳，可与预告拳不同。 */
    this.npcActual = null;
    /** 玩家选择 */
    this.playerChoice = null;
    /** 锁定结束时刻 */
    this.lockedUntil = 0;
    /** 揭晓结束时刻 */
    this.revealUntil = 0;
    /** 揭晓反馈文案 */
    this.resultLine = '';
    /** @type {{ rock: { x: number; y: number; w: number; h: number }; sci: { x: number; y: number; w: number; h: number }; paper: { x: number; y: number; w: number; h: number }; npcCard: { x: number; y: number; w: number; h: number }; progress: { x: number; y: number; w: number; h: number }; actionCard: { x: number; y: number; w: number; h: number }; avatar: { x: number; y: number; scale: number }; tipY: number; innerPanel: { x: number; topY: number; w: number; h: number; cornerR: number; notchCx: number; notchR: number }; portraitClip: { x: number; y: number; w: number; h: number }; npcHintY: number } | null} */
    this._layoutData = null;
    /** 各 NPC 立绘，与 {@link NPC_IMAGE_PATHS} 同序 */
    this._npcImages = NPC_IMAGE_PATHS.map((src) => createGameImage(src));
    /** 石头手势图片。 */
    this._imgRock = createGameImage('images/gesture-rock.png');
    /** 剪刀手势图片。 */
    this._imgScissors = createGameImage('images/gesture-scissors.png');
    /** 布手势图片。 */
    this._imgPaper = createGameImage('images/gesture-paper.png');
    /** 本次挑战开始时间戳（毫秒）。 */
    this._sessionStartAt = Date.now();
  }

  /** 新开一局挑战：清空击败记录，随机首位对手并进入第一轮。 */
  reset() {
    this._sessionStartAt = Date.now();
    this.beatenNpcs.clear();
    this.currentNpcIndex = this._pickRandomUnbeatenNpcIndex();
    this._startRound();
  }

  /** @returns {number} 本次挑战累计耗时（秒，向上取整）。 */
  _getSessionDurationSec() {
    return Math.max(1, Math.ceil((Date.now() - this._sessionStartAt) / 1000));
  }

  /** @returns {number} 从未击败的 NPC 中均匀随机一个索引 */
  _pickRandomUnbeatenNpcIndex() {
    const avail = [];
    for (let i = 0; i < WIN_TARGET; i += 1) {
      if (!this.beatenNpcs.has(i)) avail.push(i);
    }
    return avail[Math.floor(Math.random() * avail.length)];
  }

  /** 进入下一回合：按当前对手性格生成预告出拳与真实出拳，并锁定一小段时间。 */
  _startRound() {
    this.phase = 'announce';
    const roundPlan = buildNpcRoundPlan(this.currentNpcIndex, { defeatedCount: this.beatenNpcs.size });
    this.npcPlanned = roundPlan.planned;
    this.npcActual = roundPlan.actual;
    console.log(
      `[GameScene] 回合开始，对手=${NPC_DISPLAY_NAMES[this.currentNpcIndex] || `对手${this.currentNpcIndex + 1}`}，实际出拳=${RPS_LABELS[this.npcActual]}`,
    );
    this.playerChoice = null;
    this.resultLine = '';
    this.lockedUntil = Date.now() + 900;
    this.revealUntil = 0;
  }

  /**
   * 每帧推进阶段：announce 到时可点；reveal 到时结算。
   * @param {number} now
   */
  _tick(now) {
    if (this.phase === 'announce' && now >= this.lockedUntil) {
      this.phase = 'pick';
    }
    if (this.phase === 'reveal' && now >= this.revealUntil) {
      this._applyRoundOutcome();
    }
  }

  /** 平局或输则本局结束；赢则记入当前 NPC，10 位全部击败则通关。 */
  _applyRoundOutcome() {
    const p = this.playerChoice;
    const n = this.npcActual;
    if (p === null || n === null) return;
    const cmp = compareRps(p, n);
    if (cmp <= 0) {
      if (this.handlers.onDefeat) {
        this.handlers.onDefeat(
          this.beatenNpcs.size,
          this.currentNpcIndex,
          cmp === 0 ? 'draw' : 'lose',
          this._getSessionDurationSec(),
        );
      }
      return;
    }
    this.beatenNpcs.add(this.currentNpcIndex);
    if (this.beatenNpcs.size >= WIN_TARGET) {
      if (this.handlers.onVictory) this.handlers.onVictory(this._getSessionDurationSec());
      return;
    }
    this.currentNpcIndex = this._pickRandomUnbeatenNpcIndex();
    this._startRound();
  }

  /** 根据胜负挑一条反馈，避免每局都重复。 */
  _feedbackFromCompare(cmp) {
    if (cmp > 0) return `你赢了，${pickOne(FEEDBACK_LINES.win)}`;
    if (cmp === 0) return `平局，${pickOne(FEEDBACK_LINES.draw)}`;
    return `你输了，${pickOne(FEEDBACK_LINES.lose)}`;
  }

  /** 按设计稿计算：上方 NPC 卡片，中部进度条，下方大白卡与三枚圆形按钮。 */
  _layout() {
    const w = this.width;
    const safeTop = this.safeTop;
    const safeBottom = this.safeBottom;
    const safeH = safeBottom - safeTop;

    /** 对手卡略加高，给头像和标签更多呼吸空间。 */
    const npcCardH = Math.min(232, safeH * 0.272);
    const progressH = 30;
    /** 底部操作区加高，避免三枚手势与底文拥挤 */
    let actionCardH = Math.max(226, Math.min(232, safeH * 0.256));
    /** 对手卡到进度条的距离略收紧，形成更完整的上半区。 */
    const gapNpcToProgress = 16;
    const fixedStackH = npcCardH + gapNpcToProgress + progressH + actionCardH;
    /** 底部额外预留空白，让操作卡不要贴底。 */
    const bottomPad = Math.max(18, safeH * 0.045);
    let slack = safeH - fixedStackH - bottomPad;
    if (slack < 16) {
      actionCardH = Math.max(214, actionCardH + slack - 16);
      slack = safeH - (npcCardH + gapNpcToProgress + progressH + actionCardH) - bottomPad;
    }
    const topPad = Math.max(8, slack * 0.31);
    const middlePad = Math.max(12, slack - topPad);
    const npcCard = {
      x: w * 0.15,
      y: safeTop + topPad,
      w: w * 0.7,
      h: npcCardH,
    };
    const progress = {
      x: npcCard.x,
      y: npcCard.y + npcCard.h + gapNpcToProgress,
      w: npcCard.w,
      h: progressH,
    };
    const actionCardY = progress.y + progress.h + middlePad;
    const actionCard = {
      x: w * 0.05,
      y: actionCardY,
      w: w * 0.9,
      h: actionCardH,
    };
    const avatar = {
      x: w / 2,
      y: actionCard.y - 10,
      scale: Math.min(0.88, w / 430),
    };
    const innerPad = 16;
    const innerX = actionCard.x + innerPad;
    const innerW = actionCard.w - innerPad * 2;
    const innerTop = avatar.y + 15 * avatar.scale;
    const innerBottomPad = 24;
    const innerH = Math.max(86, actionCard.y + actionCard.h - innerBottomPad - innerTop);
    const notchR = Math.min(36, Math.max(22, 7 * avatar.scale + 10));
    const choiceGap = actionCard.w * 0.035;
    const sidePad = 20;
    const choiceW = (actionCard.w - sidePad * 2 - choiceGap * 2) / 3;
    const choiceH = 90;
    const tipY = innerTop + innerH - 14;
    const choiceY = actionCard.y + 72;
    const rock = { x: actionCard.x + sidePad, y: choiceY, w: choiceW, h: choiceH };
    const sci = { x: rock.x + choiceW + choiceGap, y: choiceY, w: choiceW, h: rock.h };
    const paper = { x: sci.x + choiceW + choiceGap, y: choiceY, w: choiceW, h: rock.h };
    const innerPanel = {
      x: innerX,
      topY: innerTop,
      w: innerW,
      h: innerH,
      cornerR: 22,
      notchCx: avatar.x,
      notchR,
    };
    const npcHintY = npcCard.y + npcCard.h - 68;
    const portraitClip = {
      x: npcCard.x + 14,
      y: npcCard.y + 38,
      w: npcCard.w - 28,
      h: Math.max(52, npcHintY - 10 - (npcCard.y + 38)),
    };
    this._layoutData = {
      rock,
      sci,
      paper,
      npcCard,
      progress,
      actionCard,
      avatar,
      tipY,
      innerPanel,
      portraitClip,
      npcHintY,
    };
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    const now = Date.now();
    this._tick(now);
    this._layout();
    const hit = this._layoutData;
    if (!hit) return;
    const w = this.width;

    drawUnifiedPaperBg(ctx, this.width, this.height);
    drawSoftGlow(ctx, w / 2, hit.npcCard.y + hit.npcCard.h * 0.38, hit.npcCard.w * 0.34, hit.npcCard.h * 0.3, 'rgba(255, 241, 208, 0.82)');
    drawSoftGlow(ctx, w / 2, hit.actionCard.y + hit.actionCard.h * 0.34, hit.actionCard.w * 0.38, hit.actionCard.h * 0.24, 'rgba(255, 250, 240, 0.72)');

    drawSoftCard(ctx, hit.npcCard.x, hit.npcCard.y, hit.npcCard.w, hit.npcCard.h, 28, 9, 3.5);
    ctx.save();
    const npcTopGloss = ctx.createLinearGradient(hit.npcCard.x, hit.npcCard.y, hit.npcCard.x, hit.npcCard.y + hit.npcCard.h * 0.5);
    npcTopGloss.addColorStop(0, 'rgba(255,255,255,0.72)');
    npcTopGloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = npcTopGloss;
    fillRoundRect(ctx, hit.npcCard.x + 6, hit.npcCard.y + 6, hit.npcCard.w - 12, hit.npcCard.h * 0.44, 24);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(w / 2, hit.npcCard.y + hit.npcCard.h * 0.42, hit.npcCard.w * 0.23, 0, Math.PI * 2);
    ctx.fill();
    drawGradientPill(ctx, w / 2 - 42, hit.npcCard.y - 16, 84, 24, '对手', {
      top: '#FFFFFF',
      bottom: '#F3FBFD',
      stroke: 'rgba(124, 175, 186, 0.78)',
      text: COLOR_TEXT,
    });
    ctx.font = `bold ${Math.min(w * 0.055, 22)}px sans-serif`;
    ctx.textBaseline = 'top';
    const npcName = NPC_DISPLAY_NAMES[this.currentNpcIndex] || `对手${this.currentNpcIndex + 1}`;
    ctx.fillStyle = '#372A22';
    ctx.fillText(npcName, w / 2, hit.npcCard.y + 18);

    const drawImg = this._npcImages[this.currentNpcIndex];
    const pc = hit.portraitClip;
    if (drawImg && drawImg.width > 0 && drawImg.height > 0 && pc.h > 0) {
      const s0 = Math.min(pc.w / drawImg.width, pc.h / drawImg.height, 1);
      /** 在裁剪区内按「适配尺寸」再放大 50%，居中裁剪 */
      const s = s0 * 1.5;
      const dw = drawImg.width * s;
      const dh = drawImg.height * s;
      drawSoftGlow(ctx, w / 2, pc.y + pc.h * 0.62, pc.w * 0.2, pc.h * 0.18, 'rgba(117, 195, 203, 0.22)');
      ctx.save();
      ctx.beginPath();
      ctx.rect(pc.x, pc.y, pc.w, pc.h);
      ctx.clip();
      ctx.drawImage(drawImg, pc.x + (pc.w - dw) / 2, pc.y + (pc.h - dh) / 2, dw, dh);
      ctx.restore();
    }

    const hintPadX = 14;
    const hintH = 36;
    const hintY = hit.npcHintY;
    const hintX = hit.npcCard.x + hintPadX;
    const hintW = hit.npcCard.w - hintPadX * 2;
    const hintGrad = ctx.createLinearGradient(hintX, hintY, hintX, hintY + hintH);
    hintGrad.addColorStop(0, 'rgba(219, 241, 246, 0.96)');
    hintGrad.addColorStop(1, 'rgba(207, 233, 239, 0.92)');
    ctx.fillStyle = hintGrad;
    fillRoundRect(ctx, hintX, hintY, hintW, hintH, hintH / 2);
    ctx.strokeStyle = COLOR_HINT_STROKE;
    ctx.lineWidth = 1.5;
    strokeRoundRect(ctx, hintX, hintY, hintW, hintH, hintH / 2);
    ctx.fillStyle = 'rgba(82, 168, 184, 0.16)';
    ctx.beginPath();
    ctx.arc(hintX + 16, hintY + hintH / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    const plannedLabel = RPS_LABELS[this.npcPlanned];
    const hintPrefix = '本局对手将出「';
    const hintSuffix = '」';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `${Math.min(w * 0.032, 13)}px sans-serif`;
    const wPre = ctx.measureText(hintPrefix).width;
    ctx.font = `bold ${Math.min(w * 0.036, 15)}px sans-serif`;
    const wMid = ctx.measureText(plannedLabel).width;
    ctx.font = `${Math.min(w * 0.032, 13)}px sans-serif`;
    const wSuf = ctx.measureText(hintSuffix).width;
    let xRun = w / 2 - (wPre + wMid + wSuf) / 2;
    const hintMidY = hintY + hintH / 2;
    ctx.fillStyle = COLOR_TEXT;
    ctx.fillText(hintPrefix, xRun, hintMidY);
    xRun += wPre;
    ctx.fillStyle = COLOR_HINT_ACCENT;
    ctx.font = `bold ${Math.min(w * 0.036, 15)}px sans-serif`;
    ctx.fillText(plannedLabel, xRun, hintMidY);
    xRun += wMid;
    ctx.fillStyle = COLOR_TEXT;
    ctx.font = `${Math.min(w * 0.032, 13)}px sans-serif`;
    ctx.fillText(hintSuffix, xRun, hintMidY);

    const traitLine = NPC_TRAITS[this.currentNpcIndex] || '等你来战';
    const traitFont = Math.min(w * 0.032, 12);
    ctx.font = `${traitFont}px sans-serif`;
    const traitW = Math.min(hit.npcCard.w * 0.42, Math.max(82, ctx.measureText(traitLine).width + 26));
    const traitH = 22;
    const traitX = w / 2 - traitW / 2;
    const traitY = hit.npcCard.y + hit.npcCard.h - 26;
    ctx.fillStyle = 'rgba(255, 247, 232, 0.98)';
    fillRoundRect(ctx, traitX, traitY, traitW, traitH, traitH / 2);
    ctx.strokeStyle = 'rgba(216, 189, 153, 0.88)';
    ctx.lineWidth = 1;
    strokeRoundRect(ctx, traitX, traitY, traitW, traitH, traitH / 2);
    ctx.fillStyle = COLOR_TRAIT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(traitLine, w / 2, traitY + traitH / 2);

    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    fillRoundRect(ctx, hit.progress.x - 3, hit.progress.y - 3, hit.progress.w + 6, hit.progress.h + 6, hit.progress.h / 2 + 3);
    ctx.fillStyle = COLOR_BAR_BG;
    fillRoundRect(ctx, hit.progress.x, hit.progress.y, hit.progress.w, hit.progress.h, hit.progress.h / 2);
    const barInset = 3;
    const fillW = (hit.progress.w - barInset * 2) * (this.beatenNpcs.size / WIN_TARGET);
    if (fillW > 0) {
      const barFill = ctx.createLinearGradient(hit.progress.x, hit.progress.y, hit.progress.x + hit.progress.w, hit.progress.y);
      barFill.addColorStop(0, '#67CDD2');
      barFill.addColorStop(1, '#4FAEBC');
      ctx.fillStyle = barFill;
      fillRoundRect(
        ctx,
        hit.progress.x + barInset,
        hit.progress.y + barInset,
        Math.max(hit.progress.h * 0.9, fillW),
        hit.progress.h - barInset * 2,
        hit.progress.h / 2,
      );
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      fillRoundRect(
        ctx,
        hit.progress.x + barInset + 2,
        hit.progress.y + barInset + 2,
        Math.max(0, Math.min(fillW - 4, hit.progress.w * 0.62)),
        Math.max(4, (hit.progress.h - barInset * 2) * 0.34),
        hit.progress.h / 2,
      );
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.min(w * 0.045, 18)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`已击败对手：${this.beatenNpcs.size}/${WIN_TARGET}`, w / 2, hit.progress.y + hit.progress.h / 2 + 1);

    drawSoftCard(ctx, hit.actionCard.x, hit.actionCard.y, hit.actionCard.w, hit.actionCard.h, 30, 7, 3.5);
    const ip = hit.innerPanel;
    drawSoftGlow(ctx, hit.avatar.x, hit.actionCard.y + 48, hit.actionCard.w * 0.22, 26, 'rgba(140, 204, 210, 0.2)');
    pathInnerPanelWithHeadNotch(ctx, ip.x, ip.topY, ip.w, ip.h, ip.cornerR, ip.notchCx, ip.notchR);
    ctx.fillStyle = 'rgba(255,252,248,0.94)';
    ctx.fill();
    ctx.strokeStyle = THEME.strokeTeal;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    const innerGloss = ctx.createLinearGradient(ip.x, ip.topY, ip.x, ip.topY + ip.h * 0.42);
    innerGloss.addColorStop(0, 'rgba(255,255,255,0.74)');
    innerGloss.addColorStop(1, 'rgba(255,255,255,0)');
    pathInnerPanelWithHeadNotch(ctx, ip.x + 3, ip.topY + 3, ip.w - 6, ip.h - 6, Math.max(12, ip.cornerR - 3), ip.notchCx, Math.max(12, ip.notchR - 2));
    ctx.fillStyle = innerGloss;
    ctx.fill();
    ctx.restore();
    drawPlayerStick(ctx, hit.avatar.x, hit.avatar.y, hit.avatar.scale);
    ctx.fillStyle = 'rgba(112,170,183,0.16)';
    ctx.beginPath();
    ctx.ellipse(hit.avatar.x, hit.avatar.y + 58 * hit.avatar.scale, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawGradientPill(ctx, w / 2 - 56, hit.actionCard.y + 18, 112, 24, '你的出拳', {
      top: '#FFFFFF',
      bottom: '#F4FBFD',
      stroke: 'rgba(124, 175, 186, 0.72)',
      text: COLOR_TEXT,
    });

    if (this.phase === 'reveal' && this.resultLine) {
      ctx.fillStyle = '#8B4E2D';
      ctx.font = `${Math.min(w * 0.032, 13)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.resultLine, w / 2, hit.tipY);
    } else if (this.phase === 'announce') {
      ctx.fillStyle = COLOR_MUTED;
      ctx.font = `${Math.min(w * 0.03, 12)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('对手已亮招，稍后可选择你的出手', w / 2, hit.tipY);
    } else {
      ctx.fillStyle = COLOR_MUTED;
      ctx.font = `${Math.min(w * 0.03, 12)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('点击下方选择：石头 / 剪刀 / 布', w / 2, hit.tipY);
    }

    const canPick = this.phase === 'pick';
    const drawChoice = (r, label, iconType) => {
      const isSelected = this.playerChoice === iconType;
      const circleR = Math.min(r.w * 0.35, 48);
      const cx = r.x + r.w / 2;
      const labelY = r.y + r.h - 18;
      const cy = labelY - 14 - circleR;
      let img = this._imgRock;
      if (iconType === RPS_SCISSORS) img = this._imgScissors;
      else if (iconType === RPS_PAPER) img = this._imgPaper;
      ctx.fillStyle = 'rgba(112,170,183,0.12)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + circleR + 8, circleR * 0.95, circleR * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isSelected) {
        drawSoftGlow(ctx, cx, cy, circleR * 1.26, circleR * 1.1, 'rgba(250, 180, 98, 0.34)');
      }
      ctx.save();
      if (!canPick && this.phase !== 'reveal') ctx.globalAlpha = 0.45;
      const choiceGrad = ctx.createLinearGradient(cx, cy - circleR, cx, cy + circleR);
      choiceGrad.addColorStop(0, isSelected ? '#FFF6EB' : '#FFFFFF');
      choiceGrad.addColorStop(1, isSelected ? '#FDEAD8' : '#F6FBFC');
      ctx.fillStyle = choiceGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#F28B52' : COLOR_CHOICE_STROKE;
      ctx.lineWidth = isSelected ? 5 : 4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.54)';
      ctx.beginPath();
      ctx.arc(cx, cy - circleR * 0.28, circleR * 0.54, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(127,164,174,0.26)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, circleR - 7, 0, Math.PI * 2);
      ctx.stroke();
      if (img && img.width > 0 && img.height > 0) {
        const scale = Math.min((circleR * 1.45) / img.width, (circleR * 1.45) / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2 + 2, dw, dh);
      } else if (iconType === RPS_ROCK) drawRockIcon(ctx, cx, cy + 4, circleR * 1.22);
      else if (iconType === RPS_SCISSORS) drawScissorsIcon(ctx, cx, cy + 4, circleR * 1.22);
      else drawPaperIcon(ctx, cx, cy + 4, circleR * 1.16);
      ctx.restore();
      ctx.fillStyle = COLOR_TEXT;
      ctx.font = `bold ${Math.min(w * 0.043, 18)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, labelY);
      if (canPick) {
        ctx.fillStyle = isSelected ? '#C46B35' : 'rgba(74, 52, 40, 0.5)';
        ctx.font = `${Math.min(w * 0.024, 10)}px sans-serif`;
        ctx.fillText(isSelected ? '已选择' : '点击出拳', cx, labelY + 16);
      }
    };

    drawChoice(hit.rock, '石头', RPS_ROCK);
    drawChoice(hit.sci, '剪刀', RPS_SCISSORS);
    drawChoice(hit.paper, '布', RPS_PAPER);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {'rock' | 'sci' | 'paper' | null}
   */
  handleTouch(x, y) {
    this._layout();
    const hit = this._layoutData;
    if (!hit) return null;
    const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    if (this.phase !== 'pick') return null;

    let choice = null;
    let key = null;
    if (inside(hit.rock)) {
      choice = RPS_ROCK;
      key = 'rock';
    } else if (inside(hit.sci)) {
      choice = RPS_SCISSORS;
      key = 'sci';
    } else if (inside(hit.paper)) {
      choice = RPS_PAPER;
      key = 'paper';
    }
    if (choice === null || key === null) return null;

    this.playerChoice = choice;
    this.phase = 'reveal';
    this.revealUntil = Date.now() + 2000;
    const cmp = compareRps(this.playerChoice, this.npcActual);
    this.resultLine = this._feedbackFromCompare(cmp);
    return key;
  }
}
