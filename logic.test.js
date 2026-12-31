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
  assert.ok(s.power > 30)
})

test('息が途切れたらパワーの分だけ撞く', () => {
  const charged = run(L.createState(), 1, true).s
  const { s, strikes } = run(charged, 8, false)
  assert.strictEqual(strikes, Math.floor(charged.power))
  assert.strictEqual(s.cleared, strikes)
  assert.strictEqual(s.phase, 'ready')
})

test('一瞬の途切れでは撞かない', () => {
  const charged = run(L.createState(), 1, true).s
  assert.strictEqual(run(charged, 0.2, false).s.phase, 'charging')
})

test('連打中の音は無視する', () => {
  const striking = run(run(L.createState(), 1, true).s, 0.5, false).s
  const { s } = run(striking, 0.5, true)
  assert.notStrictEqual(s.phase, 'charging')
})

test('108回ちょうどで終わる', () => {
  const { s, strikes } = run(run(L.createState(), 10, true, 1).s, 20, false)
  assert.strictEqual(strikes, 108)
  assert.strictEqual(s.phase, 'done')
})

test('息の判定', () => {
  assert.ok(L.isBlowing(0.2, 0.005))
  assert.ok(!L.isBlowing(0.01, 0.005))
})
