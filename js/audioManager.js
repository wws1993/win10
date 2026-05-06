/** 音频开关本地缓存键。 */
const AUDIO_ENABLED_KEY = 'audio_enabled';
/** 背景音乐资源路径；轻快循环，适合首页和关卡常驻播放。 */
const BGM_AUDIO_SRC = 'audio/bgm-clean-loop.wav';
/** 点击音效资源路径；用于按钮和可交互入口反馈。 */
const CLICK_AUDIO_SRC = 'audio/sfx-click.wav';
/** 结算音效资源路径；用于胜负切换前的轻提示。 */
const RESULT_AUDIO_SRC = 'audio/sfx-result.wav';
/** 成功页入场音效资源路径；用于通关时的上扬反馈。 */
const SUCCESS_INTRO_AUDIO_SRC = 'audio/sfx-success.wav';
/** 失败页入场音效资源路径；用于失败时的柔和下行反馈。 */
const FAIL_INTRO_AUDIO_SRC = 'audio/sfx-fail.wav';

/** 全局音频管理：负责背景音乐、按钮音效、结算音效和静音状态。 */
export default class AudioManager {
  constructor() {
    /** 是否开启音频。 */
    this.enabled = this._readEnabled();
    /** 是否已完成首帧交互解锁。 */
    this.unlocked = false;
    /** 当前背景音乐标识。 */
    this.currentBgm = 'bgm';
    /** 背景音乐实例。 */
    this._bgm = this._createOptionalAudio(BGM_AUDIO_SRC, true, 0.42);
    /** 点击、结算与结果页入场音效实例。 */
    this._effects = {
      click: this._createOptionalAudio(CLICK_AUDIO_SRC, false, 0.7),
      result: this._createOptionalAudio(RESULT_AUDIO_SRC, false, 0.82),
      successIntro: this._createOptionalAudio(SUCCESS_INTRO_AUDIO_SRC, false, 0.88),
      failIntro: this._createOptionalAudio(FAIL_INTRO_AUDIO_SRC, false, 0.88),
    };
  }

  /** @returns {boolean} 当前音频开关状态。 */
  isEnabled() {
    return this.enabled;
  }

  /** 用户首次触控后解锁音频播放。 */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.enabled) this.playBgm(this.currentBgm);
  }

  /**
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.enabled = !!enabled;
    this._persistEnabled(this.enabled);
    if (!this.enabled) {
      this.stopBgm();
      return;
    }
    if (this.unlocked) this.playBgm(this.currentBgm);
  }

  /**
   * @param {'bgm'} name
   */
  playBgm(name) {
    this.currentBgm = name;
    if (!this.enabled || !this.unlocked || !this._bgm) return;
    try {
      this._bgm.play();
    } catch (err) {
      // 部分环境可能要求更晚的用户手势时机，此时忽略即可。
    }
  }

  /** 停止背景音乐。 */
  stopBgm() {
    if (!this._bgm) return;
    try {
      this._bgm.stop();
    } catch (err) {
      // 音频上下文已释放或未启动时忽略。
    }
  }

  /**
   * @param {'click' | 'result' | 'successIntro' | 'failIntro'} name
   */
  playEffect(name) {
    if (!this.enabled || !this.unlocked) return;
    const effect = this._effects[name];
    if (!effect) return;
    try {
      if (effect.stop) effect.stop();
      if (effect.seek) effect.seek(0);
      effect.play();
    } catch (err) {
      // 音效失败不阻断主流程。
    }
  }

  /**
   * 播放结果页入场音效；资源文件未补齐时不会阻断流程。
   * @param {'success' | 'fail'} sceneName
   */
  playSceneEnter(sceneName) {
    this.playEffect(sceneName === 'success' ? 'successIntro' : 'failIntro');
  }

  /**
   * @param {string} src
   * @param {boolean} loop
   * @param {number} volume
   * @returns {WeChatMinigame.InnerAudioContext | null}
   */
  _createAudio(src, loop, volume) {
    if (!wx.createInnerAudioContext) return null;
    const audio = wx.createInnerAudioContext();
    audio.src = src;
    audio.loop = loop;
    audio.volume = volume;
    audio.autoplay = false;
    return audio;
  }

  /**
   * 创建可选音频：当资源路径暂未提供时返回 null，避免小游戏环境立即报资源缺失。
   * @param {string} src
   * @param {boolean} loop
   * @param {number} volume
   * @returns {WeChatMinigame.InnerAudioContext | null}
   */
  _createOptionalAudio(src, loop, volume) {
    if (!src) return null;
    return this._createAudio(src, loop, volume);
  }

  /** @returns {boolean} */
  _readEnabled() {
    try {
      const value = wx.getStorageSync ? wx.getStorageSync(AUDIO_ENABLED_KEY) : '';
      if (value === '') return true;
      return !!value;
    } catch (err) {
      return true;
    }
  }

  /**
   * @param {boolean} enabled
   */
  _persistEnabled(enabled) {
    try {
      if (wx.setStorageSync) wx.setStorageSync(AUDIO_ENABLED_KEY, enabled);
    } catch (err) {
      // 缓存失败不影响运行时状态。
    }
  }
}
