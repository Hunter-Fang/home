import { describe, expect, it } from 'vitest'
import { BotEngine } from './engine'
import { EXPRESSIONS, EXPRESSION_BY_ID } from './expressions'
import { decalageDesYeux } from './eyefit'
import { createRng } from './math'
import { PROFILES, PROFILE_SAMPLES } from './profiles'
import { DEMI_VIEWBOX } from './repere'
import { SHAPES, SHAPE_BY_ID } from './skins'
import { SEQUENCE, STATES } from './states'

/**
 * 不变量：换任何一个状态、任何一个时刻都应该成立的东西。
 *
 * 种子固定，失败可复现。这套测试的价值不在于覆盖某条分支，而在于把"引擎不会
 * 突然画出别的东西"这件事写成可以随机抽查的断言。
 */

const R = 100
const squircle = () => SHAPE_BY_ID.get('squircle')!.radii

/** 一串随机的状态切换和表情切换，各带一个时间点。 */
function scenario(seed: number, steps = 40) {
  const rng = createRng(seed)
  const engine = new BotEngine(R, 'idle', squircle(), EXPRESSION_BY_ID.get('neutre')!)
  const ids = STATES.map((s) => s.id)
  const exprs = EXPRESSIONS.map((e) => e.id)
  const times: number[] = []
  let t = 0
  for (let i = 0; i < steps; i++) {
    t += rng() * 0.4
    times.push(t)
    engine.setState(ids[Math.floor(rng() * ids.length)]!, t)
    if (rng() < 0.3) {
      engine.setExpression(EXPRESSION_BY_ID.get(exprs[Math.floor(rng() * exprs.length)]!)!, t)
    }
  }
  return { engine, times }
}

describe('引擎', () => {
  it('sample(t) 是时间的纯函数：读过别的时间点之后重读，结果一字不差', () => {
    for (const seed of [1, 7, 42, 1234]) {
      const { engine, times } = scenario(seed)
      const first = times.map((t) => JSON.stringify(engine.sample(t)))
      const order = [...times.keys()].sort((a, b) => ((a * 7 + seed) % 13) - ((b * 7 + seed) % 13))
      for (const i of order) engine.sample(times[i]!)
      const second = times.map((t) => JSON.stringify(engine.sample(t)))
      expect(second, `seed ${seed}`).toEqual(first)
    }
  })

  it('不透明度永远落在 [0,1]，眼睛最多两只', () => {
    for (const seed of [3, 11, 99]) {
      const { engine, times } = scenario(seed)
      for (const t of times) {
        const f = engine.sample(t)
        expect(f.bodyAlpha).toBeGreaterThanOrEqual(0)
        expect(f.bodyAlpha).toBeLessThanOrEqual(1)
        expect(f.eyes.length).toBeLessThanOrEqual(2)
        for (const eye of f.eyes) {
          expect(eye.alpha).toBeGreaterThanOrEqual(0)
          expect(eye.alpha).toBeLessThanOrEqual(1)
          expect(eye.matrix).toMatch(/^matrix\(-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+\)$/)
        }
        for (const d of f.dots) {
          expect(d.opacity).toBeGreaterThanOrEqual(0)
          expect(d.opacity).toBeLessThanOrEqual(1)
        }
        for (const a of f.arcs) {
          expect(a.opacity).toBeGreaterThanOrEqual(0)
          expect(a.opacity).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('画出来的点都在 viewBox 里', () => {
    for (const seed of [5, 21]) {
      const { engine, times } = scenario(seed)
      for (const t of times) {
        for (const d of engine.sample(t).dots) {
          expect(Math.abs(d.x) + d.r).toBeLessThanOrEqual(DEMI_VIEWBOX)
          expect(Math.abs(d.y) + d.r).toBeLessThanOrEqual(DEMI_VIEWBOX)
        }
      }
    }
  })
})

describe('目录', () => {
  it('所有轮廓都是同样的角度采样，有限且为正', () => {
    const all = [
      ...Object.entries(PROFILES).map(([id, radii]) => ({ id, radii: [...radii] })),
      ...SHAPES.map((s) => ({ id: s.id, radii: s.radii }))
    ]
    for (const { id, radii } of all) {
      expect(radii, id).toHaveLength(PROFILE_SAMPLES)
      for (const [i, r] of radii.entries()) {
        expect(Number.isFinite(r), `${id}[${i}]`).toBe(true)
        expect(r, `${id}[${i}]`).toBeGreaterThan(0)
      }
    }
  })

  it('每个状态按住的时间不短于自己的淡入，也不短于自己声明的下限', () => {
    for (const s of STATES) {
      expect(s.duration, s.id).toBeGreaterThanOrEqual(s.morph)
      if (s.minDuration !== undefined) {
        expect(s.duration, s.id).toBeGreaterThanOrEqual(s.minDuration)
      }
    }
  })

  it('时间轴覆盖目录里除 swirl 以外的每个状态', () => {
    const catalogue = STATES.filter((s) => s.id !== 'swirl').map((s) => s.id).sort()
    expect([...SEQUENCE].sort()).toEqual(catalogue)
  })

  it('眼睛的尺寸为正、开合在 [0,1]', () => {
    for (const s of STATES) {
      for (const t of [0, 0.5, 1, 2, 3]) {
        for (const eye of s.pose(t).eyes) {
          expect(eye.w, s.id).toBeGreaterThan(0)
          expect(eye.h, s.id).toBeGreaterThan(0)
          expect(eye.open, s.id).toBeGreaterThanOrEqual(0)
          expect(eye.open, s.id).toBeLessThanOrEqual(1)
        }
      }
    }
  })
})

describe('眼睛贴合表', () => {
  it('未知形状和圆都不修正', () => {
    expect(decalageDesYeux(null, 'idle', 'neutre')).toEqual({ x: 0, y: 0 })
    expect(decalageDesYeux([1, 2, 3], 'idle', 'neutre')).toEqual({ x: 0, y: 0 })
    const cercle = decalageDesYeux(SHAPE_BY_ID.get('cercle')!.radii, 'idle', 'neutre')
    expect(cercle.x).toBeCloseTo(0, 6)
    expect(cercle.y).toBeCloseTo(0, 6)
  })

  it('同一形状问两次，答案不变：表是记忆化的，不是每次重算', () => {
    const radii = squircle()
    expect(decalageDesYeux(radii, 'idle', 'neutre')).toEqual(
      decalageDesYeux(radii, 'idle', 'neutre')
    )
  })
})
