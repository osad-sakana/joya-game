// 煩悩の人魂。語ごとに1度だけ描いて使い回す。成仏する時は金色の絵に入れ替わる。
const Spirits = (() => {
  const { TAU, FONT, layout, createLayer, gradient } = Scene
  const SMALL = { body: ['#a678e8', '#5b2f98', '#2a1258'], aura: '150,90,255', eye: '#ffe66b', edge: 'rgba(215,185,255,.6)', text: '#ffffff' }
  const BOSS = { body: ['#ff7b5a', '#a3142f', '#40061c'], aura: '255,50,70', eye: '#ffef7a', edge: 'rgba(255,190,150,.75)', text: '#fff6e0' }
  const GOLD = { body: ['#fffbe0', '#ffd873', '#e89a2c'], aura: '255,205,95', eye: '#fffdf0', edge: 'rgba(255,255,235,.95)', text: '#6b3500' }
  let cache = new Map()

  const fontSize = (b, unit) => (b.boss ? Math.min(unit * 0.085, (unit * 0.4) / [...b.word].length) : Math.max(11, unit * 0.025) * b.scale)

  // ポップ版: まるい色とりどりのおばけ
  const CANDY = [['#ff9ad5', '#ff5fb0'], ['#8fe8ff', '#3fc0f5'], ['#b6f58a', '#5fd36a'], ['#ffe680', '#ffc02e'], ['#c9a6ff', '#9565f5'], ['#ffb58a', '#ff7d4d']]
  const candy = (word) => CANDY[[...word].reduce((sum, ch) => sum + ch.codePointAt(0), 0) % CANDY.length]

  function paintPop(c, word, size, w, h, gold, boss) {
    const [light, deep] = gold ? ['#fffbd0', '#ffd23f'] : boss ? ['#ff7a8a', '#f02a55'] : candy(word)
    c.strokeStyle = Theme.ink
    c.lineWidth = size * 0.13
    c.lineJoin = 'round'
    c.fillStyle = boss ? '#ffe27a' : deep
    ;[-1, 1].forEach((side) => {
      c.beginPath()
      c.moveTo(side * w * 0.3, -h * 0.85)
      c.quadraticCurveTo(side * w * 0.5, -h * 1.5, side * w * 0.72, -h * (boss ? 1.7 : 1.35))
      c.quadraticCurveTo(side * w * 0.85, -h, side * w * 0.8, -h * 0.5)
      c.closePath()
      c.fill()
      c.stroke()
    })
    c.beginPath()
    c.roundRect(-w, -h, w * 2, h * 2, h * 0.95)
    c.fillStyle = gradient(c, 0, -h, 0, h, [light, deep])
    c.fill()
    c.stroke()
    c.fillStyle = 'rgba(255,255,255,.55)'
    c.beginPath()
    c.ellipse(-w * 0.62, -h * 0.6, size * 0.28, size * 0.12, -0.4, 0, TAU)
    c.fill()
    c.font = `bold ${size}px ${FONT}`
    c.lineWidth = size * 0.24
    c.strokeText(word, 0, h * 0.36)
    c.fillStyle = '#fff'
    c.fillText(word, 0, h * 0.36)
  }

  // 炎のように上が揺らめく輪郭
  function flame(c, w, h) {
    c.beginPath()
    c.moveTo(-w, h * 0.1)
    c.bezierCurveTo(-w, -h * 0.55, -w * 0.72, -h * 0.75, -w * 0.62, -h * 1.25)
    c.bezierCurveTo(-w * 0.42, -h * 0.95, -w * 0.3, -h * 0.85, -w * 0.12, -h * 1.05)
    c.bezierCurveTo(-w * 0.05, -h * 1.25, w * 0.05, -h * 1.5, w * 0.18, -h * 1.7)
    c.bezierCurveTo(w * 0.17, -h * 1.2, w * 0.4, -h * 0.9, w * 0.62, -h * 1.15)
    c.bezierCurveTo(w * 0.65, -h * 0.8, w, -h * 0.6, w, h * 0.1)
    c.bezierCurveTo(w, h * 0.85, w * 0.5, h, 0, h)
    c.bezierCurveTo(-w * 0.5, h, -w, h * 0.85, -w, h * 0.1)
    c.closePath()
  }

  function paint(c, word, size, w, h, p, boss) {
    c.save()
    c.scale(1, (h * 2.4) / (w * 1.5))
    const aura = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.5)
    aura.addColorStop(0, `rgba(${p.aura},.6)`)
    aura.addColorStop(0.6, `rgba(${p.aura},.2)`)
    aura.addColorStop(1, `rgba(${p.aura},0)`)
    c.fillStyle = aura
    c.fillRect(-w * 1.5, -w * 1.5, w * 3, w * 3)
    c.restore()
    if (boss) {
      c.fillStyle = '#f3dfb4'
      ;[-1, 1].forEach((side) => {
        c.beginPath()
        c.moveTo(side * w * 0.5, -h * 0.75)
        c.quadraticCurveTo(side * w * 0.72, -h * 1.3, side * w * 0.66, -h * 1.95)
        c.quadraticCurveTo(side * w * 0.95, -h * 1.2, side * w * 0.72, -h * 0.55)
        c.fill()
      })
    }
    flame(c, w, h)
    c.fillStyle = gradient(c, 0, -h * 1.5, 0, h, p.body)
    c.fill()
    c.strokeStyle = p.edge
    c.lineWidth = Math.max(0.8, size * 0.06)
    c.stroke()
    // つり上がった目
    ;[-1, 1].forEach((side) => {
      c.save()
      c.translate(side * size * (boss ? 0.95 : 0.6), -h * 0.62)
      c.rotate(side * -0.4)
      c.fillStyle = p.eye
      c.beginPath()
      c.ellipse(0, 0, size * 0.22, size * 0.1, 0, 0, TAU)
      c.fill()
      c.restore()
    })
    c.font = `bold ${size}px ${FONT}`
    c.lineWidth = size * 0.16
    c.lineJoin = 'round'
    c.strokeStyle = p === GOLD ? 'rgba(255,250,220,.7)' : 'rgba(20,4,45,.75)'
    c.strokeText(word, 0, h * 0.18)
    c.fillStyle = p.text
    c.fillText(word, 0, h * 0.18)
  }

  function sprite(b, unit, gold) {
    const size = fontSize(b, unit)
    const key = `${b.word}|${size.toFixed(1)}|${b.boss}|${gold}`
    const hit = cache.get(key)
    if (hit) return hit
    const w = ([...b.word].length * size + size * 1.3) / 2
    const h = size * Theme.pick(1.05, 1.3)
    const halfW = w * 1.5
    const halfH = h * 2.4
    const image = createLayer(halfW * 2, halfH * 2, (c) => (Theme.pop
      ? paintPop(c, b.word, size, w, h, gold, b.boss)
      : paint(c, b.word, size, w, h, gold ? GOLD : b.boss ? BOSS : SMALL, b.boss)), halfW, halfH)
    const made = { image, halfW, halfH, size, eyeY: -h * 0.45 }
    cache = new Map([...cache, [key, made]])
    return made
  }

  const clear = () => { cache = new Map() }

  function stamp(g, s, alpha) {
    if (alpha <= 0) return
    g.globalAlpha = alpha
    g.drawImage(s.image, -s.halfW, -s.halfH, s.halfW * 2, s.halfH * 2)
  }

  // 普段は鐘を見ながらまばたきする。mood があればその表情
  function eyeMood(b, t, bellX, mood) {
    if (mood) return mood
    if ((t + b.phase) % 3.7 < 0.12) return 'blink'
    if (b.boss) return 'angry'
    return b.x < bellX ? 'right' : 'left'
  }

  // strain: 息に耐えて踏ん張る強さ 0〜1。hop: 跳ねる高さ 0〜1。sweat: 冷や汗
  function drifting(g, W, H, b, t, { mood, strain = 0, hop = 0, sweat = false } = {}) {
    const { unit, x: bellX } = layout(W, H)
    g.save()
    const away = b.x < bellX ? -1 : 1
    const power = strain * (b.boss ? 0.4 : 1)
    g.translate(b.x, b.y - hop * unit * (b.boss ? 0.035 : 0.03))
    g.rotate(Math.sin(b.phase * 1.4) * 0.07 + power * (away * 0.28 + Math.sin(t * 34 + b.phase * 9) * 0.07))
    const breathe = 1 + Math.sin(t * 3 + b.phase * 5) * 0.035
    g.scale((1 + power * 0.2) / breathe, breathe * (1 - power * 0.14))
    const s = sprite(b, unit, false)
    stamp(g, s, b.boss || Theme.pop ? 1 : 0.92)
    if (Theme.pop) Pop.eyes(g, s.eyeY, s.size, eyeMood(b, t, bellX, mood))
    if (Theme.pop && sweat) Pop.sweat(g, s.size * 1.5, s.eyeY + ((t * 1.2) % 1) * s.size * 0.5, s.size * 0.17)
    g.restore()
  }

  // 飛びながら金色に変わり、光になって消える
  function ascending(g, W, H, b) {
    const { unit } = layout(W, H)
    const turn = Math.min(1, b.age / 0.22)
    const fade = Math.max(0, Math.min(1, (b.life - b.age) / 0.35))
    g.save()
    g.translate(b.x, b.y)
    g.rotate(b.angle)
    const scale = 1 + b.age * (b.rush || 0.5) // rush: 画面の手前へ飛んでくる勢い
    g.scale(scale, scale)
    stamp(g, sprite(b, unit, false), (1 - turn) * fade)
    const gold = sprite(b, unit, true)
    stamp(g, gold, turn * fade)
    if (Theme.pop) {
      g.globalAlpha = fade
      Pop.eyes(g, gold.eyeY, gold.size, turn < 1 ? 'scared' : 'happy')
    }
    g.restore()
  }

  return { drifting, ascending, clear }
})()
