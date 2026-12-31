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
  let s = run(L.createState(), 5, true, 1).s
  let paused = 0
  for (let i = 0; i < 1500; i++) {
    s = L.step(s, 0.02, { blowing: false, strength: 0 }).state
    if (L.isFinalPause(s)) paused += 0.02
  }
  assert.strictEqual(s.cleared, 108)
  assert.ok(L.isPerfect(s))
  assert.ok(paused > 0.9)
})

test('二息なら一息成仏ではない', () => {
  const first = run(run(L.createState(), 3, true).s, 10, false).s
  const { s } = run(run(first, 30, true).s, 30, false)
  assert.strictEqual(s.phase, 'done')
  assert.ok(!L.isPerfect(s))
})

test('息の判定', () => {
  assert.ok(L.isBlowing(0.2, 0.005))
  assert.ok(!L.isBlowing(0.01, 0.005))
})

test('息の強さは本人の試し吹きを基準にする', () => {
  const quiet = L.referenceFrom([0.02, 0.09, 0.1, 0.1, 0.1])
  assert.ok(L.strengthOf(0.1, quiet) > 0.95)
  assert.strictEqual(L.strengthOf(9, quiet), 1)
  assert.strictEqual(L.referenceFrom([]), L.DEFAULT_REFERENCE)
})

test('称号', () => {
  assert.strictEqual(L.rankOf(0), '煩悩のかたまり')
  assert.strictEqual(L.rankOf(89), 'なかなかの高僧')
  assert.strictEqual(L.rankOf(108), '一息成仏')
})

test('入力した煩悩の整形', () => {
  assert.deepStrictEqual(L.parseWords(' 夜食 \n\n二度寝、課金'), ['夜食', '二度寝', '課金'])
  assert.strictEqual([...L.parseWords('あ'.repeat(50))[0]].length, 12)
  assert.strictEqual(L.parseWords(Array(50).fill('x').join('\n')).length, 20)
})

test('順位は点数順、同点は先の人が上', () => {
  assert.deepStrictEqual(L.ranking([30, 80, 80]).map((r) => r.player), [2, 3, 1])
})

test('用意した煩悩は重複なしで、親玉を除く107個', () => {
  const { BONNO_WORDS } = require('./words.js')
  assert.strictEqual(new Set(BONNO_WORDS).size, BONNO_WORDS.length)
  assert.strictEqual(BONNO_WORDS.length, L.TOTAL - 1)
})

test('節目の一打の後だけ、一瞬ためる', () => {
  assert.deepStrictEqual([9, 10, 30, 50, 80, 81].map(L.milestoneOf), [0, 1, 2, 3, 4, 0])
  const hit = (struck) => L.step({ ...L.createState(), phase: 'striking', queue: 50, struck, cleared: struck, timer: 0 }, 0, { blowing: false, strength: 0 }).state
  assert.ok(hit(29).timer > L.strikeInterval(30) + 0.1)
  assert.ok(Math.abs(hit(30).timer - L.strikeInterval(31)) < 1e-9)
})
