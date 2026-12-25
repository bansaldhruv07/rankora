// Read-only: paid orders and revenue for each discount code (teacher, partner, coupon or referral). Changes nothing.
//   node scripts/code-report.js                    totals per code
//   node scripts/code-report.js --orders           also list every order
//   node scripts/code-report.js --since=2027-01-01 only orders paid from that date
import mongoose from 'mongoose'
import { assertEnv, env } from '../src/config/env.js'
import { codeReport } from '../src/services/growth/codeReport.js'

const sinceArg = process.argv.find((a) => a.startsWith('--since='))?.slice('--since='.length)
const since = sinceArg ? new Date(`${sinceArg}T00:00:00+05:30`) : undefined
if (since && Number.isNaN(since.getTime())) {
  console.error('Use --since=YYYY-MM-DD')
  process.exit(1)
}

assertEnv()
await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 })
const rows = await codeReport({ since })
const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`

console.log('code'.padEnd(18), 'orders'.padStart(6), 'revenue'.padStart(12), '  owner')
for (const row of rows) {
  console.log((row.code ?? '(no code)').padEnd(18), String(row.orders).padStart(6), rupees(row.revenuePaise).padStart(12), ` ${row.owner ?? ''}`)
  if (process.argv.includes('--orders')) {
    for (const sale of row.sales) console.log(`    ${sale.paidAt?.toISOString().slice(0, 10)}  ${sale.reference}  ${rupees(sale.amountPaise).padStart(8)}  ${sale.product}`)
  }
}
console.log('total'.padEnd(18), String(rows.reduce((n, r) => n + r.orders, 0)).padStart(6), rupees(rows.reduce((n, r) => n + r.revenuePaise, 0)).padStart(12))
await mongoose.disconnect()
