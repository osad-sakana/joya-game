// 状態は不変。流れ: ready → charging(吹いている) → striking(自動連打) → cooldown → ready
(function (root) {
  const TOTAL = 108
  const SILENCE = 0.28 // 秒。これだけ息が途切れたら連打開始
  const COOLDOWN = 1.5 // 鐘の余韻をマイクが拾わないように待つ
  const DEFAULT_REFERENCE = 0.25 // 試し吹きをしなかった時の「強い息」の音量
  const FINAL_PAUSE = 1 // 108発目の前の溜め

  const MILESTONES = [10, 30, 50, 80] // 連打の節目。一瞬ためてから次へ進む
  const MILESTONE_PAUSE = 0.14

  const createState = () => ({ phase: 'ready', power: 0, goal: TOTAL, queue: 0, struck: 0, cleared: 0, timer: 0, best: 0, blows: 0 })

  // 強く吹き続けて約5秒で108。しっかり吹けば一息で全部飛ばせる
  const chargeRate = (strength) => 8 + 16 * strength

  // ゴーン、ガン、ガガガガ、と一気に加速する
  const strikeInterval = (struck) => Math.max(0.026, 0.36 * Math.pow(0.78, struck))

  // 節目なら1〜4、それ以外は0
  const milestoneOf = (struck) => MILESTONES.indexOf(struck) + 1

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
    if (cleared === TOTAL - 1) return { ...next, timer: FINAL_PAUSE }
    return { ...next, timer: strikeInterval(struck) + late + (milestoneOf(struck) ? MILESTONE_PAUSE : 0) }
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

  // 本人の「普通に強い息」を1とする。マイクや距離の差をならす
  const strengthOf = (level, reference) => Math.min(1, Math.max(0, level / reference))

  // 試し吹きの音量から基準を決める。大きい側から2割の値を使い、瞬間的な雑音を除く
  function referenceFrom(levels) {
    if (levels.length === 0) return DEFAULT_REFERENCE
    const sorted = [...levels].sort((a, b) => b - a)
    return Math.max(0.05, sorted[Math.floor(sorted.length * 0.2)])
  }

  const RANKS = [[108, '一息成仏'], [90, 'あと一歩で悟り'], [60, 'なかなかの高僧'], [30, '修行中'], [10, '煩悩まみれ'], [0, '煩悩のかたまり']]
  const rankOf = (count) => RANKS.find(([min]) => count >= min)[1]

  // 1行に1つ。長すぎる語は切り、20個まで
  const parseWords = (text) => text.split(/[\n、,]/).map((w) => [...w.trim()].slice(0, 12).join('')).filter(Boolean).slice(0, 20)

  // 同点は先に出した人が上
  const ranking = (scores) => scores.map((score, i) => ({ player: i + 1, score })).sort((a, b) => b.score - a.score || a.player - b.player)

  const api = {
    DEFAULT_REFERENCE, strengthOf, referenceFrom, rankOf, parseWords, ranking, TOTAL, createState, step, isBlowing, isFull, isFinalPause, isPerfect, strikeInterval, milestoneOf }
  if (typeof module !== 'undefined') module.exports = api
  else root.Logic = api
})(this)
