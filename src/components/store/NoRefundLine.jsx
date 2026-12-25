import { Link } from 'react-router-dom'
import { ROUTES } from '../../utils/routes'
import { cn } from '../../utils/cn'

// Shown wherever a student is about to pay. `sample={false}` is for the rare note with no free sample to read.
export default function NoRefundLine({ sample = true, className }) {
  return (
    <span className={cn('block text-xs leading-relaxed text-ink-600', className)}>
      All sales are final.{' '}
      <Link to={`${ROUTES.policies}#refunds`} className="font-semibold text-ink-900 underline underline-offset-4 hover:text-ember-600">
        No refunds
      </Link>
      .{sample && ' Read a free sample before you buy.'}
    </span>
  )
}
