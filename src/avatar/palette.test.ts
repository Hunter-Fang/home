import { describe, expect, it } from 'vitest'
import { SEQUENCE, STATES } from '@/bot/states'
import { ACCENT, COLOR_MORPH, colorAt, PAPER, STATE_COLORS } from './palette'

describe('状态配色', () => {
  it('每个状态都有颜色，且各不相同（swirl 是界面过渡，可以和 idle 同色）', () => {
    for (const s of STATES) {
      expect(STATE_COLORS[s.id], s.id).toMatch(/^#[0-9a-f]{6}$/i)
    }
    const distinct = new Set(SEQUENCE.map((id) => STATE_COLORS[id]))
    expect(distinct.size).toBe(SEQUENCE.length)
  })

  it('轨道和彗星用墨蓝：它们身上的彩带是彩虹渐变，身体得让路', () => {
    expect(STATE_COLORS.orbit).toBe('#17203a')
    expect(STATE_COLORS.comet).not.toBe(STATE_COLORS.orbit)
  })

  it('通知小圆点不跟身体同色', () => {
    expect(ACCENT).not.toBe(STATE_COLORS.notify)
    expect(PAPER).toBe('#f9f9f9')
  })
})

describe('colorAt', () => {
  it('起点和终点就是两个颜色本身', () => {
    expect(colorAt('#ff5a36', '#3b8bf5', 10, 10)).toBe('#ff5a36')
    expect(colorAt('#ff5a36', '#3b8bf5', 10, 10 + COLOR_MORPH)).toBe('#3b8bf5')
    expect(colorAt('#ff5a36', '#3b8bf5', 10, 99)).toBe('#3b8bf5')
  })

  it('过程中是单调的：每个通道都朝目标走，不回弹', () => {
    const from = [255, 90, 54]
    const to = [59, 139, 245]
    let prev = from
    for (let k = 0; k <= 1.0001; k += 0.05) {
      const hex = colorAt('#ff5a36', '#3b8bf5', 0, k * COLOR_MORPH)
      const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      for (let c = 0; c < 3; c++) {
        const lo = Math.min(from[c]!, to[c]!)
        const hi = Math.max(from[c]!, to[c]!)
        expect(rgb[c]!).toBeGreaterThanOrEqual(lo - 1)
        expect(rgb[c]!).toBeLessThanOrEqual(hi + 1)
      }
      prev = rgb
    }
    expect(prev).toEqual(to)
  })

  it('读过去的时间不会外推（引擎里踩过这个坑）', () => {
    expect(colorAt('#ff5a36', '#3b8bf5', 10, 5)).toBe('#ff5a36')
  })
})
