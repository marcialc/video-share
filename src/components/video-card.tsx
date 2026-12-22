import { Download, Ellipsis, FileArchive, FolderInput, Link2, Pencil, Play, Trash2 } from 'lucide-react'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'
import { Thumbnail } from './thumbnail'
import { formatBytes, formatDate } from '@/lib/utils'
import { isZip, type Video } from '../../shared/types'
import type { LibraryAction } from './library-dialogs'

function VideoMenu({ video, onPlay, onAction }: { video: Video; onPlay: () => void; onAction: (action: LibraryAction) => void }) {
  const zip = isZip(video)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Options for ${video.name}`}>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onPlay}>
          {zip ? <FileArchive /> : <Play />}
          {zip ? 'View details' : 'Play video'}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction({ type: 'share', video })}>
          <Link2 />
          Share link
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction({ type: 'rename-video', video })}>
          <Pencil />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onAction({ type: 'move-video', video })}>
          <FolderInput />
          Move to folder
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`/api/videos/${video.id}/media?download`} download>
            <Download />
            Download original
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => onAction({ type: 'delete-video', video })}>
          <Trash2 />
          {zip ? 'Delete file' : 'Delete video'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function VideoCard({ video, folderName, view, onPlay, onAction }: { video: Video; folderName?: string; view: 'grid' | 'list'; onPlay: () => void; onAction: (action: LibraryAction) => void }) {
  const zip = isZip(video)
  const shared = Boolean(video.share_token)
  const shareTitle = zip ? 'Share file' : 'Share video'
  const share = () => onAction({ type: 'share', video })
  const meta = [formatDate(video.created_at), formatBytes(video.size), folderName].filter(Boolean).join(' · ')
  const thumbnail = {
    name: video.name,
    src: video.thumbnail_key ? `/api/videos/${video.id}/thumbnail` : undefined,
    zip,
    duration: video.duration,
    onClick: onPlay,
  }

  if (view === 'list') {
    return (
      <article className="video-row reveal-host">
        <Thumbnail {...thumbnail} />
        <div className="row-title">
          <button type="button" className="row-name" title={video.name} onClick={onPlay}>{video.name}</button>
          <p className="media-meta">{meta}</p>
        </div>
        <span className="row-cell row-folder" title={folderName}>{folderName}</span>
        <span className="row-cell row-date">{formatDate(video.created_at)}</span>
        <span className="row-cell row-size">{formatBytes(video.size)}</span>
        <span className="row-shared">
          {shared && (
            <span className="link-on" title="Link is on">
              <Link2 size={15} strokeWidth={2.5} aria-hidden="true" />
              <span className="sr-only">Link is on</span>
            </span>
          )}
        </span>
        <div className="row-actions reveal">
          <div className="row-share">
            <Button variant="ghost" size="icon" aria-label={`Share ${video.name}`} title={shareTitle} onClick={share}>
              <Link2 />
            </Button>
          </div>
          <VideoMenu video={video} onPlay={onPlay} onAction={onAction} />
        </div>
      </article>
    )
  }

  return (
    <article className="video-card reveal-host">
      <Thumbnail {...thumbnail} shared={shared} />
      <button type="button" className="media-share reveal" aria-label={`Share ${video.name}`} title={shareTitle} onClick={share}>
        <Link2 size={16} />
      </button>
      <div className="video-info">
        <button type="button" className="video-name" title={video.name} onClick={onPlay}>
          <span className="media-name">{video.name}</span>
        </button>
        <div className="video-options reveal">
          <VideoMenu video={video} onPlay={onPlay} onAction={onAction} />
        </div>
      </div>
      <p className="media-meta">{meta}</p>
    </article>
  )
}
