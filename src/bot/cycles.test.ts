import { describe, expect, it } from 'vitest'
import {
  MAX_BLOCK,
  MIN_BLOCK,
  clampDuration,
  defaultCycle,
  makeBlock,
  minDurationOf
} from './cycles'
import { SEQUENCE, STATES, STATE_BY_ID } from './states'

describe('默认时间轴', () => {
  it('按 SEQUENCE 的顺序，一块一个状态', () => {
    expect(defaultCycle().map((b) => b.state)).toEqual(SEQUENCE)
  })

  it('每块时长都在自己的边界内', () => {
    for (const block of defaultCycle()) {
      expect(block.duration).toBeGreaterThanOrEqual(minDurationOf(block.state))
      expect(block.duration).toBeLessThanOrEqual(MAX_BLOCK)
    }
  })

  it('每次都给出新对象：调用方改了也不会污染下一次', () => {
    expect(defaultCycle()).toEqual(defaultCycle())
    expect(defaultCycle()[0]).not.toBe(defaultCycle()[0])
  })
})

describe('时长边界', () => {
  it('下限跟着最长的 morph 走，不是手写的常数', () => {
    expect(MIN_BLOCK).toBe(Math.max(...STATES.map((s) => s.morph)))
  })

  it('clampDuration 不会短于下限，也不会长于上限', () => {
    expect(clampDuration('idle', 0.1)).toBe(MIN_BLOCK)
    expect(clampDuration('idle', -5)).toBe(MIN_BLOCK)
    expect(clampDuration('idle', 999)).toBe(MAX_BLOCK)
  })

  it('尊重状态自己测得的最短时长', () => {
    expect(minDurationOf('alert')).toBe(2)
    expect(minDurationOf('burst')).toBe(2.4)
    expect(clampDuration('orbit', 1)).toBe(2.5)
    expect(minDurationOf('idle')).toBe(MIN_BLOCK)
  })

  it('对齐到步长，不留浮点尾巴', () => {
    expect(clampDuration('idle', 2.44)).toBe(2.4)
    expect(clampDuration('idle', 2.46)).toBe(2.5)
  })

  it('任何状态被 clamp 后都不短于自己的下限', () => {
    for (const s of STATES) {
      expect(clampDuration(s.id, 0)).toBeGreaterThanOrEqual(minDurationOf(s.id))
    }
  })

  it('makeBlock 用的是状态测得的时长', () => {
    for (const id of SEQUENCE) {
      expect(makeBlock(id).duration).toBe(clampDuration(id, STATE_BY_ID.get(id)!.duration))
    }
  })
})
