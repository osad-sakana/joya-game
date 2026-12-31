// 入力と進行。ルールは Logic、見た目は Stage が持つ。
const $ = (id) => document.getElementById(id)
const HOLD_STRENGTH = 0.8 // マイクが使えず長押しで遊ぶ時の息の強さ
const MAX_STEP = 0.05 // 秒。1回に進める時間の上限
const HELP_AFTER = 8 // 秒。これだけ息を拾えなければ、長押しで遊ぶ手段を出す
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

let state = Logic.createState()
let ear = Logic.createEar()
let holding = false
let playing = false
let useMic = true
let blown = 0 // 今の息が続いた秒数(調査用の表示に使う)
let waiting = 0 // 息を待っている秒数
let last = 0

// 1回の挑戦は一息。撞き終わったら結果を出す
function finish() {
  playing = false
  holding = false
  $('quit').hidden = true
  const cleared = state.phase === 'done'
  if (cleared) (Theme.pop ? Sound.fanfare : Sound.sunrise)(1.8)
  const before = Store.best()
  Store.record(state.best)
  if (!cleared && Theme.pop) Sound.tease(Stage.JEER_AFTER)
  setTimeout(() => showEnd(before), cleared ? 4200 : 2600)
}

function showEnd(before) {
  const improved = before > 0 && state.best > before
  $('end-title').textContent = `${state.best}連打`
  const rest = Logic.TOTAL - state.best
  $('end-text').textContent = `「${Logic.rankOf(state.best)}」${rest > 0 && rest <= 18 ? ` あと${rest}打` : ''}`
  Share.prepare(state.best, Logic.rankOf(state.best))
  $('result').textContent = improved ? `自己ベスト更新 ${before} → ${state.best}` : `自己ベスト ${Math.max(before, state.best)}連打`
  $('end').hidden = false
}

// ポップ版の打撃に重ねる音と振動
function playPop() {
  const final = state.phase === 'done'
  const milestone = Logic.milestoneOf(state.struck)
  if (state.struck === 1) Sound.blast(state.queue / Logic.TOTAL)
  if (final) {
    Sound.bell(true)
    Sound.drop()
  } else if (state.struck <= 4) Sound.bell(false, 0, true)
  else Sound.tap(state.struck)
  if (milestone && !final) Sound.milestone(milestone)
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(final ? 300 : milestone ? 60 : 15)
}

// 撞くたびに、数を弾ませる。節目は大きく
function bumpCount() {
  if (calm.matches) return
  const scale = state.phase === 'done' ? 2 : Logic.milestoneOf(state.struck) ? 1.6 : 1.25
  $('count').animate([{ transform: `scale(${scale})` }, { transform: 'scale(1)' }], { duration: scale * 150, easing: 'ease-out' })
}

function updateRules(dt) {
  if (!playing) return false
  const blowing = useMic ? ear.blowing : holding
  const before = state.phase
  const result = Logic.step(state, dt, { blowing, strength: useMic ? Logic.strengthOf(ear) : HOLD_STRENGTH })
  state = result.state
  if (result.strikes) {
    if (Theme.pop) playPop()
    else Sound.bell(state.phase === 'done', Math.min(1, state.struck / 30))
    Stage.strike(state)
    bumpCount()
  }
  if (before !== 'cooldown' && state.phase === 'cooldown') Sound.hush()
  if (['cooldown', 'done'].includes(state.phase)) finish()
  return blowing && state.phase === 'charging'
}

// 撞いている間は聞かない。鐘の音を息と間違えるため
function updateEar(dt) {
  const level = Sound.level()
  if (!playing || !useMic || level === null || !['ready', 'charging'].includes(state.phase)) return
  ear = Logic.listen(ear, level, dt)
  if (state.phase === 'charging') blown += dt
}

// 風車を回す強さ。息と認める手前の弱い音でも動かし、マイクの場所を探せるようにする
function breathToShow() {
  if (!playing) return null
  if (!useMic) return holding ? HOLD_STRENGTH : 0
  return Math.min(1, Math.max(0, ear.level - ear.floor * 1.3) / (Logic.startLevel(ear) * 3))
}

function updateGuide(dt) {
  const ready = playing && state.phase === 'ready'
  $('guide').hidden = !ready
  if (!playing) return
  waiting = ready && useMic ? waiting + dt : 0
  $('no-mic').hidden = waiting < HELP_AFTER
}

// 描画が遅い端末でも息と連打が遅れないよう、経った時間を小刻みに分けて進める
function advance(elapsed) {
  const steps = Math.max(1, Math.ceil(elapsed / MAX_STEP))
  let charging = false
  for (let i = 0; i < steps; i++) {
    updateEar(elapsed / steps)
    charging = updateRules(elapsed / steps)
  }
  return charging
}

function frame(now) {
  const elapsed = Math.min(0.5, (now - last) / 1000 || 0)
  const dt = Math.min(MAX_STEP, elapsed)
  const t = now / 1000
  last = now
  const charging = advance(elapsed)
  updateGuide(elapsed)
  Stage.update(dt, t, state, charging, breathToShow())
  Stage.draw(t, state)
  $('count').textContent = state.cleared
  requestAnimationFrame(frame)
}

async function start(withMic) {
  useMic = withMic
  $('no-mic').hidden = true
  Sound.init()
  setBusy(true)
  try {
    if (useMic && Sound.level() === null) {
      $('status').textContent = 'マイクを許可してください'
      await Sound.startMic(micLost)
      ear = Logic.createEar()
    }
  } catch (error) {
    console.error('mic failed:', error)
    $('status').textContent = `マイクが使えません（${error.name}）。ブラウザでマイクを許可してください`
    $('no-mic').hidden = false
    return
  } finally {
    setBusy(false)
  }
  $('status').textContent = ''
  $('title').hidden = true
  reset()
}

const setBusy = (busy) => ['start', 'no-mic'].forEach((id) => { $(id).disabled = busy })

function micLost() {
  if (!playing || !useMic) return
  backToTitle()
  $('status').textContent = 'マイクが切れました。つなぎ直して、もう一度始めてください'
}

function clear() {
  Sound.silence()
  holding = false
  waiting = 0
  blown = 0
  ear = Logic.rearm(ear)
  state = Logic.createState()
  Stage.reset()
  $('no-mic').hidden = true
  $('end').hidden = true
}

function backToTitle() {
  playing = false
  clear()
  $('quit').hidden = true
  $('hud').hidden = true
  $('title').hidden = false
}

function reset() {
  clear()
  playing = true
  $('guide-text').textContent = useMic ? 'マイクに口を近づけて、長く吹く' : '画面を長押しして、離す'
  $('guide-phone').hidden = !useMic
  $('hud').hidden = false
  $('quit').hidden = false
}

// ?mic を付けて開くと、マイクの数値を表示する(息を拾えない時の調査用)
function showMicInfo() {
  const info = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'mic-info' }))
  setInterval(() => {
    const { echoCancellation, noiseSuppression, autoGainControl } = Sound.settings()
    info.textContent = [
      `音量 ${(Sound.level() || 0).toFixed(4)}`, `雑音 ${ear.floor.toFixed(4)}`, `開始 ${Logic.startLevel(ear).toFixed(4)}`,
      `最大 ${ear.peak.toFixed(4)}`, `長さ ${blown.toFixed(1)}秒`, `EC ${echoCancellation} NS ${noiseSuppression} AGC ${autoGainControl}`,
    ].join('\n')
  }, 100)
}

function applyMute(muted) {
  Sound.setMuted(muted)
  $('mute').setAttribute('aria-pressed', muted)
}

$('mute').addEventListener('click', (e) => {
  e.currentTarget.blur()
  const muted = !Store.muted()
  Store.setMuted(muted)
  applyMute(muted)
})
$('share').addEventListener('click', Share.send)
$('sheet-copy').addEventListener('click', Share.copy)
$('sheet-close').addEventListener('click', () => $('sheet').close())
$('start').addEventListener('click', () => start(true))
$('no-mic').addEventListener('click', () => start(false))
$('back').addEventListener('click', backToTitle)
$('quit').addEventListener('click', backToTitle)
$('again').addEventListener('click', (e) => { e.currentTarget.blur(); reset() })
$('stage').addEventListener('pointerdown', () => { holding = playing && !useMic })
;['pointerup', 'pointercancel', 'blur'].forEach((n) => window.addEventListener(n, () => { holding = false }))
window.addEventListener('keydown', (e) => { if (playing && e.code === 'Escape') backToTitle() })
window.addEventListener('keydown', (e) => { if (playing && e.code === 'Space') { e.preventDefault(); holding = !useMic } })
window.addEventListener('keyup', (e) => { if (e.code === 'Space') holding = false })
window.addEventListener('resize', Stage.resize)
if (new URLSearchParams(location.search).has('mic')) showMicInfo()
applyMute(Store.muted())
Stage.resize()
Stage.reset()
requestAnimationFrame(frame)
