import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { PDFDocument } from 'pdf-lib'
import { adminAgent, buy, client, makeProduct, openReader, registerUser, resetDb, startDb, stopDb, stream } from './helpers.js'

describe('free chapter', () => {
  before(startDb)
  after(stopDb)
  beforeEach(resetDb)

  const setup = async () => {
    const free = await makeProduct({ slug: 'free-chapter', price: 29, pages: 4, previewPages: [1, 2, 3, 4], freeChapter: true })
    const other = await makeProduct({ slug: 'other-note', price: 29, pages: 6, previewPages: [1] })
    await makeProduct({ slug: 'the-pack', price: 49, kind: 'bundle', bundleItems: [free._id, other._id] })
  }

  it('lets anyone read every page, and only the free pages of the other notes', async () => {
    await setup()
    const anon = client()
    const res = await openReader(anon, 'free-chapter', 'preview')
    assert.equal(res.status, 201)
    assert.equal(res.body.data.watermark.label, 'FREE CHAPTER')
    const file = await stream(anon, res.body.data.token)
    assert.equal((await PDFDocument.load(file.body)).getPageCount(), 4)

    const limited = await openReader(anon, 'other-note', 'preview')
    assert.equal((await PDFDocument.load((await stream(anon, limited.body.data.token)).body)).getPageCount(), 1)
    assert.equal((await openReader(anon, 'free-chapter')).status, 401, 'the bought copy still needs an account')
  })

  it('cannot be bought on its own, but stays in the pack', async () => {
    await setup()
    const { agent } = await registerUser()
    assert.equal((await agent.post('/api/orders').send({ product: 'free-chapter' })).status, 400)
    assert.equal((await agent.post('/api/orders').send({ items: ['free-chapter'] })).status, 404)
    assert.equal((await agent.post('/api/products/free-chapter/quote').send({})).status, 400)
    const cart = await agent.post('/api/cart/quote').send({ items: ['free-chapter', 'other-note'] })
    assert.deepEqual(cart.body.data.unavailable, ['free-chapter'])
    await buy(agent, 'the-pack')
    assert.equal((await openReader(agent, 'free-chapter')).status, 201)
  })

  it('is left alone by the bulk sample tool', async () => {
    await setup()
    const admin = await adminAgent()
    await admin.post('/api/admin/products/sample-pages').send({ count: 1 })
    const res = await openReader(client(), 'free-chapter', 'preview')
    assert.equal(res.body.data.document.pages, 4)
  })
})
