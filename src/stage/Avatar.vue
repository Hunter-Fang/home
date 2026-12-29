<script setup lang="ts">
import { ref, useId } from 'vue'
import type { BotFrame } from '@/bot/engine'
import { DEMI_VIEWBOX, RAYON } from '@/bot/repere'
import { mixHex } from '@/bot/skins'

/**
 * 形象的渲染器：把引擎吐出来的一帧画成一个 SVG。
 *
 * 画法沿用 bloub：眼睛是打在身体上的**洞**（mask），不是盖在上面的白块，所以
 * 眼睛滑到轮廓边缘时会自己被裁掉；轨道环分前后两半，后半先画、被身体挡住，
 * 前后一夹才读得出是"绕着转"而不是平面的圈。
 */
const props = withDefaults(
  defineProps<{
    frame: BotFrame
    /** 身体颜色 */
    ink: string
    /** 纸色：眼睛的洞透出来的就是它 */
    paper: string
    /** 通知小圆点的颜色 */
    accent: string
    label?: string
  }>(),
  { label: '大锤的数字分身' }
)

const VB = DEMI_VIEWBOX
/**
 * mask 和渐变的 id 必须全页唯一（一个页面两个形象时不能撞）。
 * 用 Vue 的 `useId()` 而不是随机数：随机数撞不撞是概率问题，自增 id 是确定的。
 */
const uid = useId()
const maskId = `bot-mask-${uid}`
const svg = ref<SVGSVGElement | null>(null)

defineExpose({ svg })

/**
 * 一个点就是一个圆，除非状态给了形状（"!" 下面那个点是一滴水滴）。
 * 粒子按 `depth` 往纸色里雾化，越远越淡。
 */
function dotAttrs(dot: BotFrame['dots'][number]) {
  const fill =
    dot.color ?? (dot.depth === undefined ? props.ink : mixHex(props.paper, props.ink, dot.depth))
  const common = { fill, opacity: dot.opacity }
  return dot.d
    ? {
        ...common,
        d: dot.d,
        transform: `translate(${dot.x} ${dot.y}) rotate(${dot.rot ?? 0}) scale(${RAYON})`
      }
    : { ...common, cx: dot.x, cy: dot.y, r: dot.r }
}
</script>

<template>
  <svg
    ref="svg"
    :viewBox="`${-VB} ${-VB} ${VB * 2} ${VB * 2}`"
    role="img"
    :aria-label="props.label"
  >
    <defs>
      <mask
        :id="maskId"
        maskUnits="userSpaceOnUse"
        :x="-VB"
        :y="-VB"
        :width="VB * 2"
        :height="VB * 2"
      >
        <path :d="props.frame.bodyPath" fill="#fff" />
        <path
          v-for="(eye, i) in props.frame.eyes"
          :key="i"
          :d="eye.d"
          :transform="eye.matrix"
          :opacity="eye.alpha"
          fill="#000"
        />
        <circle
          v-if="props.frame.notch"
          :cx="props.frame.notch.x"
          :cy="props.frame.notch.y"
          :r="props.frame.notch.r"
          fill="#000"
        />
      </mask>

      <linearGradient
        v-for="arc in props.frame.arcs"
        :id="`${uid}-${arc.id}`"
        :key="arc.id"
        gradientUnits="userSpaceOnUse"
        :x1="arc.grad.x1"
        :y1="arc.grad.y1"
        :x2="arc.grad.x2"
        :y2="arc.grad.y2"
      >
        <stop
          v-for="(c, i) in arc.grad.stops"
          :key="i"
          :offset="i / (arc.grad.stops.length - 1)"
          :stop-color="c"
        />
      </linearGradient>
    </defs>

    <!-- 轨道环的后半：先画，所以被身体挡住 -->
    <g fill="none" stroke-linecap="round">
      <path
        v-for="arc in props.frame.arcs"
        :key="`b${arc.id}`"
        :d="arc.back"
        :stroke="`url(#${uid}-${arc.id})`"
        :stroke-width="arc.width"
        :opacity="arc.opacity"
      />
    </g>

    <!-- 爆散的粒子：它们要从核的后面被吞进去 -->
    <g v-if="props.frame.dotsBehind">
      <component
        :is="dot.d ? 'path' : 'circle'"
        v-for="(dot, i) in props.frame.dots"
        :key="`pb${i}`"
        v-bind="dotAttrs(dot)"
      />
    </g>

    <g :opacity="props.frame.bodyAlpha">
      <!--
        身体后面垫一层纸色：眼睛是洞，洞会透出后面画的东西——而轨道环的后半和
        爆散的粒子正好画在后面。没有这层，绕到球后面的环会从眼睛里露出来。
      -->
      <path :d="props.frame.bodyPath" :fill="props.paper" />
      <g :mask="`url(#${maskId})`">
        <rect :x="-VB" :y="-VB" :width="VB * 2" :height="VB * 2" :fill="props.ink" />
      </g>
    </g>

    <g v-if="!props.frame.dotsBehind">
      <component
        :is="dot.d ? 'path' : 'circle'"
        v-for="(dot, i) in props.frame.dots"
        :key="`pf${i}`"
        v-bind="dotAttrs(dot)"
      />
    </g>

    <circle
      v-if="props.frame.notif"
      :cx="props.frame.notif.x"
      :cy="props.frame.notif.y"
      :r="props.frame.notif.r"
      :fill="props.accent"
    />

    <!-- 轨道环的前半 -->
    <g fill="none" stroke-linecap="round">
      <path
        v-for="arc in props.frame.arcs"
        :key="`f${arc.id}`"
        :d="arc.front"
        :stroke="`url(#${uid}-${arc.id})`"
        :stroke-width="arc.width"
        :opacity="arc.opacity"
      />
    </g>
  </svg>
</template>
