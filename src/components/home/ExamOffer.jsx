import { Link } from 'react-router-dom'
import { ArrowRight, Flame } from 'lucide-react'
import AddToCartButton from '../cart/AddToCartButton'
import Button from '../ui/Button'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { useDaysToExam } from '../../hooks/useDaysToExam'
import { SITE } from '../../data/site'
import { ROUTES, notePath } from '../../utils/routes'
import { formatPrice, pluralize } from '../../utils/format'
import { cn } from '../../utils/cn'

const PACKS = [
  { slug: 'physics-complete', name: 'Physics' },
  { slug: 'chemistry-complete', name: 'Chemistry' },
  { slug: 'mathematics-complete', name: 'Maths' },
  { slug: 'jee-complete-pcm', name: 'All 3 subjects', highlight: true },
]

function PackCard({ pack, bundle }) {
  const { access } = useAuth()
  const owned = access.productSlugs.includes(bundle.slug)
  return (
    <li className={cn('relative flex flex-col rounded-2xl border p-4 text-ink-900 sm:p-5', pack.highlight ? 'border-ember-400 bg-ember-50 ring-2 ring-ember-400' : 'border-line bg-surface')}>
      {bundle.savings && (
        <span className="absolute -top-3 right-3 rounded-full bg-sage-600 px-2.5 py-1 font-mono text-[0.7rem] font-bold uppercase tracking-wide text-white">
          {bundle.savings.percent}% off
        </span>
      )}
      <Link to={notePath(bundle.slug)} className="font-display text-lg font-semibold leading-tight underline-offset-4 hover:underline">
        {pack.name}
      </Link>
      <p className="mt-0.5 text-xs text-ink-500">{pluralize(bundle.items?.length ?? 0, 'chapter note')}</p>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="tabular font-display text-3xl font-semibold leading-none sm:text-4xl">{formatPrice(bundle.price)}</span>
        {bundle.savings && <s className="tabular text-sm text-ink-400">{formatPrice(bundle.savings.referencePrice)}</s>}
      </p>
      <div className="mt-4">
        {owned ? (
          <Button to={ROUTES.library} size="sm" variant="soft" className="w-full">
            In your library
          </Button>
        ) : (
          <AddToCartButton slug={bundle.slug} size="sm" variant="accent" className="w-full px-2" />
        )}
      </div>
    </li>
  )
}

// The exam push on the home page. It runs on the real exam date in SITE.exam and disappears once that date has passed;
// every price and saving is read from the catalogue, so it can never promise something checkout will not honour.
export default function ExamOffer() {
  const days = useDaysToExam()
  const { data: bundles } = useApi(days ? '/products?kind=bundle&limit=20' : null)
  const { data: cheapest } = useApi(days ? '/products?limit=1&sort=price-asc' : null)
  const bySlug = new Map((bundles ?? []).map((bundle) => [bundle.slug, bundle]))
  const packs = PACKS.filter((pack) => bySlug.has(pack.slug))
  const note = cheapest?.[0]
  if (!days || packs.length === 0) return null

  return (
    <section aria-label="JEE Main 2027 offer" className="bg-night text-white">
      <div className="page-container py-10 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-ember-500 px-3 py-1 font-mono text-[0.7rem] font-bold uppercase tracking-wide">
              <Flame size={13} aria-hidden="true" />
              Exam offer
            </p>
            <h2 className="mt-4 text-3xl font-semibold leading-tight text-white sm:text-4xl">
              Hurry up! <span className="text-ember-400">{SITE.exam.name} 2027</span> is almost here.
            </h2>
            <p className="mt-2 text-white/75">Session 1 starts on 20 January. Revise every chapter from short notes while there is still time.</p>
          </div>
          <p className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-5 py-3">
            <span className="tabular font-display text-5xl font-semibold leading-none text-ember-400">{days}</span>
            <span className="text-sm font-semibold leading-tight">
              {days === 1 ? 'day' : 'days'}
              <br />
              left
            </span>
          </p>
        </div>

        <ul className="mt-9 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {packs.map((pack) => (
            <PackCard key={pack.slug} pack={pack} bundle={bySlug.get(pack.slug)} />
          ))}
        </ul>

        {note && (
          <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/80">
            <span>
              Need just one chapter? <strong className="text-white">{formatPrice(note.price)}</strong>{' '}
              {note.savings && <s className="text-white/50">{formatPrice(note.savings.referencePrice)}</s>}
            </span>
            <Link to={ROUTES.notes} className="inline-flex items-center gap-1 font-semibold text-ember-400 underline-offset-4 hover:underline">
              Pick a chapter
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </p>
        )}
      </div>
    </section>
  )
}
