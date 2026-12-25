import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

export default function ScrollToTop() {
  const { pathname, hash } = useLocation()

  // A link to a section (/policies#refunds) goes to the section; any other page change starts at the top.
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      return undefined
    }
    // The page is loaded on demand, so the section may appear a moment after the address changes.
    let tries = 0
    let timer
    const seek = () => {
      const target = document.getElementById(hash.slice(1))
      if (target) target.scrollIntoView({ behavior: 'instant' })
      else if (tries++ < 40) timer = window.setTimeout(seek, 50)
    }
    seek()
    return () => window.clearTimeout(timer)
  }, [pathname, hash])

  return null
}