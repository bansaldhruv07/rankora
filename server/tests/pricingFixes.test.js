import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { makeProduct, resetDb, startDb, stopDb } from './helpers.js'

const { Product } = await import('../src/models/Product.js')
const { planPricingFixes, writePricingFixes } = await import('../src/services/pricingFixes.js')

describe('catalogue corrections', () => {
  before(startDb)
  after(stopDb)
  beforeEach(resetDb)

  it('applies each correction once and finds nothing to do the second time', async () => {
    const law = await makeProduct({ slug: 'laws-of-motion', price: 29, pages: 4, previewPages: [1, 2, 3, 4], freeChapter: true, mrpPaise: 4900 })
    await makeProduct({ slug: 'electrostatics-copyrightdhruv-bhoomi-3', price: 29, pages: 6, title: 'Electrostatics copyright@dhruv bhoomi' })
    await makeProduct({ slug: 'electromagnetic-waves-3', price: 29, pages: 1, classLevel: '11' })
    const kept = await makeProduct({ slug: 'ray-optics-2', price: 29, previewPages: [1] })
    await makeProduct({ slug: 'ray-optics-3', price: 29, previewPages: [1] })
    await makeProduct({ slug: 'jee-complete-pcm', price: 999, kind: 'bundle', bundleItems: [law._id, kept._id] })

    const first = await planPricingFixes()
    await writePricingFixes(first.changes)

    const get = (slug) => Product.findOne({ slug })
    assert.equal((await get('jee-complete-pcm')).pricePaise, 79900)
    const laws = await get('laws-of-motion')
    assert.deepEqual([...laws.previewPages], [1])
    assert.equal(laws.freeChapter, false)
    assert.equal(laws.mrpPaise, undefined)
    assert.equal(laws.pricePaise, 2900)
    const electro = await get('electrostatics-copyrightdhruv-bhoomi-3')
    assert.equal(electro.title, 'Electrostatics')
    assert.ok(electro.previewPages.length >= 1 && electro.previewPages.length < 6)
    assert.equal((await get('electromagnetic-waves-3')).classLevel, '12')
    assert.equal((await get('electromagnetic-waves-3')).previewPages.length, 0)
    assert.equal((await get('ray-optics-3')).status, 'draft')
    assert.equal((await get('ray-optics-2')).status, 'published')
    assert.deepEqual((await planPricingFixes()).changes, [])
  })
})
