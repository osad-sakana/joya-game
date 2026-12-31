// 結果を1枚の絵にして共有する。絵は舞台の canvas をそのまま使い、文字を重ねる。
const Share = (() => {
  const PAGE = 'https://osada.shisui.tokyo/games/joya-game/'
  const WIDTH = 1080
  let card = null // 作り終えた画像。共有はタップ直後に呼ぶ必要があるため、先に用意する
  let message = ''

  function label(g, text, x, y, size, color) {
    g.font = `bold ${size}px ${Scene.FONT}`
    g.lineJoin = 'round'
    g.lineWidth = size * 0.28
    g.strokeStyle = Theme.ink
    g.strokeText(text, x, y)
    g.fillStyle = color
    g.fillText(text, x, y)
  }

  function paint(stage, score, rank) {
    const ratio = Math.min(1.4, stage.width / stage.height)
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = Math.round(WIDTH / ratio)
    const g = canvas.getContext('2d')
    const cropped = stage.height * ratio
    g.drawImage(stage, (stage.width - cropped) / 2, 0, cropped, stage.height, 0, 0, canvas.width, canvas.height)
    const { ground } = Scene.layout(stage.clientWidth, stage.clientHeight)
    const top = (ground / stage.clientHeight) * canvas.height
    const room = canvas.height - top
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    label(g, `${score}連打`, WIDTH / 2, top + room * 0.36, room * 0.3, '#ffe14d')
    label(g, `「${rank}」`, WIDTH / 2, top + room * 0.63, room * 0.13, '#ffffff')
    label(g, '煩悩ふきとばし 除夜の鐘', WIDTH / 2, top + room * 0.85, room * 0.1, '#ffffff')
    return canvas
  }

  // toBlob は完了が遅れることがあり、共有のタップに間に合わないため使わない
  function toFile(canvas) {
    const bytes = atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1])
    return new File([Uint8Array.from(bytes, (c) => c.charCodeAt(0))], 'joya.jpg', { type: 'image/jpeg' })
  }

  function prepare(score, rank) {
    message = `一息で除夜の鐘を${score}連打「${rank}」\n#煩悩ふきとばし\n${PAGE}`
    card = toFile(paint(document.getElementById('stage'), score, rank))
  }

  // 共有機能がないブラウザ向け: 絵を見せて、保存・コピー・投稿を選んでもらう
  function openSheet() {
    const sheet = document.getElementById('sheet')
    const href = URL.createObjectURL(card)
    document.getElementById('sheet-image').src = href
    Object.assign(document.getElementById('sheet-save'), { href, download: card.name })
    document.getElementById('sheet-post').href = `https://x.com/intent/post?text=${encodeURIComponent(message)}`
    document.getElementById('sheet-copy').textContent = '文をコピー'
    sheet.addEventListener('close', () => URL.revokeObjectURL(href), { once: true })
    sheet.showModal()
  }

  async function copy() {
    const button = document.getElementById('sheet-copy')
    try {
      await navigator.clipboard.writeText(message)
      button.textContent = 'コピーした'
    } catch (error) {
      console.error('copy failed:', error)
      button.textContent = 'コピーできない'
    }
  }

  // 端末の共有画面を開く。使えなければ自前の画面を出す
  async function send() {
    if (!navigator.share) return openSheet()
    const withImage = navigator.canShare?.({ files: [card] })
    try {
      await navigator.share(withImage ? { files: [card], text: message } : { text: message })
    } catch (error) {
      if (error.name === 'AbortError') return // 共有をやめただけ
      console.error('share failed:', error)
      openSheet()
    }
  }

  return { prepare, send, copy }
})()
