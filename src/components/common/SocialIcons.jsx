import { liveChannels } from './channels'
import { cn } from '../../utils/cn'

// A compact row of round icon links (footer), one for each channel whose link is set. They light up in their own brand
// colour on hover.
export default function SocialIcons({ className }) {
  const channels = liveChannels()
  if (channels.length === 0) return null
  return (
    <ul className={cn('flex items-center gap-2.5', className)} aria-label="JEEdge on social media">
      {channels.map(({ id, href, label, Icon, bg, glyph }) => (
        <li key={id}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            className="group relative grid size-11 place-items-center overflow-hidden rounded-full border border-line bg-surface text-ink-700 transition duration-300 hover:-translate-y-1 hover:border-transparent hover:text-white hover:shadow-lift"
          >
            <span aria-hidden="true" className="absolute inset-0 scale-0 rounded-full transition duration-300 group-hover:scale-100" style={{ background: bg }} />
            <Icon size={21} className="relative" style={{ '--wa-glyph': glyph, '--tg-fold': glyph }} />
          </a>
        </li>
      ))}
    </ul>
  )
}
