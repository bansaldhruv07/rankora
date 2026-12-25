import { Link } from 'react-router-dom'
import { BookOpen, Eye } from 'lucide-react'
import { pluralize } from '../../utils/format'
import { readPath } from '../../utils/routes'
import { cn } from '../../utils/cn'
import ProductCover from './ProductCover'

// The note's cover which, on hover, turns into the first page of its free sample with a "Read sample" button.
// `preview` comes from useSamplePreview. The wrapper deliberately has no z-index or transform of its own, so the
// button can sit above a card's full-size link while the rest of the cover still opens the note.
export default function SampleCover({ product, preview, compact = false, className }) {
  const { available, active, image } = preview
  return (
    <div className="relative">
      <div className={className}>
        <div className="relative">
          <ProductCover product={product} compact={compact} />
          {available && (
            <div
              aria-hidden="true"
              className={cn('pointer-events-none absolute inset-0 overflow-hidden rounded-[0.35rem] bg-white transition-opacity duration-300', active ? 'opacity-100' : 'opacity-0')}
            >
              {image ? (
                <img src={image} alt="" draggable="false" className="size-full object-cover object-top" />
              ) : (
                <span className="absolute inset-0 grid place-items-center">
                  <span className="size-8 animate-spin rounded-full border-2 border-black/10 border-t-ember-500" />
                </span>
              )}
              <span className="absolute right-2 top-2 rounded-full bg-black/75 px-2.5 py-1 font-mono text-[0.62rem] font-bold uppercase tracking-wide text-white">{product.freeChapter ? 'Free chapter' : 'Free sample'}</span>
              <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
            </div>
          )}
        </div>
      </div>
      {available && (
        <Link
          to={readPath(product.slug, { preview: true })}
          tabIndex={active ? 0 : -1}
          className={cn(
            'absolute inset-x-3 bottom-4 z-10 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-ember-500 text-sm font-semibold text-white shadow-lift transition duration-300 hover:brightness-110',
            active ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
          )}
        >
          <BookOpen size={15} aria-hidden="true" />
          {product.freeChapter ? 'Read free chapter' : 'Read sample'}
        </Link>
      )}
    </div>
  )
}

// The always-visible way into the sample, under a card (and the only one on touch screens).
export function SampleLink({ product }) {
  return (
    <Link
      to={readPath(product.slug, { preview: true })}
      className="relative z-10 mt-2 flex w-fit items-center gap-1.5 text-xs font-semibold text-ember-600 underline-offset-4 hover:underline"
    >
      <Eye size={13} aria-hidden="true" />
      {product.freeChapter ? 'Read free chapter' : 'Read sample'} · {pluralize(product.previewPageCount, 'page')}{product.freeChapter ? '' : ' free'}
    </Link>
  )
}
