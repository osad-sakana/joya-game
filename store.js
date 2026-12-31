// 自己ベストと入力した煩悩を端末内に保存する。保存できない環境でも遊べる。
const Store = (() => {
  const read = (key, fallback) => {
    try {
      return localStorage.getItem(`joya:${key}`) ?? fallback
    } catch (error) {
      console.warn('読み込めない:', error)
      return fallback
    }
  }
  const write = (key, value) => {
    try {
      localStorage.setItem(`joya:${key}`, value)
    } catch (error) {
      console.warn('保存できない:', error)
    }
  }
  return {
    best: () => Math.min(108, Math.max(0, parseInt(read('best', '0'), 10) || 0)),
    saveBest: (value) => write('best', String(value)),
    words: () => read('words', ''),
    saveWords: (text) => write('words', text),
  }
})()
