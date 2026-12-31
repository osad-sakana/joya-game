// ポップ版だけの絵。鐘と煩悩の表情、空の月と雲、雪だるま、集中線。
const Pop = (() => {
  const { TAU, layout, createLayer, shape } = Scene
  const EYE = 40 // 目の絵を描いておく大きさ。使う時に縮める

  function disc(c, x, y, radius, color, line = 0, ry = radius) {
    c.beginPath()
    c.ellipse(x, y, radius, ry, 0, 0, TAU)
    c.fillStyle = color
    c.fill()
    if (!line) return
    c.strokeStyle = Theme.ink
    c.lineWidth = line
    c.stroke()
  }

  function curve(c, x, y, radius, from, to, line) {
    c.beginPath()
    c.arc(x, y, radius, from, to)
    c.strokeStyle = Theme.ink
    c.lineCap = 'round'
    c.lineWidth = line
    c.stroke()
  }

  function line(c, points, width, color = Theme.ink) {
    c.beginPath()
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.strokeStyle = color
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.lineWidth = width
    c.stroke()
  }

  // --- 煩悩の目。全員で使い回す ---
  const openEye = (c, x, s, look, pupil) => {
    disc(c, x, 0, s * 0.27, '#fff', s * 0.08)
    disc(c, x + look * s * 0.09, s * 0.03, s * pupil, Theme.ink)
  }
  const EYES = {
    left: (c, x, s) => openEye(c, x, s, -1, 0.14),
    right: (c, x, s) => openEye(c, x, s, 1, 0.14),
    blink: (c, x, s) => line(c, [[x - s * 0.2, 0], [x + s * 0.2, 0]], s * 0.1),
    happy: (c, x, s) => curve(c, x, s * 0.1, s * 0.19, Math.PI, TAU, s * 0.12),
    scared: (c, x, s) => {
      disc(c, x, 0, s * 0.32, '#fff', s * 0.08)
      disc(c, x, 0, s * 0.07, Theme.ink)
    },
    strain: (c, x, s, side) => line(c, [[x + side * s * 0.17, -s * 0.15], [x - side * s * 0.14, 0], [x + side * s * 0.17, s * 0.15]], s * 0.12),
    smug: (c, x, s) => {
      disc(c, x, 0, s * 0.26, '#fff', s * 0.08)
      disc(c, x + s * 0.06, s * 0.09, s * 0.11, Theme.ink)
      line(c, [[x - s * 0.27, -s * 0.05], [x + s * 0.27, -s * 0.05]], s * 0.15)
    },
    angry: (c, x, s, side) => {
      openEye(c, x, s, 1, 0.14)
      line(c, [[x - side * s * 0.3, -s * 0.12], [x + side * s * 0.32, -s * 0.38]], s * 0.13)
    },
  }
  const eyeLayers = Object.fromEntries(Object.entries(EYES).map(([mood, paint]) => [mood,
    createLayer(EYE * 2, EYE * 1.4, (c) => [-1, 1].forEach((side) => paint(c, side * EYE * 0.42, EYE, side)), EYE, EYE * 0.7)]))

  const eyes = (g, y, size, mood) => g.drawImage(eyeLayers[mood], -size, y - size * 0.7, size * 2, size * 1.4)

  // --- 鐘の顔 ---
  function bellEyes(g, r, mood, t) {
    const y = r * 1.08
    ;[-1, 1].forEach((side) => {
      const x = side * r * 0.2
      if (mood === 'happy') curve(g, x, y + r * 0.04, r * 0.075, Math.PI, TAU, r * 0.045)
      else if (mood === 'hit') line(g, [[x + side * r * 0.07, y - r * 0.07], [x - side * r * 0.06, y], [x + side * r * 0.07, y + r * 0.07]], r * 0.045)
      else if (mood === 'puff') curve(g, x, y - r * 0.04, r * 0.075, 0.15, Math.PI - 0.15, r * 0.045)
      else if (mood === 'idle' && t % 3.4 < 0.13) line(g, [[x - r * 0.06, y], [x + r * 0.06, y]], r * 0.04)
      else if (mood === 'brace') {
        // 近づく撞木をちらちら見る
        const look = Math.sin(t * 7) > -0.2 ? -1 : 0.7
        disc(g, x, y, r * 0.1, '#fff', r * 0.03, r * 0.12)
        disc(g, x + look * r * 0.045, y, r * 0.035, Theme.ink)
        line(g, [[x - r * 0.06, y - r * (0.16 + side * 0.025)], [x + r * 0.06, y - r * (0.16 - side * 0.025)]], r * 0.03)
      } else {
        disc(g, x, y, r * 0.055, Theme.ink, 0, r * 0.08)
        disc(g, x + r * 0.018, y - r * 0.03, r * 0.022, '#fff')
      }
    })
  }

  function bellFace(g, r, mood, t, heat) {
    const cheek = mood === 'puff' ? 1 + heat * 0.9 : 1
    ;[-1, 1].forEach((side) => disc(g, side * r * 0.37, r * 1.19, r * 0.075 * cheek, 'rgba(255,80,110,.65)', 0, r * 0.05 * cheek))
    bellEyes(g, r, mood, t)
    const y = r * 1.17
    if (mood === 'puff') disc(g, 0, y + r * 0.03, r * 0.035, Theme.ink)
    else if (mood === 'hit') disc(g, 0, y + r * 0.04, r * 0.075, Theme.ink, 0, r * 0.1)
    else if (mood === 'brace') {
      const quiver = Math.sin(t * 38) * 0.012
      line(g, [-3, -2, -1, 0, 1, 2, 3].map((i) => [i * r * 0.035, y + r * (0.06 + (i % 2 ? 0.02 : -0.02) + quiver)]), r * 0.035)
      ;[[0.44, 0.8, 0], [-0.46, 0.76, 0.45], [0.58, 1, 0.7]].forEach(([dx, dy, offset]) => {
        const fall = (t * 1.1 + offset) % 1
        sweat(g, r * (dx + Math.sign(dx) * fall * 0.12), r * (dy + fall * 0.35), r * 0.075 * Math.min(1, fall * 4) * (1 - fall * 0.3))
      })
    } else if (mood === 'sad') {
      curve(g, 0, y + r * 0.1, r * 0.09, Math.PI + 0.35, TAU - 0.35, r * 0.04)
    } else {
      g.beginPath()
      g.arc(0, y - r * 0.03, r * (mood === 'happy' ? 0.13 : 0.085), 0, Math.PI)
      g.fillStyle = Theme.ink
      g.fill()
    }
  }

  function sweat(g, x, y, s) {
    g.beginPath()
    g.moveTo(x, y - s * 1.5)
    g.quadraticCurveTo(x + s * 1.3, y + s * 0.4, x, y + s * 0.8)
    g.quadraticCurveTo(x - s * 1.3, y + s * 0.4, x, y - s * 1.5)
    g.fillStyle = '#8fe8ff'
    g.fill()
    g.strokeStyle = Theme.ink
    g.lineWidth = s * 0.35
    g.stroke()
  }

  // --- 空 ---
  function cloud(g, x, y, s) {
    const puffs = [[-1.1, 0.1, 0.5], [-0.45, -0.3, 0.68], [0.4, -0.2, 0.58], [1.05, 0.12, 0.46]]
    const trace = (grow) => {
      g.beginPath()
      puffs.forEach(([dx, dy, k]) => {
        g.moveTo(x + (dx + k) * s + grow, y + dy * s)
        g.arc(x + dx * s, y + dy * s, k * s + grow, 0, TAU)
      })
      g.roundRect(x - 1.5 * s - grow, y - grow, 3 * s + grow * 2, 0.58 * s + grow * 2, 0.29 * s + grow)
      g.fill()
    }
    g.fillStyle = Theme.ink
    trace(s * 0.07)
    g.fillStyle = '#ffffff'
    trace(0)
  }

  function skyFace(g, x, y, s, sleepy) {
    ;[-1, 1].forEach((side) => {
      if (sleepy) curve(g, x + side * s * 0.36, y - s * 0.08, s * 0.15, 0.2, Math.PI - 0.2, s * 0.08)
      else disc(g, x + side * s * 0.34, y - s * 0.1, s * 0.08, Theme.ink, 0, s * 0.13)
      disc(g, x + side * s * 0.58, y + s * 0.2, s * 0.13, 'rgba(255,100,130,.6)', 0, s * 0.09)
    })
    curve(g, x, y + s * 0.14, s * (sleepy ? 0.12 : 0.24), 0.2, Math.PI - 0.2, s * 0.08)
  }

  function sky(g, W, H, t, dawn) {
    const { unit, ground } = layout(W, H)
    const night = Math.max(0, 1 - dawn * 2)
    if (night > 0) {
      const s = unit * 0.075
      g.save()
      g.globalAlpha = night
      disc(g, W * 0.13, H * 0.12, s, '#ffe98a', s * 0.1) // 上の数と親玉の間に置き、顔を隠さない
      skyFace(g, W * 0.13, H * 0.12, s, true)
      g.restore()
    }
    if (dawn > 0.3) {
      const s = unit * 0.1
      const y = ground - dawn * unit * 0.44
      g.save()
      g.globalAlpha = Math.min(1, (dawn - 0.3) * 3)
      disc(g, W * 0.3, y, s, '#ff7352', s * 0.1)
      skyFace(g, W * 0.3, y, s, false)
      g.restore()
    }
    ;[[0.05, 0.3, 0.05, 7], [0.4, 0.13, 0.036, 11], [0.85, 0.24, 0.045, 9]].forEach(([u, v, k, speed]) => {
      const s = unit * k
      cloud(g, ((u * W + t * speed + s * 2) % (W + s * 4)) - s * 2, H * v, s)
    })
  }

  // 連打の勢いを見せる集中線。fever が上がると空ごと虹色に回る
  function rays(g, W, H, t, strength, fever) {
    const { x, y, r } = layout(W, H)
    const far = Math.hypot(W, H)
    const beat = Math.floor(t * 14)
    if (fever > 0.02) {
      g.fillStyle = `hsla(${255 + 70 * Math.sin(t * 2.2)},95%,60%,${fever * 0.32})`
      g.fillRect(-60, -60, W + 120, H + 120)
    }
    g.fillStyle = `rgba(255,255,255,${strength * 0.3})`
    for (let i = 0; i < 34; i++) {
      const jitter = Math.sin(i * 91.7 + beat * 37.3)
      const a = (i / 34) * TAU + jitter * 0.08
      const width = (0.012 + 0.022 * Math.abs(jitter)) * (1 + fever * 1.3)
      if (fever > 0.02) g.fillStyle = `hsla(${i * 32 + t * 160},100%,72%,${0.3 + fever * 0.3})`
      const from = r * (2.7 + jitter * 0.5)
      shape(g, [[x + Math.cos(a) * from, y + Math.sin(a) * from], [x + Math.cos(a - width) * far, y + Math.sin(a - width) * far], [x + Math.cos(a + width) * far, y + Math.sin(a + width) * far]])
      g.fill()
    }
  }

  // --- 雪だるま。撞くたびに跳ねる ---
  function snowman(g, x, base, s, hop, mood, scarf) {
    const ink = s * 0.09
    disc(g, x, base, s * 0.95, 'rgba(42,20,88,.22)', 0, s * 0.18)
    const y = base - hop * s * 0.9
    const lift = 0.15 + hop * 0.9
    ;[-1, 1].forEach((side) => {
      const hand = [x + side * s * 1.35, y - s * (0.95 + lift * 0.8)]
      line(g, [[x + side * s * 0.6, y - s * 0.95], hand], s * 0.22)
      line(g, [[x + side * s * 0.6, y - s * 0.95], hand], s * 0.08, '#c87840')
    })
    disc(g, x, y - s * 0.7, s * 0.78, '#ffffff', ink, s * 0.72)
    disc(g, x, y - s * 1.75, s * 0.6, '#ffffff', ink)
    line(g, [[x - s * 0.46, y - s * 1.27], [x, y - s * 1.16], [x + s * 0.46, y - s * 1.27]], s * 0.36)
    line(g, [[x - s * 0.46, y - s * 1.27], [x, y - s * 1.16], [x + s * 0.46, y - s * 1.27]], s * 0.2, scarf)
    ;[-1, 1].forEach((side) => {
      if (mood === 'happy') curve(g, x + side * s * 0.23, y - s * 1.8, s * 0.1, Math.PI, TAU, s * 0.08)
      else disc(g, x + side * s * 0.23, y - s * 1.84, s * 0.07, Theme.ink, 0, s * 0.1)
    })
    if (mood === 'puff') disc(g, x, y - s * 1.48, s * 0.07, Theme.ink)
    else if (mood === 'sad') curve(g, x, y - s * 1.36, s * 0.16, Math.PI + 0.5, TAU - 0.5, s * 0.07)
    else curve(g, x, y - s * 1.62, s * 0.18, 0.4, Math.PI - 0.4, s * 0.07)
    disc(g, x, y - s * 1.7, s * 0.09, '#ff8a3d', s * 0.04)
    g.beginPath()
    g.roundRect(x - s * 0.38, y - s * 2.62, s * 0.76, s * 0.44, s * 0.1)
    g.roundRect(x - s * 0.56, y - s * 2.25, s * 1.12, s * 0.16, s * 0.08)
    g.fillStyle = scarf
    g.strokeStyle = Theme.ink
    g.lineWidth = ink
    g.stroke()
    g.fill()
  }

  function snowmen(g, W, H, t, hop, mood) {
    const { unit, ground } = layout(W, H)
    const s = unit * 0.045
    const base = ground + (H - ground) * 0.22 // 下に出る文字やボタンと重ならない高さ
    const idle = 0.05 + 0.05 * Math.sin(t * 3)
    snowman(g, W * 0.24, base, s * 1.15, Math.max(idle, hop), mood, '#ff5fa8')
    snowman(g, W * 0.79, base - s * 0.3, s, Math.max(0.1 - idle, hop * 0.85), mood, '#2fc0ea')
  }

  return { eyes, sweat, bellFace, sky, rays, snowmen }
})()
