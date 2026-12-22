import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, CircleAlert, FileArchive, FileVideo, Loader2, Plus, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { errorMessage } from '@/lib/api'
import { uploadVideo, validateFile, type UploadItem } from '@/lib/upload'
import { cn, formatBytes } from '@/lib/utils'
import type { Folder } from '../../shared/types'

type QueueItem = UploadItem & { file: File }

function countFiles(count: number) { return `${count} ${count === 1 ? 'file' : 'files'}` }

export function UploadDialog({ open, onOpenChange, folders, defaultFolder, initialFiles, onComplete }: { open: boolean; onOpenChange: (open: boolean) => void; folders: Folder[]; defaultFolder: string | null; initialFiles: File[]; onComplete: () => Promise<void> }) {
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [folder, setFolder] = useState(defaultFolder || '')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController | null>(null)

  function addFiles(files: File[]) {
    const valid: QueueItem[] = []
    for (const file of files) {
      const error = validateFile(file)
      if (error) { toast.error(file.name, { description: error }); continue }
      valid.push({ id: crypto.randomUUID(), name: file.name, file, progress: 0, status: 'waiting' })
    }
    setQueue(previous => [...previous, ...valid])
  }

  useLayoutEffect(() => {
    if (open) {
      setQueue([])
      setFolder(defaultFolder || '')
      addFiles(initialFiles)
    }
    // Reset only when opening a new upload session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!uploading) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [uploading])

  function update(id: string, patch: Partial<QueueItem>) {
    setQueue(previous => previous.map(item => item.id === id ? { ...item, ...patch } : item))
  }

  async function start() {
    setUploading(true)
    const abortController = new AbortController()
    controller.current = abortController
    let success = 0
    for (const item of queue.filter(item => item.status !== 'done')) {
      if (abortController.signal.aborted) break
      update(item.id, { status: 'uploading', progress: 0, error: undefined })
      try {
        await uploadVideo(item.file, folder || null, progress => update(item.id, { progress }), abortController.signal)
        update(item.id, { status: 'done', progress: 100 })
        success++
      } catch (error) {
        update(item.id, { status: 'error', error: abortController.signal.aborted ? 'Canceled. You can try again.' : errorMessage(error) })
      }
    }
    setUploading(false)
    controller.current = null
    if (success) {
      toast.success(`${countFiles(success)} added to your library`)
      await onComplete()
    }
  }

  const remaining = queue.filter(item => item.status !== 'done').length
  const done = queue.length > 0 && remaining === 0
  const queued = queue.length > 0
  const note = !queued
    ? 'Files stay private until you share them.'
    : done
      ? `${countFiles(queue.length)} uploaded`
      : uploading
        ? `${queue.length - remaining} of ${queue.length} uploaded`
        : `${countFiles(queue.length)} selected`

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!uploading) onOpenChange(next)
        else toast.info('Wait for your uploads to finish, or cancel them below.')
      }}
    >
      <DialogContent className="min-[601px]:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload files</DialogTitle>
          <DialogDescription>Add videos or zip files to your library.</DialogDescription>
        </DialogHeader>

        <input
          ref={input}
          type="file"
          multiple
          accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg,.mov,.m4v,.ogv,application/zip,application/x-zip-compressed,.zip"
          className="sr-only"
          aria-label="Choose files to upload"
          tabIndex={-1}
          onChange={event => {
            addFiles(Array.from(event.target.files || []))
            event.target.value = ''
          }}
          disabled={uploading}
        />

        {!done && (
          <button
            type="button"
            className={cn('upload-dropzone', queued && 'is-compact', dragging && 'is-dragging')}
            disabled={uploading}
            onClick={() => input.current?.click()}
            onDragOver={event => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={event => {
              event.preventDefault()
              setDragging(false)
              if (!uploading) addFiles(Array.from(event.dataTransfer.files))
            }}
          >
            {queued ? <Plus size={18} /> : <Upload size={26} strokeWidth={1.75} />}
            <strong>{queued ? 'Add more files' : 'Choose files or drop them here'}</strong>
            {!queued && <small>MP4, MOV, WebM, M4V, OGV or ZIP, up to 5 GB each</small>}
          </button>
        )}

        {queued && (
          <div className="upload-queue" aria-live="polite">
            {queue.map(item => (
              <div className="upload-item" key={item.id}>
                <span className={cn('upload-item-icon', item.status === 'error' && 'is-error')}>
                  {item.status === 'error'
                    ? <CircleAlert size={20} />
                    : /\.zip$/i.test(item.name) ? <FileArchive size={20} /> : <FileVideo size={20} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="upload-item-name" title={item.name}>{item.name}</p>
                  <div className={cn('upload-item-meta', item.error && 'is-error')}>
                    <span>{item.error || (item.status === 'done' ? 'Uploaded' : formatBytes(item.file.size))}</span>
                    {item.status === 'uploading' && <span aria-hidden="true">{item.progress}%</span>}
                  </div>
                  {item.status === 'uploading' && (
                    <div
                      className="upload-progress"
                      role="progressbar"
                      aria-label={`Uploading ${item.name}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.progress}
                    >
                      <div style={{ transform: `scaleX(${item.progress / 100})` }} />
                    </div>
                  )}
                </div>
                {item.status === 'done' && <span className="upload-item-status"><Check size={18} /></span>}
                {item.status === 'uploading' && <span className="upload-item-status"><Loader2 size={18} className="animate-spin" /></span>}
                {!uploading && item.status !== 'done' && item.status !== 'uploading' && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => setQueue(previous => previous.filter(entry => entry.id !== item.id))}
                  >
                    <X />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {!done && (
          <label className="dialog-field">
            <span>Save to folder</span>
            <span className="dialog-select">
              <select
                aria-label="Upload destination"
                value={folder}
                onChange={event => setFolder(event.target.value)}
                disabled={uploading}
              >
                <option value="">No folder</option>
                {folders.map(entry => <option value={entry.id} key={entry.id}>{entry.name}</option>)}
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
        )}

        <div className="upload-footer dialog-actions">
          <p className="dialog-note">{note}</p>
          {uploading ? (
            <Button variant="outline" onClick={() => controller.current?.abort()}>Cancel uploads</Button>
          ) : done ? (
            <Button onClick={() => onOpenChange(false)}>Done</Button>
          ) : (
            <Button onClick={() => void start()} disabled={!remaining}>
              Upload{remaining > 0 ? ` ${countFiles(remaining)}` : ''}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
