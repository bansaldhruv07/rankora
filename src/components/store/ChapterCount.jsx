import { Layers } from 'lucide-react'
import { cn } from '../../utils/cn'

// How many chapters a pack gives, made to stand out. `solid` is for dark backgrounds.
export default function ChapterCount({ count, solid = false, size = 'sm', className }) {
  if (!count) return null
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1.5 rounded-full font-bold',
        solid ? 'bg-ember-500 text-white' : 'bg-ember-50 text-ember-700 ring-1 ring-ember-500/30',
        size === 'lg' ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-1 text-xs',
        className,
      )}
    >
      <Layers size={size === 'lg' ? 15 : 12} aria-hidden="true" className="shrink-0" />
      {count} {count === 1 ? 'chapter' : 'chapters'}
    </span>
  )
}
