// Puts the catalogue in JEE order, prices every chapter, builds bundles and sets up the welcome coupon.
// Safe to re-run whenever you upload new notes: it only fixes what is out of place.
//
//   node scripts/organize-catalog.js            dry run: prints exactly what would change, writes nothing
//   node scripts/organize-catalog.js --apply    makes the changes (a backup of old values goes to server/backups/)
//
// What it does
//   1. Matches each note to a chapter by its title and sets `chapter` and `sortOrder` to the NCERT book order
//      (Class 11 then Class 12, Physics, then Chemistry, then Mathematics).
//   2. Every note is priced the same: ₹29 selling, ₹49 original. Chapters marked `hard` below also get difficulty "Hard".
//   3. Creates or extends bundles from the notes that exist. Bundles with a fixed price (BUNDLES below) are set to it;
//      the others are a fixed % below the sum of the notes' selling prices, and are only repriced when the price they
//      have has become dearer than that (for example after notes get cheaper). Newly matching notes are added to existing bundles (and existing buyers get them).
//   4. Sets up the coupons in COUPONS (WELCOME10 is applied automatically at checkout) and switches off RETIRED_COUPONS.
//   5. Takes the old Premium subscription plans off sale (there is no subscription).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { assertEnv, env } from '../src/config/env.js'
import { Coupon } from '../src/models/Coupon.js'
import { Order } from '../src/models/Order.js'
import { Product } from '../src/models/Product.js'
import { extendBundleBuyers } from '../src/services/entitlements.js'

const APPLY = process.argv.includes('--apply')

// ---------------------------------------------------------------------------------------------
// Settings you may want to change
// ---------------------------------------------------------------------------------------------
const NOTE_PRICE = 29 // selling price of every chapter (rupees)
const NOTE_MRP = 49 // original price shown struck through

// `m` is matched against the note title (lower case, punctuation turned into spaces). `hard` marks the chapters
// students find toughest. Order in each list = book order.
const CHAPTERS = {
  physics: [
    { name: 'Units and Measurements', m: /physical world|units? and meas|^units|^measurements?/ },
    { name: 'Kinematics', m: /motion in (1|one) ?d|motion in a (straight|plane)|kinematics/, hard: true },
    { name: 'Laws of Motion', m: /laws? of motion/, hard: true },
    { name: 'Work, Energy and Power', m: /work (power|energy)/ },
    { name: 'Rotational Motion', m: /rotational|system of particles/, hard: true },
    { name: 'Gravitation', m: /gravitation/ },
    { name: 'Mechanical Properties of Solids', m: /properties of solids/ },
    { name: 'Mechanical Properties of Fluids', m: /properties of fluids|fluid/ },
    { name: 'Thermal Properties of Matter', m: /thermal properties/ },
    { name: 'Thermodynamics', m: /^thermodynamics/, hard: true },
    { name: 'Kinetic Theory of Gases', m: /kinetic theory/ },
    { name: 'Oscillations', m: /oscillation|simple harmonic/ },
    { name: 'Waves', m: /^waves?( |$)/ },
    { name: 'Electrostatics', m: /^electrostatics|electric (charges|field)/, hard: true },
    { name: 'Electric Potential and Capacitance', m: /potential|capacit/, hard: true },
    { name: 'Current Electricity', m: /current electricity/, hard: true },
    { name: 'Magnetic Effects of Current', m: /magnetic effects|moving charges|magnetism/, hard: true },
    { name: 'Electromagnetic Induction', m: /electromagnetic induction|^emi( |$)/, hard: true },
    { name: 'Alternating Current', m: /alternating/ },
    { name: 'Electromagnetic Waves', m: /electromagnetic waves/ },
    { name: 'Ray Optics', m: /ray optics/, hard: true },
    { name: 'Wave Optics', m: /wave optics/ },
    { name: 'Dual Nature of Radiation and Matter', m: /dual nature/ },
    { name: 'Atoms and Nuclei', m: /atoms? and nucle|^atoms|^nuclei/ },
    { name: 'Semiconductor Electronics', m: /semiconductor|electronic devices/ },
    { name: 'Experimental Physics', m: /experiment|practical/ },
  ],
  chemistry: [
    { name: 'Some Basic Concepts of Chemistry', m: /basic concepts|mole concept/ },
    { name: 'Atomic Structure', m: /atomic structure|structure of atom/ },
    { name: 'Periodic Table and Periodicity', m: /periodic|classification of elements/ },
    { name: 'Chemical Bonding', m: /bonding|molecular structure/, hard: true },
    { name: 'States of Matter', m: /states of matter/ },
    { name: 'Chemical Thermodynamics', m: /thermodynamics/, hard: true },
    { name: 'Chemical Equilibrium', m: /^chemical equilibrium|^equilibrium/, hard: true },
    { name: 'Ionic Equilibrium', m: /ionic equilibrium/, hard: true },
    { name: 'Redox Reactions', m: /redox reactions?/ },
    { name: 'General Organic Chemistry', m: /general organic|^goc/, hard: true },
    { name: 'Hydrocarbons', m: /hydrocarbon/ },
    { name: 'Solid State', m: /solid state/ },
    { name: 'Solutions', m: /^solutions?/ },
    { name: 'Electrochemistry', m: /electrochem/, hard: true },
    { name: 'Chemical Kinetics', m: /kinetics/ },
    { name: 'Surface Chemistry', m: /surface chem/ },
    { name: 'Isolation of Elements (Metallurgy)', m: /metallurgy|isolation of elements/ },
    { name: 'd and f Block Elements', m: /d and f|d block|f block/ },
    { name: 'Coordination Compounds', m: /coordination/, hard: true },
    { name: 'Haloalkanes and Haloarenes', m: /halo/ },
    { name: 'Alcohols, Phenols and Ethers', m: /alcohol|phenol/ },
    { name: 'Aldehydes, Ketones and Carboxylic Acids', m: /aldehyde|ketone|carboxylic/, hard: true },
    { name: 'Amines', m: /amines?/ },
    { name: 'Biomolecules', m: /biomolecule/ },
    { name: 'Salt Analysis', m: /salt analysis|qualitative analysis/ },
  ],
  mathematics: [
    { name: 'Sets, Relations and Functions', m: /^sets|relations|^functions/ },
    { name: 'Trigonometry', m: /^trigonometr|trigonometric (identities|ratios|equations)/ },
    { name: 'Inverse Trigonometric Functions', m: /inverse trig/ },
    { name: 'Complex Numbers', m: /complex/, hard: true },
    { name: 'Quadratic Equations', m: /quadratic/ },
    { name: 'Sequences and Series', m: /sequences?|series/ },
    { name: 'Permutations and Combinations', m: /permutation|combination/, hard: true },
    { name: 'Binomial Theorem', m: /binomial/ },
    { name: 'Matrices and Determinants', m: /matrices|determinant/ },
    { name: 'Limits, Continuity and Differentiability', m: /limits?|continuity|differentiab/ },
    { name: 'Application of Derivatives', m: /application of derivatives|^derivatives/, hard: true },
    { name: 'Integral Calculus', m: /^(indefinite )?integra|integral calculus/, hard: true },
    { name: 'Definite Integrals', m: /^definite integra/, hard: true },
    { name: 'Area Under Curves', m: /area under|area between/ },
    { name: 'Differential Equations', m: /differential equations?/, hard: true },
    { name: 'Straight Lines', m: /straight lines?/ },
    { name: 'Circles', m: /circles?/ },
    { name: 'Conic Sections', m: /conic|parabola|ellipse|hyperbola/, hard: true },
    { name: 'Vector Algebra', m: /vector/ },
    { name: 'Three Dimensional Geometry', m: /three dimension|3 ?d geometry/, hard: true },
    { name: 'Probability', m: /probability/, hard: true },
    { name: 'Statistics', m: /statistics/ },
  ],
}
const SUBJECT_BASE = { physics: 100, chemistry: 1000, mathematics: 2000 }
const STEP = 10

// `price` (rupees) are fixed offers: Complete Physics ₹349, Complete Chemistry ₹349, Complete Mathematics ₹249 and all
// three subjects ₹999 (no welcome coupon on that one; only a teacher code discounts it). Note that ₹999 is MORE than the
// three subject packs together (₹947). `pitch` packs also get the selling copy below, written from the notes they
// actually contain, and are shown against what their notes cost at the original price (number of notes x NOTE_MRP).
// Packs without a fixed price show the sum of their notes' selling prices as the struck-through price. Bundles without a fixed price are `discount` (a fraction) below the sum of their notes' selling prices,
// always more than the cart's own volume discount (10 / 15 / 20 %) so a bundle is worth buying.
const BUNDLES = [
  { slug: 'physics-complete', subject: 'physics', classLevel: 'both', chapters: 'ALL', pitch: true, price: 349, sortOrder: 1,
    title: 'Complete Physics: Class 11 and 12',
    summary: 'Every Physics chapter in one pack, in book order. Revise the whole subject before JEE.' },
  { slug: 'physics-toughest-chapters', subject: 'physics', classLevel: 'both', chapters: 'HARD', discount: 0.3, sortOrder: 2,
    title: 'Toughest Physics Chapters Pack',
    summary: 'The chapters students find hardest, together at a lower price.' },
  { slug: 'physics-mechanics', subject: 'physics', classLevel: '11', discount: 0.3, sortOrder: 3,
    chapters: ['Kinematics', 'Laws of Motion', 'Work, Energy and Power', 'Rotational Motion', 'Gravitation'],
    title: 'Mechanics Pack',
    summary: 'Kinematics to Gravitation: the core mechanics chapters in one pack.' },
  { slug: 'physics-electricity-magnetism', subject: 'physics', classLevel: '12', discount: 0.3, sortOrder: 4,
    chapters: ['Electrostatics', 'Electric Potential and Capacitance', 'Current Electricity', 'Magnetic Effects of Current', 'Electromagnetic Induction', 'Alternating Current'],
    title: 'Electricity and Magnetism Pack',
    summary: 'Electrostatics through Alternating Current, all in one pack.' },
  { slug: 'physics-heat-matter-waves', subject: 'physics', classLevel: '11', discount: 0.3, sortOrder: 5,
    chapters: ['Mechanical Properties of Solids', 'Mechanical Properties of Fluids', 'Thermodynamics', 'Kinetic Theory of Gases', 'Waves'],
    title: 'Heat, Matter and Waves Pack',
    summary: 'Properties of matter, thermodynamics, kinetic theory and waves together.' },
  { slug: 'physics-optics-modern', subject: 'physics', classLevel: '12', discount: 0.3, sortOrder: 6,
    chapters: ['Electromagnetic Waves', 'Ray Optics', 'Wave Optics', 'Dual Nature of Radiation and Matter', 'Atoms and Nuclei', 'Semiconductor Electronics'],
    title: 'Optics and Modern Physics Pack',
    summary: 'Optics and modern physics chapters in one pack.' },
  { slug: 'chemistry-complete', subject: 'chemistry', classLevel: 'both', chapters: 'ALL', pitch: true, price: 349, sortOrder: 7,
    title: 'Complete Chemistry: Class 11 and 12',
    summary: 'Every Chemistry chapter in one pack, in book order. Revise the whole subject before JEE.' },
  { slug: 'mathematics-complete', subject: 'mathematics', classLevel: 'both', chapters: 'ALL', pitch: true, price: 249, sortOrder: 8,
    title: 'Complete Mathematics: Class 11 and 12',
    summary: 'Every Mathematics chapter in one pack, in book order. Revise the whole subject before JEE.' },
  { slug: 'chemistry-toughest-chapters', subject: 'chemistry', classLevel: 'both', chapters: 'HARD', discount: 0.3, sortOrder: 10,
    title: 'Toughest Chemistry Chapters Pack',
    summary: 'The chapters students find hardest, together at a lower price.' },
  { slug: 'mathematics-toughest-chapters', subject: 'mathematics', classLevel: 'both', chapters: 'HARD', discount: 0.3, sortOrder: 11,
    title: 'Toughest Mathematics Chapters Pack',
    summary: 'The chapters students find hardest, together at a lower price.' },
  { slug: 'jee-toughest-chapters', subject: 'mixed', classLevel: 'both', chapters: 'HARD_ALL', minSubjects: 2, discount: 0.3, sortOrder: 12,
    title: 'Toughest JEE Chapters Pack',
    summary: 'The hardest chapters from every subject, together at a lower price.' },
  { slug: 'jee-complete-pcm', subject: 'mixed', classLevel: 'both', chapters: 'EVERYTHING', minSubjects: 3, pitch: true, price: 999, sortOrder: 9,
    title: 'Complete JEE: Physics, Chemistry and Mathematics',
    summary: 'Every chapter of all three subjects in one pack. The full syllabus, revised in time.' },
]

// Real discounts only: no end date is invented. Add validUntil in the admin if you want one.
const COUPONS = [
  // The student welcome offer: 10% off any note or pack, once per student, applied automatically at checkout when no
  // teacher code, friend discount or typed code is in play. No cap, so "10% off" is always true.
  { code: 'WELCOME10', description: '10% off: the student welcome offer, applied automatically at checkout', type: 'percent', value: 10, minOrderPaise: 0, perUserLimit: 1 },
]
// No other coupons are offered. Switched off (not deleted) so old orders keep their record.
const RETIRED_COUPONS = ['WELCOME20', 'JEE15']
// ---------------------------------------------------------------------------------------------

const SUBJECT_LABEL = { physics: 'Physics', chemistry: 'Chemistry', mathematics: 'Mathematics', mixed: 'Physics, Chemistry and Mathematics' }

// What a buyer is told about a complete pack. Counts come from the notes in it, so the page can never overstate them.
function pitchFor(spec, picked) {
  const n = picked.length
  const subject = SUBJECT_LABEL[spec.subject] ?? 'JEE'
  const whole = spec.subject === 'mixed'
  const classes = new Set(picked.map((p) => p.note.classLevel))
  const classText = classes.has('both') || (classes.has('11') && classes.has('12')) ? 'Class 11 and Class 12' : classes.has('11') ? 'Class 11' : 'Class 12'
  const chapters = `${n} chapter ${n === 1 ? 'note' : 'notes'}`
  return {
    summary: whole
      ? `The full JEE syllabus in one pack: ${chapters} across Physics, Chemistry and Mathematics for ${classText}. Revise everything without relearning it from scratch.`
      : `Every ${subject} chapter for ${classText} in one pack: ${chapters} in book order. Revise the whole subject without relearning it from scratch.`,
    description: [
      `You get ${chapters} covering ${whole ? 'Physics, Chemistry and Mathematics' : subject} for ${classText}, in the order of the books. Each note is short and to the point, so you can revise a chapter in minutes instead of reading the whole textbook again.`,
      `Why it saves you time: the concepts are already picked out and written down, so you do not have to learn the whole syllabus again before the exam. Open a chapter, revise it, move to the next.`,
      `Written and used by an IIT Delhi student in her own JEE preparation. Made for students in Class 11, Class 12 and droppers.`,
      `One payment, and every note in the pack is yours to read in the JEEdge reader on your phone or laptop. Chapters added to this pack later unlock automatically.`,
    ].join('\n\n'),
    includes: [
      `${chapters}, ${classText}`,
      'Short notes: revise a chapter in minutes',
      'Read online on phone or laptop, your page is remembered',
      'Pay once and keep it. New chapters added to the pack unlock automatically',
      'Written and used by an IIT Delhi student',
    ],
    audience: ['Class 11 and Class 12 students', 'Droppers revising the whole syllabus', 'Anyone who wants to revise without relearning everything'],
  }
}

const norm = (title) => String(title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const rupees = (paise) => `₹${paise / 100}`
const endIn9 = (value) => Math.max(9, Math.round(value / 10) * 10 - 1)

function matchChapter(subject, title) {
  const list = CHAPTERS[subject]
  if (!list) return null
  const t = norm(title)
  const index = list.findIndex((c) => c.m.test(t))
  return index === -1 ? null : { index, ...list[index] }
}

assertEnv()
await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 })
console.log(APPLY ? '*** APPLY MODE: changes will be written ***\n' : 'DRY RUN: nothing will be written (add --apply to make the changes)\n')

const backup = { at: new Date().toISOString(), notes: [], bundlesCreated: [], bundlesExtended: [], couponsCreated: [] }

// ---- 1 + 2: notes ---------------------------------------------------------------------------------
const notes = await Product.find({ kind: 'note', status: { $ne: 'archived' } }).sort({ createdAt: 1 })
const orderCounts = new Map()
for (const n of notes) orderCounts.set(String(n._id), await Order.countDocuments({ product: n._id }))

const seen = new Map() // "subject:index" -> primary note
const plan = [] // { note, chapter, sortOrder, set, primary }
const unmatched = []
for (const note of notes) {
  const hit = matchChapter(note.subject, note.title) ?? matchChapter(note.subject, note.chapter)
  if (!hit) {
    unmatched.push(note)
    plan.push({ note, set: { sortOrder: 9000 + plan.length, pricePaise: NOTE_PRICE * 100, mrpPaise: NOTE_MRP * 100 }, chapter: null, primary: false })
    continue
  }
  const key = `${note.subject}:${hit.index}`
  const first = seen.get(key)
  // If two notes cover the same chapter, the one with orders (else the older one) is the primary.
  let primary = !first
  const live = note.status === 'published'
  const firstLive = first?.note.status === 'published'
  if (first && (live !== firstLive ? live : (orderCounts.get(String(note._id)) ?? 0) > (orderCounts.get(String(first.note._id)) ?? 0))) {
    first.primary = false
    primary = true
  }
  const duplicates = plan.filter((p) => p.key === key).length
  const sortOrder = SUBJECT_BASE[note.subject] + hit.index * STEP + (primary ? 0 : duplicates)
  const set = { sortOrder, chapter: hit.name, pricePaise: NOTE_PRICE * 100, mrpPaise: NOTE_MRP * 100 }
  if (hit.hard) set.difficulty = 'Hard'
  const entry = { note, key, hit, set, primary }
  plan.push(entry)
  if (primary) seen.set(key, entry)
}

console.log('NOTES (book order)')
const rows = [...plan].sort((a, b) => a.set.sortOrder - b.set.sortOrder)
for (const { note, set, hit, primary } of rows) {
  const price = set.pricePaise ?? note.pricePaise
  const mrp = set.mrpPaise ?? note.mrpPaise
  const changed = []
  if (note.sortOrder !== set.sortOrder) changed.push(`order ${note.sortOrder}->${set.sortOrder}`)
  if (set.chapter && note.chapter !== set.chapter) changed.push('chapter')
  if (set.difficulty && note.difficulty !== set.difficulty) changed.push(`difficulty ${note.difficulty ?? '-'}->Hard`)
  if (set.pricePaise != null && (note.pricePaise !== set.pricePaise || note.mrpPaise !== set.mrpPaise)) changed.push(`price ${rupees(note.pricePaise)}/${note.mrpPaise != null ? rupees(note.mrpPaise) : '-'}->${rupees(price)}/${rupees(mrp)}`)
  console.log(
    `  ${String(set.sortOrder).padStart(4)}  ${(hit?.name ?? '(no match)').padEnd(38)} ${note.slug.padEnd(40)} ${rupees(price)}/${mrp != null ? rupees(mrp) : '-'}${primary ? '' : '  [DUPLICATE of the same chapter, kept out of bundles]'}${changed.length ? '   <- ' + changed.join(', ') : ''}`,
  )
}
if (unmatched.length) console.log(`\n  No chapter matched (sorted last, left as they are): ${unmatched.map((n) => `"${n.title}"`).join(', ')}`)

if (APPLY) {
  for (const { note, set } of plan) {
    const differs = Object.entries(set).some(([k, v]) => note[k] !== v)
    if (!differs) continue
    backup.notes.push({ id: String(note._id), slug: note.slug, before: Object.fromEntries(Object.keys(set).map((k) => [k, note[k] ?? null])) })
    await Product.updateOne({ _id: note._id }, { $set: set })
  }
}

// ---- 3: bundles -----------------------------------------------------------------------------------
console.log('\nBUNDLES')
const primaries = plan.filter((p) => p.primary && p.note.status === 'published')
const priceOf = (p) => p.set.pricePaise ?? p.note.pricePaise
for (const spec of BUNDLES) {
  let picked
  if (Array.isArray(spec.chapters)) picked = primaries.filter((p) => p.note.subject === spec.subject && spec.chapters.includes(p.hit.name))
  else if (spec.chapters === 'HARD') picked = primaries.filter((p) => p.note.subject === spec.subject && p.hit.hard)
  else if (spec.chapters === 'ALL') picked = primaries.filter((p) => p.note.subject === spec.subject)
  else if (spec.chapters === 'HARD_ALL') picked = primaries.filter((p) => p.hit.hard)
  else picked = primaries
  picked.sort((a, b) => a.set.sortOrder - b.set.sortOrder)

  const subjects = new Set(picked.map((p) => p.note.subject))
  if (picked.length < 2 || subjects.size < (spec.minSubjects ?? 1)) {
    console.log(`  - ${spec.slug.padEnd(32)} skipped (${picked.length} matching published ${picked.length === 1 ? 'note' : 'notes'}; ${spec.minSubjects ? `needs ${spec.minSubjects} subjects` : 'needs 2'})`)
    continue
  }
  const sum = picked.reduce((total, p) => total + priceOf(p), 0)
  // `sum` is in paise; the price is rounded to a rupee amount ending in 9.
  const price = spec.price != null ? spec.price * 100 : endIn9((sum * (1 - spec.discount)) / 100) * 100
  const ids = picked.map((p) => p.note._id)
  const existing = await Product.findOne({ slug: spec.slug })
  // A complete pack is shown against what its notes cost at the original price, counting every note it will hold.
  const held_ids = new Set([...(existing?.bundleItems ?? []).map(String), ...ids.map(String)])
  const mrp = spec.pitch ? held_ids.size * NOTE_MRP * 100 : undefined

  if (existing) {
    const have = new Set(existing.bundleItems.map(String))
    const added = ids.filter((id) => !have.has(String(id)))
    // Fixed offers are always set; the others only when they have become dearer than the discount rule gives.
    const repriced = spec.price != null ? existing.pricePaise !== price || (existing.mrpPaise ?? null) !== (mrp ?? null) : existing.pricePaise > price
    const copy = spec.pitch ? pitchFor(spec, picked) : null
    const contents = picked.map((p) => p.hit.name).slice(0, 60)
    const sameList = (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? [])
    // A complete pack that was held back as a draft goes on sale once its notes are worth more than its price.
    const publish = Boolean(spec.pitch) && existing.status === 'draft' && picked.length >= 2 && price <= sum
    const copyChanged = Boolean(copy) && !(existing.summary === copy.summary && existing.description === copy.description && sameList(existing.includes, copy.includes) && sameList(existing.audience, copy.audience) && sameList(existing.contents, contents))
    console.log(
      `  = ${spec.slug.padEnd(32)} exists (${existing.bundleItems.length} notes, ${rupees(existing.pricePaise)})` +
        `${repriced ? `, price -> ${rupees(price)}${mrp != null ? ` (worth ${rupees(mrp)})` : ''}` : ''}` +
        `${added.length ? `, would add ${added.length} new ${added.length === 1 ? 'note' : 'notes'}` : ''}${copyChanged ? ', selling copy refreshed' : ''}${publish ? ', PUBLISHED (its notes are now worth more than its price)' : ''}${!repriced && !added.length && !copyChanged && !publish ? ', up to date' : ''}`,
    )
    if (APPLY && (added.length || repriced || copyChanged || publish)) {
      const $set = {}
      const $unset = {}
      if (publish) Object.assign($set, { status: 'published', publishedAt: new Date() })
      if (copyChanged) Object.assign($set, { summary: copy.summary, description: copy.description, includes: copy.includes, audience: copy.audience, contents })
      if (added.length) $set.bundleItems = [...existing.bundleItems, ...added]
      if (repriced) {
        $set.pricePaise = price
        if (mrp != null) $set.mrpPaise = mrp
        else if (existing.mrpPaise != null) $unset.mrpPaise = ''
      }
      await Product.updateOne({ _id: existing._id }, { $set, ...(Object.keys($unset).length ? { $unset } : {}) })
      if (added.length) await extendBundleBuyers(existing._id, added)
      backup.bundlesExtended.push({ slug: spec.slug, published: publish || undefined, added: added.map(String), before: repriced ? { pricePaise: existing.pricePaise, mrpPaise: existing.mrpPaise ?? null } : undefined })
    }
    continue
  }
  const copy = spec.pitch ? pitchFor(spec, picked) : null
  const save = Math.round((1 - price / sum) * 100)
  // Never sell a pack for more than its notes cost separately: hold it as a draft until more notes are published.
  const held = spec.price != null && price > sum
  if (held) console.log(`  ! ${spec.slug.padEnd(32)} HELD AS DRAFT: ${rupees(price)} is above the ${rupees(sum)} its ${picked.length} notes cost separately. Publish more notes, re-run, then publish the pack.`)
  console.log(`  + ${spec.slug.padEnd(32)} ${String(picked.length).padStart(2)} notes  ${rupees(sum)} separately -> ${rupees(price)}  (save ${save}%)  "${spec.title}"`)
  if (APPLY) {
    await Product.create({
      slug: spec.slug,
      title: spec.title,
      summary: copy?.summary ?? spec.summary,
      description: copy?.description ?? `${spec.summary}\n\nOne payment, and every note in the pack is yours to read in the JEEdge reader.`,
      kind: 'bundle',
      type: 'bundle',
      subject: spec.subject,
      classLevel: spec.classLevel,
      pricePaise: price,
      ...(mrp != null ? { mrpPaise: mrp } : {}),
      premiumEligible: false,
      status: held ? 'draft' : 'published',
      ...(held ? {} : { publishedAt: new Date() }),
      sortOrder: spec.sortOrder,
      bundleItems: ids,
      contents: picked.map((p) => p.hit.name).slice(0, 60),
      includes: copy?.includes ?? ['Read online in the JEEdge reader, on phone or laptop', 'Chapters added to this pack later unlock automatically'],
      ...(copy ? { audience: copy.audience } : {}),
    })
    backup.bundlesCreated.push(spec.slug)
  }
}

// ---- Premium plans: there is no subscription, so they are taken off sale (existing holders keep access) -------
console.log('\nPREMIUM PLANS')
const plans = await Product.find({ kind: 'plan', status: 'published' })
if (!plans.length) console.log('  none on sale')
for (const plan of plans) {
  console.log(`  - ${plan.slug} (${rupees(plan.pricePaise)}) taken off sale`)
  if (APPLY) {
    await Product.updateOne({ _id: plan._id }, { $set: { status: 'draft' } })
    backup.plansUnpublished = [...(backup.plansUnpublished ?? []), plan.slug]
  }
}

// ---- 4: coupons -----------------------------------------------------------------------------------
console.log('\nCOUPONS')
for (const coupon of COUPONS) {
  const existing = await Coupon.findOne({ code: coupon.code })
  const same =
    existing && existing.active && existing.type === coupon.type && existing.value === coupon.value && !existing.maxDiscountPaise &&
    (existing.minOrderPaise ?? 0) === coupon.minOrderPaise && existing.perUserLimit === coupon.perUserLimit && !existing.products.length
  console.log(`  ${!existing ? '+' : same ? '=' : '~'} ${coupon.code.padEnd(10)} ${coupon.description}${!existing ? '' : same ? ' (already set)' : ' (will be switched on and set to this)'}`)
  if (!APPLY || same) continue
  if (!existing) {
    await Coupon.create({ ...coupon, active: true })
    backup.couponsCreated.push(coupon.code)
  } else {
    backup.couponsChanged = [...(backup.couponsChanged ?? []), { code: coupon.code, before: { active: existing.active, value: existing.value, maxDiscountPaise: existing.maxDiscountPaise ?? null, minOrderPaise: existing.minOrderPaise ?? 0, perUserLimit: existing.perUserLimit, products: existing.products.map(String) } }]
    await Coupon.updateOne({ _id: existing._id }, { $set: { ...coupon, active: true, products: [] }, $unset: { maxDiscountPaise: '' } })
  }
}

for (const code of RETIRED_COUPONS) {
  const old = await Coupon.findOne({ code })
  if (!old) continue
  console.log(`  ${old.active ? '-' : '='} ${code.padEnd(10)} ${old.active ? 'switched off (no longer offered)' : 'already off'}`)
  if (APPLY && old.active) {
    await Coupon.updateOne({ _id: old._id }, { $set: { active: false } })
    backup.couponsRetired = [...(backup.couponsRetired ?? []), code]
  }
}

if (APPLY) {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'backups')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `catalog-${backup.at.replace(/[:.]/g, '-')}.json`)
  fs.writeFileSync(file, JSON.stringify(backup, null, 2))
  console.log(`\nDone. Old values saved to ${file}`)
} else {
  console.log('\nNothing was written. Run again with --apply to make these changes.')
}
await mongoose.disconnect()
