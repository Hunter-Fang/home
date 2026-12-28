import { describe, expect, it } from 'vitest'
import { BotEngine } from './engine'
import { EXPRESSIONS, EXPRESSION_BY_ID, blendExpression } from './expressions'
import { radiusAtAngle } from './shape'
import { SHAPE_BY_ID } from './skins'

/** 这只形象默认的体型：方圆形。 */
const squircle = () => SHAPE_BY_ID.get('squircle')!.radii

/** 渲染出来的眼睛 → 屏幕上的位置、尺寸、长轴角度。 */
function rendu(matrix: string, w: number, h: number) {
  const [a, b, c, d, e, f] = /matrix\(([^)]+)\)/.exec(matrix)![1]!.split(',').map(Number) as number[]
  return {
    x: e!,
    y: f!,
    largeur: Math.hypot(a!, b!) * w,
    hauteur: Math.hypot(c!, d!) * h,
    /** 长轴（局部 x 轴）在屏幕上的角度，度 */
    axe: (Math.atan2(b!, a!) * 180) / Math.PI
  }
}

describe('表情目录', () => {
  it('有 16 套表情，id 不重复', () => {
    expect(EXPRESSIONS).toHaveLength(16)
    expect(new Set(EXPRESSIONS.map((e) => e.id)).size).toBe(16)
    expect(EXPRESSION_BY_ID.size).toBe(16)
  })

  it('静息表情的两只眼一大一小，且都是横向的', () => {
    const [a, b] = EXPRESSION_BY_ID.get('neutre')!.eyes
    expect(a!.w).toBeGreaterThan(a!.h)
    expect(b!.w).toBeGreaterThan(b!.h)
    expect(a!.w).toBeGreaterThan(b!.w)
  })

  /**
   * 宽高比接近 1 的眼睛是个圆：转多少度都一个样，倾角白给。
   * 凡是靠倾角表意的表情，眼睛必须足够扁或足够长。
   */
  it('只给足够扁或足够长的眼睛加倾角', () => {
    for (const e of EXPRESSIONS) {
      for (const oeil of e.eyes) {
        const tilt = Math.abs(oeil.tilt ?? 0)
        if (tilt < 1) continue
        const rapport = oeil.w / oeil.h
        const seuil = tilt >= 20 ? [0.6, 1.7] : [0.8, 1.25]
        expect(
          rapport < seuil[0]! || rapport > seuil[1]!,
          `${e.id}: 宽高比 ${rapport.toFixed(2)} 太接近 1，倾角 ${tilt}° 看不出来`
        ).toBe(true)
      }
    }
  })

  it('生气和难过是镜像的，方向相反', () => {
    const angles = (id: string) => {
      const f = new BotEngine(100, 'idle', squircle(), EXPRESSION_BY_ID.get(id)!).sample(1)
      const e = EXPRESSION_BY_ID.get(id)!
      return f.eyes.map((oeil, i) => rendu(oeil.matrix, e.eyes[i]!.w, e.eyes[i]!.h).axe)
    }
    const colere = angles('colere')
    const triste = angles('triste')
    // 镜像：两只眼往相反方向倒
    expect(Math.sign(colere[0]!)).toBe(-Math.sign(colere[1]!))
    expect(Math.sign(triste[0]!)).toBe(-Math.sign(triste[1]!))
    // 两种情绪互相相反
    expect(Math.sign(colere[0]!)).toBe(-Math.sign(triste[0]!))
  })

  it('16 套表情的眼睛都留在方圆形身体里', () => {
    for (const e of EXPRESSIONS) {
      const f = new BotEngine(100, 'idle', squircle(), e).sample(1)
      expect(f.eyes, e.id).toHaveLength(2)
      for (let i = 0; i < 2; i++) {
        const r = rendu(f.eyes[i]!.matrix, e.eyes[i]!.w, e.eyes[i]!.h)
        // 眼睛的半对角线：最远的角也得在里面
        const demi = Math.hypot(r.largeur, r.hauteur) / 2
        const bord = radiusAtAngle(squircle(), Math.atan2(r.y, r.x)) * 100
        expect(Math.hypot(r.x, r.y) + demi, `${e.id} 第 ${i} 只眼`).toBeLessThan(bord * 1.05)
      }
    }
  })
})

describe('换表情', () => {
  it('几何是单调插值的', () => {
    const de = EXPRESSION_BY_ID.get('neutre')!
    const vers = EXPRESSION_BY_ID.get('surpris')!
    const largeurs = [0, 0.25, 0.5, 0.75, 1].map((t) => blendExpression(de, vers, t).eyes[0]!.w)
    for (let i = 1; i < largeurs.length; i++) {
      expect(largeurs[i]!).toBeGreaterThan(largeurs[i - 1]!)
    }
  })

  it('是滑过去的，不是跳过去的', () => {
    const cible = EXPRESSION_BY_ID.get('surpris')!
    const e = new BotEngine(100, 'idle', squircle(), EXPRESSION_BY_ID.get('neutre')!)
    e.setExpression(cible, 1)

    // 刚换的那一帧还不是目标形状……
    const tot = e.sample(1.02).eyes[0]!.d
    const arrive = new BotEngine(100, 'idle', squircle(), cible).sample(1).eyes[0]!.d
    expect(tot).not.toBe(arrive)
    // ……morph 走完才是
    expect(e.sample(1 + BotEngine.SHAPE_MORPH + 0.05).eyes[0]!.d).toBe(arrive)
  })

  it('morph 期间仍然是时间的纯函数', () => {
    const e = new BotEngine(100, 'idle', squircle(), EXPRESSION_BY_ID.get('neutre')!)
    e.setExpression(EXPRESSION_BY_ID.get('colere')!, 1)
    const milieu = e.sample(1.12).eyes[0]!.matrix
    e.sample(3)
    expect(e.sample(1.12).eyes[0]!.matrix).toBe(milieu)
  })

  it('表情只作用在静息状态上', () => {
    const expr = EXPRESSION_BY_ID.get('surpris')!
    // wink 自带它的表情（一只眼眨掉），不该被静息表情盖掉
    const nu = new BotEngine(100, 'wink', squircle()).sample(1)
    const habille = new BotEngine(100, 'wink', squircle(), expr).sample(1)
    expect(habille.eyes[0]!.d).toBe(nu.eyes[0]!.d)

    const repos = new BotEngine(100, 'idle', squircle(), expr).sample(1)
    const reposNu = new BotEngine(100, 'idle', squircle()).sample(1)
    expect(repos.eyes[0]!.d).not.toBe(reposNu.eyes[0]!.d)
  })
})
