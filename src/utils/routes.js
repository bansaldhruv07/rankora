export const ROUTES = {
  home: '/',
  notes: '/notes',
  pricing: '/pricing',
  library: '/library',
  cart: '/cart',
  account: '/account',
  policies: '/policies',
}

function withQuery(base, params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.set(key, value)
  })
  const text = query.toString()
  return text ? `${base}?${text}` : base
}

export const notePath = (slug) => `/notes/${slug}`
export const notesPath = (params) => withQuery(ROUTES.notes, params)
// Reader for a purchased note, or the free sample extract with { preview: true }.
export const readPath = (slug, { preview = false } = {}) => `/read/${slug}${preview ? '?preview=1' : ''}`
// The sample "See a free sample" opens. A constant, so the button is right before any data has loaded.
export const SAMPLE_PATH = readPath('laws-of-motion', { preview: true })
