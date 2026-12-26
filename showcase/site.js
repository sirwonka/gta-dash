const dialog = document.querySelector('dialog')
const video = document.querySelector('video')
for (const link of document.querySelectorAll('.watch')) {
  link.addEventListener('click', (event) => {
    if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    dialog.showModal()
    video.currentTime = 0
    video.play().catch(() => {})
  })
}
dialog.querySelector('button').onclick = () => dialog.close()
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close()
})
dialog.addEventListener('close', () => {
  video.pause()
})
