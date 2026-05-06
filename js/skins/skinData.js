/** 扫地机器人皮肤配置。 */
export const SKINS = [
  {
    id: 'default',
    name: '默认小圆',
    desc: '白色机身，清洁蓝灯效',
    price: 0,
    body: '#F8FAFB',
    rim: '#323942',
    face: '#1E2E3A',
    light: '#55AFFF',
    accent: '#91D8FF',
  },
  {
    id: 'mint',
    name: '薄荷清新',
    desc: '薄荷绿外壳，泡泡感灯效',
    price: 1000,
    body: '#DFFBEA',
    rim: '#44B97B',
    face: '#1F4A3A',
    light: '#74D99F',
    accent: '#BDF7D6',
  },
  {
    id: 'orange_cat',
    name: '小橘猫',
    desc: '暖橘猫猫外壳，打扫更元气',
    price: 1000,
    body: '#FFE0B2',
    rim: '#D88735',
    face: '#493024',
    light: '#FFB347',
    accent: '#FFE1A1',
  },
  {
    id: 'space',
    name: '太空舱',
    desc: '我有一个小小的宇航梦...',
    price: 1000,
    body: '#E7AACC',
    rim: '#6D7C94',
    face: '#172538',
    light: '#8AA7FF',
    accent: '#C5D3FF',
  },
];

/** 根据 ID 获取皮肤配置。 */
export function getSkinById(skinId) {
  return SKINS.find((skin) => skin.id === skinId) || SKINS[0];
}
