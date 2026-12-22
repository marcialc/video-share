import { Ellipsis, Folder as FolderIcon, FolderOpen, FolderPlus, Link2, Pencil, Trash2 } from 'lucide-react'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'
import { formatBytes } from '@/lib/utils'
import type { Folder, Video } from '../../shared/types'
import type { LibraryAction } from './library-dialogs'

export function countLabel(count: number, noun = 'item') {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

function FolderMosaic({ folder, videos }: { folder: Folder; videos: Video[] }) {
  const tiles = videos
    .filter(video => video.folder_id === folder.id && video.thumbnail_key)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 3)

  return (
    <span className="folder-mosaic" data-tiles={tiles.length}>
      {tiles.length
        ? tiles.map(video => <img key={video.id} src={`/api/videos/${video.id}/thumbnail`} alt="" loading="lazy" />)
        : <FolderIcon fill="currentColor" strokeWidth={0} aria-hidden="true" />}
    </span>
  )
}

export function FolderCard({ folder, videos, onOpen, onAction }: { folder: Folder; videos: Video[]; onOpen: () => void; onAction: (action: LibraryAction) => void }) {
  return (
    <article className={`folder-card reveal-host color-${folder.color}`}>
      <button type="button" className="folder-open" onClick={onOpen}>
        <FolderMosaic folder={folder} videos={videos} />
        <span className="folder-name">
          <FolderIcon className="folder-glyph" size={15} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          <strong title={folder.name}>{folder.name}</strong>
          {folder.share_token && (
            <span className="link-on" title="Link is on">
              <Link2 size={14} strokeWidth={2.5} aria-hidden="true" />
              <span className="sr-only">Link is on</span>
            </span>
          )}
        </span>
        <span className="media-meta">
          {folder.video_count ? `${countLabel(folder.video_count)} · ${formatBytes(folder.total_size)}` : 'Empty'}
        </span>
      </button>
      <button
        type="button"
        className="media-share reveal"
        aria-label={`Share folder ${folder.name}`}
        title="Share folder"
        onClick={() => onAction({ type: 'share-folder', folder })}
      >
        <Link2 size={16} />
      </button>
      <div className="folder-options reveal">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Options for ${folder.name}`}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onOpen}>
              <FolderOpen />
              Open folder
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction({ type: 'share-folder', folder })}>
              <Link2 />
              Share folder
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction({ type: 'rename-folder', folder })}>
              <Pencil />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={() => onAction({ type: 'delete-folder', folder })}>
              <Trash2 />
              Delete folder
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  )
}

export function NewFolderTile({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="new-folder-tile" onClick={onClick}>
      <FolderPlus size={24} strokeWidth={1.5} aria-hidden="true" />
      New folder
    </button>
  )
}
