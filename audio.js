// 鐘・撞木・初日の出の音を合成する。マイクは音量(RMS)だけ返す。
// 貯めている間は音を鳴らさない(スピーカーの音をマイクが息と誤認するため)。
const Sound = (() => {
  const MAX_VOICES = 7
  const REVERB_SECONDS = 3.5
  // [周波数比, 音量, 減衰秒]。近い2音の差が「うなり」になる
  const PARTIALS = [
    [0.5, 0.5, 7], [1, 1, 6], [1.011, 0.8, 6], [1.19, 0.35, 3.5], [2.0, 0.45, 3], [2.013, 0.35, 3],
    [2.74, 0.35, 1.8], [3.76, 0.22, 1.1], [5.4, 0.16, 0.5], [6.9, 0.1, 0.3],
  ]
  let ctx, dry, wet, noise, hiss, analyser, samples, track
  const VOLUME = 0.45
  let voices = []
  let volume = null
  let muted = false

  function createNoise(seconds, shape) {
    const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
    ;[0, 1].forEach((ch) => buffer.copyToChannel(
      Float32Array.from({ length: buffer.length }, (_, i) => (Math.random() * 2 - 1) * shape(i / buffer.length)), ch))
    return buffer
  }

  function init() {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    ctx.resume()
    if (dry) return
    const master = ctx.createDynamicsCompressor()
    master.threshold.value = -18
    volume = ctx.createGain()
    volume.gain.value = muted ? 0 : VOLUME
    const limiter = ctx.createWaveShaper() // 音が重なっても割れないよう、上限の手前でなだらかに抑える
    limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 2) * 0.95)
    master.connect(volume).connect(limiter).connect(ctx.destination)
    const reverb = ctx.createConvolver()
    reverb.buffer = createNoise(REVERB_SECONDS, (u) => Math.pow(1 - u, 3))
    noise = createNoise(0.2, (u) => Math.pow(1 - u, 4))
    hiss = createNoise(1.5, () => 0.6)
    dry = ctx.createGain()
    wet = ctx.createGain()
    dry.connect(master)
    dry.connect(reverb)
    reverb.connect(wet).connect(master)
  }

  function openReverb() {
    wet.gain.cancelScheduledValues(ctx.currentTime)
    wet.gain.setTargetAtTime(0.35, ctx.currentTime, 0.02)
  }

  function fade(voice, seconds) {
    voice.gain.gain.setTargetAtTime(0, ctx.currentTime, seconds / 5)
    voice.oscs.forEach((o) => o.stop(ctx.currentTime + seconds))
  }

  // 撞木が当たる「ドッ」という木の音
  function thud(big, heat) {
    const src = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    src.buffer = noise
    filter.type = 'lowpass'
    filter.frequency.value = big ? 500 : 700 + heat * 900
    gain.gain.value = big ? 1.4 : 0.8
    src.connect(filter).connect(gain).connect(dry)
    src.start()
  }

  // heat: 0〜1。連打が進むほど音程が上がり、余韻が短くなる。light: ポップ版の高くて短い鐘
  function bell(big = false, heat = 0, light = false) {
    const t = ctx.currentTime
    const base = big ? Theme.pick(62, 88) : light ? 200 + Math.random() * 14 : (92 + Math.random() * 2) * (1 + heat * 0.8)
    const length = big ? 1.5 : light ? 0.32 : 1 - heat * 0.6
    const gain = ctx.createGain()
    gain.gain.value = big ? 0.75 : 0.5 - heat * 0.2
    gain.connect(dry)
    dry.gain.cancelScheduledValues(t)
    dry.gain.setValueAtTime(1, t)
    openReverb()
    if (light) tick(0, 0.4)
    else thud(big, heat)
    const oscs = PARTIALS.map(([ratio, amp, decay]) => {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.frequency.value = base * ratio
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(amp * 0.4, t + 0.006)
      env.gain.exponentialRampToValueAtTime(0.0001, t + decay * length)
      osc.connect(env).connect(gain)
      osc.start(t)
      osc.stop(t + decay * length)
      return osc
    })
    voices = [...voices, { gain, oscs }]
    if (voices.length > MAX_VOICES) {
      const [old, ...rest] = voices
      fade(old, 0.25)
      voices = rest
    }
  }

  // ポップ版の連打: 小さな鈴のような軽い音。高さ・強さ・間を少しずつ変え、だんだん高くなる。step は何打目か
  function tap(step) {
    const SCALE = [0, 2, 4, 7, 9]
    const degree = Math.floor(step / 12) + Math.floor(Math.random() * 3)
    const freq = 523.25 * 2 ** ((12 * Math.floor(degree / 5) + SCALE[degree % 5]) / 12)
    const delay = Math.random() * 0.018
    const volume = 0.05 + Math.random() * 0.07
    if (Math.random() > 0.12) {
      note(freq, delay, volume, 0.16 + Math.random() * 0.14)
      note(freq * 2.76, delay, volume * 0.3, 0.06)
    }
    if (Math.random() < 0.55) tick(delay, 0.15 + Math.random() * 0.25)
    if (step % 4 === 0) kick(130 + Math.random() * 40, 0.1, 0.22)
  }

  // 木を軽く叩く「コッ」
  function tick(delay, volume) {
    const src = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    src.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.value = 1500 + Math.random() * 1500
    gain.gain.value = volume
    src.connect(filter).connect(gain).connect(dry)
    src.start(ctx.currentTime + delay, 0, 0.06)
  }

  // 節目: 和音とシンバル。level が上がるほど高い
  function milestone(level) {
    ;[0, 4, 7, 12].forEach((n) => note(392 * 2 ** ((n + level * 2) / 12), 0, 0.12, 0.6))
    crash(0.14, 0.4)
  }

  // 一息を放った瞬間の爆発。power: 0〜1
  function blast(power) {
    kick(180, 0.5 + power * 0.7, 0.3 + power * 0.4)
    crash(0.1 + power * 0.3, 0.3 + power * 0.8)
  }

  // 最後の一打: 腹に来る低音とシンバル
  function drop() {
    kick(120, 1.6, 0.7)
    crash(0.45, 1.4)
  }

  function kick(freq, decay, volume) {
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(36, t + decay * 0.7)
    env.gain.setValueAtTime(volume, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    osc.connect(env).connect(dry)
    osc.start(t)
    osc.stop(t + decay)
  }

  function crash(volume, decay) {
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const env = ctx.createGain()
    src.buffer = hiss
    filter.type = 'highpass'
    filter.frequency.value = 5000
    env.gain.setValueAtTime(volume, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    src.connect(filter).connect(env).connect(dry)
    src.start(t)
    src.stop(t + decay)
  }

  // クリア: 明るい和音の駆け上がり
  function fanfare(delay) {
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((freq, i) => note(freq, delay + i * 0.09, 0.14, 0.7))
    ;[523.25, 659.25, 783.99, 1046.5].forEach((freq) => note(freq, delay + 0.8, 0.12, 2.2))
  }

  function note(freq, delay, volume, decay) {
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(volume, t + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    osc.connect(env).connect(dry)
    osc.start(t)
    osc.stop(t + decay)
  }

  // 途中で終わった時: 煩悩たちの「へへーん」
  function tease(delay) {
    ;[784, 659.25, 784, 659.25, 523.25].forEach((freq, i) => note(freq, delay + i * 0.13, 0.09, i === 4 ? 0.45 : 0.14))
  }

  // 次の息を聞く前に、余韻と残響を消す
  function hush() {
    voices.forEach((v) => fade(v, 1))
    voices = []
    wet.gain.setTargetAtTime(0, ctx.currentTime + 0.3, 0.25)
  }

  // 鳴っている音をすべて消す。次の一打で音量は戻る
  function silence() {
    if (!dry) return
    hush()
    ;[dry, wet].forEach(({ gain }) => {
      gain.cancelScheduledValues(ctx.currentTime)
      gain.setTargetAtTime(0, ctx.currentTime, 0.05)
    })
  }

  // 初日の出: 都節音階の琴ふうアルペジオ
  function sunrise(delay) {
    ;[293.7, 311.1, 392, 440, 466.2, 587.3, 622.3, 784, 880].forEach((freq, i) => note(freq, delay + i * 0.17, 0.16, 1.8))
  }

  async function startMic(onLost) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    await ctx.resume()
    analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    ctx.createMediaStreamSource(stream).connect(analyser)
    samples = new Float32Array(analyser.fftSize)
    track = stream.getAudioTracks()[0]
    track.addEventListener('ended', () => {
      analyser = null
      onLost()
    })
  }

  function setMuted(value) {
    muted = value
    if (volume) volume.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02)
  }

  const settings = () => (track ? track.getSettings() : {})

  function level() {
    if (!analyser) return null
    analyser.getFloatTimeDomainData(samples)
    return Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length)
  }

  return { init, bell, tap, tease, setMuted, milestone, blast, drop, fanfare, hush, silence, sunrise, startMic, settings, level }
})()
