import type { Ref } from 'react'
import { CircleHelp, Film, Folder as FolderIcon, FolderPlus, Link2, LogOut, Plus, X, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Brand } from './brand'
import { countLabel } from './folder-card'
import { Button } from './ui/button'
import { api, errorMessage } from '@/lib/api'
import { formatBytes } from '@/lib/utils'
import type { Library } from '../../shared/types'

export type Section = 'all' | 'folders' | 'shared' | `folder:${string}`

function showHelp() {
  toast.info('How Frame works', {
    description: 'Upload a video, put it in a folder, and use the link icon on either one to share it. Rename, move or download a video from its three-dot menu.',
    duration: 9000,
  })
}

interface SidebarProps {
  data: Library
  /** False until the library has loaded, so counts never flash as zero. */
  ready: boolean
  section: Section
  local: boolean
  open: boolean
  /** True only when the sidebar is an off-screen drawer. Never true on desktop. */
  inert: boolean
  closeRef: Ref<HTMLButtonElement>
  onNavigate: (section: Section) => void
  onNewFolder: () => void
  onClose: () => void
  onLogout: () => void
}

export function Sidebar({ data, ready, section, local, open, inert, closeRef, onNavigate, onNewFolder, onClose, onLogout }: SidebarProps) {
  const sharedCount = data.videos.filter(video => video.share_token).length + data.folders.filter(folder => folder.share_token).length
  const totalSize = data.videos.reduce((sum, video) => sum + video.size, 0)
  const rows: { section: Section; label: string; icon: LucideIcon; count: number }[] = [
    { section: 'all', label: 'Videos', icon: Film, count: data.videos.length },
    { section: 'folders', label: 'Folders', icon: FolderIcon, count: data.folders.length },
    { section: 'shared', label: 'Shared', icon: Link2, count: sharedCount },
  ]

  function signOut() {
    void api('/api/session', { method: 'DELETE' })
      .then(onLogout)
      .catch(err => toast.error(errorMessage(err)))
  }

  return (
    <>
      <button type="button" className="sidebar-scrim" data-open={open} tabIndex={-1} aria-label="Close navigation" onClick={onClose} />
      <aside className="sidebar" data-open={open} inert={inert}>
        <div className="sidebar-brand">
          <Brand />
          <Button ref={closeRef} variant="ghost" size="icon" className="min-[861px]:hidden" aria-label="Close navigation" onClick={onClose}>
            <X />
          </Button>
        </div>

        <nav className="sidebar-nav" aria-label="Library">
          {rows.map(row => (
            <button
              type="button"
              key={row.section}
              className="sidebar-row"
              aria-current={section === row.section ? 'page' : undefined}
              onClick={() => onNavigate(row.section)}
            >
              <row.icon size={17} aria-hidden="true" />
              <span className="sidebar-row-label">{row.label}</span>
              {ready && <span className="sidebar-count">{row.count}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-label">
          <span>Folders</span>
          <button type="button" className="sidebar-add" aria-label="Create folder" title="New folder" onClick={onNewFolder}>
            <Plus size={16} />
          </button>
        </div>
        <nav className="sidebar-nav sidebar-folders" aria-label="Folders">
          {data.folders.map(folder => (
            <button
              type="button"
              key={folder.id}
              className={`sidebar-row color-${folder.color}`}
              aria-current={section === `folder:${folder.id}` ? 'page' : undefined}
              title={folder.name}
              onClick={() => onNavigate(`folder:${folder.id}`)}
            >
              <FolderIcon className="folder-glyph" size={17} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              <span className="sidebar-row-label">{folder.name}</span>
              <span className="sidebar-count">{folder.video_count}</span>
            </button>
          ))}
          {ready && !data.folders.length && (
            <button type="button" className="sidebar-row is-quiet" onClick={onNewFolder}>
              <FolderPlus size={17} aria-hidden="true" />
              <span className="sidebar-row-label">New folder</span>
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <p>{ready && `${formatBytes(totalSize)} in ${countLabel(data.videos.length)}`}</p>
          <Button variant="ghost" size="icon" aria-label="How Frame works" title="How Frame works" onClick={showHelp}>
            <CircleHelp />
          </Button>
          {!local && (
            <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={signOut}>
              <LogOut />
            </Button>
          )}
        </div>
      </aside>
    </>
  )
}
