// 見た目の切り替え。標準はポップ版、URLに ?wa を付けると和風版になる
const Theme = (() => {
  const pop = !new URLSearchParams(location.search).has('wa')
  document.documentElement.classList.toggle('pop', pop)
  return { pop, ink: '#2a1458', pick: (normal, popped) => (pop ? popped : normal) }
})()
