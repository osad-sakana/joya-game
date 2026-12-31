// 見た目の切り替え。URLに ?pop を付けるとポップ版になる
const Theme = (() => {
  const pop = new URLSearchParams(location.search).has('pop')
  document.documentElement.classList.toggle('pop', pop)
  return { pop, ink: '#2a1458', pick: (normal, popped) => (pop ? popped : normal) }
})()
