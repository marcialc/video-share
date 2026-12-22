import { FileArchive, Link2, Play } from 'lucide-react'
import { cn, formatDuration } from '@/lib/utils'

export function Thumbnail({ name, src, zip, duration, shared, className, onClick }: { name: string; src?: string; zip: boolean; duration: number | null; shared?: boolean; className?: string; onClick: () => void }) {
  const chip = zip ? 'ZIP' : duration !== null ? formatDuration(duration) : null
  return (
    <button type="button" className={cn('thumb', className)} aria-label={`${zip ? 'Open' : 'Play'} ${name}`} onClick={onClick}>
      {src
        ? <img src={src} alt="" loading="lazy" />
        : <span className="thumb-empty">{zip ? <FileArchive size={30} strokeWidth={1.5} /> : <Play size={28} strokeWidth={1.5} />}</span>}
      {!zip && src && <span className="thumb-play"><Play size={20} fill="currentColor" strokeWidth={0} /></span>}
      {chip && <span className="thumb-chip">{chip}</span>}
      {shared && <span className="thumb-shared" title="Link is on"><Link2 size={13} strokeWidth={2.5} /></span>}
    </button>
  )
}
