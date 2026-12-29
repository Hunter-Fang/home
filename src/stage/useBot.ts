import { onBeforeUnmount, onMounted, ref, shallowRef, triggerRef, type Ref, type ShallowRef } from 'vue'
import { COLOR_MORPH, colorAt, STATE_COLORS } from '@/avatar/palette'
import { defaultCycle, type Block } from '@/bot/cycles'
import { BotEngine, type BotFrame } from '@/bot/engine'
import { EXPRESSION_BY_ID, EXPRESSIONS, type ExpressionId } from '@/bot/expressions'
import { clamp, easings } from '@/bot/math'
import { RAYON } from '@/bot/repere'
import { SHAPE_BY_ID } from '@/bot/skins'
import { STATE_BY_ID, type StateId } from '@/bot/states'
import { lookTarget, tourLook, TOUR_TIME, TURN_TIME, type GazeScript } from './aim'

/**
 * 舞台的大脑：一只引擎、一只时钟、一条状态时间轴。
 *
 * 引擎本身不知道时间（`engine.sample(t)` 是时间的纯函数），所以这里负责：
 * 推进时钟、按时间轴换状态、换色、把光标位置翻译成视线。
 */

/**
 * 脚本视线接管时的追赶时长。不能是 0：那一刻 `lookAtTime` 会算 0 / 0，
 * 一个 NaN 会永久留在引擎里，眼睛再也静不下来。
 */
const SCRIPT_MORPH = 1 / 60

/** 手动拨动之后，停手多久恢复自动循环。 */
const RESUME_AFTER = 3

export interface Bot {
  frame: ShallowRef<BotFrame>
  /** 身体当前的颜色（换状态时在两个色之间滑动）。 */
  ink: Ref<string>
  state: Ref<StateId>
  /** 时间轴上的第几格。 */
  index: Ref<number>
  expression: Ref<ExpressionId>
  /** 自动循环是否在跑。 */
  auto: Ref<boolean>
  total: number
  /** 手动拨一格。 */
  step(dir: 1 | -1): void
  /** 插播一个状态，播完回到 `then`（不给就接着循环）。 */
  play(id: StateId, then?: StateId): void
  /** 暂停自动循环若干秒。 */
  hold(seconds: number): void
  /** 单击：眨一下眼，顺便换个表情。 */
  poke(): void
  /** 连点三下：爆散或彗星。 */
  burst(): void
  setExpression(id: ExpressionId): void
  /** 让它盯住屏幕上的某个点（打字时盯光标）；`null` = 交还给鼠标。 */
  lookAt(point: { x: number; y: number } | null): void
  /** 打字时用：回到有脸的状态，并停住自动循环。 */
  focus(): void
  startIntro(): void
}

export function useBot(
  svg: () => SVGSVGElement | null,
  opts: { reducedMotion: boolean }
): Bot {
  const blocks: Block[] = defaultCycle()
  const shape = SHAPE_BY_ID.get('squircle')?.radii ?? null
  const engine = new BotEngine(RAYON, 'idle', shape, EXPRESSION_BY_ID.get('neutre') ?? null)

  const frame = shallowRef<BotFrame>(engine.sample(0))
  const state = ref<StateId>('idle')
  const index = ref(0)
  const expression = ref<ExpressionId>('neutre')
  const auto = ref(!opts.reducedMotion)
  const ink = ref(STATE_COLORS.idle)

  let raf = 0
  let last = 0
  /** 场景时钟。标签页切走再回来不会跳帧（rAF 停摆期间不计时）。 */
  let clock = 0
  let blockStart = 0
  let nextAt = Infinity
  let resumeAt = 0
  let thenState: StateId | null = null

  let colorFrom = STATE_COLORS.idle
  let colorTo = STATE_COLORS.idle
  let colorSince = -10
  /** 换色时长：跟着目标状态的 morph 走，颜色和轮廓同时落定。 */
  let colorDuration = COLOR_MORPH

  let scripted: GazeScript | null = null
  let gazeSince = 0
  let aiming = false
  let followSince = 0
  let pointer: { x: number; y: number } | null = null
  let override: { x: number; y: number } | null = null

  const currentColor = () => colorAt(colorFrom, colorTo, colorSince, clock, colorDuration)

  /** 落到时间轴的第 `i` 格。 */
  function enter(i: number, from = 0) {
    const b = blocks[i]
    if (!b) return
    index.value = i
    blockStart = clock - from
    state.value = b.state
    engine.setState(b.state, clock)
    colorFrom = currentColor()
    colorTo = STATE_COLORS[b.state]
    colorSince = clock
    colorDuration = STATE_BY_ID.get(b.state)?.morph ?? COLOR_MORPH
    nextAt = blockStart + b.duration
  }

  function hold(seconds: number) {
    auto.value = false
    resumeAt = clock + seconds
  }

  function step(dir: 1 | -1) {
    scripted = null
    thenState = null
    enter((index.value + dir + blocks.length) % blocks.length)
    hold(RESUME_AFTER)
  }

  function play(id: StateId, then?: StateId) {
    const i = blocks.findIndex((b) => b.state === id)
    if (i < 0) return
    scripted = null
    thenState = then ?? null
    enter(i)
    // 播完这一格再恢复自动循环
    auto.value = false
    resumeAt = nextAt
  }

  function setExpression(id: ExpressionId) {
    const e = EXPRESSION_BY_ID.get(id)
    if (!e) return
    expression.value = id
    engine.setExpression(e, clock)
  }

  function poke() {
    const pool = EXPRESSIONS.filter((e) => e.id !== expression.value)
    const next = pool[Math.floor(Math.random() * pool.length)]
    if (next) setExpression(next.id)
    play('wink', 'idle')
  }

  function burst() {
    play(Math.random() < 0.5 ? 'burst' : 'comet')
  }

  function lookAt(point: { x: number; y: number } | null) {
    override = point
  }

  function focus() {
    if (state.value !== 'idle') play('idle')
    hold(4)
  }

  function startIntro() {
    if (opts.reducedMotion) return
    scripted = tourLook
    gazeSince = clock
    // 起点要"提前一个追赶时长"摆好，否则第一帧是静息视线、第二帧才是脚本的，
    // 眼睛会一步跳过去。
    engine.setLook(tourLook(0), clock - SCRIPT_MORPH, SCRIPT_MORPH)
  }

  function release() {
    if (!aiming) return
    engine.setLook(null, clock, TURN_TIME)
    aiming = false
  }

  function aim() {
    // 只有带静息脸的状态能被外面牵着看；其余状态的视线就是动画本身
    if (!STATE_BY_ID.get(state.value)?.baseFace) {
      release()
      return
    }
    const target = override ?? pointer
    if (!target) {
      release()
      return
    }
    const box = svg()?.getBoundingClientRect()
    // 零尺寸的盒子会让下面的归一化变成 0 / 0，NaN 会被引擎永久记住
    if (!box || box.width === 0 || box.height === 0) return
    if (!aiming) {
      aiming = true
      followSince = clock
    }
    // 每帧重测：形象会被拖动，缓存下来的中心会看偏
    const halfW = Math.max(1, window.innerWidth / 2)
    const halfH = Math.max(1, window.innerHeight / 2)
    engine.setLook(
      lookTarget({
        nx: clamp((target.x - (box.left + box.width / 2)) / halfW, -1, 1),
        ny: clamp((target.y - (box.top + box.height / 2)) / halfH, -1, 1),
        mix: easings.easeOutQuint(clamp((clock - followSince) / TURN_TIME))
      }),
      clock
    )
  }

  function onPointerMove(event: PointerEvent) {
    // 触屏没有"悬停的光标"：手指抬起后眼睛会僵在最后一点上，看起来像 bug
    if (event.pointerType === 'touch') return
    pointer = { x: event.clientX, y: event.clientY }
  }

  function onPointerLeave() {
    pointer = null
  }

  function tick(ms: number) {
    raf = requestAnimationFrame(tick)
    const dt = last ? Math.min((ms - last) / 1000, 0.064) : 0
    last = ms
    clock += dt

    if (!auto.value && !opts.reducedMotion && clock >= resumeAt) auto.value = true

    if (clock >= nextAt) {
      if (thenState) {
        const target = thenState
        thenState = null
        enter(blocks.findIndex((b) => b.state === target))
        auto.value = !opts.reducedMotion
      } else if (auto.value) {
        enter((index.value + 1) % blocks.length)
      }
    }

    if (scripted) {
      engine.setLook(scripted(clock - gazeSince), clock, SCRIPT_MORPH)
      // tourLook 自己以 mix: 0 收尾，所以没有东西要释放
      if (clock - gazeSince >= TOUR_TIME) scripted = null
    } else {
      aim()
    }

    frame.value = engine.sample(clock)
    triggerRef(frame)
    ink.value = currentColor()
  }

  onMounted(() => {
    enter(0)
    window.addEventListener('pointermove', onPointerMove)
    document.addEventListener('pointerleave', onPointerLeave)
    raf = requestAnimationFrame(tick)
  })

  onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    window.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('pointerleave', onPointerLeave)
  })

  return {
    frame,
    ink,
    state,
    index,
    expression,
    auto,
    total: blocks.length,
    step,
    play,
    hold,
    poke,
    burst,
    setExpression,
    lookAt,
    focus,
    startIntro
  }
}
