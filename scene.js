// 背景・鐘楼・鐘・撞木の描画。ゲーム状態は持たない。
const Scene = (() => {
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`

  const layout = (W, H) => {
    const unit = Math.min(W, H * 0.75)
    const r = unit * 0.17
    const y = H * 0.5
    return { unit, r, x: W * 0.62, y, top: y - r * 1.2, beam: y - r * 1.75, ground: y + r * 1.75 }
  }

  function polygon(g, points) {
    g.beginPath()
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
    g.fill()
  }

  function ridge(g, W, H, base, height, seed) {
    g.beginPath()
    g.moveTo(0, H)
    for (let i = 0; i <= 40; i++) {
      const u = i / 40
      g.lineTo(u * W, base - height * (0.5 + 0.3 * Math.sin(u * 7 + seed) + 0.2 * Math.sin(u * 17 + seed * 2)))
    }
    g.lineTo(W, H)
    g.fill()
  }

  // dawn: 0=深夜, 1=初日の出
  function background(g, W, H, t, dawn) {
    const { ground, unit } = layout(W, H)
    const sky = g.createLinearGradient(0, 0, 0, ground)
    sky.addColorStop(0, mix([7, 11, 34], [66, 104, 170], dawn))
    sky.addColorStop(0.65, mix([24, 30, 74], [242, 150, 110], dawn))
    sky.addColorStop(1, mix([42, 46, 98], [255, 214, 140], dawn))
    g.fillStyle = sky
    g.fillRect(-60, -60, W + 120, H + 120)

    g.fillStyle = `rgba(255,255,255,${0.7 * (1 - dawn)})`
    for (let i = 0; i < 50; i++) g.fillRect((i * 197) % W, (i * 71) % (ground * 0.7), 1.5, 1.5)
    g.fillStyle = `rgba(255,240,200,${1 - dawn})`
    g.beginPath()
    g.arc(W * 0.14, H * 0.2, unit * 0.05, 0, Math.PI * 2)
    g.fill()

    if (dawn > 0) {
      const sunX = W * 0.3
      const sunY = ground - dawn * unit * 0.42
      const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, unit * 0.7)
      glow.addColorStop(0, `rgba(255,240,190,${dawn})`)
      glow.addColorStop(1, 'rgba(255,200,120,0)')
      g.fillStyle = glow
      g.fillRect(0, 0, W, H)
      g.fillStyle = '#ff5a3c'
      g.beginPath()
      g.arc(sunX, sunY, unit * 0.1, 0, Math.PI * 2)
      g.fill()
    }

    g.fillStyle = mix([20, 26, 62], [150, 100, 120], dawn)
    ridge(g, W, H, ground, unit * 0.3, 1)
    g.fillStyle = mix([12, 16, 42], [96, 66, 92], dawn)
    ridge(g, W, H, ground, unit * 0.16, 4)
    hall(g, W * 0.17, ground, unit * 0.13, dawn)

    const snow = g.createLinearGradient(0, ground, 0, H)
    snow.addColorStop(0, mix([150, 162, 205], [255, 240, 226], dawn))
    snow.addColorStop(1, mix([58, 66, 118], [226, 178, 170], dawn))
    g.fillStyle = snow
    g.fillRect(-60, ground, W + 120, H - ground + 60)
  }

  // 遠くの本堂
  function hall(g, x, ground, s, dawn) {
    g.fillStyle = mix([8, 10, 28], [70, 44, 56], dawn)
    g.fillRect(x - s * 0.8, ground - s * 0.8, s * 1.6, s * 0.8)
    polygon(g, [[x - s * 1.4, ground - s * 0.7], [x - s * 0.5, ground - s * 1.4], [x + s * 0.5, ground - s * 1.4], [x + s * 1.4, ground - s * 0.7]])
    g.fillStyle = `rgba(255,190,90,${0.9 - dawn * 0.6})`
    ;[-0.5, -0.1, 0.3].forEach((k) => g.fillRect(x + s * k, ground - s * 0.5, s * 0.2, s * 0.3))
  }

  function snowfall(g, W, H, t) {
    g.fillStyle = 'rgba(255,255,255,.8)'
    for (let i = 0; i < 70; i++) {
      const size = 1.5 + (i % 4) * 0.7
      const x = (i * 137 + t * (8 + (i % 5) * 4) + Math.sin(t + i) * 20) % W
      g.beginPath()
      g.arc(x, (i * 89 + t * (22 + (i % 7) * 7)) % H, size, 0, Math.PI * 2)
      g.fill()
    }
  }

  function tower(g, W, H) {
    const { x, r, beam, ground } = layout(W, H)
    const left = x - r * 3.1
    const right = x + r * 1.7
    g.fillStyle = '#4a2c1a'
    ;[left, right].forEach((px) => g.fillRect(px - r * 0.12, beam, r * 0.24, ground - beam))
    g.fillStyle = '#5d3a22'
    g.fillRect(left - r * 0.35, beam, right - left + r * 0.7, r * 0.2)
    g.fillStyle = '#8d8f9c'
    ;[left, right].forEach((px) => g.fillRect(px - r * 0.25, ground - r * 0.12, r * 0.5, r * 0.16))

    const mid = (left + right) / 2
    const half = (right - left) / 2
    const eave = beam - r * 0.05
    const roof = (lift, scale) => {
      g.beginPath()
      g.moveTo(mid - half * 1.35 * scale, eave - r * 0.15 - lift)
      g.quadraticCurveTo(mid - half * 0.7, eave - r * 0.25 - lift, mid - half * 0.45, eave - r * 0.85 - lift)
      g.lineTo(mid + half * 0.45, eave - r * 0.85 - lift)
      g.quadraticCurveTo(mid + half * 0.7, eave - r * 0.25 - lift, mid + half * 1.35 * scale, eave - r * 0.15 - lift)
      g.lineTo(mid + half * 1.2, eave)
      g.lineTo(mid - half * 1.2, eave)
      g.closePath()
      g.fill()
    }
    g.fillStyle = '#e8edfb'
    roof(r * 0.12, 1)
    g.fillStyle = '#26283a'
    roof(0, 1)
  }

  // heat: 0〜1。貯まるほど鐘が赤く光る
  function bell(g, W, H, angle, heat) {
    const { x, r, top, beam } = layout(W, H)
    g.save()
    g.translate(x, beam + r * 0.2)
    g.rotate(angle)
    g.strokeStyle = '#2a2a2a'
    g.lineWidth = r * 0.09
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(0, top - beam - r * 0.2)
    g.stroke()
    g.translate(0, top - beam - r * 0.2)

    if (heat > 0) {
      g.shadowColor = `rgba(255,140,40,${heat})`
      g.shadowBlur = r * 0.9 * heat
    }
    const metal = g.createLinearGradient(-r, 0, r, 0)
    metal.addColorStop(0, mix([47, 74, 63], [150, 60, 30], heat * 0.8))
    metal.addColorStop(0.35, mix([140, 170, 150], [255, 190, 110], heat * 0.8))
    metal.addColorStop(1, mix([30, 50, 43], [110, 40, 25], heat * 0.8))
    g.fillStyle = metal
    g.beginPath()
    g.moveTo(-r, r * 2)
    g.bezierCurveTo(-r * 0.82, r * 1.3, -r * 0.92, r * 0.02, -r * 0.3, 0)
    g.lineTo(r * 0.3, 0)
    g.bezierCurveTo(r * 0.92, r * 0.02, r * 0.82, r * 1.3, r, r * 2)
    g.closePath()
    g.fill()
    g.shadowBlur = 0

    g.save()
    g.clip()
    g.fillStyle = 'rgba(10,25,20,.45)'
    ;[0.42, 0.5, 1.4, 1.48, 1.86].forEach((k) => g.fillRect(-r, r * k, r * 2, r * 0.035))
    g.fillRect(-r * 0.03, r * 0.5, r * 0.06, r * 0.12)
    ;[0.18, 0.3].forEach((k) => [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].forEach((m) => {
      g.beginPath()
      g.arc(r * m, r * k, r * 0.035, 0, Math.PI * 2)
      g.fill()
    }))
    g.restore()

    g.fillStyle = '#e3c878'
    g.font = `bold ${r * 0.32}px serif`
    g.fillText('除', 0, r * 0.82)
    g.fillText('夜', 0, r * 1.16)
    g.fillStyle = 'rgba(227,200,120,.45)'
    g.beginPath()
    g.arc(-r * 0.72, r * 1.65, r * 0.12, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }

  // pull: 0=鐘に当たる位置。1で通常の待機位置、それ以上は溜め
  function hammer(g, W, H, pull) {
    const { x, y, r, beam } = layout(W, H)
    const tip = x - r * (0.9 + pull * 0.6)
    const rest = x - r * 1.5
    const sy = y + r * 0.45 - Math.abs(pull - 1) * r * 0.06
    g.strokeStyle = '#d8c48a'
    g.lineWidth = Math.max(2, r * 0.03)
    ;[0.3, 1.1].forEach((k) => {
      g.beginPath()
      g.moveTo(rest - r * k, beam + r * 0.2)
      g.lineTo(tip - r * k, sy)
      g.stroke()
    })
    const wood = g.createLinearGradient(0, sy - r * 0.16, 0, sy + r * 0.16)
    wood.addColorStop(0, '#c08a52')
    wood.addColorStop(1, '#75461f')
    g.fillStyle = wood
    g.fillRect(tip - r * 1.4, sy - r * 0.16, r * 1.4, r * 0.32)
    g.fillStyle = '#e6bd85'
    g.fillRect(tip - r * 0.08, sy - r * 0.16, r * 0.08, r * 0.32)
  }

  return { layout, background, snowfall, tower, bell, hammer }
})()
