document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-copy]')
  if (!button) return
  const code = document.getElementById(button.dataset.copy)
  if (!code) return
  try {
    await navigator.clipboard.writeText(code.textContent)
    button.textContent = 'Copied'
    window.setTimeout(() => { button.textContent = 'Copy code' }, 1400)
  } catch {
    const selection = window.getSelection()
    const range = document.createRange()
    range.selectNodeContents(code)
    selection.removeAllRanges()
    selection.addRange(range)
  }
})
