import { useEffect, useRef, useState } from 'react'
import { samplePreview } from '../../lib/samplePreview'

// A short pause before loading, so moving the pointer across a grid does not fetch every sample on the way.
const HOVER_DELAY_MS = 220

// Hover state for a note's sample preview. Spread `handlers` on whatever should react to the pointer and hand the
// whole result to <SampleCover>. Packs, notes without a sample and notes already owned have no preview.
export function useSamplePreview(product, owned = false) {
  const available = product.kind === 'note' && product.previewPageCount > 0 && !owned
  const [active, setActive] = useState(false)
  const [image, setImage] = useState(null)
  const timer = useRef(0)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const show = () => {
    setActive(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      samplePreview(product.slug)
        .then(setImage)
        .catch(() => {})
    }, HOVER_DELAY_MS)
  }
  const hide = () => {
    setActive(false)
    window.clearTimeout(timer.current)
  }

  // Touch has no hover: there the "Read sample" link under the card does the job.
  const handlers = available
    ? {
        onPointerEnter: (event) => event.pointerType === 'mouse' && show(),
        onPointerLeave: hide,
        onFocus: show,
        onBlur: (event) => !event.currentTarget.contains(event.relatedTarget) && hide(),
      }
    : {}

  return { available, active: available && active, image, handlers }
}
