import { BookOpen, Eye, GraduationCap, Layers, ScanText } from 'lucide-react'

// "Why JEEdge": one line each, written for a student with limited time left.
export const BENEFITS = [
  { id: 'short', icon: BookOpen, title: 'A chapter in minutes', body: 'Open it, revise it, move to the next one.' },
  { id: 'subject', icon: Layers, title: 'A whole subject in time', body: 'Finish Physics, Chemistry or Maths with days to spare.' },
  { id: 'content', icon: ScanText, title: 'Nothing important missing', body: 'The padding is cut. The concepts stay.' },
  { id: 'sample', icon: Eye, title: 'Read before you pay', body: 'Check the free sample first. Buy only if it works for you.' },
  { id: 'authors', icon: GraduationCap, title: 'By an IIT Delhi student', body: 'Made and used in her own JEE prep, so it is what actually worked.' },
]

// What students say when they are short on time. Shown as crossed-out chips in the "Why" section.
export const PAIN_POINTS = ['Backlog chapters', 'No time to reread', 'Revision keeps slipping']

export const HOW_IT_WORKS = [
  { id: 'pick', title: 'Pick a chapter', body: 'Filter by subject and class.' },
  { id: 'sample', title: 'Read the sample', body: 'Check the depth first.' },
  { id: 'buy', title: 'Buy what you need', body: 'A note or a full subject pack.' },
  { id: 'read', title: 'Revise anywhere', body: 'Resumes on your last page.' },
]

// REAL student reviews only, with their permission. Each: { id, name, detail, rating (4 or 5), quote }.
// The reviews section stays hidden until this list has at least one entry.
// Never paste invented reviews or ratings here: shown to buyers as real, they are misleading and can break consumer law.
export const REVIEWS = []
