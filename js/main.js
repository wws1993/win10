import { SCREEN_WIDTH, SCREEN_HEIGHT, SAFE_AREA_TOP, SAFE_AREA_BOTTOM } from './render';
import HomeScene from './scenes/homeScene';
import GameScene from './scenes/gameScene';
import FailScene from './scenes/failScene';
import SuccessScene from './scenes/successScene';
import AudioManager from './audioManager';

const ctx = canvas.getContext('2d');

let aniId = 0;
/** 全局音频管理器。 */
const audioManager = new AudioManager();

/** 分享文案统一配置。 */
const SHARE_CONFIG = {
  title: '我在《猜拳谎言大挑战》里冲击连胜10局，你也来试试！',
  imageUrl: 'docs/success.png',
};

/** 启动调试页：`home` / `success` / `fail` / `game`。 */
const DEBUG_BOOT_SCENE = 'home';

/** 当前激活场景：主页 / 对战 / 成功页 */
let activeScene;

/** 进入主页时统一重置入场动画。 */
function enterHomeScene() {
  homeScene.show();
  activeScene = homeScene;
}

/** 主页场景 */
const homeScene = new HomeScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  initialSoundEnabled: audioManager.isEnabled(),
  handlers: {
    onStartChallenge() {},
    onToggleSound(enabled) {
      audioManager.setEnabled(enabled);
    },
  },
});

/** 延后赋值，避免与场景循环引用时序问题 */
let gameScene;
/** 失败页场景 */
let failScene;

/** 成功页（用于视觉联调与分享入口预览） */
const successScene = new SuccessScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  handlers: {
    onShare() {
      if (wx.shareAppMessage) {
        wx.shareAppMessage(SHARE_CONFIG);
        return;
      }
      if (wx.showToast) wx.showToast({ title: '当前环境不支持直接分享', icon: 'none' });
    },
    onAgain() {
      gameScene.reset();
      activeScene = gameScene;
    },
    onHome() {
      enterHomeScene();
    },
  },
});

failScene = new FailScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  handlers: {
    onAgain() {
      gameScene.reset();
      activeScene = gameScene;
    },
    onHome() {
      enterHomeScene();
    },
  },
});

gameScene = new GameScene({
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  safeTop: SAFE_AREA_TOP,
  safeBottom: SAFE_AREA_BOTTOM,
  handlers: {
    onVictory(durationSec) {
      audioManager.playEffect('result');
      successScene.show();
      audioManager.playEffect('successIntro');
      activeScene = successScene;
    },
    onDefeat(defeatedCount, npcIndex, outcomeType, durationSec) {
      audioManager.playEffect('result');
      failScene.show({
        streak: defeatedCount,
        npcIndex,
        outcomeType,
      });
      audioManager.playEffect('failIntro');
      activeScene = failScene;
    },
    onExitToHome() {
      enterHomeScene();
    },
  },
});

homeScene.handlers.onStartChallenge = () => {
  gameScene.reset();
  activeScene = gameScene;
};

if (DEBUG_BOOT_SCENE === 'success') {
  successScene.show();
  activeScene = successScene;
} else if (DEBUG_BOOT_SCENE === 'fail') {
  failScene.show({
    streak: 6,
    npcIndex: 7,
    outcomeType: 'lose',
  });
  activeScene = failScene;
} else if (DEBUG_BOOT_SCENE === 'game') {
  gameScene.reset();
  activeScene = gameScene;
} else {
  enterHomeScene();
}

wx.onTouchStart((e) => {
  const t = e.touches[0];
  if (!t) return;
  audioManager.unlock();
  const action = activeScene.handleTouchStart
    ? activeScene.handleTouchStart(t.clientX, t.clientY)
    : activeScene.handleTouch
      ? activeScene.handleTouch(t.clientX, t.clientY)
      : null;
  if (action && (action !== 'sound' || audioManager.isEnabled())) audioManager.playEffect('click');
});

wx.onTouchMove((e) => {
  const t = e.touches[0];
  if (!t) return;
  if (activeScene.handleTouchMove) activeScene.handleTouchMove(t.clientX, t.clientY);
});

wx.onTouchEnd(() => {
  if (activeScene.handleTouchEnd) activeScene.handleTouchEnd();
});

/** 主循环：绘制当前场景 */
function loop() {
  ctx.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  activeScene.draw(ctx);
  aniId = requestAnimationFrame(loop);
}

/** 微信小游戏入口：挂载全局画布主循环 */
export default class Main {
  constructor() {
    if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: true });
    audioManager.playBgm('bgm');
    cancelAnimationFrame(aniId);
    aniId = requestAnimationFrame(loop);
  }
}
