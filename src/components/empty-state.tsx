import type { ReactNode } from 'react'
import { Upload, UploadCloud, type LucideIcon } from 'lucide-react'
import { Button } from './ui/button'

/** Centred icon, title, one line and one action. No box. */
export function EmptyState({ icon: Icon, title, children, action, alert }: { icon: LucideIcon; title: string; children: ReactNode; action: ReactNode; alert?: boolean }) {
  return (
    <div className="empty-state" role={alert ? 'alert' : undefined}>
      <Icon size={36} strokeWidth={1.5} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  )
}

/** Shown when the library has no videos. Dropping is handled by the whole window, so this is only the invitation. */
export function EmptyLibrary({ onUpload }: { onUpload: () => void }) {
  return (
    <section className="library-drop">
      <UploadCloud size={44} strokeWidth={1.5} aria-hidden="true" />
      <h2>
        <span className="pointer-coarse:hidden">Drop videos here</span>
        <span className="hidden pointer-coarse:inline">Add your first video</span>
      </h2>
      <p>MP4, MOV, WebM, M4V, OGV or ZIP, up to 5 GB each</p>
      <Button onClick={onUpload}>
        <Upload />
        Upload
      </Button>
    </section>
  )
}

export function LibrarySkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading your library</span>
      <div className="media-grid library-skeleton" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index}>
            <span className="skeleton-thumb" />
            <span className="skeleton-line" />
            <span className="skeleton-line is-short" />
          </div>
        ))}
      </div>
    </div>
  )
}
