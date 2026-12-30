import { describe, expect, it } from 'vitest'
import { SEQUENCE, STATES } from '@/bot/states'
import { COPY, REPLY_GROUPS, SITES, STATE_LABELS, hits, replyTo } from './copy'

describe('文案', () => {
  it('该有的字段都在', () => {
    expect(COPY.name).toBeTruthy()
    expect(COPY.domain).toBeTruthy()
    expect(COPY.lead).toBeTruthy()
    expect(COPY.lines.length).toBeGreaterThan(0)
    expect(COPY.hints.length).toBeGreaterThan(0)
    expect(COPY.touchHints.length).toBeGreaterThan(0)
  })

  it('站点入口都有名字和 https 链接，且不重复', () => {
    expect(SITES.length).toBeGreaterThan(0)
    for (const site of SITES) {
      expect(site.label, site.href).toBeTruthy()
      expect(site.href, site.label).toMatch(/^https:\/\//)
    }
    expect(new Set(SITES.map((s) => s.href)).size).toBe(SITES.length)
  })

  it('每个状态都有中英文名，时间轴上的状态一个不缺', () => {
    for (const s of STATES) {
      expect(STATE_LABELS[s.id].zh, s.id).toBeTruthy()
      expect(STATE_LABELS[s.id].en, s.id).toBeTruthy()
    }
    for (const id of SEQUENCE) expect(STATE_LABELS[id]).toBeDefined()
  })
})

describe('回复的关键词', () => {
  it('拉丁关键词只按整词命中', () => {
    // 反例：这些词里都藏着拉丁关键词当子串
    expect(hits('email', 'ai')).toBe(false)
    expect(hits('npm', 'pm')).toBe(false)
    expect(hits('main', 'ai')).toBe(false)
    expect(hits('champion', 'pm')).toBe(false)
    // 正例
    expect(hits('ai', 'ai')).toBe(true)
    expect(hits('say hi there', 'hi')).toBe(true)
    expect(hits('hi!', 'hi')).toBe(true)
    expect(hits('用 ai 写代码', 'ai')).toBe(true)
  })

  it('中文关键词按子串命中', () => {
    expect(hits('你好啊', '你好')).toBe(true)
    expect(hits('请问产品经理', '产品')).toBe(true)
  })

  it('关键词本身都是小写（匹配前输入会被转小写）', () => {
    for (const g of REPLY_GROUPS) {
      for (const k of g.keys) expect(k, k).toBe(k.toLowerCase())
    }
  })

  it('关键词不重复，每组至少两句（不然"不连着说同一句"做不到）', () => {
    const keys = REPLY_GROUPS.flatMap((g) => g.keys)
    expect(new Set(keys).size).toBe(keys.length)
    for (const g of REPLY_GROUPS) expect(g.lines.length).toBeGreaterThanOrEqual(2)
  })
})

describe('replyTo', () => {
  it('永远有话可说，且不连着说同一句', () => {
    const inputs = ['', '  ', '你好', 'hello', '产品', 'ai', 'email', 'npm', 'zzz', '武汉', '工作']
    let last = ''
    for (let i = 0; i < 400; i++) {
      const out = replyTo(inputs[i % inputs.length]!)
      expect(out.length).toBeGreaterThan(0)
      expect(out, `第 ${i} 次`).not.toBe(last)
      last = out
    }
  })
})
