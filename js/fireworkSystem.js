import { createGameImage } from './imageAssets';

/** 圆周角常量，避免重复写 `Math.PI * 2`。 */
const PI2 = Math.PI * 2;

/** 烟花自动播放的默认随机区域，按 9:16 竖屏界面上半区设计。 */
const DEFAULT_AUTO_REGION = {
  xMin: 0.06,
  xMax: 0.94,
  yMin: 0.08,
  yMax: 0.58,
};

/** 按 UI 暖色风格整理的候选色盘，随机时优先落在卡通休闲风的舒适区。 */
const FIREWORK_COLOR_GROUPS = [
  [32, 46, 58],
  [338, 350, 8],
  [196, 210, 224],
  [126, 138, 148],
  [272, 286, 300],
];

/** 将值裁剪到给定区间。 */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** 闭区间随机数。 */
function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

/** 从数组中随机取一项。 */
function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/** 线性插值。 */
function lerp(from, to, t) {
  return from + (to - from) * t;
}

/** 根据 HSLA 参数拼接颜色字符串。 */
function hsla(h, s, l, a) {
  const hue = ((h % 360) + 360) % 360;
  return `hsla(${hue} ${s}% ${l}% / ${a})`;
}

/** 微信小游戏原生 Canvas 烟花系统：支持指定坐标触发与自动批量庆祝播放。 */
export default class FireworkSystem {
  /**
   * @param {object} opts
   * @param {number} opts.width 画布宽度
   * @param {number} opts.height 画布高度
   * @param {string} [opts.particleImageSrc] 粒子贴图路径；留空时退化为原生发光圆点
   * @param {number} [opts.maxParticles] 最大粒子数，超过时会优先回收最旧粒子
   * @param {number} [opts.gravity] 垂直重力，加大后下坠更明显
   * @param {number} [opts.drag] 速度阻尼，越接近 1 减速越慢
   */
  constructor(opts) {
    this.width = opts.width;
    this.height = opts.height;
    /** 粒子总量上限，防止批量庆祝时无限增长。 */
    this.maxParticles = opts.maxParticles || 280;
    /** 重力常量，用于模拟礼花粒子逐渐下坠。 */
    this.gravity = opts.gravity || 168;
    /** 阻尼常量，用于模拟空气阻力带来的减速。 */
    this.drag = opts.drag || 0.982;
    /** 粒子列表；所有对象都会在生命周期结束后自动移除。 */
    this._particles = [];
    /** 自动烟花是否开启。 */
    this._autoEnabled = false;
    /** 自动烟花下一次触发倒计时。 */
    this._autoCountdown = 0;
    /** 自动烟花区域与节奏配置。 */
    this._autoOptions = {
      region: DEFAULT_AUTO_REGION,
      intervalMin: 0.24,
      intervalMax: 0.5,
      burstScaleMin: 0.84,
      burstScaleMax: 1.16,
    };
    /** 粒子贴图路径缓存；便于后续动态替换。 */
    this._particleImageSrc = '';
    /** 粒子贴图对象；微信小游戏中使用 `wx.createImage()` 创建。 */
    this._particleImage = null;
    /** 上一朵烟花使用的主色相；用于避免连续两朵颜色太接近。 */
    this._lastPaletteHue = null;
    this.setParticleImage(opts.particleImageSrc || '');
  }

  /**
   * 更新当前视口尺寸，横竖屏切换或重算布局时可复用同一实例。
   * @param {number} width
   * @param {number} height
   */
  setViewport(width, height) {
    this.width = width;
    this.height = height;
  }

  /**
   * 设置粒子贴图路径；传空字符串时会回退成原生发光圆粒子。
   * @param {string} src
   */
  setParticleImage(src) {
    this._particleImageSrc = src || '';
    this._particleImage = this._particleImageSrc ? createGameImage(this._particleImageSrc) : null;
  }

  /** 清空粒子并停止自动播放，供进入成功页时重置状态。 */
  reset() {
    this._particles.length = 0;
    this._autoEnabled = false;
    this._autoCountdown = 0;
    this._lastPaletteHue = null;
  }

  /**
   * 开始自动随机播放烟花，适合通关庆祝场景。
   * @param {object} [opts]
   * @param {{ xMin: number; xMax: number; yMin: number; yMax: number }} [opts.region]
   * @param {number} [opts.intervalMin]
   * @param {number} [opts.intervalMax]
   * @param {number} [opts.burstScaleMin]
   * @param {number} [opts.burstScaleMax]
   */
  startAutoBursts(opts = {}) {
    this._autoEnabled = true;
    this._autoOptions = {
      region: opts.region || this._autoOptions.region || DEFAULT_AUTO_REGION,
      intervalMin: opts.intervalMin || 0.24,
      intervalMax: opts.intervalMax || 0.5,
      burstScaleMin: opts.burstScaleMin || 0.84,
      burstScaleMax: opts.burstScaleMax || 1.16,
    };
    this._autoCountdown = randomBetween(this._autoOptions.intervalMin, this._autoOptions.intervalMax);
  }

  /** 停止自动播放烟花。 */
  stopAutoBursts() {
    this._autoEnabled = false;
    this._autoCountdown = 0;
  }

  /**
   * 在指定坐标触发一朵烟花。
   * @param {number} x 爆点中心 x
   * @param {number} y 爆点中心 y
   * @param {object} [opts]
   * @param {number} [opts.scale] 爆炸尺寸倍率
   * @param {number} [opts.scatter] 角度离散度倍率
   */
  trigger(x, y, opts = {}) {
    const shortSide = Math.min(this.width, this.height);
    const scale = opts.scale || 1;
    const scatter = opts.scatter || 1;
    /** 单朵烟花三层粒子配置：内层亮、中层饱满、外层轻盈。 */
    const layers = [
      { count: 14, speedMin: 112, speedMax: 168, sizeMin: shortSide * 0.016, sizeMax: shortSide * 0.024, lifeMin: 0.62, lifeMax: 0.82, alpha: 0.9, gravityScale: 0.72 },
      { count: 20, speedMin: 148, speedMax: 228, sizeMin: shortSide * 0.014, sizeMax: shortSide * 0.02, lifeMin: 0.74, lifeMax: 0.96, alpha: 0.78, gravityScale: 0.92 },
      { count: 26, speedMin: 186, speedMax: 288, sizeMin: shortSide * 0.012, sizeMax: shortSide * 0.017, lifeMin: 0.86, lifeMax: 1.12, alpha: 0.62, gravityScale: 1.08 },
    ];
    /** 每朵烟花先随机一个卡通暖色基调，再让三层在附近偏移。 */
    const palette = this._createPalette();
    let totalToAdd = 0;
    for (let i = 0; i < layers.length; i += 1) totalToAdd += layers[i].count;
    this._ensureCapacity(totalToAdd);
    for (let layerIndex = 0; layerIndex < layers.length; layerIndex += 1) {
      const layer = layers[layerIndex];
      const layerColor = palette[layerIndex];
      for (let i = 0; i < layer.count; i += 1) {
        // 先沿圆周均匀取基准方向，保证每朵烟花炸开时足够完整。
        const baseAngle = (i / layer.count) * PI2;
        // 再叠随机抖动，把机械的完美圆打散成更自然的礼花形状。
        const angle = baseAngle + randomBetween(-0.28, 0.28) * scatter;
        // 速度按层递增，外层飞得更远，形成明显的三层深度。
        const speed = randomBetween(layer.speedMin, layer.speedMax) * scale;
        // 用速度直接分解成初始速度向量，保持纯 Canvas 物理更新即可。
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        // 让每个粒子寿命有随机差异，消散时就不会齐刷刷同时消失。
        const life = randomBetween(layer.lifeMin, layer.lifeMax);
        // 粒子尺寸也轻微打散，避免所有贴图大小完全一致。
        const size = randomBetween(layer.sizeMin, layer.sizeMax) * scale;
        this._particles.push({
          // 初始位置直接落在爆点中心，满足“从中心炸开”的需求。
          x,
          y,
          // 速度用于后续减速和重力模拟。
          vx,
          vy,
          // 自旋让贴图粒子更像火花碎屑，而不是静止贴纸。
          rotation: randomBetween(0, PI2),
          rotationSpeed: randomBetween(-4.2, 4.2),
          // 粒子年龄从 0 开始累加，到 life 后自动回收。
          age: 0,
          life,
          // 初始尺寸更小，末期稍微放大，模拟火花散开和发光扩散。
          startSize: size * 0.72,
          endSize: size * 1.32,
          // 基础透明度由层配置控制，内层更亮，外层更柔。
          alpha: layer.alpha,
          // 为每个粒子保存颜色，用于绘制贴图前的发光底色。
          color: layerColor,
          // 每个粒子都可拥有自己的阻尼细微波动，提升真实感。
          drag: this.drag - randomBetween(0, 0.006),
          // 每层重力略不同，外层下坠更明显，层次更自然。
          gravityScale: layer.gravityScale,
        });
      }
    }
  }

  /**
   * 触发一组通关庆祝烟花：一朵中心主烟花 + 两朵偏移副烟花。
   * @param {number} x
   * @param {number} y
   */
  triggerCelebration(x, y) {
    this.trigger(x, y, { scale: 1.08, scatter: 1 });
    this.trigger(x - this.width * 0.16, y + this.height * 0.03, { scale: 0.82, scatter: 1.08 });
    this.trigger(x + this.width * 0.16, y - this.height * 0.02, { scale: 0.88, scatter: 1.08 });
  }

  /**
   * 更新所有粒子与自动烟花调度。
   * @param {number} dt 秒
   */
  update(dt) {
    if (dt <= 0) return;
    if (this._autoEnabled) {
      // 自动计时器不断递减，到点后就在随机区域生成一朵新烟花。
      this._autoCountdown -= dt;
      while (this._autoCountdown <= 0) {
        this._spawnAutoBurst();
        this._autoCountdown += randomBetween(this._autoOptions.intervalMin, this._autoOptions.intervalMax);
      }
    }
    for (let i = this._particles.length - 1; i >= 0; i -= 1) {
      const particle = this._particles[i];
      // 先推进粒子年龄，年龄越大越接近被回收。
      particle.age += dt;
      // 生命周期结束后立即移除，避免对象长期驻留导致内存泄漏。
      if (particle.age >= particle.life) {
        this._particles.splice(i, 1);
        continue;
      }
      // 阻尼按帧率无关方式折算，保证不同机器刷新率下速度衰减一致。
      const dragFactor = particle.drag ** (dt * 60);
      // x 方向只受阻尼影响，模拟水平速度逐渐被空气吃掉。
      particle.vx *= dragFactor;
      // y 方向在阻尼后叠加重力，表现出先炸开后下坠的烟花物理感。
      particle.vy = particle.vy * dragFactor + this.gravity * particle.gravityScale * dt;
      // 更新位置，让粒子真正沿物理速度飞行。
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      // 自旋持续推进，增强贴图火花的灵动感。
      particle.rotation += particle.rotationSpeed * dt;
      // 如果粒子已经完全飞出屏幕较远区域，也提前回收减少无效计算。
      if (
        particle.x < -this.width * 0.12 ||
        particle.x > this.width * 1.12 ||
        particle.y < -this.height * 0.12 ||
        particle.y > this.height * 1.18
      ) {
        this._particles.splice(i, 1);
      }
    }
  }

  /**
   * 绘制所有烟花粒子。
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this._particles.length) return;
    const spriteReady = !!(this._particleImage && this._particleImage.width > 0 && this._particleImage.height > 0);
    ctx.save();
    // 烟花叠加适合用加亮模式，让颜色融合更像发光，而不是单纯覆盖。
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this._particles.length; i += 1) {
      const particle = this._particles[i];
      // 归一化生命周期进度，用来统一控制淡出、缩放和光晕衰减。
      const progress = clamp(particle.age / particle.life, 0, 1);
      // 前段亮、后段淡，模拟火光燃尽的过程。
      const alpha = particle.alpha * (1 - progress) ** 1.2;
      // 尺寸从小到大轻微扩散，匹配火花炸开的视觉节奏。
      const size = lerp(particle.startSize, particle.endSize, progress);
      // 速度越快，粒子拖曳感越强，这里用来放大横向拉伸。
      const speed = Math.hypot(particle.vx, particle.vy);
      // 拉伸量控制在温和范围内，避免贴图被拉成夸张长条。
      const stretch = 1 + Math.min(0.9, speed / 220);
      // 先画一层彩色柔光，让即使贴图本身是白色也能带上暖色烟花气质。
      const glow = ctx.createRadialGradient(particle.x, particle.y, 0, particle.x, particle.y, size * 1.9);
      glow.addColorStop(0, hsla(particle.color.h, particle.color.s, particle.color.l + 10, alpha * 0.72));
      glow.addColorStop(0.44, hsla(particle.color.h, particle.color.s, particle.color.l, alpha * 0.42));
      glow.addColorStop(1, hsla(particle.color.h, particle.color.s, particle.color.l, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, size * 1.9, 0, PI2);
      ctx.fill();
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);
      // 让粒子沿速度方向轻微拉伸，更像真正飞行中的火花碎屑。
      ctx.scale(stretch, 1);
      ctx.globalAlpha = alpha;
      if (spriteReady) {
        // 使用你提供的小素材图作为粒子贴图；这里按中心点绘制最方便复用。
        ctx.drawImage(this._particleImage, -size * 0.5, -size * 0.5, size, size);
      } else {
        // 当素材图尚未接入时，用原生圆点兜底，保证系统仍可直接运行调试。
        const fallback = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.5);
        fallback.addColorStop(0, 'rgba(255,255,255,0.98)');
        fallback.addColorStop(0.48, hsla(particle.color.h, particle.color.s, particle.color.l + 6, 0.86));
        fallback.addColorStop(1, hsla(particle.color.h, particle.color.s, particle.color.l, 0));
        ctx.fillStyle = fallback;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.5, 0, PI2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * 一次调用同时完成更新与绘制，适合直接塞进游戏主循环。
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} dt 秒
   */
  updateAndDraw(ctx, dt) {
    this.update(dt);
    this.draw(ctx);
  }

  /** 自动在随机区域生成一朵烟花。 */
  _spawnAutoBurst() {
    const region = this._autoOptions.region;
    const x = this.width * randomBetween(region.xMin, region.xMax);
    const y = this.height * randomBetween(region.yMin, region.yMax);
    const scale = randomBetween(this._autoOptions.burstScaleMin, this._autoOptions.burstScaleMax);
    this.trigger(x, y, { scale, scatter: 1.05 });
  }

  /**
   * 生成符合当前 UI 风格的三层颜色。
   * 规则：
   * 1. 每次新烟花都先抽一个主色；
   * 2. 若和上一朵太接近，就重新抽，尽量保证“每次生成都换一种颜色”；
   * 3. 三层仍围绕同一主色做明暗变化，这样整朵烟花颜色统一而不杂乱。
   * @returns {{ h: number; s: number; l: number }[]}
   */
  _createPalette() {
    let baseHue = 0;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      // 先从卡通休闲风友好的候选色组中抽一个主色区间。
      const hueGroup = pickRandom(FIREWORK_COLOR_GROUPS);
      // 再在该区间附近抖动，避免每次只落在固定几个死颜色上。
      const candidate = pickRandom(hueGroup) + randomBetween(-8, 8);
      // 若还没有上一朵烟花颜色，直接采用当前候选色。
      if (this._lastPaletteHue == null) {
        baseHue = candidate;
        break;
      }
      // 计算当前候选色与上一朵烟花主色之间的最短色相距离。
      const delta = Math.abs((((candidate - this._lastPaletteHue) % 360) + 540) % 360 - 180);
      // 只要色差足够大，就接受这次候选，避免连续两朵看起来还是同色。
      if (delta >= 28) {
        baseHue = candidate;
        break;
      }
      // 若色差不够，就暂存当前值，继续尝试下一轮，最多尝试 6 次。
      baseHue = candidate;
    }
    // 记录本次主色，供下一朵烟花生成时做去重参考。
    this._lastPaletteHue = baseHue;
    return [
      // 内层更亮，像爆点最热的核心火花。
      { h: baseHue + randomBetween(10, 22), s: 92, l: 82 },
      // 中层最接近主色，承担整朵烟花的颜色识别。
      { h: baseHue + randomBetween(-6, 6), s: 96, l: 64 },
      // 外层更深一点，让边缘扩散更稳，不会显得发灰发脏。
      { h: baseHue + randomBetween(-18, -6), s: 88, l: 50 },
    ];
  }

  /**
   * 为即将新增的粒子预留容量。
   * 如果上限会被突破，就优先回收最老的一批粒子，保证系统长期运行稳定。
   * @param {number} incomingCount
   */
  _ensureCapacity(incomingCount) {
    const overflow = this._particles.length + incomingCount - this.maxParticles;
    if (overflow <= 0) return;
    this._particles.splice(0, overflow);
  }
}
