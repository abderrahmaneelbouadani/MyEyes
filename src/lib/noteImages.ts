import type { NoteImage } from '../types'
import { createId } from './format'

const MAX_EDGE = 1600
const MAX_DATA_URL_LENGTH = 2_600_000
const START_QUALITY = 0.84

function loadImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; dispose: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const width = image.naturalWidth || image.width
      const height = image.naturalHeight || image.height
      if (!width || !height) {
        URL.revokeObjectURL(url)
        reject(new Error('Could not read this image'))
        return
      }
      resolve({
        source: image,
        width,
        height,
        dispose: () => URL.revokeObjectURL(url),
      })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read this image. Try a JPEG or PNG photo.'))
    }
    image.src = url
  })
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  quality: number = START_QUALITY,
): { dataUrl: string; mime: 'image/webp' | 'image/jpeg' } {
  const supportsWebp = canvas.toDataURL('image/webp', 0.8).startsWith('data:image/webp')
  if (supportsWebp) {
    return { dataUrl: canvas.toDataURL('image/webp', quality), mime: 'image/webp' }
  }

  // JPEG has no alpha channel; paint a neutral light canvas so transparent
  // screenshots and PNG cutouts do not turn black.
  const flattened = document.createElement('canvas')
  flattened.width = canvas.width
  flattened.height = canvas.height
  const flatContext = flattened.getContext('2d')
  if (flatContext) {
    flatContext.fillStyle = '#ffffff'
    flatContext.fillRect(0, 0, flattened.width, flattened.height)
    flatContext.drawImage(canvas, 0, 0)
  }
  return { dataUrl: flattened.toDataURL('image/jpeg', quality), mime: 'image/jpeg' }
}

/**
 * Reads, resizes and re-encodes a photo into a compact data URL. The resulting
 * image is stored inside the note's encrypted vault record; nothing is uploaded.
 */
export async function prepareNoteImage(file: File): Promise<NoteImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files can be added to notes')
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('That photo is too large. Choose one under 25 MB.')
  }

  const { source, width, height, dispose } = await loadImage(file)
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(width, height))
    const outWidth = Math.max(1, Math.round(width * scale))
    const outHeight = Math.max(1, Math.round(height * scale))

    const draw = (targetWidth: number, targetHeight: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = targetWidth
      canvas.height = targetHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Could not prepare this image')
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(source, 0, 0, targetWidth, targetHeight)
      return canvas
    }

    let canvas = draw(outWidth, outHeight)
    let encoded = encodeCanvas(canvas)

    // Compress further if the encoded photo is still uncomfortably large.
    if (encoded.dataUrl.length > MAX_DATA_URL_LENGTH) {
      const reduced = draw(
        Math.max(1, Math.round(outWidth * 0.8)),
        Math.max(1, Math.round(outHeight * 0.8)),
      )
      canvas = reduced
      encoded = encodeCanvas(canvas)
    }
    if (encoded.dataUrl.length > MAX_DATA_URL_LENGTH) {
      encoded = encodeCanvas(canvas, 0.68)
    }
    if (encoded.dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error('That photo is too large even after compression')
    }

    return {
      id: createId(),
      dataUrl: encoded.dataUrl,
      width: canvas.width,
      height: canvas.height,
      createdAt: Date.now(),
    }
  } finally {
    dispose()
  }
}
