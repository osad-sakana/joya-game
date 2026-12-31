// 端末内に残すのは自己ベストと消音の設定だけ。
const Store = (() => {
  const KEY = 'joya:best'

  function best() {
    try {
      return Math.min(108, Math.max(0, parseInt(localStorage.getItem(KEY), 10) || 0))
    } catch (error) {
      console.warn('自己ベストを読み込めない:', error)
      return 0
    }
  }

  // 記録を上回った時だけ書き込む
  function record(value) {
    if (value <= best()) return
    try {
      localStorage.setItem(KEY, String(value))
    } catch (error) {
      console.warn('自己ベストを保存できない:', error)
    }
  }

  function muted() {
    try {
      return localStorage.getItem('joya:muted') === '1'
    } catch (error) {
      console.warn('消音の設定を読み込めない:', error)
      return false
    }
  }

  function setMuted(value) {
    try {
      localStorage.setItem('joya:muted', value ? '1' : '0')
    } catch (error) {
      console.warn('消音の設定を保存できない:', error)
    }
  }

  // 以前の版が保存した煩悩を消す
  try {
    localStorage.removeItem('joya:words')
  } catch (error) {
    console.warn('古いデータを消せない:', error)
  }

  return { best, record, muted, setMuted }
})()
