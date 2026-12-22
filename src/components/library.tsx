import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { ArrowDownUp, ChevronDown, ChevronLeft, CircleAlert, Film, Folder as FolderIcon, FolderPlus, LayoutGrid, Link2, List, Menu, Search, Upload, UploadCloud, X } from 'lucide-react'
import { Button } from './ui/button'
import { EmptyLibrary, EmptyState, LibrarySkeleton } from './empty-state'
import { FolderCard, NewFolderTile, countLabel } from './folder-card'
import { LibraryDialogs, type LibraryAction } from './library-dialogs'
import { PlayerDialog } from './player'
import { Sidebar, type Section } from './sidebar'
import { UploadDialog } from './upload-dialog'
import { VideoCard } from './video-card'
import { api, errorMessage } from '@/lib/api'
import { formatBytes } from '@/lib/utils'
import { isZip, type Library as LibraryData, type Video } from '../../shared/types'

type View = 'grid' | 'list'
type Sort = 'newest' | 'oldest' | 'name' | 'size'

const FOLDER_PREVIEW_COUNT = 4
const searchHint = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

const compareVideos: Record<Sort, (a: Video, b: Video) => number> = {
  newest: (a, b) => b.created_at.localeCompare(a.created_at),
  oldest: (a, b) => a.created_at.localeCompare(b.created_at),
  name: (a, b) => a.name.localeCompare(b.name),
  size: (a, b) => b.size - a.size,
}

/** Must match the sidebar breakpoint in library.css. */
const drawerQuery = window.matchMedia('(max-width: 860px)')
function subscribeDrawer(notify: () => void) {
  drawerQuery.addEventListener('change', notify)
  return () => drawerQuery.removeEventListener('change', notify)
}

function ListControls({ sort, view, onSort, onView }: { sort: Sort; view: View; onSort: (sort: Sort) => void; onView: (view: View) => void }) {
  return (
    <div className="list-controls">
      <div className="sort-select">
        <ArrowDownUp size={14} aria-hidden="true" />
        <select aria-label="Sort videos" value={sort} onChange={event => onSort(event.target.value as Sort)}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Name A–Z</option>
          <option value="size">Largest first</option>
        </select>
        <ChevronDown size={14} aria-hidden="true" />
      </div>
      <div className="view-toggle" role="group" aria-label="Video layout">
        <button type="button" aria-label="Grid view" title="Grid view" aria-pressed={view === 'grid'} onClick={() => onView('grid')}>
          <LayoutGrid size={16} />
        </button>
        <button type="button" aria-label="List view" title="List view" aria-pressed={view === 'list'} onClick={() => onView('list')}>
          <List size={16} />
        </button>
      </div>
    </div>
  )
}

export function Library({ local, onLogout }: { local: boolean; onLogout: () => void }) {
  const [data, setData] = useState<LibraryData>({ folders: [], videos: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [section, setSection] = useState<Section>('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<Sort>('newest')
  const [view, setView] = useState<View>(() => localStorage.getItem('frame-view') === 'list' ? 'list' : 'grid')
  const [action, setAction] = useState<LibraryAction>(null)
  const [playing, setPlaying] = useState<Video | null>(null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [initialFiles, setInitialFiles] = useState<File[]>([])
  const [mobileNav, setMobileNav] = useState(false)
  const [dragging, setDragging] = useState(false)
  const isDrawer = useSyncExternalStore(subscribeDrawer, () => drawerQuery.matches)
  const dragDepth = useRef(0)
  const searchInput = useRef<HTMLInputElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const navWasOpen = useRef(false)

  const refresh = useCallback(async () => {
    try {
      const result = await api<LibraryData>('/api/library')
      setData(result)
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { localStorage.setItem('frame-view', view) }, [view])

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key !== 'k') return
      event.preventDefault()
      // The content is inert while the drawer is open, so close it before moving focus.
      flushSync(() => setMobileNav(false))
      searchInput.current?.focus()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])

  useEffect(() => {
    if (!mobileNav) {
      if (navWasOpen.current) menuButton.current?.focus()
      navWasOpen.current = false
      return
    }
    navWasOpen.current = true
    closeButton.current?.focus()
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setMobileNav(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [mobileNav])

  const activeFolder = section.startsWith('folder:') ? data.folders.find(folder => folder.id === section.slice(7)) : undefined
  const query = search.toLowerCase()
  const visibleVideos = data.videos
    .filter(video => section === 'shared' ? Boolean(video.share_token) : activeFolder ? video.folder_id === activeFolder.id : true)
    .filter(video => video.name.toLowerCase().includes(query))
    .sort(compareVideos[sort])
  const visibleFolders = data.folders
    .filter(folder => section !== 'shared' || Boolean(folder.share_token))
    .filter(folder => folder.name.toLowerCase().includes(query))
  // A search shows every match, because "Show all" clears the search.
  const shownFolders = section === 'all' && !search ? visibleFolders.slice(0, FOLDER_PREVIEW_COUNT) : visibleFolders
  const emptyLibrary = section === 'all' && !search && data.videos.length === 0

  const showFolders = !activeFolder && visibleFolders.length > 0
  const showVideos = section !== 'folders' && !emptyLibrary && (visibleVideos.length > 0 || !showFolders)
  // With no folders above the list, a second "Videos" heading would only repeat the page title.
  const controlsInHeading = section === 'all' && data.folders.length === 0

  const title = activeFolder?.name || (section === 'folders' ? 'Folders' : section === 'shared' ? 'Shared' : 'Videos')

  function describe() {
    if (activeFolder) return activeFolder.video_count ? `${countLabel(activeFolder.video_count)} · ${formatBytes(activeFolder.total_size)}` : 'Empty'
    if (section === 'folders') return data.folders.length ? countLabel(data.folders.length, 'folder') : 'No folders'
    if (section === 'shared') {
      const links = data.videos.filter(video => video.share_token).length + data.folders.filter(folder => folder.share_token).length
      return links ? countLabel(links, 'active link') : 'No active links'
    }
    if (!data.videos.length) return 'No videos yet'
    const totalSize = data.videos.reduce((sum, video) => sum + video.size, 0)
    return `${countLabel(data.videos.length, data.videos.some(isZip) ? 'item' : 'video')} · ${formatBytes(totalSize)}`
  }

  function navigate(next: Section) {
    setSection(next)
    setSearch('')
    setMobileNav(false)
  }
  function openUpload(files: File[] = []) {
    setInitialFiles(files)
    setUploadOpen(true)
  }
  function newFolder() {
    setAction({ type: 'new-folder' })
  }
  function retry() {
    setError(null)
    setLoading(true)
    void refresh()
  }
  async function afterChange() {
    await refresh()
    if (action?.type === 'delete-folder' && activeFolder?.id === action.folder.id) setSection('all')
  }

  function onDragEnter(event: React.DragEvent) {
    if (!event.dataTransfer.types.includes('Files') || uploadOpen) return
    event.preventDefault()
    dragDepth.current++
    setDragging(true)
  }
  function onDragOver(event: React.DragEvent) {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault()
  }
  function onDragLeave(event: React.DragEvent) {
    if (!dragging) return
    event.preventDefault()
    dragDepth.current--
    if (dragDepth.current <= 0) setDragging(false)
  }
  function onDrop(event: React.DragEvent) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    if (!uploadOpen) openUpload(Array.from(event.dataTransfer.files))
  }

  const clearSearch = (
    <Button variant="outline" onClick={() => setSearch('')}>
      Clear search
    </Button>
  )
  const controls = <ListControls sort={sort} view={view} onSort={setSort} onView={setView} />

  function emptyVideos() {
    if (search) {
      return (
        <EmptyState icon={Search} title="No results" action={clearSearch}>
          Nothing here is named “{search}”.
        </EmptyState>
      )
    }
    if (section === 'shared') {
      return (
        <EmptyState icon={Link2} title="No active links" action={<Button variant="outline" onClick={() => navigate('folders')}>Go to folders</Button>}>
          Turn on the link for a video or folder and it appears here.
        </EmptyState>
      )
    }
    return (
      <EmptyState
        icon={Film}
        title="This folder is empty"
        action={(
          <Button onClick={() => openUpload()}>
            <Upload />
            Upload
          </Button>
        )}
      >
        Upload a video here, or move one in from your library.
      </EmptyState>
    )
  }

  function content() {
    if (error) {
      return (
        <EmptyState alert icon={CircleAlert} title="Couldn’t load your library" action={<Button onClick={retry}>Try again</Button>}>
          {error}
        </EmptyState>
      )
    }
    if (loading) return <LibrarySkeleton />
    return (
      <>
        {emptyLibrary && <EmptyLibrary onUpload={() => openUpload()} />}

        {showFolders && (
          <section className="library-section" aria-label="Folders">
            {section !== 'folders' && (
              <div className="section-heading">
                <h2>Folders</h2>
                {shownFolders.length < visibleFolders.length && (
                  <button type="button" className="text-button" onClick={() => navigate('folders')}>Show all</button>
                )}
              </div>
            )}
            <div className="folder-grid">
              {shownFolders.map(folder => (
                <FolderCard
                  key={folder.id}
                  folder={folder}
                  videos={data.videos}
                  onOpen={() => navigate(`folder:${folder.id}`)}
                  onAction={setAction}
                />
              ))}
              {section === 'folders' && !search && <NewFolderTile onClick={newFolder} />}
            </div>
          </section>
        )}

        {section === 'folders' && !showFolders && (search ? (
          <EmptyState icon={Search} title="No results" action={clearSearch}>
            No folder is named “{search}”.
          </EmptyState>
        ) : (
          <EmptyState
            icon={FolderIcon}
            title="No folders yet"
            action={(
              <Button onClick={newFolder}>
                <FolderPlus />
                New folder
              </Button>
            )}
          >
            Group related videos and share them with one link.
          </EmptyState>
        ))}

        {showVideos && (
          <section className="library-section" aria-label="Videos">
            {visibleVideos.length > 0 && !controlsInHeading && (
              <div className="section-heading">
                <h2>{section === 'all' && !search ? 'All videos' : 'Videos'}</h2>
                {controls}
              </div>
            )}
            {visibleVideos.length > 0 ? (
              <div className={view === 'grid' ? 'media-grid' : 'video-list'} data-in-folder={Boolean(activeFolder)}>
                {visibleVideos.map(video => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    view={view}
                    folderName={activeFolder ? undefined : data.folders.find(folder => folder.id === video.folder_id)?.name}
                    onPlay={() => setPlaying(video)}
                    onAction={setAction}
                  />
                ))}
              </div>
            ) : emptyVideos()}
          </section>
        )}
      </>
    )
  }

  const ready = !loading && !error

  return (
    <div className="app-shell" onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <Sidebar
        data={data}
        ready={ready}
        section={section}
        local={local}
        open={mobileNav}
        inert={isDrawer && !mobileNav}
        closeRef={closeButton}
        onNavigate={navigate}
        onNewFolder={newFolder}
        onClose={() => setMobileNav(false)}
        onLogout={onLogout}
      />

      <div className="main-shell" inert={isDrawer && mobileNav}>
        <header className="toolbar">
          <Button ref={menuButton} variant="ghost" size="icon" className="text-foreground min-[861px]:hidden" aria-label="Open navigation" onClick={() => setMobileNav(true)}>
            <Menu />
          </Button>
          <div className="library-search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={searchInput}
              aria-label="Search library"
              placeholder="Search"
              autoComplete="off"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
            {search ? (
              <button type="button" aria-label="Clear search" onClick={() => { setSearch(''); searchInput.current?.focus() }}>
                <X size={15} />
              </button>
            ) : <kbd>{searchHint}</kbd>}
          </div>
          <div className="toolbar-actions">
            <Button variant="outline" className="max-[700px]:w-9 max-[700px]:px-0 max-[700px]:pointer-coarse:w-11" aria-label="New folder" title="New folder" onClick={newFolder}>
              <FolderPlus />
              <span className="max-[700px]:sr-only">New folder</span>
            </Button>
            <Button className="max-[700px]:w-9 max-[700px]:px-0 max-[700px]:pointer-coarse:w-11" onClick={() => openUpload()}>
              <Upload />
              <span className="max-[700px]:sr-only">Upload</span>
            </Button>
          </div>
        </header>

        <main className="library-main">
          <div className="page-heading">
            <div className="page-title">
              {activeFolder && (
                <button type="button" className="text-button back-link" onClick={() => navigate('folders')}>
                  <ChevronLeft size={16} aria-hidden="true" />
                  Folders
                </button>
              )}
              <h1>{title}</h1>
              <p>{ready ? describe() : '\u00a0'}</p>
            </div>
            {activeFolder && (
              <Button
                variant="outline"
                aria-label={activeFolder.share_token ? 'Share folder, Link on' : 'Share folder'}
                onClick={() => setAction({ type: 'share-folder', folder: activeFolder })}
              >
                {activeFolder.share_token ? <span className="live-dot" /> : <Link2 />}
                {activeFolder.share_token ? 'Link on' : 'Share folder'}
              </Button>
            )}
            {ready && controlsInHeading && visibleVideos.length > 0 && controls}
          </div>
          {content()}
        </main>
      </div>

      {dragging && (
        <div className="drop-overlay">
          <UploadCloud size={52} strokeWidth={1.5} aria-hidden="true" />
          <h2>{activeFolder ? `Drop to upload to ${activeFolder.name}` : 'Drop to upload'}</h2>
        </div>
      )}

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} folders={data.folders} defaultFolder={activeFolder?.id || null} initialFiles={initialFiles} onComplete={refresh} />
      <LibraryDialogs action={action} close={() => setAction(null)} folders={data.folders} refresh={afterChange} />
      <PlayerDialog video={playing} close={() => setPlaying(null)} share={video => setAction({ type: 'share', video })} />
    </div>
  )
}
