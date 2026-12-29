import { SEQUENCE, STATES, STATE_BY_ID, type StateId } from './states'

/**
 * 时间轴：一串块，每块是一个状态按住一段时间。
 *
 * 纯数据，没有时钟、没有框架：引擎、舞台和测试读的是同一份。
 * 一个块没有标识符，它就是列表里的一个位置，渲染时用下标当键。
 */
export interface Block {
  state: StateId
  duration: number
}

/**
 * 所有块的共同下限。
 *
 * 引擎只留一格历史（`BotEngine.setState` 会覆盖 `prev`），所以一个比下一块的淡入还短的
 * 块会跳帧，而不是融过去。
 *
 * 从目录里推导，不是手写的：值原本是 0.6，只因为它恰好是最长的 morph（`orbit` 的）。
 * 加一个 morph 0.8 秒的状态，手写的下限就会悄悄失效。
 */
export const MIN_BLOCK = Math.max(...STATES.map((s) => s.morph))

/** 上限：拉长一个块没有风险（状态会走完自己的曲线并停在终态），但一分钟一块的时间轴读不了。 */
export const MAX_BLOCK = 10

/** 步长，秒。 */
export const STEP = 0.1

/** 一块的最短时长：引擎下限，或该状态自己测得的时长。 */
export function minDurationOf(state: StateId): number {
  return Math.max(MIN_BLOCK, STATE_BY_ID.get(state)?.minDuration ?? MIN_BLOCK)
}

/** 把时长收回边界并对齐步长，不留浮点尾巴。 */
export function clampDuration(state: StateId, seconds: number): number {
  const snapped = Math.round(seconds / STEP) * STEP
  const bounded = Math.min(MAX_BLOCK, Math.max(minDurationOf(state), snapped))
  return Math.round(bounded * 100) / 100
}

export function makeBlock(state: StateId): Block {
  // 参考时长是该状态测得的那个
  return { state, duration: clampDuration(state, STATE_BY_ID.get(state)?.duration ?? 2) }
}

/** 默认时间轴：按 `SEQUENCE` 的顺序，每个状态按住它测得的时长。 */
export function defaultCycle(): Block[] {
  return SEQUENCE.map(makeBlock)
}
