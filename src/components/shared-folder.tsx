import { useEffect, useRef, useState } from 'react'
import { Download, Folder } from 'lucide-react'
import { VideoPlayer, ZipPreview } from './player'
import { PublicError, PublicPage } from './shared-video'
import { Thumbnail } from './thumbnail'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { useLast } from './use-last'
import { api, errorMessage } from '@/lib/api'
import { cn, formatBytes, formatDuration } from '@/lib/utils'
import { isZip, type PublicFolder, type PublicFolderVideo } from '../../shared/types'

function FolderSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading the folder…</span>
      <div className="folder-page-heading">
        <div className="public-skeleton public-skeleton-folder" />
        <div className="folder-page-title">
          <div className="public-skeleton public-skeleton-title" />
          <div className="public-skeleton public-skeleton-line" />
        </div>
      </div>
      <div className="media-grid">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index}>
            <div className="public-skeleton public-skeleton-thumb" />
            <div className="public-skeleton public-skeleton-line mt-3" />
          </div>
        ))}
      </div>
    </div>
  )
}

function FolderItem({ video, base, onOpen }: { video: PublicFolderVideo; base: string; onOpen: () => void }) {
  return (
    <article className="min-w-0">
      <Thumbnail
        name={video.name}
        src={video.has_thumbnail ? `${base}/thumbnail` : undefined}
        zip={isZip(video)}
        duration={video.duration}
        onClick={onOpen}
      />
      <div className="folder-item-info">
        <div className="min-w-0 flex-1">
          <button type="button" className="folder-item-name" onClick={onOpen}>
            <span className="media-name">{video.name}</span>
          </button>
          <p className="media-meta">{formatBytes(video.size)}</p>
        </div>
        <Button variant="ghost" size="icon" className="folder-item-download" asChild>
          <a href={`${base}/media?download`} download aria-label={`Download ${video.name}`} title="Download">
            <Download />
          </a>
        </Button>
      </div>
    </article>
  )
}

function FolderPlayer({ video, token, close }: { video: PublicFolderVideo | null; token: string; close: () => void }) {
  const content = useRef<HTMLDivElement>(null)
  const shown = useLast(video)
  const base = shown ? `/api/shared-folders/${token}/videos/${shown.id}` : ''

  function handleOpenChange(open: boolean) {
    if (open) return
    // The content stays mounted for the exit animation, so stop the sound right away.
    content.current?.querySelector('video')?.pause()
    close()
  }

  return (
    <Dialog open={Boolean(video)} onOpenChange={handleOpenChange}>
      <DialogContent ref={content} className="player-dialog gap-0 p-0 min-[601px]:max-w-5xl">
        {shown && (
          <>
            <div className={cn('player-stage', !isZip(shown) && 'is-video')}>
              {isZip(shown)
                ? <ZipPreview filename={shown.original_name} />
                : (
                  <VideoPlayer
                    key={shown.id}
                    source={`${base}/media`}
                    poster={shown.has_thumbnail ? `${base}/thumbnail` : undefined}
                    name={shown.name}
                  />
                )}
            </div>
            <div className="player-details">
              <DialogHeader className="min-w-0 pr-0">
                <DialogTitle className="max-w-xl">{shown.name}</DialogTitle>
                <DialogDescription className="tabular-nums">
                  {shown.duration !== null && `${formatDuration(shown.duration)} · `}
                  {formatBytes(shown.size)}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="dialog-actions">
                <Button variant="outline" asChild>
                  <a href={`${base}/media?download`} download>
                    <Download />
                    {isZip(shown) ? 'Download zip' : 'Download video'}
                  </a>
                </Button>
              </DialogFooter>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function FolderContents({ folder, token }: { folder: PublicFolder; token: string }) {
  const [playing, setPlaying] = useState<PublicFolderVideo | null>(null)
  const count = folder.videos.length
  const size = folder.videos.reduce((sum, video) => sum + video.size, 0)

  return (
    <>
      <div className={`folder-page-heading color-${folder.color}`}>
        <Folder className="folder-page-icon" fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
        <div className="folder-page-title">
          <h1>{folder.name}</h1>
          <p>
            {count} {count === 1 ? 'item' : 'items'}
            {count > 0 && ` · ${formatBytes(size)}`}
          </p>
        </div>
      </div>
      {count > 0
        ? (
          <div className="media-grid">
            {folder.videos.map(video => (
              <FolderItem
                key={video.id}
                video={video}
                base={`/api/shared-folders/${token}/videos/${video.id}`}
                onOpen={() => setPlaying(video)}
              />
            ))}
          </div>
        )
        : (
          <div className="public-notice">
            <h2>Nothing here yet</h2>
            <p>Files added to this folder will show up at this link.</p>
          </div>
        )}
      <FolderPlayer video={playing} token={token} close={() => setPlaying(null)} />
    </>
  )
}

export function SharedFolder({ token }: { token: string }) {
  const [folder, setFolder] = useState<PublicFolder | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void api<PublicFolder>(`/api/shared-folders/${token}`)
      .then(result => {
        if (!active) return
        setFolder(result)
        document.title = `${result.name} — Frame`
      })
      .catch(err => { if (active) setError(errorMessage(err)) })
    return () => { active = false }
  }, [token])

  return (
    <PublicPage>
      {error
        ? <PublicError message={error} />
        : folder
          ? <FolderContents folder={folder} token={token} />
          : <FolderSkeleton />}
    </PublicPage>
  )
}
