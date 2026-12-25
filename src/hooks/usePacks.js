import { useApi } from './useApi'

export const SUBJECT_PACK = /^(physics|chemistry|mathematics)-complete$/
export const ALL_PACK = 'jee-complete-pcm'

// The packs on sale, with live prices.
export function usePacks() {
  const { data } = useApi('/products?kind=bundle&limit=20')
  return {
    all: data?.find((pack) => pack.slug === ALL_PACK),
    subjects: (data ?? []).filter((pack) => SUBJECT_PACK.test(pack.slug)),
  }
}
