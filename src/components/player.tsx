import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Download, ExternalLink, FileArchive, FileWarning, Link2, RotateCcw } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Button } from './ui/button'
import { useLast } from './use-last'
import { cn, formatBytes, formatDate, formatDuration } from '@/lib/utils'
import { isZip, type Video } from '../../shared/types'

export function ZipPreview({ filename, children }: { filename: string; children?: ReactNode }) {
  return (
    <div className="zip-preview">
      <FileArchive size={44} strokeWidth={1.25} />
      <strong>{filename}</strong>
      <p>Download this zip file to open it.</p>
      {children}
    </div>
  )
}

export function VideoPlayer({ source, poster, name }: { source: string; poster?: string; name: string }) {
  const [failure, setFailure] = useState<number | null>(null)
  const [slow, setSlow] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current) }, [])

  function clearSlow() {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    setSlow(false)
  }
  function watchLoading() {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setSlow(true)
    }, 12000)
  }
  function retry() {
    clearSlow()
    setFailure(null)
    setAttempt(previous => previous + 1)
  }

  const title = failure === 2
    ? 'Couldn’t load the video.'
    : failure === 3
      ? 'This video couldn’t be decoded.'
      : failure === 4
        ? 'Your browser can’t play this video.'
        : 'Video is taking longer to load.'
  const explanation = failure === 4
    ? 'Open it directly or download the original file.'
    : 'Check your connection, then try again. You can also open the video directly.'
  const blocked = failure !== null || slow

  return (
    <div className={cn('player-surface', blocked && 'has-error')}>
      <video
        key={`${source}:${attempt}`}
        controls
        playsInline
        preload="metadata"
        src={source}
        poster={poster}
        aria-label={name}
        onLoadStart={watchLoading}
        onWaiting={watchLoading}
        onStalled={watchLoading}
        onCanPlay={clearSlow}
        onPlaying={clearSlow}
        onError={event => {
          clearSlow()
          setFailure(event.currentTarget.error?.code ?? 0)
        }}
      />
      {blocked && (
        <div className="player-error" role="alert">
          <FileWarning size={28} strokeWidth={1.5} />
          <strong>{title}</strong>
          <p>{explanation}</p>
          <div className="player-recovery">
            <Button onClick={retry}><RotateCcw />Try again</Button>
            <Button variant="outline" asChild>
              <a href={source} target="_blank" rel="noreferrer"><ExternalLink />Open directly</a>
            </Button>
            <Button variant="outline" asChild>
              <a href={`${source}?download`} download><Download />Download</a>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export function PlayerDialog({ video, close, share }: { video: Video | null; close: () => void; share: (video: Video) => void }) {
  const stage = useRef<HTMLDivElement>(null)
  // What is on screen. `video` is already null while the dialog animates out.
  const shown = useLast(video)

  useLayoutEffect(() => {
    // The player stays mounted for the exit animation, so silence it as soon as closing starts.
    if (!video) stage.current?.querySelector('video')?.pause()
  }, [video])

  if (!shown) return null

  const zip = isZip(shown)
  const media = `/api/videos/${shown.id}/media`

  return (
    <Dialog open={video !== null} onOpenChange={next => { if (!next) close() }}>
      <DialogContent className="player-dialog gap-0 p-0 min-[601px]:max-w-5xl">
        <div ref={stage} className={cn('player-stage', !zip && 'is-video')}>
          {zip ? (
            <ZipPreview filename={shown.original_name} />
          ) : (
            <VideoPlayer
              key={shown.id}
              source={media}
              poster={shown.thumbnail_key ? `/api/videos/${shown.id}/thumbnail` : undefined}
              name={shown.name}
            />
          )}
        </div>
        <div className="player-details">
          <DialogHeader className="min-w-0 gap-1 pr-0">
            <DialogTitle className="line-clamp-2" title={shown.name}>{shown.name}</DialogTitle>
            <DialogDescription className="tabular-nums">
              {!zip && shown.duration !== null && `${formatDuration(shown.duration)} · `}
              {formatBytes(shown.size)} · Added {formatDate(shown.created_at)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="dialog-actions">
            <Button variant="outline" asChild>
              <a href={`${media}?download`} download><Download />Download</a>
            </Button>
            <Button
              onClick={() => {
                if (!video) return
                close()
                share(video)
              }}
            >
              <Link2 />
              {zip ? 'Share file' : 'Share video'}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
