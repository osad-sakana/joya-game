// 鐘は非整数倍音の合成。マイクは音量(RMS)だけ返す。
const Sound = (() => {
  const MAX_VOICES = 6
  let ctx, out, analyser, samples
  let voices = []

  function init() {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    ctx.resume()
    if (!out) {
      out = ctx.createDynamicsCompressor()
      out.connect(ctx.destination)
    }
  }

  function fade(voice, seconds) {
    voice.gain.gain.setTargetAtTime(0, ctx.currentTime, seconds / 4)
    voice.oscs.forEach((o) => o.stop(ctx.currentTime + seconds))
  }

  function bell(big = false) {
    const t = ctx.currentTime
    const base = big ? 65 : 98 + Math.random() * 3
    const gain = ctx.createGain()
    gain.gain.value = 0.5
    gain.connect(out)
    const oscs = [[1, 1, 5], [1.012, 0.8, 5], [2.01, 0.5, 3], [2.74, 0.4, 2.2], [4.07, 0.25, 1.2], [5.43, 0.18, 0.6]].map(([ratio, amp, dur]) => {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.frequency.value = base * ratio
      env.gain.setValueAtTime(amp * 0.45, t)
      env.gain.exponentialRampToValueAtTime(0.001, t + dur * (big ? 1.6 : 1))
      osc.connect(env).connect(gain)
      osc.start(t)
      osc.stop(t + dur * 1.6)
      return osc
    })
    voices = [...voices, { gain, oscs }]
    if (voices.length > MAX_VOICES) {
      const [old, ...rest] = voices
      fade(old, 0.3)
      voices = rest
    }
  }

  // 次の息を聞く前に余韻を消す
  function hush() {
    voices.forEach((v) => fade(v, 1.2))
    voices = []
  }

  async function startMic() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    await ctx.resume()
    analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    ctx.createMediaStreamSource(stream).connect(analyser)
    samples = new Float32Array(analyser.fftSize)
    return stream.getAudioTracks()[0].label
  }

  function level() {
    if (!analyser) return null
    analyser.getFloatTimeDomainData(samples)
    return Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length)
  }

  return { init, bell, hush, startMic, level }
})()
