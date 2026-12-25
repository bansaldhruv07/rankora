import { useEffect } from 'react'

// Switches off the right-click menu and the save, print and view-source shortcuts on the public site. It only puts off
// casual copying: browser menus and developer tools still work. Typing fields keep their menu, so paste still works,
// and the admin area is left alone.
const exempt = (target) => window.location.pathname.startsWith('/admin') || Boolean(target?.closest?.('input, textarea, [contenteditable="true"]'))

export function useCopyGuard() {
  useEffect(() => {
    const onMenu = (event) => {
      if (!exempt(event.target)) event.preventDefault()
    }
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && ['s', 'p', 'u'].includes(event.key.toLowerCase()) && !window.location.pathname.startsWith('/admin')) event.preventDefault()
    }
    document.addEventListener('contextmenu', onMenu)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('contextmenu', onMenu)
      window.removeEventListener('keydown', onKey)
    }
  }, [])
}
