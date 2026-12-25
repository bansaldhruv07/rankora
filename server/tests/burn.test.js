import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PDFDocument, PDFName } from 'pdf-lib'
import sharp from 'sharp'
import { watermarkPdf } from '../src/services/watermark.js'

const identity = { name: 'Aarav Sharma', masked: 'aa***@example.com', studentId: '99439011', orderRef: 'RK-1A2B3C4D' }
const blank = () => sharp({ create: { width: 900, height: 1200, channels: 3, background: 'white' } })

// Every page picture in a PDF, exactly as someone pulling it out of the file would get it.
async function pictures(buffer) {
  const pdf = await PDFDocument.load(buffer)
  return pdf.context
    .enumerateIndirectObjects()
    .filter(([, object]) => object.dict?.get(PDFName.of('Subtype'))?.toString() === '/Image')
    .map(([, object]) => ({ bytes: Buffer.from(object.contents), filter: object.dict.get(PDFName.of('Filter')).toString() }))
}

const darkPixels = async (jpeg) => (await sharp(jpeg).greyscale().raw().toBuffer()).filter((v) => v < 235).length

async function scanned(kind) {
  const pdf = await PDFDocument.create()
  const image = kind === 'jpg' ? await pdf.embedJpg(await blank().jpeg().toBuffer()) : await pdf.embedPng(await blank().png().toBuffer())
  pdf.addPage([450, 600]).drawImage(image, { x: 0, y: 0, width: 450, height: 600 })
  return Buffer.from(await pdf.save())
}

describe('burned-in watermark', () => {
  for (const kind of ['jpg', 'png']) {
    it(`paints the identity into a ${kind} page picture and leaves no clean copy in the file`, async () => {
      const original = await scanned(kind)
      const [clean] = await pictures(original)
      const found = await pictures(await watermarkPdf(original, identity))
      assert.equal(found.length, 1, 'one picture per page: the untouched one is gone')
      assert.ok(!found[0].bytes.equals(clean.bytes))
      // The page was blank white, so anything dark in the extracted picture is the mark.
      assert.ok((await darkPixels(found[0].bytes)) > 5000, 'the extracted picture carries the mark')
    })
  }
})
