/** 创建微信小游戏 Image 对象；加载完成前 naturalWidth 可能为 0，绘制前需判断。 */
export function createGameImage(src) {
  const img = wx.createImage();
  img.src = src;
  return img;
}
