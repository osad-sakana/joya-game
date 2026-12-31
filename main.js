// 入力と進行。ルールは Logic、見た目は Stage が持つ。
const $ = (id) => document.getElementById(id)
const HOLD_STRENGTH = 0.8 // マイクが使えず長押しで遊ぶ時の息の強さ

let state = Logic.createState()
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

function finish() {
  playing = false
  holding = false
  $('quit').hidden = true
  const cleared = state.phase === 'done'
  if (cleared) (Theme.pop ? Sound.fanfare : Sound.sunrise)(1.8)
  if (mode === 'duel') scores = [...scores, state.best]
  setTimeout(mode === 'duel' ? showDuel : showSolo, cleared ? 4200 : 1500)
}

function showSolo() {
  const improved = state.best > bestBefore
  showEnd({
    title: Logic.isPerfect(state) ? '一息成仏' : '謹賀新年',
    lead: `一息の最高 ${state.best}連打${Logic.isPerfect(state) ? '' : `「${Logic.rankOf(state.best)}」`}`,
    lines: [
      `${state.blows}息で108の煩悩を吹き飛ばした`,
      improved && bestBefore ? `自己ベスト更新 ${bestBefore} → ${state.best}` : `自己ベスト ${Math.max(bestBefore, state.best)}連打`,
    ],
    next: 'もう一度',
  })
}

function showDuel() {
  showEnd({
    title: `${state.best}連打`,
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

// ポップ版の打撃に重ねる音と振動
function playPop() {
  const final = state.phase === 'done'
  const milestone = Logic.milestoneOf(state.struck)
  if (state.struck === 1) Sound.blast(state.queue / Logic.TOTAL)
  if (final) Sound.drop()
  else Sound.chime(state.struck - 1)
  if (milestone && !final) Sound.milestone(milestone)
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(final ? 300 : milestone ? 60 : 15)
}

function updateRules(dt, level) {
  const blowing = playing && (holding || (level !== null && Logic.isBlowing(level, noiseFloor)))
  if (!playing) return false
  const strength = holding ? HOLD_STRENGTH : Logic.strengthOf(level || 0, reference)
  const before = state.phase
  const result = Logic.step(state, dt, { blowing, strength })
  state = result.state
  if (result.strikes) {
    Sound.bell(state.phase === 'done', Math.min(1, state.struck / 30))
    if (Theme.pop) playPop()
    Stage.strike(state)
  }
  if (before !== 'cooldown' && state.phase === 'cooldown') Sound.hush()
  if (mode === 'solo' && before === 'striking' && state.phase !== 'striking') Store.record(state.best)
  if (state.phase === 'done' || (mode === 'duel' && state.phase === 'cooldown')) finish()
  return blowing && state.phase === 'charging'
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0)
  const t = now / 1000
  last = now
  const level = useMic ? Sound.level() : null
  if (level !== null) $('meter').style.setProperty('--level', Math.min(1, level * 4))
  const charging = updateRules(dt, level)
  Stage.update(dt, t, state, charging)
  Stage.draw(t, state)
  $('count').textContent = Logic.TOTAL - state.cleared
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
  $('status').textContent = '静かに……'
  noiseFloor = await calibrate()
  $('status').textContent = '一度、強く吹いてください'
  reference = await measureBreath()
  $('status').textContent = '息を吸って……'
  await new Promise((resolve) => setTimeout(resolve, 1500))
}

async function start(nextMode, withMic) {
  mode = nextMode
  useMic = withMic
  $('no-mic').hidden = true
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
      : `マイクが使えません（${error.name}）。ブラウザでマイクを許可してください`
    $('no-mic').hidden = false
    return
  } finally {
    $('meter').hidden = true
    setBusy(false)
  }
  scores = []
  customWords = Logic.parseWords($('words').value)
  $('status').textContent = ''
  $('title').hidden = true
  reset()
}

const setBusy = (busy) => ['solo', 'duel', 'no-mic'].forEach((id) => { $(id).disabled = busy })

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
  Sound.hush()
  $('quit').hidden = true
  $('end').hidden = true
  $('title').hidden = false
  state = Logic.createState()
  Stage.reset(customWords)
}

function reset() {
  state = Logic.createState()
  Stage.reset(customWords)
  playing = true
  bestBefore = Store.best()
  $('quit').hidden = false
  $('end').hidden = true
}

$('solo').addEventListener('click', () => start('solo', true))
$('duel').addEventListener('click', () => start('duel', true))
$('no-mic').addEventListener('click', () => start(mode, false))
$('back').addEventListener('click', backToTitle)
$('quit').addEventListener('click', backToTitle)
$('again').addEventListener('click', (e) => { e.currentTarget.blur(); reset() })
$('stage').addEventListener('pointerdown', () => { holding = playing && !useMic })
;['pointerup', 'pointercancel', 'blur'].forEach((n) => window.addEventListener(n, () => { holding = false }))
window.addEventListener('keydown', (e) => { if (playing && e.code === 'Escape') backToTitle() })
window.addEventListener('keydown', (e) => { if (playing && e.code === 'Space') { e.preventDefault(); holding = !useMic } })
window.addEventListener('keyup', (e) => { if (e.code === 'Space') holding = false })
window.addEventListener('resize', Stage.resize)
Stage.resize()
Stage.reset(customWords)
requestAnimationFrame(frame)
