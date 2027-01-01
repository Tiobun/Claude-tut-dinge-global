const MAX = 1280

/** Verkleinert ein Foto auf ein handliches JPEG. */
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas
  } catch {
    throw new Error('Dieses Bild lässt sich nicht lesen. Nimm ein JPG oder PNG.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
