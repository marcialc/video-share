import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { Brand } from './brand'
import { VideoPlayer, ZipPreview } from './player'
import { Button } from './ui/button'
import { api, errorMessage } from '@/lib/api'
import { formatBytes, formatDuration } from '@/lib/utils'
import { isZip, type PublicVideo } from '../../shared/types'

/** Header, main and footer shared by the two public pages. */
export function PublicPage({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <div className="public-page">
      <header className="public-header">
        <Brand />
        {action}
      </header>
      <main className="public-main">{children}</main>
      <footer className="public-footer">Shared with Frame</footer>
    </div>
  )
}

export function PublicError({ message }: { message: string }) {
  return (
    <div className="public-notice" role="alert">
      <h1>This link isn’t available</h1>
      <p>{message}</p>
    </div>
  )
}

/** Makes the whole document dark, so the overscroll area, scrollbars and browser chrome match the page. */
function useDarkDocument() {
  useLayoutEffect(() => {
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
    const colors = metas.map(meta => meta.content)
    document.documentElement.classList.add('public-dark')
    metas.forEach(meta => { meta.content = '#0b0b0c' })
    return () => {
      document.documentElement.classList.remove('public-dark')
      metas.forEach((meta, index) => { meta.content = colors[index] })
    }
  }, [])
}

function WatchSkeleton() {
  return (
    <div className="watch-stage" role="status">
      <span className="sr-only">Loading…</span>
      <div className="public-skeleton watch-player-skeleton" />
      <div className="watch-heading">
        <div className="public-skeleton public-skeleton-title" />
        <div className="public-skeleton public-skeleton-line" />
      </div>
    </div>
  )
}

function WatchVideo({ video, source, poster }: { video: PublicVideo; source: string; poster?: string }) {
  const meta = [video.duration !== null && formatDuration(video.duration), formatBytes(video.size)]
  return (
    <div className="watch-stage">
      <div className="watch-screen">
        {poster && (
          <div className="watch-glow" aria-hidden="true">
            <img src={poster} alt="" />
          </div>
        )}
        <div className="watch-player">
          <VideoPlayer source={source} poster={poster} name={video.name} />
        </div>
      </div>
      <div className="watch-heading">
        <h1>{video.name}</h1>
        <p>{meta.filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  )
}

function WatchZip({ video, source }: { video: PublicVideo; source: string }) {
  // The panel already shows the filename, so the title only appears once the owner has renamed the file.
  const renamed = video.name !== video.original_name.replace(/\.[^.]+$/, '')
  return (
    <div className="watch-zip">
      <h1 className={renamed ? undefined : 'sr-only'}>{video.name}</h1>
      <div className="watch-zip-panel">
        <ZipPreview filename={video.original_name}>
          <p className="watch-zip-size">{formatBytes(video.size)}</p>
          <Button size="lg" asChild>
            <a href={`${source}?download`} download>
              <Download />
              Download zip
            </a>
          </Button>
        </ZipPreview>
      </div>
    </div>
  )
}

export function SharedVideo({ token }: { token: string }) {
  const [video, setVideo] = useState<PublicVideo | null>(null)
  const [error, setError] = useState<string | null>(null)
  useDarkDocument()

  useEffect(() => {
    let active = true
    void api<PublicVideo>(`/api/shared/${token}`)
      .then(result => {
        if (!active) return
        setVideo(result)
        document.title = `${result.name} — Frame`
      })
      .catch(err => { if (active) setError(errorMessage(err)) })
    return () => { active = false }
  }, [token])

  const source = `/api/shared/${token}/media`
  const poster = video?.has_thumbnail ? `/api/shared/${token}/thumbnail` : undefined
  const download = video && !isZip(video) && (
    <Button variant="outline" asChild>
      <a href={`${source}?download`} download aria-label="Download video">
        <Download />
        Download
      </a>
    </Button>
  )

  return (
    <PublicPage action={download}>
      {error
        ? <PublicError message={error} />
        : !video
          ? <WatchSkeleton />
          : isZip(video)
            ? <WatchZip video={video} source={source} />
            : <WatchVideo video={video} source={source} poster={poster} />}
    </PublicPage>
  )
}
