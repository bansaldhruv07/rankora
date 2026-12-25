// The standard free sample: the first page of any note with two or more pages. A single-page note has no sample (a sample
// is never the whole note). Admins can change any note, or every note at once, from the notes admin.
export function standardSampleCount(pages) {
  return (Number(pages) || 0) <= 1 ? 0 : 1
}

export const standardSamplePages = (pages) => Array.from({ length: standardSampleCount(pages) }, (_, i) => i + 1)
