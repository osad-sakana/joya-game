// 舞台の動きと描画。ゲームのルールは受け取った state を見るだけで変えない。
const Stage = (() => {
  const canvas = document.getElementById('stage')
  const g = canvas.getContext('2d')
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)') // 揺れ・寄り・閃光を抑える設定
  const FX = { swing: 0, phase: 0, strike: 1, shake: 0, wind: 0, flash: 0, dawn: 0, zoom: 1, dark: 0, heat: 0, punch: 0, slow: 0, rays: 0 }

  let W = 0
  let H = 0
  let fx = FX
  let bonnos = []
  let flying = []
  let rings = []
  let particles = []
  let snow = []

  const rand = (min, max) => min + Math.random() * (max - min)
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
  const towards = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt))
  const barrage = (state) => Math.min(1, state.struck / 30) // 連打の盛り上がり 0〜1
  const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v)

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const sx = W ? window.innerWidth / W : 1
    const sy = H ? window.innerHeight / H : 1
    W = window.innerWidth
    H = window.innerHeight
    bonnos = bonnos.map((b) => ({ ...b, x: b.x * sx, y: b.y * sy, homeX: b.homeX * sx, homeY: b.homeY * sy }))
    canvas.width = W * dpr
    canvas.height = H * dpr
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    Scene.build(W, H)
    Tower.build(W, H)
    Spirits.clear()
    snow = Effects.createSnow(W, H)
  }

  const isWide = (unit, bellX, r) => bellX - r * 3.8 > unit * 0.55

  const home = (boss) => {
    const { unit, x: bellX, r, beam } = Scene.layout(W, H)
    const left = bellX - r * 3.8 // 鐘楼の左端。親玉は隠れないよう、横が空いていれば左、なければ屋根の上
    const wide = isWide(unit, bellX, r)
    const x = boss ? (wide ? left / 2 : W / 2) : rand(30, W - 30)
    const y = boss ? (wide ? H * 0.38 : beam - r * 1.75) : rand(120, H - 150)
    return { x, y, homeX: x, homeY: y }
  }

  // 入力した煩悩の先頭が親玉になる
  function reset(customWords) {
    const [bossWord = '煩悩の親玉', ...own] = customWords
    const words = [...own, ...shuffle(BONNO_WORDS.filter((w) => !customWords.includes(w)))]
    Spirits.clear()
    bonnos = Array.from({ length: Logic.TOTAL }, (_, i) => {
      const boss = i === Logic.TOTAL - 1
      return { word: boss ? bossWord : words[i % words.length], boss, ...home(boss), vx: 0, vy: 0, phase: rand(0, 6.3), scale: rand(0.8, 1.15) }
    })
    flying = []
    rings = []
    particles = []
    fx = FX
  }

  function strike(state) {
    const { x, y, r, unit } = Scene.layout(W, H)
    const final = state.phase === 'done'
    const heat = barrage(state)
    const hx = x - r
    const hy = y + r * 0.45
    fx = {
      ...fx, strike: 0, swing: 1,
      phase: state.struck <= 8 || final ? 0 : fx.phase,
      shake: final ? 42 : 7 + heat * 13,
      flash: final ? 1 : 0.05 + heat * 0.06,
      punch: final ? 0.1 : 0.012 + heat * 0.012,
      slow: final ? 1 : 0,
    }
    rings = [...rings, { x: hx, y: hy, age: 0, life: final ? 1.3 : 0.75, big: final, alpha: final ? 0.9 : 0.6 - heat * 0.32 }]
    if (final) rings = [...rings, { x: hx, y: hy, age: -0.18, life: 1.2, big: true, alpha: 0.6 }]

    const [bx, by] = Effects.beadPosition(W, H, state.cleared - 1, Logic.TOTAL)
    particles = [
      ...particles,
      ...Effects.burst(hx, hy, final ? 110 : Math.round(20 - heat * 10), { speed: unit * (final ? 1.8 : 1), angle: Math.PI, spread: final ? Math.PI : 1, size: r * 0.085, gravity: unit * 0.8 }),
      ...Effects.burst(bx, by, 5, { color: 'ember', speed: unit * 0.3, size: r * 0.07, life: 0.5 }),
      ...Effects.roofSnow(W, H, final ? 90 : Math.round(12 - heat * 7)),
    ]
    launch(hx, hy, unit, Logic.strikeInterval(state.struck))
  }

  // 鐘に近い煩悩から1つ飛ばし、残りは衝撃波で押す。親玉は最後
  function launch(hx, hy, unit, interval) {
    const distance = (b) => Math.hypot(b.x - hx, b.y - hy) + (b.boss ? 1e6 : 0)
    const target = bonnos.reduce((a, b) => (distance(b) < distance(a) ? b : a))
    const angle = Math.atan2(target.y - hy, target.x - hx)
    const speed = target.boss ? unit * 0.35 : unit * rand(0.8, 1.4)
    flying = [...flying, {
      ...target, age: 0, life: target.boss ? 2.2 : 1.05, angle: 0,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - unit * 0.35, spin: target.boss ? 0.5 : rand(-5, 5),
    }]
    const force = unit * unit * 0.12 * interval // 連打が速いほど1発を弱くし、端に溜まるのを防ぐ
    bonnos = bonnos.filter((b) => b !== target).map((b) => {
      const d = Math.max(40, Math.hypot(b.x - hx, b.y - hy))
      const push = force / d
      return { ...b, vx: b.vx + ((b.x - hx) / d) * push, vy: b.vy + ((b.y - hy) / d) * push }
    })
  }

  function drift(b, dt, wind) {
    const phase = b.phase + dt
    const drag = Math.pow(0.12, dt)
    const margin = b.boss ? Scene.layout(W, H).unit * 0.34 : 24
    const vx = b.vx * drag + ((b.homeX - b.x) * 1.5 + Math.cos(phase * 1.3) * 30 + Math.sin(phase * 14) * wind) * dt
    const vy = b.vy * drag + ((b.homeY - b.y) * 1.5 + Math.sin(phase * 1.7) * 30 + Math.cos(phase * 17) * wind) * dt
    return { ...b, phase, vx, vy, x: clamp(b.x + vx * dt, margin, W - margin), y: clamp(b.y + vy * dt, 110, H - 140) }
  }

  function updateFx(state, dt, charging) {
    const power = state.phase === 'charging' ? state.power / Logic.TOTAL : 0
    const pause = Logic.isFinalPause(state)
    const heat = pause ? 1 : state.phase === 'striking' ? 0.35 + barrage(state) * 0.55 : Math.pow(power, 0.8)
    return {
      swing: fx.swing * Math.pow(0.35, dt),
      phase: fx.phase + dt * 8,
      strike: Math.min(1, fx.strike + dt * (4 + barrage(state) * 14)),
      shake: fx.shake * Math.pow(0.003, dt),
      wind: towards(fx.wind, charging ? 1 : 0, charging ? 5 : 3, dt),
      flash: Math.max(0, fx.flash - dt * 1.1),
      dawn: state.phase === 'done' ? Math.min(1, fx.dawn + dt / 3.2) : 0,
      zoom: towards(fx.zoom, pause ? 1.22 : 1 + power * 0.11, pause ? 2.2 : 4, dt),
      dark: towards(fx.dark, pause ? Theme.pick(0.72, 0.5) : power * Theme.pick(0.38, 0.1), 5, dt),
      heat: towards(fx.heat, heat, 7, dt),
      punch: fx.punch * Math.pow(0.004, dt),
      slow: Math.max(0, fx.slow - dt * 1.4),
      rays: towards(fx.rays, state.phase === 'striking' && !pause ? barrage(state) : 0, 8, dt),
    }
  }

  function emit(state, dt, charging) {
    const { unit } = Scene.layout(W, H)
    const chance = (perSecond) => Math.random() < perSecond * dt
    const power = state.power / Logic.TOTAL
    const inhaled = charging ? Array.from({ length: Math.round((25 + power * 90) * dt + Math.random()) }, () => Effects.inhale(W, H, power)) : []
    const trails = flying.filter((s) => s.age > 0.12 && chance(s.boss ? 90 : 26))
      .flatMap((s) => Effects.burst(s.x + rand(-1, 1) * unit * (s.boss ? 0.15 : 0.03), s.y, 1, { speed: unit * 0.12, size: unit * 0.011, life: 0.8 }))
    const petals = state.phase === 'done' && fx.dawn > 0.25 && chance(22) ? [Effects.petal(W)] : []
    const vanished = Theme.pop ? flying.filter((s) => s.age + dt >= s.life) : []
    const poofs = vanished.flatMap((s) => Effects.burst(s.x, s.y, s.boss ? 40 : 5, { color: s.boss ? 'gold' : 'white', speed: unit * (s.boss ? 0.8 : 0.3), size: unit * 0.014, life: 0.6 }))
    const fireworks = Theme.pop && state.phase === 'done' && fx.dawn > 0.2 && chance(1.6) ? Effects.firework(W, H) : []
    return [...particles, ...inhaled, ...trails, ...petals, ...poofs, ...fireworks]
  }

  function update(realDt, t, state, charging) {
    const dt = realDt * (1 - fx.slow * 0.75) // 最後の1発は一瞬ゆっくりになる
    fx = updateFx(state, realDt, charging)
    const pause = Logic.isFinalPause(state)
    snow = Effects.stepSnow(snow, W, H, dt, t, fx.wind, pause ? 0.12 : 1)
    particles = Effects.step(emit(state, dt, charging), dt)
    rings = rings.map((s) => ({ ...s, age: s.age + dt })).filter((s) => s.age < s.life)
    bonnos = bonnos.map((b) => drift(b, dt, charging ? 60 + 200 * (state.power / state.goal) : 0))
    flying = flying
      .map((s) => ({ ...s, age: s.age + dt, x: s.x + s.vx * dt, y: s.y + s.vy * dt, vx: s.vx * Math.pow(0.4, dt), angle: s.angle + s.spin * dt }))
      .filter((s) => s.age < s.life)
  }

  function camera(state) {
    if (calm.matches) return
    const { unit, x: bellX, r } = Scene.layout(W, H)
    const x = isWide(unit, bellX, r) ? W * 0.16 : W / 2 // 寄っても親玉と鐘の両方が収まる位置
    const y = H * 0.3
    const shake = fx.shake + (state.phase === 'charging' ? (state.power / Logic.TOTAL) * 5 : 0)
    const zoom = fx.zoom + fx.punch
    g.translate(x + (Math.random() - 0.5) * shake, y + (Math.random() - 0.5) * shake)
    g.scale(zoom, zoom)
    g.translate(-x, -y)
  }

  // 鐘の表情
  function bellMood(state) {
    if (state.phase === 'done') return 'happy'
    if (Logic.isFinalPause(state)) return 'brace'
    if (state.phase === 'striking') return 'hit'
    return state.phase === 'charging' ? 'puff' : 'idle'
  }

  function draw(t, state) {
    const mood = bellMood(state)
    const { unit } = Scene.layout(W, H)
    const power = Math.floor(state.power)
    const charge = state.phase === 'charging' ? state.power / Logic.TOTAL : 0
    const full = Logic.isFull(state)
    g.save()
    camera(state)
    Scene.background(g, W, H, t, fx.dawn)
    if (Theme.pop) {
      Pop.sky(g, W, H, t, fx.dawn)
      if (fx.rays > 0.02 && !calm.matches) Pop.rays(g, W, H, t, fx.rays)
    }
    bonnos.filter((b) => !b.boss).forEach((b) => Spirits.drifting(g, W, H, b, t, charge > 0.25 || mood === 'hit'))
    if (fx.dark > 0.01) {
      g.fillStyle = `rgba(${Theme.pick('3,3,18', '38,8,92')},${fx.dark})`
      g.fillRect(-60, -60, W + 120, H + 120)
    }
    bonnos.filter((b) => b.boss).forEach((b) => Spirits.drifting(g, W, H, b, t, charge > 0.85 || mood === 'brace')) // 親玉は暗転の中でも見せる
    Tower.tower(g, W, H)
    Tower.bell(g, W, H, t, -Math.sin(fx.phase) * fx.swing * 0.1, fx.heat < 0.01 ? 0 : fx.heat, mood, 1 - fx.strike)
    const windup = Logic.isFinalPause(state) ? 0.9 : charge * 1.1 + (charge ? Math.sin(t * 40) * 0.03 : 0)
    Tower.hammer(g, W, H, Math.sin(fx.strike * Math.PI / 2) + windup * fx.strike)
    if (state.phase !== 'done') Effects.beads(g, W, H, t, { total: Logic.TOTAL, cleared: state.cleared, lit: power, full })
    if (Theme.pop) Pop.snowmen(g, W, H, t, mood === 'happy' ? Math.abs(Math.sin(t * 5)) : Math.sin(fx.strike * Math.PI), mood)
    rings.filter((s) => s.age > 0).forEach((s) => Effects.ripple(g, s, unit))
    flying.forEach((s) => Spirits.ascending(g, W, H, s))
    Effects.drawSnow(g, snow)
    Effects.draw(g, particles, t)
    if (fx.wind > 0.02) Effects.wind(g, W, H, t, fx.wind)
    Scene.vignette(g, W, H, 0.85 * (1 - fx.dawn * 0.8))
    g.restore()

    if (power > 0 && state.phase !== 'done') {
      const pop = state.phase === 'striking' ? 1 + (1 - fx.strike) * 0.3 : full ? 1 + Math.sin(t * 22) * 0.05 : 1
      Effects.number(g, W / 2, H * 0.825, power, unit * (0.075 + power * 0.0005) * pop, full || state.phase === 'striking')
    }
    if (fx.flash > 0 && !calm.matches) {
      g.fillStyle = `rgba(255,248,225,${fx.flash})`
      g.fillRect(0, 0, W, H)
    }
  }

  return { resize, reset, strike, update, draw }
})()
