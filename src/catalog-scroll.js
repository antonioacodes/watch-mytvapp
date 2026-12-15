// Touch and horizontal trackpads use native scrolling. Drag only with the mouse.
const rows = '.media-rows>section>div,.platform-rows section>div,.episode-list,.season-tabs,.media-related,.cast-list,.tizen-platforms,.tizen-features,.tizen-channel-row,.tizen-categories,.favorites-row,.favorites-channel-row,.sports-row,.search-results>section>div,.media-watch-collections>section>div'
let drag
document.addEventListener('pointerdown', event => {
  finish()
  if (event.pointerType !== 'mouse' || event.button !== 0) return
  const row = event.target.closest(rows)
  if (row && row.scrollWidth > row.clientWidth) {
    drag = {row, id:event.pointerId, x:event.clientX, left:row.scrollLeft}
  }
})
document.addEventListener('dragstart', event => {
  if (event.target.closest(rows)) event.preventDefault()
})
document.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId || !event.buttons) return
  const dx = drag.x - event.clientX
  if (!drag.moved && Math.abs(dx) < 6) return
  if (!drag.moved) {
    drag.moved = true
    drag.row.setPointerCapture(event.pointerId)
    drag.row.classList.add('drag-row')
  }
  drag.row.scrollLeft = drag.left + dx
})
function finish() {
  drag?.row.classList.remove('drag-row')
  drag = null
}
window.addEventListener('pointerup', finish)
window.addEventListener('pointercancel', finish)
window.addEventListener('blur', finish)
document.addEventListener('wheel', event => {
  if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY || !event.cancelable) return
  const row = event.target.closest(rows)
  if (!row || row.scrollWidth <= row.clientWidth) return
  const left = row.scrollLeft
  row.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? row.clientWidth : 1)
  if (row.scrollLeft !== left) event.preventDefault()
}, {passive:false})
