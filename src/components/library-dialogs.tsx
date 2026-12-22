import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, ExternalLink, Link2, Loader2, LockKeyhole } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { useLast } from './use-last'
import { api, errorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { isZip, type Folder, type FolderColor, type Video } from '../../shared/types'

export type LibraryAction =
  | { type: 'new-folder' }
  | { type: 'rename-folder' | 'delete-folder' | 'share-folder'; folder: Folder }
  | { type: 'rename-video' | 'move-video' | 'delete-video' | 'share'; video: Video }
  | null

const FOLDER_COLORS: FolderColor[] = ['violet', 'blue', 'amber', 'green', 'rose']

function dialogCopy(type: NonNullable<LibraryAction>['type'], zip: boolean): { title: string; description?: string; submit?: string } {
  switch (type) {
    case 'new-folder':
      return { title: 'New folder', submit: 'Create folder' }
    case 'rename-folder':
      return { title: 'Rename folder', submit: 'Save changes' }
    case 'rename-video':
      return { title: zip ? 'Rename zip file' : 'Rename video', submit: 'Save changes' }
    case 'move-video':
      return { title: 'Move to folder', submit: zip ? 'Move file' : 'Move video' }
    case 'delete-folder':
      return {
        title: 'Delete folder?',
        description: 'The folder’s share link will stop working. Everything in it will stay in your library, outside of a folder.',
        submit: 'Delete',
      }
    case 'delete-video':
      return {
        title: zip ? 'Delete zip file?' : 'Delete video?',
        description: `This permanently deletes the ${zip ? 'file' : 'video'} and turns off its share link.`,
        submit: 'Delete',
      }
    case 'share-folder':
      return {
        title: 'Share folder',
        description: 'Anyone with the link can view and download everything in this folder. No password needed.',
      }
    case 'share':
      return {
        title: zip ? 'Share zip file' : 'Share video',
        description: `Anyone with the link can ${zip ? 'download this file' : 'watch and download this video'}. No password needed.`,
      }
  }
}

export function LibraryDialogs({ action, close, folders, refresh }: { action: LibraryAction; close: () => void; folders: Folder[]; refresh: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<FolderColor>('violet')
  const [destination, setDestination] = useState('')
  const [busy, setBusy] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<number | undefined>(undefined)
  // What is on screen. `action` is already null while the dialog animates out.
  const shown = useLast(action)

  useLayoutEffect(() => {
    if (!action) return
    const item = 'folder' in action ? action.folder : 'video' in action ? action.video : null
    setName(item?.name ?? '')
    setToken(item?.share_token ?? null)
    setDestination('video' in action ? action.video.folder_id || '' : '')
    setColor('violet')
    setCopied(false)
  }, [action])

  useEffect(() => () => window.clearTimeout(copiedTimer.current), [])

  if (!shown) return null

  const type = shown.type
  const item = 'folder' in shown ? shown.folder : 'video' in shown ? shown.video : null
  const zip = 'video' in shown && isZip(shown.video)
  const sharingFolder = type === 'share-folder'
  const sharing = type === 'share' || sharingFolder
  const deleting = type === 'delete-folder' || type === 'delete-video'
  const naming = type === 'new-folder' || type === 'rename-folder' || type === 'rename-video'
  const { title, description, submit } = dialogCopy(type, zip)
  const url = token ? `${window.location.origin}/${sharingFolder ? 'f' : 's'}/${token}` : ''

  async function save() {
    if (!action || busy) return
    setBusy(true)
    try {
      if (action.type === 'new-folder') await api('/api/folders', { method: 'POST', body: JSON.stringify({ name, color }) })
      if (action.type === 'rename-folder') await api(`/api/folders/${action.folder.id}`, { method: 'PATCH', body: JSON.stringify({ name }) })
      if (action.type === 'rename-video') await api(`/api/videos/${action.video.id}`, { method: 'PATCH', body: JSON.stringify({ name }) })
      if (action.type === 'move-video') await api(`/api/videos/${action.video.id}`, { method: 'PATCH', body: JSON.stringify({ folderId: destination || null }) })
      if (action.type === 'delete-folder') await api(`/api/folders/${action.folder.id}`, { method: 'DELETE' })
      if (action.type === 'delete-video') await api(`/api/videos/${action.video.id}`, { method: 'DELETE' })
      toast.success(action.type === 'new-folder' ? 'Folder created' : deleting ? 'Deleted' : 'Changes saved')
      await refresh()
      close()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function toggleShare() {
    if (busy || !action || (action.type !== 'share' && action.type !== 'share-folder')) return
    const endpoint = 'folder' in action ? `/api/folders/${action.folder.id}/share` : `/api/videos/${action.video.id}/share`
    setCopied(false)
    setBusy(true)
    try {
      if (token) {
        await api(endpoint, { method: 'DELETE' })
        setToken(null)
        toast.success('Share link turned off')
      } else {
        const result = await api<{ token: string }>(endpoint, { method: 'POST' })
        setToken(result.token)
        toast.success('Your share link is ready')
      }
      await refresh()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2000)
      toast.success('Link copied')
    } catch {
      toast.error('Couldn’t copy. Select the link and copy it yourself.')
    }
  }

  return (
    <Dialog open={action !== null} onOpenChange={next => { if (!next && !busy) close() }}>
      <DialogContent
        className={sharing ? 'min-[601px]:max-w-lg' : undefined}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {item && !naming && <p className="dialog-item-name">{item.name}</p>}
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {sharing ? (
          <>
            <div className="share-state">
              <span className={cn('share-state-icon', token && 'is-on')}>
                {token ? <Link2 size={18} /> : <LockKeyhole size={18} />}
              </span>
              <div className="min-w-0">
                <strong>{token ? 'Anyone with the link' : 'Private'}</strong>
                <p>
                  {token
                    ? 'The link works until you turn it off.'
                    : `Only you can open this ${sharingFolder ? 'folder' : zip ? 'file' : 'video'}.`}
                </p>
              </div>
            </div>

            {token && (
              <div className="link-field">
                <Input
                  className="relative rounded-r-none focus-visible:z-10 pointer-coarse:h-11 max-[600px]:h-12!"
                  aria-label={sharingFolder ? 'Folder share link' : zip ? 'File share link' : 'Video share link'}
                  readOnly
                  value={url}
                  onFocus={event => event.target.select()}
                />
                <Button
                  className="h-auto rounded-l-none active:scale-100 pointer-coarse:h-auto"
                  aria-label="Copy share link"
                  onClick={() => void copy()}
                >
                  <span className="copy-label" data-copied={copied}>
                    <span><Copy />Copy</span>
                    <span><Check />Copied</span>
                  </span>
                </Button>
              </div>
            )}

            {sharingFolder && (
              <p className="dialog-note">
                Files you add to this folder appear at the same link. Moving a file out removes it from the shared folder.
              </p>
            )}

            <DialogFooter className="dialog-actions">
              {token ? (
                <>
                  <Button
                    variant="destructive-ghost"
                    className="min-[601px]:mr-auto min-[601px]:-ml-3.5"
                    disabled={busy}
                    onClick={() => void toggleShare()}
                  >
                    {busy && <Loader2 className="animate-spin" />}
                    Turn off link
                  </Button>
                  <Button variant="outline" asChild>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={sharingFolder ? 'Open shared folder' : zip ? 'Open shared file' : 'Open shared video'}
                    >
                      <ExternalLink />
                      Open link
                    </a>
                  </Button>
                </>
              ) : (
                <Button disabled={busy} onClick={() => void toggleShare()}>
                  {busy ? <Loader2 className="animate-spin" /> : <Link2 />}
                  Create share link
                </Button>
              )}
            </DialogFooter>
          </>
        ) : (
          <form
            className="dialog-form"
            onSubmit={event => {
              event.preventDefault()
              void save()
            }}
          >
            {type === 'move-video' && (
              <label className="dialog-field">
                <span>Folder</span>
                <span className="dialog-select">
                  <select value={destination} onChange={event => setDestination(event.target.value)}>
                    <option value="">No folder</option>
                    {folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                  </select>
                  <ChevronDown size={16} />
                </span>
              </label>
            )}

            {naming && (
              <label className="dialog-field">
                <span>{type === 'rename-video' ? zip ? 'File name' : 'Video name' : 'Folder name'}</span>
                <Input
                  autoFocus
                  value={name}
                  onChange={event => setName(event.target.value)}
                  placeholder={type === 'new-folder' ? 'e.g. Summer 2026' : 'Enter a name'}
                  required
                  maxLength={type === 'rename-video' ? 180 : 120}
                />
              </label>
            )}

            {type === 'new-folder' && (
              <div className="dialog-field">
                <span>Folder color</span>
                <div className="color-choices" role="group" aria-label="Folder color">
                  {FOLDER_COLORS.map(value => (
                    <button
                      key={value}
                      type="button"
                      aria-label={value}
                      aria-pressed={color === value}
                      className={cn('color-choice', `color-${value}`, color === value && 'is-selected')}
                      onClick={() => setColor(value)}
                    >
                      {color === value && <Check size={16} strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <DialogFooter className="dialog-actions">
              <Button type="button" variant="outline" onClick={close} disabled={busy}>Cancel</Button>
              <Button
                type="submit"
                variant={deleting ? 'destructive' : 'default'}
                disabled={busy || (naming && !name.trim())}
              >
                {busy && <Loader2 className="animate-spin" />}
                {submit}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
