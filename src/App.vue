<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ACCENT, PAPER } from '@/avatar/palette'
import { COPY, STATE_LABELS, replyTo } from '@/copy'
import Avatar from '@/stage/Avatar.vue'
import { useBot } from '@/stage/useBot'

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const avatar = ref<InstanceType<typeof Avatar> | null>(null)
const bot = useBot(() => avatar.value?.svg ?? null, { reducedMotion })

const wrap = ref<HTMLElement | null>(null)
const caret = ref<HTMLElement | null>(null)

/** 正在放入场：决定文字要不要走浮现动画。 */
const intro = ref(false)
const dragging = ref(false)
const typed = ref('')
const reply = ref('')

/** 拖拽时身体的位移与形变；松手后归零，靠 CSS 弹回去。 */
const offset = ref({ x: 0, y: 0, sx: 1, sy: 1, rot: 0 })

const label = computed(() => STATE_LABELS[bot.state.value])
const pad = (n: number) => String(n).padStart(2, '0')

/* ------------------------------------------------------------- 拖拽 / 点击 */

let drag: {
  id: number
  x0: number
  y0: number
  x: number
  y: number
  t: number
  moved: boolean
} | null = null

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  try {
    wrap.value?.setPointerCapture(event.pointerId)
  } catch {
    // 指针已经不在了（触屏手指抬起等）：抓不住也不影响后面的拖拽
  }
  drag = {
    id: event.pointerId,
    x0: event.clientX,
    y0: event.clientY,
    x: event.clientX,
    y: event.clientY,
    t: performance.now(),
    moved: false
  }
}

function onPointerMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id) return
  const dx = event.clientX - drag.x0
  const dy = event.clientY - drag.y0
  if (!drag.moved && Math.hypot(dx, dy) < 6) return
  drag.moved = true
  dragging.value = true

  // 按速度拉伸：往哪边甩，哪边就长一点，另一边压扁一点
  const now = performance.now()
  const dt = Math.max(1, now - drag.t) / 1000
  const vx = (event.clientX - drag.x) / dt
  const vy = (event.clientY - drag.y) / dt
  drag.x = event.clientX
  drag.y = event.clientY
  drag.t = now

  const stretch = Math.min(0.22, Math.hypot(vx, vy) / 4000)
  const horizontal = Math.abs(vx) >= Math.abs(vy)
  offset.value = {
    x: dx,
    y: dy,
    sx: 1 + (horizontal ? stretch : -stretch * 0.6),
    sy: 1 + (horizontal ? -stretch * 0.6 : stretch),
    rot: Math.max(-10, Math.min(10, vx / 260))
  }
}

function onPointerUp(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id) return
  const wasDrag = drag.moved
  drag = null
  dragging.value = false
  offset.value = { x: 0, y: 0, sx: 1, sy: 1, rot: 0 }
  if (!wasDrag) onClick()
}

/** 第一下立刻眨眼（不等），第三下爆散。 */
let clicks = 0
let clickTimer: ReturnType<typeof setTimeout> | undefined

function onClick() {
  clicks++
  clearTimeout(clickTimer)
  if (clicks >= 3) {
    clicks = 0
    bot.burst()
    return
  }
  if (clicks === 1) bot.poke()
  clickTimer = setTimeout(() => {
    clicks = 0
  }, 520)
}

/* ------------------------------------------------------------------- 滚轮 */

let lastStep = 0

function onWheel(event: WheelEvent) {
  if (reducedMotion || Math.abs(event.deltaY) < 4) return
  const now = performance.now()
  if (now - lastStep < 240) return
  lastStep = now
  bot.step(event.deltaY > 0 ? 1 : -1)
}

/* ------------------------------------------------------------------- 打字 */

let typeTimer: ReturnType<typeof setInterval> | undefined

async function afterType() {
  bot.focus()
  if (!typed.value) {
    bot.lookAt(null)
    return
  }
  await nextTick()
  const box = caret.value?.getBoundingClientRect()
  bot.lookAt(box ? { x: box.left, y: box.top + box.height / 2 } : null)
}

function typeOut(line: string) {
  clearInterval(typeTimer)
  reply.value = ''
  let i = 0
  typeTimer = setInterval(() => {
    i++
    reply.value = line.slice(0, i)
    if (i >= line.length) clearInterval(typeTimer)
  }, 45)
  bot.setExpression('heureux')
  bot.hold(6)
}

function submit() {
  const text = typed.value.trim()
  if (!text) return
  typed.value = ''
  bot.lookAt(null)
  bot.play('thinking', 'idle')
  // 思考一小会儿再开口
  setTimeout(() => typeOut(replyTo(text)), 1300)
}

function onKey(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (event.key === 'ArrowRight') {
    bot.step(1)
    return
  }
  if (event.key === 'ArrowLeft') {
    bot.step(-1)
    return
  }
  if (event.key === 'Escape') {
    typed.value = ''
    reply.value = ''
    bot.lookAt(null)
    return
  }
  if (event.key === 'Enter') {
    submit()
    return
  }
  if (event.key === 'Backspace') {
    typed.value = typed.value.slice(0, -1)
    void afterType()
    return
  }
  if (event.key.length === 1) {
    typed.value = (typed.value + event.key).slice(0, 40)
    reply.value = ''
    void afterType()
  }
}

/* ------------------------------------------------------------------- 挂载 */

onMounted(() => {
  window.addEventListener('keydown', onKey)
  window.addEventListener('wheel', onWheel, { passive: true })

  // 入场只在"新到站"时放：刷新和后退都不是到场
  const nav = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined
  const arriving = !nav || nav.type === 'navigate'
  if (arriving && !reducedMotion) {
    intro.value = true
    bot.startIntro()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('wheel', onWheel)
  clearTimeout(clickTimer)
  clearInterval(typeTimer)
})
</script>

<template>
  <main class="stage" :class="{ 'stage--intro': intro }" :style="{ '--body': bot.ink.value }">
    <div class="halo" aria-hidden="true" />

    <header class="hud hud--tl">
      <strong>{{ COPY.name }}</strong>
      <span>{{ COPY.domain }}</span>
    </header>

    <div class="hud hud--tr">
      <span class="hud__index">{{ pad(bot.index.value + 1) }} / {{ pad(bot.total) }}</span>
      <span>{{ label.zh }}</span>
      <span class="hud__en">{{ label.en }}</span>
    </div>

    <div
      ref="wrap"
      class="bot"
      :class="{ 'bot--dragging': dragging }"
      :style="{
        transform: `translate(${offset.x}px, ${offset.y}px) rotate(${offset.rot}deg) scale(${offset.sx}, ${offset.sy})`
      }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <Avatar
        ref="avatar"
        :frame="bot.frame.value"
        :ink="bot.ink.value"
        :paper="PAPER"
        :accent="ACCENT"
      />
    </div>

    <section class="copy">
      <h1 :style="{ '--i': 0 }">{{ COPY.name }}</h1>
      <p v-for="(line, i) in COPY.lines" :key="i" :style="{ '--i': i + 1 }">{{ line }}</p>
      <p class="copy__en" :style="{ '--i': COPY.lines.length + 1 }">{{ COPY.en }}</p>
    </section>

    <div class="hud hud--bl">
      <span v-for="(hint, i) in COPY.hints" :key="i">{{ hint }}</span>
    </div>

    <div class="hud hud--br">
      <p v-if="reply" class="line line--reply">{{ reply }}</p>
      <p v-else-if="typed" class="line">
        <span>{{ typed }}</span><i ref="caret" class="caret" />
      </p>
      <p v-else class="line line--idle">说点什么…</p>
    </div>
  </main>
</template>
