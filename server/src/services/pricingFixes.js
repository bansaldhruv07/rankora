import { Entitlement } from '../models/Entitlement.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { standardSamplePages } from './samplePages.js'

// The one-off catalogue corrections run by scripts/apply-pricing-fixes.js. Each step only writes what differs from the
// target, so running it again changes nothing. Past orders are never touched.
const ALL_PACK = 'jee-complete-pcm'
const ALL_PACK_PAISE = 79900
const FREE_CHAPTER = 'laws-of-motion'
const ELECTROSTATICS = 'electrostatics-copyrightdhruv-bhoomi-3'
const EM_WAVES = 'electromagnetic-waves-3'
const DUPLICATE = 'ray-optics-3'
const KEPT = 'ray-optics-2'
const STRAY = /\s*copyright\s*@\s*dhruv\s*bhoomi/gi

const range = (n) => Array.from({ length: n }, (_, i) => i + 1)
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// What would change, as { slug, field, before, after }, plus warnings for anything that was skipped.
export async function planPricingFixes() {
  const products = await Product.find({ kind: { $in: ['note', 'bundle'] } }).sort({ kind: 1, slug: 1 }).select('+file').lean()
  const bySlug = new Map(products.map((p) => [p.slug, p]))
  const changes = []
  const warnings = []
  const set = (product, field, after) => {
    const before = product[field]
    if (!same(before, after)) changes.push({ id: product._id, slug: product.slug, field, before, after })
  }
  const required = (slug) => {
    const product = bySlug.get(slug)
    if (!product) warnings.push(`${slug}: not found, skipped`)
    return product
  }

  const allPack = required(ALL_PACK)
  if (allPack) set(allPack, 'pricePaise', ALL_PACK_PAISE)

  // The struck "was" price is no longer used: packs are compared with the notes they hold, single notes with nothing.
  for (const p of products) if (p.mrpPaise != null) set(p, 'mrpPaise', undefined)

  const free = required(FREE_CHAPTER)
  if (free) {
    if (!free.file?.pages) warnings.push(`${FREE_CHAPTER}: has no PDF, not made free`)
    else {
      set(free, 'previewPages', range(free.file.pages))
      set(free, 'freeChapter', true)
    }
  }

  // Notes with no sample get the standard one. A single-page note cannot have one without giving all of it away.
  for (const p of products) {
    if (p.kind !== 'note' || p.status !== 'published' || p.slug === FREE_CHAPTER || p.previewPages?.length || !p.file?.key) continue
    const next = standardSamplePages(p.file.pages ?? 0)
    if (next.length) set(p, 'previewPages', next)
    else warnings.push(`${p.slug}: ${p.file.pages ?? 0} page(s), stays without a free sample`)
  }

  const electro = required(ELECTROSTATICS)
  if (electro) {
    // The address keeps its old form, so links that were already shared still work.
    for (const field of ['title', 'chapter', 'topic', 'summary', 'description']) {
      if (electro[field] && STRAY.test(electro[field])) set(electro, field, electro[field].replace(STRAY, '').trim())
      STRAY.lastIndex = 0
    }
  }

  const waves = required(EM_WAVES)
  if (waves) set(waves, 'classLevel', '12')

  const duplicate = required(DUPLICATE)
  if (duplicate && duplicate.status === 'published') {
    const kept = bySlug.get(KEPT)
    const id = duplicate._id
    const [orders, grants, packs] = await Promise.all([
      Order.countDocuments({ status: 'paid', $or: [{ product: id }, { 'items.product': id }] }),
      Entitlement.countDocuments({ $or: [{ product: id }, { products: id }] }),
      Product.countDocuments({ kind: 'bundle', bundleItems: id }),
    ])
    if (kept?.status !== 'published') warnings.push(`${DUPLICATE}: ${KEPT} is not published, left as it is`)
    else if (orders || grants || packs) warnings.push(`${DUPLICATE}: left published, it has ${orders} paid order(s), ${grants} access grant(s) and is in ${packs} pack(s)`)
    else set(duplicate, 'status', 'draft')
  }

  return { changes, warnings }
}

export async function writePricingFixes(changes) {
  for (const { id, field, after } of changes) {
    await Product.updateOne({ _id: id }, after === undefined ? { $unset: { [field]: 1 } } : { $set: { [field]: after } })
  }
}
