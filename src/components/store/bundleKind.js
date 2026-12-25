// Which picture and label a bundle gets: all three subjects together, or one subject.
const SUBJECTS = ['physics', 'chemistry', 'mathematics']

export function bundleKind(bundle) {
  if (SUBJECTS.includes(bundle.subject)) return bundle.subject
  return 'all'
}

export const BUNDLE_LABEL = {
  all: 'All subjects',
  physics: 'Complete Physics',
  chemistry: 'Complete Chemistry',
  mathematics: 'Complete Mathematics',
}
