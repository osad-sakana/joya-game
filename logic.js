// 状態は不変。流れ: ready → charging(吹いている) → striking(自動連打) → cooldown → ready
(function (root) {
  const TOTAL = 108
  const SILENCE = 0.35 // 秒。これだけ息が途切れたら連打開始
  const COOLDOWN = 1.5 // 鐘の余韻をマイクが拾わないように待つ
  const FINAL_PAUSE = 1.4 // 108発目の前の溜め

  const createState = () => ({ phase: 'ready', power: 0, goal: TOTAL, queue: 0, struck: 0, cleared: 0, timer: 0, best: 0, blows: 0 })

  // 強く吹き続けて約11秒で108。一息で届くかどうかが勝負
  const chargeRate = (strength) => 3 + 7 * strength

  // ゴーン…ゴーン…ガンガンガガガ、と加速する
  const strikeInterval = (struck) => Math.max(0.045, 0.55 * Math.pow(0.86, struck))

  const isBlowing = (level, noiseFloor) => level > Math.min(0.15, Math.max(noiseFloor * 3, 0.03))

  const isFull = (state) => state.phase === 'charging' && state.power >= state.goal

  const isFinalPause = (state) => state.phase === 'striking' && state.cleared === TOTAL - 1

  const isPerfect = (state) => state.phase === 'done' && state.blows === 1

  function charge(state, dt, strength) {
    const goal = TOTAL - state.cleared
    return { ...state, phase: 'charging', timer: 0, goal, power: Math.min(goal, state.power + chargeRate(strength) * dt) }
  }

  function release(state) {
    const queue = Math.floor(state.power)
    if (queue < 1) return { ...state, phase: 'ready', power: 0, timer: 0 }
    return { ...state, phase: 'striking', queue, power: queue, struck: 0, timer: 0, blows: state.blows + 1, best: Math.max(state.best, queue) }
  }

  // late: 予定より遅れた秒数(負)。次の間隔から差し引き、低いfpsでも連打の速さを保つ
  function strike(state, late) {
    const queue = state.queue - 1
    const cleared = state.cleared + 1
    const struck = state.struck + 1
    const next = { ...state, queue, cleared, struck, power: queue }
    if (cleared >= TOTAL) return { ...next, phase: 'done', timer: 0 }
    if (queue === 0) return { ...next, phase: 'cooldown', timer: COOLDOWN }
    return { ...next, timer: cleared === TOTAL - 1 ? FINAL_PAUSE : strikeInterval(struck) + late }
  }

  // dt秒進める。strikes はこのフレームで鐘を撞く回数(0か1)
  function step(state, dt, { blowing, strength }) {
    const still = (next) => ({ state: next, strikes: 0 })
    if (state.phase === 'ready') return still(blowing ? charge(state, dt, strength) : state)
    if (state.phase === 'charging') {
      if (blowing) return still(charge(state, dt, strength))
      const timer = state.timer + dt
      return still(timer >= SILENCE ? release(state) : { ...state, timer })
    }
    if (state.phase === 'striking') {
      const timer = state.timer - dt
      return timer > 0 ? still({ ...state, timer }) : { state: strike(state, timer), strikes: 1 }
    }
    if (state.phase === 'cooldown') {
      const timer = state.timer - dt
      return still({ ...state, timer, phase: timer > 0 ? 'cooldown' : 'ready' })
    }
    return still(state)
  }

  const api = { TOTAL, createState, step, isBlowing, isFull, isFinalPause, isPerfect, strikeInterval }
  if (typeof module !== 'undefined') module.exports = api
  else root.Logic = api
})(this)
