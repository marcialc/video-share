import { api, ApiError } from './api'
import { MAX_FILE_SIZE, UPLOAD_TYPES, ZIP_TYPE } from '../../shared/types'

const PART_CONCURRENCY = 4

export interface UploadItem { id: string; name: string; progress: number; status: 'waiting' | 'uploading' | 'done' | 'error'; error?: string }

function mimeType(file: File) {
  const extensions: Record<string, string> = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/x-m4v', ogv: 'video/ogg', zip: ZIP_TYPE }
  // Windows reports zips as application/x-zip-compressed; the extension lookup normalizes that.
  return UPLOAD_TYPES.includes(file.type) ? file.type : extensions[file.name.split('.').pop()?.toLowerCase() ?? '']
}

export function validateFile(file: File) {
  if (!mimeType(file)) return 'Choose an MP4, MOV, WebM, M4V, or OGV video, or a ZIP file.'
  if (file.size > MAX_FILE_SIZE) return 'This file is larger than 5 GB.'
  if (file.size === 0) return 'This file is empty.'
  return null
}

async function videoMetadata(file: File): Promise<{ duration: number | null; thumbnail: Blob | null }> {
  return new Promise(resolve => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    let duration: number | null = null
    let finished = false
    const finish = (thumbnail: Blob | null = null) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
      resolve({ duration, thumbnail })
    }
    const timer = window.setTimeout(() => finish(), 6000)
    video.preload = 'auto'
    video.muted = true
    video.playsInline = true
    video.onloadedmetadata = () => {
      duration = Number.isFinite(video.duration) ? video.duration : null
      video.currentTime = Math.min(1, (duration || 1) / 3)
    }
    video.onseeked = () => {
      if (!video.videoWidth) return finish()
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = Math.round(640 * video.videoHeight / video.videoWidth)
      if (canvas.height > 1280) { canvas.width = Math.round(1280 * video.videoWidth / video.videoHeight); canvas.height = 1280 }
      try {
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(blob => finish(blob), 'image/jpeg', 0.8)
      } catch { finish() }
    }
    video.onerror = () => finish()
    video.src = url
  })
}

function uploadPart(path: string, chunk: Blob, onProgress: (loaded: number) => void, signal: AbortSignal): Promise<{ partNumber: number; etag: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const abort = () => xhr.abort()
    if (signal.aborted) return reject(new DOMException('Upload canceled', 'AbortError'))
    signal.addEventListener('abort', abort, { once: true })
    xhr.open('PUT', path)
    xhr.setRequestHeader('Content-Type', 'application/octet-stream')
    xhr.timeout = 720000
    xhr.upload.onprogress = event => onProgress(event.loaded)
    xhr.onloadend = () => signal.removeEventListener('abort', abort)
    xhr.onabort = () => reject(new DOMException('Upload canceled', 'AbortError'))
    xhr.onerror = () => reject(new Error('Connection interrupted.'))
    xhr.ontimeout = () => reject(new Error('Upload timed out.'))
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText)
        if (xhr.status >= 200 && xhr.status < 300) resolve(body)
        else reject(new ApiError(body.error || 'Upload failed.', xhr.status))
      } catch { reject(new Error('Invalid response from server.')) }
    }
    xhr.send(chunk)
  })
}

function backoff(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    if (signal.aborted) return resolve()
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, ms)
    signal.addEventListener('abort', finish, { once: true })
  })
}

async function uploadParts(id: string, file: File, chunkSize: number, onProgress: (progress: number) => void, callerSignal: AbortSignal) {
  callerSignal.throwIfAborted()
  const count = Math.ceil(file.size / chunkSize)
  const parts = new Array<{ partNumber: number; etag: string }>(count)
  const loadedBytes = new Array<number>(count).fill(0)
  const controller = new AbortController()
  const { signal } = controller
  const abort = () => controller.abort(callerSignal.reason)
  let nextIndex = 0
  let reported = 0

  const report = (index: number, loaded: number) => {
    loadedBytes[index] = loaded
    const progress = Math.min(98, Math.round(loadedBytes.reduce((sum, bytes) => sum + bytes, 0) / file.size * 98))
    // A retried part starts over, but the visible progress must not.
    if (progress > reported) onProgress(reported = progress)
  }

  const worker = async () => {
    while (nextIndex < count) {
      signal.throwIfAborted()
      const index = nextIndex++
      const chunk = file.slice(index * chunkSize, (index + 1) * chunkSize)
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          parts[index] = await uploadPart(`/api/uploads/${id}/parts/${index + 1}`, chunk, loaded => report(index, Math.min(loaded, chunk.size)), signal)
          report(index, chunk.size)
          break
        } catch (error) {
          if (signal.aborted || attempt === 2 || (error instanceof ApiError && error.status < 500)) throw error
          await backoff((attempt + 1) * 1000, signal)
          signal.throwIfAborted()
        }
      }
    }
  }

  callerSignal.addEventListener('abort', abort, { once: true })
  try {
    // Only the first abort sets the reason, so the original failure survives the AbortErrors it causes.
    // Every worker settles before this returns, so cleanup never races an in-flight part.
    await Promise.all(Array.from({ length: Math.min(PART_CONCURRENCY, count) }, () => worker().catch(error => controller.abort(error))))
  } finally {
    callerSignal.removeEventListener('abort', abort)
  }
  signal.throwIfAborted()
  return parts
}

export async function uploadVideo(file: File, folderId: string | null, onProgress: (progress: number) => void, signal: AbortSignal): Promise<void> {
  const validation = validateFile(file)
  if (validation) throw new Error(validation)
  const metadata = mimeType(file) === ZIP_TYPE ? { duration: null, thumbnail: null } : await videoMetadata(file)
  signal.throwIfAborted()
  const { id, chunkSize } = await api<{ id: string; chunkSize: number }>('/api/uploads', { method: 'POST', signal, body: JSON.stringify({ name: file.name.replace(/\.[^.]+$/, '').slice(0, 180) || 'Untitled', originalName: file.name, size: file.size, mimeType: mimeType(file), folderId, duration: metadata.duration }) })
  let completed = false
  try {
    const parts = await uploadParts(id, file, chunkSize, onProgress, signal)
    signal.throwIfAborted()
    // Completion is intentionally not abortable: a completed video must not be removed on cancellation.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await api(`/api/uploads/${id}/complete`, { method: 'POST', body: JSON.stringify({ parts }) })
        break
      } catch (error) {
        if (attempt === 2 || (error instanceof ApiError && error.status < 500)) throw error
        await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 1000))
      }
    }
    completed = true
    if (metadata.thumbnail) {
      // A missing preview must not make a successful video upload look like a failure.
      await api(`/api/videos/${id}/thumbnail`, { method: 'PUT', body: metadata.thumbnail, headers: { 'Content-Type': 'image/jpeg' } }).catch(() => undefined)
    }
    onProgress(100)
  } catch (error) {
    if (!completed) await api(`/api/uploads/${id}`, { method: 'DELETE' }).catch(() => undefined)
    throw error
  }
}
