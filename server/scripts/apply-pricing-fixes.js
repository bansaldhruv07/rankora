// Catalogue corrections: all-three pack price, struck prices, the free chapter, missing samples, two labels and one
// duplicate note (see services/pricingFixes.js). Safe to run twice.
//   node scripts/apply-pricing-fixes.js            dry run: prints before and after values, writes nothing
//   node scripts/apply-pricing-fixes.js --apply    saves the old values to backups/, then writes
import { mkdir, writeFile } from 'node:fs/promises'
import mongoose from 'mongoose'
import { assertEnv, env } from '../src/config/env.js'
import { planPricingFixes, writePricingFixes } from '../src/services/pricingFixes.js'

const apply = process.argv.includes('--apply')
assertEnv()
await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 })
console.log(`Database: ${mongoose.connection.name}${apply ? '' : '  (dry run, nothing is written)'}\n`)

const { changes, warnings } = await planPricingFixes()
const show = (value) => (value === undefined ? '(not set)' : JSON.stringify(value))
for (const c of changes) console.log(`${c.slug.padEnd(42)} ${c.field.padEnd(13)} ${show(c.before)} -> ${show(c.after)}`)
for (const warning of warnings) console.log(`! ${warning}`)

if (apply && changes.length) {
  const dir = new URL('../backups/', import.meta.url)
  await mkdir(dir, { recursive: true })
  const file = new URL(`pricing-fixes-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, dir)
  await writeFile(file, JSON.stringify(changes, null, 2))
  console.log(`\nOld values saved to backups/${file.pathname.split('/').pop()}`)
  await writePricingFixes(changes)
}
console.log(`\n${apply ? 'Changed' : 'Would change'} ${changes.length} value(s).${apply || !changes.length ? '' : ' Run with --apply to write them.'}`)
await mongoose.disconnect()
