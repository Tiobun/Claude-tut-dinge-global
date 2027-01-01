/** Rückfrage in der Seite (window.confirm ist in Claude-Artefakten gesperrt). */
export function ask(text, action) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog')
    dialog.className = 'ask'
    const p = document.createElement('p')
    p.id = 'ask-text'
    p.textContent = text
    dialog.setAttribute('aria-labelledby', p.id)
    const button = (label, value, cls) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = cls
      b.textContent = label
      b.onclick = () => dialog.close(value)
      return b
    }
    const row = document.createElement('div')
    row.append(button('Abbrechen', '', 'btn-plain'), button(action, 'ja', 'btn-danger'))
    dialog.append(p, row)
    dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue === 'ja') }
    document.body.append(dialog)
    dialog.showModal()
  })
}
