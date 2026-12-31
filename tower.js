// 鐘楼・鐘・撞木。鐘は「冷えた鐘」と「灼けた鐘」を先に描き、熱に応じて重ねる。
const Tower = (() => {
  const { TAU, FONT, layout, createLayer, gradient, glow, shape, seeded } = Scene
  const COLD = Theme.pick({
    body: ['#12251f', '#3f6355', '#a9cdb9', '#5f8674', '#2a463c', '#0e1c18'], line: 'rgba(6,18,14,.7)', light: 'rgba(200,235,215,.45)',
    text: '#e9cf86', rim: 'rgba(200,220,255,.75)', patina: '120,190,160',
  }, {
    body: ['#f09a1a', '#ffc22e', '#fff2a0', '#ffd23f', '#ffb020', '#e07f10'], line: 'rgba(200,95,10,.75)', light: 'rgba(255,250,200,.8)',
    text: '#d9361f', rim: 'rgba(255,255,255,0)', patina: '255,225,110',
  })
  const HOT = Theme.pick({
    body: ['#5a1408', '#c8481a', '#fff0b0', '#ffad4a', '#c43e14', '#4a0e06'], line: 'rgba(110,20,0,.6)', light: 'rgba(255,245,200,.8)',
    text: '#fffbe6', rim: 'rgba(255,240,190,1)', patina: '255,150,60',
  }, {
    body: ['#e0215f', '#ff4d6d', '#ffe27a', '#ff8a4a', '#ff3d6e', '#c4124f'], line: 'rgba(150,10,60,.7)', light: 'rgba(255,245,200,.9)',
    text: '#8f0f3c', rim: 'rgba(255,255,255,0)', patina: '255,170,90',
  })
  let layers = null

  function bellPath(c, r) {
    c.beginPath()
    c.moveTo(-r, r * 2)
    c.lineTo(-r * 0.97, r * 1.86)
    c.bezierCurveTo(-r * 0.8, r * 1.3, -r * 0.93, r * 0.04, -r * 0.32, 0)
    c.lineTo(r * 0.32, 0)
    c.bezierCurveTo(r * 0.93, r * 0.04, r * 0.8, r * 1.3, r * 0.97, r * 1.86)
    c.lineTo(r, r * 2)
    c.quadraticCurveTo(0, r * 2.09, -r, r * 2)
    c.closePath()
  }

  function paintBell(c, r, p) {
    const rand = seeded(5)
    // 竜頭
    c.strokeStyle = p.body[1]
    c.lineWidth = r * 0.09
    c.beginPath()
    c.arc(0, -r * 0.05, r * 0.15, Math.PI, TAU)
    c.stroke()
    bellPath(c, r)
    c.fillStyle = gradient(c, -r, 0, r, 0, p.body)
    c.fill()
    c.save()
    c.clip()
    c.fillStyle = gradient(c, 0, 0, 0, r * 2.05, ['rgba(255,255,255,.16)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.42)'])
    c.fillRect(-r, 0, r * 2, r * 2.1)
    for (let i = 0; i < 26; i++) glow(c, (rand() - 0.5) * r * 2, rand() * r * 2, r * (0.06 + rand() * 0.2), p.patina, 0.2)
    // 帯は鐘の丸みに沿わせる
    const band = (k, w) => {
      ;[[0, p.line], [w * 0.9, p.light]].forEach(([dy, color]) => {
        c.strokeStyle = color
        c.lineWidth = r * w
        c.beginPath()
        c.moveTo(-r, r * (k + dy))
        c.quadraticCurveTo(0, r * (k + dy + 0.075), r, r * (k + dy))
        c.stroke()
      })
    }
    ;[[0.16, 0.02], [0.56, 0.025], [0.63, 0.015], [1.36, 0.025], [1.43, 0.015], [1.8, 0.035]].forEach(([k, w]) => band(k, w))
    ;[-0.46, 0.46].forEach((k) => {
      c.strokeStyle = p.line
      c.lineWidth = r * 0.025
      c.beginPath()
      c.moveTo(r * k, r * 0.68)
      c.lineTo(r * k * 1.05, r * 1.38)
      c.stroke()
    })
    // 乳(ち)
    for (let row = 0; row < 3; row++) {
      for (let i = -4; i <= 4; i++) {
        const x = Math.sin(i * 0.3) * r * 0.7
        const y = r * (0.27 + row * 0.115 + 0.03 * Math.cos(i * 0.3))
        const s = r * 0.036 * (0.55 + 0.45 * Math.cos(i * 0.3))
        c.fillStyle = p.line
        c.beginPath()
        c.arc(x + s * 0.4, y + s * 0.6, s * 1.15, 0, TAU)
        c.fill()
        c.fillStyle = p.body[2]
        c.beginPath()
        c.arc(x, y, s, 0, TAU)
        c.fill()
      }
    }
    c.restore()
    lotus(c, -r * 0.6, r * 1.6, r * 0.15, p)
    if (Theme.pop) {
      popFace(c, r, p)
      return
    }
    // 彫り込んだ金文字
    c.font = `bold ${r * 0.34}px ${FONT}`
    ;[['除', 0.86], ['夜', 1.2]].forEach(([text, k]) => {
      c.fillStyle = p.line
      c.fillText(text, r * 0.018, r * (k + 0.02))
      c.fillStyle = p.text
      c.fillText(text, 0, r * k)
    })
    // 月明かりの縁
    bellPath(c, r)
    c.strokeStyle = gradient(c, -r, 0, r, 0, [p.rim, 'rgba(255,255,255,0)', 'rgba(255,255,255,0)', 'rgba(255,190,110,.35)'])
    c.lineWidth = r * 0.025
    c.stroke()
  }

  // ポップ版: 太い輪郭と顔
  function popFace(c, r, p) {
    c.font = `bold ${r * 0.25}px ${FONT}`
    c.fillStyle = p.text
    c.fillText('除夜', 0, r * 0.83)
    ;[-1, 1].forEach((side) => {
      c.fillStyle = Theme.ink
      c.beginPath()
      c.ellipse(side * r * 0.2, r * 1.08, r * 0.055, r * 0.08, 0, 0, TAU)
      c.fill()
      c.fillStyle = '#fff'
      c.beginPath()
      c.arc(side * r * 0.2 + r * 0.018, r * 1.05, r * 0.022, 0, TAU)
      c.fill()
      c.fillStyle = 'rgba(255,90,110,.6)'
      c.beginPath()
      c.ellipse(side * r * 0.35, r * 1.19, r * 0.075, r * 0.045, 0, 0, TAU)
      c.fill()
    })
    c.fillStyle = Theme.ink
    c.beginPath()
    c.arc(0, r * 1.14, r * 0.085, 0, Math.PI)
    c.fill()
    bellPath(c, r)
    outline(c, r)
  }

  function outline(c, r) {
    if (!Theme.pop) return
    c.strokeStyle = Theme.ink
    c.lineWidth = r * 0.05
    c.lineJoin = 'round'
    c.stroke()
  }

  // 撞座の蓮華
  function lotus(c, x, y, s, p) {
    c.save()
    c.translate(x, y)
    c.scale(0.8, 1)
    for (let i = 0; i < 8; i++) {
      c.rotate(TAU / 8)
      c.fillStyle = p.text
      c.globalAlpha = 0.75
      c.beginPath()
      c.ellipse(0, -s * 0.65, s * 0.22, s * 0.38, 0, 0, TAU)
      c.fill()
    }
    c.globalAlpha = 1
    c.beginPath()
    c.arc(0, 0, s * 0.32, 0, TAU)
    c.fill()
    c.restore()
  }

  function post(c, x, r, top, bottom) {
    const w = r * 0.13
    const rand = seeded(Math.round(x))
    c.fillStyle = gradient(c, x - w, 0, x + w, 0, Theme.pick(['#8a5a36', '#6b4023', '#2a160c'], ['#ff7a5c', '#ff5340', '#d92f3a']))
    c.beginPath()
    c.rect(x - w, top, w * 2, bottom - top)
    c.fill()
    outline(c, r)
    c.strokeStyle = Theme.pick('rgba(25,10,4,.35)', 'rgba(0,0,0,0)')
    c.lineWidth = 1
    for (let i = 0; i < 5; i++) {
      const gx = x - w * 0.8 + rand() * w * 1.6
      c.beginPath()
      c.moveTo(gx, top)
      c.bezierCurveTo(gx + 2, top + (bottom - top) * 0.3, gx - 2, top + (bottom - top) * 0.6, gx + 1, bottom)
      c.stroke()
    }
    c.fillStyle = gradient(c, x - r * 0.3, 0, x + r * 0.3, 0, Theme.pick(['#8c92ac', '#474c68'], ['#8f7cf0', '#5b42c8']))
    shape(c, [[x - r * 0.3, bottom + r * 0.06], [x - r * 0.22, bottom - r * 0.14], [x + r * 0.22, bottom - r * 0.14], [x + r * 0.3, bottom + r * 0.06]])
    c.fill()
    c.fillStyle = '#c3cdef'
    c.beginPath()
    c.ellipse(x, bottom + r * 0.05, r * 0.42, r * 0.07, 0, 0, TAU)
    c.fill()
  }

  function roofPath(c, mid, half, eave, r) {
    c.beginPath()
    c.moveTo(mid - half * 1.4, eave - r * 0.24)
    c.quadraticCurveTo(mid - half * 0.75, eave - r * 0.28, mid - half * 0.45, eave - r * 0.92)
    c.lineTo(mid + half * 0.45, eave - r * 0.92)
    c.quadraticCurveTo(mid + half * 0.75, eave - r * 0.28, mid + half * 1.4, eave - r * 0.24)
    c.quadraticCurveTo(mid + half * 1.1, eave - r * 0.02, mid, eave)
    c.quadraticCurveTo(mid - half * 1.1, eave - r * 0.02, mid - half * 1.4, eave - r * 0.24)
    c.closePath()
  }

  function roof(c, mid, half, eave, r) {
    const rand = seeded(11)
    roofPath(c, mid, half, eave, r)
    c.fillStyle = gradient(c, 0, eave - r * 0.92, 0, eave, Theme.pick(['#4a5078', '#2a2e4c', '#12142a'], ['#35d0d6', '#1fa8c4', '#1684b4']))
    c.fill()
    outline(c, r)
    c.save()
    c.clip()
    for (let i = -16; i <= 16; i++) {
      const u = i / 16
      ;[['rgba(5,6,20,.6)', 0], ['rgba(150,165,220,.2)', r * 0.025]].forEach(([color, dx]) => {
        c.strokeStyle = color
        c.lineWidth = r * 0.022
        c.beginPath()
        c.moveTo(mid + u * half * 0.45 + dx, eave - r * 0.92)
        c.quadraticCurveTo(mid + u * half * 0.75 + dx, eave - r * 0.28, mid + u * half * 1.4 + dx, eave)
        c.stroke()
      })
    }
    c.restore()
    // 積もった雪: 下端は不揃い
    c.beginPath()
    c.moveTo(mid - half * 1.42, eave - r * 0.25)
    c.quadraticCurveTo(mid - half * 0.77, eave - r * 0.36, mid - half * 0.47, eave - r * 1.02)
    c.quadraticCurveTo(mid, eave - r * 1.1, mid + half * 0.47, eave - r * 1.02)
    c.quadraticCurveTo(mid + half * 0.77, eave - r * 0.36, mid + half * 1.42, eave - r * 0.25)
    const inner = (u) => {
      const a = Math.abs(u)
      const y = a < 0.33 ? -0.86 : -0.86 + 0.66 * Math.pow((a - 0.33) / 0.67, 0.55)
      return [mid + u * half * 1.38, eave + r * y]
    }
    for (let i = 24; i >= -24; i--) {
      const [x, y] = inner(i / 24)
      c.lineTo(x, y + rand() * r * 0.13)
    }
    c.closePath()
    c.fillStyle = gradient(c, 0, eave - r * 1.1, 0, eave - r * 0.2, Theme.pick(['#ffffff', '#d5defa', '#94a3da'], ['#ffffff', '#ffffff', '#dfe4ff']))
    c.fill()
    outline(c, r)
    // つらら
    for (let i = -11; i <= 11; i++) {
      const u = (i + rand() * 0.6) / 12
      const x = mid + u * half * 1.2
      const y = eave - r * 0.02 - Math.pow(Math.abs(u), 3) * r * 0.16
      const h = r * (0.06 + rand() * 0.16)
      c.fillStyle = gradient(c, 0, y, 0, y + h, ['rgba(215,230,255,.9)', 'rgba(215,230,255,.15)'])
      shape(c, [[x - r * 0.02, y], [x + r * 0.02, y], [x, y + h]])
      c.fill()
    }
  }

  // しめ縄と紙垂
  function shimenawa(c, left, right, y, r) {
    const sag = r * 0.16
    const at = (u) => [left + (right - left) * u, y + sag * 4 * u * (1 - u)]
    ;[0.18, 0.4, 0.6, 0.82].forEach((u) => {
      const [x, py] = at(u)
      const s = r * 0.085
      c.fillStyle = '#f7f5ec'
      ;[[0, 0], [0.5, 1], [0, 2]].forEach(([dx, k]) => {
        shape(c, [[x + dx * s, py + k * s], [x + (dx + 1) * s, py + k * s], [x + (dx + 0.75) * s, py + (k + 1.15) * s], [x + (dx - 0.25) * s, py + (k + 1.15) * s]])
        c.fill()
      })
    })
    for (let i = 0; i <= 90; i++) {
      const [x, py] = at(i / 90)
      c.fillStyle = i % 2 ? '#e6cf92' : '#b08f4c'
      c.beginPath()
      c.ellipse(x, py, r * 0.022, r * 0.05, 0.7, 0, TAU)
      c.fill()
    }
  }

  function paintTower(c, W, H) {
    const { x, r, beam, ground } = layout(W, H)
    const left = x - r * 3.1
    const right = x + r * 1.7
    const mid = (left + right) / 2
    const half = (right - left) / 2
    ;[left, right].forEach((px) => post(c, px, r, beam, ground))
    // 軒下の組物
    c.fillStyle = Theme.pick('#2d190e', '#7a1c4a')
    c.fillRect(left - r * 0.45, beam - r * 0.1, right - left + r * 0.9, r * 0.12)
    c.fillStyle = gradient(c, 0, beam, 0, beam + r * 0.22, Theme.pick(['#97643d', '#6d4326', '#351d10'], ['#ff8a66', '#ff5340', '#d92f3a']))
    c.beginPath()
    c.rect(left - r * 0.4, beam, right - left + r * 0.8, r * 0.22)
    c.fill()
    outline(c, r)
    for (let i = 0; i <= 12; i++) {
      c.fillStyle = i % 2 ? Theme.pick('#7d4f2e', '#ffd23f') : Theme.pick('#54321c', '#ff9a3d')
      c.fillRect(left - r * 0.35 + i * ((right - left + r * 0.6) / 12), beam - r * 0.09, r * 0.1, r * 0.1)
    }
    c.fillStyle = '#d9b25c'
    ;[left - r * 0.4, right + r * 0.32].forEach((bx) => c.fillRect(bx, beam, r * 0.08, r * 0.22))
    roof(c, mid, half, beam - r * 0.08, r)
    shimenawa(c, left + r * 0.12, right - r * 0.12, beam + r * 0.16, r)
  }

  function build(W, H) {
    const { r } = layout(W, H)
    const bell = (palette) => createLayer(r * 2.6, r * 2.6, (c) => paintBell(c, r, palette), r * 1.3, r * 0.3)
    layers = { tower: createLayer(W, H, (c) => paintTower(c, W, H)), cold: bell(COLD), hot: bell(HOT) }
  }

  const tower = (g, W, H) => g.drawImage(layers.tower, 0, 0, W, H)

  // heat: 0〜1。貯まるほど鐘が灼ける
  function bell(g, W, H, t, angle, heat) {
    const { x, r, top, beam } = layout(W, H)
    const pivot = beam + r * 0.2
    if (heat > 0) {
      g.save()
      g.globalCompositeOperation = 'lighter'
      glow(g, x, top + r, r * (2 + heat * 1.6) * (1 + 0.04 * Math.sin(t * 11)), '255,120,35', heat * 0.75)
      g.restore()
    }
    g.save()
    g.translate(x, pivot)
    g.rotate(angle)
    g.strokeStyle = '#1c1c24'
    g.lineWidth = r * 0.07
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(0, top - pivot - r * 0.16)
    g.stroke()
    g.translate(0, top - pivot)
    g.drawImage(layers.cold, -r * 1.3, -r * 0.3, r * 2.6, r * 2.6)
    if (heat > 0) {
      g.globalAlpha = Math.min(1, heat * (0.92 + 0.08 * Math.sin(t * 13)))
      g.drawImage(layers.hot, -r * 1.3, -r * 0.3, r * 2.6, r * 2.6)
    }
    g.restore()
  }

  // pull: 0=鐘に当たる位置。1で通常の待機位置、それ以上は溜め
  function hammer(g, W, H, pull) {
    const { x, y, r, beam } = layout(W, H)
    const tip = x - r * (0.9 + pull * 0.6)
    const rest = x - r * 1.5
    const sy = y + r * 0.45 - Math.abs(pull - 1) * r * 0.06
    const h = r * 0.17
    ;[0.32, 1.12].forEach((k) => {
      ;[['#6b5524', r * 0.055], ['#e2cb90', r * 0.03]].forEach(([color, width]) => {
        g.strokeStyle = color
        g.lineWidth = width
        g.beginPath()
        g.moveTo(rest - r * k, beam + r * 0.2)
        g.lineTo(tip - r * k, sy - h * 0.6)
        g.stroke()
      })
    })
    g.fillStyle = gradient(g, 0, sy - h, 0, sy + h, Theme.pick(['#d9a566', '#a86f3a', '#5a3316'], ['#ffc887', '#f39a4d', '#cf6d2c']))
    g.beginPath()
    g.roundRect(tip - r * 1.45, sy - h, r * 1.42, h * 2, h * Theme.pick(0.35, 0.8))
    g.fill()
    outline(g, r)
    g.strokeStyle = 'rgba(70,35,10,.35)'
    g.lineWidth = 1
    ;[-0.5, -0.1, 0.35].forEach((k) => {
      g.beginPath()
      g.moveTo(tip - r * 1.4, sy + h * k)
      g.quadraticCurveTo(tip - r * 0.7, sy + h * (k + 0.2), tip - r * 0.1, sy + h * k)
      g.stroke()
    })
    g.fillStyle = '#d6bd7d'
    ;[0.32, 1.12].forEach((k) => g.fillRect(tip - r * (k + 0.05), sy - h * 1.08, r * 0.1, h * 2.16))
    g.fillStyle = '#f0cd96'
    g.beginPath()
    g.ellipse(tip - r * 0.03, sy, r * 0.055, h, 0, 0, TAU)
    g.fill()
  }

  return { build, tower, bell, hammer }
})()
