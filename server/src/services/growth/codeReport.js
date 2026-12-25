import { Order } from '../../models/Order.js'
import { Teacher } from '../../models/Teacher.js'
import { orderReference } from '../../utils/crypto.js'

// Paid orders and the money received, grouped by the code behind each order's discount. Read-only.
// Refunded orders are left out. Orders placed before discountCode was saved fall back to the older fields.
export async function codeReport({ since, providers = ['razorpay'] } = {}) {
  const filter = { status: 'paid', provider: { $in: providers }, ...(since ? { paidAt: { $gte: since } } : {}) }
  const orders = await Order.find(filter).sort({ paidAt: 1 }).lean()
  const people = await Teacher.find({}, 'code name type').lean()
  const byCode = new Map(people.map((p) => [p.code, p]))

  const rows = new Map()
  for (const order of orders) {
    const code = order.discountCode ?? order.teacherCode ?? order.couponCode ?? null
    let row = rows.get(code)
    if (!row) {
      const person = byCode.get(code)
      row = { code, owner: person ? `${person.name} (${person.type ?? 'teacher'})` : null, orders: 0, revenuePaise: 0, sales: [] }
      rows.set(code, row)
    }
    row.orders += 1
    row.revenuePaise += order.amountPaise
    row.sales.push({ reference: orderReference(order._id), paidAt: order.paidAt, product: order.productTitle, amountPaise: order.amountPaise })
  }
  return [...rows.values()].sort((a, b) => b.revenuePaise - a.revenuePaise)
}
