/**
 * 布局属性检查：把页面放到一组宽度下，逐条断言不溢出、不重叠、分段不拆行、
 * 弱化文字的对比度够读。
 *
 * 这几条都是真踩过的坑：手机上文案被英文小字撑出视口、英文小字换行把分隔点甩到
 * 行首、辅助文字弱化到读不清。它们在单元测试里测不出来（需要真实排版），所以放在
 * 浏览器里跑。
 *
 * 跑之前先起服务（npm run dev 或 npm run build && npm run preview），默认地址是
 * http://localhost:5180/ ；要换地址就改下面的 BASE。
 *
 *   npm run test:layout
 */

const BASE = 'http://localhost:5180/'

const SIZES = [
  { w: 320, h: 640, touch: true },
  { w: 360, h: 740, touch: true },
  { w: 390, h: 844, touch: true },
  { w: 414, h: 896, touch: true },
  { w: 640, h: 900, touch: true },
  { w: 768, h: 1024, touch: true },
  { w: 1024, h: 768, touch: false },
  { w: 1280, h: 800, touch: false },
  { w: 1440, h: 900, touch: false },
  { w: 1920, h: 1080, touch: false }
]

const task = await createTaskSpace('homepage layout check')
const page = task.page('p1')
const failures = []

for (const s of SIZES) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {
    width: s.w,
    height: s.h,
    deviceScaleFactor: 1,
    mobile: s.touch
  })
  await page.cdp(
    'Emulation.setTouchEmulationEnabled',
    s.touch ? { enabled: true, maxTouchPoints: 5 } : { enabled: false }
  )
  await page.goto(BASE)
  // 等入场动画走完，文字全部到位
  await page
    .waitForFunction(
      () => [...document.querySelectorAll('.copy > *')].every((el) => getComputedStyle(el).opacity === '1'),
      undefined,
      { timeout: 8000 }
    )
    .catch(() => {})

  const f = await page.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const b = el.getBoundingClientRect()
      return { x: b.left, y: b.top, r: b.right, b: b.bottom }
    }
    const lum = (rgb) => {
      const [r, g, b] = rgb
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map((v) => {
          const c = Number(v) / 255
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const fg = lum(getComputedStyle(el).color)
      const bg = lum(getComputedStyle(document.body).backgroundColor)
      const hi = Math.max(fg, bg)
      const lo = Math.min(fg, bg)
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100
    }
    const segs = [...document.querySelectorAll('.seg')].map((el) => {
      const cs = getComputedStyle(el)
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5
      return { text: (el.textContent || '').trim(), h: Math.round(el.getBoundingClientRect().height), lh: Math.round(lh) }
    })
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      bot: rect('.bot'),
      copy: rect('.copy'),
      sites: rect('.sites'),
      bar: rect('.bar'),
      tl: rect('.hud--tl'),
      tr: rect('.hud--tr'),
      segs,
      contrast: {
        body: contrast('.copy__body'),
        sites: contrast('.sites'),
        hints: contrast('.bar__hints'),
        hud: contrast('.hud')
      }
    }
  })

  const tag = `${s.w}x${s.h}`
  const fail = (msg) => failures.push(`${tag}  ${msg}`)

  if (f.scrollW > f.vw) fail(`横向溢出：文档宽 ${f.scrollW} > 视口 ${f.vw}`)

  for (const [name, r] of Object.entries({ 形象: f.bot, 文案: f.copy, 链接: f.sites, 底栏: f.bar, 左上角标: f.tl, 右上角标: f.tr })) {
    if (!r) continue
    if (r.x < -0.5 || r.r > f.vw + 0.5) fail(`${name}超出左右边界（${Math.round(r.x)}..${Math.round(r.r)}）`)
    if (r.y < -0.5 || r.b > f.vh + 0.5) fail(`${name}超出上下边界（${Math.round(r.y)}..${Math.round(r.b)}）`)
  }

  const hit = (a, b) => a && b && a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5
  if (hit(f.bot, f.copy)) fail('形象与文案重叠')
  if (hit(f.copy, f.sites)) fail('文案与链接重叠')
  if (hit(f.sites, f.bar)) fail('链接与底栏重叠')
  if (hit(f.copy, f.bar)) fail('文案与底栏重叠')
  if (hit(f.bot, f.tr)) fail('形象与右上角标重叠')
  if (hit(f.bot, f.tl)) fail('形象与左上角标重叠')
  if (hit(f.sites, f.tr)) fail('链接与右上角标重叠')
  if (hit(f.sites, f.tl)) fail('链接与左上角标重叠')

  for (const seg of f.segs) {
    if (seg.h > seg.lh * 1.6) fail(`分段被拆行：${seg.text}`)
  }

  for (const [k, v] of Object.entries(f.contrast)) {
    if (v !== null && v < 4.5) fail(`${k} 对比度 ${v} < 4.5`)
  }
}

await task.finish({ keep: [] })

if (failures.length) {
  console.log(`✗ ${failures.length} 处问题`)
  console.log(failures.join('\n'))
  throw new Error('layout check failed')
}
console.log(`✓ ${SIZES.length} 种尺寸全部通过`)
