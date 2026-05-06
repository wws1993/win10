import { SCREEN_WIDTH, SCREEN_HEIGHT, SAFE_AREA_TOP, SAFE_AREA_BOTTOM } from './render';
import HomeScene from './scenes/homeScene';
import GameScene from './scenes/gameScene';
import FailScene from './scenes/failScene';
import SuccessScene from './scenes/successScene';
import LevelPreviewScene from './scenes/levelPreviewScene';
import SkinScene from './scenes/skinScene';
import DailyChallengeScene from './scenes/dailyChallengeScene';
import SettingsScene from './scenes/settingsScene';
import AudioManager from './audioManager';
import { getMaxLevelId } from './levels/levelData';
import SaveManager from './systems/saveManager';

const ctx = canvas.getContext('2d');
let aniId = 0;

/** 全局音频管理器。 */
const audioManager = new AudioManager();
/** 本地存档管理器。 */
const saveManager = new SaveManager();

/** 分享文案统一配置。 */
const SHARE_CONFIG = {
  title: '我把房间扫到发光了，你也来试试《扫扫小圆》！',
};
/** 开发专用关卡预览入口；发布前改为 false。 */
const DEV_LEVEL_PREVIEW_ENABLED = true;

/** 当前激活场景。 */
let activeScene;
let gameScene;
let successScene;
let failScene;
let levelPreviewScene;
let skinScene;
let dailyChallengeScene;
let settingsScene;
let currentLevelId = saveManager.getCurrentLevel();
let currentDailyLevel = null;

/** @returns {ReturnType<SaveManager['getSnapshot']> & { soundEnabled: boolean }} */
function getProgressSnapshot() {
  return {
    ...saveManager.getSnapshot(),
    soundEnabled: audioManager.isEnabled(),
  };
}

/** 根据设置触发轻量触感反馈。 */
function playHapticFeedback() {
  if (!saveManager.getSettings().hapticEnabled || !wx.vibrateShort) return;
  try {
    wx.vibrateShort({ type: 'light' });
  } catch (err) {
    // 部分运行环境不支持触感参数，忽略即可。
  }
}

/** 进入首页。 */
function enterHomeScene() {
  homeScene.show(getProgressSnapshot());
  activeScene = homeScene;
}

/** 进入游戏页。 */
function enterGameScene(levelId = currentLevelId) {
  currentLevelId = Math.max(1, Math.min(levelId, getMaxLevelId()));
  saveManager.setCurrentLevel(currentLevelId);
  gameScene.reset(currentLevelId);
  activeScene = gameScene;
}

/** 进入开发关卡预览页。 */
function enterLevelPreviewScene() {
  levelPreviewScene.show(currentLevelId);
  activeScene = levelPreviewScene;
}

/** 进入皮肤页。 */
function enterSkinScene() {
  skinScene.show(getProgressSnapshot());
  activeScene = skinScene;
}

/** 进入每日挑战页。 */
function enterDailyChallengeScene() {
  dailyChallengeScene.show(getProgressSnapshot());
  activeScene = dailyChallengeScene;
}

/** 进入设置页。 */
function enterSettingsScene() {
  settingsScene.show(getProgressSnapshot());
  activeScene = settingsScene;
}

/** 进入每日挑战游戏页。 */
function enterDailyGameScene(level) {
  currentDailyLevel = level;
  gameScene.reset(level);
  activeScene = gameScene;
}

/** 首页场景。 */
const homeScene = new HomeScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  devToolsEnabled: DEV_LEVEL_PREVIEW_ENABLED,
  handlers: {
    onStartGame: enterGameScene,
    onOpenSkin: enterSkinScene,
    onOpenDailyChallenge: enterDailyChallengeScene,
    onOpenSettings: enterSettingsScene,
    onOpenLevelPreview: enterLevelPreviewScene,
  },
});

/** 设置页。 */
settingsScene = new SettingsScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  handlers: {
    onHome: enterHomeScene,
    onToggleSound(enabled) {
      audioManager.setEnabled(enabled);
    },
    onUpdateSettings(settings) {
      return saveManager.updateSettings(settings);
    },
  },
});

/** 每日挑战页。 */
dailyChallengeScene = new DailyChallengeScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  getSelectedSkin() {
    return saveManager.getSelectedSkin();
  },
  handlers: {
    onHome: enterHomeScene,
    onStartDaily: enterDailyGameScene,
  },
});

/** 开发专用关卡预览页。 */
levelPreviewScene = new LevelPreviewScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  getSelectedSkin() {
    return saveManager.getSelectedSkin();
  },
  handlers: {
    onHome: enterHomeScene,
    onPlayLevel(levelId) {
      enterGameScene(levelId);
    },
  },
});

/** 皮肤页。 */
skinScene = new SkinScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  handlers: {
    onHome: enterHomeScene,
    onUseSkin(skin) {
      if (saveManager.ownsSkin(skin.id)) {
        saveManager.selectSkin(skin.id);
        return { progress: getProgressSnapshot(), message: `已换上「${skin.name}」` };
      }
      if (saveManager.buySkin(skin)) {
        return { progress: getProgressSnapshot(), message: `已购买并换上「${skin.name}」` };
      }
      return { progress: getProgressSnapshot(), message: '金币不够，先去通关赚金币吧。' };
    },
  },
});

/** 成功页。 */
successScene = new SuccessScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  getSelectedSkin() {
    return saveManager.getSelectedSkin();
  },
  handlers: {
    onNext(result) {
      if (result && result.isDaily) {
        enterHomeScene();
        return;
      }
      enterGameScene(Math.min(currentLevelId + 1, getMaxLevelId()));
    },
    onAgain(result) {
      if (result && result.isDaily) {
        enterDailyChallengeScene();
        return;
      }
      enterGameScene(currentLevelId);
    },
    onHome: enterHomeScene,
    onShare() {
      if (wx.shareAppMessage) wx.shareAppMessage(SHARE_CONFIG);
    },
  },
});

/** 失败页。 */
failScene = new FailScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  getSelectedSkin() {
    return saveManager.getSelectedSkin();
  },
  handlers: {
    onAgain(result) {
      if (result && result.isDaily && currentDailyLevel) {
        enterDailyGameScene(currentDailyLevel);
        return;
      }
      enterGameScene();
    },
    onHome: enterHomeScene,
  },
});

/** 核心游戏页。 */
gameScene = new GameScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  getSelectedSkin() {
    return saveManager.getSelectedSkin();
  },
  handlers: {
    onVictory(result) {
      audioManager.playEffect('result');
      if (result.isDaily) {
        const dailyResult = saveManager.recordDailyChallenge(result);
        successScene.show({
          ...result,
          coins: dailyResult.rewardCoins,
          isDaily: true,
          isLastLevel: true,
        });
        audioManager.playSceneEnter('success');
        activeScene = successScene;
        return;
      }
      currentLevelId = result.level;
      saveManager.recordVictory(result);
      successScene.show({
        ...result,
        isLastLevel: currentLevelId >= getMaxLevelId(),
      });
      audioManager.playSceneEnter('success');
      activeScene = successScene;
    },
    onDefeat(result) {
      audioManager.playEffect('result');
      failScene.show(result);
      audioManager.playSceneEnter('fail');
      activeScene = failScene;
    },
    onExitToHome: enterHomeScene,
  },
});

enterHomeScene();

wx.onTouchStart((e) => {
  const touch = e.touches[0];
  if (!touch) return;
  audioManager.unlock();
  const action = activeScene.handleTouchStart
    ? activeScene.handleTouchStart(touch.clientX, touch.clientY)
    : null;
  if (action) {
    audioManager.playEffect('click');
    playHapticFeedback();
  }
});

wx.onTouchMove((e) => {
  const touch = e.touches[0];
  if (!touch || !activeScene.handleTouchMove) return;
  activeScene.handleTouchMove(touch.clientX, touch.clientY);
});

wx.onTouchEnd(() => {
  if (activeScene.handleTouchEnd) activeScene.handleTouchEnd();
});

/** 主循环：绘制当前场景。 */
function loop() {
  ctx.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  activeScene.draw(ctx);
  aniId = requestAnimationFrame(loop);
}

/** 微信小游戏入口：挂载全局画布主循环。 */
export default class Main {
  constructor() {
    if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: true });
    audioManager.playBgm('bgm');
    cancelAnimationFrame(aniId);
    aniId = requestAnimationFrame(loop);
  }
}
