import { getMaxLevelId } from '../levels/levelData';
import { getTodayKey } from '../levels/dailyChallenge';
import { getSkinById } from '../skins/skinData';

const SAVE_KEY = 'saosao_xiaoyuan_save_v1';

/** @returns {{ currentLevel: number; unlockedLevel: number; coins: number; ownedSkins: string[]; selectedSkin: string; lastDailyChallengeDate: string; settings: { hapticEnabled: boolean; lowMotionMode: boolean; }; }} */
function createDefaultSave() {
  return {
    currentLevel: 1,
    unlockedLevel: 1,
    coins: 0,
    ownedSkins: ['default'],
    selectedSkin: 'default',
    lastDailyChallengeDate: '',
    settings: {
      hapticEnabled: true,
      lowMotionMode: false,
    },
  };
}

/** 将存档字段钳制到当前版本支持的范围，避免旧数据或脏数据破坏流程。 */
function normalizeSave(raw) {
  const defaults = createDefaultSave();
  const maxLevel = getMaxLevelId();
  const save = raw && typeof raw === 'object' ? raw : defaults;
  const unlockedLevel = Math.max(1, Math.min(Number(save.unlockedLevel) || 1, maxLevel));
  const currentLevel = Math.max(1, Math.min(Number(save.currentLevel) || unlockedLevel, unlockedLevel));
  const ownedSkins = Array.isArray(save.ownedSkins) && save.ownedSkins.length > 0 ? save.ownedSkins : defaults.ownedSkins;
  const selectedSkin = ownedSkins.includes(save.selectedSkin) ? save.selectedSkin : 'default';
  const settings = save.settings && typeof save.settings === 'object' ? save.settings : defaults.settings;
  return {
    currentLevel,
    unlockedLevel,
    coins: Math.max(0, Number(save.coins) || 0),
    ownedSkins: Array.from(new Set(['default', ...ownedSkins])),
    selectedSkin,
    lastDailyChallengeDate: typeof save.lastDailyChallengeDate === 'string' ? save.lastDailyChallengeDate : '',
    settings: {
      hapticEnabled: settings.hapticEnabled !== false,
      lowMotionMode: settings.lowMotionMode === true,
    },
  };
}

/** 本地存档管理：封装微信缓存读写，失败时自动退回内存状态。 */
export default class SaveManager {
  constructor() {
    this.save = this._read();
  }

  /** @returns {{ currentLevel: number; unlockedLevel: number; coins: number; ownedSkins: string[]; selectedSkin: string; lastDailyChallengeDate: string; dailyDoneToday: boolean; settings: { hapticEnabled: boolean; lowMotionMode: boolean; }; }} */
  getSnapshot() {
    const todayKey = getTodayKey();
    return {
      currentLevel: this.save.currentLevel,
      unlockedLevel: this.save.unlockedLevel,
      coins: this.save.coins,
      ownedSkins: [...this.save.ownedSkins],
      selectedSkin: this.save.selectedSkin,
      lastDailyChallengeDate: this.save.lastDailyChallengeDate,
      dailyDoneToday: this.save.lastDailyChallengeDate === todayKey,
      settings: { ...this.save.settings },
    };
  }

  /** @returns {number} */
  getCurrentLevel() {
    return this.save.currentLevel;
  }

  /** @param {number} levelId */
  setCurrentLevel(levelId) {
    this.save.currentLevel = Math.max(1, Math.min(levelId, this.save.unlockedLevel));
    this._write();
  }

  /**
   * 记录通关结果，更新金币、解锁进度和当前关卡。
   * @param {{ level: number; coins: number; }} result
   */
  recordVictory(result) {
    const maxLevel = getMaxLevelId();
    const level = Math.max(1, Math.min(result.level, maxLevel));
    this.save.coins += Math.max(0, Number(result.coins) || 0);
    this.save.unlockedLevel = Math.max(this.save.unlockedLevel, Math.min(level + 1, maxLevel));
    this.save.currentLevel = Math.min(level + 1, maxLevel);
    this._write();
  }

  /** 记录每日挑战通关；同一天奖励只发一次。 */
  recordDailyChallenge(result) {
    const dateKey = result.dailyDate || getTodayKey();
    const firstClearToday = this.save.lastDailyChallengeDate !== dateKey;
    const rewardCoins = firstClearToday ? Math.max(0, Number(result.coins) || 0) : 0;
    this.save.coins += rewardCoins;
    this.save.lastDailyChallengeDate = dateKey;
    this._write();
    return { firstClearToday, rewardCoins };
  }

  /** @returns {{ hapticEnabled: boolean; lowMotionMode: boolean; }} */
  getSettings() {
    return { ...this.save.settings };
  }

  /** @param {Partial<{ hapticEnabled: boolean; lowMotionMode: boolean; }>} settings */
  updateSettings(settings) {
    this.save.settings = {
      ...this.save.settings,
      ...settings,
    };
    this._write();
    return this.getSettings();
  }

  /** @returns {import('../skins/skinData').SKINS[number]} 当前选择的皮肤配置。 */
  getSelectedSkin() {
    return getSkinById(this.save.selectedSkin);
  }

  /** @param {string} skinId */
  ownsSkin(skinId) {
    return this.save.ownedSkins.includes(skinId);
  }

  /** @param {string} skinId */
  selectSkin(skinId) {
    if (!this.ownsSkin(skinId)) return false;
    this.save.selectedSkin = skinId;
    this._write();
    return true;
  }

  /** @param {{ id: string; price: number }} skin */
  buySkin(skin) {
    if (this.ownsSkin(skin.id)) return true;
    if (this.save.coins < skin.price) return false;
    this.save.coins -= skin.price;
    this.save.ownedSkins.push(skin.id);
    this.save.selectedSkin = skin.id;
    this._write();
    return true;
  }

  /** @returns {{ currentLevel: number; unlockedLevel: number; coins: number; ownedSkins: string[]; selectedSkin: string; lastDailyChallengeDate: string; settings: { hapticEnabled: boolean; lowMotionMode: boolean; }; }} */
  _read() {
    try {
      const raw = wx.getStorageSync ? wx.getStorageSync(SAVE_KEY) : null;
      return normalizeSave(raw);
    } catch (err) {
      return createDefaultSave();
    }
  }

  /** 写入当前内存存档。 */
  _write() {
    try {
      if (wx.setStorageSync) wx.setStorageSync(SAVE_KEY, this.save);
    } catch (err) {
      // 存档失败不阻断本局流程，内存状态仍可在当前会话继续使用。
    }
  }
}
