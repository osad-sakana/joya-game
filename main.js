// 入力・煩悩の動き・HUD。ルールは Logic、背景と鐘は Scene が持つ。
const $ = (id) => document.getElementById(id)
const canvas = $('stage')
const g = canvas.getContext('2d')
const HOLD_STRENGTH = 0.8 // マイクの代わりに長押しした時の息の強さ
const FX = { swing: 0, phase: 0, strike: 1, shake: 0, wind: 0, flash: 0, dawn: 0 }

let state = Logic.createState()
let bonnos = []
let flying = []
let rings = []
let fx = FX
let holding = false
let playing = false
let noiseFloor = 0.01
let reference = Logic.DEFAULT_REFERENCE
let mode = 'solo' // solo: 108まで吹く / duel: 1人1息で交代
let scores = []
let useMic = true
let micReady = false // 試し吹きまで終わったか
let bestBefore = 0 // この挑戦を始める前の自己ベスト
let customWords = []
let last = 0
let W = 0
let H = 0

const calm = window.matchMedia('(prefers-reduced-motion: reduce)') // 揺れと閃光を抑える設定

const rand = (min, max) => min + Math.random() * (max - min)
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const barrage = () => Math.min(1, state.struck / 30) // 連打の盛り上がり 0〜1

function resize() {
  const dpr = window.devicePixelRatio || 1
  const sx = W ? window.innerWidth / W : 1
  const sy = H ? window.innerHeight / H : 1
  W = window.innerWidth
  H = window.innerHeight
  bonnos = bonnos.map((b) => ({ ...b, x: b.x * sx, y: b.y * sy, homeX: b.homeX * sx, homeY: b.homeY * sy }))
  canvas.width = W * dpr
  canvas.height = H * dpr
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
}

const home = (boss) => {
  const { unit, x: bellX, r, beam } = Scene.layout(W, H)
  const left = bellX - r * 3.5 // 鐘楼の左端。親玉は隠れないよう、横が空いていれば左、なければ屋根の上
  const wide = left > unit * 0.6
  const x = boss ? (wide ? left / 2 : W / 2) : rand(30, W - 30)
  const y = boss ? (wide ? H * 0.36 : beam - r * 1.6) : rand(120, H - 150)
  return { x, y, homeX: x, homeY: y }
}

// 入力した煩悩の先頭が親玉になる
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v)

function createBonnos() {
  const [boss = '煩悩の親玉', ...own] = customWords
  const words = [...own, ...shuffle(BONNO_WORDS.filter((w) => !customWords.includes(w)))]
  return createCrowd(words, boss)
}

const createCrowd = (words, bossWord) => Array.from({ length: Logic.TOTAL }, (_, i) => {
  const boss = i === Logic.TOTAL - 1
  return {
    word: boss ? bossWord : words[i % words.length], boss,
    ...home(boss), vx: 0, vy: 0, phase: rand(0, 6.3), scale: rand(0.8, 1.15),
  }
})

function ring() {
  const { x, y, r, unit } = Scene.layout(W, H)
  const final = state.phase === 'done'
  const heat = barrage()
  Sound.bell(final, heat)
  fx = {
    ...fx, strike: 0, swing: 1,
    phase: state.struck <= 8 || final ? 0 : fx.phase,
    shake: final ? 45 : 8 + heat * 16,
    flash: final ? 1 : heat * 0.12,
  }
  const hx = x - r
  const hy = y + r * 0.45
  rings = [...rings, { x: hx, y: hy, age: 0, big: final }]

  // 鐘に近い煩悩から1つ飛ばし、残りは衝撃波で押す。親玉は最後
  const distance = (b) => Math.hypot(b.x - hx, b.y - hy) + (b.boss ? 1e6 : 0)
  const target = bonnos.reduce((a, b) => (distance(b) < distance(a) ? b : a))
  const angle = Math.atan2(target.y - hy, target.x - hx)
  const speed = unit * rand(1.6, 2.6)
  flying = [...flying, { ...target, age: 0, angle: 0, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - unit * 0.4, spin: rand(-9, 9) }]
  const force = unit * unit * 0.12 * Logic.strikeInterval(state.struck) // 連打が速いほど1発を弱くし、端に溜まるのを防ぐ
  bonnos = bonnos.filter((b) => b !== target).map((b) => {
    const d = Math.max(40, Math.hypot(b.x - hx, b.y - hy))
    const push = force / d
    return { ...b, vx: b.vx + ((b.x - hx) / d) * push, vy: b.vy + ((b.y - hy) / d) * push }
  })
}

function finish() {
  playing = false
  holding = false
  $('bottom').style.visibility = 'hidden'
  $('quit').hidden = true
  const cleared = state.phase === 'done'
  if (cleared) Sound.sunrise(1.8)
  if (mode === 'duel') scores = [...scores, state.best]
  setTimeout(mode === 'duel' ? showDuel : showSolo, cleared ? 4200 : 1500)
}

function showSolo() {
  const improved = state.best > bestBefore
  showEnd({
    title: Logic.isPerfect(state) ? '一息成仏！！' : '謹賀新年',
    lead: `一息の最高 ${state.best}連打「${Logic.rankOf(state.best)}」`,
    lines: [
      `${state.blows}息で108の煩悩を吹き飛ばした`,
      improved && bestBefore ? `自己ベスト更新！ ${bestBefore} → ${state.best}` : `自己ベスト ${Math.max(bestBefore, state.best)}連打`,
    ],
    next: 'もう一回（煩悩を取り戻す）',
  })
}

function showDuel() {
  showEnd({
    title: `${state.best}連打！`,
    lead: `${scores.length}人目「${Logic.rankOf(state.best)}」`,
    lines: Logic.ranking(scores).slice(0, 8).map((r, i) => `${i + 1}位　${r.player}人目　${r.score}連打`),
    next: `${scores.length + 1}人目に交代`,
  })
}

function showEnd({ title, lead, lines, next }) {
  $('end-title').textContent = title
  $('end-text').textContent = lead
  $('result').replaceChildren(...lines.map((line) => Object.assign(document.createElement('li'), { textContent: line })))
  $('again').textContent = next
  $('end').hidden = false
}

function updateRules(dt, level) {
  const blowing = playing && (holding || (level !== null && Logic.isBlowing(level, noiseFloor)))
  if (!playing) return false
  const strength = holding ? HOLD_STRENGTH : Logic.strengthOf(level || 0, reference)
  const before = state.phase
  const result = Logic.step(state, dt, { blowing, strength })
  state = result.state
  if (result.strikes) ring()
  if (before !== 'cooldown' && state.phase === 'cooldown') Sound.hush()
  if (mode === 'solo' && before === 'striking' && state.phase !== 'striking') Store.record(state.best)
  if (state.phase === 'done' || (mode === 'duel' && state.phase === 'cooldown')) finish()
  return blowing && state.phase === 'charging'
}

function drift(b, dt, charging) {
  const phase = b.phase + dt
  const drag = Math.pow(0.12, dt)
  const wind = charging ? 60 + 200 * (state.power / state.goal) : 0
  const margin = b.boss ? Scene.layout(W, H).unit * 0.28 : 24
  const vx = b.vx * drag + ((b.homeX - b.x) * 1.5 + Math.cos(phase * 1.3) * 30 + Math.sin(phase * 14) * wind) * dt
  const vy = b.vy * drag + ((b.homeY - b.y) * 1.5 + Math.sin(phase * 1.7) * 30 + Math.cos(phase * 17) * wind) * dt
  return { ...b, phase, vx, vy, x: clamp(b.x + vx * dt, margin, W - margin), y: clamp(b.y + vy * dt, 120, H - 140) }
}

function update(dt) {
  const level = useMic ? Sound.level() : null
  if (level !== null) $('meter').value = Math.min(1, level * 4)
  const charging = updateRules(dt, level)
  fx = {
    swing: fx.swing * Math.pow(0.35, dt),
    phase: fx.phase + dt * 8,
    strike: Math.min(1, fx.strike + dt * (4 + barrage() * 14)),
    shake: fx.shake * Math.pow(0.003, dt),
    wind: charging ? 1 : Math.max(0, fx.wind - dt * 3),
    flash: Math.max(0, fx.flash - dt * 1.2),
    dawn: state.phase === 'done' ? Math.min(1, fx.dawn + dt / 3.5) : 0,
  }
  rings = rings.map((s) => ({ ...s, age: s.age + dt })).filter((s) => s.age < 0.7)
  bonnos = bonnos.map((b) => drift(b, dt, charging))
  flying = flying
    .map((s) => ({ ...s, age: s.age + dt, x: s.x + s.vx * dt, y: s.y + s.vy * dt, angle: s.angle + s.spin * dt }))
    .filter((s) => s.age < 1.6)
}

function drawBonno(b, alpha) {
  const { unit } = Scene.layout(W, H)
  const size = b.boss ? Math.min(unit * 0.09, (unit * 0.4) / [...b.word].length) : Math.max(11, unit * 0.026) * b.scale
  g.save()
  g.globalAlpha = alpha
  g.translate(b.x, b.y)
  g.rotate(b.angle || 0)
  g.font = `bold ${size}px serif`
  g.fillStyle = b.boss ? '#8c1730' : '#57307a'
  g.beginPath()
  g.ellipse(0, 0, (g.measureText(b.word).width + size) * 0.6, size * 1.05, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#fff'
  g.fillText(b.word, 0, 0)
  g.restore()
}

function drawWind(t) {
  g.strokeStyle = `rgba(210,235,255,${fx.wind * 0.6})`
  g.lineWidth = 2
  for (let i = 0; i < 26; i++) {
    const y = (i * 97) % H
    const x = ((t * (700 + (i % 5) * 150) + i * 211) % (W + 200)) - 100
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + 50, y - 12, x + 100, y)
    g.stroke()
  }
}

function drawPower() {
  const power = Math.floor(state.power)
  if (power < 1 || state.phase === 'done') return
  const w = Math.min(W * 0.8, 620)
  const x = (W - w) / 2
  const y = H * 0.77
  g.fillStyle = 'rgba(8,10,30,.75)'
  g.fillRect(x - 4, y - 4, w + 8, 28)
  g.fillStyle = Logic.isFull(state) ? '#ff4d3b' : '#ff9d3b'
  g.fillRect(x, y, w * (state.power / state.goal), 20)
  g.font = `bold ${26 + power * 0.14}px serif`
  g.lineWidth = 6
  g.strokeStyle = 'rgba(8,10,30,.85)'
  g.fillStyle = '#ffe08a'
  g.strokeText(power, W / 2, y + 50)
  g.fillText(power, W / 2, y + 50)
}

function draw(t) {
  const { unit } = Scene.layout(W, H)
  const charge = state.phase === 'charging' ? state.power / Logic.TOTAL : 0
  const shake = calm.matches ? 0 : fx.shake + charge * 5
  g.save()
  g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  Scene.background(g, W, H, t, fx.dawn)
  bonnos.forEach((b) => drawBonno(b, 0.85))
  Scene.tower(g, W, H)
  Scene.bell(g, W, H, -Math.sin(fx.phase) * fx.swing * 0.1, Math.max(charge, state.phase === 'striking' ? barrage() * 0.7 : 0))
  const windup = Logic.isFinalPause(state) ? 0.9 : charge * 1.1 + (charge ? Math.sin(t * 40) * 0.03 : 0)
  Scene.hammer(g, W, H, Math.sin(fx.strike * Math.PI / 2) + windup * fx.strike)
  rings.forEach((s) => {
    const k = 1 - s.age / 0.7
    g.strokeStyle = `rgba(255,224,150,${k * 0.8})`
    g.lineWidth = (s.big ? 22 : 5) * k
    g.beginPath()
    g.arc(s.x, s.y, s.age * unit * (s.big ? 2.6 : 1.4), 0, Math.PI * 2)
    g.stroke()
  })
  flying.forEach((s) => drawBonno(s, Math.min(1, 1.6 - s.age)))
  Scene.snowfall(g, W, H, t)
  if (fx.wind > 0) drawWind(t)
  drawPower()
  g.restore()
  if (fx.flash > 0 && !calm.matches) {
    g.fillStyle = `rgba(255,250,230,${fx.flash})`
    g.fillRect(0, 0, W, H)
  }
  $('count').textContent = Logic.TOTAL - state.cleared
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0)
  last = now
  update(dt)
  draw(now / 1000)
  requestAnimationFrame(frame)
}

async function calibrate() {
  const samples = []
  for (let i = 0; i < 25; i++) {
    await new Promise((resolve) => setTimeout(resolve, 40))
    samples.push(Sound.level())
  }
  return samples.sort((a, b) => a - b)[8]
}

// 試し吹き。1秒ぶんの息を集めて本人の基準にする。拾えなければ始めずに知らせる
async function measureBreath() {
  const levels = []
  for (let i = 0; i < 200 && levels.length < 25; i++) {
    await new Promise((resolve) => setTimeout(resolve, 40))
    const level = Sound.level()
    if (Logic.isBlowing(level, noiseFloor)) levels.push(level)
  }
  if (levels.length < 8) throw Object.assign(new Error('息を検出できない'), { name: 'NoBreath' })
  return Logic.referenceFrom(levels)
}

async function setupMic() {
  $('status').textContent = 'マイクを許可してください'
  if (Sound.level() === null) await Sound.startMic(micLost)
  $('meter').hidden = false
  $('status').textContent = '周りの音を測っています。静かに……'
  noiseFloor = await calibrate()
  $('status').textContent = '試しに一度、強く「ふーっ」と吹いてください'
  reference = await measureBreath()
  $('status').textContent = 'OK！ 息を吸って……'
  await new Promise((resolve) => setTimeout(resolve, 1500))
}

async function start(nextMode) {
  useMic = !$('no-mic').checked
  Sound.init()
  setBusy(true)
  try {
    if (useMic && !micReady) {
      await setupMic()
      micReady = true
    }
  } catch (error) {
    console.error('mic failed:', error)
    $('status').textContent = error.name === 'NoBreath'
      ? '息を拾えませんでした。マイクに近づいて、もう一度始めてください'
      : `マイクが使えません（${error.name}）。Chromeで開いて許可するか、「マイクなし」で遊べます`
    return
  } finally {
    setBusy(false)
  }
  mode = nextMode
  scores = []
  customWords = Logic.parseWords($('words').value)
  $('status').textContent = ''
  $('blow').hidden = useMic
  $('meter').hidden = !useMic
  $('title').hidden = true
  reset()
}

const setBusy = (busy) => ['solo', 'duel'].forEach((id) => { $(id).disabled = busy })

// マイクが抜けた時。試し吹きからやり直す
function micLost() {
  micReady = false
  if (!playing || !useMic) return
  backToTitle()
  $('status').textContent = 'マイクが切れました。つなぎ直して、もう一度始めてください'
}

function backToTitle() {
  playing = false
  holding = false
  flying = []
  Sound.hush()
  $('quit').hidden = true
  $('end').hidden = true
  $('title').hidden = false
  $('blow').hidden = true
  state = Logic.createState()
  bonnos = createBonnos()
}

function reset() {
  state = Logic.createState()
  bonnos = createBonnos()
  flying = []
  rings = []
  fx = FX
  playing = true
  bestBefore = Store.best()
  $('quit').hidden = false
  $('bottom').style.visibility = 'visible'
  $('end').hidden = true
}

$('solo').addEventListener('click', () => start('solo'))
$('duel').addEventListener('click', () => start('duel'))
$('back').addEventListener('click', backToTitle)
$('quit').addEventListener('click', backToTitle)
$('again').addEventListener('click', (e) => { e.currentTarget.blur(); reset() })
$('blow').addEventListener('pointerdown', () => { holding = true })
;['pointerup', 'pointercancel', 'blur'].forEach((n) => window.addEventListener(n, () => { holding = false }))
window.addEventListener('keydown', (e) => { if (playing && e.code === 'Escape') backToTitle() })
window.addEventListener('keydown', (e) => { if (playing && e.code === 'Space') { e.preventDefault(); holding = true } })
window.addEventListener('keyup', (e) => { if (e.code === 'Space') holding = false })
window.addEventListener('resize', resize)
resize()
bonnos = createBonnos()
requestAnimationFrame(frame)
