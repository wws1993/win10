import HomeScene from './homeScene';
import GameScene from './gameScene';
import SuccessScene from './successScene';
import FailScene from './failScene';

/** @typedef {{ sx: number; sy: number; ex: number; ey: number; trail: {x:number;y:number}[]; dist: number }} FingerPayload */

/** 场景切换器：构造函数注册表映射到具体 Scene 类实例；触摸由 onFingerEnd 收口。 */

const registry = {
  home: HomeScene,
  game: GameScene,
  success: SuccessScene,
  fail: FailScene,
};

/**
 * @param {import('../main').MainLike} main
 */
export default function createSceneRouter(main) {
  /** @type {InstanceType<typeof HomeScene>|InstanceType<typeof GameScene>|InstanceType<typeof SuccessScene>|InstanceType<typeof FailScene>|null} */
  let current = null;

  const api = {
    /**
     * @param {string} name
     * @param {object} [payload]
     */
    goto(name, payload) {
      const Ctor = registry[name];
      if (!Ctor) return;
      if (current && current.leave) current.leave();
      // @ts-ignore ctor
      current = new Ctor(main, api, payload || {});
      if (current.enter) current.enter(payload || {});
    },
    /** @param {number} dt */
    update(dt) {
      if (current && current.update) current.update(dt);
    },
    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} w
     * @param {number} h
     */
    draw(ctx, w, h) {
      if (current && current.draw) current.draw(ctx, w, h);
    },
    /**
     * @param {number} x
     * @param {number} y
     */
    onTouchStart(x, y) {
      if (current && current.onTouchStart) current.onTouchStart(x, y);
    },
    /**
     * @param {number} x
     * @param {number} y
     */
    onTouchMove(x, y) {
      if (current && current.onTouchMove) current.onTouchMove(x, y);
    },
    /** @param {FingerPayload|null} p */

    onFingerEnd(p) {
      if (current && current.onFingerEnd) current.onFingerEnd(p);
    },
    onTouchCancel() {
      if (current && current.onTouchCancel) current.onTouchCancel();
    },
  };

  return api;
}
