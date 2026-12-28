import { EYE_H, EYE_SPLIT, EYE_W, REST_GAZE, type HeadGaze } from './face'
import { lerp } from './math'
import type { EyeCfg } from './states'

/**
 * 静息表情。
 *
 * 这只形象的脸只有两只**横向**胶囊，所以一切表情都落在四个杠杆上：头部朝向、
 * 两眼夹角、每只眼的长宽比、每只眼自己的倾角（`tilt`）。倾角是唯一能做出
 * "镜像"表情的杠杆：生气要两眼内端下压，难过要内端上抬，光靠头部歪斜两只眼
 * 只会往同一边倒。
 *
 * 16 套表情全部是为横向胶囊重写的。bloub 原版那套是从参考视频里量出来的，
 * 属于它模仿的那个形象，这里不沿用。
 *
 * 一条硬约束：宽高比接近 1 的眼睛是个圆，转多少度都看不出来。所以凡是靠
 * 倾角表意的表情，眼睛必须足够扁或足够长（`expressions.test.ts` 守着这条）。
 */
export type ExpressionId =
  | 'neutre'
  | 'attentif'
  | 'surpris'
  | 'excite'
  | 'heureux'
  | 'hilare'
  | 'colere'
  | 'triste'
  | 'effraye'
  | 'mefiant'
  | 'confus'
  | 'curieux'
  | 'fier'
  | 'timide'
  | 'blase'
  | 'somnolent'

export interface BotExpression {
  id: ExpressionId
  gaze: HeadGaze
  split: number
  eyes: [EyeCfg, EyeCfg]
}

/** `tilt` 是度数，正值 = 胶囊的右端往下走。 */
const eye = (w: number, h: number, tilt = 0, open = 1): EyeCfg => ({ w, h, tilt, open })

/** 两只眼一样大，倾角镜像。 */
const pair = (w: number, h: number, tilt = 0, open = 1): [EyeCfg, EyeCfg] => [
  eye(w, h, tilt, open),
  eye(w, h, -tilt, open)
]

/** 两只眼各写各的：大小、倾角、开合都可以不一样。 */
const asym = (
  w0: number,
  h0: number,
  w1: number,
  h1: number,
  tilt0 = 0,
  tilt1 = 0,
  open0 = 1,
  open1 = 1
): [EyeCfg, EyeCfg] => [eye(w0, h0, tilt0, open0), eye(w1, h1, tilt1, open1)]

export const EXPRESSIONS: BotExpression[] = [
  {
    // 静息：一大一小，这是这只形象的性格
    id: 'neutre',
    gaze: { ...REST_GAZE },
    split: EYE_SPLIT,
    eyes: asym(EYE_W, EYE_H, EYE_W * 0.8, EYE_H * 0.9)
  },
  {
    // 专注：眼睛拉长一点，正对前方
    id: 'attentif',
    gaze: { yaw: 4, pitch: 5, roll: -3 },
    split: 16,
    eyes: asym(0.48, 0.23, 0.4, 0.21)
  },
  {
    // 惊讶：接近正圆的大眼（不靠倾角，所以宽高比可以接近 1）
    id: 'surpris',
    gaze: { yaw: 3, pitch: -3, roll: 0 },
    split: 19,
    eyes: pair(0.46, 0.42)
  },
  {
    // 兴奋：眼睛又长又厚，微微外八
    id: 'excite',
    gaze: { yaw: 6, pitch: -12, roll: 0 },
    split: 19.5,
    eyes: pair(0.52, 0.27, -8)
  },
  {
    // 开心：眯成两道弧，内端上抬
    id: 'heureux',
    gaze: { yaw: 5, pitch: 8, roll: 0 },
    split: 17,
    eyes: pair(0.48, 0.14, 12)
  },
  {
    // 大笑：比开心更细、更斜
    id: 'hilare',
    gaze: { yaw: 4, pitch: 12, roll: 0 },
    split: 18,
    eyes: pair(0.52, 0.11, 16)
  },
  {
    // 生气：内端下压，压得很低
    id: 'colere',
    gaze: { yaw: 3, pitch: 6, roll: 0 },
    split: 17,
    eyes: pair(0.46, 0.15, -20)
  },
  {
    // 难过：反过来内端上抬，视线往下掉
    id: 'triste',
    gaze: { yaw: 3, pitch: -12, roll: 0 },
    split: 16,
    eyes: pair(0.42, 0.2, 16)
  },
  {
    // 害怕：正圆的大眼，头往后缩
    id: 'effraye',
    gaze: { yaw: 2, pitch: -18, roll: 0 },
    split: 20,
    eyes: pair(0.44, 0.44)
  },
  {
    // 怀疑：一只眼正常，另一只眯成一条缝
    id: 'mefiant',
    gaze: { yaw: 12, pitch: 5, roll: -4 },
    split: 16,
    eyes: asym(0.44, 0.21, 0.42, 0.09)
  },
  {
    // 困惑：大小和倾角都不对称
    id: 'confus',
    gaze: { yaw: -12, pitch: 3, roll: 6 },
    split: 16.5,
    eyes: asym(0.46, 0.2, 0.36, 0.22, -10, 14)
  },
  {
    // 好奇：靠歪头
    id: 'curieux',
    gaze: { yaw: 16, pitch: -8, roll: -12 },
    split: 16.5,
    eyes: asym(0.48, 0.22, 0.38, 0.2)
  },
  {
    // 得意：眯眼抬头
    id: 'fier',
    gaze: { yaw: 5, pitch: 15, roll: 0 },
    split: 17,
    eyes: pair(0.48, 0.14, 14)
  },
  {
    // 羞怯：眼睛缩小，躲到一边
    id: 'timide',
    gaze: { yaw: -18, pitch: -13, roll: -5 },
    split: 14,
    eyes: pair(0.34, 0.17)
  },
  {
    // 无趣：两条横缝，视线飘走
    id: 'blase',
    gaze: { yaw: -20, pitch: 2, roll: 0 },
    split: 16,
    eyes: pair(0.46, 0.1)
  },
  {
    // 困倦：眼皮掉一半（走 `open`，和眨眼同一个机制）
    id: 'somnolent',
    gaze: { yaw: 6, pitch: -8, roll: -2 },
    split: 16,
    eyes: pair(0.44, 0.24, 0, 0.42)
  }
]

export const EXPRESSION_BY_ID = new Map<string, BotExpression>(EXPRESSIONS.map((e) => [e.id, e]))
export const DEFAULT_EXPRESSION = 'neutre'

const lerpEyeCfg = (a: EyeCfg, b: EyeCfg, t: number): EyeCfg => ({
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
  tilt: lerp(a.tilt ?? 0, b.tilt ?? 0, t),
  open: lerp(a.open, b.open, t)
})

/** 两个表情之间插值：换表情是滑过去的，不是跳过去的。 */
export function blendExpression(a: BotExpression, b: BotExpression, t: number): BotExpression {
  return {
    id: b.id,
    gaze: {
      yaw: lerp(a.gaze.yaw, b.gaze.yaw, t),
      pitch: lerp(a.gaze.pitch, b.gaze.pitch, t),
      roll: lerp(a.gaze.roll, b.gaze.roll, t)
    },
    split: lerp(a.split, b.split, t),
    eyes: [lerpEyeCfg(a.eyes[0], b.eyes[0], t), lerpEyeCfg(a.eyes[1], b.eyes[1], t)]
  }
}
