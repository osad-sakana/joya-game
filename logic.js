// 状態は不変。流れ: ready → charging(吹いている) → striking(自動連打) → cooldown → ready
(function (root) {
  const TOTAL = 108
  const SILENCE = 0.35 // 秒。これだけ息が途切れたら連打開始
  const COOLDOWN = 1.5 // 鐘の余韻をマイクが拾わないように待つ
  const MIN_QUEUE = 5 // これより少なければ、咳や物音とみなしてやり直せる
  const FINAL_PAUSE = 2.4 // 108発目の前の溜め。鐘が焦る顔を見せる

  const MILESTONES = [10, 30, 50, 80] // 連打の節目。一瞬ためてから次へ進む
  const MILESTONE_PAUSE = 0.14

  const createState = () => ({ phase: 'ready', power: 0, goal: TOTAL, queue: 0, struck: 0, cleared: 0, timer: 0, best: 0 })

  // filled: 貯まった割合。終盤ほど貯まりにくくし、強く吹き続けて約7秒で108に届く
  const chargeRate = (strength, filled) => (8 + 16 * strength) * (1 - 0.75 * filled * filled)

  // ゴーン、ガン、ガガガガ、と一気に加速する
  const strikeInterval = (struck) => Math.max(0.042, 0.36 * Math.pow(0.84, struck))

  // 次の一打までの秒数。機械のように揃わないよう、間隔を±45%ばらつかせる
  function strikeDelay(struck) {
    const noise = Math.sin(struck * 12.9898) * 43758.5453
    const wobble = 0.55 + 0.9 * (noise - Math.floor(noise))
    return strikeInterval(struck) * wobble + (milestoneOf(struck) ? MILESTONE_PAUSE : 0)
  }

  // 節目なら1〜4、それ以外は0
  const milestoneOf = (struck) => MILESTONES.indexOf(struck) + 1

  const isFull = (state) => state.phase === 'charging' && state.power >= state.goal

  const isFinalPause = (state) => state.phase === 'striking' && state.cleared === TOTAL - 1

  function charge(state, dt, strength) {
    const goal = TOTAL - state.cleared
    return { ...state, phase: 'charging', timer: 0, goal, power: Math.min(goal, state.power + chargeRate(strength, state.power / goal) * dt) }
  }

  function release(state) {
    const queue = Math.floor(state.power)
    if (queue < Math.min(MIN_QUEUE, state.goal)) return { ...state, phase: 'ready', power: 0, timer: 0 }
    return { ...state, phase: 'striking', queue, power: queue, struck: 0, timer: 0, best: Math.max(state.best, queue) }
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
    return { ...next, timer: strikeDelay(struck) + late }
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

  // ---- 耳: マイクの音量から息を聞き分ける。周りの雑音に合わせて、しきい値を動かし続ける
  const ONSET = 0.15 // 秒。これだけ続いたら息とみなす(短い物音は無視)
  const QUIET = 0.3 // 秒。始める前に必要な静けさ(ゲーム自身の音を息と間違えないため)

  const createEar = () => ({ level: 0, floor: 0.003, peak: 0, held: 0, quiet: 0, armed: false, blowing: false })

  // 新しい挑戦の前に。覚えた雑音の大きさだけ引き継ぐ
  const rearm = (ear) => ({ ...createEar(), floor: ear.floor })

  // 吹き始めに必要な音量。iPhoneでは静かな時が0.0014、息が0.025ほどしかないので、下限を低くする
  const startLevel = (ear) => Math.min(0.15, Math.max(0.005, ear.floor * 3))

  // 吹いている間は、ここまで弱まっても続いているとみなす
  const keepLevel = (ear) => Math.max(startLevel(ear) / 2, Math.min(0.1, ear.floor * 2))

  const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt))

  // raw: 今の音量。floor は静かになればすぐ下がり、うるさくなればゆっくり上がる
  function listen(ear, raw, dt) {
    const level = approach(ear.level, raw, raw > ear.level ? 40 : 14, dt)
    if (ear.blowing) {
      return { ...ear, level, peak: approach(ear.peak, Math.max(ear.peak, level), 5, dt), blowing: level > keepLevel(ear) }
    }
    const floor = approach(ear.floor, raw, raw < ear.floor ? 8 : ear.armed ? 0.1 : 0.3, dt)
    const start = startLevel({ floor })
    const quiet = raw < start * 0.8 ? ear.quiet + dt : 0
    const armed = ear.armed || quiet >= QUIET
    const held = armed && raw > start ? ear.held + dt : Math.max(0, ear.held - dt * 2)
    const blowing = held >= ONSET
    return { ...ear, level, floor, quiet, armed, held: blowing ? 0 : held, blowing }
  }

  // 息の強さ 0〜1。マイクの感度の差をならすため、本人がこれまでに出した最大を基準にする
  const strengthOf = (ear) => Math.min(1, ear.level / Math.max(startLevel(ear) * 4, ear.peak))

  const RANKS = [[108, '一息成仏'], [90, 'あと一歩で悟り'], [60, 'なかなかの高僧'], [30, '修行中'], [10, '煩悩まみれ'], [0, '煩悩のかたまり']]
  const rankOf = (count) => RANKS.find(([min]) => count >= min)[1]

  const api = {
    TOTAL, FINAL_PAUSE, createState, step, createEar, rearm, listen, startLevel, strengthOf, rankOf, isFull, isFinalPause, strikeInterval, strikeDelay, milestoneOf,
  }
  if (typeof module !== 'undefined') module.exports = api
  else root.Logic = api
})(this)
