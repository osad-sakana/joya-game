// 描画オブジェクトは毎フレーム作り直す。ゲーム状態は Logic が持つ。
const $ = (id) => document.getElementById(id)
const canvas = $('stage')
const g = canvas.getContext('2d')
const WORDS = ('食欲 睡魔 二度寝 夜ふかし 先延ばし 積読 衝動買い 課金 ガチャ 通知 SNS巡回 締切 残業 嫉妬 見栄 慢心 怒り 愚痴 未返信 ' +
  'あと5分 明日やる 深夜ラーメン おかわり エゴサ 完璧主義 三日坊主 言い訳 後回し 散財 寝落ち 既読無視 タブ開きすぎ ' +
  '急な仕様変更 本番デプロイ 寝正月 こたつ みかん 餅').split(' ')

let state = Logic.createState()
let sprites = []
let sparks = []
let fx = { swing: 0, strike: 1, shake: 0, wind: 0 }
let holding = false
let playing = false
let noiseFloor = 0.01
let last = 0
let W = 0
let H = 0

function resize() {
  const dpr = window.devicePixelRatio || 1
  W = window.innerWidth
  H = window.innerHeight
  canvas.width = W * dpr
  canvas.height = H * dpr
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
}

const unit = () => Math.min(W, H * 0.75)
const bellPos = () => ({ x: W * 0.62, y: H * 0.4, r: unit() * 0.2 })

const HINTS = {
  ready: 'マイクに「ふーーっ」と吹いてパワーを貯めろ',
  charging: '貯まってる！ 息が切れたら連打開始',
  striking: 'ゴーン！ゴーン！ゴーン！',
  cooldown: '余韻…',
  done: '',
}

function ring() {
  const { x, y, r } = bellPos()
  const final = state.cleared === Logic.TOTAL
  Sound.bell(final)
  fx = { ...fx, strike: 0, swing: 1, shake: final ? 40 : 14 }
  sparks = [...sparks, { x: x - r, y: y + r * 0.45, age: 0 }]
  sprites = [...sprites, {
    word: final ? '煩悩の親玉' : WORDS[Math.floor(Math.random() * WORDS.length)],
    size: final ? unit() * 0.1 : Math.max(16, unit() * 0.042),
    x, y: y + r * 0.6, angle: 0,
    vx: (Math.random() - 0.3) * W * 1.4, vy: -H * (0.3 + Math.random() * 0.7), spin: (Math.random() - 0.5) * 10,
  }]
}

function finish() {
  playing = false
  setTimeout(() => {
    $('result').textContent = `${state.blows}息で達成 / 一息の最高 ${state.best}連打`
    $('end').hidden = false
  }, 2200)
}

function update(dt) {
  const level = Sound.level()
  if (level !== null) $('meter').value = Math.min(1, level * 4)
  const blowing = playing && (holding || (level !== null && Logic.isBlowing(level, noiseFloor)))
  if (playing) {
    const strength = holding ? 0.5 : Math.min(1, (level || 0) / 0.25)
    const phase = state.phase
    const result = Logic.step(state, dt, { blowing, strength })
    state = result.state
    if (result.strikes) ring()
    if (phase !== 'cooldown' && state.phase === 'cooldown') Sound.hush()
    if (state.phase === 'done') finish()
    $('hint').textContent = HINTS[state.phase]
  }
  fx = {
    strike: Math.min(1, fx.strike + dt * 9),
    swing: fx.swing * Math.pow(0.3, dt),
    shake: fx.shake * Math.pow(0.002, dt),
    wind: state.phase === 'charging' && blowing ? 1 : Math.max(0, fx.wind - dt * 3),
  }
  sparks = sparks.map((s) => ({ ...s, age: s.age + dt })).filter((s) => s.age < 0.6)
  sprites = sprites
    .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, vy: s.vy + H * 0.3 * dt, angle: s.angle + s.spin * dt }))
    .filter((s) => s.x > -200 && s.x < W + 200 && s.y > -200 && s.y < H + 200)
}

function drawBell(t) {
  const { x, y, r } = bellPos()
  const top = y - r * 1.2
  g.fillStyle = '#3b2416'
  g.fillRect(x - r * 1.8, top - r * 0.5, r * 3.6, r * 0.22)
  g.save()
  g.translate(x, top - r * 0.3)
  g.rotate(Math.sin(t * 9) * fx.swing * 0.09)
  g.translate(0, r * 0.3)
  const metal = g.createLinearGradient(-r, 0, r, 0)
  metal.addColorStop(0, '#2f4a3f')
  metal.addColorStop(0.4, '#7d9c87')
  metal.addColorStop(1, '#233a32')
  g.fillStyle = metal
  g.strokeStyle = '#1a2a24'
  g.lineWidth = r * 0.05
  g.beginPath()
  g.moveTo(-r, r * 2)
  g.bezierCurveTo(-r * 0.85, r * 1.2, -r * 0.95, 0, 0, 0)
  g.bezierCurveTo(r * 0.95, 0, r * 0.85, r * 1.2, r, r * 2)
  g.closePath()
  g.fill()
  g.stroke()
  ;[0.55, 1.4, 1.75].forEach((k) => g.fillRect(-r * 0.82, r * k, r * 1.64, r * 0.04))
  g.fillStyle = '#c9b36b'
  g.font = `bold ${r * 0.3}px serif`
  g.fillText('除', 0, r * 0.85)
  g.fillText('夜', 0, r * 1.18)
  g.restore()

  // 撞木: strike 0 が打撃の瞬間。貯めている間は大きく引く
  const pull = Math.sin(Math.min(1, fx.strike) * Math.PI / 2)
  const wind = state.phase === 'charging' ? Math.min(0.6, state.power / 80) + Math.sin(t * 30) * 0.02 : 0
  const tip = x - r * 0.9 - (pull * 0.7 + wind) * r
  const sy = y + r * 0.45
  g.strokeStyle = '#c9b36b'
  g.lineWidth = 3
  ;[0.3, 1.2].forEach((k) => {
    g.beginPath()
    g.moveTo(tip - r * k, top - r * 0.3)
    g.lineTo(tip - r * k, sy)
    g.stroke()
  })
  g.fillStyle = '#9a6a3a'
  g.fillRect(tip - r * 1.5, sy - r * 0.17, r * 1.5, r * 0.34)
  g.fillStyle = '#d9a86c'
  g.fillRect(tip - r * 0.1, sy - r * 0.17, r * 0.1, r * 0.34)
}

function drawPower() {
  const power = Math.floor(state.power)
  if (power < 1 || state.phase === 'done') return
  const w = W * 0.7
  const y = H * 0.72
  const left = Logic.TOTAL - state.cleared
  g.fillStyle = 'rgba(255,255,255,.15)'
  g.fillRect((W - w) / 2, y, w, 18)
  g.fillStyle = '#ff9d3b'
  g.fillRect((W - w) / 2, y, w * Math.min(1, state.power / Math.max(1, state.phase === 'striking' ? Logic.TOTAL : left)), 18)
  g.fillStyle = '#ffd36b'
  g.font = `bold ${28 + Math.min(power, 108) * 0.4}px serif`
  g.fillText(state.phase === 'striking' ? `あと${power}連打` : `パワー ${power}`, W / 2, y + 60)
}

function draw(t) {
  g.clearRect(0, 0, W, H)
  g.save()
  g.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = 'rgba(255,255,255,.7)'
  for (let i = 0; i < 60; i++) {
    const x = (i * 137 + t * (10 + (i % 5) * 4) + Math.sin(t + i) * 20) % W
    g.fillRect(x, (i * 89 + t * (20 + (i % 7) * 6)) % H, 2, 2)
  }
  drawBell(t)
  sparks.forEach((s) => {
    g.strokeStyle = `rgba(255,220,140,${1 - s.age / 0.6})`
    g.lineWidth = 6 * (1 - s.age / 0.6)
    g.beginPath()
    g.arc(s.x, s.y, s.age * unit() * 1.4, 0, Math.PI * 2)
    g.stroke()
  })
  sprites.forEach((s) => {
    g.save()
    g.translate(s.x, s.y)
    g.rotate(s.angle)
    g.font = `bold ${s.size}px serif`
    g.fillStyle = '#4b2a63'
    g.beginPath()
    g.ellipse(0, 0, (g.measureText(s.word).width + s.size) * 0.62, s.size * 1.2, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.fillText(s.word, 0, 0)
    g.restore()
  })
  if (fx.wind > 0) {
    g.strokeStyle = `rgba(200,230,255,${fx.wind * 0.5})`
    g.lineWidth = 2
    for (let i = 0; i < 18; i++) {
      const x = (i * 211) % W
      const y = H - ((t * 900 + i * 97) % H)
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + 20, y - 40, x + 5, y - 80)
      g.stroke()
    }
  }
  drawPower()
  g.restore()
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

async function start(useMic) {
  Sound.init()
  if (useMic) {
    $('status').textContent = 'マイクを接続中…許可してください'
    try {
      const label = await Sound.startMic()
      $('status').textContent = `マイク認識OK（${label}）。静かにしてね…`
      $('meter').hidden = false
      noiseFloor = await calibrate()
    } catch (error) {
      console.error('mic failed:', error)
      $('status').textContent = `マイクが使えません: ${error.name}。ブラウザとmacOSのマイク許可を確認してください`
      return
    }
  }
  $('title').hidden = true
  reset()
}

function reset() {
  state = Logic.createState()
  sprites = []
  sparks = []
  playing = true
  $('end').hidden = true
}

$('start-mic').addEventListener('click', () => start(true))
$('start-key').addEventListener('click', () => start(false))
$('again').addEventListener('click', (e) => { e.currentTarget.blur(); reset() })
$('blow').addEventListener('pointerdown', () => { holding = true })
;['pointerup', 'pointercancel', 'blur'].forEach((n) => window.addEventListener(n, () => { holding = false }))
window.addEventListener('keydown', (e) => { if (playing && e.code === 'Space') { e.preventDefault(); holding = true } })
window.addEventListener('keyup', (e) => { if (e.code === 'Space') holding = false })
window.addEventListener('resize', resize)
resize()
requestAnimationFrame(frame)
