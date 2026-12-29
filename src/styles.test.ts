import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * 全局样式里踩过的两个坑，写成断言。
 *
 * 这两个坑都不是"看起来不对"，而是浏览器把整条规则丢掉、页面照常渲染，
 * 所以只有把规则本身当数据检查才抓得住。
 */
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8')

describe('全局样式', () => {
  it('不含 Vue 专属的 :deep()：它在普通 CSS 里是无效选择器，整条规则会被浏览器丢掉', () => {
    expect(css).not.toContain(':deep(')
  })

  it('入场动画不用 both：both 会把最后一帧一直钉在元素上，盖掉拖拽写进来的 transform', () => {
    const rule = css.match(/\.stage--intro \.bot\s*\{[^}]*\}/)?.[0] ?? ''
    expect(rule).toContain('backwards')
    expect(rule).not.toContain('both')
  })

  it('间距只有七档：4、8、12、16、24、32、48', () => {
    const tokens = [...css.matchAll(/--s-\d:\s*(\d+)px/g)].map((m) => Number(m[1]))
    expect(tokens).toEqual([4, 8, 12, 16, 24, 32, 48])
  })
})
