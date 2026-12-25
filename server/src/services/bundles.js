import { Product } from '../models/Product.js'

// For each pack: its published notes, and what they cost bought one by one at today's selling prices. That total is the
// only "was" price a pack is ever shown against.
export async function bundleContext(bundles) {
  const ids = [...new Set(bundles.flatMap((b) => b.bundleItems.map(String)))]
  const items = ids.length ? await Product.find({ _id: { $in: ids }, status: 'published', kind: 'note' }) : []
  const byId = new Map(items.map((item) => [String(item._id), item]))
  return (bundle) => {
    const own = bundle.bundleItems.map((id) => byId.get(String(id))).filter(Boolean)
    return { items: own, separatePaise: own.reduce((sum, item) => sum + item.pricePaise, 0) }
  }
}
