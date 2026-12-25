// Prints a reader's identity into the pixels of the page images themselves.
//
// The notes are scans: each page is a picture. A text watermark drawn on top is a separate layer, so anyone could pull the
// untouched picture out of their copy and share it with nothing on it. Here every page picture is decoded, the mark is
// painted into it, and it is stored again, so whatever is taken out of the file still carries the mark.
//
// The lettering is a small built-in pixel font, so it does not depend on any font being installed on the server.
import zlib from 'node:zlib'
import { PDFArray, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib'
import sharp from 'sharp'
import { logger } from '../utils/logger.js'

// Small free hosts have little memory: one image at a time, nothing cached.
sharp.cache(false)
sharp.concurrency(1)

const MAX_SIDE = 2000 // plenty for reading, and keeps the first open quick
const MIN_PIXELS = 40000 // icons and rules are not worth marking
const OPACITY = 0.24
const INK = [52, 56, 92]
const ANGLE = (32 * Math.PI) / 180

// 5x7 glyphs, one number per row, five bits wide.
const FONT = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
  3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12], '@': [14, 17, 23, 21, 23, 16, 14],
  '-': [0, 0, 0, 31, 0, 0, 0], _: [0, 0, 0, 0, 0, 0, 31], '|': [4, 4, 4, 4, 4, 4, 4],
  '*': [0, 4, 21, 14, 21, 4, 0], '+': [0, 4, 4, 31, 4, 4, 0], "'": [4, 4, 8, 0, 0, 0, 0],
  '?': [14, 17, 1, 2, 4, 0, 4],
}

// The text lines as a bitmap: 1 where a letter is, 0 elsewhere.
function textBlock(lines, scale) {
  const advance = 6 * scale
  const lineHeight = 10 * scale
  const width = Math.max(...lines.map((line) => line.length)) * advance
  const height = lines.length * lineHeight
  const bits = new Uint8Array(width * height)
  lines.forEach((line, row) => {
    for (let i = 0; i < line.length; i += 1) {
      const glyph = FONT[line[i]] ?? FONT['?']
      for (let gy = 0; gy < 7; gy += 1) {
        for (let gx = 0; gx < 5; gx += 1) {
          if (!(glyph[gy] & (16 >> gx))) continue
          for (let y = 0; y < scale; y += 1) {
            const start = (row * lineHeight + gy * scale + y) * width + i * advance + gx * scale
            bits.fill(1, start, start + scale)
          }
        }
      }
    }
  })
  return { bits, width, height }
}

// A see-through layer the size of the page picture, with the text repeated diagonally all over it (alternate rows
// shifted, so there is no clean strip to crop).
export function markLayer(width, height, lines) {
  const scale = Math.max(2, Math.round(Math.min(width, height) / 420))
  const block = textBlock(lines.map((line) => String(line).toUpperCase()), scale)
  const stepX = block.width + 14 * scale
  const stepY = Math.max(block.height + 16 * scale, Math.round(height / 7))
  const cos = Math.cos(ANGLE)
  const sin = Math.sin(ANGLE)
  const alpha = Math.round(OPACITY * 255)
  const layer = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = x * cos - y * sin
      const v = x * sin + y * cos
      const row = Math.floor(v / stepY)
      const cv = Math.floor(v - row * stepY)
      if (cv >= block.height) continue
      const shifted = u - (row & 1 ? stepX / 2 : 0)
      const cu = Math.floor(shifted - Math.floor(shifted / stepX) * stepX)
      if (cu >= block.width || !block.bits[cv * block.width + cu]) continue
      const at = (y * width + x) * 4
      layer[at] = INK[0]
      layer[at + 1] = INK[1]
      layer[at + 2] = INK[2]
      layer[at + 3] = alpha
    }
  }
  return layer
}

const nameOf = (value) => (value instanceof PDFArray && value.size() === 1 ? value.get(0) : value)?.toString()
const numberOf = (dict, key) => dict.lookup(PDFName.of(key))?.asNumber?.() ?? 0

// Undoes the row filters PNG-style data is stored with.
function unfilter(data, width, height, channels) {
  const stride = width * channels
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y += 1) {
    const type = data[y * (stride + 1)]
    for (let x = 0; x < stride; x += 1) {
      const raw = data[y * (stride + 1) + 1 + x]
      const a = x >= channels ? out[y * stride + x - channels] : 0
      const b = y ? out[(y - 1) * stride + x] : 0
      const c = y && x >= channels ? out[(y - 1) * stride + x - channels] : 0
      let add = 0
      if (type === 1) add = a
      else if (type === 2) add = b
      else if (type === 3) add = (a + b) >> 1
      else if (type === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = (raw + add) & 255
    }
  }
  return out
}

// Opens a page picture as something sharp can read: JPEG as it is, or plain zipped pixels. Other encodings: null.
function openImage(stream, width, height) {
  const { dict } = stream
  const filter = nameOf(dict.lookup(PDFName.of('Filter')))
  const space = dict.lookup(PDFName.of('ColorSpace'))
  const spaceName = space instanceof PDFArray ? space.get(0).toString() : space?.toString()
  if (spaceName === '/DeviceCMYK' || spaceName === '/Indexed' || dict.get(PDFName.of('Decode'))) return null
  if (filter === '/DCTDecode') return sharp(Buffer.from(stream.contents))
  if (filter !== '/FlateDecode' || numberOf(dict, 'BitsPerComponent') !== 8) return null

  let data = zlib.inflateSync(Buffer.from(stream.contents))
  const parms = nameOfParms(dict)
  const predictor = parms ? numberOf(parms, 'Predictor') : 1
  for (const channels of [3, 1]) {
    if (predictor >= 10 && data.length === (width * channels + 1) * height) data = unfilter(data, width, height, channels)
    else if (predictor > 1) continue
    if (data.length === width * height * channels) return sharp(data, { raw: { width, height, channels } })
  }
  return null
}

function nameOfParms(dict) {
  const parms = dict.lookup(PDFName.of('DecodeParms'))
  return parms instanceof PDFArray ? parms.lookup(0) : parms
}

// Paints `lines` into every page picture of the document, in place. Returns how many were marked and how many are in a
// format that could not be (those are logged: they would still come out of the file clean).
export async function burnIntoImages(pdf, lines) {
  const { context } = pdf
  const images = context
    .enumerateIndirectObjects()
    .filter(([, object]) => object instanceof PDFRawStream && object.dict.get(PDFName.of('Subtype'))?.toString() === '/Image')
  // Transparency masks are images too, but they are not pictures anyone reads.
  const masks = new Set(images.flatMap(([, image]) => ['SMask', 'Mask'].map((key) => image.dict.get(PDFName.of(key))?.toString())))

  let marked = 0
  let skipped = 0
  let layer = null
  for (const [ref, stream] of images) {
    const width = numberOf(stream.dict, 'Width')
    const height = numberOf(stream.dict, 'Height')
    if (masks.has(ref.toString()) || width * height < MIN_PIXELS) continue
    try {
      const image = openImage(stream, width, height)
      if (!image) {
        skipped += 1
        continue
      }
      const shrink = Math.min(1, MAX_SIDE / Math.max(width, height))
      const w = Math.round(width * shrink)
      const h = Math.round(height * shrink)
      if (layer?.width !== w || layer?.height !== h) layer = { width: w, height: h, data: markLayer(w, h, lines) }
      const jpeg = await image
        .resize(w, h, { fit: 'fill' })
        .composite([{ input: layer.data, raw: { width: w, height: h, channels: 4 } }])
        .toColourspace('srgb')
        .jpeg({ quality: 80 })
        .toBuffer()

      const dict = context.obj({ Type: 'XObject', Subtype: 'Image', ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' })
      dict.set(PDFName.of('Width'), PDFNumber.of(w))
      dict.set(PDFName.of('Height'), PDFNumber.of(h))
      dict.set(PDFName.of('Length'), PDFNumber.of(jpeg.length))
      const smask = stream.dict.get(PDFName.of('SMask'))
      if (smask) dict.set(PDFName.of('SMask'), smask)
      context.assign(ref, PDFRawStream.of(dict, new Uint8Array(jpeg)))
      marked += 1
    } catch (err) {
      skipped += 1
      logger.warn('could not mark a page image', { error: err.message })
    }
  }
  if (skipped) logger.warn('page images left without a burned-in mark', { skipped, marked })
  return { marked, skipped }
}
