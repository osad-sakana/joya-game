const test = require('node:test')
const assert = require('node:assert')
const L = require('./logic.js')

const run = (state, seconds, blowing, strength = 0.5) => {
  let s = state
  let strikes = 0
  for (let t = 0; t < seconds; t += 0.02) {
    const r = L.step(s, 0.02, { blowing, strength })
    s = r.state
    strikes += r.strikes
  }
  return { s, strikes }
}

test('吹いている間は貯まるだけで撞かない', () => {
  const { s, strikes } = run(L.createState(), 2, true)
  assert.strictEqual(s.phase, 'charging')
  assert.strictEqual(strikes, 0)
  assert.ok(s.power > 31 && s.power < 33)
})

test('息が途切れたらパワーの分だけ撞く', () => {
  const charged = run(L.createState(), 2, true).s
  const { s, strikes } = run(charged, 10, false)
  assert.strictEqual(strikes, Math.floor(charged.power))
  assert.strictEqual(s.cleared, strikes)
  assert.strictEqual(s.phase, 'ready')
})

test('一瞬の途切れでは撞かない', () => {
  const charged = run(L.createState(), 1, true).s
  assert.strictEqual(run(charged, 0.2, false).s.phase, 'charging')
})

test('連打中の音は無視する', () => {
  const striking = run(run(L.createState(), 2, true).s, 0.5, false).s
  assert.strictEqual(striking.phase, 'striking')
  assert.notStrictEqual(run(striking, 0.5, true).s.phase, 'charging')
})

test('連打は加速し、下限で止まる', () => {
  assert.ok(L.strikeInterval(1) > L.strikeInterval(5))
  assert.strictEqual(L.strikeInterval(50), L.strikeInterval(100))
})

test('ゲージの基準は貯める時と連打時で同じ', () => {
  const second = run(run(run(L.createState(), 3, true).s, 10, false).s, 30, true).s
  assert.ok(L.isFull(second))
  const striking = run(second, 0.36, false).s
  assert.strictEqual(striking.phase, 'striking')
  assert.strictEqual(striking.goal, second.goal)
})

test('一息で108なら一息成仏。最後の1発の前に溜める', () => {
  let s = run(L.createState(), 8, true, 1).s
  let paused = 0
  for (let i = 0; i < 1500; i++) {
    s = L.step(s, 0.02, { blowing: false, strength: 0 }).state
    if (L.isFinalPause(s)) paused += 0.02
  }
  assert.strictEqual(s.cleared, 108)
  assert.ok(Math.abs(paused - L.FINAL_PAUSE) < 0.05)
})

test('称号', () => {
  assert.strictEqual(L.rankOf(0), '煩悩のかたまり')
  assert.strictEqual(L.rankOf(89), 'なかなかの高僧')
  assert.strictEqual(L.rankOf(108), '一息成仏')
})

test('用意した煩悩は重複なしで、親玉を除く107個', () => {
  const { BONNO_WORDS } = require('./words.js')
  assert.strictEqual(new Set(BONNO_WORDS).size, BONNO_WORDS.length)
  assert.strictEqual(BONNO_WORDS.length, L.TOTAL - 1)
})

test('節目の一打の後だけ、一瞬ためる', () => {
  assert.deepStrictEqual([9, 10, 30, 50, 80, 81].map(L.milestoneOf), [0, 1, 2, 3, 4, 0])
  const hit = (struck) => L.step({ ...L.createState(), phase: 'striking', queue: 50, struck, cleared: struck, timer: 0 }, 0, { blowing: false, strength: 0 }).state
  assert.ok(hit(29).timer > 0.14)
  assert.ok(hit(30).timer < 0.1)
})

// levels: [音量, 秒] の並び。本物の息に近づけるため、音量を±30%揺らす
const hear = (ear, levels, dt = 0.016) => levels.flatMap(([level, seconds]) => Array(Math.round(seconds / dt)).fill(level))
  .reduce(({ ear: e, log }, level, i) => {
    const next = L.listen(e, level * (1 + 0.3 * Math.sin(i * 1.7)), dt)
    return { ear: next, log: [...log, next.blowing] }
  }, { ear, log: [] })

test('弱い息も拾い、0.2秒の途切れでは切れない', () => {
  const { log } = hear(L.createEar(), [[0.002, 1], [0.022, 1], [0.004, 0.2], [0.022, 1], [0.002, 1]])
  const from = log.indexOf(true)
  assert.ok(from * 0.016 < 1.4)
  const gaps = log.slice(from, Math.round(3.1 / 0.016)).filter((b) => !b).length * 0.016
  assert.ok(gaps < 0.28)
  assert.strictEqual(log.at(-1), false)
})

test('短い物音と一定の雑音は息とみなさない', () => {
  assert.ok(!hear(L.createEar(), [[0.002, 1], [0.3, 0.12], [0.002, 1]]).log.includes(true))
  assert.ok(!hear(L.createEar(), [[0.02, 10]]).log.includes(true))
})

test('うるさい場所でも、雑音より大きい息は拾う', () => {
  assert.ok(hear(L.createEar(), [[0.02, 5], [0.12, 1]]).ear.blowing)
})

test('始めてすぐ吹いても、次の息は拾える', () => {
  assert.ok(hear(L.createEar(), [[0.03, 3], [0.002, 1], [0.03, 0.6]]).ear.blowing)
})

test('前の回の余韻が消えるまでは始まらない', () => {
  const ear = L.rearm(hear(L.createEar(), [[0.002, 1]]).ear)
  assert.ok(!hear(ear, [[0.2, 0.3], [0.03, 0.2], [0.002, 1]]).log.includes(true))
})

test('強く吹くほど強さが上がる', () => {
  const quiet = hear(L.createEar(), [[0.002, 1]]).ear
  const weak = L.strengthOf(hear(quiet, [[0.01, 1]]).ear)
  assert.ok(weak > 0.3 && weak < 0.7)
  assert.ok(L.strengthOf(hear(quiet, [[0.2, 1]]).ear) > 0.8)
})

test('ごく短い息は数えず、やり直せる', () => {
  const { s, strikes } = run(run(L.createState(), 0.2, true).s, 1, false)
  assert.strictEqual(strikes, 0)
  assert.strictEqual(s.phase, 'ready')
})

test('iPhoneで測った音量: 途中で弱まる息も、最後まで一息として数える', () => {
  const quiet = hear(L.createEar(), [[0.0014, 1]]).ear
  const { log } = hear(quiet, [[0.025, 1], [0.006, 0.6], [0.02, 1], [0.005, 0.6], [0.015, 1], [0.0014, 0.6]])
  const from = log.indexOf(true)
  assert.ok(from * 0.016 < 0.2)
  assert.ok(!log.slice(from, Math.round(4.2 / 0.016)).includes(false))
  assert.strictEqual(log.at(-1), false)
  assert.ok(!hear(quiet, [[0.002, 5]]).log.includes(true))
})

test('終盤ほど貯まりにくい', () => {
  const gain = (power) => run({ ...L.createState(), phase: 'charging', power }, 0.5, true, 1).s.power - power
  assert.ok(gain(90) < gain(0) * 0.6)
  assert.ok(gain(100) > 0)
})

test('連打の間隔はばらつくが、極端にはならない', () => {
  const delays = Array.from({ length: 40 }, (_, i) => L.strikeDelay(31 + i)).filter((_, i) => ![19].includes(i))
  assert.ok(new Set(delays.map((d) => d.toFixed(3))).size > 15)
  assert.ok(Math.min(...delays) > 0.02 && Math.max(...delays) < 0.065)
})
