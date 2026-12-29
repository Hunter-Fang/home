import type { StateId } from '@/bot/states'

/**
 * 页面上所有的话都在这里。改文案不动逻辑。
 */
export const COPY = {
  name: '大锤',
  domain: 'hunterfang.com',
  /** 首屏第一句：这块的视觉重点。 */
  lead: '来自武汉的产品小白，喜欢乱折腾。',
  /** 下面两句：辅助信息。 */
  lines: ['古典产品经理的淘汰者，AI 连续琢磨者。', '向往为自己劳动，正在寻找为自己工作的新机会。'],
  /** 英文小字。分段渲染：换行时不会把分隔点甩到行首。 */
  en: ['Product tinkerer from Wuhan', 'ex-classical PM', 'AI ponderer'],
  /** 底栏操作提示：键鼠。 */
  hints: ['滚轮 / ← → 拨动状态', '单击眨眼 · 拖拽 · 连点三下爆散', '任意键打字，回车发送'],
  /** 底栏操作提示：触屏（没有滚轮和键盘）。 */
  touchHints: ['单击眨眼', '拖拽', '连点三下爆散']
}

/** 右上角显示的状态名。 */
export const STATE_LABELS: Record<StateId, { zh: string; en: string }> = {
  idle: { zh: '静止', en: 'idle' },
  thinking: { zh: '思考', en: 'thinking' },
  wink: { zh: '眨眼', en: 'wink' },
  wide: { zh: '睁大眼', en: 'wide' },
  alert: { zh: '警示', en: 'alert' },
  notify: { zh: '通知', en: 'notify' },
  exclaim: { zh: '感叹号', en: 'exclaim' },
  sleep: { zh: '休眠', en: 'sleep' },
  egg: { zh: '蛋形', en: 'egg' },
  hexagon: { zh: '六边形', en: 'hexagon' },
  play: { zh: '播放', en: 'play' },
  orbit: { zh: '轨道', en: 'orbit' },
  burst: { zh: '爆散', en: 'burst' },
  comet: { zh: '彗星', en: 'comet' },
  swirl: { zh: '漩涡', en: 'swirl' }
}

/**
 * 回车之后它说什么。命中关键词就用那一组，否则从默认池里随机挑。
 * 纯硬编码，不接任何模型。
 */
export const REPLY_GROUPS: Array<{ keys: string[]; lines: string[] }> = [
  {
    keys: ['你好', '您好', 'hi', 'hello', 'hey', '在吗', '在不在', '嗨', '哈喽'],
    lines: ['你好，我是大锤。', '在的，在的。', '嗨，我是大锤，一个喜欢乱折腾的产品小白。']
  },
  {
    keys: ['你是谁', '名字', '叫什么', '自我介绍', '大锤'],
    lines: ['我是大锤，一个喜欢乱折腾的产品小白。', '大锤本人，数字分身在这儿。']
  },
  {
    keys: ['武汉', '过早', '热干面', '豆皮', '糊汤粉'],
    lines: ['武汉的过早，你吃了冇？', '热干面要趁热拌。', '豆皮配糊汤粉，神仙不换。']
  },
  {
    keys: ['产品', 'pm', '需求', 'prd', '原型', '文档'],
    lines: ['这个需求，我得先想想。', '我先去写个 PRD。', '产品经理的尽头是继续做产品。']
  },
  {
    keys: ['ai', '模型', 'agent', '琢磨', '大模型', '提示词'],
    lines: ['AI 不会淘汰人，会用 AI 的人会。', '正在连续琢磨中，可以打断。', '这个我得先做个 MVP。']
  },
  {
    keys: ['工作', '机会', '招聘', 'offer', '合作', '活儿', '项目'],
    lines: ['正在找，欢迎介绍。', '如果这都不算新机会，那什么算？', '来聊，我最喜欢聊这个。']
  },
  {
    keys: ['淘汰', '古典', '过时'],
    lines: ['古典产品经理已下线，AI 琢磨者上线中。', '被淘汰的是打法，不是人。']
  },
  {
    keys: ['累', '加班', '困', '睡', '熬夜', '休息'],
    lines: ['周末也在琢磨，不算加班。', '累了就歇一会儿，琢磨不着急。', '我先休眠一下。']
  },
  {
    keys: ['谢谢', '感谢', 'thx', 'thanks', '牛', '厉害', '好看', '酷'],
    lines: ['不用谢。', '小事。', '嘿嘿。']
  },
  {
    keys: ['再见', '拜拜', 'bye', '回见'],
    lines: ['回见。', '拜拜，随时来找我。']
  }
]

const DEFAULT_REPLIES = [
  '我在。',
  '别戳了，我正在琢磨。',
  '乱折腾是美德。',
  '别问，问就是在迭代。',
  '你说得对，但我先跑个 demo。',
  '这个想法，先记下来。',
  '为自己劳动，从今天开始。',
  '正在连续琢磨中，可以打断。',
  '这个需求，我得先想想。',
  '我先去写个 PRD。'
]

let lastReply = ''

/**
 * 命中判定：拉丁关键词按整词匹配，中文按子串。
 *
 * 之前一律用 `includes`，于是 "email" 里的 "ai"、"npm" 里的 "pm"、"main" 里的 "ai"
 * 都会误命中，回答的是完全不相干的话题。
 */
const LATIN = /^[a-z0-9]+$/

export function hits(text: string, key: string): boolean {
  if (!LATIN.test(key)) return text.includes(key)
  return new RegExp(`(^|[^a-z0-9])${key}([^a-z0-9]|$)`).test(text)
}

/** 输入一句话，返回一句回复。同一句不连着出现两次。 */
export function replyTo(input: string): string {
  const text = input.trim().toLowerCase()
  const group = REPLY_GROUPS.find((g) => g.keys.some((k) => hits(text, k)))
  const pool = group?.lines ?? DEFAULT_REPLIES
  const candidates = pool.filter((l) => l !== lastReply)
  const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0] ?? '我在。'
  lastReply = pick
  return pick
}
