// 端末内に残すのは自己ベストだけ。入力した煩悩は、他の人に見えないよう保存しない。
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

  // 以前の版が保存した煩悩を消す
  try {
    localStorage.removeItem('joya:words')
  } catch (error) {
    console.warn('古いデータを消せない:', error)
  }

  return { best, record }
})()
