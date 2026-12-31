// 粒子・雪・数珠・波紋・風。配列は毎回新しく作って返す。
const Effects = (() => {
  const { TAU, FONT, layout, createLayer } = Scene
  const MAX_PARTICLES = 700
  const COLORS = { gold: '255,205,100', ember: '255,120,40', white: '225,235,255', violet: '175,115,255' }
  const PETALS = ['#ffd7e0', '#ffb3c6', '#fff3f0', '#f7c948']
  const rand = (min, max) => min + Math.random() * (max - min)

  const starPath = (c, x, y, outer, inner, points, turn) => {
    c.beginPath()
    for (let i = 0; i < points * 2; i++) {
      const a = turn + (i / (points * 2)) * TAU
      const radius = i % 2 ? inner : outer
      c.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius)
    }
    c.closePath()
  }

  const STARS = { gold: '#ffe14d', ember: '#ff5f9e', white: '#ffffff', violet: '#7de8ff' }

  function paintStar(c, name) {
    starPath(c, 0, 0, 13, 6.5, 5, -Math.PI / 2)
    c.lineJoin = 'round'
    c.lineWidth = 4
    c.strokeStyle = Theme.ink
    c.stroke()
    c.fillStyle = STARS[name]
    c.fill()
  }

  const dots = Object.fromEntries(Object.entries(COLORS).map(([name, rgb]) => [name, createLayer(32, 32, (c) => {
    if (Theme.pop) {
      paintStar(c, name)
      return
    }
    const fill = c.createRadialGradient(0, 0, 0, 0, 0, 16)
    fill.addColorStop(0, 'rgba(255,255,255,1)')
    fill.addColorStop(0.25, `rgba(${rgb},.9)`)
    fill.addColorStop(1, `rgba(${rgb},0)`)
    c.fillStyle = fill
    c.fillRect(-16, -16, 32, 32)
  }, 16, 16)]))

  // 角度の範囲に粒を飛ばす
  const burst = (x, y, count, { color = 'gold', speed, angle = 0, spread = Math.PI, size = 7, life = 0.8, gravity = 0 }) =>
    Array.from({ length: count }, () => {
      const a = angle + rand(-spread, spread)
      const v = speed * rand(0.25, 1)
      return { kind: 'glow', color, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity, size: size * rand(0.5, 1.3), life: life * rand(0.6, 1.2), age: 0 }
    })

  // クリアを祝う花火。円形に開く
  function firework(W, H) {
    const { unit } = layout(W, H)
    const x = rand(W * 0.08, W * 0.92)
    const y = rand(H * 0.08, H * 0.4)
    const names = Object.keys(COLORS)
    const color = names[Math.floor(rand(0, names.length))]
    const speed = unit * rand(0.28, 0.45)
    return Array.from({ length: 26 }, (_, i) => {
      const inner = i % 2 ? 0.55 : 1
      const a = (i / 26) * TAU
      return { kind: 'glow', color, x, y, vx: Math.cos(a) * speed * inner, vy: Math.sin(a) * speed * inner, gravity: unit * 0.18, size: unit * 0.014, life: 1.2, age: 0 }
    })
  }

  // 息が鐘へ吸い込まれる
  function inhale(W, H, power) {
    const { x, y, unit } = layout(W, H)
    const a = rand(0, TAU)
    const d = unit * rand(0.4, 0.75)
    const life = rand(0.45, 0.75)
    return {
      kind: 'glow', color: Math.random() < power ? 'ember' : 'white', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
      vx: (-Math.cos(a) * d) / life - Math.sin(a) * unit * 0.3, vy: (-Math.sin(a) * d) / life + Math.cos(a) * unit * 0.3, gravity: 0, size: rand(4, 10), life, age: 0,
    }
  }

  // 撞くたびに軒から落ちる雪
  function roofSnow(W, H, count) {
    const { x, r, beam, unit } = layout(W, H)
    return Array.from({ length: count }, () => ({
      kind: 'snow', x: x + r * rand(-3.8, 2.4), y: beam - r * rand(0.05, 0.25), vx: rand(-20, 20), vy: rand(0, 40), gravity: unit * 0.9, size: rand(1.5, 4.5), life: 1.1, age: 0,
    }))
  }

  const petal = (W) => ({
    kind: 'petal', color: PETALS[Math.floor(rand(0, PETALS.length))], x: rand(-W * 0.2, W), y: -20, vx: rand(20, 70), vy: rand(50, 110), gravity: 0, size: rand(4, 9), life: 12, age: 0, spin: rand(1, 4),
  })

  // 弾けた後、連打数の数字へ吸い込まれる星
  const collect = (x, y, count, home, options) => burst(x, y, count, options).map((p) => ({ ...p, home, life: 0.8 }))

  function move(p, dt) {
    const next = { ...p, age: p.age + dt, x: p.x + p.vx * dt, y: p.y + p.vy * dt, vy: p.vy + p.gravity * dt }
    if (!p.home || p.age < 0.22) return next
    const pull = 1 - Math.exp(-11 * dt)
    return { ...next, x: p.x + (p.home[0] - p.x) * pull, y: p.y + (p.home[1] - p.y) * pull }
  }

  const step = (particles, dt) => particles
    .map((p) => move(p, dt))
    .filter((p) => p.age < p.life)
    .slice(-MAX_PARTICLES)

  function draw(g, particles, t) {
    g.save()
    particles.filter((p) => p.kind !== 'glow').forEach((p) => {
      const fade = Math.min(1, (p.life - p.age) * 2)
      if (p.kind === 'snow') {
        g.fillStyle = `rgba(240,245,255,${0.9 * fade})`
        g.beginPath()
        g.arc(p.x, p.y, p.size, 0, TAU)
        g.fill()
        return
      }
      g.save()
      g.translate(p.x + Math.sin(t * p.spin + p.size) * 14, p.y)
      g.rotate(t * p.spin)
      g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(t * p.spin * 1.3)))
      g.fillStyle = p.color
      g.beginPath()
      g.ellipse(0, 0, p.size, p.size * 0.65, 0, 0, TAU)
      g.fill()
      g.restore()
    })
    if (!Theme.pop) g.globalCompositeOperation = 'lighter'
    particles.filter((p) => p.kind === 'glow').forEach((p) => {
      const k = 1 - p.age / p.life
      const size = p.size * (0.5 + k) * Theme.pick(1, 1.25)
      g.globalAlpha = Theme.pick(k, Math.min(1, k * 3))
      g.drawImage(dots[p.color], p.x - size, p.y - size, size * 2, size * 2)
    })
    g.restore()
  }

  // 奥行きのある雪。手前ほど大きく速く、ぼける
  const createSnow = (W, H) => Array.from({ length: Math.round(Math.min(170, 70 + W / 10)) }, () => {
    const depth = Math.pow(Math.random(), 2.2)
    return { x: rand(0, W), y: rand(0, H), depth, phase: rand(0, TAU) }
  })

  const wrap = (v, size) => ((v % size) + size) % size

  const stepSnow = (snow, W, H, dt, t, wind, slow) => snow.map((s) => ({
    ...s,
    x: wrap(s.x + (Math.sin(t * 0.9 + s.phase) * 14 + wind * 900 * (0.4 + s.depth)) * dt * slow, W),
    y: wrap(s.y + (26 + s.depth * 95) * dt * slow, H),
  }))

  function drawSnow(g, snow) {
    snow.forEach((s) => {
      if (s.depth > 0.72 && !Theme.pop) {
        const size = 5 + s.depth * 7
        g.globalAlpha = 0.4
        g.drawImage(dots.white, s.x - size, s.y - size, size * 2, size * 2)
        g.globalAlpha = 1
        return
      }
      g.fillStyle = `rgba(245,248,255,${0.35 + s.depth * 0.6})`
      g.beginPath()
      g.arc(s.x, s.y, 0.8 + s.depth * 2.2, 0, TAU)
      g.fill()
    })
  }

  const beadPosition = (W, H, i, total) => {
    const { x, y, r } = layout(W, H)
    const a = Math.PI / 2 + (i / total) * TAU
    return [x + Math.cos(a) * r * 1.92, y - r * 0.2 + Math.sin(a) * r * 1.92]
  }

  // 数珠のゲージ。残りの煩悩が玉の数、貯めた分だけ灯り、撞くたびに1つ弾ける
  function beads(g, W, H, t, { total, cleared, lit, full }) {
    const { r } = layout(W, H)
    const size = r * Theme.pick(0.048, 0.054)
    for (let i = cleared; i < total; i++) {
      const [x, y] = beadPosition(W, H, i, total)
      const on = i < cleared + lit
      g.fillStyle = on ? Theme.pick('#ffb347', `hsl(${i * 10 + t * 120},95%,62%)`) : Theme.pick('rgba(58,32,40,.85)', 'rgba(42,20,88,.6)')
      g.beginPath()
      g.arc(x, y, size, 0, TAU)
      g.fill()
      g.fillStyle = on ? '#fff6d6' : 'rgba(255,235,220,.4)'
      g.beginPath()
      g.arc(x - size * 0.3, y - size * 0.35, size * 0.32, 0, TAU)
      g.fill()
    }
    if (lit === 0 || Theme.pop) return
    g.save()
    g.globalCompositeOperation = 'lighter'
    const pulse = full ? 1.5 + 0.6 * Math.sin(t * 22) : 1
    for (let i = cleared; i < cleared + lit; i++) {
      const [x, y] = beadPosition(W, H, i, total)
      const head = i === cleared + lit - 1 ? 2.2 : 1
      const s = size * 3 * pulse * head
      g.globalAlpha = 0.6
      g.drawImage(full ? dots.ember : dots.gold, x - s, y - s, s * 2, s * 2)
    }
    g.restore()
  }

  // 漫画のような打撃の星と、はっきりした輪
  function popRipple(g, s, unit, k, radius) {
    g.save()
    g.globalAlpha = Math.min(1, k * 1.5) * s.alpha
    g.strokeStyle = s.big ? '#fff27a' : '#ffffff'
    g.lineWidth = unit * (s.big ? 0.06 : 0.018) * k
    g.beginPath()
    g.arc(s.x, s.y, radius, 0, TAU)
    g.stroke()
    const hit = s.age / (s.big ? 0.4 : 0.14)
    if (hit < 1 && !s.soft) {
      const size = unit * (s.big ? 0.5 : 0.13) * (0.6 + 0.4 * hit)
      g.globalAlpha = 1
      ;[[1.12, Theme.ink], [1, '#ffd92e'], [0.6, '#ffffff']].forEach(([scale, color]) => {
        starPath(g, s.x, s.y, size * scale, size * scale * 0.55, 11, s.x + s.age)
        g.fillStyle = color
        g.fill()
      })
    }
    g.restore()
  }

  function ripple(g, s, unit) {
    const k = 1 - s.age / s.life
    const radius = s.age * unit * (s.big ? 2.4 : 1.5)
    if (Theme.pop) {
      popRipple(g, s, unit, k, radius)
      return
    }
    const width = unit * (s.big ? 0.2 : 0.06) * k + 1
    const inner = Math.max(0, radius - width)
    const fill = g.createRadialGradient(s.x, s.y, inner, s.x, s.y, radius + width * 0.25)
    fill.addColorStop(0, 'rgba(255,200,110,0)')
    fill.addColorStop(0.8, `rgba(255,226,160,${k * s.alpha})`)
    fill.addColorStop(1, 'rgba(255,245,220,0)')
    g.fillStyle = fill
    g.beginPath()
    g.arc(s.x, s.y, radius + width * 0.25, 0, TAU)
    g.arc(s.x, s.y, inner, 0, TAU, true)
    g.fill()
  }

  function wind(g, W, H, t, strength) {
    g.save()
    g.lineCap = 'round'
    for (let i = 0; i < 24; i++) {
      const y = (i * 97.3) % H
      const length = 90 + (i % 5) * 45
      const x = ((t * (800 + (i % 7) * 160) + i * 211) % (W + length * 2)) - length
      const line = g.createLinearGradient(x, 0, x + length, 0)
      line.addColorStop(0, 'rgba(210,230,255,0)')
      line.addColorStop(1, `rgba(225,240,255,${strength * 0.55})`)
      g.strokeStyle = line
      g.lineWidth = 1 + (i % 3)
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + length * 0.5, y - 14, x + length, y)
      if (i % 4 === 0) g.bezierCurveTo(x + length + 26, y + 8, x + length + 20, y - 24, x + length + 4, y - 15)
      g.stroke()
    }
    g.restore()
  }

  // 貯めた力のゲージ。止め時を読ませないため、数字も目盛りも出さない
  function gauge(g, x, y, width, height, ratio, t, full) {
    const left = x - width / 2
    const bar = (to, thickness, style, dy = 0) => {
      g.strokeStyle = style
      g.lineWidth = thickness
      g.beginPath()
      g.moveTo(left, y + dy)
      g.lineTo(left + Math.max(0.01, width * to), y + dy)
      g.stroke()
    }
    const colors = g.createLinearGradient(left, 0, left + width, 0)
    Theme.pick(['#ffe9a8', '#ffb03a', '#ff5a2a'], ['#2fc0ea', '#ffe14d', '#ff5fa8']).forEach((c, i) => colors.addColorStop(i / 2, c))
    g.save()
    g.lineCap = 'round'
    bar(1, height * 1.45, Theme.ink)
    bar(1, height, 'rgba(255,255,255,0.28)')
    bar(ratio, height, full ? `hsl(${(t * 300) % 360},100%,68%)` : colors)
    bar(ratio, height * 0.18, 'rgba(255,255,255,0.7)', -height * 0.24)
    g.restore()
  }

  // 息の入り具合を見せる風車。hot: 息として認識している
  function pinwheel(g, x, y, r, angle, hot) {
    g.save()
    g.translate(x, y)
    g.lineJoin = 'round'
    g.strokeStyle = Theme.ink
    g.lineWidth = r * 0.3
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(0, r * 2.1)
    g.stroke()
    g.strokeStyle = '#ffffff'
    g.lineWidth = r * 0.12
    g.stroke()
    g.rotate(angle)
    g.strokeStyle = Theme.ink
    ;['#ff5fa8', '#ffe14d', '#2fc0ea', '#7be06a'].forEach((color) => {
      g.rotate(Math.PI / 2)
      g.beginPath()
      g.moveTo(0, 0)
      g.quadraticCurveTo(r * 0.15, -r * 1.15, r * 0.95, -r * 0.75)
      g.quadraticCurveTo(r * 0.75, -r * 0.1, 0, 0)
      g.fillStyle = color
      g.fill()
      g.stroke()
    })
    g.beginPath()
    g.arc(0, 0, r * 0.17, 0, Math.PI * 2)
    g.fillStyle = hot ? '#ffe14d' : '#ffffff'
    g.fill()
    g.stroke()
    g.restore()
  }

  // colors と tilt は連打数の派手な表示に使う
  function number(g, x, y, value, size, hot, { colors, tilt = 0 } = {}) {
    g.save()
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.translate(x, y)
    g.rotate(tilt)
    g.font = `bold ${size}px ${FONT}`
    g.lineJoin = 'round'
    g.lineWidth = size * Theme.pick(0.2, 0.28)
    g.strokeStyle = Theme.pick(hot ? 'rgba(110,15,5,.9)' : 'rgba(10,10,40,.85)', Theme.ink)
    g.strokeText(value, 0, 0)
    g.fillStyle = Scene.gradient(g, 0, -size * 0.45, 0, size * 0.45, colors || (hot ? Theme.pick(['#fffbe0', '#ffb648', '#ff5a2a'], ['#fff27a', '#ff9ad5', '#ff5fb0']) : Theme.pick(['#fffdf0', '#ffe08a', '#e8a63c'], ['#ffffff', '#fff27a', '#ffd92e'])))
    g.fillText(value, 0, 0)
    g.restore()
  }

  return { gauge, pinwheel, burst, collect, firework, inhale, roofSnow, petal, step, draw, createSnow, stepSnow, drawSnow, beads, beadPosition, ripple, wind, number }
})()
