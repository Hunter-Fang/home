import { clamp, easings } from '@/bot/math'
import { mixHex } from '@/bot/skins'
import type { StateId } from '@/bot/states'

/**
 * 身体主色：每个状态一个色，14 个状态转一圈就是一个色轮。
 *
 * 换状态时颜色跟着轮廓一起滑过去（`colorAt`），不是硬切。轨道和彗星的彩带
 * 本身是彩虹渐变，所以这两个状态的身体用墨蓝，让彩带最跳。
 */
export const STATE_COLORS: Record<StateId, string> = {
  idle: '#ff5a36',
  thinking: '#f5a524',
  wink: '#f0489b',
  wide: '#3b8bf5',
  alert: '#e02424',
  notify: '#8b5cf6',
  exclaim: '#ff8a00',
  sleep: '#3f51b5',
  egg: '#12b5a5',
  hexagon: '#1f9ecf',
  play: '#2fbf71',
  orbit: '#17203a',
  burst: '#ffb400',
  comet: '#6d4cf0',
  swirl: '#ff5a36'
}

/** 通知小圆点的颜色：唯一不跟随身体颜色的元素。 */
export const ACCENT = '#ffd23f'

/** 纸色。眼睛是身体上的洞，透出来的就是它。 */
export const PAPER = '#f9f9f9'

/** 换色时长，与引擎换状态的 morph 时长同量级。 */
export const COLOR_MORPH = 0.45

/**
 * `since` 时刻开始从 `from` 滑向 `to`，`now` 时刻的颜色。
 *
 * 和引擎的换状态用同一条曲线（ease-out，无回弹），所以颜色和轮廓是同一个动作。
 */
export function colorAt(from: string, to: string, since: number, now: number): string {
  const k = (now - since) / COLOR_MORPH
  if (k <= 0) return from
  if (k >= 1) return to
  return mixHex(from, to, easings.easeOutQuint(clamp(k)))
}
