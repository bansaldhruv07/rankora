import { usePacks } from '../../hooks/usePacks'
import { formatPrice } from '../../utils/format'
import { cn } from '../../utils/cn'

// What the all-three pack saves against the three subject packs, from live prices. Says nothing if it saves nothing.
export default function ThreePackSaving({ className }) {
  const { all, subjects } = usePacks()
  if (!all || subjects.length < 3) return null
  const difference = subjects.reduce((sum, pack) => sum + pack.price, 0) - all.price
  if (difference <= 0) return null
  return <p className={cn('text-sm font-semibold text-sage-700', className)}>{formatPrice(difference)} less than buying the three subject packs</p>
}
