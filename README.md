# hunterfang.com

大锤的主页：一屏、一个会动的形象、几句话。

形象引擎来自 [bloub](https://github.com/jeremy-prt/bloub)（MIT，许可见
`licenses/bloub-LICENSE.txt`）。原版复刻的是 x.ai 的机器人形象，MIT 只覆盖代码、
不覆盖它模仿的设计，所以这里只借了引擎，形象是重画的：眼睛改成横向胶囊、一大一小，
16 套表情重写，默认体型是方圆形，14 个状态各配一个颜色。差异清单见
`docs/superpowers/specs/2026-12-28-homepage-design.md`。

## 跑起来

```bash
npm install
npm run dev      # http://localhost:5180
npm test         # 引擎回归 + 形象层约束
npm run build    # vue-tsc --noEmit && vite build，产物在 dist/
```

## 部署（Cloudflare Pages）

- 构建命令：`npm run build`
- 输出目录：`dist`
- Node 版本：20

纯静态产物，也可以直接 `npx wrangler pages deploy dist`。

## 目录

| 路径 | 是什么 |
| --- | --- |
| `src/bot/` | 引擎，原样搬自 bloub，保持"无框架、无时钟、`sample(t)` 是时间的纯函数" |
| `src/avatar/palette.ts` | 每个状态的身体颜色与换色曲线 |
| `src/stage/` | 舞台：`useBot.ts`（时钟、时间轴、视线、换色）、`Avatar.vue`（SVG 渲染）、`aim.ts`（视线规则） |
| `src/App.vue` | 一屏布局与全部互动：滚轮、点击、拖拽、连点、打字 |
| `src/copy.ts` | 所有文案、状态名、回复台词 |

## 想改点什么

- 文案、回复台词：`src/copy.ts`
- 颜色：`src/avatar/palette.ts`
- 眼睛尺寸与静息姿态：`src/bot/face.ts` 的 `EYE_W` / `EYE_H` / `REST_GAZE`
- 表情：`src/bot/expressions.ts`
- 各状态自带的眼睛（眨眼、睁大眼、通知…）：`src/bot/states.ts`

改完跑一遍 `npm test`：表情的倾角约束、眼睛是否留在身体里都有测试守着。
