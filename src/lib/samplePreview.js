import { API_BASE } from './api'
import { loadPdfjs } from './pdf'

// The first page of a note's free sample as a picture, for the hover preview. Each note is fetched and drawn once per
// visit; a failure is forgotten so the next hover tries again.
const WIDTH = 520
const cache = new Map()

async function draw(slug) {
  const pdfjs = await loadPdfjs()
  const task = pdfjs.getDocument({
    url: `${API_BASE}/products/${encodeURIComponent(slug)}/sample`,
    enableXfa: false,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    wasmUrl: '/pdfjs/wasm/',
    iccUrl: '/pdfjs/iccs/',
  })
  try {
    const page = await (await task.promise).getPage(1)
    const viewport = page.getViewport({ scale: WIDTH / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport, background: 'rgb(255,255,255)' }).promise
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    task.destroy()
  }
}

export function samplePreview(slug) {
  if (!cache.has(slug)) {
    cache.set(
      slug,
      draw(slug).catch((error) => {
        cache.delete(slug)
        throw error
      }),
    )
  }
  return cache.get(slug)
}
