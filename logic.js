// 状態は不変。流れ: ready → charging(吹いている) → striking(自動連打) → cooldown → ready
(function (root) {
  const TOTAL = 108
  const SILENCE = 0.35 // 秒。これだけ息が途切れたら連打開始
  const INTERVAL = 0.11 // 連打の間隔
  const COOLDOWN = 1.5 // 鐘の余韻をマイクが拾わないように待つ

  const createState = () => ({ phase: 'ready', power: 0, queue: 0, cleared: 0, timer: 0, best: 0, blows: 0 })

  // 弱い息でも貯まり、強い息ほど速く貯まる。strength は 0〜1
  const chargeRate = (strength) => 8 + 22 * strength

  const isBlowing = (level, noiseFloor) => level > Math.min(0.15, Math.max(noiseFloor * 3, 0.03))

  const charge = (state, dt, strength) => ({
    ...state, phase: 'charging', timer: 0,
    power: Math.min(TOTAL - state.cleared, state.power + chargeRate(strength) * dt),
  })

  function release(state) {
    const queue = Math.floor(state.power)
    if (queue < 1) return { ...state, phase: 'ready', power: 0, timer: 0 }
    return { ...state, phase: 'striking', queue, power: queue, timer: 0, blows: state.blows + 1, best: Math.max(state.best, queue) }
  }

  // dt秒進める。strikes はこのフレームで鐘を撞く回数(0か1)
  function step(state, dt, { blowing, strength }) {
    const same = { state, strikes: 0 }
    if (state.phase === 'ready') return blowing ? { state: charge(state, dt, strength), strikes: 0 } : same
    if (state.phase === 'charging') {
      if (blowing) return { state: charge(state, dt, strength), strikes: 0 }
      const timer = state.timer + dt
      return { state: timer >= SILENCE ? release(state) : { ...state, timer }, strikes: 0 }
    }
    if (state.phase === 'striking') {
      const timer = state.timer - dt
      if (timer > 0) return { state: { ...state, timer }, strikes: 0 }
      const queue = state.queue - 1
      const cleared = state.cleared + 1
      const phase = cleared >= TOTAL ? 'done' : queue === 0 ? 'cooldown' : 'striking'
      return { state: { ...state, queue, cleared, power: queue, phase, timer: phase === 'cooldown' ? COOLDOWN : INTERVAL }, strikes: 1 }
    }
    if (state.phase === 'cooldown') {
      const timer = state.timer - dt
      return { state: { ...state, timer, phase: timer > 0 ? 'cooldown' : 'ready' }, strikes: 0 }
    }
    return same
  }

  const api = { TOTAL, createState, step, isBlowing }
  if (typeof module !== 'undefined') module.exports = api
  else root.Logic = api
})(this)
