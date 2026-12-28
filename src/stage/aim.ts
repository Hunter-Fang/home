import type { Look } from '@/bot/engine'
import { clamp, easings } from '@/bot/math'

/**
 * 视线往哪儿看。
 *
 * 引擎的 `Look` 是绝对方向：眼睛画在球面上，所以"看哪儿"就是头朝哪儿转。
 * 这里只负责把"屏幕上的一个点"翻译成 `Look`，规则是纯函数，好测。
 */

/** 跟随时的最大转角。够大才看得出在跟，又不至于把一只眼转到球后面去。 */
export const YAW_MAX = 20
export const PITCH_MAX = 14

/** 光标在正中时视线的仰角：略高于赤道，显得专注而不是发呆。 */
export const PITCH = 8

/** 跟随的起步时长：眼睛从静息姿态滑到光标方向要多久。 */
export const TURN_TIME = 1.1

/** 入场时眼睛绕球一整圈要多久。 */
export const TOUR_TIME = 1.5

/** 一整圈。`-360deg` 和 `0deg` 是同一个角度，所以转完必然落回原位。 */
export const SPIN = 360

/**
 * 脚本视线：每帧喂给它"已经过了多久"，它自己决定看哪儿。
 *
 * 规则：脚本必须以 `mix: 0` 结束，也就是把视线交还给姿态。那样就没有东西要
 * "释放"，不会在一切该停稳的时候眼睛又滑一下。
 */
export type GazeScript = (t: number) => Look

/**
 * 入场：眼睛绕球一整圈，看起来像球在原地自转。
 *
 * 用 ease-in-out 而不是引擎惯用的 ease-out：这不是一个"落位"的值，是一个在转的
 * 物体。ease-out 会把三分之二的圈数塞进前 0.3 秒，那是抽一下，不是旋转。
 */
export const tourLook: GazeScript = (t) => ({
  yaw: 0,
  pitch: 0,
  mix: 0,
  spin: SPIN * (1 - easings.easeInOutCubic(clamp(t / TOUR_TIME))),
  wander: 1
})

export interface Aim {
  /** 目标点相对形象中心的水平偏差，-1 到 1（右为正） */
  nx: number
  /** 垂直偏差，-1 到 1（屏幕向下为正） */
  ny: number
  /** 跟随的接管程度，0 = 姿态自己说了算，1 = 完全看向目标 */
  mix: number
}

export function lookTarget({ nx, ny, mix }: Aim): Look {
  return {
    yaw: nx * YAW_MAX,
    // 引擎里 pitch 为正是抬头，而屏幕 y 向下
    pitch: PITCH - ny * PITCH_MAX,
    mix,
    spin: 0,
    // 有目标可看时，静息的视线漂移要关掉：叠加上去它会像在追光标却永远追不上
    wander: 0
  }
}
