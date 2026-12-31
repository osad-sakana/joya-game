// 背景。重い絵は夜と朝の2枚を先に描いておき、毎フレームは重ねるだけにする。
const Scene = (() => {
  const MARGIN = 60 // 画面が揺れても端が見えない余白
  const TAU = Math.PI * 2
  const FONT = Theme.pick('"Hiragino Mincho ProN", "Yu Mincho", serif', '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", sans-serif')
  const NIGHT = Theme.pick({
    sky: ['#03061a', '#0d1540', '#2b2f6b', '#51487f'], far: ['#2c3570', '#1b2150'], mid: ['#161c46', '#0f1436'], near: '#070a20',
    snow: ['#a9b6e2', '#5a68a8', '#2c3570'], cap: 'rgba(200,215,255,.35)', mist: 'rgba(120,130,200,', window: 1, stone: ['#5a607c', '#2c3150'],
  }, {
    sky: ['#24106e', '#5527b8', '#a845d6', '#ff86c3'], far: ['#8a63f0', '#6a45dc'], mid: ['#5f3bd0', '#4a2ab4'], near: '#32188a',
    snow: ['#ffffff', '#e2e6ff', '#b7bfff'], cap: 'rgba(255,255,255,.95)', mist: 'rgba(255,160,225,', window: 1, stone: ['#a9b2ff', '#6d6fe0'],
  })
  const DAWN = Theme.pick({
    sky: ['#2f5597', '#8a86b8', '#f0a184', '#ffe0a0'], far: ['#b9809a', '#94627f'], mid: ['#7d4f70', '#643e5e'], near: '#3a2540',
    snow: ['#fff4e6', '#f3cdbf', '#c993a4'], cap: 'rgba(255,225,205,.6)', mist: 'rgba(255,205,170,', window: 0.35, stone: ['#a08c94', '#5f4b5c'],
  }, {
    sky: ['#2fb4ff', '#8fe3ff', '#fff3b8', '#ffc76a'], far: ['#7fd6b8', '#5cc4a0'], mid: ['#46b48c', '#35a07a'], near: '#1f7d68',
    snow: ['#ffffff', '#fff2f6', '#ffd3e2'], cap: 'rgba(255,255,255,.95)', mist: 'rgba(255,255,255,', window: 0.6, stone: ['#c9ccff', '#8f92ea'],
  })
  let layers = null

  const layout = (W, H) => {
    const unit = Math.min(W, H * 0.75)
    const r = unit * 0.17
    const y = H * 0.5
    return { unit, r, x: W * 0.62, y, top: y - r * 1.2, beam: y - r * 1.75, ground: y + r * 1.75 }
  }

  // 毎回同じ並びになる乱数。描き直しても景色が変わらない
  function seeded(seed) {
    let a = seed
    return () => {
      a = (a + 0x6d2b79f5) | 0
      const t = Math.imul(a ^ (a >>> 15), 1 | a)
      return (((t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function createLayer(w, h, paint, originX = 0, originY = 0) {
    const scale = Math.min(2, window.devicePixelRatio || 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(w * scale)
    canvas.height = Math.ceil(h * scale)
    const c = canvas.getContext('2d')
    c.scale(scale, scale)
    c.translate(originX, originY)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    paint(c)
    return canvas
  }

  function gradient(c, x0, y0, x1, y1, colors) {
    const fill = c.createLinearGradient(x0, y0, x1, y1)
    colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color))
    return fill
  }

  function glow(c, x, y, radius, rgb, alpha) {
    const fill = c.createRadialGradient(x, y, 0, x, y, radius)
    fill.addColorStop(0, `rgba(${rgb},${alpha})`)
    fill.addColorStop(0.4, `rgba(${rgb},${alpha * 0.35})`)
    fill.addColorStop(1, `rgba(${rgb},0)`)
    c.fillStyle = fill
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  function shape(c, points) {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
  }

  function paintSky(c, W, H, p, night) {
    const { ground, unit } = layout(W, H)
    const rand = seeded(7)
    c.fillStyle = gradient(c, 0, -MARGIN, 0, ground, p.sky)
    c.fillRect(-MARGIN, -MARGIN, W + MARGIN * 2, H + MARGIN * 2)
    if (!night) {
      for (let i = 0; i < 16; i++) cloud(c, rand() * W, ground * (0.2 + rand() * 0.6), unit * (0.2 + rand() * 0.3), 'rgba(255,190,160,.28)')
      return
    }
    for (let i = 0; i < 420; i++) {
      const u = rand()
      const band = i < 300 // 天の川
      const x = band ? u * W * 1.1 : rand() * W
      const y = band ? H * 0.42 - u * H * 0.45 + (rand() + rand() - 1) * H * 0.13 : rand() * ground * 0.8
      c.fillStyle = `rgba(${rand() < 0.3 ? '190,210,255' : '255,245,225'},${0.15 + rand() * 0.5})`
      c.beginPath()
      c.arc(x, y, 0.3 + rand() * 0.8, 0, TAU)
      c.fill()
    }
    for (let i = 0; i < 9; i++) glow(c, (i / 8) * W, H * 0.42 - (i / 8) * H * 0.42, unit * 0.28, '120,120,220', 0.07)
    const mx = W * Theme.pick(0.14, 0.13) // ポップ版は Pop.sky の月と同じ位置
    const my = H * Theme.pick(0.19, 0.12)
    const mr = unit * 0.055
    glow(c, mx, my, mr * 7, '190,205,255', 0.4)
    c.fillStyle = gradient(c, mx - mr, my - mr, mx + mr, my + mr, ['#fffdf0', '#f6e9c2', '#d9c793'])
    c.beginPath()
    c.arc(mx, my, mr, 0, TAU)
    c.fill()
    c.fillStyle = 'rgba(170,150,110,.28)'
    ;[[-0.3, -0.2, 0.25], [0.25, 0.1, 0.3], [-0.15, 0.45, 0.17], [0.35, -0.45, 0.13]].forEach(([dx, dy, k]) => {
      c.beginPath()
      c.arc(mx + mr * dx, my + mr * dy, mr * k, 0, TAU)
      c.fill()
    })
  }

  function cloud(c, x, y, w, color) {
    c.save()
    c.translate(x, y)
    c.scale(1, 0.13)
    const fill = c.createRadialGradient(0, 0, 0, 0, 0, w)
    fill.addColorStop(0, color)
    fill.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'))
    c.fillStyle = fill
    c.fillRect(-w, -w, w * 2, w * 2)
    c.restore()
  }

  function ridge(c, W, base, height, seed, colors, cap) {
    const rand = seeded(seed)
    const steps = 90
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const u = i / steps
      const wave = 0.5 + 0.26 * Math.sin(u * 6 + seed) + 0.16 * Math.sin(u * 15 + seed * 2) + Theme.pick(0.05, 0) * Math.sin(u * 41 + seed)
      return [-MARGIN + u * (W + MARGIN * 2), base - height * (wave + rand() * Theme.pick(0.05, 0))]
    })
    shape(c, [...points, [W + MARGIN, base + 2], [-MARGIN, base + 2]])
    c.fillStyle = gradient(c, 0, base - height, 0, base, colors)
    c.fill()
    c.save()
    c.clip()
    // 冠雪: 稜線に沿って上だけ白い
    c.fillStyle = cap
    shape(c, [...points, ...[...points].reverse().map(([x, y]) => [x, y + height * (0.06 + rand() * 0.16)])])
    c.fill()
    c.restore()
  }

  function pine(c, x, base, h, color, cap) {
    for (let i = 0; i < 5; i++) {
      const y = base - h * (0.1 + i * 0.17)
      const w = h * 0.27 * (1 - i * 0.16)
      const peak = y - h * 0.27
      c.fillStyle = color
      shape(c, [[x - w, y], [x - w * 0.4, y - h * 0.04], [x, peak], [x + w * 0.4, y - h * 0.04], [x + w, y]])
      c.fill()
      c.fillStyle = cap
      shape(c, [[x - w * 0.95, y - 1], [x - w * 0.3, y - h * 0.1], [x, peak], [x - w * 0.12, y - h * 0.07]])
      c.fill()
    }
  }

  function eaves(c, x, y, half, h, color, cap) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x - half, y)
    c.quadraticCurveTo(x - half * 0.5, y - h * 0.15, x - half * 0.35, y - h)
    c.lineTo(x + half * 0.35, y - h)
    c.quadraticCurveTo(x + half * 0.5, y - h * 0.15, x + half, y)
    c.closePath()
    c.fill()
    c.strokeStyle = cap
    c.lineWidth = Math.max(1, h * 0.16)
    c.stroke()
  }

  function pagoda(c, x, base, s, p) {
    for (let i = 0; i < 5; i++) {
      const k = 1 - i * 0.13
      const y = base - s * 0.62 * i
      c.fillStyle = p.near
      c.fillRect(x - s * 0.42 * k, y - s * 0.5, s * 0.84 * k, s * 0.52)
      c.fillStyle = `rgba(255,185,90,${0.75 * p.window})`
      ;[-0.22, 0.08].forEach((m) => c.fillRect(x + s * m * k, y - s * 0.36, s * 0.14 * k, s * 0.24))
      eaves(c, x, y - s * 0.42, s * 0.85 * k, s * 0.26, p.near, p.cap)
    }
    c.fillStyle = p.near
    c.fillRect(x - s * 0.02, base - s * 3.9, s * 0.04, s * 0.8)
  }

  function hall(c, x, base, s, p) {
    glow(c, x, base - s * 0.4, s * 2.2, '255,170,80', 0.28 * p.window)
    c.fillStyle = p.near
    c.fillRect(x - s * 0.95, base - s * 0.75, s * 1.9, s * 0.76)
    for (let i = 0; i < 6; i++) {
      const wx = x - s * 0.8 + i * s * 0.28
      c.fillStyle = gradient(c, 0, base - s * 0.55, 0, base - s * 0.1, [`rgba(255,214,130,${p.window})`, `rgba(240,140,60,${p.window})`])
      c.fillRect(wx, base - s * 0.55, s * 0.2, s * 0.45)
      c.fillStyle = p.near
      c.fillRect(wx + s * 0.09, base - s * 0.55, s * 0.02, s * 0.45)
      c.fillRect(wx, base - s * 0.34, s * 0.2, s * 0.02)
    }
    eaves(c, x, base - s * 0.66, s * 1.5, s * 0.75, p.near, p.cap)
  }

  // 石灯籠の位置。灯りの揺れは毎フレーム描く
  const lanterns = (W, H) => {
    const { r, ground } = layout(W, H)
    return [[W * 0.09, ground + r * 1.05, r * 0.62], [W * 0.93, ground + r * 0.75, r * 0.5]]
  }

  function lantern(c, x, base, s, p) {
    c.fillStyle = 'rgba(20,20,60,.25)'
    c.beginPath()
    c.ellipse(x + s * 0.25, base, s * 0.9, s * 0.14, 0, 0, TAU)
    c.fill()
    c.fillStyle = gradient(c, x - s * 0.5, 0, x + s * 0.5, 0, p.stone)
    shape(c, [[x - s * 0.42, base], [x - s * 0.3, base - s * 0.2], [x + s * 0.3, base - s * 0.2], [x + s * 0.42, base]])
    c.fill()
    c.fillRect(x - s * 0.13, base - s * 1.05, s * 0.26, s * 0.88)
    c.fillRect(x - s * 0.36, base - s * 1.15, s * 0.72, s * 0.13)
    c.fillRect(x - s * 0.28, base - s * 1.6, s * 0.56, s * 0.46)
    c.fillStyle = '#ffcf7a'
    c.fillRect(x - s * 0.15, base - s * 1.52, s * 0.3, s * 0.32)
    c.fillStyle = gradient(c, x - s * 0.5, 0, x + s * 0.5, 0, p.stone)
    shape(c, [[x - s * 0.55, base - s * 1.56], [x - s * 0.14, base - s * 1.92], [x + s * 0.14, base - s * 1.92], [x + s * 0.55, base - s * 1.56]])
    c.fill()
    c.fillStyle = p.snow[0]
    c.beginPath()
    c.moveTo(x - s * 0.52, base - s * 1.61)
    c.quadraticCurveTo(x - s * 0.2, base - s * 2.1, x, base - s * 2.08)
    c.quadraticCurveTo(x + s * 0.2, base - s * 2.1, x + s * 0.52, base - s * 1.61)
    c.quadraticCurveTo(x, base - s * 1.78, x - s * 0.52, base - s * 1.61)
    c.fill()
  }

  function paintLand(c, W, H, p) {
    const { ground, unit, r, x } = layout(W, H)
    const rand = seeded(21)
    ridge(c, W, ground, unit * 0.44, 1, p.far, p.cap)
    c.fillStyle = gradient(c, 0, ground - unit * 0.2, 0, ground, [`${p.mist}0)`, `${p.mist}.4)`])
    c.fillRect(-MARGIN, ground - unit * 0.2, W + MARGIN * 2, unit * 0.2)
    ridge(c, W, ground, unit * 0.22, 4, p.mid, p.cap.replace(/[\d.]+\)$/, '.16)'))
    pagoda(c, W * 0.9, ground, unit * 0.062, p)
    const trees = Math.round(W / 26)
    for (let i = 0; i < trees; i++) pine(c, (i + rand()) * (W / trees), ground + 3, unit * (0.07 + rand() * 0.1), p.near, p.cap.replace(/[\d.]+\)$/, '.22)'))
    hall(c, W * 0.17, ground + 2, unit * 0.12, p)
    c.fillStyle = gradient(c, 0, ground - unit * 0.05, 0, ground + 4, [`${p.mist}0)`, `${p.mist}.45)`])
    c.fillRect(-MARGIN, ground - unit * 0.05, W + MARGIN * 2, unit * 0.05 + 4)

    c.fillStyle = gradient(c, 0, ground, 0, H + MARGIN, p.snow)
    c.fillRect(-MARGIN, ground, W + MARGIN * 2, H - ground + MARGIN)
    // 雪面の起伏
    for (let i = 0; i < 26; i++) {
      const depth = rand()
      c.save()
      c.translate(rand() * W, ground + depth * (H - ground))
      c.scale(1, 0.1 + depth * 0.05)
      const w = unit * (0.1 + depth * 0.25)
      const light = i % 2 === 0
      glow(c, 0, 0, w, light ? '255,255,255' : '40,45,110', light ? 0.2 : 0.16)
      c.restore()
    }
    // 参道の敷石
    for (let i = 0; i < 7; i++) {
      const k = i / 6
      const y = ground + r * 0.35 + k * k * (H - ground) * 0.85
      const w = r * (0.55 + k * 1.5)
      c.fillStyle = `rgba(50,55,105,${0.16 + k * 0.1})`
      c.beginPath()
      c.ellipse(x - r * 0.7 - k * r * 0.9, y, w, w * 0.13, 0, 0, TAU)
      c.fill()
    }
    c.fillStyle = 'rgba(25,28,80,.3)'
    c.beginPath()
    c.ellipse(x - r * 0.6, ground + r * 0.12, r * 3, r * 0.2, 0, 0, TAU)
    c.fill()
    lanterns(W, H).forEach(([lx, ly, s]) => lantern(c, lx, ly, s, p))
  }

  function paintVignette(c, W, H) {
    const { x, y } = layout(W, H)
    const far = Math.hypot(W, H) * 0.72
    const fill = c.createRadialGradient(x, y, far * 0.35, x, y, far)
    fill.addColorStop(0, 'rgba(2,3,18,0)')
    fill.addColorStop(1, 'rgba(2,3,18,.62)')
    c.fillStyle = fill
    c.fillRect(-MARGIN, -MARGIN, W + MARGIN * 2, H + MARGIN * 2)
  }

  function build(W, H) {
    const layer = (paint) => createLayer(W + MARGIN * 2, H + MARGIN * 2, paint, MARGIN, MARGIN)
    layers = {
      nightSky: layer((c) => paintSky(c, W, H, NIGHT, true)),
      dawnSky: layer((c) => paintSky(c, W, H, DAWN, false)),
      nightLand: layer((c) => paintLand(c, W, H, NIGHT)),
      dawnLand: layer((c) => paintLand(c, W, H, DAWN)),
      vignette: layer((c) => paintVignette(c, W, H)),
    }
  }

  function put(g, W, H, layer, alpha) {
    if (alpha <= 0) return
    g.globalAlpha = alpha
    g.drawImage(layer, -MARGIN, -MARGIN, W + MARGIN * 2, H + MARGIN * 2)
    g.globalAlpha = 1
  }

  function sun(g, W, H, t, dawn) {
    const { ground, unit } = layout(W, H)
    const sx = W * 0.3
    const sy = ground - dawn * unit * 0.44
    g.save()
    g.globalCompositeOperation = 'lighter'
    glow(g, sx, sy, unit * 1.1, '255,170,90', dawn * 0.55)
    g.translate(sx, sy)
    g.rotate(t * 0.04)
    const length = Math.hypot(W, H)
    const ray = g.createRadialGradient(0, 0, unit * 0.1, 0, 0, length * 0.8)
    ray.addColorStop(0, `rgba(255,215,140,${dawn * 0.3})`)
    ray.addColorStop(1, 'rgba(255,190,120,0)')
    g.fillStyle = ray
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU
      const w = 0.07 + 0.03 * Math.sin(t * 0.7 + i * 2)
      shape(g, [[0, 0], [Math.cos(a - w) * length, Math.sin(a - w) * length], [Math.cos(a + w) * length, Math.sin(a + w) * length]])
      g.fill()
    }
    g.restore()
    g.fillStyle = gradient(g, 0, sy - unit * 0.1, 0, sy + unit * 0.1, ['#fff0b8', '#ff9a58', '#f4502f'])
    g.beginPath()
    g.arc(sx, sy, unit * 0.1, 0, TAU)
    g.fill()
  }

  function cranes(g, W, H, t, dawn) {
    const { unit } = layout(W, H)
    g.strokeStyle = `rgba(255,250,245,${Math.min(1, dawn * 1.4)})`
    g.lineWidth = Math.max(1.5, unit * 0.004)
    g.lineCap = 'round'
    ;[[0, 0], [-0.07, 0.035], [-0.14, 0.08], [-0.06, -0.045], [-0.13, -0.075]].forEach(([dx, dy], i) => {
      const s = unit * 0.034
      const cx = W * (0.05 + ((t * 0.035) % 1.3)) + dx * unit
      const cy = H * 0.24 + dy * unit + Math.sin(t * 0.8 + i) * 4
      const flap = Math.sin(t * 5 + i * 0.9) * s * 0.6
      g.beginPath()
      g.moveTo(cx - s, cy - flap)
      g.quadraticCurveTo(cx - s * 0.4, cy - flap * 0.6 - s * 0.2, cx, cy)
      g.quadraticCurveTo(cx + s * 0.4, cy - flap * 0.6 - s * 0.2, cx + s, cy - flap)
      g.moveTo(cx - s * 0.5, cy + s * 0.12)
      g.lineTo(cx + s * 0.75, cy - s * 0.12)
      g.stroke()
    })
  }

  // dawn: 0=深夜, 1=初日の出
  function background(g, W, H, t, dawn) {
    const { ground, unit } = layout(W, H)
    put(g, W, H, layers.nightSky, 1)
    put(g, W, H, layers.dawnSky, dawn)
    if (dawn < 1) {
      for (let i = 0; i < 36; i++) {
        const twinkle = Math.pow(0.5 + 0.5 * Math.sin(t * (0.8 + (i % 5) * 0.35) + i * 2.4), 3)
        g.fillStyle = `rgba(255,250,235,${twinkle * (1 - dawn)})`
        const size = 1 + (i % 3) * 0.6
        const x = (i * 197.3) % W
        const y = (i * 83.7) % (ground * 0.6)
        g.fillRect(x - size * 1.6, y - 0.3, size * 3.2, 0.6)
        g.fillRect(x - 0.3, y - size * 1.6, 0.6, size * 3.2)
      }
      for (let i = 0; i < 5; i++) {
        const w = unit * (0.45 + (i % 3) * 0.15)
        cloud(g, ((i * 331 + t * (5 + i * 2)) % (W + w * 2)) - w, H * (0.12 + i * 0.07), w, `rgba(140,150,215,${0.16 * (1 - dawn)})`)
      }
    }
    if (dawn > 0) {
      sun(g, W, H, t, dawn)
      cranes(g, W, H, t, dawn)
    }
    put(g, W, H, layers.nightLand, 1)
    put(g, W, H, layers.dawnLand, dawn)
    g.save()
    g.globalCompositeOperation = 'lighter'
    lanterns(W, H).forEach(([x, y, s], i) => {
      const flicker = 0.75 + 0.15 * Math.sin(t * 9 + i * 3) + 0.1 * Math.sin(t * 23 + i)
      glow(g, x, y - s * 1.36, s * 2.8, '255,165,70', 0.6 * flicker * (1 - dawn * 0.7))
    })
    g.restore()
  }

  const vignette = (g, W, H, alpha) => put(g, W, H, layers.vignette, alpha * Theme.pick(1, 0.25))

  return { FONT, TAU, layout, build, background, vignette, createLayer, gradient, glow, shape, seeded }
})()
