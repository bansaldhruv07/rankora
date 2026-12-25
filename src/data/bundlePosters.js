// The artwork for the four packs on sale. Used wherever a pack needs a picture and no cover was uploaded in the admin.
// `wide` posters are 16:9, the others 4:5.
export const BUNDLE_POSTERS = {
  'jee-complete-pcm': { image: '/bundles/complete.webp', alt: 'Complete JEE bundle: short handwritten notes for Physics, Chemistry and Maths, Class 11 and 12', wide: true },
  'physics-complete': { image: '/bundles/physics.webp', alt: 'Complete Physics: short handwritten notes, Class 11 and 12', wide: false },
  'chemistry-complete': { image: '/bundles/chemistry.webp', alt: 'Complete Chemistry: short handwritten notes, Class 11 and 12', wide: false },
  'mathematics-complete': { image: '/bundles/mathematics.webp', alt: 'Complete Maths: short handwritten notes, Class 11 and 12', wide: false },
}

// An uploaded cover always wins over the built-in poster.
export const posterFor = (product) => (product?.coverUrl ? null : (BUNDLE_POSTERS[product?.slug] ?? null))
